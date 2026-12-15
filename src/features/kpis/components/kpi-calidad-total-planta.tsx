import { useMemo, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  LabelList,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Icon } from '@/components/ui/icon';
import { Modal, ModalBody, ModalHeader } from '@/components/ui/modal';
import type { KpiTendenciaPunto } from '../types/kpis.types';
import { BotonExportarGrafica, KpiExportarGraficaModal } from './kpi-exportar-grafica-modal';

interface KpiCalidadTotalPlantaCardProps {
  tendenciaGeneralPlanta: KpiTendenciaPunto[];
  tendenciaCsc: KpiTendenciaPunto[];
  metaGeneralPct?: number;
  semanaIso: number;
  anioIso: number;
  modoImpresion?: boolean;
}

const COLOR_BARRA = '#005a9c';
const COLOR_META = '#c2410c';
const COLOR_LINEAL = '#1e293b';

interface PuntoCalidadTotal {
  semana: string;
  semanaIso: number;
  porcentaje: number;
  defectos: number;
  produccion: number;
  tendenciaLineal: number | null;
}

function calcularTendenciaLineal(puntos: KpiTendenciaPunto[]): PuntoCalidadTotal[] {
  // Regresión lineal ordinaria (MCO) sobre semanas con producción capturada
  const validos = puntos
    .map((p, idx) => ({ idx, p }))
    .filter((item) => item.p.produccion > 0);

  let slope = 0;
  let intercept = 0;
  let tieneRegresion = false;

  if (validos.length >= 2) {
    const n = validos.length;
    let sumX = 0;
    let sumY = 0;
    let sumXY = 0;
    let sumX2 = 0;

    for (const item of validos) {
      const x = item.idx;
      const y = item.p.porcentaje;
      sumX += x;
      sumY += y;
      sumXY += x * y;
      sumX2 += x * x;
    }

    const denom = n * sumX2 - sumX * sumX;
    if (denom !== 0) {
      slope = (n * sumXY - sumX * sumY) / denom;
      intercept = (sumY - slope * sumX) / n;
      tieneRegresion = true;
    }
  } else if (validos.length === 1) {
    slope = 0;
    intercept = validos[0]!.p.porcentaje;
    tieneRegresion = true;
  }

  return puntos.map((p, idx) => ({
    semana: `Sem ${p.semanaIso}`,
    semanaIso: p.semanaIso,
    porcentaje: p.porcentaje,
    defectos: p.defectos,
    produccion: p.produccion,
    tendenciaLineal: tieneRegresion
      ? Number(Math.max(0, slope * idx + intercept).toFixed(4))
      : null,
  }));
}

export function KpiCalidadTotalPlantaCard({
  tendenciaGeneralPlanta,
  tendenciaCsc,
  metaGeneralPct = 4,
  semanaIso,
  anioIso,
  modoImpresion = false,
}: KpiCalidadTotalPlantaCardProps) {
  const [expandido, setExpandido] = useState(false);
  const [exportarOpen, setExportarOpen] = useState(false);

  const meta = Number.isFinite(metaGeneralPct) ? metaGeneralPct : 4;

  const dataGrafica = useMemo(
    () => calcularTendenciaLineal(tendenciaGeneralPlanta.slice(-9)),
    [tendenciaGeneralPlanta],
  );

  const maxValor = useMemo(() => {
    const m = Math.max(
      meta,
      ...dataGrafica.map((d) => Math.max(d.porcentaje, d.tendenciaLineal ?? 0)),
      0,
    );
    return Math.max(7, Math.ceil(m + 1));
  }, [dataGrafica, meta]);

  // Datos de la semana seleccionada para las 2 tarjetas inferiores (Total rechazados vs Sin incidencia)
  const resumenCscActual = useMemo(() => {
    const punto =
      tendenciaCsc.find((p) => p.anioIso === anioIso && p.semanaIso === semanaIso) ??
      tendenciaCsc[tendenciaCsc.length - 1];

    const totalDefectos = punto?.defectos ?? 0;
    const totalProducidos = punto?.produccion ?? 0;
    const buenosPrimera = Math.max(0, totalProducidos - totalDefectos);
    const pctDefectos =
      totalProducidos > 0 ? Number(((totalDefectos / totalProducidos) * 100).toFixed(2)) : 0;
    const pctBuenosPrimera =
      totalProducidos > 0 ? Number(((buenosPrimera / totalProducidos) * 100).toFixed(2)) : 0;

    return {
      totalDefectos,
      buenosPrimera,
      totalProducidos,
      pctDefectos,
      pctBuenosPrimera,
    };
  }, [tendenciaCsc, anioIso, semanaIso]);

  const renderContenido = (opts: { alturaClass: string; compacto?: boolean }) => (
    <div className="space-y-3">
      <div className={`${opts.alturaClass} w-full`}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={dataGrafica}
            margin={{ top: 20, right: 18, left: 4, bottom: 4 }}
          >
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            <XAxis
              dataKey="semana"
              tick={{ fontSize: 11, fill: '#475569', fontWeight: 600 }}
              axisLine={{ stroke: '#cbd5e1' }}
              tickLine={false}
            />
            <YAxis
              domain={[0, maxValor]}
              tick={{ fontSize: 11, fill: '#64748b' }}
              tickFormatter={(v: number) => `${v.toFixed(2)}%`}
              axisLine={false}
              tickLine={false}
              width={54}
            />
            <Tooltip
              formatter={(value: unknown, name: unknown) => {
                const n = Number(value ?? 0);
                if (name === 'tendenciaLineal') return [`${n.toFixed(2)}%`, 'Lineal (Calidad TOTAL)'];
                return [`${n.toFixed(2)}%`, 'Calidad TOTAL'];
              }}
              labelFormatter={(label: unknown, payload) => {
                const p = payload?.[0]?.payload as PuntoCalidadTotal | undefined;
                if (!p) return String(label);
                return `${label} · Def: ${p.defectos.toLocaleString('es-MX')} / Prod: ${p.produccion.toLocaleString('es-MX')}`;
              }}
              contentStyle={{
                borderRadius: 10,
                borderColor: '#cbd5e1',
                fontSize: 12,
              }}
            />

            <ReferenceLine
              y={meta}
              stroke={COLOR_META}
              strokeWidth={2.5}
              ifOverflow="extendDomain"
            />

            <Bar
              dataKey="porcentaje"
              fill={COLOR_BARRA}
              radius={[4, 4, 0, 0]}
              maxBarSize={42}
              isAnimationActive={false}
            >
              <LabelList
                dataKey="porcentaje"
                position="center"
                formatter={(v: unknown) => {
                  const n = Number(v ?? 0);
                  return n > 0 ? `${n.toFixed(2)}%` : '';
                }}
                style={{ fontSize: 10, fill: '#ffffff', fontWeight: 700 }}
              />
            </Bar>

            <Line
              type="linear"
              dataKey="tendenciaLineal"
              stroke={COLOR_LINEAL}
              strokeWidth={2.2}
              strokeDasharray="3 4"
              dot={false}
              activeDot={false}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Meta esperada y leyenda */}
      <div className="space-y-1.5 text-center">
        <p className="text-[11px] font-bold uppercase tracking-wide text-slate-800">
          META ESPERADA{' '}
          <span className="text-red-600">{meta.toFixed(2)} %</span> DE PORCENTAJE DE
          DEFECTOS A NIVEL PLANTA.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-5 text-[11px] font-medium text-slate-700">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-5 rounded-[2px]" style={{ backgroundColor: COLOR_BARRA }} />
            Calidad TOTAL
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-5 rounded-full" style={{ backgroundColor: COLOR_META }} />
            Meta ({meta.toFixed(2)}%)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-0 w-5 border-t-2 border-dotted"
              style={{ borderColor: COLOR_LINEAL }}
            />
            Lineal (Calidad TOTAL)
          </span>
        </div>
      </div>

      {/* Cuadros inferiores: Total de Defectos y Buenos a la Primera */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 max-w-2xl mx-auto">
        <div className="rounded-lg border border-slate-300 overflow-hidden shadow-xs">
          <div className="bg-white px-3 py-1 text-center text-[11px] font-bold uppercase tracking-wide text-slate-900 border-b border-slate-300">
            TOTAL DE DEFECTOS
          </div>
          <div className="bg-[#c8232c] px-4 py-2.5 text-center text-white">
            <div className="font-codigo text-2xl font-black leading-tight tabular-nums">
              {resumenCscActual.totalProducidos > 0
                ? resumenCscActual.totalDefectos.toLocaleString('es-MX')
                : '—'}
            </div>
            <div className="font-codigo text-sm font-bold tabular-nums opacity-95">
              {resumenCscActual.totalProducidos > 0
                ? `${resumenCscActual.pctDefectos.toFixed(2)}%`
                : 'Sin captura CSC'}
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-slate-300 overflow-hidden shadow-xs">
          <div className="bg-white px-3 py-1 text-center text-[11px] font-bold uppercase tracking-wide text-slate-900 border-b border-slate-300">
            BUENOS A LA PRIMERA
          </div>
          <div className="bg-[#5c9e31] px-4 py-2.5 text-center text-white">
            <div className="font-codigo text-2xl font-black leading-tight tabular-nums">
              {resumenCscActual.totalProducidos > 0
                ? resumenCscActual.buenosPrimera.toLocaleString('es-MX')
                : '—'}
            </div>
            <div className="font-codigo text-sm font-bold tabular-nums opacity-95">
              {resumenCscActual.totalProducidos > 0
                ? `${resumenCscActual.pctBuenosPrimera.toFixed(2)}%`
                : 'Sin captura CSC'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
            Calidad Total · % de Defectos a Nivel Planta
          </h3>
          {!modoImpresion && (
            <div className="flex items-center gap-1.5">
              <BotonExportarGrafica onClick={() => setExportarOpen(true)} />
              <button
                type="button"
                onClick={() => setExpandido(true)}
                title="Ampliar gráfico"
                aria-label="Ampliar gráfico"
                className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 hover:text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                <Icon name="open_in_full" size="15px" />
              </button>
            </div>
          )}
        </div>

        {renderContenido({ alturaClass: 'h-72' })}
      </div>

      <Modal isOpen={expandido} onClose={() => setExpandido(false)} size="5xl">
        <ModalHeader onClose={() => setExpandido(false)}>
          <h2 className="text-lg font-bold text-slate-800 pr-10">
            Calidad Total · % de Defectos a Nivel Planta
          </h2>
        </ModalHeader>
        <ModalBody>
          {renderContenido({ alturaClass: 'h-[50vh]' })}
        </ModalBody>
      </Modal>

      <KpiExportarGraficaModal
        isOpen={exportarOpen}
        onClose={() => setExportarOpen(false)}
        encabezadoIzquierda="CALIDAD"
        tituloGrafica="Calidad Total · % de Defectos a Nivel Planta"
        semanaIso={semanaIso}
        anioIso={anioIso}
      >
        {(esImpresion) =>
          renderContenido({
            alturaClass: esImpresion ? 'h-[122mm]' : 'h-[320px]',
            compacto: esImpresion,
          })
        }
      </KpiExportarGraficaModal>
    </>
  );
}
