import { GraficoControlBandas } from '@/features/kpis/components/kpi-graficos-control';
import { KpiTopCorteAdornoCard } from '@/features/kpis/components/kpi-top-corte-adorno';
import type { ProyeccionReporteSemanalResponse } from '../types/proyeccion.types';

interface ProyeccionResumenGeneralProps {
  data: ProyeccionReporteSemanalResponse;
}

export function ProyeccionResumenGeneral({ data }: ProyeccionResumenGeneralProps) {
  const { semana, resumenPlanta, top10CorteAdorno, tendenciaGeneralPlanta } = data;
  const metaGeneral = resumenPlanta.metaGeneralPct ?? 4;
  const superaMetaGeneral =
    resumenPlanta.produccionTotal > 0 && resumenPlanta.indiceGeneralPct > metaGeneral;
  const cumpleMetaGeneral =
    resumenPlanta.produccionTotal > 0 && resumenPlanta.indiceGeneralPct <= metaGeneral;

  return (
    <div className="flex flex-col h-full w-full p-3 sm:p-4 lg:p-5 select-none gap-3 overflow-hidden">
      {/* Encabezado institucional alineado con KPIs */}
      <header className="grid grid-cols-3 items-center gap-2 bg-white rounded-2xl border border-slate-200 px-5 py-3 shadow-xs shrink-0">
        <div className="flex flex-col justify-self-start min-w-0">
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 uppercase leading-tight">
            GENERAL
          </h1>
          <span className="text-[11px] font-semibold text-slate-500">
            {semana.label || `${semana.fechaInicio} al ${semana.fechaFin}`}
          </span>
        </div>

        <div className="flex justify-center">
          <img
            src="/img/01_Cuadra.png"
            alt="Cuadra"
            className="h-7 sm:h-8 w-auto object-contain"
          />
        </div>

        <span className="justify-self-end text-xl sm:text-2xl font-black tracking-tight text-slate-700 uppercase">
          Semana {semana.semanaIso} · {semana.anioIso}
        </span>
      </header>

      {/* Tres tarjetas ejecutivas de planta (idénticas a /kpis GENERAL) */}
      <section className="grid grid-cols-3 gap-3 shrink-0">
        <div className="bg-white rounded-xl border border-border px-4 py-3 shadow-xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Defectos Totales Planta
          </span>
          <p className="text-2xl sm:text-3xl font-black font-codigo text-slate-900 mt-1 tabular-nums">
            {resumenPlanta.defectosTotales.toLocaleString('es-MX')}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-border px-4 py-3 shadow-xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Producción Total
          </span>
          <p className="text-2xl sm:text-3xl font-black font-codigo text-slate-900 mt-1 tabular-nums">
            {resumenPlanta.produccionTotal.toLocaleString('es-MX')}
          </p>
        </div>

        <div
          className={`rounded-xl border px-4 py-3 shadow-xs ${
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
            className={`text-2xl sm:text-3xl font-black font-codigo mt-1 tabular-nums ${
              superaMetaGeneral
                ? 'text-[#c62828]'
                : cumpleMetaGeneral
                  ? 'text-[#16803c]'
                  : 'text-slate-900'
            }`}
          >
            {resumenPlanta.indiceGeneralPct.toFixed(2)} %
          </p>
        </div>
      </section>

      {/* Únicamente las dos gráficas autorizadas, adaptadas al alto disponible sin scroll */}
      <section className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 gap-3 overflow-hidden">
        <KpiTopCorteAdornoCard
          datos={top10CorteAdorno ?? []}
          semanaIso={semana.semanaIso}
          anioIso={semana.anioIso}
          modoImpresion={true}
          className="h-full flex flex-col min-h-0"
          alturaClass="flex-1 min-h-0 w-full"
        />

        <GraficoControlBandas
          titulo="Gráfico de Control % Semanal (Planta)"
          datos={tendenciaGeneralPlanta}
          chartKey="planta"
          semanaIso={semana.semanaIso}
          anioIso={semana.anioIso}
          modoImpresion={true}
          className="h-full flex flex-col min-h-0 p-4"
          alturaClass="flex-1 min-h-0 w-full"
        />
      </section>
    </div>
  );
}
