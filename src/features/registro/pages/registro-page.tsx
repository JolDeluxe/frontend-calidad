import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { Icon } from '@/components/ui/icon';
import { Spinner } from '@/components/ui/spinner';
import { RegistroHistoricoTabla } from '../components/registro-historico-tabla';
// import { SearchableSelect } from '../components/searchable-select';
import { CalendarioDiaPicker } from '../components/calendario-dia-picker';
import { RegistroExportModal, type ExportModalConfig } from '../components/registro-export-modal';
import {
  exportarRegistrosAExcel,
  exportarRegistrosAPdf,
  UMBRAL_ADVERTENCIA_PDF,
} from '../utils/exportar-reporte';
import {
  construirQueryInspecciones,
  construirQueryPeriodosDisponibles,
  describirPeriodoActivo,
  formatearEtiquetaAnio,
  formatearEtiquetaSemana,
  formatearSemanaIsoCodigo,
  getHoyMexicoIso,
  leerFiltrosDesdeSearchParams,
  MODALIDADES_PERIODO_OPCIONES,
  obtenerSemanasDeAnio,
  parsearSemanaIsoCodigo,
  puedeEjecutarConsultaTemporal,
  serializarFiltrosASearchParams,
  sincronizarFiltrosConPeriodosDisponibles,
  tieneFiltrosActivos,
} from '../utils/filtros-registro';
import { InspeccionDetalleModal } from '@/features/inspecciones/components/inspeccion-detalle-modal';
import { inspeccionesApi } from '@/features/inspecciones/api/inspecciones-api';
import type { LineaOperativa } from '@/features/inspecciones/types/inspecciones.types';
import {
  obtenerEtiquetasUnidad,
  resolverUnidadMedida,
} from '@/shared/utils/unidad-medida.utils';
import { useAuthSession } from '@/providers/auth-provider';
import { usePermissions } from '@/shared/hooks/use-permissions';
import { toast } from '@/components/ui/toast';
import type {
  FiltrosRegistroState,
  InspeccionFilaResponse,
  InspectorActivoItem,
  ModalidadPeriodoRegistro,
  PeriodosDisponiblesResponse,
  TerminalMultidepartamentoItem,
} from '../types/registro.types';
import type { Departamento } from '@/features/departamentos/types/departamentos.types';

const ROLES_CON_CAMBIO_DEPTO = ['SUPER_ADMIN', 'ADMIN', 'COORD', 'VISUALIZADOR', 'INSPECTOR_ADMIN'];

export function RegistroPage() {
  const { user } = useAuthSession();
  const { can, canAny } = usePermissions();
  const [searchParams, setSearchParams] = useSearchParams();

  const rolCodigo = user?.rol?.codigo || '';
  const puedeCambiarDepto = ROLES_CON_CAMBIO_DEPTO.includes(rolCodigo);
  const puedeFiltrarInspector =
    puedeCambiarDepto || canAny('calidad.ver', 'reportes.ver', 'inspecciones.todas');
  const puedeVerEliminados = can('defectos.eliminar');

  const hoyIso = useMemo(() => getHoyMexicoIso(), []);

  // Estado de filtros leído desde la URL de forma tipada y acotada
  const filtrosUrl = useMemo(() => {
    const base = leerFiltrosDesdeSearchParams(searchParams);
    if (!puedeVerEliminados && base.soloEliminados) {
      return { ...base, soloEliminados: false };
    }
    return base;
  }, [searchParams, puedeVerEliminados]);

  // Periodos reales devueltos por el backend según los filtros activos
  const [periodosDisponibles, setPeriodosDisponibles] =
    useState<PeriodosDisponiblesResponse | null>(null);
  const [cargandoPeriodos, setCargandoPeriodos] = useState(true);

  // Filtros efectivos sincronizados con los periodos reales disponibles
  const filtros = useMemo(
    () => sincronizarFiltrosConPeriodosDisponibles(filtrosUrl, periodosDisponibles),
    [filtrosUrl, periodosDisponibles]
  );

  const [inputBusqueda, setInputBusqueda] = useState(filtros.busqueda || '');
  const [items, setItems] = useState<InspeccionFilaResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorConsulta, setErrorConsulta] = useState<string | null>(null);
  const [totalItems, setTotalItems] = useState(0);
  const [totalInspecciones, setTotalInspecciones] = useState(0);
  const [totalPares, setTotalPares] = useState(0);
  const [page, setPage] = useState(1);
  const [cargandoMas, setCargandoMas] = useState(false);
  const [totalPages, setTotalPages] = useState(1);

  // Catálogos dinámicos
  const [departamentos, setDepartamentos] = useState<Departamento[]>([]);
  const [lineasNegocio, setLineasNegocio] = useState<LineaOperativa[]>([]);
  const [terminalesMultiDepto, setTerminalesMultiDepto] = useState<TerminalMultidepartamentoItem[]>([]);
  const [inspectores, setInspectores] = useState<InspectorActivoItem[]>([]);

  // Modales
  const [modalExportarAbierto, setModalExportarAbierto] = useState(false);
  const [itemDetalle, setItemDetalle] = useState<InspeccionFilaResponse | null>(null);
  const [modalDetalleAbierto, setModalDetalleAbierto] = useState(false);
  const [mostrarBotonArriba, setMostrarBotonArriba] = useState(false);

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const filtrosUrlRef = useRef<FiltrosRegistroState>(filtrosUrl);
  filtrosUrlRef.current = filtrosUrl;

  // Detectar scroll para mostrar el botón de regresar arriba
  useEffect(() => {
    const mainEl = document.querySelector('main');

    const handleScroll = () => {
      const scrollY = mainEl ? mainEl.scrollTop : window.scrollY;
      setMostrarBotonArriba(scrollY > 280);
    };

    if (mainEl) {
      mainEl.addEventListener('scroll', handleScroll, { passive: true });
    }
    window.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      if (mainEl) mainEl.removeEventListener('scroll', handleScroll);
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  const handleScrollArriba = () => {
    const mainEl = document.querySelector('main');
    if (mainEl) {
      mainEl.scrollTo({ top: 0, behavior: 'smooth' });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Sincronizar input de búsqueda con cambios de URL
  useEffect(() => {
    setInputBusqueda(filtros.busqueda || '');
  }, [filtros.busqueda]);

  // Cargar departamentos y terminales multidepartamento una sola vez
  useEffect(() => {
    let cancelado = false;
    inspeccionesApi
      .getDepartamentos()
      .then((res) => {
        if (!cancelado) setDepartamentos(res);
      })
      .catch((err) => {
        console.error('Error cargando departamentos en registro', err);
      });

    inspeccionesApi
      .getLineas()
      .then((res) => {
        if (!cancelado) setLineasNegocio(res);
      })
      .catch((err) => {
        console.error('Error cargando líneas de negocio en registro', err);
      });

    if (puedeCambiarDepto) {
      inspeccionesApi
        .getTerminalesMultidepartamento()
        .then((res) => {
          if (!cancelado) setTerminalesMultiDepto(res);
        })
        .catch((err) => {
          console.error('Error cargando terminales multidepartamento en registro', err);
        });
    }

    return () => {
      cancelado = true;
    };
  }, [puedeCambiarDepto]);

  // Cargar inspectores activos según departamento seleccionado
  useEffect(() => {
    if (!puedeFiltrarInspector) {
      setInspectores([]);
      return;
    }

    let cancelado = false;
    const deptoId = filtros.departamentoId ?? undefined;

    inspeccionesApi
      .getInspectores({ departamentoId: deptoId })
      .then((inspectoresRes) => {
        if (!cancelado) setInspectores(inspectoresRes);
      })
      .catch((err) => {
        if (!cancelado) {
          console.error('Error cargando inspectores activos en registro', err);
        }
      });

    return () => {
      cancelado = true;
    };
  }, [filtros.departamentoId, puedeFiltrarInspector]);

  // Consultar periodos disponibles reales en el backend cuando cambian los filtros de contexto
  const departamentosIdsKey = filtrosUrl.departamentosIds?.join(',') || '';
  const queryPeriodos = useMemo(
    () => construirQueryPeriodosDisponibles(filtrosUrl),
    [
      filtrosUrl.departamentoId,
      departamentosIdsKey,
      filtrosUrl.lineaId,
      filtrosUrl.lineaTexto,
      filtrosUrl.inspectorId,
      filtrosUrl.busqueda,
      filtrosUrl.soloEliminados,
      filtrosUrl.soloExternos,
      filtrosUrl.anio,
      filtrosUrl.mes,
      filtrosUrl.anioIso,
      filtrosUrl.semana,
    ]
  );

  useEffect(() => {
    let cancelado = false;
    setCargandoPeriodos(true);

    inspeccionesApi
      .getPeriodosDisponibles(queryPeriodos)
      .then((res) => {
        if (cancelado) return;
        setPeriodosDisponibles(res);
        const sincronizado = sincronizarFiltrosConPeriodosDisponibles(filtrosUrlRef.current, res);
        const actualParams = serializarFiltrosASearchParams(filtrosUrlRef.current).toString();
        const nuevoParams = serializarFiltrosASearchParams(sincronizado).toString();
        if (actualParams !== nuevoParams) {
          setSearchParams(serializarFiltrosASearchParams(sincronizado), { replace: true });
        }
      })
      .catch((err) => {
        if (!cancelado) {
          console.error('Error al consultar periodos disponibles', err);
        }
      })
      .finally(() => {
        if (!cancelado) setCargandoPeriodos(false);
      });

    return () => {
      cancelado = true;
    };
  }, [queryPeriodos, setSearchParams]);

  const deptoSeleccionado = useMemo(
    () => departamentos.find((d) => d.id === filtros.departamentoId) || null,
    [departamentos, filtros.departamentoId]
  );

  const terminalMultiDeptoSeleccionada = useMemo(() => {
    if (!filtros.departamentosIds || filtros.departamentosIds.length === 0) return null;
    const idsSet = new Set(filtros.departamentosIds);
    return (
      terminalesMultiDepto.find(
        (t) =>
          t.departamentosIds.length === idsSet.size &&
          t.departamentosIds.every((id) => idsSet.has(id))
      ) || null
    );
  }, [terminalesMultiDepto, filtros.departamentosIds]);

  const valorSelectDepto = useMemo(() => {
    if (terminalMultiDeptoSeleccionada) {
      return `terminal:${terminalMultiDeptoSeleccionada.id}`;
    }
    return deptoSeleccionado?.id.toString() || '';
  }, [terminalMultiDeptoSeleccionada, deptoSeleccionado]);

  // La columna de línea solo se muestra si el departamento filtrado tiene más de 1 línea,
  // o si están TODOS los departamentos (vista general) donde algunos departamentos sí tienen líneas
  const mostrarColumnaLinea = useMemo(() => {
    if (deptoSeleccionado) {
      return (deptoSeleccionado.numeroLineas ?? 1) > 1;
    }
    if (filtros.departamentosIds && filtros.departamentosIds.length > 0) {
      const deptos = departamentos.filter((d) => filtros.departamentosIds!.includes(d.id));
      return deptos.some((d) => (d.numeroLineas ?? 1) > 1);
    }
    return departamentos.some((d) => (d.numeroLineas ?? 1) > 1);
  }, [deptoSeleccionado, filtros.departamentosIds, departamentos]);

  const estadoConsulta = useMemo(
    () =>
      puedeEjecutarConsultaTemporal(
        filtros,
        periodosDisponibles,
        periodosDisponibles?.rangoTotal.hoy || hoyIso
      ),
    [filtros, periodosDisponibles, hoyIso]
  );

  const semanasDelAnioSeleccionado = useMemo(
    () =>
      obtenerSemanasDeAnio(
        periodosDisponibles?.semanas,
        filtros.anioIso ?? filtros.anio
      ),
    [periodosDisponibles?.semanas, filtros.anioIso, filtros.anio]
  );

  // Consultar filas de inspección paginadas
  const cargarRegistros = useCallback(
    async (pageTarget = 1, append = false) => {
      // Si es entrada inicial sin período explícito en URL, esperar a resolver `periodosDisponibles`
      if (filtrosUrl.esSeleccionInicial && !periodosDisponibles && cargandoPeriodos) {
        return;
      }

      if (!estadoConsulta.listo) {
        if (cargandoPeriodos) {
          return;
        }
        setItems([]);
        setTotalItems(0);
        setTotalInspecciones(0);
        setTotalPares(0);
        setTotalPages(1);
        setIsLoading(false);
        setCargandoMas(false);
        return;
      }

      if (append) {
        setCargandoMas(true);
      } else {
        setIsLoading(true);
        setErrorConsulta(null);
      }

      try {
        const queryBase = construirQueryInspecciones(filtros);
        const resp = await inspeccionesApi.getFilasInspeccion({
          ...queryBase,
          page: pageTarget,
          limit: 100,
        });

        if (append) {
          setItems((prev) => [...prev, ...resp.items]);
        } else {
          setItems(resp.items);
        }
        setTotalItems(resp.totalDefectos ?? resp.total ?? 0);
        setTotalInspecciones(resp.totalInspecciones ?? 0);
        setTotalPares(resp.totalPares ?? 0);
        setPage(pageTarget);
        setTotalPages(resp.totalPages || 1);
      } catch (err: any) {
        console.error('Error al consultar registros de defectos', err);
        const mensaje =
          err?.message || 'Ocurrió un error al consultar los registros de inspección.';
        setErrorConsulta(mensaje);
        if (!append) {
          setItems([]);
          setTotalItems(0);
          setTotalInspecciones(0);
          setTotalPares(0);
        }
      } finally {
        setIsLoading(false);
        setCargandoMas(false);
      }
    },
    [
      filtros,
      filtrosUrl.esSeleccionInicial,
      periodosDisponibles,
      cargandoPeriodos,
      estadoConsulta.listo,
    ]
  );

  const handleCargarMas = () => {
    if (cargandoMas || page >= totalPages) return;
    void cargarRegistros(page + 1, true);
  };

  useEffect(() => {
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => {
      void cargarRegistros(1, false);
    }, 220);

    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [cargarRegistros]);

  // Actualizar filtros en URL
  const aplicarNuevosFiltros = useCallback(
    (actualizador: (actual: FiltrosRegistroState) => FiltrosRegistroState) => {
      const siguiente = sincronizarFiltrosConPeriodosDisponibles(
        {
          ...actualizador(filtros),
          esSeleccionInicial: false,
        },
        periodosDisponibles
      );
      setSearchParams(serializarFiltrosASearchParams(siguiente), { replace: true });
    },
    [filtros, periodosDisponibles, setSearchParams]
  );

  const handleModalidadChange = (nuevaModalidad: ModalidadPeriodoRegistro) => {
    aplicarNuevosFiltros((prev) => ({
      ...prev,
      periodo: nuevaModalidad,
      esSeleccionInicial: false,
    }));
  };

  const handleDeptoChange = (valor: string) => {
    if (valor.startsWith('terminal:')) {
      const termId = Number(valor.slice('terminal:'.length));
      const term = terminalesMultiDepto.find((t) => t.id === termId);
      if (term) {
        aplicarNuevosFiltros((prev) => ({
          ...prev,
          departamentoId: undefined,
          departamentosIds: term.departamentosIds,
          lineaTexto: undefined,
        }));
        return;
      }
    }

    const idNum = valor ? Number(valor) : undefined;
    const d = departamentos.find((dep) => dep.id === idNum);
    aplicarNuevosFiltros((prev) => ({
      ...prev,
      departamentoId: idNum,
      departamentosIds: undefined,
      lineaTexto: !d || (d.numeroLineas || 1) <= 1 ? undefined : prev.lineaTexto,
    }));
  };

  // const _handleInspectorChange = (id: number | string | null) => {
  //   aplicarNuevosFiltros((prev) => ({
  //     ...prev,
  //     inspectorId: id ? Number(id) : undefined,
  //   }));
  // };

  const handleLimpiarFiltros = () => {
    setInputBusqueda('');
    const limpio = sincronizarFiltrosConPeriodosDisponibles(
      {
        periodo: 'hoy',
        esSeleccionInicial: true,
        soloEliminados: false,
        soloExternos: false,
      },
      periodosDisponibles
    );
    setSearchParams(serializarFiltrosASearchParams(limpio), { replace: true });
  };

  const handleAbrirDetalle = (item: InspeccionFilaResponse) => {
    setItemDetalle(item);
    setModalDetalleAbierto(true);
  };

  // Determinar si el departamento seleccionado tiene más de 1 línea operativa
  const tieneMultiplesLineas = Boolean(
    deptoSeleccionado && (deptoSeleccionado.numeroLineas || 1) > 1
  );

  // const _inspectorOptions = useMemo(
  //   () =>
  //     inspectores.map((insp) => ({
  //       id: insp.id,
  //       label: insp.nombre || insp.usuario,
  //       sublabel: insp.rol?.nombre ? `${insp.rol.nombre} (${insp.usuario})` : insp.usuario,
  //     })),
  //   [inspectores]
  // );

  const periodoActivoDescripcion = useMemo(
    () => describirPeriodoActivo(filtros, periodosDisponibles),
    [filtros, periodosDisponibles]
  );

  const hayFiltrosActivos = useMemo(() => tieneFiltrosActivos(filtros), [filtros]);

  // Procesar la exportación completa sin truncamiento mediante descarga por bloques seguros
  const handleProcesarExportacion = async (cfg: ExportModalConfig) => {
    const deptosSeleccionados =
      cfg.filtros.departamentosIds && cfg.filtros.departamentosIds.length > 0
        ? departamentos.filter((d) => cfg.filtros.departamentosIds!.includes(d.id))
        : cfg.filtros.departamentoId
        ? departamentos.filter((d) => d.id === cfg.filtros.departamentoId)
        : [];

    const terminalCoincidente =
      cfg.filtros.departamentosIds && cfg.filtros.departamentosIds.length > 0
        ? terminalesMultiDepto.find(
            (t) =>
              t.departamentosIds.length === cfg.filtros.departamentosIds!.length &&
              t.departamentosIds.every((id) => cfg.filtros.departamentosIds!.includes(id))
          )
        : undefined;

    const departamentoNombre = terminalCoincidente
      ? terminalCoincidente.nombre
      : deptosSeleccionados.length === 0
      ? 'Todos los Departamentos'
      : deptosSeleccionados.map((d) => d.nombre).join(', ');

    const inspectorObj = inspectores.find((i) => i.id === cfg.filtros.inspectorId);
    const periodoNombre = describirPeriodoActivo(cfg.filtros, periodosDisponibles);

    const queryExport = construirQueryInspecciones(cfg.filtros);
    const res = await inspeccionesApi.exportarFilasInspeccionPaginado(
      queryExport,
      cfg.onProgreso,
      2500,
      cfg.signal,
    );

    const datosAExportar = res.items || [];
    const totalDefectosExport = res.totalDefectos ?? datosAExportar.length;
    const totalInspeccionesExport = res.totalInspecciones ?? 0;

    if (datosAExportar.length === 0) {
      toast.warning('No se encontraron registros para exportar con los criterios seleccionados');
      return;
    }

    // Si es PDF y supera el umbral de 2,500 defectos sin confirmación previa, solicitar confirmación en el modal
    if (
      cfg.formato === 'pdf' &&
      totalDefectosExport > UMBRAL_ADVERTENCIA_PDF &&
      !cfg.confirmarPdfVolumenAlto
    ) {
      return {
        requiereConfirmacionPdf: true,
        totalDefectos: totalDefectosExport,
        totalInspecciones: totalInspeccionesExport,
      };
    }

    const configReporte = {
      periodoNombre,
      departamentoNombre,
      lineaNombre: cfg.filtros.lineaTexto || undefined,
      inspectorNombre: inspectorObj?.nombre || inspectorObj?.usuario,
      busqueda: cfg.filtros.busqueda || undefined,
      soloEliminados: cfg.filtros.soloEliminados,
      totalDefectos: totalDefectosExport,
      totalInspecciones: totalInspeccionesExport,
    };

    const normalizarSlug = (texto: string) =>
      texto
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');

    const alcanceSlug = terminalCoincidente
      ? normalizarSlug(terminalCoincidente.nombre)
      : deptosSeleccionados.length === 1
      ? normalizarSlug(deptosSeleccionados[0].nombre)
      : deptosSeleccionados.length > 1
      ? 'multidepartamento'
      : 'planta_completa';

    const formatearFechaArchivoMx = (fechaIso: string) => {
      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fechaIso);
      return match ? `${match[3]}-${match[2]}-${match[1]}` : fechaIso;
    };

    const periodoSlug = (() => {
      const f = cfg.filtros;
      switch (f.periodo) {
        case 'hoy':
          return formatearFechaArchivoMx(hoyIso);
        case 'dia':
          return f.dia ? formatearFechaArchivoMx(f.dia) : 'dia';
        case 'semana': {
          const sem = f.semana ? `semana-${String(f.semana).padStart(2, '0')}` : 'semana';
          const anioSem = f.anioIso ?? f.anio;
          return anioSem ? `${sem}_${anioSem}` : sem;
        }
        case 'mes': {
          if (f.mes && f.anio) {
            const nombreMes = new Date(Date.UTC(f.anio, f.mes - 1, 1))
              .toLocaleDateString('es-MX', { month: 'long', timeZone: 'UTC' })
              .toLowerCase();
            return `${normalizarSlug(nombreMes)}_${f.anio}`;
          }
          return f.anio ? `mes_${f.anio}` : 'mes';
        }
        case 'anio':
          return f.anio ? `${f.anio}` : 'anio';
        case 'rango':
          return `del_${f.fechaDesde ? formatearFechaArchivoMx(f.fechaDesde) : 'inicio'}_al_${
            f.fechaHasta ? formatearFechaArchivoMx(f.fechaHasta) : 'fin'
          }`;
        default:
          return 'reporte';
      }
    })();

    const nombreArchivoBase = `defectos_${alcanceSlug}_${periodoSlug}`;

    if (cfg.formato === 'excel') {
      const resultado = exportarRegistrosAExcel(
        datosAExportar,
        configReporte,
        nombreArchivoBase,
        false
      );
      toast.success(
        `Reporte Excel (.csv) generado: ${resultado.totalDefectos.toLocaleString('es-MX')} registros`
      );
    } else {
      const resultado = exportarRegistrosAPdf(datosAExportar, configReporte);
      if (!resultado.ok) {
        toast.warning(
          resultado.error || 'No se pudo abrir la ventana de impresión del reporte PDF.'
        );
        return;
      }
      toast.success(
        `Reporte PDF generado: ${resultado.totalDefectos.toLocaleString('es-MX')} registros`
      );
    }
  };

  const lineaActivaRegistro = lineasNegocio.find((l) => l.id === filtros.lineaId) ?? null;
  const etiquetasUnidadRegistro = obtenerEtiquetasUnidad(
    resolverUnidadMedida({
      unidadMedida: lineaActivaRegistro?.unidadMedida,
      lineaCodigo: lineaActivaRegistro?.codigo,
    }),
  );

  return (
    <div className="flex-1 flex flex-col min-h-0 space-y-3">
      {/* Encabezado Principal: Título del módulo de Registro, contador y período activo */}
      <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1 border-b border-border/80">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 uppercase">
            REGISTRO HISTÓRICO DE DEFECTOS
          </h1>
          {lineasNegocio.length > 1 && (
            <div
              className="inline-flex items-center rounded-lg bg-slate-100 p-0.5"
              role="group"
              aria-label="Filtrar por línea de negocio"
            >
              <button
                type="button"
                onClick={() =>
                  aplicarNuevosFiltros((prev) => ({
                    ...prev,
                    lineaId: undefined,
                    departamentoId: undefined,
                    departamentosIds: undefined,
                  }))
                }
                className={`px-2.5 py-1 text-[11px] font-bold uppercase rounded-md transition-colors cursor-pointer ${
                  !filtros.lineaId
                    ? 'bg-white text-marca-primario shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Todas
              </button>
              {lineasNegocio.map((lin) => (
                <button
                  key={lin.id}
                  type="button"
                  onClick={() =>
                    aplicarNuevosFiltros((prev) => ({
                      ...prev,
                      lineaId: lin.id,
                      departamentoId: undefined,
                      departamentosIds: undefined,
                    }))
                  }
                  className={`px-2.5 py-1 text-[11px] font-bold uppercase rounded-md transition-colors cursor-pointer ${
                    filtros.lineaId === lin.id
                      ? 'bg-white text-marca-primario shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {lin.nombre}
                </button>
              ))}
            </div>
          )}
          <span
            className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-marca-primario/10 text-marca-primario"
            title={`Total de registros y ${etiquetasUnidadRegistro.plural} con defecto que cumplen con los filtros`}
          >
            {totalItems.toLocaleString('es-MX')} registros · {totalPares.toLocaleString('es-MX')}{' '}
            {etiquetasUnidadRegistro.corta}
          </span>
        </div>

        {/* Indicador de período activo */}
        <div className="flex items-center gap-1.5 text-xs text-slate-600">
          <Icon name="calendar_today" size="14px" className="text-marca-primario shrink-0" />
          <span className="font-semibold text-slate-700 truncate max-w-xs sm:max-w-md">
            {periodoActivoDescripcion}
          </span>
          {cargandoPeriodos && <Spinner size="xs" className="ml-1" />}
        </div>
      </div>

      {/* TABLA PRINCIPAL DE REGISTROS CON FILTROS Y CABECERA STICKY */}
      <RegistroHistoricoTabla
        items={items}
        busqueda={filtros.busqueda || ''}
        isLoading={isLoading}
        totalItems={totalItems}
        totalInspecciones={totalInspecciones}
        periodoDescripcion={periodoActivoDescripcion}
        errorMensaje={errorConsulta}
        tieneFiltrosActivos={hayFiltrosActivos}
        mostrarColumnaLinea={mostrarColumnaLinea}
        onReintentar={() => void cargarRegistros(1, false)}
        onLimpiarFiltros={handleLimpiarFiltros}
        puedeCargarMas={page < totalPages}
        cargandoMas={cargandoMas}
        onCargarMas={handleCargarMas}
        onVerDetalle={handleAbrirDetalle}
        toolbar={
          <div className="flex items-center justify-between gap-1 w-full select-none py-1 flex-nowrap min-w-0 overflow-hidden">
            {/* Lado izquierdo: Buscador, Segmentación Temporal y Limpiar */}
            <div className="flex items-center gap-1 min-w-0 flex-1 flex-nowrap">
              {/* Buscador */}
              <div className="relative min-w-[90px] max-w-[140px] flex-1 shrink">
                <Icon
                  name="search"
                  size="13px"
                  className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  placeholder="Buscar..."
                  value={inputBusqueda}
                  onChange={(e) => {
                    const val = e.target.value;
                    setInputBusqueda(val);
                    aplicarNuevosFiltros((prev) => ({
                      ...prev,
                      busqueda: val.trim() || undefined,
                    }));
                  }}
                  className="w-full h-7.5 pl-6 pr-5 py-0.5 bg-white border border-slate-300 rounded-lg text-2xs sm:text-xs placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-brand-accent/50 text-slate-800"
                />
                {inputBusqueda && (
                  <button
                    type="button"
                    onClick={() => {
                      setInputBusqueda('');
                      aplicarNuevosFiltros((prev) => ({
                        ...prev,
                        busqueda: undefined,
                      }));
                    }}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    title="Limpiar búsqueda"
                  >
                    <Icon name="close" size="13px" />
                  </button>
                )}
              </div>

              {/* Selector de Modalidad de Período (Hoy, Día, Semana, Mes, Año) */}
              <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 shadow-2xs shrink-0">
                {MODALIDADES_PERIODO_OPCIONES.map((mod) => (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => handleModalidadChange(mod.id)}
                    className={`px-2 py-1 text-2xs sm:text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      filtros.periodo === mod.id
                        ? 'bg-marca-primario text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {mod.shortLabel}
                  </button>
                ))}
              </div>

              {/* Selectores Dependientes: Modalidad AÑO (sin conteos) */}
              {filtros.periodo === 'anio' && (
                <div className="flex items-center gap-1 shrink-0 animate-in fade-in duration-150">
                  <select
                    value={filtros.anio ?? ''}
                    disabled={!periodosDisponibles || periodosDisponibles.anios.length === 0}
                    onChange={(e) =>
                      aplicarNuevosFiltros((prev) => ({
                        ...prev,
                        anio: e.target.value ? Number(e.target.value) : undefined,
                      }))
                    }
                    className="w-20 h-8 bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-brand-accent/50 cursor-pointer shrink-0"
                    title="Filtrar por año"
                  >
                    {(!periodosDisponibles || periodosDisponibles.anios.length === 0) && (
                      <option value="">Sin años</option>
                    )}
                    {periodosDisponibles?.anios.map((a) => (
                      <option key={a.anio} value={a.anio}>
                        {formatearEtiquetaAnio(a.anio)}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Selectores Dependientes: Modalidad MES */}
              {filtros.periodo === 'mes' && (
                <div className="flex items-center gap-1 shrink-0 animate-in fade-in duration-150">
                  <select
                    value={filtros.anio ?? ''}
                    disabled={!periodosDisponibles || periodosDisponibles.anios.length === 0}
                    onChange={(e) =>
                      aplicarNuevosFiltros((prev) => ({
                        ...prev,
                        anio: e.target.value ? Number(e.target.value) : undefined,
                        mes: undefined,
                      }))
                    }
                    className="w-20 h-8 bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-brand-accent/50 cursor-pointer shrink-0"
                    title="Seleccionar año"
                  >
                    {(!periodosDisponibles || periodosDisponibles.anios.length === 0) && (
                      <option value="">Sin años</option>
                    )}
                    {periodosDisponibles?.anios.map((a) => (
                      <option key={a.anio} value={a.anio}>
                        {formatearEtiquetaAnio(a.anio)}
                      </option>
                    ))}
                  </select>

                  <select
                    value={filtros.mes ?? ''}
                    disabled={!periodosDisponibles || periodosDisponibles.meses.length === 0}
                    onChange={(e) =>
                      aplicarNuevosFiltros((prev) => ({
                        ...prev,
                        mes: e.target.value ? Number(e.target.value) : undefined,
                      }))
                    }
                    className="w-28 h-8 bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-brand-accent/50 cursor-pointer shrink-0"
                    title="Seleccionar mes"
                  >
                    {(!periodosDisponibles || periodosDisponibles.meses.length === 0) && (
                      <option value="">Sin meses</option>
                    )}
                    {periodosDisponibles?.meses.map((m) => (
                      <option key={`${m.anio}-${m.mes}`} value={m.mes}>
                        {m.nombre}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Selectores Dependientes: Modalidad SEMANA (sin palabra ISO ni conteos) */}
              {filtros.periodo === 'semana' && (
                <div className="flex items-center gap-1 shrink-0 animate-in fade-in duration-150">
                  <select
                    value={filtros.anioIso ?? ''}
                    disabled={
                      !periodosDisponibles || (periodosDisponibles.aniosIso || []).length === 0
                    }
                    onChange={(e) =>
                      aplicarNuevosFiltros((prev) => ({
                        ...prev,
                        anioIso: e.target.value ? Number(e.target.value) : undefined,
                        semana: undefined,
                        semanaIsoCodigo: undefined,
                      }))
                    }
                    className="w-20 h-8 bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-brand-accent/50 cursor-pointer shrink-0"
                    title="Seleccionar año"
                  >
                    {(!periodosDisponibles ||
                      (periodosDisponibles.aniosIso || []).length === 0) && (
                      <option value="">Sin años</option>
                    )}
                    {(periodosDisponibles?.aniosIso || []).map((a) => (
                      <option key={a.anioIso} value={a.anioIso}>
                        {formatearEtiquetaAnio(a.anioIso)}
                      </option>
                    ))}
                  </select>

                  <select
                    value={
                      filtros.anioIso && filtros.semana
                        ? formatearSemanaIsoCodigo(filtros.anioIso, filtros.semana)
                        : ''
                    }
                    disabled={semanasDelAnioSeleccionado.length === 0}
                    onChange={(e) => {
                      const parsed = parsearSemanaIsoCodigo(e.target.value);
                      if (parsed) {
                        aplicarNuevosFiltros((prev) => ({
                          ...prev,
                          anioIso: parsed.anioIso,
                          semana: parsed.semana,
                          semanaIsoCodigo: parsed.codigo,
                        }));
                      }
                    }}
                    className="w-28 h-8 bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-brand-accent/50 cursor-pointer shrink-0"
                    title="Seleccionar semana"
                  >
                    {semanasDelAnioSeleccionado.length === 0 && (
                      <option value="">Sin semanas</option>
                    )}
                    {semanasDelAnioSeleccionado.map((s) => (
                      <option key={s.codigo} value={s.codigo}>
                        {formatearEtiquetaSemana(s)}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Selector Dependiente: Modalidad DÍA mediante Calendario */}
              {filtros.periodo === 'dia' && (
                <div className="flex items-center gap-1 shrink-0 animate-in fade-in duration-150">
                  <CalendarioDiaPicker
                    value={filtros.dia}
                    anio={filtros.anio}
                    mes={filtros.mes}
                    aniosDisponibles={periodosDisponibles?.anios || []}
                    mesesDisponibles={periodosDisponibles?.meses || []}
                    diasDisponibles={periodosDisponibles?.dias || []}
                    hoyIso={periodosDisponibles?.rangoTotal.hoy || hoyIso}
                    disabled={!periodosDisponibles || periodosDisponibles.anios.length === 0}
                    className="w-auto min-w-[148px]"
                    onSelectDia={(fechaIso, anioSel, mesSel) =>
                      aplicarNuevosFiltros((prev) => ({
                        ...prev,
                        dia: fechaIso,
                        anio: anioSel,
                        mes: mesSel,
                      }))
                    }
                    onCambiarMesAnio={(nuevoAnio, nuevoMes) =>
                      aplicarNuevosFiltros((prev) => ({
                        ...prev,
                        anio: nuevoAnio,
                        mes: nuevoMes,
                        dia: undefined,
                      }))
                    }
                  />
                </div>
              )}

              {/* Selector Dependiente: Modalidad RANGO personalizado (Desde y Hasta) */}
              {filtros.periodo === 'rango' && (
                <div className="flex items-center gap-1 shrink-0 animate-in fade-in duration-150">
                  <div className="flex items-center gap-1 bg-white border border-slate-300 rounded-lg px-2 h-8 shadow-2xs">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Del</span>
                    <input
                      type="date"
                      value={filtros.fechaDesde || ''}
                      max={filtros.fechaHasta || periodosDisponibles?.rangoTotal.hoy || hoyIso}
                      onChange={(e) =>
                        aplicarNuevosFiltros((prev) => ({
                          ...prev,
                          fechaDesde: e.target.value || undefined,
                        }))
                      }
                      className="text-2xs text-slate-800 font-semibold bg-transparent focus:outline-none cursor-pointer"
                      title="Fecha inicial"
                    />
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">al</span>
                    <input
                      type="date"
                      value={filtros.fechaHasta || ''}
                      min={filtros.fechaDesde || undefined}
                      max={periodosDisponibles?.rangoTotal.hoy || hoyIso}
                      onChange={(e) =>
                        aplicarNuevosFiltros((prev) => ({
                          ...prev,
                          fechaHasta: e.target.value || undefined,
                        }))
                      }
                      className="text-2xs text-slate-800 font-semibold bg-transparent focus:outline-none cursor-pointer"
                      title="Fecha final"
                    />
                  </div>
                </div>
              )}

              {/* Botón Limpiar filtros */}
              {hayFiltrosActivos && (
                <button
                  type="button"
                  onClick={handleLimpiarFiltros}
                  className="inline-flex items-center gap-1 h-8 px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0"
                  title="Restablecer filtros"
                >
                  <Icon name="filter_alt_off" size="13px" className="text-slate-500" />
                  <span className="hidden sm:inline">Limpiar</span>
                </button>
              )}
            </div>

            {/* Lado derecho: Otros deptos., Selector de DEPTOS, Línea (si aplica), Exportar y Papelera (SIEMPRE EN 1 LÍNEA) */}
            <div className="flex items-center gap-1.5 shrink-0 flex-nowrap ml-auto">
              {/* Filtro: Otros deptos. */}
              <button
                type="button"
                role="checkbox"
                aria-checked={Boolean(filtros.soloExternos)}
                onClick={() =>
                  aplicarNuevosFiltros((prev) => ({
                    ...prev,
                    soloExternos: !prev.soloExternos,
                  }))
                }
                title="Mostrar defectos cuyo departamento responsable es diferente del departamento donde fueron encontrados"
                className={`inline-flex items-center gap-1.5 px-2.5 h-7.5 rounded-lg border text-2xs sm:text-xs font-bold focus:outline-none focus:ring-1 focus:ring-brand-accent/50 shadow-2xs cursor-pointer transition-colors shrink-0 select-none ${
                  filtros.soloExternos
                    ? 'bg-brand-primary/10 text-brand-primary border-brand-primary/40'
                    : 'bg-white text-slate-700 border-slate-300 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Icon
                  name={filtros.soloExternos ? 'check_box' : 'check_box_outline_blank'}
                  size="14px"
                  className={filtros.soloExternos ? 'text-brand-primary' : 'text-slate-400'}
                />
                <span className="whitespace-nowrap">Otros deptos.</span>
              </button>

              {/* Selector de Inspector activo (comentado a petición del usuario para optimizar espacio horizontal)
              {puedeFiltrarInspector && (
                <div className="w-44 sm:w-48 shrink-0 min-w-0">
                  <SearchableSelect
                    options={inspectorOptions}
                    value={filtros.inspectorId ?? null}
                    onChange={handleInspectorChange}
                    allOptionLabel="Todos los Inspectores"
                    placeholder="Inspector..."
                    searchPlaceholder="Buscar inspector activo..."
                    emptyText="No se encontraron inspectores activos"
                    title="Filtrar por inspector activo"
                    className="w-full"
                  />
                </div>
              )}
              */}

              {/* Selector de Departamento / Terminal multidepartamento */}
              {puedeCambiarDepto ? (
                <select
                  value={valorSelectDepto}
                  onChange={(e) => handleDeptoChange(e.target.value)}
                  className="h-7.5 bg-white border border-slate-300 rounded-lg px-1.5 py-0.5 text-2xs sm:text-xs text-slate-700 font-bold focus:outline-none focus:ring-1 focus:ring-brand-accent/50 cursor-pointer max-w-[120px] sm:max-w-[155px] shrink truncate"
                  title={
                    terminalMultiDeptoSeleccionada
                      ? `${terminalMultiDeptoSeleccionada.nombre}: ${terminalMultiDeptoSeleccionada.departamentos.map((d) => d.nombre).join(' + ')}`
                      : 'Filtrar por departamento o terminal multidepartamento'
                  }
                >
                  <option value="">Todos los Deptos</option>
                  {terminalesMultiDepto.length > 0 && (
                    <>
                      {terminalesMultiDepto.map((t) => (
                        <option key={`terminal-${t.id}`} value={`terminal:${t.id}`}>
                          {t.nombre}
                        </option>
                      ))}
                      <hr className="border-0 border-t border-slate-200/80 my-0.5" />
                    </>
                  )}
                  {departamentos.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nombre}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="flex items-center gap-1 h-7.5 bg-white border border-slate-300 rounded-lg px-1.5 py-0.5 text-2xs sm:text-xs shrink-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Depto:
                  </span>
                  <span
                    className="font-bold text-marca-primario truncate max-w-[90px] sm:max-w-[120px]"
                    title="Departamento asignado"
                  >
                    {deptoSeleccionado?.nombre || 'Asignado'}
                  </span>
                </div>
              )}

              {/* Selector de Línea: Situado inmediatamente junto a su departamento */}
              {tieneMultiplesLineas && deptoSeleccionado && (
                <div className="flex items-center gap-1 shrink animate-in fade-in duration-150">
                  <select
                    value={filtros.lineaTexto || ''}
                    onChange={(e) =>
                      aplicarNuevosFiltros((prev) => ({
                        ...prev,
                        lineaTexto: e.target.value || undefined,
                      }))
                    }
                    className="h-7.5 bg-white border border-slate-300 rounded-lg px-1.5 py-0.5 text-2xs sm:text-xs text-slate-700 font-bold focus:outline-none focus:ring-1 focus:ring-brand-accent/50 cursor-pointer w-20 sm:w-22 shrink"
                    title="Filtrar por línea operativa del departamento"
                  >
                    <option value="">Todas Líneas</option>
                    {Array.from(
                      { length: deptoSeleccionado.numeroLineas || 1 },
                      (_, i) => `L${i + 1}`
                    ).map((lin) => (
                      <option key={lin} value={lin}>
                        Línea {lin}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Botón Exportar */}
              <button
                type="button"
                onClick={() => setModalExportarAbierto(true)}
                className="inline-flex items-center gap-1 px-2 h-7.5 bg-white border border-slate-300 rounded-lg text-2xs sm:text-xs font-bold text-slate-700 hover:text-slate-900 hover:bg-slate-50 focus:outline-none focus:ring-1 focus:ring-brand-accent/50 shadow-2xs cursor-pointer transition-colors shrink-0"
                title="Configurar y exportar reporte completo"
              >
                <Icon name="download" size="13px" className="text-slate-500" />
                <span>Exportar</span>
              </button>

              {/* Botón Papelera / Bote de Basura */}
              {puedeVerEliminados && (
                <button
                  type="button"
                  onClick={() =>
                    aplicarNuevosFiltros((prev) => ({
                      ...prev,
                      soloEliminados: !prev.soloEliminados,
                    }))
                  }
                  title={
                    filtros.soloEliminados
                      ? 'Papelera: Viendo defectos eliminados (Click para volver a activos)'
                      : 'Papelera: Ver defectos eliminados'
                  }
                  className={`h-7.5 px-2 py-0.5 rounded-lg border transition-colors cursor-pointer flex items-center gap-1 text-2xs sm:text-xs font-semibold shrink-0 ${
                    filtros.soloEliminados
                      ? 'bg-rose-100 text-rose-700 border-rose-300 shadow-2xs'
                      : 'bg-white text-slate-500 border-slate-300 hover:text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Icon
                    name="delete"
                    size="15px"
                    className={filtros.soloEliminados ? 'text-rose-600' : 'text-slate-400'}
                  />
                  {filtros.soloEliminados && <span>Eliminados</span>}
                </button>
              )}
            </div>
          </div>
        }
      />

      {/* MODAL PARA ESCOGER QUÉ Y CÓMO EXPORTAR */}
      <RegistroExportModal
        isOpen={modalExportarAbierto}
        onClose={() => setModalExportarAbierto(false)}
        onExportar={handleProcesarExportacion}
        departamentos={departamentos}
        terminalesMultiDepto={terminalesMultiDepto}
        inspectores={inspectores}
        filtrosActivos={filtros}
        periodosIniciales={periodosDisponibles}
        totalDefectosVista={totalItems}
        totalInspeccionesVista={totalInspecciones}
        puedeCambiarDepto={puedeCambiarDepto}
        puedeFiltrarInspector={puedeFiltrarInspector}
      />

      {/* MODAL DE DETALLE COMPLETO */}
      <InspeccionDetalleModal
        isOpen={modalDetalleAbierto}
        onClose={() => {
          setModalDetalleAbierto(false);
          setItemDetalle(null);
        }}
        item={itemDetalle}
      />

      {/* BOTÓN FLOTANTE REGRESAR ARRIBA */}
      {mostrarBotonArriba && (
        <button
          type="button"
          onClick={handleScrollArriba}
          className="fixed bottom-6 right-6 z-40 h-10 w-10 rounded-full bg-white/40 dark:bg-slate-900/40 hover:bg-white/75 dark:hover:bg-slate-900/70 active:scale-90 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white shadow-lg shadow-black/5 hover:shadow-xl border border-white/60 dark:border-white/10 backdrop-blur-md cursor-pointer transition-all duration-300 animate-in fade-in zoom-in-90 flex items-center justify-center group"
          title="Regresar al inicio"
          aria-label="Regresar al inicio"
        >
          <Icon
            name="arrow_upward"
            size="18px"
            className="opacity-75 group-hover:opacity-100 group-hover:-translate-y-0.5 transition-all"
          />
        </button>
      )}
    </div>
  );
}
