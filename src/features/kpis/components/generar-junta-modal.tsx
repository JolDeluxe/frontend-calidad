import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Modal, ModalBody, ModalFooter, ModalHeader } from '@/components/ui/modal';
import { toast } from '@/components/ui/toast';
import { datosGApi } from '@/features/datos-g/api/datos-g-api';
import type {
  AcumuladoSemanalResponse,
  DepartamentoProduccionEditable,
  ProduccionSemanalDetalleResponse,
} from '@/features/datos-g/types/datos-g.types';
import { ApiError } from '@/lib/api/http-client';
import { cn } from '@/lib/utils/cn';
import { kpisApi } from '../api/kpis-api';
import type {
  KpisReporteResponse,
  SincronizacionArchivosEstadoResponse,
} from '../types/kpis.types';
import { exportarJuntaAPowerPoint } from '../utils/exportar-junta-pptx';
import {
  construirDiapositivasJunta,
  JuntaSlideItem,
  obtenerPortadaSemana,
  type DiapositivaJunta,
} from './junta-slide-renderer';

const JuntaPptxStage = memo(function JuntaPptxStage({
  stageRef,
  diapositivas,
  kpiData,
  dataAcum,
  semanasTabla,
  portadaImg,
}: {
  stageRef: React.RefObject<HTMLDivElement | null>;
  diapositivas: DiapositivaJunta[];
  kpiData: KpisReporteResponse;
  dataAcum: AcumuladoSemanalResponse | null;
  semanasTabla: number[];
  portadaImg: string;
}) {
  return createPortal(
    <div
      ref={stageRef}
      aria-hidden="true"
      className="fixed -left-[9999px] top-0 w-[960px] opacity-0 pointer-events-none space-y-4"
    >
      {diapositivas.map((slide) => (
        <div key={`modal-pptx-${slide.id}`} data-pptx-slide={slide.id}>
          <JuntaSlideItem
            slide={slide}
            data={kpiData}
            acumuladoData={dataAcum}
            semanasTabla={semanasTabla}
            portadaImg={portadaImg}
            modoImpresion={true}
            paraPptx={true}
          />
        </div>
      ))}
    </div>,
    document.body,
  );
});

interface GenerarJuntaModalProps {
  isOpen: boolean;
  onClose: () => void;
  anioIso: number;
  semanaIso: number;
  lineaId?: number;
}

type PasoJunta = 1 | 2 | 3 | 4 | 5;

function formatearPct(valor: number | null): string {
  if (valor === null || Number.isNaN(valor)) return '—';
  return `${valor.toFixed(2)}%`;
}

const NOMBRES_FUENTE_SYNC: Record<string, string> = {
  'Defectos_corte.txt': 'Corte',
  'Defectos_Preliminares.txt': 'Preliminares',
  'Defectos_Bordado.txt': 'Bordado y Láser',
  'Defectos_Pespunte.txt': 'Pespunte',
  'Defectos_Montado.txt': 'Montado',
  'Defectos_Avios.txt': 'Avíos',
  'Defectos_Acabado.txt': 'Acabado',
  'Df_Ado.txt': 'Adorno',
};

function formatearNombreFuenteSync(archivo: string): string {
  return NOMBRES_FUENTE_SYNC[archivo] ?? archivo;
}

export function GenerarJuntaModal({
  isOpen,
  onClose,
  anioIso,
  semanaIso,
  lineaId,
}: GenerarJuntaModalProps) {
  const navigate = useNavigate();
  const [paso, setPaso] = useState<PasoJunta>(1);

  // Paso 1: Sincronización de archivos (Lotes CSV + Legacy TXT + Df_Ado.txt)
  const [sincronizando, setSincronizando] = useState(false);
  const [syncFinalizada, setSyncFinalizada] = useState(false);
  const [syncPreviaEnCurso, setSyncPreviaEnCurso] = useState(false);
  const [syncResultadoDesconocido, setSyncResultadoDesconocido] = useState(false);
  const [progresoSync, setProgresoSync] = useState(0);
  const [etapaSync, setEtapaSync] = useState('CARGANDO ARCHIVOS');
  const [ocultarBarraSync, setOcultarBarraSync] = useState(false);
  const [resumenSync, setResumenSync] =
    useState<SincronizacionArchivosEstadoResponse['resumen'] | null>(null);
  const [errorSync, setErrorSync] = useState<string | null>(null);
  const syncPollCancelRef = useRef(false);

  // Paso 2: Captura de producción semanal
  const [detalleProd, setDetalleProd] = useState<ProduccionSemanalDetalleResponse | null>(null);
  const [puedeEditarProd, setPuedeEditarProd] = useState(false);
  const [valoresProd, setValoresProd] = useState<Record<string, string>>({});
  const [devolucionesProd, setDevolucionesProd] = useState<Record<string, string>>({});
  const [prodModificada, setProdModificada] = useState(false);
  const [cargandoProd, setCargandoProd] = useState(false);
  const [avisoProd, setAvisoProd] = useState<string | null>(null);
  const [guardandoProd, setGuardandoProd] = useState(false);

  // Paso 2: Acumulado semanal
  const [dataAcum, setDataAcum] = useState<AcumuladoSemanalResponse | null>(null);
  const [semanasVentana, setSemanasVentana] = useState<number[] | undefined>(undefined);
  const [cargandoAcum, setCargandoAcum] = useState(false);

  // Paso 3: Calidad CSC
  const [totalRechazos, setTotalRechazos] = useState('');
  const [paresSinIncidencia, setParesSinIncidencia] = useState('');
  const [cscGuardado, setCscGuardado] = useState<{ rech: string; sin: string } | null>(null);
  const [cargandoCsc, setCargandoCsc] = useState(false);
  const [guardandoCsc, setGuardandoCsc] = useState(false);
  const [errorCsc, setErrorCsc] = useState<string | null>(null);

  // Paso 4: Pre-generación de Junta y Exportaciones
  const [kpiData, setKpiData] = useState<KpisReporteResponse | null>(null);
  const [juntaLista, setJuntaLista] = useState(false);
  const [juntaDirty, setJuntaDirty] = useState(true);
  const [progresoPrep, setProgresoPrep] = useState(0);
  const [etapaPrep, setEtapaPrep] = useState('');
  const [errorPrep, setErrorPrep] = useState<string | null>(null);
  const [exportandoPptx, setExportandoPptx] = useState(false);
  const [montarStagePptx, setMontarStagePptx] = useState(false);
  const [exportandoPdf, setExportandoPdf] = useState(false);
  const [imprimiendoPdf, setImprimiendoPdf] = useState(false);
  const [progresoExport, setProgresoExport] = useState<number | null>(null);
  const [etapaExport, setEtapaExport] = useState('');
  const [ocultarBarra, setOcultarBarra] = useState(false);
  const pptxStageRef = useRef<HTMLDivElement>(null);

  const cargarPaso1 = useCallback(async () => {
    setCargandoProd(true);
    setAvisoProd(null);
    try {
      const [ctx, res] = await Promise.all([
        datosGApi.getContexto(),
        datosGApi.getProduccionSemanal(anioIso, semanaIso, lineaId),
      ]);
      setPuedeEditarProd(ctx.capacidades.puedeCapturarProduccion);
      setDetalleProd(res);
      const initial: Record<string, string> = {};
      const initialDev: Record<string, string> = {};
      for (const d of res.departamentos) {
        initial[d.claveDeptoReporte] =
          d.produccionPares !== null ? String(d.produccionPares) : '';
        initialDev[d.claveDeptoReporte] =
          d.devolucionesPares !== null ? String(d.devolucionesPares) : '';
      }
      setValoresProd(initial);
      setDevolucionesProd(initialDev);
      setProdModificada(false);
    } catch (err) {
      setPuedeEditarProd(false);
      setDetalleProd(null);
      setAvisoProd(
        err instanceof ApiError
          ? err.message
          : 'No se pudo cargar la producción semanal. Puedes continuar al siguiente paso.',
      );
    } finally {
      setCargandoProd(false);
    }
  }, [anioIso, semanaIso, lineaId]);

  const cargarPaso2 = useCallback(async () => {
    try {
      setCargandoAcum(true);
      const res = await datosGApi.getAcumuladoSemanal(anioIso, semanaIso, lineaId, semanasVentana);
      setDataAcum(res);
    } catch (err) {
      console.error('Error al cargar acumulado para junta:', err);
    } finally {
      setCargandoAcum(false);
    }
  }, [anioIso, semanaIso, lineaId, semanasVentana]);

  const cargarPaso3 = useCallback(async () => {
    setCargandoCsc(true);
    setErrorCsc(null);
    try {
      const res = await kpisApi.getCalidadCsc({ anioIso, semanaIso });
      const rechStr = res.totalRechazos !== null ? String(res.totalRechazos) : '';
      const sinStr = res.paresSinIncidencia !== null ? String(res.paresSinIncidencia) : '';
      setTotalRechazos(rechStr);
      setParesSinIncidencia(sinStr);
      setCscGuardado(
        res.totalRechazos !== null && res.paresSinIncidencia !== null
          ? { rech: rechStr, sin: sinStr }
          : null,
      );
    } catch (err) {
      setErrorCsc(
        err instanceof ApiError
          ? err.message
          : 'No se pudieron cargar los datos de Calidad CSC.',
      );
    } finally {
      setCargandoCsc(false);
    }
  }, [anioIso, semanaIso]);

  const prepararJunta = useCallback(async () => {
    setJuntaLista(false);
    setErrorPrep(null);
    setProgresoExport(null);
    setEtapaExport('');
    setOcultarBarra(false);
    setProgresoPrep(20);
    setEtapaPrep('GENERANDO JUNTA');

    try {
      const [kpiRes, acumRes] = await Promise.all([
        kpisApi.getSemana({ anioIso, semanaIso, lineaId }),
        dataAcum
          ? Promise.resolve(dataAcum)
          : datosGApi.getAcumuladoSemanal(anioIso, semanaIso, lineaId, semanasVentana),
      ]);
      setProgresoPrep(85);
      if (!dataAcum) setDataAcum(acumRes);
      setKpiData(kpiRes);

      setProgresoPrep(100);
      setEtapaPrep('JUNTA GENERADA');
      setJuntaLista(true);
      setJuntaDirty(false);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'No se pudo preparar la junta semanal.';
      setErrorPrep(msg);
      setProgresoPrep(0);
      setEtapaPrep('');
    }
  }, [anioIso, semanaIso, dataAcum, semanasVentana]);

  const sincronizarArchivos = useCallback(async () => {
    syncPollCancelRef.current = false;
    setSincronizando(true);
    setSyncFinalizada(false);
    setSyncPreviaEnCurso(false);
    setSyncResultadoDesconocido(false);
    setOcultarBarraSync(false);
    setErrorSync(null);
    setResumenSync(null);
    setProgresoSync(5);
    setEtapaSync('CARGANDO ARCHIVOS');

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setErrorSync(
        'Sin conexión. Hubo un error al cargar los datos nuevos, inténtalo más tarde. Puedes continuar con los datos actuales.',
      );
      setProgresoSync(0);
      setEtapaSync('ERROR AL CARGAR');
      setSincronizando(false);
      setSyncFinalizada(true);
      return;
    }

    let pollsSinProcesoActivo = 0;
    const MAX_POLLS_INACTIVO = 6; // ~7s de tolerancia entre el fin de Legacy y el arranque de Adorno

    try {
      const inicio = await kpisApi.iniciarSincronizacionArchivos();
      const desde = inicio.desde;
      const ejecucionId = inicio.ejecucionId ?? null;
      const esEjecucionAjena = Boolean(inicio.yaEnCurso);

      if (esEjecucionAjena) {
        setSyncPreviaEnCurso(true);
        setEtapaSync('SINCRONIZACIÓN PREVIA EN CURSO');
      }

      while (!syncPollCancelRef.current) {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          setErrorSync(
            'Se perdió la conexión. Hubo un error al cargar los datos nuevos, inténtalo más tarde. Puedes continuar con los datos actuales.',
          );
          setProgresoSync(0);
          setEtapaSync('ERROR AL CARGAR');
          setSincronizando(false);
          setSyncFinalizada(true);
          return;
        }

        const estado = await kpisApi.getEstadoSincronizacionArchivos(desde, ejecucionId);
        if (syncPollCancelRef.current) return;

        setProgresoSync(
          esEjecucionAjena && !estado.finalizado
            ? Math.max(25, estado.porcentaje)
            : Math.max(5, estado.porcentaje),
        );

        if (estado.finalizado) {
          const outcome =
            estado.resultadoEstado ??
            (estado.errores && estado.errores.length > 0 ? 'CON_ERRORES' : 'EXITOSO');

          if (outcome === 'DESCONOCIDO') {
            setProgresoSync(100);
            setEtapaSync('SINCRONIZACIÓN PREVIA FINALIZADA');
            setSyncResultadoDesconocido(true);
            setSyncFinalizada(true);
            setSincronizando(false);
            setJuntaDirty(true);
            return;
          }

          if (outcome === 'CON_ERRORES' || (estado.errores && estado.errores.length > 0)) {
            setProgresoSync(100);
            setEtapaSync('CARGA CON ERRORES');
            if (!esEjecucionAjena) setResumenSync(estado.resumen);
            setErrorSync(
              'Hubo un error al cargar algunos datos nuevos, inténtalo más tarde. Puedes continuar con los datos actuales.',
            );
            setSyncFinalizada(true);
            setSincronizando(false);
            setJuntaDirty(true);
            return;
          }

          setProgresoSync(100);
          setEtapaSync(esEjecucionAjena ? 'SINCRONIZACIÓN PREVIA FINALIZADA' : 'ARCHIVOS CARGADOS');
          if (!esEjecucionAjena) setResumenSync(estado.resumen);
          setSyncFinalizada(true);
          setSincronizando(false);
          setJuntaDirty(true);
          return;
        }

        // Detección real: si el servidor confirma que NO hay ningún proceso activo
        // (ni Legacy ni Adorno ejecutándose) y tampoco finalizó, no quedarse esperando.
        if (estado.procesoActivo === false) {
          pollsSinProcesoActivo += 1;
          if (pollsSinProcesoActivo >= MAX_POLLS_INACTIVO) {
            if (esEjecucionAjena) {
              setEtapaSync('SINCRONIZACIÓN PREVIA FINALIZADA');
              setSyncResultadoDesconocido(true);
            } else {
              setErrorSync(
                'Hubo un error al cargar los datos nuevos, inténtalo más tarde. Puedes continuar con los datos actuales.',
              );
              setProgresoSync(0);
              setEtapaSync('ERROR AL CARGAR');
            }
            setSincronizando(false);
            setSyncFinalizada(true);
            return;
          }
        } else {
          pollsSinProcesoActivo = 0;
        }

        await new Promise((resolve) => setTimeout(resolve, 1200));
      }
    } catch (err) {
      if (syncPollCancelRef.current) return;
      const esTimeout =
        err instanceof DOMException && (err.name === 'TimeoutError' || err.name === 'AbortError');
      const detalleErr = esTimeout
        ? ' (tiempo de espera agotado al consultar el servidor)'
        : err instanceof ApiError
          ? ` (${err.message})`
          : '';
      setErrorSync(
        `Hubo un error al cargar los datos nuevos${detalleErr}, inténtalo más tarde. Puedes continuar con los datos actuales.`,
      );
      setProgresoSync(0);
      setEtapaSync('ERROR AL CARGAR');
      setSincronizando(false);
      setSyncFinalizada(true);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) {
      syncPollCancelRef.current = true;
      setPaso(1);
      setSincronizando(false);
      setSyncFinalizada(false);
      setSyncPreviaEnCurso(false);
      setSyncResultadoDesconocido(false);
      setProgresoSync(0);
      setEtapaSync('CARGANDO ARCHIVOS');
      setOcultarBarraSync(false);
      setResumenSync(null);
      setErrorSync(null);
      setSemanasVentana(undefined);
      setProdModificada(false);
      setErrorCsc(null);
      setAvisoProd(null);
      setCscGuardado(null);
      setKpiData(null);
      setJuntaLista(false);
      setJuntaDirty(true);
      setProgresoPrep(0);
      setEtapaPrep('');
      setErrorPrep(null);
      setProgresoExport(null);
      setEtapaExport('');
      setExportandoPptx(false);
      setMontarStagePptx(false);
      setExportandoPdf(false);
      setImprimiendoPdf(false);
      setOcultarBarra(false);
      return;
    }
    void sincronizarArchivos();
    void cargarPaso3();
    return () => {
      syncPollCancelRef.current = true;
    };
  }, [isOpen, sincronizarArchivos, cargarPaso3]);

  useEffect(() => {
    if (!isOpen || paso !== 2) return;
    void cargarPaso1();
  }, [isOpen, paso, cargarPaso1]);

  useEffect(() => {
    if (!isOpen || paso !== 3) return;
    void cargarPaso2();
  }, [isOpen, paso, cargarPaso2]);

  useEffect(() => {
    if (!isOpen || paso !== 5) return;
    if (juntaLista && kpiData && !juntaDirty) return;
    void prepararJunta();
  }, [isOpen, paso, juntaLista, kpiData, juntaDirty, prepararJunta]);

  useEffect(() => {
    if (progresoSync < 100) {
      setOcultarBarraSync(false);
      return;
    }
    const t = setTimeout(() => {
      setOcultarBarraSync(true);
    }, 2000);
    return () => clearTimeout(t);
  }, [progresoSync]);

  const progresoActual = progresoExport !== null ? progresoExport : progresoPrep;
  useEffect(() => {
    if (progresoActual < 100) {
      setOcultarBarra(false);
      return;
    }
    const t = setTimeout(() => {
      setOcultarBarra(true);
    }, 2000);
    return () => clearTimeout(t);
  }, [progresoActual]);

  const deptosVisiblesProd: DepartamentoProduccionEditable[] = (
    detalleProd?.departamentos || []
  ).filter((d) => d.incluirEnReporte);

  const actualizarProdValor = (clave: string, valor: string) => {
    if (valor !== '' && !/^\d+$/.test(valor)) return;
    setProdModificada(true);
    setValoresProd((prev) => ({ ...prev, [clave]: valor }));
    if (valor.trim() === '') {
      setDevolucionesProd((prev) => ({ ...prev, [clave]: '' }));
    }
  };

  const actualizarProdDevolucion = (clave: string, valor: string) => {
    if (valor !== '' && !/^\d+$/.test(valor)) return;
    setProdModificada(true);
    setDevolucionesProd((prev) => ({ ...prev, [clave]: valor }));
  };

  const handleSiguientePaso1 = async () => {
    if (puedeEditarProd && detalleProd && prodModificada) {
      setGuardandoProd(true);
      try {
        const registros = deptosVisiblesProd.map((d) => {
          const raw = (valoresProd[d.claveDeptoReporte] ?? '').trim();
          const rawDev = (devolucionesProd[d.claveDeptoReporte] ?? '').trim();
          return {
            claveDeptoReporte: d.claveDeptoReporte,
            departamentoId: d.departamentoId,
            departamentoCodigoExterno: d.esExternoSinCatalogo ? d.codigo : null,
            departamentoNombreExterno: d.esExternoSinCatalogo ? d.nombre : null,
            produccionPares: raw === '' ? null : Number(raw),
            devolucionesPares: raw === '' || rawDev === '' ? null : Number(rawDev),
          };
        });
        await datosGApi.guardarProduccionSemanal({
          anioIso,
          semanaIso,
          registros,
        });
        setProdModificada(false);
        setJuntaDirty(true);
      } catch (err) {
        const msg =
          err instanceof ApiError
            ? err.message
            : 'No se pudo guardar la producción semanal.';
        toast.error(msg);
        setGuardandoProd(false);
        return;
      } finally {
        setGuardandoProd(false);
      }
    }
    setPaso(3);
  };

  const handleQuitarSemana = (sem: number) => {
    if (!dataAcum) return;
    const actuales = dataAcum.ventanaCuatroSemanas.map((s) => s.semanaIso);
    const next = actuales.filter((w) => w !== sem);
    if (next.length > 0) {
      setSemanasVentana(next);
      setJuntaDirty(true);
    }
  };

  const handleAgregarSemanaAnterior = () => {
    if (!dataAcum || dataAcum.semanasDisponiblesAnteriores.length === 0) return;
    const actuales = dataAcum.ventanaCuatroSemanas.map((s) => s.semanaIso);
    const ultimaDisponible =
      dataAcum.semanasDisponiblesAnteriores[dataAcum.semanasDisponiblesAnteriores.length - 1];
    if (ultimaDisponible !== undefined) {
      setSemanasVentana([ultimaDisponible, ...actuales]);
      setJuntaDirty(true);
    }
  };

  const handleSiguientePaso2 = () => {
    setPaso(4);
  };

  const handleFinalizarPaso3 = async () => {
    const rawRech = totalRechazos.trim();
    const rawSin = paresSinIncidencia.trim();
    if (rawRech === '' || rawSin === '') {
      setErrorCsc('Captura Total Rechazos y Pares sin incidencia para continuar.');
      return;
    }

    const numRech = Number(rawRech);
    const numSin = Number(rawSin);
    if (!Number.isInteger(numRech) || numRech < 0 || !Number.isInteger(numSin) || numSin < 0) {
      setErrorCsc('Los valores deben ser números enteros mayores o iguales a 0.');
      return;
    }

    const cambioCsc =
      !cscGuardado || cscGuardado.rech !== rawRech || cscGuardado.sin !== rawSin;

    if (cambioCsc) {
      setGuardandoCsc(true);
      setErrorCsc(null);
      try {
        await kpisApi.guardarCalidadCsc({
          anioIso,
          semanaIso,
          totalRechazos: numRech,
          paresSinIncidencia: numSin,
        });
        setCscGuardado({ rech: rawRech, sin: rawSin });
        setJuntaDirty(true);
      } catch (err) {
        const msg =
          err instanceof ApiError
            ? err.message
            : 'No se pudieron guardar los datos de Calidad CSC.';
        setErrorCsc(msg);
        toast.error(msg);
        setGuardandoCsc(false);
        return;
      } finally {
        setGuardandoCsc(false);
      }
    }

    setPaso(5);
  };

  const portadaImg = useMemo(
    () => obtenerPortadaSemana(anioIso, semanaIso),
    [anioIso, semanaIso],
  );

  const diapositivas = useMemo(
    () => construirDiapositivasJunta(kpiData, dataAcum),
    [kpiData, dataAcum],
  );

  const semanasTabla = useMemo(
    () => dataAcum?.ventanaCuatroSemanas.map((s) => s.semanaIso) ?? semanasVentana ?? [semanaIso],
    [dataAcum, semanasVentana, semanaIso],
  );

  const construirUrlJunta = () => {
    return `/kpis?anio=${anioIso}&semana=${semanaIso}&junta=1&acumSemanas=${semanasTabla.join(',')}`;
  };

  const handleVerJunta = () => {
    if (!juntaLista || !kpiData) return;
    const url = construirUrlJunta();
    onClose();
    navigate(url, {
      state: {
        preloadedKpiData: kpiData,
        preloadedAcumuladoData: dataAcum,
      },
    });
  };

  const handleExportarPowerPoint = async () => {
    if (!juntaLista || !kpiData || exportandoPptx || exportandoPdf) return;
    setExportandoPptx(true);
    setOcultarBarra(false);
    setProgresoExport(10);
    setEtapaExport('GENERANDO ARCHIVO');

    try {
      // Ceder un frame para pintar de inmediato el estado inicial antes de montar el escenario
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
      setMontarStagePptx(true);
      setProgresoExport(25);
      await new Promise((resolve) => setTimeout(resolve, 420));

      if (!pptxStageRef.current) {
        toast.error('No se encontraron las gráficas renderizadas para exportar.');
        return;
      }
      await exportarJuntaAPowerPoint({
        data: kpiData,
        acumuladoData: dataAcum,
        semanasAcumulado: semanasTabla,
        portadaUrl: portadaImg,
        raizDom: pptxStageRef.current,
        onProgress: (pct) => {
          const mapeado = Math.round(30 + pct * 0.7);
          setProgresoExport(mapeado);
          setEtapaExport(mapeado >= 100 ? 'ARCHIVO LISTO' : 'GENERANDO ARCHIVO');
        },
      });
      toast.success('Presentación PowerPoint (.pptx) descargada.');
    } catch (err) {
      console.error('Error al exportar PPTX:', err);
      toast.error('No se pudo generar el archivo PowerPoint.');
      setProgresoExport(null);
      setEtapaExport('');
    } finally {
      setMontarStagePptx(false);
      setExportandoPptx(false);
    }
  };

  const handleExportarPdf = async () => {
    if (!juntaLista || !kpiData || exportandoPdf || exportandoPptx) return;
    setExportandoPdf(true);
    setOcultarBarra(false);
    setProgresoExport(15);
    setEtapaExport('GENERANDO ARCHIVO');

    try {
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
      setImprimiendoPdf(true);
      setProgresoExport(50);

      if (document.fonts?.ready) {
        await document.fonts.ready;
      }
      await new Promise((resolve) => setTimeout(resolve, 320));
      window.dispatchEvent(new Event('resize'));
      await new Promise((resolve) => setTimeout(resolve, 180));

      setProgresoExport(90);
      window.print();
      setProgresoExport(100);
      setEtapaExport('ARCHIVO LISTO');
      toast.success('Documento PDF de la junta listo.');
    } catch (err) {
      console.error('Error al exportar PDF:', err);
      toast.error('No se pudo preparar el documento PDF.');
      setProgresoExport(null);
      setEtapaExport('');
    } finally {
      setImprimiendoPdf(false);
      setExportandoPdf(false);
    }
  };

  const ventana = dataAcum?.ventanaCuatroSemanas ?? [];
  const disponiblesAnt = dataAcum?.semanasDisponiblesAnteriores ?? [];
  const semanasTexto =
    ventana.length > 0
      ? ventana.map((s) => `Sem. ${s.semanaIso}`).join(', ')
      : `Sem. ${semanaIso}`;

  const rechNum = totalRechazos.trim() !== '' ? Number(totalRechazos) : null;
  const sinIncNum = paresSinIncidencia.trim() !== '' ? Number(paresSinIncidencia) : null;
  const totalProdCsc =
    rechNum !== null && sinIncNum !== null ? rechNum + sinIncNum : null;
  const pctCsc =
    totalProdCsc !== null && totalProdCsc > 0 && rechNum !== null
      ? Number(((rechNum / totalProdCsc) * 100).toFixed(2))
      : totalProdCsc === 0
        ? 0
        : null;

  const tituloPaso =
    paso === 1
      ? 'Cargando Archivos'
      : paso === 2
        ? 'Capturar Producción Semanal'
        : paso === 3
          ? 'Semanas para el Acumulado'
          : paso === 4
            ? 'Calidad Total'
            : 'Junta Lista';

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="3xl">
      <ModalHeader
        title={`Generar junta · Semana ${semanaIso} (${anioIso}) — ${tituloPaso}`}
        onClose={onClose}
      />

      <ModalBody className="space-y-3 text-xs text-slate-700">
        {/* Indicador compacto de pasos */}
        <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px]">
          {[
            { num: 1 as const, label: '1. Cargar Archivos' },
            { num: 2 as const, label: '2. Producción Semanal' },
            { num: 3 as const, label: '3. Acumulado' },
            { num: 4 as const, label: '4. Calidad Total' },
            { num: 5 as const, label: '5. Junta Lista' },
          ].map((item) => (
            <div
              key={item.num}
              className={cn(
                'flex items-center gap-1.5 font-semibold',
                paso === item.num
                  ? 'text-marca-primario'
                  : paso > item.num
                    ? 'text-emerald-700'
                    : 'text-slate-400',
              )}
            >
              <span
                className={cn(
                  'inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold',
                  paso === item.num
                    ? 'bg-marca-primario text-white'
                    : paso > item.num
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-200 text-slate-500',
                )}
              >
                {paso > item.num ? '✓' : item.num}
              </span>
              <span className="hidden sm:inline">{item.label}</span>
            </div>
          ))}
        </div>

        {/* PASO 1: Sincronización de Archivos */}
        {paso === 1 && (
          <div className="space-y-3 py-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-800">{etapaSync}</span>
                {!ocultarBarraSync && !errorSync && (
                  <span className="font-codigo font-bold text-slate-800 tabular-nums">
                    {progresoSync}%
                  </span>
                )}
              </div>
              {!ocultarBarraSync && !errorSync && (
                <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all duration-300',
                      progresoSync === 100 ? 'bg-emerald-600' : 'bg-[#005a9c]',
                    )}
                    style={{ width: `${progresoSync}%` }}
                  />
                </div>
              )}
              {errorSync && (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
                  <span>{errorSync}</span>
                  <button
                    type="button"
                    onClick={() => void sincronizarArchivos()}
                    className="font-bold text-[#005a9c] hover:underline cursor-pointer shrink-0"
                  >
                    Reintentar
                  </button>
                </div>
              )}
            </div>

            {syncFinalizada && !sincronizando && syncResultadoDesconocido && !errorSync && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs">
                <div className="flex items-center gap-2 text-amber-900 font-semibold">
                  <Icon name="info" size="18px" />
                  <span>
                    La sincronización previa terminó, pero no fue posible verificar su resultado. Puedes continuar con los datos actuales.
                  </span>
                </div>
              </div>
            )}

            {syncFinalizada && !sincronizando && syncPreviaEnCurso && !syncResultadoDesconocido && !errorSync && (
              <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs">
                <div className="flex items-center gap-2 text-emerald-700 font-semibold">
                  <Icon name="check_circle" size="18px" />
                  <span>
                    La sincronización que ya estaba en curso finalizó correctamente. Ya puedes continuar con los datos actualizados.
                  </span>
                </div>
              </div>
            )}

            {syncFinalizada && !sincronizando && resumenSync && !errorSync && !syncPreviaEnCurso && (
              <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs space-y-2">
                {resumenSync.totalInsertados === 0 && resumenSync.totalActualizados === 0 ? (
                  <div className="flex items-center gap-2 text-emerald-700 font-semibold">
                    <Icon name="check_circle" size="18px" />
                    <span>Base de datos actualizada (sin registros nuevos).</span>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-800">
                        Registros cargados en esta sincronización
                      </span>
                      <span className="font-codigo text-[11px] font-bold text-emerald-700">
                        {resumenSync.totalInsertados > 0 &&
                          `+${resumenSync.totalInsertados.toLocaleString('es-MX')} nuevos`}
                        {resumenSync.totalInsertados > 0 &&
                          resumenSync.totalActualizados > 0 &&
                          ' · '}
                        {resumenSync.totalActualizados > 0 &&
                          `${resumenSync.totalActualizados.toLocaleString('es-MX')} actualizados`}
                      </span>
                    </div>
                    <div className="divide-y divide-slate-100 border-t border-slate-100 pt-1">
                      {resumenSync.cambiosArchivos.map((item) => (
                        <div
                          key={item.archivo}
                          className="flex items-center justify-between py-1 text-[11px]"
                        >
                          <span className="font-semibold text-slate-700">
                            {formatearNombreFuenteSync(item.archivo)}
                          </span>
                          <span className="font-codigo text-slate-600 tabular-nums">
                            {item.insertados > 0 && `+${item.insertados.toLocaleString('es-MX')} nuevos`}
                            {item.insertados > 0 && item.actualizados > 0 && ' · '}
                            {item.actualizados > 0 &&
                              `${item.actualizados.toLocaleString('es-MX')} actualizados`}
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            {sincronizando && !errorSync && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    syncPollCancelRef.current = true;
                    setSincronizando(false);
                    setSyncFinalizada(true);
                    setPaso(2);
                  }}
                  className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 hover:underline cursor-pointer"
                >
                  Continuar sin esperar →
                </button>
              </div>
            )}

            {syncFinalizada && !sincronizando && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => void sincronizarArchivos()}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  <Icon name="refresh" size="14px" />
                  <span>Volver a sincronizar archivos</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* PASO 2: Producción Semanal */}
        {paso === 2 && (
          <>
            {cargandoProd ? (
              <div className="py-10 text-center text-xs text-slate-500">
                Cargando producción semanal...
              </div>
            ) : detalleProd ? (
              <>
                <p className="text-[11px] text-slate-500">
                  {detalleProd.semana.label} · Puedes avanzar sin capturar todos los departamentos.
                </p>
                <div className="border border-border rounded-xl overflow-hidden bg-white">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-200 text-[10px] uppercase text-slate-600 font-bold">
                        <th className="py-2 px-3">Departamento</th>
                        <th className="py-2 px-3 text-right">Defectos</th>
                        <th className="py-2 px-3 text-right w-36">Producción</th>
                        <th className="py-2 px-3 text-right w-36">Devoluciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {deptosVisiblesProd.map((d) => {
                        const valor = valoresProd[d.claveDeptoReporte] ?? '';
                        const valorDev = devolucionesProd[d.claveDeptoReporte] ?? '';
                        const sinProd = valor.trim() === '';
                        return (
                          <tr key={d.claveDeptoReporte} className="hover:bg-slate-50/70">
                            <td className="py-1.5 px-3 font-semibold text-slate-800">
                              {d.nombre}
                            </td>
                            <td className="py-1.5 px-3 text-right font-codigo text-slate-600 tabular-nums">
                              {d.paresDefectuososSemana.toLocaleString('es-MX')}
                            </td>
                            <td className="py-1 px-3">
                              <input
                                type="text"
                                inputMode="numeric"
                                disabled={!puedeEditarProd || guardandoProd}
                                value={valor}
                                onChange={(e) =>
                                  actualizarProdValor(d.claveDeptoReporte, e.target.value)
                                }
                                placeholder="Sin captura"
                                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1 font-codigo text-xs text-right text-slate-900 focus:outline-none focus:ring-2 focus:ring-marca-primario/25 disabled:bg-slate-100 disabled:text-slate-500"
                              />
                            </td>
                            <td className="py-1 px-3">
                              <input
                                type="text"
                                inputMode="numeric"
                                disabled={!puedeEditarProd || guardandoProd || sinProd}
                                value={valorDev}
                                onChange={(e) =>
                                  actualizarProdDevolucion(d.claveDeptoReporte, e.target.value)
                                }
                                placeholder={sinProd ? 'Captura prod.' : 'Sin captura'}
                                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1 font-codigo text-xs text-right text-slate-900 focus:outline-none focus:ring-2 focus:ring-marca-primario/25 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                {avisoProd || 'No hay información de producción disponible para esta semana.'}
              </div>
            )}
          </>
        )}

        {/* PASO 3: Acumulado Semanal */}
        {paso === 3 && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-2 text-[11px] text-rose-900">
              <div className="flex flex-wrap items-center gap-1.5">
                <span>Semanas que miden el Acumulado:</span>
                <span className="inline-flex items-center rounded-md bg-white border border-rose-300 px-2 py-0.5 font-codigo font-bold text-rose-700">
                  {semanasTexto}
                </span>
              </div>
              {cargandoAcum && (
                <span className="text-[11px] font-semibold text-rose-700 shrink-0">
                  Recalculando...
                </span>
              )}
            </div>

            {!dataAcum ? (
              <div className="py-10 text-center text-xs text-slate-500">
                Cargando tabla de Acumulado Semanal...
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wide text-slate-600">
                      <th rowSpan={2} className="py-1.5 px-3 text-left border-r border-slate-200">
                        Departamento
                      </th>
                      <th
                        colSpan={ventana.length}
                        className="py-1.5 px-2 text-center border-t-2 border-l-2 border-b border-rose-500 bg-rose-50/70 text-rose-800"
                      >
                        <div className="inline-flex items-center justify-center gap-1.5">
                          {disponiblesAnt.length > 0 && (
                            <button
                              type="button"
                              disabled={cargandoAcum}
                              onClick={handleAgregarSemanaAnterior}
                              title="Agregar semana anterior"
                              aria-label="Agregar semana anterior"
                              className="inline-flex items-center justify-center h-5 w-5 rounded-md bg-rose-600 text-white shadow-xs hover:bg-rose-700 animate-pulse cursor-pointer disabled:opacity-40"
                            >
                              <Icon name="add" size="14px" />
                            </button>
                          )}
                          <span>% Defectos Semanal</span>
                        </div>
                      </th>
                      <th
                        rowSpan={2}
                        className="py-1.5 px-2.5 text-center border-t-2 border-r-2 border-l border-rose-500 bg-rose-50/70 text-rose-900"
                      >
                        <span className="block">Acum.</span>
                        <span className="block normal-case font-semibold text-[9px] text-rose-700 whitespace-nowrap">
                          {ventana.length <= 4
                            ? semanasTexto
                            : `Sem. ${ventana[0]!.semanaIso} a ${ventana[ventana.length - 1]!.semanaIso}`}
                        </span>
                      </th>
                    </tr>

                    <tr className="bg-slate-100 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wide text-slate-600">
                      {ventana.map((sem, idx) => (
                        <th
                          key={sem.yearWeek}
                          className={cn(
                            'py-1.5 px-2 text-center font-codigo border-r border-slate-200 whitespace-nowrap',
                            idx === 0 && 'border-l-2 border-l-rose-500',
                            sem.esSemanaActual && 'bg-slate-200/80 text-slate-900',
                          )}
                        >
                          <div className="inline-flex items-center justify-center gap-1.5">
                            <span>SEM. {sem.semanaIso}</span>
                            {!sem.esSemanaActual && (
                              <button
                                type="button"
                                disabled={cargandoAcum}
                                onClick={() => handleQuitarSemana(sem.semanaIso)}
                                title={`Quitar Semana ${sem.semanaIso}`}
                                aria-label={`Quitar Semana ${sem.semanaIso}`}
                                className="inline-flex items-center justify-center h-4 w-4 rounded-full bg-rose-600 text-white hover:bg-rose-700 animate-pulse cursor-pointer disabled:opacity-40"
                              >
                                <Icon name="close" size="11px" />
                              </button>
                            )}
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-200">
                    {dataAcum.departamentos.map((fila) => {
                      const acumCumple = fila.acumulado.cumpleMetaAcumulado;
                      return (
                        <tr key={fila.claveDeptoReporte} className="hover:bg-slate-50/70">
                          <td className="py-1.5 px-3 font-bold text-slate-900 border-r border-slate-200 whitespace-nowrap">
                            {fila.nombre}
                          </td>

                          {fila.cuatroSemanas.map((celda, idx) => {
                            const esActual = ventana[idx]?.esSemanaActual ?? false;
                            const supera = celda.cumpleMeta === false;
                            const cumple =
                              celda.cumpleMeta === true &&
                              celda.paresDefectuosos > 0 &&
                              celda.porcentajeDefecto !== 0;
                            return (
                              <td
                                key={celda.yearWeek}
                                className={cn(
                                  'py-1.5 px-2 text-center font-codigo border-r border-slate-200 tabular-nums whitespace-nowrap',
                                  idx === 0 && 'border-l-2 border-l-rose-500',
                                  esActual && supera && 'bg-rose-50/90 font-bold',
                                  esActual && cumple && 'bg-emerald-50/90 font-bold',
                                  supera
                                    ? 'text-rose-700'
                                    : cumple
                                      ? 'text-emerald-700'
                                      : 'text-slate-700',
                                )}
                              >
                                {celda.estadoProduccion === 'SIN_CAPTURA'
                                  ? ''
                                  : formatearPct(celda.porcentajeDefecto)}
                              </td>
                            );
                          })}

                          <td
                            className={cn(
                              'py-1.5 px-2.5 text-center font-codigo font-bold border-r-2 border-r-rose-500 bg-rose-50/20 tabular-nums whitespace-nowrap',
                              acumCumple === false && 'text-rose-700',
                              acumCumple === true &&
                                fila.acumulado.porcentajeAcumulado !== 0 &&
                                'text-emerald-700',
                              (acumCumple === null || fila.acumulado.porcentajeAcumulado === 0) &&
                                'text-slate-700',
                            )}
                          >
                            {formatearPct(fila.acumulado.porcentajeAcumulado)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>

                  <tfoot>
                    <tr className="bg-slate-100 border-t-2 border-slate-300 font-bold text-slate-900">
                      <td className="py-1.5 px-3 border-r border-slate-200 uppercase">TOTAL GENERAL</td>

                      {dataAcum.totales.cuatroSemanas.map((celda, idx) => {
                        const supera = celda.cumpleMeta === false;
                        const cumple =
                          celda.cumpleMeta === true &&
                          celda.defectosTotal > 0 &&
                          celda.porcentajeDefecto !== 0;
                        return (
                          <td
                            key={celda.yearWeek}
                            className={cn(
                              'py-1.5 px-2 text-center font-codigo border-r border-b-2 border-b-rose-500 border-r-slate-200 tabular-nums whitespace-nowrap',
                              idx === 0 && 'border-l-2 border-l-rose-500',
                              supera
                                ? 'text-rose-700'
                                : cumple
                                  ? 'text-emerald-700'
                                  : 'text-slate-900',
                            )}
                          >
                            {formatearPct(celda.porcentajeDefecto)}
                          </td>
                        );
                      })}

                      <td
                        className={cn(
                          'py-1.5 px-2.5 text-center font-codigo font-black border-r-2 border-b-2 border-rose-500 bg-rose-50/30 tabular-nums whitespace-nowrap',
                          dataAcum.totales.acumulado.cumpleMetaGeneralAcumulado === false &&
                            'text-rose-700',
                          dataAcum.totales.acumulado.cumpleMetaGeneralAcumulado === true &&
                            'text-emerald-700',
                        )}
                      >
                        {formatearPct(dataAcum.totales.acumulado.porcentajeAcumulado)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </>
        )}

        {/* PASO 4: Calidad Total */}
        {paso === 4 && (
          <div className="space-y-4">
            <div className="flex flex-col items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-center">
              <p className="text-xs text-slate-700">
                Ingresa los valores de <strong className="text-slate-900">Calidad Total</strong>{' '}
                (Semana {semanaIso} · {anioIso}) marcados como{' '}
                <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white align-middle">
                  1
                </span>{' '}
                y{' '}
                <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white align-middle">
                  2
                </span>
              </p>

              {/* Recreación completa en miniatura del Estadístico de Calidad (sin textos ni líneas grises) */}
              <div
                aria-hidden="true"
                className="w-[220px] rounded-md border border-slate-200 bg-white p-1.5 shadow-xs space-y-2"
              >
                <div className="h-2 w-full rounded-[2px] bg-sky-300" />

                <div className="grid grid-cols-5 gap-1">
                  <div className="h-6 rounded-[2px] border border-slate-300 overflow-hidden flex flex-col">
                    <div className="h-1.5 bg-white border-b border-slate-200" />
                    <div className="flex-1 bg-purple-600" />
                  </div>
                  <div className="h-6 rounded-[2px] border border-slate-300 overflow-hidden flex flex-col">
                    <div className="h-1.5 bg-white border-b border-slate-200" />
                    <div className="flex-1 bg-emerald-500" />
                  </div>
                  <div className="relative h-6 rounded-[2px] border-2 border-red-600 ring-1 ring-red-500/40 flex flex-col">
                    <div className="h-1.5 bg-white border-b border-slate-200" />
                    <div className="flex-1 bg-amber-300" />
                    <span className="absolute -top-2 -right-1.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-[9px] font-black text-white shadow">
                      1
                    </span>
                  </div>
                  <div className="h-6 rounded-[2px] border border-slate-300 overflow-hidden flex flex-col">
                    <div className="h-1.5 bg-white border-b border-slate-200" />
                    <div className="flex-1 bg-red-700" />
                  </div>
                  <div className="relative h-6 rounded-[2px] border-2 border-red-600 ring-1 ring-red-500/40 flex flex-col">
                    <div className="h-1.5 bg-white border-b border-slate-200" />
                    <div className="flex-1 bg-sky-400" />
                    <span className="absolute -top-2 -right-1.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-[9px] font-black text-white shadow">
                      2
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-1.5 pt-0.5">
                  <div className="flex-1 space-y-[2px] pl-1 pb-0.5">
                    <div className="h-[3px] w-[48%] bg-blue-500 rounded-r-xs" />
                    <div className="h-[3px] w-[62%] bg-blue-500 rounded-r-xs" />
                    <div className="h-[3px] w-[76%] bg-blue-500 rounded-r-xs" />
                    <div className="h-[3px] w-[86%] bg-blue-500 rounded-r-xs" />
                    <div className="h-[3px] w-[30%] bg-amber-400 rounded-r-xs" />
                    <div className="h-[3px] w-[42%] bg-amber-400 rounded-r-xs" />
                    <div className="h-[3px] w-[72%] bg-amber-400 rounded-r-xs" />
                    <div className="h-[3px] w-[90%] bg-amber-400 rounded-r-xs" />
                    <div className="h-[3px] w-[14%] bg-red-700 rounded-r-xs" />
                    <div className="h-[3px] w-[28%] bg-red-700 rounded-r-xs" />
                    <div className="h-[3px] w-[52%] bg-red-700 rounded-r-xs" />
                  </div>
                  <div className="rounded-[2px] border border-slate-200 bg-slate-50 p-1 space-y-1 shrink-0">
                    <span className="block h-1.5 w-1.5 rounded-[1px] bg-red-700" />
                    <span className="block h-1.5 w-1.5 rounded-[1px] bg-amber-400" />
                    <span className="block h-1.5 w-1.5 rounded-[1px] bg-blue-500" />
                  </div>
                </div>
              </div>
            </div>

            {errorCsc && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                {errorCsc}
              </div>
            )}

            {cargandoCsc ? (
              <div className="py-8 text-center text-xs text-slate-500">
                Cargando datos guardados...
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white">
                      1
                    </span>
                    <span>Total rechazados</span>
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    disabled={guardandoCsc}
                    value={totalRechazos}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val !== '' && !/^\d+$/.test(val)) return;
                      setTotalRechazos(val);
                      setErrorCsc(null);
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-codigo text-sm text-right text-slate-900 focus:outline-none focus:ring-2 focus:ring-marca-primario/25"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white">
                      2
                    </span>
                    <span>Pares sin incidencia</span>
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    disabled={guardandoCsc}
                    value={paresSinIncidencia}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val !== '' && !/^\d+$/.test(val)) return;
                      setParesSinIncidencia(val);
                      setErrorCsc(null);
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-codigo text-sm text-right text-slate-900 focus:outline-none focus:ring-2 focus:ring-marca-primario/25"
                  />
                </label>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div>
                <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  Pares Producidos
                </span>
                <span className="font-codigo text-base font-bold text-slate-900 tabular-nums">
                  {totalProdCsc !== null ? totalProdCsc.toLocaleString('es-MX') : '—'}
                </span>
              </div>
              <div className="text-right">
                <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  % Calidad Total
                </span>
                <span className="font-codigo text-base font-black text-slate-900 tabular-nums">
                  {pctCsc !== null ? `${pctCsc.toFixed(2)}%` : '—'}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* PASO 5: Opciones de Junta */}
        {paso === 5 && (
          <div className="space-y-3 py-1">
            {/* Barra de progreso real: se oculta 2s después de llegar al 100% */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold text-slate-700 truncate">
                  {progresoExport !== null
                    ? etapaExport || 'GENERANDO ARCHIVO'
                    : errorPrep
                      ? 'ERROR AL GENERAR JUNTA'
                      : etapaPrep || 'GENERANDO JUNTA'}
                </span>
                {!ocultarBarra && (
                  <span className="font-codigo font-bold text-slate-800 tabular-nums shrink-0">
                    {progresoActual}%
                  </span>
                )}
              </div>
              {!ocultarBarra && (
                <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all duration-300',
                      errorPrep
                        ? 'bg-rose-600'
                        : progresoActual === 100
                          ? 'bg-emerald-600'
                          : 'bg-[#005a9c]',
                    )}
                    style={{
                      width: `${progresoActual}%`,
                    }}
                  />
                </div>
              )}
              {errorPrep && (
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-rose-700">{errorPrep}</span>
                  <button
                    type="button"
                    onClick={() => void prepararJunta()}
                    className="text-[11px] font-bold text-[#005a9c] hover:underline cursor-pointer"
                  >
                    Reintentar
                  </button>
                </div>
              )}
            </div>

            {/* Botón grande: Ver Junta */}
            <button
              type="button"
              disabled={!juntaLista || exportandoPptx || exportandoPdf}
              onClick={handleVerJunta}
              className="w-full flex items-center justify-center gap-3 rounded-xl bg-[#005a9c] hover:bg-[#00487e] px-5 py-5 text-white shadow-sm transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Icon name="slideshow" size="28px" />
              <div className="text-left">
                <span className="block text-base font-bold leading-tight">Ver junta</span>
                <span className="block text-[11px] text-white/80">
                  {juntaLista
                    ? 'Abrir presentación interactiva de la semana'
                    : 'Esperando a que termine la generación...'}
                </span>
              </div>
            </button>

            {/* Dos botones pequeños: POWER POINT y PDF */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={!juntaLista || exportandoPptx || exportandoPdf}
                onClick={() => void handleExportarPowerPoint()}
                className="flex items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-3 text-slate-800 shadow-xs hover:bg-orange-50/60 hover:border-orange-300 transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-6 w-6 shrink-0"
                  aria-hidden="true"
                >
                  <rect x="7" y="3" width="14" height="18" rx="2" fill="#D24726" opacity="0.22" />
                  <circle cx="15" cy="12" r="5" fill="#D24726" opacity="0.75" />
                  <path d="M15 7a5 5 0 0 1 5 5h-5V7z" fill="#B73B1E" />
                  <rect x="2" y="5" width="11" height="14" rx="1.8" fill="#D24726" />
                  <text
                    x="7.5"
                    y="15"
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize="8.5"
                    fontWeight="bold"
                    fontFamily="Arial, sans-serif"
                  >
                    P
                  </text>
                </svg>
                <span className="text-xs font-bold tracking-wide text-slate-800">
                  {exportandoPptx ? 'GENERANDO...' : 'POWER POINT'}
                </span>
              </button>

              <button
                type="button"
                disabled={!juntaLista || exportandoPdf || exportandoPptx}
                onClick={() => void handleExportarPdf()}
                className="flex items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-3 text-slate-800 shadow-xs hover:bg-rose-50/60 hover:border-rose-300 transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-6 w-6 shrink-0"
                  aria-hidden="true"
                >
                  <path
                    d="M6 2h8l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"
                    fill="#FEE2E2"
                    stroke="#DC2626"
                    strokeWidth="1.4"
                  />
                  <path d="M14 2v5h5" fill="#FCA5A5" />
                  <rect x="5" y="12.5" width="13" height="6" rx="1.2" fill="#DC2626" />
                  <text
                    x="11.5"
                    y="17"
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize="5"
                    fontWeight="bold"
                    fontFamily="Arial, sans-serif"
                  >
                    PDF
                  </text>
                </svg>
                <span className="text-xs font-bold tracking-wide text-slate-800">
                  {exportandoPdf ? 'GENERANDO...' : 'PDF'}
                </span>
              </button>
            </div>

            {/* Escenario oculto memoizado (se renderiza 1 sola vez sin re-renderizarse con onProgress) */}
            {montarStagePptx && kpiData && (
              <JuntaPptxStage
                stageRef={pptxStageRef}
                diapositivas={diapositivas}
                kpiData={kpiData}
                dataAcum={dataAcum}
                semanasTabla={semanasTabla}
                portadaImg={portadaImg}
              />
            )}

            {/* Portal oculto de impresión para exportar PDF directo desde el modal */}
            {imprimiendoPdf &&
              kpiData &&
              createPortal(
                <div
                  id="junta-modal-print"
                  aria-hidden="true"
                  className="fixed -left-[12000px] top-0 w-[264mm] bg-white text-slate-900 print:static print:left-auto print:w-[264mm] print:mx-auto"
                >
                  <style>{'@media print { body > *:not(#junta-modal-print) { display: none !important; } }'}</style>
                  <div className="space-y-4 print:space-y-0">
                    {diapositivas.map((slide) => (
                      <div key={`modal-print-${slide.id}`}>
                        <JuntaSlideItem
                          slide={slide}
                          data={kpiData}
                          acumuladoData={dataAcum}
                          semanasTabla={semanasTabla}
                          portadaImg={portadaImg}
                          modoImpresion={true}
                          paraPptx={false}
                        />
                      </div>
                    ))}
                  </div>
                </div>,
                document.body,
              )}
          </div>
        )}
      </ModalBody>

      <ModalFooter className="flex items-center justify-between gap-2">
        <div>
          {paso > 1 && (
            <Button
              type="button"
              variant="outline"
              disabled={guardandoProd || guardandoCsc || exportandoPptx || exportandoPdf}
              onClick={() =>
                setPaso(paso === 5 ? 4 : paso === 4 ? 3 : paso === 3 ? 2 : 1)
              }
              className="inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Icon name="arrow_back" size="16px" />
              <span>Anterior</span>
            </Button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {paso === 1 && (
            <Button
              type="button"
              variant="primary"
              disabled={sincronizando}
              onClick={() => setPaso(2)}
              className="inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>Siguiente</span>
              <Icon name="arrow_forward" size="16px" />
            </Button>
          )}

          {paso === 2 && (
            <Button
              type="button"
              variant="primary"
              isLoading={guardandoProd}
              disabled={cargandoProd}
              onClick={() => void handleSiguientePaso1()}
              className="inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>Siguiente</span>
              <Icon name="arrow_forward" size="16px" />
            </Button>
          )}

          {paso === 3 && (
            <Button
              type="button"
              variant="primary"
              disabled={cargandoAcum || !dataAcum}
              onClick={handleSiguientePaso2}
              className="inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>Siguiente</span>
              <Icon name="arrow_forward" size="16px" />
            </Button>
          )}

          {paso === 4 && (
            <Button
              type="button"
              variant="primary"
              isLoading={guardandoCsc}
              disabled={cargandoCsc}
              onClick={() => void handleFinalizarPaso3()}
              className="inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>Siguiente</span>
              <Icon name="arrow_forward" size="16px" />
            </Button>
          )}

          {paso === 5 && (
            <Button
              type="button"
              variant="cancelar"
              disabled={exportandoPptx || exportandoPdf}
              onClick={onClose}
            >
              Cerrar
            </Button>
          )}
        </div>
      </ModalFooter>
    </Modal>
  );
}
