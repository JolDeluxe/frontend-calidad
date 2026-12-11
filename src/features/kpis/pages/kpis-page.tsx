import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { kpisApi } from '../api/kpis-api';
import { KpiFichaDepartamentoCard } from '../components/kpi-ficha-departamento';
import { KpiGraficosControl } from '../components/kpi-graficos-control';
import { JuntaPresentacionPage } from './junta-presentacion-page';
import type { KpisReporteResponse } from '../types/kpis.types';

export function KpisPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const autoPrintDoneRef = useRef(false);

  const anioParam = Number(searchParams.get('anio')) || undefined;
  const semanaParam = Number(searchParams.get('semana')) || undefined;
  const deptoParam = searchParams.get('depto') || '';
  const printParam = searchParams.get('print') === '1';
  const juntaParam = searchParams.get('junta') === '1';

  const [data, setData] = useState<KpisReporteResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [modoImpresion, setModoImpresion] = useState(printParam);

  const cargar = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const res = await kpisApi.getSemana({
        anioIso: anioParam,
        semanaIso: semanaParam,
      });
      setData(res);
    } catch (err) {
      console.error('Error al cargar KPIs:', err);
      setErrorMsg('No se pudo cargar la información de KPIs para la semana seleccionada.');
    } finally {
      setLoading(false);
    }
  }, [anioParam, semanaParam]);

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

  const handleExportarPdf = () => {
    setModoImpresion(true);
    setTimeout(() => {
      window.dispatchEvent(new Event('resize'));
      setTimeout(() => {
        window.print();
        setModoImpresion(false);
      }, 200);
    }, 300);
  };

  const updateParams = (updates: { anio?: number; semana?: number; depto?: string }) => {
    const next = new URLSearchParams(searchParams);
    next.delete('print');
    next.delete('ficha');
    if (updates.anio !== undefined) next.set('anio', String(updates.anio));
    if (updates.semana !== undefined) next.set('semana', String(updates.semana));
    if (updates.depto !== undefined) {
      next.set('depto', updates.depto);
    }
    setSearchParams(next, { replace: true });
  };

  const anioActual = data?.semana.anioIso ?? anioParam ?? new Date().getFullYear();
  const semanaActual = data?.semana.semanaIso ?? semanaParam ?? 1;
  const ultima = data?.ultimaConcluida;
  const maxSemanaAnio =
    ultima && anioActual === ultima.anioIso ? ultima.semanaIso : 52;
  const puedeAvanzar =
    !ultima || anioActual * 100 + semanaActual < ultima.yearWeek;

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

  const fichasVisibles = useMemo(() => {
    if (!data) return [];
    if (deptoActivo === 'TODOS') return modoImpresion ? data.fichas : [];
    const deptoId = Number(deptoActivo);
    return data.fichas.filter((f) => f.departamentoId === deptoId);
  }, [data, deptoActivo, modoImpresion]);

  if (juntaParam) {
    return (
      <div className="fixed inset-0 z-[90] overflow-y-auto bg-slate-900 print:static print:inset-auto print:overflow-visible print:bg-white">
        <JuntaPresentacionPage />
      </div>
    );
  }

  return (
    <section className={modoImpresion ? 'w-[960px] mx-auto space-y-4' : 'space-y-4'}>
      {/* Encabezado Principal (estilo Registro) */}
      <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-border/80 print:hidden">
        <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 uppercase">
          KPIS DE CALIDAD
        </h1>

        {data && (
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <Icon name="calendar_today" size="14px" className="text-marca-primario shrink-0" />
            <span className="font-semibold text-slate-700 truncate max-w-xs sm:max-w-md">
              {data.semana.label}
            </span>
          </div>
        )}
      </div>

      {/* Barra de filtros en una sola línea debajo del encabezado */}
      <div className="bg-white rounded-xl border border-border p-3 shadow-xs flex items-center justify-between gap-3 flex-wrap sm:flex-nowrap print:hidden">
        <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap min-w-0">
          {/* Selector de semana miércoles a martes */}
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

          <span className="hidden sm:inline-block h-5 w-px bg-slate-200 shrink-0" />

          {/* Selector de departamento (si es Acabado muestra General + sus líneas L1, L2, etc.) */}
          <select
            value={deptoActivo}
            disabled={loading || !data}
            onChange={(e) => updateParams({ depto: e.target.value })}
            aria-label="Departamento"
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 cursor-pointer min-w-[200px]"
          >
            <option value="TODOS">GENERAL</option>
            {data?.departamentosCatalogo.map((d) => (
              <option key={d.id} value={String(d.id)}>
                {d.nombre}
              </option>
            ))}
          </select>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={loading || !data}
          onClick={handleExportarPdf}
          className="h-9 px-3.5 text-xs font-semibold border-slate-300 bg-white text-slate-700 hover:bg-slate-50 shrink-0 cursor-pointer"
        >
          <Icon name="picture_as_pdf" size="16px" className="mr-1.5 text-rose-600" />
          Exportar PDF
        </Button>
      </div>

      {/* Encabezado exclusivo de impresión (solo cuando se imprime GENERAL) */}
      {data && deptoActivo === 'TODOS' && (
        <div className="hidden print:flex items-center justify-between border-b-2 border-slate-800 pb-1.5 mb-2">
          <div>
            <h1 className="text-lg font-black uppercase text-slate-900">
              ANÁLISIS DEFECTOS DE CALIDAD — CUADRA
            </h1>
            <p className="text-[11px] text-slate-600">{data.semana.label}</p>
          </div>
          <span className="text-xs font-bold text-slate-800">
            Semana {data.semana.semanaIso} · {data.semana.anioIso}
          </span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {errorMsg}
        </div>
      )}

      {loading && !data ? (
        <div className="bg-white rounded-2xl border border-border p-12 text-center text-sm text-slate-500">
          Calculando KPIs y tendencias de la semana...
        </div>
      ) : data ? (
        <>
          {/* Resumen ejecutivo y Gráficos de Control Planta/CSC (solo en GENERAL) */}
          {deptoActivo === 'TODOS' && (
            <div className={modoImpresion ? 'space-y-4 break-after-page' : 'space-y-4'}>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 print:grid-cols-3">
                <div className="bg-white rounded-xl border border-border p-4">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Defectos Totales Planta
                  </span>
                  <p className="text-2xl font-black font-codigo text-slate-900 mt-1">
                    {data.resumenPlanta.defectosTotales.toLocaleString('es-MX')}
                  </p>
                </div>
                <div className="bg-white rounded-xl border border-border p-4">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Producción Total Planta
                  </span>
                  <p className="text-2xl font-black font-codigo text-slate-900 mt-1">
                    {data.resumenPlanta.produccionTotal.toLocaleString('es-MX')}
                  </p>
                </div>
                <div className="bg-white rounded-xl border border-border p-4">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Índice General de Defectos
                  </span>
                  <p className="text-2xl font-black font-codigo text-sky-700 mt-1">
                    {data.resumenPlanta.indiceGeneralPct.toFixed(2)} %
                  </p>
                </div>
              </div>

              <KpiGraficosControl
                tendenciaGeneralPlanta={data.tendenciaGeneralPlanta}
                tendenciaCsc={data.tendenciaCsc}
              />
            </div>
          )}

          {/* Fichas por Departamento */}
          {fichasVisibles.length > 0 && (
            <div className="space-y-6">
              {fichasVisibles.map((ficha) => (
                <KpiFichaDepartamentoCard
                  key={ficha.fichaId}
                  ficha={ficha}
                  modoImpresion={modoImpresion}
                />
              ))}
            </div>
          )}
        </>
      ) : null}
    </section>
  );
}
