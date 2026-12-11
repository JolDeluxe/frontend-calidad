import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { toast } from '@/components/ui/toast';
import { kpisApi } from '../api/kpis-api';
import { KpiFichaDepartamentoCard } from '../components/kpi-ficha-departamento';
import { KpiGraficosControl } from '../components/kpi-graficos-control';
import { exportarJuntaAPowerPoint } from '../utils/exportar-junta-pptx';
import type { KpiFichaDepartamento, KpisReporteResponse } from '../types/kpis.types';

type Diapositiva =
  | { id: string; titulo: string; tipo: 'general' }
  | { id: string; titulo: string; tipo: 'hoja1' | 'hoja2'; ficha: KpiFichaDepartamento };

export function JuntaPresentacionPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const anioParam = Number(searchParams.get('anio')) || undefined;
  const semanaParam = Number(searchParams.get('semana')) || undefined;

  const [data, setData] = useState<KpisReporteResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [indice, setIndice] = useState(0);
  const [modoImpresion, setModoImpresion] = useState(false);
  const [modoPptx, setModoPptx] = useState(false);
  const [exportandoPptx, setExportandoPptx] = useState(false);
  const [enPantallaCompleta, setEnPantallaCompleta] = useState(false);
  const pptxStageRef = useRef<HTMLDivElement>(null);

  const cargar = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const res = await kpisApi.getSemana({
        anioIso: anioParam,
        semanaIso: semanaParam,
      });
      setData(res);
      setIndice(0);
    } catch (err) {
      console.error('Error al cargar presentación de junta:', err);
      setErrorMsg('No se pudo cargar la información de la junta semanal.');
    } finally {
      setLoading(false);
    }
  }, [anioParam, semanaParam]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const diapositivas = useMemo<Diapositiva[]>(() => {
    if (!data) return [];
    const lista: Diapositiva[] = [
      {
        id: 'GENERAL',
        titulo: 'GENERAL · Resumen de Planta y CSC',
        tipo: 'general',
      },
    ];
    for (const ficha of data.fichas) {
      lista.push({
        id: `${ficha.fichaId}:1`,
        titulo: `${ficha.nombre} · Resumen y Defectos`,
        tipo: 'hoja1',
        ficha,
      });
      lista.push({
        id: `${ficha.fichaId}:2`,
        titulo: `${ficha.nombre} · Tendencia y Top 10`,
        tipo: 'hoja2',
        ficha,
      });
    }
    return lista;
  }, [data]);

  const totalSlides = diapositivas.length;
  const slideActual = diapositivas[indice] ?? null;

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        setIndice((prev) => Math.min(totalSlides - 1, prev + 1));
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        setIndice((prev) => Math.max(0, prev - 1));
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [totalSlides]);

  useEffect(() => {
    const onFsChange = () => setEnPantallaCompleta(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignorar si el navegador bloquea fullscreen
    }
  };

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

  const handleExportarPptx = async () => {
    if (!data || exportandoPptx) return;
    setExportandoPptx(true);
    setModoPptx(true);
    try {
      await new Promise((r) => setTimeout(r, 380));
      if (!pptxStageRef.current) return;
      await exportarJuntaAPowerPoint(data, pptxStageRef.current);
      toast.success('Presentación PowerPoint (.pptx) generada.');
    } catch (err) {
      console.error('Error al exportar PPTX:', err);
      toast.error('No se pudo generar el archivo PowerPoint.');
    } finally {
      setModoPptx(false);
      setExportandoPptx(false);
    }
  };

  const renderSlide = (slide: Diapositiva) => {
    if (!data) return null;
    if (slide.tipo === 'general') {
      return (
        <article className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5 shadow-xl print:shadow-none print:border-slate-300 print:break-after-page">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-slate-900">
                JUNTA SEMANAL DE CALIDAD · GENERAL
              </h2>
              <p className="text-xs font-medium text-slate-500">{data.semana.label}</p>
            </div>
            <span className="text-xl sm:text-2xl font-black tracking-tight text-slate-700 uppercase">
              Semana {data.semana.semanaIso} · {data.semana.anioIso}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Defectos Totales Planta
              </span>
              <p className="text-3xl font-black font-codigo text-slate-900 mt-1 tabular-nums">
                {data.resumenPlanta.defectosTotales.toLocaleString('es-MX')}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Producción Total Planta
              </span>
              <p className="text-3xl font-black font-codigo text-slate-900 mt-1 tabular-nums">
                {data.resumenPlanta.produccionTotal.toLocaleString('es-MX')}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Índice General de Defectos
              </span>
              <p className="text-3xl font-black font-codigo text-[#1e4f9c] mt-1 tabular-nums">
                {data.resumenPlanta.indiceGeneralPct.toFixed(2)} %
              </p>
            </div>
          </div>

          <KpiGraficosControl
            tendenciaGeneralPlanta={data.tendenciaGeneralPlanta}
            tendenciaCsc={data.tendenciaCsc}
          />
        </article>
      );
    }

    return (
      <KpiFichaDepartamentoCard
        ficha={slide.ficha}
        vista={slide.tipo}
        modoImpresion={modoImpresion || modoPptx}
      />
    );
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-900 flex flex-col print:bg-white print:min-h-0">
      {/* Barra superior estilo PowerPoint (oculta al imprimir) */}
      <header className="print:hidden sticky top-0 z-30 border-b border-slate-800 bg-slate-950/95 backdrop-blur-sm px-4 py-2.5 text-white">
        <div className="max-w-[1360px] mx-auto flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() =>
                navigate(
                  data
                    ? `/datos-g?anio=${data.semana.anioIso}&semana=${data.semana.semanaIso}`
                    : '/datos-g',
                )
              }
              className="text-slate-200 hover:bg-slate-800 hover:text-white cursor-pointer"
            >
              <Icon name="arrow_back" size="16px" className="mr-1" />
              Datos G
            </Button>
            <span className="h-5 w-px bg-slate-800" />
            <div className="text-xs sm:text-sm font-bold tracking-wide uppercase text-slate-100">
              Presentación Junta de Calidad
              {data && (
                <span className="ml-2 font-normal text-slate-400">
                  · Semana {data.semana.semanaIso} ({data.semana.anioIso})
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {totalSlides > 0 && (
              <>
                <select
                  value={indice}
                  onChange={(e) => setIndice(Number(e.target.value))}
                  aria-label="Seleccionar diapositiva"
                  className="h-8 w-auto max-w-64 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-100 cursor-pointer"
                >
                  {diapositivas.map((d, i) => (
                    <option key={d.id} value={i}>
                      {i + 1}. {d.titulo}
                    </option>
                  ))}
                </select>

                <div className="inline-flex items-center rounded-lg border border-slate-700 bg-slate-800/80">
                  <button
                    type="button"
                    disabled={indice === 0}
                    onClick={() => setIndice((i) => Math.max(0, i - 1))}
                    title="Diapositiva anterior (←)"
                    className="h-8 w-8 inline-flex items-center justify-center text-slate-200 hover:bg-slate-700 rounded-l-lg disabled:opacity-35 cursor-pointer"
                  >
                    <Icon name="chevron_left" size="18px" />
                  </button>
                  <span className="px-2.5 text-xs font-codigo font-bold text-slate-200 tabular-nums">
                    {indice + 1} / {totalSlides}
                  </span>
                  <button
                    type="button"
                    disabled={indice >= totalSlides - 1}
                    onClick={() => setIndice((i) => Math.min(totalSlides - 1, i + 1))}
                    title="Siguiente diapositiva (→)"
                    className="h-8 w-8 inline-flex items-center justify-center text-slate-200 hover:bg-slate-700 rounded-r-lg disabled:opacity-35 cursor-pointer"
                  >
                    <Icon name="chevron_right" size="18px" />
                  </button>
                </div>
              </>
            )}

            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              title={enPantallaCompleta ? 'Salir de pantalla completa' : 'Pantalla completa'}
              className="h-8 px-2.5 inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 text-xs font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
            >
              <Icon name={enPantallaCompleta ? 'fullscreen_exit' : 'fullscreen'} size="16px" />
            </button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading || !data || exportandoPptx}
              onClick={() => void handleExportarPptx()}
              className="h-8 px-3 text-xs font-semibold border-slate-700 bg-white text-slate-800 hover:bg-slate-100 cursor-pointer"
            >
              <Icon name="slideshow" size="15px" className="mr-1.5 text-amber-600" />
              {exportandoPptx ? 'Generando...' : 'Exportar PPTX'}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading || !data}
              onClick={handleExportarPdf}
              className="h-8 px-3 text-xs font-semibold border-slate-700 bg-white text-slate-800 hover:bg-slate-100 cursor-pointer"
            >
              <Icon name="picture_as_pdf" size="15px" className="mr-1.5 text-rose-600" />
              Exportar PDF
            </Button>
          </div>
        </div>
      </header>

      {/* Escenario de diapositivas */}
      <main className="flex-1 flex items-start justify-center p-4 sm:p-6 print:p-0 print:block">
        <div className={modoImpresion ? 'w-[960px] mx-auto' : 'w-full max-w-[1320px]'}>
          {errorMsg && (
            <div className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-800">
              {errorMsg}
            </div>
          )}

          {loading && !data ? (
            <div className="rounded-2xl bg-white p-14 text-center text-sm text-slate-500">
              Preparando diapositivas de la junta semanal...
            </div>
          ) : modoImpresion ? (
            <div className="space-y-4 print:space-y-0">
              {diapositivas.map((slide) => (
                <div key={slide.id}>{renderSlide(slide)}</div>
              ))}
            </div>
          ) : slideActual ? (
            renderSlide(slideActual)
          ) : null}
        </div>
      </main>

      {/* Escenario oculto para capturar las gráficas Recharts a 960px exactos para PowerPoint */}
      {modoPptx && (
        <div
          ref={pptxStageRef}
          aria-hidden="true"
          className="fixed -left-[9999px] top-0 w-[960px] opacity-0 pointer-events-none space-y-4"
        >
          {diapositivas.map((slide) => (
            <div key={`pptx-${slide.id}`} data-pptx-slide={slide.id}>
              {renderSlide(slide)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
