import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useAuthSession } from '@/providers/auth-provider';
import { Icon } from '@/components/ui/icon';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { useTerminalStatus } from '@/features/terminales/hooks/use-terminal-status';
import { TerminalVinculacionModal } from '@/features/terminales/components/terminal-vinculacion-modal';
import {
  inspeccionesApi,
  type ContadorDeptoMetrica,
  type TopDefectoDashboardItem,
  type TopModeloDashboardItem,
  type RutaCruzadaDashboardItem,
  type DefectoCruzadoDashboardItem,
} from '@/features/inspecciones/api/inspecciones-api';
import { CalendarioDiaPicker } from '@/features/registro/components/calendario-dia-picker';
import {
  describirPeriodoActivo,
  formatearEtiquetaAnio,
  formatearEtiquetaSemana,
  formatearSemanaIsoCodigo,
  getHoyMexicoIso,
  MODALIDADES_PERIODO_OPCIONES,
  obtenerSemanasDeAnio,
  parsearSemanaIsoCodigo,
} from '@/features/registro/utils/filtros-registro';
import type {
  ModalidadPeriodoRegistro,
  PeriodosDisponiblesResponse,
  FiltrosRegistroState,
} from '@/features/registro/types/registro.types';

export function HomePage() {
  const navigate = useNavigate();
  const { user } = useAuthSession();
  const { estado: terminalEstado, terminal, recargar } = useTerminalStatus();
  const [modalVinculacionAbierto, setModalVinculacionAbierto] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  const rolCodigo = user?.rol?.codigo || '';
  const esAdmin = ['SUPER_ADMIN', 'ADMIN', 'COORD', 'INSPECTOR_ADMIN'].includes(rolCodigo);
  const hoyIso = useMemo(() => getHoyMexicoIso(), []);

  // 1. Periodos reales disponibles en la base de datos
  const [periodosDisponibles, setPeriodosDisponibles] =
    useState<PeriodosDisponiblesResponse | null>(null);
  const [cargandoPeriodos, setCargandoPeriodos] = useState(true);

  // 2. Estado de filtros temporales (Por defecto: SEMANA)
  const [periodo, setPeriodo] = useState<ModalidadPeriodoRegistro>(() => {
    const raw = searchParams.get('periodo');
    if (raw === 'hoy' || raw === 'dia' || raw === 'semana' || raw === 'mes' || raw === 'anio' || raw === 'rango') {
      return raw;
    }
    return 'semana'; // Requisito: por defecto Semana
  });

  const [anio, setAnio] = useState<number | undefined>(() => {
    const raw = searchParams.get('anio');
    return raw && /^\d{4}$/.test(raw) ? Number(raw) : undefined;
  });

  const [anioIso, setAnioIso] = useState<number | undefined>(() => {
    const raw = searchParams.get('anioIso') || searchParams.get('anio');
    return raw && /^\d{4}$/.test(raw) ? Number(raw) : undefined;
  });

  const [semana, setSemana] = useState<number | undefined>(() => {
    const raw = searchParams.get('semana');
    return raw && /^\d{1,2}$/.test(raw) ? Number(raw) : undefined;
  });

  const [mes, setMes] = useState<number | undefined>(() => {
    const raw = searchParams.get('mes');
    return raw && /^\d{1,2}$/.test(raw) ? Number(raw) : undefined;
  });

  const [dia, setDia] = useState<string | undefined>(() => {
    const raw = searchParams.get('dia');
    return raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : undefined;
  });

  const [fechaDesde, setFechaDesde] = useState<string | undefined>(() => {
    const raw = searchParams.get('desde') || searchParams.get('fechaDesde');
    return raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : undefined;
  });

  const [fechaHasta, setFechaHasta] = useState<string | undefined>(() => {
    const raw = searchParams.get('hasta') || searchParams.get('fechaHasta');
    return raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : undefined;
  });

  // Estados de datos del dashboard
  const [contadoresDepto, setContadoresDepto] = useState<ContadorDeptoMetrica[]>([]);
  const [rutasCruzadas, setRutasCruzadas] = useState<RutaCruzadaDashboardItem[]>([]);
  const [defectosCruzados, setDefectosCruzados] = useState<DefectoCruzadoDashboardItem[]>([]);
  const [totalDefectosCruzados, setTotalDefectosCruzados] = useState<number>(0);
  const [totalParesCruzados, setTotalParesCruzados] = useState<number>(0);
  const [totalTiposCruzados, setTotalTiposCruzados] = useState<number>(0);
  const [filtroRutaSeleccionada, setFiltroRutaSeleccionada] = useState<string | null>(null);
  const [deptoFiltradoId, setDeptoFiltradoId] = useState<number | null>(null);
  const [vistaTopBota, setVistaTopBota] = useState<'grafica' | 'tabla'>('grafica');
  const [mostrarTodosCruzados, setMostrarTodosCruzados] = useState<boolean>(false);
  const [topPorLinea, setTopPorLinea] = useState<Record<string, TopDefectoDashboardItem[]>>({});
  const [topDefectosPorDepto, setTopDefectosPorDepto] = useState<
    Record<string, TopDefectoDashboardItem[]>
  >({});
  const [topModelosGlobal, setTopModelosGlobal] = useState<TopModeloDashboardItem[]>([]);
  const [topModelosPorDepto, setTopModelosPorDepto] = useState<
    Record<string, TopModeloDashboardItem[]>
  >({});
  const [cargandoMetricas, setCargandoMetricas] = useState(true);

  // Cargar periodos disponibles reales al montar
  useEffect(() => {
    let cancelado = false;
    setCargandoPeriodos(true);

    inspeccionesApi
      .getPeriodosDisponibles()
      .then((res) => {
        if (cancelado) return;
        setPeriodosDisponibles(res);

        // Si es la primera carga y no hay filtros explícitos en URL, inicializar con la semana más reciente
        if (!searchParams.get('semana') && !searchParams.get('dia') && !searchParams.get('mes')) {
          if (res.semanas && res.semanas.length > 0) {
            const ultimaSem = res.semanas[0];
            setPeriodo('semana');
            setAnioIso(ultimaSem.anioIso);
            setSemana(ultimaSem.semana);
          } else if (res.aniosIso && res.aniosIso.length > 0) {
            setAnioIso(res.aniosIso[0].anioIso);
          }
        }
      })
      .catch((err) => {
        if (!cancelado) console.error('Error al cargar periodos disponibles en dashboard:', err);
      })
      .finally(() => {
        if (!cancelado) setCargandoPeriodos(false);
      });

    return () => {
      cancelado = true;
    };
  }, []);

  // Consultar métricas del dashboard según el período seleccionado
  const cargarMetricas = useCallback(async () => {
    setCargandoMetricas(true);
    try {
      const resp = await inspeccionesApi.getDashboardMetricas({
        periodo,
        dia: periodo === 'dia' ? dia : undefined,
        semana: periodo === 'semana' ? semana : undefined,
        anioIso: periodo === 'semana' ? anioIso : undefined,
        mes: periodo === 'mes' ? mes : undefined,
        anio: periodo === 'mes' || periodo === 'anio' ? anio : undefined,
        fechaDesde: periodo === 'rango' ? fechaDesde : undefined,
        fechaHasta: periodo === 'rango' ? fechaHasta : undefined,
      });

      // 1. Departamentos con registros
      if (resp.contadoresDepto && resp.contadoresDepto.length > 0) {
        setContadoresDepto(resp.contadoresDepto);
      } else if (resp.contadoresDeptoHoy) {
        const list: ContadorDeptoMetrica[] = [];
        for (const [deptoIdStr, val] of Object.entries(resp.contadoresDeptoHoy)) {
          if (val.incidencias > 0 || val.pares > 0) {
            list.push({
              departamentoId: Number(deptoIdStr),
              departamentoNombre: `Depto ${deptoIdStr}`,
              incidencias: val.incidencias,
              pares: val.pares,
            });
          }
        }
        setContadoresDepto(list);
      } else {
        setContadoresDepto([]);
      }

      // 2. Defectos encontrados en otros departamentos (cruzados)
      const listaCruzados = resp.defectosCruzados || [];
      setRutasCruzadas(resp.rutasCruzadas || []);
      setDefectosCruzados(listaCruzados);
      setTotalDefectosCruzados(
        resp.totalDefectosCruzados ?? listaCruzados.reduce((acc, curr) => acc + curr.defectos, 0)
      );
      setTotalParesCruzados(
        resp.totalParesCruzados ?? listaCruzados.reduce((acc, curr) => acc + curr.pares, 0)
      );
      setTotalTiposCruzados(resp.totalTiposCruzados ?? listaCruzados.length);
      setFiltroRutaSeleccionada(null);
      setMostrarTodosCruzados(false);

      // 3. Top por línea (BOTA), Top por departamento y Top Modelos con Más Defectos
      setTopPorLinea(resp.topSemanal || { BOTA: [] });
      setTopDefectosPorDepto(resp.topSemanalPorDepto || {});
      setTopModelosGlobal(resp.topModelos || []);
      setTopModelosPorDepto(resp.topModelosPorDepto || {});
    } catch (err) {
      console.error('Error al consultar métricas del dashboard:', err);
      setContadoresDepto([]);
      setRutasCruzadas([]);
      setDefectosCruzados([]);
      setTotalDefectosCruzados(0);
      setTotalParesCruzados(0);
      setTotalTiposCruzados(0);
      setFiltroRutaSeleccionada(null);
      setMostrarTodosCruzados(false);
      setTopPorLinea({ BOTA: [] });
      setTopDefectosPorDepto({});
      setTopModelosGlobal([]);
      setTopModelosPorDepto({});
    } finally {
      setCargandoMetricas(false);
    }
  }, [periodo, dia, semana, anioIso, mes, anio, fechaDesde, fechaHasta]);

  useEffect(() => {
    // Si estamos en semana pero aún no se define la semana y hay periodos cargados, esperar
    if (periodo === 'semana' && !semana && periodosDisponibles?.semanas?.length) {
      const ult = periodosDisponibles.semanas[0];
      setAnioIso(ult.anioIso);
      setSemana(ult.semana);
      return;
    }
    void cargarMetricas();
  }, [cargarMetricas, periodo, semana, periodosDisponibles]);

  // Actualización automática al recibir reconexión del backend
  useEffect(() => {
    const handleReachable = () => {
      void cargarMetricas();
    };
    window.addEventListener('backend:reachable', handleReachable);
    return () => window.removeEventListener('backend:reachable', handleReachable);
  }, [cargarMetricas]);

  // Sincronizar URL searchParams con los filtros
  const actualizarFiltrosUrl = useCallback(
    (
      nuevoPeriodo: ModalidadPeriodoRegistro,
      valores?: {
        anio?: number;
        anioIso?: number;
        semana?: number;
        mes?: number;
        dia?: string;
        fechaDesde?: string;
        fechaHasta?: string;
      }
    ) => {
      const p = new URLSearchParams();
      p.set('periodo', nuevoPeriodo);

      if (nuevoPeriodo === 'semana') {
        const aIso = valores?.anioIso ?? anioIso;
        const sem = valores?.semana ?? semana;
        if (aIso) p.set('anioIso', String(aIso));
        if (sem) p.set('semana', String(sem));
      } else if (nuevoPeriodo === 'mes') {
        const a = valores?.anio ?? anio;
        const m = valores?.mes ?? mes;
        if (a) p.set('anio', String(a));
        if (m) p.set('mes', String(m));
      } else if (nuevoPeriodo === 'anio') {
        const a = valores?.anio ?? anio;
        if (a) p.set('anio', String(a));
      } else if (nuevoPeriodo === 'dia') {
        const d = valores?.dia ?? dia;
        if (d) p.set('dia', d);
      } else if (nuevoPeriodo === 'rango') {
        const fd = valores?.fechaDesde ?? fechaDesde;
        const fh = valores?.fechaHasta ?? fechaHasta;
        if (fd) p.set('desde', fd);
        if (fh) p.set('hasta', fh);
      }

      setSearchParams(p, { replace: true });
    },
    [anioIso, semana, anio, mes, dia, fechaDesde, fechaHasta, setSearchParams]
  );

  // Cambiar modalidad de período
  const handleModalidadChange = (nuevaModalidad: ModalidadPeriodoRegistro) => {
    setPeriodo(nuevaModalidad);

    if (nuevaModalidad === 'hoy') {
      actualizarFiltrosUrl('hoy');
    } else if (nuevaModalidad === 'semana') {
      const ultSem = periodosDisponibles?.semanas?.[0];
      const aIso = ultSem ? ultSem.anioIso : anioIso;
      const sem = ultSem ? ultSem.semana : semana;
      if (aIso) setAnioIso(aIso);
      if (sem) setSemana(sem);
      actualizarFiltrosUrl('semana', { anioIso: aIso, semana: sem });
    } else if (nuevaModalidad === 'mes') {
      const ultMes = periodosDisponibles?.meses?.[0];
      const a = ultMes ? ultMes.anio : anio;
      const m = ultMes ? ultMes.mes : mes;
      if (a) setAnio(a);
      if (m) setMes(m);
      actualizarFiltrosUrl('mes', { anio: a, mes: m });
    } else if (nuevaModalidad === 'anio') {
      const ultAnio = periodosDisponibles?.anios?.[0]?.anio || anio;
      if (ultAnio) setAnio(ultAnio);
      actualizarFiltrosUrl('anio', { anio: ultAnio });
    } else if (nuevaModalidad === 'dia') {
      const ultDia = periodosDisponibles?.dias?.[0]?.fecha || hoyIso;
      setDia(ultDia);
      actualizarFiltrosUrl('dia', { dia: ultDia });
    } else if (nuevaModalidad === 'rango') {
      const hoy = periodosDisponibles?.rangoTotal.hoy || hoyIso;
      const fHasta = fechaHasta || hoy;
      let fDesde = fechaDesde;
      if (!fDesde) {
        const dt = new Date(fHasta + 'T12:00:00Z');
        dt.setUTCDate(dt.getUTCDate() - 6);
        fDesde = dt.toISOString().slice(0, 10);
      }
      setFechaDesde(fDesde);
      setFechaHasta(fHasta);
      actualizarFiltrosUrl('rango', { fechaDesde: fDesde, fechaHasta: fHasta });
    }
  };

  // Semanas disponibles para el año ISO seleccionado
  const semanasDelAnioSeleccionado = useMemo(() => {
    return obtenerSemanasDeAnio(periodosDisponibles?.semanas, anioIso);
  }, [periodosDisponibles?.semanas, anioIso]);

  // Descripción legible del período activo
  const periodoActivoDescripcion = useMemo(() => {
    const estadoFiltros: FiltrosRegistroState = {
      periodo,
      anio,
      anioIso,
      semana,
      mes,
      dia,
      fechaDesde,
      fechaHasta,
    };
    return describirPeriodoActivo(estadoFiltros, periodosDisponibles);
  }, [periodo, anio, anioIso, semana, mes, dia, fechaDesde, fechaHasta, periodosDisponibles]);

  // Defectos cruzados filtrados por ruta (si se hizo clic en un flujo) y ordenados por pares
  const rutasCruzadasOrdenadas = useMemo(() => {
    return [...rutasCruzadas].sort((a, b) => b.pares - a.pares);
  }, [rutasCruzadas]);

  const defectosCruzadosFiltrados = useMemo(() => {
    const base = filtroRutaSeleccionada
      ? defectosCruzados.filter((d) => `${d.origenId}_${d.detectorId}` === filtroRutaSeleccionada)
      : defectosCruzados;
    return [...base].sort((a, b) => b.pares - a.pares);
  }, [defectosCruzados, filtroRutaSeleccionada]);

  const defectosCruzadosVisibles = useMemo(() => {
    if (!mostrarTodosCruzados && !filtroRutaSeleccionada) {
      return defectosCruzadosFiltrados.slice(0, 10);
    }
    return defectosCruzadosFiltrados;
  }, [defectosCruzadosFiltrados, mostrarTodosCruzados, filtroRutaSeleccionada]);

  const rutaSeleccionadaInfo = useMemo(() => {
    if (!filtroRutaSeleccionada) return null;
    return (
      rutasCruzadas.find((r) => `${r.origenId}_${r.detectorId}` === filtroRutaSeleccionada) || null
    );
  }, [rutasCruzadas, filtroRutaSeleccionada]);

  // Totales generales calculados del período
  const totalPares = useMemo(() => {
    let par = 0;
    for (const c of contadoresDepto) {
      par += c.pares;
    }
    return par;
  }, [contadoresDepto]);

  // Lista de items de Top 10 para la línea BOTA (filtrable por departamento seleccionado)
  const itemsTopBotaBase = useMemo(() => {
    if (topPorLinea['BOTA']) return topPorLinea['BOTA'];
    const primeraLinea = Object.keys(topPorLinea)[0];
    return primeraLinea ? topPorLinea[primeraLinea] : [];
  }, [topPorLinea]);

  const deptoFiltradoNombre = useMemo(() => {
    if (deptoFiltradoId === null) return null;
    return contadoresDepto.find((d) => d.departamentoId === deptoFiltradoId)?.departamentoNombre ?? null;
  }, [contadoresDepto, deptoFiltradoId]);

  const itemsTopBota = useMemo(() => {
    const base =
      deptoFiltradoId !== null
        ? topDefectosPorDepto[String(deptoFiltradoId)] ??
          itemsTopBotaBase.filter(
            (i) =>
              deptoFiltradoNombre &&
              (i.departamentoNombre || '').toUpperCase() === deptoFiltradoNombre.toUpperCase(),
          )
        : itemsTopBotaBase;
    return [...base].sort((a, b) => (b.pares ?? b.defectos) - (a.pares ?? a.defectos));
  }, [itemsTopBotaBase, topDefectosPorDepto, deptoFiltradoId, deptoFiltradoNombre]);

  const itemsTopModelos = useMemo(() => {
    if (deptoFiltradoId !== null) {
      return topModelosPorDepto[String(deptoFiltradoId)] ?? [];
    }
    return topModelosGlobal;
  }, [deptoFiltradoId, topModelosPorDepto, topModelosGlobal]);

  const totalParesPropios = Math.max(0, totalPares - totalParesCruzados);
  const pctCruzadoNum = totalPares > 0 ? (totalParesCruzados / totalPares) * 100 : 0;
  const pctPropioNum = totalPares > 0 ? 100 - pctCruzadoNum : 0;
  const pctCruzado = pctCruzadoNum.toFixed(1);
  const pctPropio = pctPropioNum.toFixed(1);
  const deptoPrincipal = contadoresDepto[0] ?? null;

  return (
    <div className="flex flex-col gap-4">
      {/* 1. ENCABEZADO CON ACCESOS RÁPIDOS */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-border/80">
        <div>
          <h1 className="fuente-titulos text-2xl sm:text-3xl text-slate-900 tracking-tight">
            Bienvenido, {user?.nombre || user?.usuario}
          </h1>
        </div>
        {esAdmin && (
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => navigate('/kpis')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-marca-primario hover:text-marca-primario transition-colors cursor-pointer"
            >
              <Icon name="analytics" size="15px" />
              <span>Indicadores</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/datos-g')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-marca-primario hover:text-marca-primario transition-colors cursor-pointer"
            >
              <Icon name="table_chart" size="15px" />
              <span>Datos G</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/registro')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-marca-primario hover:text-marca-primario transition-colors cursor-pointer"
            >
              <Icon name="list_alt" size="15px" />
              <span>Registro</span>
            </button>
          </div>
        )}
      </div>

      {/* 2. ESTADO DE TERMINAL */}
      {esAdmin ? (
        <div className="bg-slate-50/70 border border-slate-200/80 rounded-lg px-3.5 py-1.5 flex flex-wrap items-center justify-between text-[11px] text-slate-600 gap-2">
          <div className="flex items-center gap-2">
            <Icon name="devices" size="14px" className="text-slate-400" />
            <span>
              Modo Administrativo:{' '}
              <strong className="text-slate-800">PC de Consulta</strong>
            </span>
            <span className="text-slate-300">|</span>
            {terminalEstado === 'vinculada' && terminal ? (
              <span className="text-emerald-700 font-medium">
                Terminal vinculada: <strong>{terminal.nombre}</strong> ({terminal.departamentoNombre})
              </span>
            ) : (
              <span className="text-slate-500">Sin estación física asignada</span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setModalVinculacionAbierto(true)}
            className="text-marca-primario hover:underline font-semibold cursor-pointer inline-flex items-center gap-1"
            title="Vincular o cambiar estación física"
          >
            <Icon name="key" size="12px" />
            <span>{terminalEstado === 'vinculada' ? 'Cambiar Estación' : 'Vincular Estación'}</span>
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-marca-primario/10 text-marca-primario shrink-0">
              <Icon name="computer" size="20px" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900">
                {terminalEstado === 'vinculada' && terminal
                  ? `Estación de Planta: ${terminal.nombre} (${terminal.departamentoNombre})`
                  : 'Esta computadora no está vinculada a una estación de captura'}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {terminalEstado === 'vinculada'
                  ? 'Habilitada para captura de defectos en piso.'
                  : 'Para capturar defectos, vincula esta PC con el código OTP.'}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant={terminalEstado === 'vinculada' ? 'outline' : 'primary'}
            size="sm"
            onClick={() => setModalVinculacionAbierto(true)}
            className="text-xs shrink-0 cursor-pointer"
          >
            <Icon name="key" size="13px" className="mr-1.5" />
            <span>{terminalEstado === 'vinculada' ? 'Cambiar Estación' : 'Vincular Estación (OTP)'}</span>
          </Button>
        </div>
      )}

      {/* 3. BARRA DE FILTROS TEMPORALES (POR DEFECTO SEMANA, CAMBIABLE A HOY, DÍA, MES, AÑO) */}
      <div className="bg-white border border-border/90 rounded-xl p-3.5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3 select-none">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mr-1">
            <Icon name="filter_list" size="16px" className="text-marca-primario" />
            <span>Filtrar período:</span>
          </div>

          {/* Selector de Modalidad (Hoy, Día, Semana, Mes, Año) */}
          <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 shadow-2xs shrink-0">
            {MODALIDADES_PERIODO_OPCIONES.map((mod) => (
              <button
                key={mod.id}
                type="button"
                onClick={() => handleModalidadChange(mod.id)}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  periodo === mod.id
                    ? 'bg-marca-primario text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                {mod.shortLabel}
              </button>
            ))}
          </div>

          {/* Selectores dependientes de la modalidad */}
          {/* Modalidad AÑO */}
          {periodo === 'anio' && (
            <div className="flex items-center gap-1.5 shrink-0 animate-in fade-in duration-150">
              <select
                value={anio ?? ''}
                disabled={!periodosDisponibles || periodosDisponibles.anios.length === 0}
                onChange={(e) => {
                  const val = e.target.value ? Number(e.target.value) : undefined;
                  setAnio(val);
                  actualizarFiltrosUrl('anio', { anio: val });
                }}
                className="w-24 h-8 bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-brand-accent/50 cursor-pointer"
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

          {/* Modalidad MES */}
          {periodo === 'mes' && (
            <div className="flex items-center gap-1.5 shrink-0 animate-in fade-in duration-150">
              <select
                value={anio ?? ''}
                disabled={!periodosDisponibles || periodosDisponibles.anios.length === 0}
                onChange={(e) => {
                  const val = e.target.value ? Number(e.target.value) : undefined;
                  setAnio(val);
                  actualizarFiltrosUrl('mes', { anio: val, mes: undefined });
                }}
                className="w-24 h-8 bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-brand-accent/50 cursor-pointer"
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
                value={mes ?? ''}
                disabled={!periodosDisponibles || periodosDisponibles.meses.length === 0}
                onChange={(e) => {
                  const val = e.target.value ? Number(e.target.value) : undefined;
                  setMes(val);
                  actualizarFiltrosUrl('mes', { anio, mes: val });
                }}
                className="w-32 h-8 bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-brand-accent/50 cursor-pointer"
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

          {/* Modalidad SEMANA (por defecto) */}
          {periodo === 'semana' && (
            <div className="flex items-center gap-1.5 shrink-0 animate-in fade-in duration-150">
              <select
                value={anioIso ?? ''}
                disabled={!periodosDisponibles || (periodosDisponibles.aniosIso || []).length === 0}
                onChange={(e) => {
                  const val = e.target.value ? Number(e.target.value) : undefined;
                  setAnioIso(val);
                  setSemana(undefined);
                  actualizarFiltrosUrl('semana', { anioIso: val, semana: undefined });
                }}
                className="w-24 h-8 bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-brand-accent/50 cursor-pointer"
                title="Seleccionar año"
              >
                {(!periodosDisponibles || (periodosDisponibles.aniosIso || []).length === 0) && (
                  <option value="">Sin años</option>
                )}
                {(periodosDisponibles?.aniosIso || []).map((a) => (
                  <option key={a.anioIso} value={a.anioIso}>
                    {formatearEtiquetaAnio(a.anioIso)}
                  </option>
                ))}
              </select>

              <select
                value={anioIso && semana ? formatearSemanaIsoCodigo(anioIso, semana) : ''}
                disabled={semanasDelAnioSeleccionado.length === 0}
                onChange={(e) => {
                  const parsed = parsearSemanaIsoCodigo(e.target.value);
                  if (parsed) {
                    setAnioIso(parsed.anioIso);
                    setSemana(parsed.semana);
                    actualizarFiltrosUrl('semana', {
                      anioIso: parsed.anioIso,
                      semana: parsed.semana,
                    });
                  }
                }}
                className="w-36 h-8 bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-brand-accent/50 cursor-pointer"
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

          {/* Modalidad DÍA mediante CalendarioDiaPicker */}
          {periodo === 'dia' && (
            <div className="flex items-center gap-1.5 shrink-0 animate-in fade-in duration-150">
              <CalendarioDiaPicker
                value={dia}
                anio={anio}
                mes={mes}
                aniosDisponibles={periodosDisponibles?.anios || []}
                mesesDisponibles={periodosDisponibles?.meses || []}
                diasDisponibles={periodosDisponibles?.dias || []}
                hoyIso={periodosDisponibles?.rangoTotal.hoy || hoyIso}
                disabled={!periodosDisponibles || periodosDisponibles.anios.length === 0}
                className="w-36"
                onSelectDia={(fechaIso, anioSel, mesSel) => {
                  setDia(fechaIso);
                  setAnio(anioSel);
                  setMes(mesSel);
                  actualizarFiltrosUrl('dia', { dia: fechaIso });
                }}
                onCambiarMesAnio={(nuevoAnio, nuevoMes) => {
                  setAnio(nuevoAnio);
                  setMes(nuevoMes);
                }}
              />
            </div>
          )}

          {/* Modalidad RANGO personalizado */}
          {periodo === 'rango' && (
            <div className="flex items-center gap-1.5 shrink-0 animate-in fade-in duration-150">
              <div className="flex items-center gap-1.5 bg-white border border-slate-300 rounded-lg px-2.5 h-8 shadow-2xs">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Del</span>
                <input
                  type="date"
                  value={fechaDesde || ''}
                  max={fechaHasta || periodosDisponibles?.rangoTotal.hoy || hoyIso}
                  onChange={(e) => {
                    const val = e.target.value || undefined;
                    setFechaDesde(val);
                    actualizarFiltrosUrl('rango', { fechaDesde: val, fechaHasta });
                  }}
                  className="text-xs text-slate-800 font-semibold bg-transparent focus:outline-none cursor-pointer"
                  title="Fecha inicial"
                />
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">al</span>
                <input
                  type="date"
                  value={fechaHasta || ''}
                  min={fechaDesde || undefined}
                  max={periodosDisponibles?.rangoTotal.hoy || hoyIso}
                  onChange={(e) => {
                    const val = e.target.value || undefined;
                    setFechaHasta(val);
                    actualizarFiltrosUrl('rango', { fechaDesde, fechaHasta: val });
                  }}
                  className="text-xs text-slate-800 font-semibold bg-transparent focus:outline-none cursor-pointer"
                  title="Fecha final"
                />
              </div>
            </div>
          )}
        </div>

        {/* Etiqueta descriptiva del período y recarga */}
        <div className="flex items-center justify-between lg:justify-end gap-2 text-xs">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-slate-100 text-slate-700 font-medium text-xs">
            <Icon name="event" size="14px" className="text-slate-500" />
            <span>{periodoActivoDescripcion}</span>
            {cargandoPeriodos && <Spinner size="xs" className="ml-1" />}
          </div>

          <button
            type="button"
            onClick={() => void cargarMetricas()}
            disabled={cargandoMetricas}
            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer"
            title="Actualizar datos"
          >
            <Icon
              name="refresh"
              size="15px"
              className={cargandoMetricas ? 'animate-spin text-marca-primario' : ''}
            />
          </button>
        </div>
      </div>

      {/* 4. RESUMEN EJECUTIVO COMPACTO (3 KPIs) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Pares con Defecto
          </span>
          <p className="mt-1 font-codigo text-2xl font-black text-slate-900 tabular-nums">
            {cargandoMetricas ? '—' : totalPares.toLocaleString('es-MX')}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Detección Cruzada
          </span>
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-baseline gap-1.5">
                <span className="font-codigo text-xl font-black text-amber-600 tabular-nums">
                  {cargandoMetricas ? '—' : `${pctCruzado}%`}
                </span>
                <span className="text-[11px] font-semibold text-slate-500">
                  {totalParesCruzados.toLocaleString('es-MX')} prs
                </span>
              </div>
              <span className="block text-[10px] font-bold uppercase tracking-wide text-amber-700/90">
                Otras áreas
              </span>
            </div>

            <div className="text-right min-w-0">
              <div className="flex items-baseline justify-end gap-1.5">
                <span className="font-codigo text-xl font-black text-emerald-600 tabular-nums">
                  {cargandoMetricas ? '—' : `${pctPropio}%`}
                </span>
                <span className="text-[11px] font-semibold text-slate-500">
                  {totalParesPropios.toLocaleString('es-MX')} prs
                </span>
              </div>
              <span className="block text-[10px] font-bold uppercase tracking-wide text-emerald-700/90">
                En su área
              </span>
            </div>
          </div>
          {!cargandoMetricas && totalPares > 0 && (
            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden flex">
              <div
                className="h-full bg-amber-500 transition-all"
                style={{ width: `${pctCruzadoNum}%` }}
                title={`Otras áreas: ${pctCruzado}%`}
              />
              <div
                className="h-full bg-emerald-500 transition-all"
                style={{ width: `${pctPropioNum}%` }}
                title={`En su área: ${pctPropio}%`}
              />
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Área con Mayor Incidencia
          </span>
          <div className="mt-1 flex items-baseline justify-between gap-2 min-w-0">
            <span className="text-base sm:text-lg font-black uppercase text-slate-900 truncate">
              {cargandoMetricas ? '—' : (deptoPrincipal?.departamentoNombre ?? 'Sin datos')}
            </span>
            {deptoPrincipal && !cargandoMetricas && (
              <span className="font-codigo text-xs font-bold text-slate-600 shrink-0">
                {deptoPrincipal.pares} prs
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 5. CONTADORES INTERACTIVOS POR DEPARTAMENTO */}
      <div className="bg-white rounded-2xl border border-border p-4 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
          <div className="flex items-center gap-2">
            <Icon name="domain" size="18px" className="text-[#1e4f9c]" />
            <h2 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-slate-700">
              Defectos y Pares por Departamento
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {deptoFiltradoNombre && (
              <button
                type="button"
                onClick={() => setDeptoFiltradoId(null)}
                className="inline-flex items-center gap-1 rounded-full border border-marca-primario/40 bg-marca-primario/10 px-2.5 py-0.5 text-[11px] font-bold text-marca-primario hover:bg-marca-primario/15 cursor-pointer"
              >
                <span>Filtrado: {deptoFiltradoNombre}</span>
                <Icon name="close" size="13px" />
              </button>
            )}
            <span className="text-[11px] font-medium text-slate-400">
              Clic en un área para filtrar
            </span>
          </div>
        </div>

        {cargandoMetricas ? (
          <div className="grid grid-flow-col auto-cols-[minmax(145px,1fr)] gap-2.5 overflow-x-auto custom-scrollbar pb-1">
            {[1, 2, 3, 4, 5, 6].map((sk) => (
              <div key={sk} className="border border-slate-200 rounded-xl p-3 space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-6 w-16" />
                <Skeleton className="h-2 w-full" />
              </div>
            ))}
          </div>
        ) : contadoresDepto.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400 italic">
            Sin defectos ni pares registrados en este período.
          </div>
        ) : (
          <div className="grid grid-flow-col auto-cols-[minmax(145px,1fr)] gap-2.5 overflow-x-auto custom-scrollbar pb-1">
            {contadoresDepto.map((depto, idx) => {
              const pctPeso = totalPares > 0 ? (depto.pares / totalPares) * 100 : 0;
              const activo = deptoFiltradoId === depto.departamentoId;
              const esPrimero = idx === 0;
              return (
                <button
                  type="button"
                  key={depto.departamentoId}
                  onClick={() =>
                    setDeptoFiltradoId((prev) =>
                      prev === depto.departamentoId ? null : depto.departamentoId,
                    )
                  }
                  className={`rounded-xl border p-3 text-left transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                    activo
                      ? 'border-marca-primario bg-marca-primario/5 ring-2 ring-marca-primario/25'
                      : 'border-slate-200/90 bg-slate-50/40 hover:bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span
                      className={`text-[11px] font-extrabold uppercase truncate ${
                        esPrimero ? 'text-[#12356e]' : 'text-slate-700'
                      }`}
                      title={depto.departamentoNombre}
                    >
                      {depto.departamentoNombre}
                    </span>
                    <span className="font-codigo text-[10px] font-bold text-slate-500 shrink-0">
                      {pctPeso.toFixed(1)}%
                    </span>
                  </div>

                  <div>
                    <span className="font-codigo text-xl font-black text-slate-900 tabular-nums">
                      {depto.pares}
                    </span>
                    <span className="ml-1 text-[10px] font-semibold text-slate-400">prs</span>
                  </div>

                  <div className="h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        esPrimero ? 'bg-[#12356e]' : 'bg-[#1e4f9c]'
                      }`}
                      style={{ width: `${Math.max(4, Math.min(100, pctPeso))}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 6. TOP 10 DEFECTOS POR LÍNEA — BOTA | TOP MODELOS CON MÁS DEFECTOS */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-stretch">
      <div className="bg-white border border-border rounded-2xl p-4 sm:p-5 shadow-2xs space-y-3 flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
          <div className="flex items-center gap-2">
            <Icon name="leaderboard" size="18px" className="text-[#1e4f9c]" />
            <h2 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-slate-700">
              Top 10 Defectos por Línea — BOTA
            </h2>
            {deptoFiltradoNombre && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 uppercase">
                {deptoFiltradoNombre}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {!cargandoMetricas && (
              <span className="text-[11px] font-semibold text-slate-500">
                {itemsTopBota.length} {itemsTopBota.length === 1 ? 'defecto' : 'defectos'}
              </span>
            )}
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => setVistaTopBota('grafica')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                  vistaTopBota === 'grafica'
                    ? 'bg-white text-[#1e4f9c] shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Gráfica
              </button>
              <button
                type="button"
                onClick={() => setVistaTopBota('tabla')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                  vistaTopBota === 'tabla'
                    ? 'bg-white text-[#1e4f9c] shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Tabla
              </button>
            </div>
          </div>
        </div>

        {cargandoMetricas ? (
          <div className="space-y-2.5 p-2">
            {[1, 2, 3, 4, 5].map((row) => (
              <Skeleton key={row} className="h-6 w-full" />
            ))}
          </div>
        ) : itemsTopBota.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400 italic">
            Sin defectos registrados en la línea BOTA para este filtro.
          </div>
        ) : vistaTopBota === 'grafica' ? (
          (() => {
            const maxParesTop = Math.max(
              ...itemsTopBota.map((it) => it.pares ?? it.defectos),
              1,
            );
            const totalParesTop = itemsTopBota.reduce(
              (acc, it) => acc + (it.pares ?? it.defectos),
              0,
            );
            return (
              <div className="space-y-2">
                {itemsTopBota.map((item, idx) => {
                  const pares = item.pares ?? item.defectos;
                  const pctBar = (pares / maxParesTop) * 100;
                  const pctShare = totalParesTop > 0 ? (pares / totalParesTop) * 100 : 0;
                  const esPrimero = idx === 0;
                  return (
                    <div
                      key={`${item.clave}_${idx}`}
                      title={`Clave ${item.clave} · ${item.defecto} (${item.departamentoNombre || 'General'})`}
                      className="grid grid-cols-12 items-center gap-2 sm:gap-3 py-1 rounded-lg hover:bg-slate-50/80 px-1.5"
                    >
                      <div className="col-span-5 sm:col-span-4 min-w-0 flex items-center gap-2">
                        <span
                          className={`font-codigo text-xs tabular-nums shrink-0 ${
                            esPrimero ? 'font-black text-slate-900' : 'font-semibold text-slate-400'
                          }`}
                        >
                          {idx + 1}.
                        </span>
                        <span
                          className={`text-xs truncate ${
                            esPrimero ? 'font-bold text-slate-900' : 'font-medium text-slate-700'
                          }`}
                        >
                          {item.defecto}
                        </span>
                      </div>

                      <div className="col-span-4 sm:col-span-5">
                        <div className="h-4 w-full rounded-md bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-md transition-all ${
                              esPrimero ? 'bg-[#12356e]' : 'bg-[#1e4f9c]'
                            }`}
                            style={{ width: `${Math.max(2, pctBar)}%` }}
                          />
                        </div>
                      </div>

                      <div className="col-span-3 flex items-center justify-end gap-2.5 min-w-0">
                        <span
                          className="hidden md:inline-block rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 uppercase whitespace-nowrap truncate max-w-[140px]"
                          title={item.departamentoNombre || 'General'}
                        >
                          {item.departamentoNombre || 'General'}
                        </span>
                        <span
                          className={`w-[78px] text-right whitespace-nowrap shrink-0 font-codigo text-xs tabular-nums ${
                            esPrimero ? 'font-black text-slate-900' : 'font-bold text-slate-700'
                          }`}
                        >
                          {pares} <span className="text-[10px] font-normal text-slate-400">({pctShare.toFixed(1)}%)</span>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-[10px] font-extrabold text-slate-500 uppercase border-b border-slate-200">
                <tr>
                  <th className="py-2 px-2 w-[40px] text-center font-mono">Num</th>
                  <th className="py-2 px-2 w-[65px] font-mono text-center">Clave</th>
                  <th className="py-2 px-3">Defecto</th>
                  <th className="py-2 px-3 w-[150px]">Depto Responsable</th>
                  <th className="py-2 px-3 w-[80px] text-right font-bold text-amber-800">
                    Defectos
                  </th>
                  <th className="py-2 px-3 w-[70px] text-right font-bold text-slate-700">
                    Pares
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {itemsTopBota.map((item, idx) => (
                  <tr key={`${item.clave}_${idx}`} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2 px-2 text-center font-mono font-bold text-slate-400">
                      {idx + 1}
                    </td>
                    <td className="py-2 px-2 text-center font-mono font-bold text-brand-primary">
                      {item.clave}
                    </td>
                    <td
                      className="py-2 px-3 text-slate-800 font-medium truncate max-w-[280px] sm:max-w-[400px]"
                      title={item.defecto}
                    >
                      {item.defecto}
                    </td>
                    <td className="py-2 px-3">
                      <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold text-[11px] uppercase tracking-wide">
                        {item.departamentoNombre || 'General'}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-extrabold text-amber-700">
                      {item.defectos}
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-slate-800">
                      {item.pares ?? item.defectos}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 6B. TOP MODELOS CON MÁS DEFECTOS POR DEPARTAMENTO (AFECTADO POR EL FILTRO DE PERÍODO Y DEPARTAMENTO) */}
      <div className="bg-white border border-border rounded-2xl p-4 sm:p-5 shadow-2xs space-y-3 flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5 min-h-[38px]">
          <div className="flex items-center gap-2 min-w-0">
            <Icon name="inventory_2" size="18px" className="text-[#1e4f9c] shrink-0" />
            <h2 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-slate-700 truncate">
              Top Modelos con Más Defectos
            </h2>
            {deptoFiltradoNombre && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 uppercase shrink-0">
                {deptoFiltradoNombre}
              </span>
            )}
          </div>

          {!cargandoMetricas && itemsTopModelos.length > 0 && (
            <span className="text-[11px] font-semibold text-slate-500 shrink-0">
              {itemsTopModelos.length} {itemsTopModelos.length === 1 ? 'modelo' : 'modelos'}
            </span>
          )}
        </div>

        {cargandoMetricas ? (
          <div className="space-y-2.5 p-2">
            {[1, 2, 3, 4, 5].map((row) => (
              <Skeleton key={row} className="h-6 w-full" />
            ))}
          </div>
        ) : itemsTopModelos.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400 italic my-auto">
            Sin modelos con defectos registrados para este filtro.
          </div>
        ) : (
          (() => {
            const maxParesModelo = Math.max(...itemsTopModelos.map((m) => m.pares), 1);
            return (
              <div className="space-y-2">
                {itemsTopModelos.map((item, idx) => {
                  const pctBar = (item.pares / maxParesModelo) * 100;
                  const esPrimero = idx === 0;
                  return (
                    <div
                      key={`${item.modelo}_${item.departamentoId}_${idx}`}
                      title={
                        item.descripcion
                          ? `${item.modelo} · ${item.descripcion} · ${item.departamentoNombre} (${item.pares} ${item.pares === 1 ? 'par' : 'pares'})`
                          : `${item.modelo} · ${item.departamentoNombre} (${item.pares} ${item.pares === 1 ? 'par' : 'pares'})`
                      }
                      className="grid grid-cols-12 items-center gap-2 sm:gap-3 py-1 rounded-lg hover:bg-slate-50/80 px-1.5"
                    >
                      <div className="col-span-5 sm:col-span-4 min-w-0 flex items-center gap-2">
                        <span
                          className={`font-codigo text-xs tabular-nums shrink-0 ${
                            esPrimero ? 'font-black text-slate-900' : 'font-semibold text-slate-400'
                          }`}
                        >
                          {idx + 1}.
                        </span>
                        <span
                          className={`font-codigo text-xs shrink-0 ${
                            esPrimero ? 'font-black text-slate-900' : 'font-bold text-slate-800'
                          }`}
                        >
                          {item.modelo}
                        </span>
                        {item.descripcion && (
                          <span className="text-[11px] text-slate-400 truncate">
                            {item.descripcion}
                          </span>
                        )}
                      </div>

                      <div className="col-span-4 sm:col-span-5">
                        <div className="h-4 w-full rounded-md bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-md transition-all ${
                              esPrimero ? 'bg-[#12356e]' : 'bg-[#1e4f9c]'
                            }`}
                            style={{ width: `${Math.max(2, pctBar)}%` }}
                          />
                        </div>
                      </div>

                      <div className="col-span-3 flex items-center justify-end gap-2 min-w-0">
                        {item.departamentoNombre && (
                          <span
                            className="hidden md:inline-block rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 uppercase whitespace-nowrap truncate max-w-[110px]"
                            title={item.departamentoNombre}
                          >
                            {item.departamentoNombre}
                          </span>
                        )}
                        <span
                          className={`w-[54px] text-right whitespace-nowrap shrink-0 font-codigo text-xs tabular-nums ${
                            esPrimero ? 'font-black text-slate-900' : 'font-bold text-slate-700'
                          }`}
                        >
                          {item.pares.toLocaleString('es-MX')}{' '}
                          <span className="text-[10px] font-normal text-slate-400">
                            {item.pares === 1 ? 'par' : 'prs'}
                          </span>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()
        )}
      </div>
      </div>

      {/* 7. DEFECTOS ENCONTRADOS EN OTROS DEPARTAMENTOS (2 COLUMNAS: FLUJOS | DETALLE) */}
      <div className="bg-white border border-border rounded-2xl p-4 sm:p-5 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-700 shrink-0">
              <Icon name="compare_arrows" size="18px" />
            </div>
            <div>
              <h2 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-slate-800">
                Defectos Encontrados en Otros Departamentos
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Defectos generados en una etapa previa e interceptados en un departamento posterior.
              </p>
            </div>
          </div>

          {!cargandoMetricas && (
            <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto flex-wrap">
              {rutaSeleccionadaInfo && (
                <button
                  type="button"
                  onClick={() => setFiltroRutaSeleccionada(null)}
                  className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-900 bg-amber-100 hover:bg-amber-200 border border-amber-300 px-2.5 py-1 rounded-md transition-colors cursor-pointer"
                >
                  <span>
                    {rutaSeleccionadaInfo.origenNombre} → {rutaSeleccionadaInfo.detectorNombre}
                  </span>
                  <Icon name="close" size="14px" />
                </button>
              )}
              <span className="text-[11px] font-bold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-md border border-slate-200">
                {totalDefectosCruzados} def ({totalParesCruzados} prs) • {totalTiposCruzados} tipos
              </span>
            </div>
          )}
        </div>

        {cargandoMetricas ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 space-y-2">
              {[1, 2, 3, 4].map((r) => (
                <Skeleton key={r} className="h-9 w-full" />
              ))}
            </div>
            <div className="lg:col-span-7 space-y-2">
              {[1, 2, 3, 4].map((r) => (
                <Skeleton key={r} className="h-9 w-full" />
              ))}
            </div>
          </div>
        ) : rutasCruzadas.length === 0 && defectosCruzadosFiltrados.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400 italic bg-slate-50/40 rounded-lg border border-dashed border-slate-200">
            No se detectaron defectos de otros departamentos en este período.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Izquierda: Flujos con barras de progreso */}
            <div className="lg:col-span-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Flujos de detección (clic para filtrar)
                </span>
                {filtroRutaSeleccionada && (
                  <button
                    type="button"
                    onClick={() => setFiltroRutaSeleccionada(null)}
                    className="text-[11px] font-bold text-[#1e4f9c] hover:underline cursor-pointer"
                  >
                    Ver todos
                  </button>
                )}
              </div>

              <div className="space-y-1.5">
                {(() => {
                  const maxParesRuta = Math.max(...rutasCruzadasOrdenadas.map((r) => r.pares), 1);
                  return rutasCruzadasOrdenadas.map((ruta) => {
                    const claveRuta = `${ruta.origenId}_${ruta.detectorId}`;
                    const estaSeleccionada = filtroRutaSeleccionada === claveRuta;
                    const ancho = (ruta.pares / maxParesRuta) * 100;
                    return (
                      <button
                        type="button"
                        key={claveRuta}
                        onClick={() =>
                          setFiltroRutaSeleccionada((prev) =>
                            prev === claveRuta ? null : claveRuta,
                          )
                        }
                        className={`w-full rounded-xl border p-2.5 text-left transition-all cursor-pointer space-y-1.5 ${
                          estaSeleccionada
                            ? 'border-amber-400 bg-amber-50/80 ring-2 ring-amber-400/30'
                            : 'border-slate-200 bg-slate-50/50 hover:bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-1.5 font-bold min-w-0">
                            <span className="text-amber-800 uppercase truncate">
                              {ruta.origenNombre}
                            </span>
                            <span className="text-slate-400">→</span>
                            <span className="text-[#1e4f9c] uppercase truncate">
                              {ruta.detectorNombre}
                            </span>
                          </div>
                          <span className="font-codigo font-bold text-slate-800 shrink-0 tabular-nums">
                            {ruta.pares} prs{' '}
                            <span className="text-[10px] font-normal text-slate-400">
                              ({ruta.defectos} def)
                            </span>
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-amber-600"
                            style={{ width: `${Math.max(4, ancho)}%` }}
                          />
                        </div>
                      </button>
                    );
                  });
                })()}
              </div>
            </div>

            {/* Derecha: Lista compacta de defectos cruzados */}
            <div className="lg:col-span-7 space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                Detalle de defectos cruzados
              </span>

              {defectosCruzadosFiltrados.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400 italic bg-slate-50/40 rounded-lg border border-dashed border-slate-200">
                  No hay defectos para el flujo seleccionado.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden">
                  {defectosCruzadosVisibles.map((item, idx) => (
                    <div
                      key={`${item.clave}_${item.origenId}_${item.detectorId}_${idx}`}
                      className="flex items-center justify-between gap-3 px-3 py-2 hover:bg-slate-50/80 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-codigo text-[11px] font-bold text-slate-400 shrink-0">
                            {idx + 1}.
                          </span>
                          <span
                            className="text-xs font-semibold text-slate-800 truncate"
                            title={item.defecto}
                          >
                            {item.defecto}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 text-[10px] font-bold uppercase flex-wrap">
                          <span className="rounded bg-amber-50 text-amber-800 border border-amber-200/80 px-1.5 py-0.5">
                            {item.origenNombre}
                          </span>
                          <span className="text-slate-400">→</span>
                          <span className="rounded bg-sky-50 text-sky-800 border border-sky-200/80 px-1.5 py-0.5">
                            en {item.detectorNombre}
                          </span>
                          <span className="font-codigo font-normal text-slate-400 ml-1">
                            #{item.clave}
                          </span>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="block font-codigo text-sm font-black text-slate-900 tabular-nums">
                          {item.pares} <span className="text-[10px] font-normal text-slate-400">prs</span>
                        </span>
                        <span className="block font-codigo text-[10px] font-bold text-amber-700 tabular-nums">
                          {item.defectos} def
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {!filtroRutaSeleccionada && defectosCruzadosFiltrados.length > 10 && (
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-slate-500">
                    Mostrando {defectosCruzadosVisibles.length} de {defectosCruzadosFiltrados.length} tipos
                  </span>
                  <button
                    type="button"
                    onClick={() => setMostrarTodosCruzados((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#1e4f9c] hover:underline py-1 px-2 rounded-md hover:bg-slate-50 cursor-pointer"
                  >
                    <span>
                      {mostrarTodosCruzados
                        ? 'Mostrar solo Top 10'
                        : `Ver todos (${defectosCruzadosFiltrados.length})`}
                    </span>
                    <Icon
                      name={mostrarTodosCruzados ? 'expand_less' : 'expand_more'}
                      size="16px"
                    />
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Modal de vinculación de terminal física */}
      <TerminalVinculacionModal
        isOpen={modalVinculacionAbierto}
        onClose={() => setModalVinculacionAbierto(false)}
        onSuccess={recargar}
      />
    </div>
  );
}
