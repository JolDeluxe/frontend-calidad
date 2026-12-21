import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { toast } from '@/components/ui/toast';
import { ModuloLineaLayoutHeader } from '@/shared/components/modulo-linea-layout-header';
import { ApiError, connectivityState } from '@/lib/api/http-client';
import { InspeccionesTabla } from '../components/inspecciones-tabla';
import { DefectoModalCaptura } from '../components/defecto-modal-captura';
import { usePermissions } from '@/shared/hooks/use-permissions';
import { DefectoCancelarModal } from '../components/defecto-cancelar-modal';
import { InspeccionDetalleModal } from '../components/inspeccion-detalle-modal';
import { inspeccionesApi } from '../api/inspecciones-api';
import {
  inspeccionesOfflineService,
  type ResumenColaOffline,
} from '../services/inspecciones-offline.service';
import { useAuthSession } from '@/providers/auth-provider';
import { useTerminalStatus } from '@/features/terminales/hooks/use-terminal-status';
import { terminalStorage } from '@/features/terminales/services/terminal-storage';
import { TerminalVinculacionModal } from '@/features/terminales/components/terminal-vinculacion-modal';
import { RespaldoOfflineModal } from '../components/respaldo-offline-modal';
import { ResumenSemanalTerminalModal } from '../components/resumen-semanal-terminal-modal';
import type {
  InspeccionFilaResponse,
  LineaOperativa,
  TerminalCatalogoItem,
} from '../types/inspecciones.types';
import {
  formatearEtiquetaAnio,
  formatearEtiquetaSemana,
  formatearSemanaIsoCodigo,
  parsearSemanaIsoCodigo,
} from '@/features/registro/utils/filtros-registro';
import type { Departamento } from '@/features/departamentos/types/departamentos.types';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const MEXICO_UTC_OFFSET_MS = 6 * 60 * 60 * 1000;

function getFechaLocalMexico(now: Date = new Date()): {
  anio: number;
  mes: number;
  dia: number;
  diaSemanaIso: number; // 1=Lun .. 7=Dom
} {
  const mx = new Date(now.getTime() - MEXICO_UTC_OFFSET_MS);
  const utcDay = mx.getUTCDay();
  return {
    anio: mx.getUTCFullYear(),
    mes: mx.getUTCMonth() + 1,
    dia: mx.getUTCDate(),
    diaSemanaIso: utcDay === 0 ? 7 : utcDay,
  };
}

function getSemanaCalidadDesdeYMD(anio: number, mes: number, dia: number): {
  anioIso: number;
  semana: number;
} {
  const base = new Date(Date.UTC(anio, mes - 1, dia));
  const shifted = new Date(base.getTime() - 2 * MS_PER_DAY);
  const target = new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()));
  const dayNr = target.getUTCDay() === 0 ? 7 : target.getUTCDay();
  target.setUTCDate(target.getUTCDate() + 4 - dayNr);
  const anioIso = target.getUTCFullYear();
  const primerDia = new Date(Date.UTC(anioIso, 0, 1));
  const semana = Math.ceil(((target.getTime() - primerDia.getTime()) / MS_PER_DAY + 1) / 7);
  return { anioIso, semana };
}

function obtenerSemanaActualCalidad(now: Date = new Date()): { anioIso: number; semana: number } {
  const p = getFechaLocalMexico(now);
  return getSemanaCalidadDesdeYMD(p.anio, p.mes, p.dia);
}

/**
 * Semana por defecto para Histórico:
 * - Jueves a martes: semana operativa actual.
 * - Miércoles (día de corte): semana operativa anterior.
 */
function obtenerSemanaDefaultCalidad(now: Date = new Date()): { anioIso: number; semana: number } {
  const p = getFechaLocalMexico(now);
  if (p.diaSemanaIso === 3) {
    const prev = new Date(Date.UTC(p.anio, p.mes - 1, p.dia) - 7 * MS_PER_DAY);
    return getSemanaCalidadDesdeYMD(prev.getUTCFullYear(), prev.getUTCMonth() + 1, prev.getUTCDate());
  }
  return getSemanaCalidadDesdeYMD(p.anio, p.mes, p.dia);
}

function generarTodasLasSemanasDeAnio(
  anioIso: number,
  semanaActual: { anioIso: number; semana: number },
): Array<{ anioIso: number; semana: number; codigo: string }> {
  const maxEnAnio = getSemanaCalidadDesdeYMD(anioIso, 12, 30).semana;
  const limiteSuperior =
    anioIso === semanaActual.anioIso
      ? Math.min(maxEnAnio, semanaActual.semana)
      : anioIso > semanaActual.anioIso
      ? 0
      : maxEnAnio;

  const lista: Array<{ anioIso: number; semana: number; codigo: string }> = [];
  for (let sem = limiteSuperior; sem >= 1; sem--) {
    lista.push({
      anioIso,
      semana: sem,
      codigo: formatearSemanaIsoCodigo(anioIso, sem),
    });
  }
  return lista;
}

const ROLES_CON_CAMBIO_DEPTO = ['SUPER_ADMIN', 'ADMIN', 'COORD'];
const TOAST_SYNC_PENDIENTE_ID = 'toast-sync-pendiente';
const CACHE_FILAS_KEY_PREFIX = 'mbc_inspecciones_filas_cache_v1_';

function leerCacheFilasServidor(scopeId?: number | string, verEliminados?: boolean): InspeccionFilaResponse[] {
  if (typeof window === 'undefined') return [];
  if (scopeId === undefined || scopeId === '') return [];
  try {
    const sufijo = verEliminados ? 'del' : 'act';
    const key = `${CACHE_FILAS_KEY_PREFIX}${scopeId}_${sufijo}`;
    const raw = window.localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
    return [];
  } catch {
    return [];
  }
}

function guardarCacheFilasServidor(
  items: InspeccionFilaResponse[],
  scopeId?: number | string,
  verEliminados?: boolean,
): void {
  if (typeof window === 'undefined') return;
  if (scopeId === undefined || scopeId === '') return;
  try {
    const sufijo = verEliminados ? 'del' : 'act';
    const key = `${CACHE_FILAS_KEY_PREFIX}${scopeId}_${sufijo}`;
    const payload = JSON.stringify(items.slice(0, 120));
    window.localStorage.setItem(key, payload);
  } catch {
    // Ignorar errores de cuota
  }
}

function reconciliarFilasLocalesYServidor(
  filasLocales: InspeccionFilaResponse[],
  filasServidor: InspeccionFilaResponse[],
  busqueda?: string,
): InspeccionFilaResponse[] {
  const foliosServidor = new Set(
    filasServidor.map((f) => f.folio?.trim().toUpperCase()).filter(Boolean),
  );
  const localesSinDuplicar = filasLocales.filter((f) => {
    const folioNorm = f.folio?.trim().toUpperCase();
    if (folioNorm && foliosServidor.has(folioNorm)) return false;
    return true;
  });

  let servidorFiltrado = filasServidor;
  if (busqueda && busqueda.trim().length > 0) {
    const q = busqueda.trim().toLowerCase();
    servidorFiltrado = filasServidor.filter(
      (r) =>
        r.lote?.toLowerCase().includes(q) ||
        r.modelo?.toLowerCase().includes(q) ||
        r.descripcion?.toLowerCase().includes(q) ||
        String(r.defectoClave ?? '').toLowerCase().includes(q) ||
        r.defectoNombre?.toLowerCase().includes(q) ||
        r.lista?.toLowerCase().includes(q) ||
        r.usuario?.toLowerCase().includes(q),
    );
  }

  return [...localesSinDuplicar, ...servidorFiltrado];
}

export function InspeccionesPage() {
  const { user, isOfflineMode, refreshSession } = useAuthSession();
  const [searchParams, setSearchParams] = useSearchParams();

  // Integración física de terminal
  const {
    estado: terminalEstado,
    terminal,
    esOffline: terminalOffline,
    errorMensaje: terminalError,
    recargar: recargarTerminal,
  } = useTerminalStatus();
  const [modalVinculacionAbierto, setModalVinculacionAbierto] = useState(false);
  const [modalRespaldoAbierto, setModalRespaldoAbierto] = useState(false);

  // Estado de la cola offline y conectividad
  const [resumenCola, setResumenCola] = useState<ResumenColaOffline>({
    pendientes: 0,
    sincronizando: 0,
    erroresReintentables: 0,
    requierenRevision: 0,
    contingencias: 0,
    items: [],
  });
  const [sincronizandoManual, setSincronizandoManual] = useState(false);
  const [backendReachable, setBackendReachable] = useState<boolean>(() =>
    connectivityState.isBackendReachable(),
  );
  const cachedServerItemsRef = useRef<InspeccionFilaResponse[]>([]);

  useEffect(() => {
    const unsubscribe = inspeccionesOfflineService.subscribe((nuevoResumen) => {
      setResumenCola(nuevoResumen);
    });
    return unsubscribe;
  }, []);

  const rolCodigo = user?.rol?.codigo || '';
  const esInspector = rolCodigo === 'INSPECTOR' || rolCodigo === 'INSPECTOR_ADMIN';
  const puedeCapturar = esInspector;
  // Eliminar/recuperar defectos y ver la papelera: SUPER_ADMIN, ADMIN o INSPECTOR en su estación/departamento
  const { can } = usePermissions();
  const puedeEliminar = can('defectos.eliminar') || esInspector;
  const puedeCambiarDepto = ROLES_CON_CAMBIO_DEPTO.includes(rolCodigo);

  // Estados de Filtros sincronizados con la URL
  const periodoRaw = searchParams.get('periodo');
  const periodo = (
    periodoRaw === 'hoy' || periodoRaw === 'ultimos' || periodoRaw === 'todos' || periodoRaw === 'semana'
      ? periodoRaw === 'semana'
        ? 'todos'
        : periodoRaw
      : 'ultimos'
  ) as 'hoy' | 'ultimos' | 'todos';
  const busquedaParam = searchParams.get('q') || '';
  const semanaActualCalidad = useMemo(() => obtenerSemanaActualCalidad(), []);
  const semanaDefaultCalidad = useMemo(() => obtenerSemanaDefaultCalidad(), []);
  const aniosCalidadDisponibles = useMemo(() => {
    const anios: number[] = [];
    for (let y = semanaActualCalidad.anioIso; y >= 2024; y--) {
      anios.push(y);
    }
    return anios;
  }, [semanaActualCalidad.anioIso]);

  const anioIsoParam = searchParams.get('anioIso') ? Number(searchParams.get('anioIso')) : undefined;
  const semanaParam = searchParams.get('semana') ? Number(searchParams.get('semana')) : undefined;
  const anioIsoEfectivo = anioIsoParam ?? semanaDefaultCalidad.anioIso;
  const semanaEfectiva = semanaParam ?? semanaDefaultCalidad.semana;
  const deptoParam = searchParams.get('depto') || '';
  const terminalParam = searchParams.get('terminal') || '';
  const lineaParamRaw = searchParams.get('lineaId');
  const lineaParam = lineaParamRaw ? Number(lineaParamRaw) : undefined;
  const verEliminados = searchParams.get('eliminados') === 'true' && puedeEliminar;

  const [conteoHoy, setConteoHoy] = useState<number | null>(null);

  const [inputBusqueda, setInputBusqueda] = useState(busquedaParam);
  const [items, setItems] = useState<InspeccionFilaResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorConsulta, setErrorConsulta] = useState<string | null>(null);
  const [mostrandoDatosLocales, setMostrandoDatosLocales] = useState(false);
  const [destacadosIds, setDestacadosIds] = useState<Array<string | number>>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [page, setPage] = useState(1);
  const [cargandoMas, setCargandoMas] = useState(false);
  const [totalPages, setTotalPages] = useState(1);

  // Catálogos auxiliares
  const [departamentos, setDepartamentos] = useState<Departamento[]>([]);
  const [lineas, setLineas] = useState<LineaOperativa[]>([]);
  const [deptoAuditor, setDeptoAuditor] = useState<Departamento | null>(null);
  const [terminalesActivas, setTerminalesActivas] = useState<TerminalCatalogoItem[]>([]);
  const [terminalSeleccionada, setTerminalSeleccionada] = useState<TerminalCatalogoItem | null>(null);

  // Modales
  const [modalCapturaAbierto, setModalCapturaAbierto] = useState(false);
  const [modalResumenSemanalAbierto, setModalResumenSemanalAbierto] = useState(false);
  const [itemACancelar, setItemACancelar] = useState<InspeccionFilaResponse | null>(null);
  const [modalCancelarAbierto, setModalCancelarAbierto] = useState(false);
  const [itemDetalle, setItemDetalle] = useState<InspeccionFilaResponse | null>(null);
  const [modalDetalleAbierto, setModalDetalleAbierto] = useState(false);
  const [mostrarBotonArriba, setMostrarBotonArriba] = useState(false);

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestSeqRef = useRef<number>(0);

  // Detectar scroll para mostrar el botón de regresar arriba
  useEffect(() => {
    // Buscar el contenedor con scroll (main o window)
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

  // Sincronizar input con cambios de URL
  useEffect(() => {
    setInputBusqueda(busquedaParam);
  }, [busquedaParam]);

  // Cargar catálogos
  useEffect(() => {
    let cancelado = false;
    const cargar = async () => {
      const cargarDesdeCacheLocal = async () => {
        let parsedDeptos: Departamento[] = [];
        try {
          const dStr = localStorage.getItem('mbc_cache_departamentos_v1');
          if (dStr) {
            const parsed = JSON.parse(dStr);
            if (Array.isArray(parsed) && parsed.length > 0) {
              parsedDeptos = parsed;
              setDepartamentos(parsed);
            }
          }
          const lStr = localStorage.getItem('mbc_cache_lineas_v1');
          if (lStr) {
            const parsedLineas = JSON.parse(lStr);
            if (Array.isArray(parsedLineas) && parsedLineas.length > 0) {
              setLineas(parsedLineas);
            }
          }
        } catch {}

        if (parsedDeptos.length === 0) {
          parsedDeptos = [
            { id: 6, codigo: 'MONTADO', nombre: 'MONTADO', numeroLineas: 2, estado: 'ACTIVO' },
          ];
          setDepartamentos(parsedDeptos);
        }

        const perfilLocal = terminal ?? (await terminalStorage.getProfileFromIdb());
        if (!cancelado) {
          if (deptoParam && parsedDeptos.length > 0) {
            const enc = parsedDeptos.find((d) => d.id === Number(deptoParam));
            if (enc) {
              setDeptoAuditor(enc);
              return;
            }
          }

          if (perfilLocal) {
            const enc = parsedDeptos.find((d) => d.id === perfilLocal.departamentoId);
            const numLineas =
              enc?.numeroLineas ??
              perfilLocal.numeroLineas ??
              (perfilLocal.departamentoCodigo === 'MONTADO' ? 2 : 1);
            setDeptoAuditor({
              id: perfilLocal.departamentoId,
              codigo: perfilLocal.departamentoCodigo,
              nombre: perfilLocal.departamentoNombre,
              numeroLineas: numLineas,
              estado: 'ACTIVO',
            } as Departamento);
          } else if (!esInspector) {
            // Perfiles administrativos (SUPER_ADMIN, ADMIN, etc.): seleccionar Montado por defecto si no hay terminal física vinculada
            const montado =
              parsedDeptos.find((d) => d.codigo === 'MONTADO') ||
              parsedDeptos[0];
            if (montado) {
              setDeptoAuditor(montado);
            }
          }
        }
      };

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        await cargarDesdeCacheLocal();
        return;
      }

      try {
        const [deptosRes, lineasRes, terminalesRes] = await Promise.all([
          inspeccionesApi.getDepartamentos(),
          inspeccionesApi.getLineas(),
          puedeCambiarDepto
            ? inspeccionesApi.getTerminalesActivas().catch(() => [] as TerminalCatalogoItem[])
            : Promise.resolve([] as TerminalCatalogoItem[]),
        ]);
        if (!cancelado) {
          setDepartamentos(deptosRes);
          setLineas(lineasRes);
          setTerminalesActivas(terminalesRes);

          try {
            localStorage.setItem('mbc_cache_departamentos_v1', JSON.stringify(deptosRes));
            localStorage.setItem('mbc_cache_lineas_v1', JSON.stringify(lineasRes));
          } catch {}

          // Si el usuario tiene departamento asignado o está en una terminal física vinculada
          const userDeptos = (user as any)?.departamentos || [];
          const deptosDeLineaInit = (lId: number) =>
            new Set(
              deptosRes
                .filter((d) => (d.lineasAsociadas || []).some((la) => la.lineaId === lId))
                .map((d) => d.id),
            );

          if (puedeCambiarDepto && !esInspector && terminalesRes.length > 0) {
            const idsPermitidosLinea = lineaParam ? deptosDeLineaInit(lineaParam) : null;
            const terminalesCandidatas = idsPermitidosLinea
              ? terminalesRes.filter(
                  (t) =>
                    idsPermitidosLinea.has(t.departamentoPrincipalId) ||
                    t.departamentosIds.some((id) => idsPermitidosLinea.has(id)),
                )
              : terminalesRes;

            let termElegida: TerminalCatalogoItem | undefined;
            if (terminalParam) {
              termElegida = terminalesCandidatas.find((t) => t.id === Number(terminalParam));
            } else if (deptoParam) {
              termElegida =
                terminalesCandidatas.find((t) => t.departamentoPrincipalId === Number(deptoParam)) ||
                terminalesCandidatas.find((t) => t.departamentosIds.includes(Number(deptoParam)));
            }
            if (!termElegida && terminalesCandidatas.length > 0) {
              termElegida =
                terminalesCandidatas.find((t) => t.departamentos.some((d) => d.codigo === 'MONTADO')) ||
                terminalesCandidatas[0];
            }
            if (termElegida) {
              setTerminalSeleccionada(termElegida);
              const enc = deptosRes.find((d) => d.id === termElegida!.departamentoPrincipalId);
              if (enc) setDeptoAuditor(enc);
            } else {
              setTerminalSeleccionada(null);
              const primerDeptoLinea = idsPermitidosLinea
                ? deptosRes.find((d) => idsPermitidosLinea.has(d.id))
                : deptosRes[0];
              setDeptoAuditor(primerDeptoLinea || null);
            }
          } else if (deptoParam) {
            const enc = deptosRes.find((d) => d.id === Number(deptoParam));
            if (enc) setDeptoAuditor(enc);
          } else if (esInspector && terminalEstado === 'vinculada' && terminal) {
            // En una terminal física vinculada, la vista por defecto del inspector es siempre el departamento de la estación
            const enc = deptosRes.find((d) => d.id === terminal.departamentoId);
            if (enc) setDeptoAuditor(enc);
          } else if (userDeptos.length > 0) {
            const primerDeptoId = userDeptos[0].departamentoId || userDeptos[0].id;
            const enc = deptosRes.find((d) => d.id === primerDeptoId);
            if (enc) setDeptoAuditor(enc);
          } else if (!esInspector) {
            // Solo para perfiles administrativos/consulta se preselecciona el primer departamento si no hay filtro
            const montado = deptosRes.find((d) => d.codigo === 'MONTADO') || deptosRes[0];
            if (montado) setDeptoAuditor(montado);
          } else {
            setDeptoAuditor(null);
          }
        }
      } catch (err) {
        console.warn('[Offline] Error cargando catálogos de inspecciones (usando perfil de terminal local)', err);
        await cargarDesdeCacheLocal();
      }
    };
    void cargar();
    return () => {
      cancelado = true;
    };
  }, [user, deptoParam, terminalParam, lineaParam, terminal, isOfflineMode, terminalOffline, terminalEstado, esInspector, puedeCambiarDepto]);

  // Consultar filas de inspección (combinando MySQL + capturas locales en cola de IndexedDB)
  const cargarRegistros = useCallback(
    async (pageTarget = 1, append = false, options?: { skipServerIfUnreachable?: boolean }) => {
      const reqSeq = ++requestSeqRef.current;
      if (append) {
        setCargandoMas(true);
      } else {
        setIsLoading(true);
      }

      const perfilLocal = terminal ?? (await terminalStorage.getProfileFromIdb());
      const usarTerminalSeleccionada =
        puedeCambiarDepto && !esInspector && Boolean(terminalSeleccionada);
      const terminalFiltroId = usarTerminalSeleccionada
        ? terminalSeleccionada!.id
        : terminalEstado === 'vinculada' && terminal
        ? terminal.id
        : terminalSeleccionada?.id;
      const deptoFiltroId = deptoAuditor?.id ?? perfilLocal?.departamentoId;
      const cacheScopeId = terminalFiltroId ? `term_${terminalFiltroId}` : deptoFiltroId;

      if (!append) {
        cachedServerItemsRef.current = leerCacheFilasServidor(cacheScopeId, verEliminados);
      }

      const filasLocales = await inspeccionesOfflineService.obtenerFilasEnColaLocal({
        terminalId: terminalFiltroId,
        departamentoAuditoriaId: deptoFiltroId,
        busqueda: busquedaParam || undefined,
        soloEliminados: verEliminados,
      });
      if (reqSeq !== requestSeqRef.current) return;

      const sinConexionActiva =
        (typeof navigator !== 'undefined' && navigator.onLine === false) ||
        (options?.skipServerIfUnreachable && !connectivityState.isBackendReachable());

      if (sinConexionActiva) {
        const combinadas = reconciliarFilasLocalesYServidor(
          filasLocales,
          cachedServerItemsRef.current,
          busquedaParam,
        );
        setItems(combinadas);
        setTotalItems(combinadas.length);
        setPage(1);
        setTotalPages(1);
        setErrorConsulta(null);
        setMostrandoDatosLocales(true);
        setIsLoading(false);
        setCargandoMas(false);
        return;
      }

      try {
        const esHistoricoPorSemana = periodo === 'todos';
        const resp = await inspeccionesApi.getFilasInspeccion({
          periodo: esHistoricoPorSemana ? 'semana' : periodo,
          busqueda: busquedaParam || undefined,
          ...(terminalFiltroId
            ? { terminalId: terminalFiltroId }
            : { departamentoAuditoriaId: deptoFiltroId }),
          ...(esHistoricoPorSemana
            ? {
                anioIso: anioIsoEfectivo,
                semana: semanaEfectiva,
              }
            : {}),
          soloEliminados: verEliminados,
          page: pageTarget,
          limit: periodo === 'ultimos' ? 30 : 100,
        });
        if (reqSeq !== requestSeqRef.current) return;

        if (periodo === 'hoy' && !busquedaParam && !verEliminados) {
          setConteoHoy(resp.total + filasLocales.length);
        }

        setErrorConsulta(null);
        setMostrandoDatosLocales(filasLocales.length > 0);

        if (append) {
          cachedServerItemsRef.current = [...cachedServerItemsRef.current, ...resp.items];
          const combinadas = reconciliarFilasLocalesYServidor(
            filasLocales,
            cachedServerItemsRef.current,
          );
          setItems(combinadas);
        } else {
          cachedServerItemsRef.current = resp.items;
          if (!busquedaParam) {
            guardarCacheFilasServidor(resp.items, cacheScopeId, verEliminados);
          }
          const combinadas = reconciliarFilasLocalesYServidor(filasLocales, resp.items);
          setItems(combinadas);
        }
        setTotalItems(resp.total + filasLocales.length);
        setPage(pageTarget);
        setTotalPages(resp.totalPages || 1);
      } catch (err: any) {
        if (reqSeq !== requestSeqRef.current) return;
        const es401 = err instanceof ApiError && err.statusCode === 401;
        const esErrorNegocio =
          err instanceof ApiError && err.statusCode >= 400 && err.statusCode < 500 && !es401;
        const esErrorHttp = err instanceof ApiError && err.statusCode >= 400 && !es401;

        if (es401) {
          // En modo offline o transición con sesión local, un 401 de consulta del historial
          // no debe alarmar al inspector con un toast ni bloquear la UI; se opera con caché local.
          setErrorConsulta(null);
        } else if (esErrorNegocio) {
          console.error('Error al consultar inspecciones', err);
          setErrorConsulta(err?.message || 'Error al consultar historial de inspecciones');
          toast.error(err?.message || 'Error al consultar historial de inspecciones', {
            title: 'Error de Consulta',
          });
        } else if (esErrorHttp) {
          setErrorConsulta(
            err?.message || 'El servidor respondió con un error al consultar las inspecciones.',
          );
        } else {
          // Error de red / conexión rechazada
          setErrorConsulta(null);
        }

        if (!append) {
          const combinadas = reconciliarFilasLocalesYServidor(
            filasLocales,
            cachedServerItemsRef.current,
            busquedaParam,
          );
          setItems(combinadas);
          setTotalItems(combinadas.length);
          setMostrandoDatosLocales(true);
        }
      } finally {
        if (reqSeq === requestSeqRef.current) {
          setIsLoading(false);
          setCargandoMas(false);
        }
      }
    },
    [
      periodo,
      busquedaParam,
      deptoAuditor,
      terminalSeleccionada,
      terminal,
      terminalEstado,
      anioIsoEfectivo,
      semanaEfectiva,
      verEliminados,
      user?.id,
      isOfflineMode,
      terminalOffline,
    ],
  );

  // Obtener scope activo reutilizable para el contador de Hoy y las semanas disponibles
  const scopeActivo = useMemo(() => {
    const usarTerminalSeleccionada =
      puedeCambiarDepto && !esInspector && Boolean(terminalSeleccionada);
    const terminalFiltroId = usarTerminalSeleccionada
      ? terminalSeleccionada!.id
      : terminalEstado === 'vinculada' && terminal
      ? terminal.id
      : terminalSeleccionada?.id;
    const deptoFiltroId = deptoAuditor?.id ?? terminal?.departamentoId;
    return { terminalFiltroId, deptoFiltroId };
  }, [puedeCambiarDepto, esInspector, terminalSeleccionada, terminalEstado, terminal, deptoAuditor]);

  // Actualizar contador de registros de HOY (Miércoles–Martes, zona operativa)
  const actualizarConteoHoy = useCallback(async () => {
    if (!scopeActivo.terminalFiltroId && !scopeActivo.deptoFiltroId) return;
    if (isOfflineMode || terminalOffline || !connectivityState.isBackendReachable()) return;
    try {
      const resp = await inspeccionesApi.getFilasInspeccion({
        periodo: 'hoy',
        ...(scopeActivo.terminalFiltroId
          ? { terminalId: scopeActivo.terminalFiltroId }
          : { departamentoAuditoriaId: scopeActivo.deptoFiltroId }),
        soloEliminados: false,
        page: 1,
        limit: 1,
      });
      setConteoHoy(resp.total);
    } catch {
      // Silencioso: no interrumpir la operación si falla el contador secundario
    }
  }, [scopeActivo.terminalFiltroId, scopeActivo.deptoFiltroId, isOfflineMode, terminalOffline]);

  useEffect(() => {
    void actualizarConteoHoy();
  }, [actualizarConteoHoy]);

  // Todas las semanas de Calidad (Miércoles a Martes) del año seleccionado (hasta la semana actual)
  const semanasDelAnioSeleccionado = useMemo(
    () => generarTodasLasSemanasDeAnio(anioIsoEfectivo, semanaActualCalidad),
    [anioIsoEfectivo, semanaActualCalidad],
  );

  // Al entrar a Histórico sin anioIso/semana (o con links viejos de mes/anio), fijar la semana por defecto
  useEffect(() => {
    if (periodo !== 'todos' || verEliminados) return;
    if (anioIsoParam && semanaParam && !searchParams.has('mes') && !searchParams.has('anio')) return;
    const nuevos = new URLSearchParams(searchParams);
    nuevos.set('periodo', 'todos');
    nuevos.set('anioIso', String(anioIsoEfectivo));
    nuevos.set('semana', String(semanaEfectiva));
    nuevos.delete('mes');
    nuevos.delete('anio');
    setSearchParams(nuevos, { replace: true });
  }, [periodo, verEliminados, anioIsoParam, semanaParam, anioIsoEfectivo, semanaEfectiva, searchParams, setSearchParams]);

  const handleCargarMas = () => {
    if (cargandoMas || page >= totalPages) return;
    cargarRegistros(page + 1, true);
  };

  useEffect(() => {
    const prevReachableRef = { current: connectivityState.isBackendReachable() };
    return connectivityState.subscribe((reachable) => {
      const pasoDeOfflineAOnline = !prevReachableRef.current && reachable;
      prevReachableRef.current = reachable;
      setBackendReachable(reachable);
      if (pasoDeOfflineAOnline) {
        toast.dismiss(TOAST_SYNC_PENDIENTE_ID);
        void refreshSession();
        recargarTerminal();
        void inspeccionesOfflineService
          .sincronizarCola({ forceIgnoreBackoff: true })
          .then((res) => {
            if (res.sincronizadas > 0 || res.pendientes === 0) {
              toast.dismiss(TOAST_SYNC_PENDIENTE_ID);
            }
            void cargarRegistros(1, false);
          });
      }
    });
  }, [recargarTerminal, cargarRegistros, refreshSession]);

  useEffect(() => {
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => {
      void cargarRegistros(1, false);
    }, 280);

    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [cargarRegistros]);

  // Limpieza reactiva del Toast de advertencia cuando la cola baja a 0 o se restablece la conexión
  useEffect(() => {
    const totalPendientes =
      resumenCola.pendientes + resumenCola.sincronizando + resumenCola.erroresReintentables;
    if (totalPendientes === 0 || backendReachable) {
      toast.dismiss(TOAST_SYNC_PENDIENTE_ID);
    }
  }, [
    resumenCola.pendientes,
    resumenCola.sincronizando,
    resumenCola.erroresReintentables,
    backendReachable,
  ]);

  // Sincronización automática oportunista al recuperar conectividad o volver a la pestaña (sin polling cada segundo)
  const prevPendientesRef = useRef<number>(0);
  useEffect(() => {
    const pendientesActuales =
      resumenCola.pendientes + resumenCola.sincronizando + resumenCola.erroresReintentables;
    if (prevPendientesRef.current > 0 && pendientesActuales === 0 && backendReachable) {
      toast.dismiss(TOAST_SYNC_PENDIENTE_ID);
      void cargarRegistros(1, false);
    }
    prevPendientesRef.current = pendientesActuales;
  }, [
    resumenCola.pendientes,
    resumenCola.sincronizando,
    resumenCola.erroresReintentables,
    backendReachable,
    cargarRegistros,
  ]);

  useEffect(() => {
    const intentarSincronizarAlVolver = async () => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      const res = await inspeccionesOfflineService.sincronizarCola({ forceIgnoreBackoff: true });
      if (res.sincronizadas > 0) {
        toast.dismiss(TOAST_SYNC_PENDIENTE_ID);
        void cargarRegistros(1, false);
      } else if (connectivityState.isBackendReachable()) {
        void cargarRegistros(1, false);
      }
    };

    const handleVisibilityOrFocus = () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      if (
        resumenCola.pendientes > 0 ||
        resumenCola.erroresReintentables > 0 ||
        !connectivityState.isBackendReachable()
      ) {
        void intentarSincronizarAlVolver();
      }
    };

    const handleOnline = () => {
      void intentarSincronizarAlVolver();
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [resumenCola.pendientes, resumenCola.erroresReintentables, cargarRegistros]);

  // Línea activa y filtrado de terminales/departamentos por línea para roles administrativos
  const lineaActivaId = useMemo(() => {
    if (lineaParam && lineas.some((l) => l.id === lineaParam)) return lineaParam;
    if (deptoAuditor?.lineasAsociadas && deptoAuditor.lineasAsociadas.length > 0) {
      return deptoAuditor.lineasAsociadas[0].lineaId;
    }
    const bota = lineas.find((l) => l.codigo.trim().toUpperCase() === 'BOTA');
    return bota?.id ?? lineas[0]?.id ?? null;
  }, [lineaParam, lineas, deptoAuditor]);

  const departamentosFiltradosPorLinea = useMemo(() => {
    if (!lineaActivaId) return departamentos;
    return departamentos.filter((d) =>
      (d.lineasAsociadas || []).some((la) => la.lineaId === lineaActivaId),
    );
  }, [departamentos, lineaActivaId]);

  const terminalesFiltradasPorLinea = useMemo(() => {
    if (!lineaActivaId) return terminalesActivas;
    const idsSet = new Set(departamentosFiltradosPorLinea.map((d) => d.id));
    if (idsSet.size === 0) return [];
    return terminalesActivas.filter(
      (t) =>
        idsSet.has(t.departamentoPrincipalId) ||
        t.departamentosIds.some((id) => idsSet.has(id)),
    );
  }, [terminalesActivas, departamentosFiltradosPorLinea, lineaActivaId]);

  const handleLineaChange = (nuevoLineaId: number) => {
    if (!puedeCambiarDepto || esInspector) return;
    const deptosLinea = departamentos.filter((d) =>
      (d.lineasAsociadas || []).some((la) => la.lineaId === nuevoLineaId),
    );
    const idsSet = new Set(deptosLinea.map((d) => d.id));
    const termsLinea = terminalesActivas.filter(
      (t) =>
        idsSet.has(t.departamentoPrincipalId) ||
        t.departamentosIds.some((id) => idsSet.has(id)),
    );

    const nuevos = new URLSearchParams(searchParams);
    nuevos.set('lineaId', String(nuevoLineaId));

    if (termsLinea.length > 0) {
      const elegida =
        termsLinea.find((t) => t.departamentos.some((d) => d.codigo === 'MONTADO')) ||
        termsLinea[0];
      setTerminalSeleccionada(elegida);
      const deptoPrincipal = departamentos.find((d) => d.id === elegida.departamentoPrincipalId) || null;
      setDeptoAuditor(deptoPrincipal);
      nuevos.set('terminal', String(elegida.id));
      nuevos.delete('depto');
    } else {
      setTerminalSeleccionada(null);
      const primerDepto = deptosLinea[0] || null;
      setDeptoAuditor(primerDepto);
      nuevos.delete('terminal');
      if (primerDepto) {
        nuevos.set('depto', String(primerDepto.id));
      } else {
        nuevos.delete('depto');
      }
    }

    setSearchParams(nuevos, { replace: true });
  };

  // Manejadores de Filtros en URL
  const actualizarParametro = (clave: string, valor: string | null) => {
    const nuevos = new URLSearchParams(searchParams);
    if (valor) {
      nuevos.set(clave, valor);
    } else {
      nuevos.delete(clave);
    }
    setSearchParams(nuevos, { replace: true });
  };

  const handlePeriodoChange = (nuevoPeriodo: 'hoy' | 'ultimos' | 'todos') => {
    const nuevos = new URLSearchParams(searchParams);
    nuevos.set('periodo', nuevoPeriodo);
    nuevos.delete('mes');
    nuevos.delete('anio');
    if (nuevoPeriodo === 'todos') {
      nuevos.set('anioIso', String(semanaDefaultCalidad.anioIso));
      nuevos.set('semana', String(semanaDefaultCalidad.semana));
    } else {
      nuevos.delete('anioIso');
      nuevos.delete('semana');
    }
    setSearchParams(nuevos, { replace: true });
  };

  const handleDeptoAuditorChange = (id: number) => {
    if (!puedeCambiarDepto) return;
    const d = departamentos.find((dep) => dep.id === id);
    if (d) {
      setDeptoAuditor(d);
      actualizarParametro('depto', d.id.toString());
    }
  };

  const handleTerminalChange = (id: number) => {
    if (!puedeCambiarDepto) return;
    const term = terminalesActivas.find((t) => t.id === id);
    if (term) {
      setTerminalSeleccionada(term);
      const deptoPrincipal = departamentos.find((d) => d.id === term.departamentoPrincipalId) || null;
      setDeptoAuditor(deptoPrincipal);
      const nuevos = new URLSearchParams(searchParams);
      nuevos.set('terminal', term.id.toString());
      nuevos.delete('depto');
      setSearchParams(nuevos, { replace: true });
    }
  };

  const handleAbrirCancelar = (item: InspeccionFilaResponse) => {
    setItemACancelar(item);
    setModalCancelarAbierto(true);
  };

  const handleAbrirDetalle = (item: InspeccionFilaResponse) => {
    setItemDetalle(item);
    setModalDetalleAbierto(true);
  };

  const handleSincronizarManual = async () => {
    setSincronizandoManual(true);
    try {
      const res = await inspeccionesOfflineService.sincronizarCola({ forceIgnoreBackoff: true });
      if (res.sincronizadas > 0) {
        toast.dismiss(TOAST_SYNC_PENDIENTE_ID);
        toast.success(`Se sincronizaron ${res.sincronizadas} capturas pendientes con el servidor.`, {
          title: 'Sincronización Completada',
        });
        void cargarRegistros(1, false);
      } else if (res.pendientes > 0) {
        toast.warning(
          `Aún quedan ${res.pendientes} capturas pendientes de sincronización. Verifique la conexión con el servidor.`,
          { id: TOAST_SYNC_PENDIENTE_ID, title: 'Sincronización Pendiente' },
        );
      } else {
        toast.dismiss(TOAST_SYNC_PENDIENTE_ID);
        toast.info('No hay capturas pendientes por sincronizar.');
      }
    } finally {
      setSincronizandoManual(false);
    }
  };

  const totalColaPendiente =
    resumenCola.pendientes + resumenCola.sincronizando + resumenCola.erroresReintentables;
  const estaSinConexionBackend = isOfflineMode || terminalOffline || !backendReachable;
  const hayAlertasOffline =
    estaSinConexionBackend ||
    totalColaPendiente > 0 ||
    resumenCola.requierenRevision > 0 ||
    resumenCola.contingencias > 0;

  return (
    <div className="flex-1 flex flex-col min-h-0 space-y-3">
      {/* VISTA CUANDO LA TERMINAL DEL INSPECTOR FUE DESVINCULADA EN SERVIDOR PERO TIENE COLA PENDIENTE */}
      {esInspector && terminalEstado === 'desvinculada_con_cola' ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-12 bg-white rounded-2xl border-2 border-amber-300 shadow-sm text-center my-auto min-h-[460px]">
          <div className="h-20 w-20 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 mb-6 shadow-xs">
            <Icon name="warning" size="40px" />
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold tracking-wide uppercase bg-amber-100 text-amber-900 border border-amber-200 mb-3">
            <span className="h-2 w-2 rounded-full bg-amber-600 animate-pulse"></span>
            Registros Locales Protegidos
          </span>

          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight uppercase max-w-xl">
            Estación Desvinculada con Cola Pendiente
          </h2>

          <p className="text-sm text-slate-600 max-w-lg mt-3 leading-relaxed">
            {terminalError ||
              'Esta estación fue desvinculada o revocada en el servidor, pero tiene capturas locales pendientes de sincronizar. Para evitar la pérdida de información, descargue un respaldo de contingencia (.mbcbak) o re-vincule la terminal.'}
          </p>

          <div className="flex flex-col sm:flex-row items-center gap-3 mt-8">
            <Button
              type="button"
              variant="primary"
              size="lg"
              onClick={() => setModalRespaldoAbierto(true)}
              className="font-bold text-sm h-11 px-6 shadow-md gap-2 cursor-pointer bg-amber-600 hover:bg-amber-700 text-white"
            >
              <Icon name="download" size="18px" />
              <span>Exportar Respaldo (.mbcbak)</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => setModalVinculacionAbierto(true)}
              className="text-sm h-11 px-5 border-slate-300 text-slate-700 hover:bg-slate-50 gap-2 cursor-pointer"
            >
              <Icon name="key" size="18px" />
              <span>Re-vincular Estación</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={recargarTerminal}
              className="text-sm h-11 px-4 border-slate-300 text-slate-700 hover:bg-slate-50 gap-2 cursor-pointer"
            >
              <Icon name="refresh" size="18px" />
              <span>Comprobar Estado</span>
            </Button>
          </div>
        </div>
      ) : esInspector && terminalEstado === 'no_vinculada' ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-12 bg-white rounded-2xl border border-slate-200 shadow-sm text-center my-auto min-h-[460px]">
          <div className="h-20 w-20 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 mb-6 shadow-xs">
            <Icon name="phonelink_erase" size="40px" />
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold tracking-wide uppercase bg-rose-100 text-rose-800 border border-rose-200 mb-3">
            <span className="h-2 w-2 rounded-full bg-rose-600 animate-pulse"></span>
            Estación Física Desvinculada
          </span>

          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight uppercase max-w-xl">
            Estación de Trabajo No Vinculada
          </h2>

          <p className="text-sm text-slate-600 max-w-lg mt-3 leading-relaxed">
            {terminalError ||
              'Esta computadora física no está asociada a ninguna línea o departamento de producción. Para capturar o consultar defectos en planta, es obligatorio vincular la terminal mediante un código OTP de 6 dígitos.'}
          </p>

          <div className="flex flex-col sm:flex-row items-center gap-3 mt-8">
            <Button
              type="button"
              variant="primary"
              size="lg"
              onClick={() => setModalVinculacionAbierto(true)}
              className="font-bold text-sm h-11 px-6 shadow-md gap-2 cursor-pointer"
            >
              <Icon name="key" size="18px" />
              <span>Vincular Estación con Código OTP</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={recargarTerminal}
              className="text-sm h-11 px-5 border-slate-300 text-slate-700 hover:bg-slate-50 gap-2 cursor-pointer"
            >
              <Icon name="refresh" size="18px" />
              <span>Comprobar Estado</span>
            </Button>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-100 flex items-center gap-2 text-xs text-slate-400">
            <Icon name="info" size="16px" />
            <span>Solicite a un Administrador o Coordinador un código de vinculación para esta PC.</span>
          </div>
        </div>
      ) : (
        <>
          {/* Barra de Estado de Continuidad Operativa Offline y Cola de Sincronización */}
          {hayAlertasOffline && (
            <div
              className={`shrink-0 flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-lg border text-xs font-semibold ${
                estaSinConexionBackend
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300'
                  : resumenCola.erroresReintentables > 0 || resumenCola.requierenRevision > 0
                  ? 'bg-orange-500/10 border-orange-500/30 text-orange-800 dark:text-orange-300'
                  : 'bg-sky-500/10 border-sky-500/30 text-sky-800 dark:text-sky-300'
              }`}
            >
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider">
                  <Icon
                    name={estaSinConexionBackend ? 'wifi_off' : 'cloud_sync'}
                    size="16px"
                  />
                  {estaSinConexionBackend ? 'Modo Offline Activo' : 'Cola de Sincronización'}
                </span>

                {totalColaPendiente > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-white/80 dark:bg-slate-900/60 border border-current/20">
                    {totalColaPendiente} captura{totalColaPendiente === 1 ? '' : 's'} pendiente
                    {totalColaPendiente === 1 ? '' : 's'}
                  </span>
                )}

                {resumenCola.sincronizando > 0 && (
                  <span className="italic">Sincronizando con servidor...</span>
                )}

                {resumenCola.requierenRevision > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-600 text-white">
                    {resumenCola.requierenRevision} en revisión de auditoría
                  </span>
                )}

                {resumenCola.contingencias > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white">
                    {resumenCola.contingencias} incidencia{resumenCola.contingencias === 1 ? '' : 's'} registrada
                    {resumenCola.contingencias === 1 ? '' : 's'}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setModalRespaldoAbierto(true)}
                  className="h-7 px-2.5 text-[11px] font-bold cursor-pointer bg-white text-slate-800 border-slate-300 hover:bg-slate-50"
                  title="Exportar o importar archivo de contingencia (.mbcbak)"
                >
                  <Icon name="archive" size="14px" className="mr-1" />
                  <span>Contingencia (.mbcbak)</span>
                </Button>

                {totalColaPendiente > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleSincronizarManual}
                    disabled={sincronizandoManual || resumenCola.sincronizando > 0}
                    className="h-7 px-2.5 text-[11px] font-bold cursor-pointer"
                  >
                    <Icon name="sync" size="14px" />
                    <span className="ml-1">
                      {sincronizandoManual ? 'Sincronizando...' : 'Sincronizar ahora'}
                    </span>
                  </Button>
                )}
              </div>
            </div>
          )}

          {/* Aviso claro si la estación tiene credencial pero no se pudo verificar su perfil por falta de conexión */}
          {esInspector && terminalEstado === 'error_conexion' && (
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 text-xs font-medium">
              <div className="flex items-center gap-2">
                <Icon name="warning" size="16px" className="text-amber-700 shrink-0" />
                <span>
                  {terminalError ||
                    'No se puede verificar la vinculación de esta estación porque el servidor no responde y no hay un perfil local guardado. La captura se habilitará al recuperar la conexión.'}
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={async () => {
                  try {
                    await connectivityState.checkBackendHealth();
                    await refreshSession();
                  } catch {}
                  await recargarTerminal();
                  void cargarRegistros(1, false);
                }}
                className="h-7 px-2.5 text-[11px] font-bold cursor-pointer"
              >
                <Icon name="refresh" size="14px" className="mr-1" />
                <span>Reintentar</span>
              </Button>
            </div>
          )}

          {/* Encabezado Principal: Nombre de Departamento / Estación + pestañas de Línea para roles administrativos */}
          {(() => {
            const tituloEstacion =
              puedeCambiarDepto && !esInspector && terminalSeleccionada
                ? terminalSeleccionada.lugarDeteccion || terminalSeleccionada.nombre
                : terminalEstado === 'vinculada' && terminal
                ? terminal.lugarDeteccion || terminal.departamentoNombre
                : terminalSeleccionada
                ? terminalSeleccionada.lugarDeteccion || terminalSeleccionada.nombre
                : deptoAuditor?.nombre || 'Inspección de Calidad';

            const deptosEstacion =
              puedeCambiarDepto && !esInspector && terminalSeleccionada
                ? terminalSeleccionada.departamentos
                : terminalEstado === 'vinculada' && terminal?.departamentos
                ? terminal.departamentos
                : terminalSeleccionada?.departamentos;

            const badgesEstacion =
              deptosEstacion && deptosEstacion.length > 1 ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  {deptosEstacion.map((d) => (
                    <span
                      key={'departamentoId' in d ? d.departamentoId : d.id}
                      className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold uppercase bg-brand-primary/10 text-brand-primary border border-brand-primary/20"
                    >
                      {d.nombre}
                    </span>
                  ))}
                </div>
              ) : undefined;

            const accionDerecha = puedeCapturar ? (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  disabled={terminalEstado !== 'vinculada'}
                  onClick={() => setModalResumenSemanalAbierto(true)}
                  className="h-9 px-3 font-bold text-xs gap-1.5 border-slate-300 text-slate-700 hover:bg-slate-50 touch-manipulation cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  title={
                    terminalEstado !== 'vinculada'
                      ? 'Vincule la estación de trabajo física para consultar el resumen semanal'
                      : 'Consultar resumen semanal de defectos'
                  }
                >
                  <Icon name="bar_chart" size="17px" />
                  <span>Resumen semanal</span>
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  disabled={terminalEstado !== 'vinculada'}
                  onClick={() => setModalCapturaAbierto(true)}
                  className="h-9 px-4 font-black text-xs uppercase tracking-wider gap-1.5 shadow-sm touch-manipulation cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  title={
                    terminalEstado !== 'vinculada'
                      ? 'Vincule la estación de trabajo física para habilitar la captura'
                      : 'Registrar defectos en la estación'
                  }
                >
                  <Icon name="add" size="18px" />
                  <span>Capturar Defecto</span>
                </Button>
              </div>
            ) : (
              <div className="px-3 py-1.5 bg-app-surface-muted text-text-muted rounded-lg text-xs font-semibold uppercase tracking-wider border border-border">
                Modo Consulta
              </div>
            );

            if (puedeCambiarDepto && !esInspector && lineas.length > 0) {
              return (
                <ModuloLineaLayoutHeader
                  titulo={tituloEstacion}
                  badges={badgesEstacion}
                  derecha={accionDerecha}
                  lineas={lineas}
                  lineaActivaId={lineaActivaId}
                  onSeleccionarLinea={handleLineaChange}
                  tabsArriba
                />
              );
            }

            return (
              <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1 border-b border-border/80">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 uppercase">
                    {tituloEstacion}
                  </h1>
                  {badgesEstacion}
                </div>
                <div className="flex items-center gap-2">{accionDerecha}</div>
              </div>
            );
          })()}

      {/* TABLA PRINCIPAL DE INSPECCIONES */}
      <InspeccionesTabla
        items={items}
        busqueda={busquedaParam}
        isLoading={isLoading}
        totalItems={totalItems}
        destacadosIds={destacadosIds}
        puedeCargarMas={page < totalPages}
        cargandoMas={cargandoMas}
        verEliminados={verEliminados}
        sinConexion={estaSinConexionBackend}
        errorConsulta={errorConsulta}
        mostrandoDatosLocales={mostrandoDatosLocales}
        mostrarColumnaLinea={
          puedeCambiarDepto && !esInspector && terminalSeleccionada
            ? terminalSeleccionada.departamentos.some((d) => (d.numeroLineas ?? 1) > 1)
            : terminalEstado === 'vinculada' && terminal?.departamentos && terminal.departamentos.length > 0
            ? terminal.departamentos.some((d) => (d.numeroLineas ?? 1) > 1)
            : terminalSeleccionada
            ? terminalSeleccionada.departamentos.some((d) => (d.numeroLineas ?? 1) > 1)
            : deptoAuditor
            ? (deptoAuditor.numeroLineas ?? 1) > 1
            : departamentos.some((d) => (d.numeroLineas ?? 1) > 1)
        }
        onReintentar={async () => {
          setIsLoading(true);
          try {
            await connectivityState.checkBackendHealth();
            await refreshSession();
          } catch {}
          try {
            await recargarTerminal();
          } catch {}
          void cargarRegistros(1, false);
        }}
        onCargarMas={handleCargarMas}
        onVerDetalle={handleAbrirDetalle}
        onCancelar={puedeEliminar ? handleAbrirCancelar : undefined}
        toolbar={
          <div className="flex items-center justify-between gap-1 w-full select-none py-0.5 flex-nowrap min-w-0">
            {/* Lado izquierdo: Buscador y Pestañas de Período agrupadas */}
            <div className="flex items-center gap-1 min-w-0 flex-1 flex-nowrap">
              {/* Buscador */}
              <div className="relative min-w-[90px] max-w-[140px] sm:max-w-[180px] flex-1 shrink">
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
                    setInputBusqueda(e.target.value);
                    actualizarParametro('q', e.target.value.trim() || null);
                  }}
                  className="w-full h-7.5 pl-6 pr-5 py-0.5 bg-white border border-slate-300 rounded-lg text-2xs sm:text-xs placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-brand-accent/50 focus:border-brand-primary transition-all text-slate-800"
                />
                {inputBusqueda && (
                  <button
                    type="button"
                    onClick={() => {
                      setInputBusqueda('');
                      actualizarParametro('q', null);
                    }}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    title="Limpiar búsqueda"
                  >
                    <Icon name="close" size="13px" />
                  </button>
                )}
              </div>

              {/* Botones de Período: RECIENTES | HOY | HISTÓRICO */}
              {!verEliminados && (
                <>
                  <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 shadow-2xs shrink-0">
                    <button
                      type="button"
                      onClick={() => handlePeriodoChange('ultimos')}
                      className={`px-1.5 sm:px-2 py-0.5 text-2xs sm:text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        periodo === 'ultimos'
                          ? 'bg-marca-primario text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Recientes (30)
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePeriodoChange('hoy')}
                      className={`inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 text-2xs sm:text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        periodo === 'hoy'
                          ? 'bg-marca-primario text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <span>Hoy</span>
                      {conteoHoy !== null && (
                        <span
                          className={`inline-flex items-center justify-center min-w-[18px] h-[16px] px-1 rounded-full text-[10px] font-bold leading-none tabular-nums ${
                            periodo === 'hoy'
                              ? 'bg-white/25 text-white'
                              : 'bg-slate-200/90 text-slate-700'
                          }`}
                        >
                          {conteoHoy.toLocaleString('es-MX')}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePeriodoChange('todos')}
                      className={`px-1.5 sm:px-2 py-0.5 text-2xs sm:text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        periodo === 'todos'
                          ? 'bg-marca-primario text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Histórico
                    </button>
                  </div>

                  {/* Selectores de Año y Semana de Calidad (Miércoles a Martes) en Histórico */}
                  {periodo === 'todos' && (
                    <div className="flex items-center gap-1 shrink-0 animate-in fade-in duration-150">
                      <select
                        value={anioIsoEfectivo}
                        onChange={(e) => {
                          const nuevoAnio = Number(e.target.value);
                          const sems = generarTodasLasSemanasDeAnio(nuevoAnio, semanaActualCalidad);
                          const semPorDefecto =
                            nuevoAnio === semanaDefaultCalidad.anioIso
                              ? semanaDefaultCalidad.semana
                              : sems[0]?.semana ?? 1;
                          const nuevos = new URLSearchParams(searchParams);
                          nuevos.set('periodo', 'todos');
                          nuevos.delete('mes');
                          nuevos.delete('anio');
                          nuevos.set('anioIso', String(nuevoAnio));
                          nuevos.set('semana', String(semPorDefecto));
                          setSearchParams(nuevos, { replace: true });
                        }}
                        className="h-7.5 bg-white border border-slate-300 rounded-lg px-1.5 py-0.5 text-2xs sm:text-xs text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-brand-accent/50 cursor-pointer w-16 sm:w-18 shrink-0"
                        title="Filtrar por año"
                      >
                        {aniosCalidadDisponibles.map((anio) => (
                          <option key={anio} value={anio}>
                            {formatearEtiquetaAnio(anio)}
                          </option>
                        ))}
                      </select>

                      <select
                        value={formatearSemanaIsoCodigo(anioIsoEfectivo, semanaEfectiva)}
                        onChange={(e) => {
                          const parsed = parsearSemanaIsoCodigo(e.target.value);
                          if (parsed) {
                            const nuevos = new URLSearchParams(searchParams);
                            nuevos.set('periodo', 'todos');
                            nuevos.set('anioIso', String(parsed.anioIso));
                            nuevos.set('semana', String(parsed.semana));
                            nuevos.delete('mes');
                            nuevos.delete('anio');
                            setSearchParams(nuevos, { replace: true });
                          }
                        }}
                        className="h-7.5 bg-white border border-slate-300 rounded-lg px-1.5 py-0.5 text-2xs sm:text-xs text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-brand-accent/50 cursor-pointer w-28 sm:w-32 shrink-0"
                        title="Filtrar por semana de calidad (Miércoles a Martes)"
                      >
                        {semanasDelAnioSeleccionado.map((s) => (
                          <option key={s.codigo} value={s.codigo}>
                            {formatearEtiquetaSemana(s)}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Lado derecho: Selector de Terminal / Estación (filtrado por línea) y Papelera */}
            <div className="flex items-center gap-1 shrink-0 flex-nowrap ml-auto">
              {puedeCambiarDepto && terminalesFiltradasPorLinea.length > 0 ? (
                <select
                  value={terminalSeleccionada?.id.toString() || ''}
                  onChange={(e) => handleTerminalChange(Number(e.target.value))}
                  className="h-7.5 bg-white border border-slate-300 rounded-lg px-1.5 py-0.5 text-2xs sm:text-xs text-slate-700 font-bold focus:outline-none focus:ring-1 focus:ring-brand-accent/50 cursor-pointer max-w-[140px] sm:max-w-[190px] shrink truncate"
                  title="Terminal de inspección"
                >
                  {terminalesFiltradasPorLinea.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.departamentos.length === 1 && t.nombre !== t.lugarDeteccion
                        ? `${t.nombre} (${t.lugarDeteccion})`
                        : t.nombre}
                    </option>
                  ))}
                </select>
              ) : puedeCambiarDepto ? (
                <select
                  value={deptoAuditor?.id.toString() || ''}
                  onChange={(e) => handleDeptoAuditorChange(Number(e.target.value))}
                  className="h-7.5 bg-white border border-slate-300 rounded-lg px-1.5 py-0.5 text-2xs sm:text-xs text-slate-700 font-bold focus:outline-none focus:ring-1 focus:ring-brand-accent/50 cursor-pointer max-w-[120px] sm:max-w-[160px] shrink truncate"
                  title="Estación de inspección"
                >
                  {departamentosFiltradosPorLinea.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nombre}
                    </option>
                  ))}
                </select>
              ) : null}

              {/* Botón Papelera al final de los filtros (solo con permiso defectos.eliminar) */}
              {puedeEliminar && (
                <button
                  type="button"
                  onClick={() => actualizarParametro('eliminados', verEliminados ? null : 'true')}
                  title={
                    verEliminados
                      ? 'Papelera: Viendo defectos eliminados (Click para volver a activos)'
                      : 'Papelera: Ver defectos eliminados'
                  }
                  className={`h-7.5 px-2 py-0.5 rounded-lg border transition-colors cursor-pointer flex items-center gap-1 text-2xs sm:text-xs font-semibold shrink-0 whitespace-nowrap ${
                    verEliminados
                      ? 'bg-rose-100 text-rose-700 border-rose-300 shadow-2xs'
                      : 'bg-white text-slate-500 border-slate-300 hover:text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Icon name="delete" size="14px" className={verEliminados ? 'text-rose-600' : 'text-slate-400'} />
                  {verEliminados && <span>Eliminados</span>}
                </button>
              )}
            </div>
          </div>
        }
      />
      </>
      )}

      {/* MODAL DE CAPTURA */}
      <DefectoModalCaptura
        isOpen={modalCapturaAbierto}
        onClose={() => setModalCapturaAbierto(false)}
        onSuccess={(nuevosIds) => {
          if (nuevosIds && nuevosIds.length > 0) {
            setDestacadosIds(nuevosIds);
            setTimeout(() => {
              setDestacadosIds([]);
            }, 6000);
          }
          void cargarRegistros(1, false, { skipServerIfUnreachable: true });
          void actualizarConteoHoy();
        }}
        departamentoAuditor={deptoAuditor}
        etapasTerminalIds={
          terminalEstado === 'vinculada' && terminal?.departamentosIds && terminal.departamentosIds.length > 0
            ? terminal.departamentosIds
            : undefined
        }
        terminalNombre={terminalEstado === 'vinculada' ? terminal?.nombre : undefined}
        lineas={lineas}
        departamentos={departamentos}
      />

      {/* MODAL DE CANCELACIÓN CON AUTORIZACIÓN (ADMIN / COORD) */}
      <DefectoCancelarModal
        isOpen={modalCancelarAbierto}
        onClose={() => {
          setModalCancelarAbierto(false);
          setItemACancelar(null);
        }}
        onSuccess={() => {
          void cargarRegistros();
          void actualizarConteoHoy();
        }}
        item={itemACancelar}
      />

      {/* MODAL DE DETALLE PEQUEÑO CON FECHA Y HORA EXACTA */}
      <InspeccionDetalleModal
        isOpen={modalDetalleAbierto}
        onClose={() => {
          setModalDetalleAbierto(false);
          setItemDetalle(null);
        }}
        item={itemDetalle}
      />

      {/* MODAL DE VINCULACIÓN FÍSICA OTP */}
      <TerminalVinculacionModal
        isOpen={modalVinculacionAbierto}
        onClose={() => setModalVinculacionAbierto(false)}
        onSuccess={() => {
          recargarTerminal();
          cargarRegistros();
        }}
      />

      {/* MODAL DE RESUMEN SEMANAL DE TERMINAL (SOLO LECTURA) */}
      <ResumenSemanalTerminalModal
        isOpen={modalResumenSemanalAbierto}
        onClose={() => setModalResumenSemanalAbierto(false)}
      />

      {/* MODAL DE RESPALDO Y CONTINGENCIA OFFLINE (.mbcbak) */}
      <RespaldoOfflineModal
        isOpen={modalRespaldoAbierto}
        onClose={() => setModalRespaldoAbierto(false)}
        totalPendientes={totalColaPendiente}
        onRespaldoImportado={async () => {
          const resumen = await inspeccionesOfflineService.obtenerResumenCola();
          setResumenCola(resumen);
          void cargarRegistros(1, false);
        }}
      />

      {/* BOTÓN FLOTANTE REGRESAR ARRIBA (Liquid Glass & Discreto) */}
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
