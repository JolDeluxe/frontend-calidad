import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Modal, ModalBody, ModalFooter, ModalHeader } from '@/components/ui/modal';
import { kpisApi } from '../api/kpis-api';
import { GenerarJuntaModal } from '../components/generar-junta-modal';
import { AnalisisHojaImpresion } from '../components/analisis-modelos/analisis-hoja-impresion';
import { KpiAnalisisCruzadoSection } from '../components/analisis-modelos/kpi-analisis-cruzado-section';
import { KpiCalidadTotalPlantaCard } from '../components/kpi-calidad-total-planta';
import { KpiFichaDepartamentoCard } from '../components/kpi-ficha-departamento';
import { GraficoControlBandas, KpiGraficosControl } from '../components/kpi-graficos-control';
import { KpiTopCorteAdornoCard } from '../components/kpi-top-corte-adorno';
import { JuntaPresentacionPage } from './junta-presentacion-page';
import type {
  KpiFichaDepartamento,
  KpisAnalisisModelosResponse,
  KpisReporteResponse,
  PeriodoKpis,
} from '../types/kpis.types';
import {
  esLineaCodigoAccesorios,
  obtenerEtiquetasUnidad,
} from '@/shared/utils/unidad-medida.utils';

const MESES_NOMBRE = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

interface HojaExportable {
  id: string;
  titulo: string;
  tipo:
    | 'csc'
    | 'planta'
    | 'hoja1'
    | 'hoja2'
    | 'analisis-deptos'
    | 'analisis-defectos'
    | 'analisis-modelos';
  ficha?: KpiFichaDepartamento;
}

function MiniPreviewHoja({ children }: { children: ReactNode }) {
  const contRef = useRef<HTMLDivElement>(null);
  const [escala, setEscala] = useState(0.4);
  const ANCHO_BASE = 1020;

  useEffect(() => {
    const el = contRef.current;
    if (!el) return;
    const actualizar = () => {
      const w = el.clientWidth;
      if (w > 0) setEscala(w / ANCHO_BASE);
    };
    actualizar();
    const ro = new ResizeObserver(actualizar);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={contRef}
      className="relative w-full aspect-[16/10] overflow-hidden rounded-lg border border-slate-200 bg-white pointer-events-none select-none"
    >
      <div
        style={{
          width: `${ANCHO_BASE}px`,
          transform: `scale(${escala})`,
          transformOrigin: 'top left',
        }}
      >
        {children}
      </div>
    </div>
  );
}

export function KpisPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const autoPrintDoneRef = useRef(false);

  const rawPeriodo = searchParams.get('periodo');
  const periodoParam: PeriodoKpis =
    rawPeriodo === 'mes' || rawPeriodo === 'rango' ? rawPeriodo : 'semana';
  const lineaIdParam = Number(searchParams.get('lineaId')) || undefined;
  const anioParam = Number(searchParams.get('anio')) || undefined;
  const semanaParam = Number(searchParams.get('semana')) || undefined;
  const mesParam = Number(searchParams.get('mes')) || undefined;
  const desdeParam = searchParams.get('desde') || undefined;
  const hastaParam = searchParams.get('hasta') || undefined;
  const deptoParam = searchParams.get('depto') || '';
  const vistaActiva: 'indicadores' | 'analisis' =
    searchParams.get('vista') === 'analisis' ? 'analisis' : 'indicadores';
  const printParam = searchParams.get('print') === '1';
  const juntaParam = searchParams.get('junta') === '1';

  const [data, setData] = useState<KpisReporteResponse | null>(null);
  const [analisisData, setAnalisisData] = useState<KpisAnalisisModelosResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [modoImpresion, setModoImpresion] = useState(printParam);

  // Modal de selección de hojas para Exportar PDF
  const [modalPdfOpen, setModalPdfOpen] = useState(false);
  const [hojasSeleccionadas, setHojasSeleccionadas] = useState<string[]>([]);

  // Modal de Generar junta
  const [modalJuntaOpen, setModalJuntaOpen] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const res = await kpisApi.getSemana({
        periodo: periodoParam,
        lineaId: lineaIdParam,
        anioIso: periodoParam === 'semana' ? anioParam : undefined,
        semanaIso: periodoParam === 'semana' ? semanaParam : undefined,
        anio: periodoParam === 'mes' ? anioParam : undefined,
        mes: periodoParam === 'mes' ? mesParam : undefined,
        fechaDesde: periodoParam === 'rango' ? desdeParam : undefined,
        fechaHasta: periodoParam === 'rango' ? hastaParam : undefined,
      });
      setData(res);
    } catch (err) {
      console.error('Error al cargar indicadores de calidad:', err);
      setErrorMsg('No se pudo cargar la información de indicadores para el periodo seleccionado.');
    } finally {
      setLoading(false);
    }
  }, [periodoParam, lineaIdParam, anioParam, semanaParam, mesParam, desdeParam, hastaParam]);

  useEffect(() => {
    if (!juntaParam) void cargar();
  }, [cargar, juntaParam]);

  useEffect(() => {
    if (printParam && !loading && data && !autoPrintDoneRef.current) {
      autoPrintDoneRef.current = true;
      setModoImpresion(true);
      const timer = setTimeout(() => {
        window.dispatchEvent(new Event('resize'));
        setTimeout(() => {
          window.print();
          setModoImpresion(false);
        }, 200);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [printParam, loading, data]);

  const ejecutarImpresion = () => {
    setModoImpresion(true);
    setTimeout(() => {
      window.dispatchEvent(new Event('resize'));
      setTimeout(() => {
        window.print();
        setModoImpresion(false);
      }, 250);
    }, 350);
  };

  const updateParams = (updates: {
    periodo?: PeriodoKpis;
    lineaId?: number;
    anio?: number;
    semana?: number;
    mes?: number;
    desde?: string;
    hasta?: string;
    depto?: string;
    vista?: 'indicadores' | 'analisis';
  }) => {
    const next = new URLSearchParams(searchParams);
    next.delete('print');
    next.delete('ficha');
    if (updates.lineaId !== undefined) {
      next.set('lineaId', String(updates.lineaId));
    }
    if (updates.periodo !== undefined) {
      if (updates.periodo === 'semana') {
        next.delete('periodo');
        next.delete('mes');
        next.delete('desde');
        next.delete('hasta');
      } else if (updates.periodo === 'mes') {
        next.set('periodo', 'mes');
        next.delete('semana');
        next.delete('desde');
        next.delete('hasta');
      } else {
        next.set('periodo', 'rango');
        next.delete('anio');
        next.delete('semana');
        next.delete('mes');
      }
    }
    if (updates.anio !== undefined) next.set('anio', String(updates.anio));
    if (updates.semana !== undefined) next.set('semana', String(updates.semana));
    if (updates.mes !== undefined) next.set('mes', String(updates.mes));
    if (updates.desde !== undefined) next.set('desde', updates.desde);
    if (updates.hasta !== undefined) next.set('hasta', updates.hasta);
    if (updates.depto !== undefined) {
      next.set('depto', updates.depto);
    }
    if (updates.vista === 'analisis') {
      next.set('vista', 'analisis');
    } else if (updates.vista === 'indicadores') {
      next.delete('vista');
    }
    setSearchParams(next, { replace: true });
  };

  const anioActual = data?.semana.anioIso ?? anioParam ?? new Date().getFullYear();
  const semanaActual = data?.semana.semanaIso ?? semanaParam ?? 1;
  const anioMesActual =
    data?.periodoDetalle?.anio ?? anioParam ?? data?.semana.anioIso ?? new Date().getFullYear();
  const mesActual =
    data?.periodoDetalle?.mes ??
    mesParam ??
    (data?.semana.fechaInicio ? Number(data.semana.fechaInicio.slice(5, 7)) : new Date().getMonth() + 1);
  const desdeActual = desdeParam ?? data?.semana.fechaInicio ?? '';
  const hastaActual = hastaParam ?? data?.semana.fechaFin ?? '';
  const periodoLabelCorto =
    data?.periodoDetalle?.labelCorto ??
    (data ? `Semana ${data.semana.semanaIso} · ${data.semana.anioIso}` : '');

  const cambiarPeriodo = (nuevoPeriodo: PeriodoKpis) => {
    if (nuevoPeriodo === periodoParam) return;
    if (nuevoPeriodo === 'semana') {
      const next = new URLSearchParams(searchParams);
      next.delete('print');
      next.delete('ficha');
      next.delete('periodo');
      next.delete('mes');
      next.delete('desde');
      next.delete('hasta');
      next.delete('anio');
      next.delete('semana');
      setSearchParams(next, { replace: true });
      return;
    }
    if (nuevoPeriodo === 'mes') {
      const anioDef = anioParam ?? data?.semana.anioIso ?? new Date().getFullYear();
      const mesDef =
        mesParam ??
        (data?.semana.fechaInicio ? Number(data.semana.fechaInicio.slice(5, 7)) : new Date().getMonth() + 1);
      updateParams({ periodo: 'mes', anio: anioDef, mes: mesDef });
      return;
    }
    const desdeDef = desdeParam ?? data?.semana.fechaInicio ?? '';
    const hastaDef = hastaParam ?? data?.semana.fechaFin ?? '';
    updateParams({
      periodo: 'rango',
      desde: desdeDef || undefined,
      hasta: hastaDef || undefined,
    });
  };

  const moverMes = (delta: -1 | 1) => {
    let y = anioMesActual;
    let m = mesActual + delta;
    if (m < 1) {
      y -= 1;
      m = 12;
    } else if (m > 12) {
      y += 1;
      m = 1;
    }
    updateParams({ periodo: 'mes', anio: y, mes: m });
  };
  const ultima = data?.ultimaConcluida;
  const maxSemanaAnio = ultima && anioActual === ultima.anioIso ? ultima.semanaIso : 52;
  const puedeAvanzar = !ultima || anioActual * 100 + semanaActual < ultima.yearWeek;

  const moverSemana = (delta: -1 | 1) => {
    if (delta === -1) {
      if (semanaActual > 1) {
        updateParams({ anio: anioActual, semana: semanaActual - 1 });
      } else {
        const anioAnt = anioActual - 1;
        if (data?.aniosDisponibles.includes(anioAnt)) {
          updateParams({ anio: anioAnt, semana: 52 });
        }
      }
    } else {
      if (!puedeAvanzar) return;
      if (semanaActual < maxSemanaAnio) {
        updateParams({ anio: anioActual, semana: semanaActual + 1 });
      } else {
        const anioSig = anioActual + 1;
        if (data?.aniosDisponibles.includes(anioSig)) {
          updateParams({ anio: anioSig, semana: 1 });
        }
      }
    }
  };

  const deptoActivo = deptoParam || 'TODOS';
  const unidadMedida = data?.linea?.unidadMedida ?? 'PARES';
  const esAccesorios = esLineaCodigoAccesorios(data?.linea?.codigo);
  const etiquetasUnidad = obtenerEtiquetasUnidad(unidadMedida);
  const lineasNegocio = data?.lineasNegocioDisponibles ?? [];
  const lineaActivaId = data?.linea?.id ?? lineaIdParam;

  // Limpiar snapshot de análisis cuando cambie la línea, el periodo o el departamento
  useEffect(() => {
    setAnalisisData(null);
  }, [lineaIdParam, periodoParam, anioParam, semanaParam, mesParam, desdeParam, hastaParam, deptoActivo]);

  const fichasVisibles = useMemo(() => {
    if (!data) return [];
    if (deptoActivo === 'TODOS') return [];
    const deptoId = Number(deptoActivo);
    return data.fichas.filter(
      (f) =>
        f.fichaId === deptoActivo ||
        (!Number.isNaN(deptoId) && f.departamentoId === deptoId)
    );
  }, [data, deptoActivo]);

  const hojasExportables = useMemo<HojaExportable[]>(() => {
    if (!data) return [];

    // Exportación contextual para la pestaña «Análisis Defectos × Modelos»
    if (vistaActiva === 'analisis') {
      if (!analisisData || analisisData.resumen.totalParesDefectuosos === 0) return [];
      const etiquetaAmbito =
        deptoActivo === 'TODOS' ? 'GENERAL' : analisisData.ambito.nombre;
      const listaAnalisis: HojaExportable[] = [];
      if (deptoActivo === 'TODOS') {
        listaAnalisis.push({
          id: 'analisis:deptos',
          titulo: 'GENERAL · Defectos por Departamento',
          tipo: 'analisis-deptos',
        });
      }
      listaAnalisis.push({
        id: 'analisis:defectos',
        titulo: `${etiquetaAmbito} · Top 10 Defectos y Top 3 Modelos`,
        tipo: 'analisis-defectos',
      });
      listaAnalisis.push({
        id: 'analisis:modelos',
        titulo: `${etiquetaAmbito} · Top 10 Modelos y Top 3 Defectos`,
        tipo: 'analisis-modelos',
      });
      return listaAnalisis;
    }

    const lista: HojaExportable[] = [];
    if (deptoActivo === 'TODOS') {
      lista.push({
        id: 'general:planta',
        titulo: 'GRÁFICO DE CONTROL % SEMANAL',
        tipo: 'planta',
      });
      if (!esAccesorios) {
        lista.push({
          id: 'general:csc',
          titulo: 'GRÁFICO DE CONTROL % DE CALIDAD CSC',
          tipo: 'csc',
        });
      }
      for (const f of data.fichas) {
        lista.push({
          id: `${f.fichaId}:hoja1`,
          titulo: `${f.nombre} · 1`,
          tipo: 'hoja1',
          ficha: f,
        });
        lista.push({
          id: `${f.fichaId}:hoja2`,
          titulo: `${f.nombre} · 2`,
          tipo: 'hoja2',
          ficha: f,
        });
      }
      return lista;
    }

    for (const f of fichasVisibles) {
      lista.push({
        id: `${f.fichaId}:hoja1`,
        titulo: `${f.nombre} · 1`,
        tipo: 'hoja1',
        ficha: f,
      });
      lista.push({
        id: `${f.fichaId}:hoja2`,
        titulo: `${f.nombre} · 2`,
        tipo: 'hoja2',
        ficha: f,
      });
    }
    return lista;
  }, [data, vistaActiva, analisisData, deptoActivo, fichasVisibles]);

  const hojasAImprimir = useMemo(() => {
    if (hojasSeleccionadas.length === 0) return hojasExportables;
    const setIds = new Set(hojasSeleccionadas);
    return hojasExportables.filter((h) => setIds.has(h.id));
  }, [hojasExportables, hojasSeleccionadas]);

  const abrirModalPdf = () => {
    setHojasSeleccionadas(hojasExportables.map((h) => h.id));
    setModalPdfOpen(true);
  };

  if (juntaParam) {
    return (
      <div className="fixed inset-0 z-[90] overflow-y-auto bg-slate-900 print:static print:inset-auto print:overflow-visible print:bg-white">
        <JuntaPresentacionPage />
      </div>
    );
  }

  return (
    <section
      className={
        modoImpresion ? 'w-[264mm] print:w-[264mm] mx-auto space-y-4 print:space-y-0' : 'space-y-4'
      }
    >
      {/* Encabezado Principal (estilo Registro) */}
      <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-border/80 print:hidden">
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 uppercase">
            INDICADORES DE CALIDAD
          </h1>
        </div>

        {data && (
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <Icon name="calendar_today" size="14px" className="text-marca-primario shrink-0" />
            <span className="font-semibold text-slate-700 truncate max-w-xs sm:max-w-md">
              {data.semana.label}
            </span>
          </div>
        )}
      </div>

      {/* Selector de línea de negocio (BOTA | ACCESORIOS) debajo del título y antes de filtros de fecha */}
      {lineasNegocio.length > 1 && (
        <div className="flex items-center print:hidden">
          <div
            className="inline-flex items-center rounded-lg bg-slate-100 p-1 border border-slate-200/80"
            role="group"
            aria-label="Línea de negocio"
          >
            {lineasNegocio.map((lin) => {
              const activa = lineaActivaId === lin.id;
              return (
                <button
                  key={lin.id}
                  type="button"
                  disabled={loading}
                  onClick={() => updateParams({ lineaId: lin.id, depto: 'TODOS' })}
                  className={`px-4 py-1.5 text-xs font-bold uppercase rounded-md transition-colors cursor-pointer ${
                    activa
                      ? 'bg-white text-marca-primario shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {lin.nombre}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Barra de filtros y acciones */}
      <div className="bg-white rounded-xl border border-border p-3 shadow-xs flex items-center justify-between gap-3 flex-wrap sm:flex-nowrap print:hidden">
        <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap min-w-0">
          {/* Selector de modalidad: Semana | Mes | Rango */}
          <div
            className="inline-flex items-center rounded-lg bg-slate-100 p-1 shrink-0"
            role="group"
            aria-label="Tipo de periodo"
          >
            {(['semana', 'mes', 'rango'] as const).map((p) => {
              const etiqueta = p === 'semana' ? 'Semana' : p === 'mes' ? 'Mes' : 'Rango';
              const activo = periodoParam === p;
              return (
                <button
                  key={p}
                  type="button"
                  disabled={loading}
                  onClick={() => cambiarPeriodo(p)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    activo
                      ? 'bg-white text-marca-primario shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {etiqueta}
                </button>
              );
            })}
          </div>

          {/* Controles dependientes del periodo */}
          {periodoParam === 'semana' && (
            <div className="inline-flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={loading}
                onClick={() => moverSemana(-1)}
                title="Semana anterior"
                className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-40"
              >
                <Icon name="chevron_left" size="18px" />
              </button>

              <select
                value={anioActual}
                disabled={loading}
                onChange={(e) => updateParams({ anio: Number(e.target.value), semana: 1 })}
                aria-label="Año"
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800 cursor-pointer"
              >
                {(data?.aniosDisponibles || [anioActual]).map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>

              <select
                value={semanaActual}
                disabled={loading}
                onChange={(e) => updateParams({ anio: anioActual, semana: Number(e.target.value) })}
                aria-label="Semana"
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800 cursor-pointer"
              >
                {Array.from({ length: maxSemanaAnio }, (_, idx) => idx + 1).map((w) => (
                  <option key={w} value={w}>
                    Semana {w}
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={loading || !puedeAvanzar}
                onClick={() => moverSemana(1)}
                title="Semana siguiente"
                className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Icon name="chevron_right" size="18px" />
              </button>
            </div>
          )}

          {periodoParam === 'mes' && (
            <div className="inline-flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={loading}
                onClick={() => moverMes(-1)}
                title="Mes anterior"
                className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-40"
              >
                <Icon name="chevron_left" size="18px" />
              </button>

              <select
                value={anioMesActual}
                disabled={loading}
                onChange={(e) =>
                  updateParams({ periodo: 'mes', anio: Number(e.target.value), mes: mesActual })
                }
                aria-label="Año del mes"
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800 cursor-pointer"
              >
                {(data?.aniosDisponibles || [anioMesActual]).map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>

              <select
                value={mesActual}
                disabled={loading}
                onChange={(e) =>
                  updateParams({ periodo: 'mes', anio: anioMesActual, mes: Number(e.target.value) })
                }
                aria-label="Mes"
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800 cursor-pointer"
              >
                {MESES_NOMBRE.map((nombre, idx) => (
                  <option key={idx + 1} value={idx + 1}>
                    {nombre}
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={loading}
                onClick={() => moverMes(1)}
                title="Mes siguiente"
                className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-40"
              >
                <Icon name="chevron_right" size="18px" />
              </button>
            </div>
          )}

          {periodoParam === 'rango' && (
            <div className="inline-flex items-center gap-1.5 shrink-0 flex-wrap sm:flex-nowrap">
              <span className="text-xs font-semibold text-slate-500">Del</span>
              <input
                type="date"
                value={desdeActual}
                max={hastaActual || undefined}
                disabled={loading}
                aria-label="Fecha desde"
                onChange={(e) => {
                  const val = e.target.value;
                  if (!val) return;
                  const nextHasta = hastaActual && val > hastaActual ? val : hastaActual;
                  updateParams({
                    periodo: 'rango',
                    desde: val,
                    hasta: nextHasta || val,
                  });
                }}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800 cursor-pointer"
              />
              <span className="text-xs font-semibold text-slate-500">al</span>
              <input
                type="date"
                value={hastaActual}
                min={desdeActual || undefined}
                disabled={loading}
                aria-label="Fecha hasta"
                onChange={(e) => {
                  const val = e.target.value;
                  if (!val) return;
                  const nextDesde = desdeActual && val < desdeActual ? val : desdeActual;
                  updateParams({
                    periodo: 'rango',
                    desde: nextDesde || val,
                    hasta: val,
                  });
                }}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800 cursor-pointer"
              />
            </div>
          )}

          <span className="hidden sm:inline-block h-5 w-px bg-slate-200 shrink-0" />

          {/* Selector de departamento */}
          <select
            value={deptoActivo}
            disabled={loading || !data}
            onChange={(e) => updateParams({ depto: e.target.value })}
            aria-label="Departamento"
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 cursor-pointer min-w-[200px]"
          >
            <option value="TODOS">GENERAL</option>
            {data?.fichas
              .filter((f) => !f.esAcabadoPorLinea)
              .map((f) => (
                <option
                  key={f.fichaId}
                  value={f.departamentoId !== null ? String(f.departamentoId) : f.fichaId}
                >
                  {f.nombre}
                </option>
              ))}
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon="dashboard"
            disabled={loading || !data}
            onClick={() => setModalJuntaOpen(true)}
            className="h-9 px-3.5 text-xs font-semibold border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Generar junta
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={loading || !data || hojasExportables.length === 0}
            onClick={abrirModalPdf}
            className="h-9 px-3.5 text-xs font-semibold border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Icon name="picture_as_pdf" size="16px" className="mr-1.5 text-rose-600" />
            Exportar PDF
          </Button>
        </div>
      </div>

      {/* Pestañas principales: Indicadores | Análisis Defectos × Modelos */}
      <div
        role="tablist"
        aria-label="Secciones de Indicadores de Calidad"
        className="flex items-center gap-1 border-b border-slate-200 print:hidden"
      >
        <button
          type="button"
          role="tab"
          aria-selected={vistaActiva === 'indicadores'}
          onClick={() => updateParams({ vista: 'indicadores' })}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold border-b-2 -mb-px transition-colors cursor-pointer ${
            vistaActiva === 'indicadores'
              ? 'border-marca-primario text-marca-primario'
              : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
          }`}
        >
          <Icon name="analytics" size="16px" />
          <span>Indicadores</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={vistaActiva === 'analisis'}
          onClick={() => updateParams({ vista: 'analisis' })}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold border-b-2 -mb-px transition-colors cursor-pointer ${
            vistaActiva === 'analisis'
              ? 'border-marca-primario text-marca-primario'
              : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
          }`}
        >
          <Icon name="hub" size="16px" />
          <span>Análisis Defectos × Modelos</span>
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {errorMsg}
        </div>
      )}

      {loading && !data ? (
        <div className="bg-white rounded-2xl border border-border p-12 text-center text-sm text-slate-500">
          Calculando indicadores y tendencias del periodo...
        </div>
      ) : data ? (
        modoImpresion ? (
          /* Vista de impresión con el mismo diseño definido en Junta */
          <div className="space-y-4 print:space-y-0">
            {hojasAImprimir.map((hoja, idx) => {
              const esUltima = idx === hojasAImprimir.length - 1;
              const wrapCls = esUltima ? '[&>article]:print:break-after-auto' : '';

              if (hoja.tipo === 'planta') {
                return (
                  <div key={hoja.id} className={wrapCls}>
                    <article
                      className={`bg-white rounded-2xl border border-slate-200 p-4 space-y-4 print:min-h-[188mm] print:flex print:flex-col print:justify-between print:shadow-none print:border-slate-300 print:break-inside-avoid ${
                        esUltima ? '' : 'print:break-after-page'
                      }`}
                    >
                      <div className="grid grid-cols-3 items-center gap-2 border-b border-slate-100 pb-2">
                        <h2 className="text-xl font-black uppercase tracking-tight text-slate-900 justify-self-start">
                          GRÁFICO DE CONTROL % SEMANAL
                        </h2>
                        <div className="flex justify-center">
                          <img
                            src="/img/01_Cuadra.png"
                            alt="Cuadra"
                            className="h-8 w-auto object-contain"
                          />
                        </div>
                        <span className="justify-self-end text-xl font-black tracking-tight text-slate-700 uppercase">
                          {periodoLabelCorto}
                        </span>
                      </div>
                      <GraficoControlBandas
                        titulo="Gráfico de Control % Semanal (Planta)"
                        datos={data.tendenciaGeneralPlanta}
                        chartKey="planta"
                        alturaClass="h-[146mm]"
                      />
                    </article>
                  </div>
                );
              }

              if (hoja.tipo === 'csc') {
                return (
                  <div key={hoja.id} className={wrapCls}>
                    <article
                      className={`bg-white rounded-2xl border border-slate-200 p-4 space-y-4 print:min-h-[188mm] print:flex print:flex-col print:justify-between print:shadow-none print:border-slate-300 print:break-inside-avoid ${
                        esUltima ? '' : 'print:break-after-page'
                      }`}
                    >
                      <div className="grid grid-cols-3 items-center gap-2 border-b border-slate-100 pb-2">
                        <h2 className="text-xl font-black uppercase tracking-tight text-slate-900 justify-self-start">
                          GRÁFICO DE CONTROL % DE CALIDAD CSC
                        </h2>
                        <div className="flex justify-center">
                          <img
                            src="/img/01_Cuadra.png"
                            alt="Cuadra"
                            className="h-8 w-auto object-contain"
                          />
                        </div>
                        <span className="justify-self-end text-xl font-black tracking-tight text-slate-700 uppercase">
                          {periodoLabelCorto}
                        </span>
                      </div>
                      <GraficoControlBandas
                        titulo="Gráfico de Control % de Calidad CSC"
                        datos={data.tendenciaCsc}
                        chartKey="csc"
                        alturaClass="h-[146mm]"
                      />
                    </article>
                  </div>
                );
              }

              if ((hoja.tipo === 'hoja1' || hoja.tipo === 'hoja2') && hoja.ficha) {
                return (
                  <div key={hoja.id} className={wrapCls}>
                    <KpiFichaDepartamentoCard
                      ficha={hoja.ficha}
                      vista={hoja.tipo}
                      modoImpresion={true}
                      periodoLabel={periodoLabelCorto}
                    />
                  </div>
                );
              }

              if (
                (hoja.tipo === 'analisis-deptos' ||
                  hoja.tipo === 'analisis-defectos' ||
                  hoja.tipo === 'analisis-modelos') &&
                analisisData
              ) {
                return (
                  <div key={hoja.id} className={wrapCls}>
                    <AnalisisHojaImpresion
                      tipo={hoja.tipo}
                      analisisData={analisisData}
                      fichas={data.fichas}
                      periodoLabel={periodoLabelCorto}
                      unidadMedida={unidadMedida}
                      esUltima={esUltima}
                    />
                  </div>
                );
              }

              return null;
            })}
          </div>
        ) : vistaActiva === 'analisis' ? (
          <KpiAnalisisCruzadoSection
            periodo={periodoParam}
            lineaId={lineaActivaId}
            unidadMedida={unidadMedida}
            anioIso={data.semana.anioIso}
            semanaIso={data.semana.semanaIso}
            anio={periodoParam === 'mes' ? anioMesActual : undefined}
            mes={periodoParam === 'mes' ? mesActual : undefined}
            fechaDesde={periodoParam === 'rango' ? desdeActual : undefined}
            fechaHasta={periodoParam === 'rango' ? hastaActual : undefined}
            periodoLabel={periodoLabelCorto}
            deptoActivo={deptoActivo}
            fichas={data.fichas}
            onSeleccionarDepto={(deptoId) => updateParams({ depto: deptoId })}
            onAnalisisCargado={setAnalisisData}
          />
        ) : (
          <>
            {/* Resumen ejecutivo y Gráficos de Control Planta/CSC (solo en GENERAL) */}
            {deptoActivo === 'TODOS' &&
              (() => {
                const metaGeneral = data.resumenPlanta.metaGeneralPct ?? 4;
                const superaMetaGeneral =
                  data.resumenPlanta.produccionTotal > 0 &&
                  data.resumenPlanta.indiceGeneralPct > metaGeneral;
                const cumpleMetaGeneral =
                  data.resumenPlanta.produccionTotal > 0 &&
                  data.resumenPlanta.indiceGeneralPct <= metaGeneral;

                return (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="bg-white rounded-xl border border-border p-4">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          Defectos Totales {esAccesorios ? 'Accesorios' : 'Planta'} ({etiquetasUnidad.corta})
                        </span>
                        <p className="text-2xl font-black font-codigo text-slate-900 mt-1">
                          {data.resumenPlanta.defectosTotales.toLocaleString('es-MX')}
                        </p>
                      </div>
                      <div className="bg-white rounded-xl border border-border p-4">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          Producción Total ({etiquetasUnidad.corta})
                        </span>
                        <p className="text-2xl font-black font-codigo text-slate-900 mt-1">
                          {data.resumenPlanta.produccionTotal.toLocaleString('es-MX')}
                        </p>
                      </div>
                      <div
                        className={`rounded-xl border p-4 ${
                          superaMetaGeneral
                            ? 'border-[#f3b8b8] bg-[#fdf0f0]'
                            : cumpleMetaGeneral
                              ? 'border-[#a9dcb9] bg-[#effaf2]'
                              : 'border-border bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-[11px] font-semibold uppercase tracking-wider ${
                              superaMetaGeneral
                                ? 'text-[#c62828]'
                                : cumpleMetaGeneral
                                  ? 'text-[#16803c]'
                                  : 'text-slate-500'
                            }`}
                          >
                            Índice General de Defectos
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500">
                            Meta: {metaGeneral.toFixed(2)}%
                          </span>
                        </div>
                        <p
                          className={`text-2xl font-black font-codigo mt-1 ${
                            superaMetaGeneral
                              ? 'text-[#c62828]'
                              : cumpleMetaGeneral
                                ? 'text-[#16803c]'
                                : 'text-slate-900'
                          }`}
                        >
                          {data.resumenPlanta.indiceGeneralPct.toFixed(2)} %
                        </p>
                      </div>
                    </div>

                    <KpiTopCorteAdornoCard
                      datos={data.top10CorteAdorno ?? []}
                      semanaIso={data.semana.semanaIso}
                      anioIso={data.semana.anioIso}
                    />

                    <KpiGraficosControl
                      tendenciaGeneralPlanta={data.tendenciaGeneralPlanta}
                      tendenciaCsc={data.tendenciaCsc}
                      semanaIso={data.semana.semanaIso}
                      anioIso={data.semana.anioIso}
                    />

                    {!esAccesorios && (
                      <KpiCalidadTotalPlantaCard
                        tendenciaGeneralPlanta={data.tendenciaGeneralPlanta}
                        tendenciaCsc={data.tendenciaCsc}
                        metaGeneralPct={data.resumenPlanta.metaGeneralPct}
                        semanaIso={data.semana.semanaIso}
                        anioIso={data.semana.anioIso}
                      />
                    )}
                  </div>
                );
              })()}

            {/* Fichas por Departamento */}
            {fichasVisibles.length > 0 && (
              <div className="space-y-6">
                {fichasVisibles.map((ficha) => (
                  <KpiFichaDepartamentoCard
                    key={ficha.fichaId}
                    ficha={ficha}
                    modoImpresion={false}
                    periodoLabel={periodoLabelCorto}
                  />
                ))}
              </div>
            )}
          </>
        )
      ) : null}

      {/* Modal: Selección visual de hojas para Exportar PDF */}
      <Modal isOpen={modalPdfOpen} onClose={() => setModalPdfOpen(false)} size="5xl">
        <ModalHeader
          title={`Exportar PDF · ${
            deptoActivo === 'TODOS'
              ? 'GENERAL'
              : vistaActiva === 'analisis' && analisisData
                ? analisisData.ambito.nombre
                : (fichasVisibles[0]?.nombre.split('—')[0]?.trim() ?? 'DEPARTAMENTO')
          }`}
          onClose={() => setModalPdfOpen(false)}
        />
        <ModalBody className="space-y-3 text-xs text-slate-700">
          <div className="flex items-center justify-between gap-2">
            <p className="text-slate-600">
              Selecciona las pantallas que deseas exportar en el PDF:
            </p>
            {hojasExportables.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setHojasSeleccionadas(
                    hojasSeleccionadas.length === hojasExportables.length
                      ? []
                      : hojasExportables.map((h) => h.id),
                  )
                }
                className="text-xs font-semibold text-marca-primario hover:underline cursor-pointer shrink-0"
              >
                {hojasSeleccionadas.length === hojasExportables.length
                  ? 'Desmarcar todas'
                  : 'Seleccionar todas'}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[65vh] overflow-y-auto pr-1">
            {data &&
              hojasExportables.map((hoja, idx) => {
                const checked = hojasSeleccionadas.includes(hoja.id);
                const toggleHoja = () =>
                  setHojasSeleccionadas((prev) =>
                    prev.includes(hoja.id)
                      ? prev.filter((id) => id !== hoja.id)
                      : [...prev, hoja.id],
                  );

                return (
                  <div
                    key={hoja.id}
                    onClick={toggleHoja}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        toggleHoja();
                      }
                    }}
                    className={`rounded-xl border-2 p-2.5 cursor-pointer transition-all ${
                      checked
                        ? 'border-marca-primario bg-marca-primario/5 shadow-xs'
                        : 'border-slate-200 bg-slate-50/70 opacity-65 hover:opacity-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2 px-1">
                      <label
                        className="inline-flex items-center gap-2 cursor-pointer"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={toggleHoja}
                          className="h-4 w-4 rounded border-slate-300 text-marca-primario focus:ring-marca-primario cursor-pointer"
                        />
                        <span className="text-xs font-black uppercase tracking-wide text-slate-900">
                          {idx + 1}. {hoja.titulo}
                        </span>
                      </label>
                    </div>

                    <MiniPreviewHoja>
                      {hoja.tipo === 'planta' && (
                        <div className="bg-white p-5 space-y-3">
                          <div className="grid grid-cols-3 items-center border-b border-slate-100 pb-2">
                            <span className="text-lg font-black uppercase text-slate-900">
                              GRÁFICO DE CONTROL % SEMANAL
                            </span>
                            <div className="flex justify-center">
                              <img src="/img/01_Cuadra.png" alt="Cuadra" className="h-7 w-auto" />
                            </div>
                            <span className="text-right text-lg font-black uppercase text-slate-700">
                              {periodoLabelCorto}
                            </span>
                          </div>
                          <GraficoControlBandas
                            titulo="Gráfico de Control % Semanal (Planta)"
                            datos={data.tendenciaGeneralPlanta}
                            chartKey="planta"
                            alturaClass="h-[460px]"
                          />
                        </div>
                      )}
                      {hoja.tipo === 'csc' && (
                        <div className="bg-white p-5 space-y-3">
                          <div className="grid grid-cols-3 items-center border-b border-slate-100 pb-2">
                            <span className="text-lg font-black uppercase text-slate-900">
                              GRÁFICO DE CONTROL % DE CALIDAD CSC
                            </span>
                            <div className="flex justify-center">
                              <img src="/img/01_Cuadra.png" alt="Cuadra" className="h-7 w-auto" />
                            </div>
                            <span className="text-right text-lg font-black uppercase text-slate-700">
                              {periodoLabelCorto}
                            </span>
                          </div>
                          <GraficoControlBandas
                            titulo="Gráfico de Control % de Calidad CSC"
                            datos={data.tendenciaCsc}
                            chartKey="csc"
                            alturaClass="h-[460px]"
                          />
                        </div>
                      )}
                      {(hoja.tipo === 'hoja1' || hoja.tipo === 'hoja2') && hoja.ficha && (
                        <KpiFichaDepartamentoCard
                          ficha={hoja.ficha}
                          vista={hoja.tipo}
                          modoImpresion={true}
                          periodoLabel={periodoLabelCorto}
                        />
                      )}
                      {(hoja.tipo === 'analisis-deptos' ||
                        hoja.tipo === 'analisis-defectos' ||
                        hoja.tipo === 'analisis-modelos') &&
                        analisisData && (
                          <AnalisisHojaImpresion
                            tipo={hoja.tipo}
                            analisisData={analisisData}
                            fichas={data.fichas}
                            periodoLabel={periodoLabelCorto}
                            unidadMedida={unidadMedida}
                            esUltima={true}
                          />
                        )}
                    </MiniPreviewHoja>
                  </div>
                );
              })}
          </div>
        </ModalBody>
        <ModalFooter>
          <Button variant="cancelar" onClick={() => setModalPdfOpen(false)}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            disabled={hojasSeleccionadas.length === 0}
            onClick={() => {
              setModalPdfOpen(false);
              ejecutarImpresion();
            }}
          >
            <Icon name="picture_as_pdf" size="15px" className="mr-1.5" />
            Exportar PDF ({hojasSeleccionadas.length})
          </Button>
        </ModalFooter>
      </Modal>

      <GenerarJuntaModal
        isOpen={modalJuntaOpen}
        onClose={() => setModalJuntaOpen(false)}
        anioIso={anioActual}
        semanaIso={semanaActual}
        lineaId={lineaActivaId}
      />
    </section>
  );
}
