import type { AcumuladoSemanalResponse } from '@/features/datos-g/types/datos-g.types';
import type { KpiFichaDepartamento, KpisReporteResponse } from '../types/kpis.types';
import { JuntaResumenPlantaSlide } from './junta-resumen-planta-slide';
import { KpiFichaDepartamentoCard } from './kpi-ficha-departamento';
import { GraficoControlBandas } from './kpi-graficos-control';

const IMAGENES_PORTADA = [
  '/img/JUNTA/junta1.jpg',
  '/img/JUNTA/junta2.jpg',
  '/img/JUNTA/junta3.jpg',
  '/img/JUNTA/junta4.jpg',
];

export function obtenerPortadaSemana(anio: number, semana: number): string {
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

export type DiapositivaJunta =
  | { id: string; titulo: string; tipo: 'portada' }
  | { id: string; titulo: string; tipo: 'hoja1' | 'hoja2'; ficha: KpiFichaDepartamento }
  | { id: string; titulo: string; tipo: 'csc' }
  | { id: string; titulo: string; tipo: 'resumenPlanta' }
  | { id: string; titulo: string; tipo: 'semanalPlanta' };

export function construirDiapositivasJunta(
  data: KpisReporteResponse | null,
  acumuladoData: AcumuladoSemanalResponse | null,
): DiapositivaJunta[] {
  if (!data) return [];
  const lista: DiapositivaJunta[] = [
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
}

interface JuntaSlideItemProps {
  slide: DiapositivaJunta;
  data: KpisReporteResponse;
  acumuladoData: AcumuladoSemanalResponse | null;
  semanasTabla: number[];
  portadaImg: string;
  modoImpresion?: boolean;
  paraPptx?: boolean;
}

export function JuntaSlideItem({
  slide,
  data,
  acumuladoData,
  semanasTabla,
  portadaImg,
  modoImpresion = false,
  paraPptx = false,
}: JuntaSlideItemProps) {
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
          titulo="Gráfico de Control % de Calidad CSC"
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
}
