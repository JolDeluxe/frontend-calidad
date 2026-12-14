import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { toast } from '@/components/ui/toast';
import { datosGApi } from '@/features/datos-g/api/datos-g-api';
import type { AcumuladoSemanalResponse } from '@/features/datos-g/types/datos-g.types';
import { kpisApi } from '../api/kpis-api';
import { JuntaResumenPlantaSlide } from '../components/junta-resumen-planta-slide';
import { KpiFichaDepartamentoCard } from '../components/kpi-ficha-departamento';
import { GraficoControlBandas } from '../components/kpi-graficos-control';
import { exportarJuntaAPowerPoint } from '../utils/exportar-junta-pptx';
import type { KpiFichaDepartamento, KpisReporteResponse } from '../types/kpis.types';

const IMAGENES_PORTADA = [
  '/img/JUNTA/junta1.jpg',
  '/img/JUNTA/junta2.jpg',
  '/img/JUNTA/junta3.jpg',
  '/img/JUNTA/junta4.jpg',
];

function obtenerPortadaSemana(anio: number, semana: number): string {
  const key = `junta_portada_${anio}_${semana}`;
  try {
    const guardada = localStorage.getItem(key);
    if (guardada && IMAGENES_PORTADA.includes(guardada)) {
      return guardada;
    }
    const elegida =
      IMAGENES_PORTADA[Math.floor(Math.random() * IMAGENES_PORTADA.length)] ?? IMAGENES_PORTADA[0]!;
    localStorage.setItem(key, elegida);
    return elegida;
  } catch {
    return IMAGENES_PORTADA[0]!;
  }
}

type Diapositiva =
  | { id: string; titulo: string; tipo: 'portada' }
  | { id: string; titulo: string; tipo: 'hoja1' | 'hoja2'; ficha: KpiFichaDepartamento }
  | { id: string; titulo: string; tipo: 'csc' }
  | { id: string; titulo: string; tipo: 'resumenPlanta' }
  | { id: string; titulo: string; tipo: 'semanalPlanta' };

export function JuntaPresentacionPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const anioParam = Number(searchParams.get('anio')) || undefined;
  const semanaParam = Number(searchParams.get('semana')) || undefined;
  const acumSemanasParam = searchParams.get('acumSemanas') || '';

  const acumSemanas = useMemo(() => {
    if (!acumSemanasParam) return undefined;
    const nums = acumSemanasParam
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n > 0);
    return nums.length > 0 ? nums : undefined;
  }, [acumSemanasParam]);

  const [data, setData] = useState<KpisReporteResponse | null>(null);
  const [acumuladoData, setAcumuladoData] = useState<AcumuladoSemanalResponse | null>(null);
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
      const [kpiRes, acumRes] = await Promise.all([
        kpisApi.getSemana({
          anioIso: anioParam,
          semanaIso: semanaParam,
        }),
        datosGApi.getAcumuladoSemanal(anioParam, semanaParam, undefined, acumSemanas),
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
  }, [anioParam, semanaParam, acumSemanas]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const portadaImg = useMemo(() => {
    const anio = data?.semana.anioIso ?? anioParam ?? new Date().getFullYear();
    const sem = data?.semana.semanaIso ?? semanaParam ?? 1;
    return obtenerPortadaSemana(anio, sem);
  }, [data?.semana.anioIso, data?.semana.semanaIso, anioParam, semanaParam]);

  const diapositivas = useMemo<Diapositiva[]>(() => {
    if (!data) return [];
    const lista: Diapositiva[] = [
      {
        id: 'PORTADA',
        titulo: 'PORTADA',
        tipo: 'portada',
      },
    ];
    for (const ficha of data.fichas) {
      lista.push({
        id: `${ficha.fichaId}:1`,
        titulo: `${ficha.nombre} · 1`,
        tipo: 'hoja1',
        ficha,
      });
      lista.push({
        id: `${ficha.fichaId}:2`,
        titulo: `${ficha.nombre} · 2`,
        tipo: 'hoja2',
        ficha,
      });
    }
    lista.push({
      id: 'CSC',
      titulo: 'CONTROL % CALIDAD CSC',
      tipo: 'csc',
    });
    if (acumuladoData) {
      lista.push({
        id: 'RESUMEN_PLANTA',
        titulo: 'RESUMEN DE DEFECTOS EN PLANTA',
        tipo: 'resumenPlanta',
      });
    }
    lista.push({
      id: 'SEMANAL_PLANTA',
      titulo: 'CONTROL % SEMANAL',
      tipo: 'semanalPlanta',
    });
    return lista;
  }, [data, acumuladoData]);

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

  const renderSlide = (slide: Diapositiva, paraPptx = false) => {
    if (!data) return null;

    if (slide.tipo === 'portada') {
      return (
        <article className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white min-h-[76vh] print:min-h-[188mm] flex items-center justify-center shadow-xl print:shadow-none print:border-slate-300 print:break-inside-avoid print:break-after-page">
          <img
            src={portadaImg}
            alt="Portada Junta Calidad"
            className="absolute inset-0 h-full w-full object-cover opacity-35"
          />
          <div className="relative z-10 flex flex-col items-center text-center px-8 py-12 rounded-3xl bg-white/80 backdrop-blur-xs shadow-sm border border-white/80">
            <img
              src="/img/01_Cuadra.png"
              alt="Cuadra"
              className="h-20 sm:h-28 w-auto object-contain mb-4"
            />
            <h1 className="text-3xl sm:text-5xl font-black tracking-[0.22em] text-slate-900 uppercase">
              CALIDAD
            </h1>
            <p className="mt-3 text-base sm:text-xl font-bold uppercase tracking-wider text-slate-700">
              Semana {data.semana.semanaIso} · {data.semana.anioIso}
            </p>
            <p className="mt-1 text-xs sm:text-sm font-medium text-slate-500">
              {data.semana.label}
            </p>
          </div>
        </article>
      );
    }

    if (slide.tipo === 'csc') {
      return (
        <article className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4 shadow-xl print:min-h-[188mm] print:flex print:flex-col print:justify-between print:shadow-none print:border-slate-300 print:p-4 print:break-inside-avoid print:break-after-page">
          <div className="grid grid-cols-3 items-center gap-2 border-b border-slate-100 pb-3 print:pb-2">
            <h2 className="text-lg sm:text-2xl font-black uppercase tracking-tight text-slate-900 justify-self-start">
              GRÁFICO DE CONTROL % DE CALIDAD CSC
            </h2>
            <div className="flex justify-center">
              <img src="/img/01_Cuadra.png" alt="Cuadra" className="h-7 sm:h-8 w-auto object-contain" />
            </div>
            <span className="justify-self-end text-lg sm:text-2xl font-black tracking-tight text-slate-700 uppercase">
              Semana {data.semana.semanaIso} · {data.semana.anioIso}
            </span>
          </div>
          <GraficoControlBandas
            titulo="Gráfico de Control % de Calidad CSC (Adorno)"
            datos={data.tendenciaCsc}
            chartKey="csc"
            alturaClass={modoImpresion ? 'h-[146mm]' : paraPptx ? 'h-[430px]' : 'h-[60vh] min-h-[360px]'}
          />
        </article>
      );
    }

    if (slide.tipo === 'resumenPlanta' && acumuladoData) {
      return (
        <JuntaResumenPlantaSlide
          acumuladoData={acumuladoData}
          semanasAcumulado={semanasTabla}
        />
      );
    }

    if (slide.tipo === 'semanalPlanta') {
      return (
        <article className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4 shadow-xl print:min-h-[188mm] print:flex print:flex-col print:justify-between print:shadow-none print:border-slate-300 print:p-4 print:break-inside-avoid">
          <div className="grid grid-cols-3 items-center gap-2 border-b border-slate-100 pb-3 print:pb-2">
            <h2 className="text-lg sm:text-2xl font-black uppercase tracking-tight text-slate-900 justify-self-start">
              GRÁFICO DE CONTROL % SEMANAL
            </h2>
            <div className="flex justify-center">
              <img src="/img/01_Cuadra.png" alt="Cuadra" className="h-7 sm:h-8 w-auto object-contain" />
            </div>
            <span className="justify-self-end text-lg sm:text-2xl font-black tracking-tight text-slate-700 uppercase">
              Semana {data.semana.semanaIso} · {data.semana.anioIso}
            </span>
          </div>
          <GraficoControlBandas
            titulo="Gráfico de Control % Semanal (Planta)"
            datos={data.tendenciaGeneralPlanta}
            chartKey="planta"
            alturaClass={modoImpresion ? 'h-[146mm]' : paraPptx ? 'h-[430px]' : 'h-[60vh] min-h-[360px]'}
          />
        </article>
      );
    }

    if (slide.tipo === 'hoja1' || slide.tipo === 'hoja2') {
      return (
        <KpiFichaDepartamentoCard
          ficha={slide.ficha}
          vista={slide.tipo}
          modoImpresion={modoImpresion || paraPptx}
          modoPptx={paraPptx}
        />
      );
    }

    return null;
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
