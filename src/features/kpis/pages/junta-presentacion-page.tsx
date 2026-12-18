import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { toast } from '@/components/ui/toast';
import { datosGApi } from '@/features/datos-g/api/datos-g-api';
import type { AcumuladoSemanalResponse } from '@/features/datos-g/types/datos-g.types';
import { kpisApi } from '../api/kpis-api';
import {
  construirDiapositivasJunta,
  JuntaSlideItem,
  obtenerPortadaSemana,
  type DiapositivaJunta,
} from '../components/junta-slide-renderer';
import { exportarJuntaAPowerPoint } from '../utils/exportar-junta-pptx';
import type { KpisReporteResponse } from '../types/kpis.types';

interface JuntaLocationState {
  preloadedKpiData?: KpisReporteResponse;
  preloadedAcumuladoData?: AcumuladoSemanalResponse | null;
}

export function JuntaPresentacionPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const locationState = (location.state as JuntaLocationState | null) ?? null;

  const anioParam = Number(searchParams.get('anio')) || undefined;
  const semanaParam = Number(searchParams.get('semana')) || undefined;
  const lineaIdParam = Number(searchParams.get('lineaId')) || undefined;
  const acumSemanasParam = searchParams.get('acumSemanas') || '';
  const autoExportParam = searchParams.get('autoExport') || '';
  const autoExportExecutedRef = useRef(false);

  const acumSemanas = useMemo(() => {
    if (!acumSemanasParam) return undefined;
    const nums = acumSemanasParam
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n > 0);
    return nums.length > 0 ? nums : undefined;
  }, [acumSemanasParam]);

  const tienePrecarga =
    Boolean(locationState?.preloadedKpiData) &&
    (!anioParam || locationState?.preloadedKpiData?.semana.anioIso === anioParam) &&
    (!semanaParam || locationState?.preloadedKpiData?.semana.semanaIso === semanaParam);

  const [data, setData] = useState<KpisReporteResponse | null>(
    tienePrecarga ? locationState!.preloadedKpiData! : null,
  );
  const [acumuladoData, setAcumuladoData] = useState<AcumuladoSemanalResponse | null>(
    tienePrecarga ? (locationState?.preloadedAcumuladoData ?? null) : null,
  );
  const [loading, setLoading] = useState(!tienePrecarga);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [indice, setIndice] = useState(0);
  const [modoImpresion, setModoImpresion] = useState(false);
  const [modoPptx, setModoPptx] = useState(false);
  const [exportandoPptx, setExportandoPptx] = useState(false);
  const [enPantallaCompleta, setEnPantallaCompleta] = useState(false);
  const pptxStageRef = useRef<HTMLDivElement>(null);

  const cargar = useCallback(async () => {
    if (tienePrecarga) return;
    try {
      setLoading(true);
      setErrorMsg(null);
      const [kpiRes, acumRes] = await Promise.all([
        kpisApi.getSemana({
          anioIso: anioParam,
          semanaIso: semanaParam,
          lineaId: lineaIdParam,
        }),
        datosGApi.getAcumuladoSemanal(anioParam, semanaParam, lineaIdParam, acumSemanas),
      ]);
      setData(kpiRes);
      setAcumuladoData(acumRes);
      setIndice(0);
    } catch (err) {
      console.error('Error al cargar presentación de junta:', err);
      setErrorMsg('No se pudo cargar la información de la junta semanal.');
    } finally {
      setLoading(false);
    }
  }, [anioParam, semanaParam, lineaIdParam, acumSemanas, tienePrecarga]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  useEffect(() => {
    if (
      (autoExportParam === 'pptx' || autoExportParam === 'pdf') &&
      !loading &&
      data &&
      !autoExportExecutedRef.current
    ) {
      autoExportExecutedRef.current = true;
      if (autoExportParam === 'pptx') {
        void handleExportarPptx();
      } else {
        handleExportarPdf();
      }
    }
  });

  const portadaImg = useMemo(() => {
    const anio = data?.semana.anioIso ?? anioParam ?? new Date().getFullYear();
    const sem = data?.semana.semanaIso ?? semanaParam ?? 1;
    return obtenerPortadaSemana(anio, sem);
  }, [data?.semana.anioIso, data?.semana.semanaIso, anioParam, semanaParam]);

  const diapositivas = useMemo<DiapositivaJunta[]>(
    () => construirDiapositivasJunta(data, acumuladoData),
    [data, acumuladoData],
  );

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
      }, 250);
    }, 320);
  };

  const handleExportarPptx = async () => {
    if (!data || exportandoPptx) return;
    setExportandoPptx(true);
    setModoPptx(true);
    try {
      await new Promise((r) => setTimeout(r, 420));
      if (!pptxStageRef.current) return;
      await exportarJuntaAPowerPoint({
        data,
        acumuladoData,
        semanasAcumulado:
          acumSemanas ?? acumuladoData?.ventanaCuatroSemanas.map((s) => s.semanaIso) ?? [],
        portadaUrl: portadaImg,
        raizDom: pptxStageRef.current,
      });
      toast.success('Presentación PowerPoint (.pptx) generada.');
    } catch (err) {
      console.error('Error al exportar PPTX:', err);
      toast.error('No se pudo generar el archivo PowerPoint.');
    } finally {
      setModoPptx(false);
      setExportandoPptx(false);
    }
  };

  const cerrarJunta = () => {
    navigate(
      data
        ? `/datos-g?anio=${data.semana.anioIso}&semana=${data.semana.semanaIso}`
        : '/datos-g',
    );
  };

  const semanasTabla =
    acumSemanas ?? acumuladoData?.ventanaCuatroSemanas.map((s) => s.semanaIso) ?? [];

  const renderSlide = (slide: DiapositivaJunta, paraPptx = false) => {
    if (!data) return null;
    return (
      <JuntaSlideItem
        slide={slide}
        data={data}
        acumuladoData={acumuladoData}
        semanasTabla={semanasTabla}
        portadaImg={portadaImg}
        modoImpresion={modoImpresion}
        paraPptx={paraPptx}
      />
    );
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900 text-slate-900 flex flex-col print:static print:inset-auto print:overflow-visible print:bg-white print:min-h-0">
      {/* Barra superior estilo PowerPoint (oculta al imprimir) */}
      <header className="print:hidden sticky top-0 z-30 border-b border-slate-800 bg-slate-950/95 backdrop-blur-sm px-4 py-2 text-white">
        <div className="w-full flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <span className="text-xs sm:text-sm font-black tracking-wider uppercase text-white">
              JUNTA CALIDAD
            </span>
            {data && (
              <span className="text-xs font-medium text-slate-400">
                · Semana {data.semana.semanaIso} ({data.semana.anioIso})
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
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

            <button
              type="button"
              onClick={cerrarJunta}
              title="Cerrar junta"
              aria-label="Cerrar junta"
              className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:bg-rose-600 hover:border-rose-500 hover:text-white transition-colors cursor-pointer"
            >
              <Icon name="close" size="18px" />
            </button>
          </div>
        </div>
      </header>

      {/* Escenario de diapositivas a tamaño completo */}
      <main className="flex-1 w-full flex items-stretch justify-center p-3 sm:p-5 print:p-0 print:block">
        <div className={modoImpresion ? 'w-[264mm] print:w-[264mm] mx-auto' : 'w-full'}>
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
              {renderSlide(slide, true)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
