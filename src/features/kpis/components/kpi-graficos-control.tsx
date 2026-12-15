import { useId, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  LabelList,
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

interface GraficoControlBandasProps {
  titulo: string;
  datos: KpiTendenciaPunto[];
  chartKey: 'planta' | 'csc';
  alturaClass?: string;
  semanaIso?: number;
  anioIso?: number;
  modoImpresion?: boolean;
  ocultarTitulo?: boolean;
  className?: string;
}

const COLOR_VERDE = '#16a34a';
const COLOR_AMARILLO = '#eab308';
const COLOR_ROJO = '#dc2626';
const LIMITE_EXCELENTE = 1;
const LIMITE_NORMAL = 3;
const LIMITE_BAJA = 5;

const TOOLTIP_STYLE = {
  backgroundColor: '#ffffff',
  border: '1px solid #e2e8f0',
  borderRadius: '8px',
  fontSize: '12px',
  color: '#0f172a',
  boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
};

export function GraficoControlBandas({
  titulo,
  datos,
  chartKey,
  alturaClass = 'h-64',
  semanaIso,
  anioIso,
  modoImpresion = false,
  ocultarTitulo = false,
  className = '',
}: GraficoControlBandasProps) {
  const gradId = useId().replace(/:/g, '');
  const strokeId = `${gradId}-trazo`;
  const [exportarPdfOpen, setExportarPdfOpen] = useState(false);
  const [expandido, setExpandido] = useState(false);

  const chartData = datos.map((p) => ({
    semana: `SEM ${p.semanaIso}`,
    porcentaje: p.porcentaje,
  }));

  const vals = chartData.map((d) => d.porcentaje);
  const maxData = vals.length > 0 ? Math.max(...vals) : 0;
  const minData = vals.length > 0 ? Math.min(...vals) : 0;
  const maxY = Math.ceil(Math.max(maxData, LIMITE_BAJA + 1));

  // Offsets del relleno (de maxData arriba=0% hasta 0 abajo=100%)
  const pctFill = (umbral: number) =>
    maxData > 0 ? Math.max(0, Math.min(100, ((maxData - umbral) / maxData) * 100)) : 0;
  const f5 = pctFill(LIMITE_BAJA);
  const f3 = pctFill(LIMITE_NORMAL);

  // Offsets del trazo (de maxData arriba=0% hasta minData abajo=100%)
  const spanStroke = maxData - minData;
  const pctStroke = (umbral: number) =>
    spanStroke > 0 ? Math.max(0, Math.min(100, ((maxData - umbral) / spanStroke) * 100)) : 0;
  const s5 = pctStroke(LIMITE_BAJA);
  const s3 = pctStroke(LIMITE_NORMAL);

  const colorUnico =
    minData > LIMITE_BAJA ? COLOR_ROJO : maxData <= LIMITE_NORMAL ? COLOR_VERDE : COLOR_AMARILLO;
  const strokeTendencia = spanStroke > 0 ? `url(#${strokeId})` : colorUnico;

  return (
    <div className={`rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-xs print:border-slate-300 ${className}`.trim()}>
      <div
        className={`flex flex-col sm:flex-row sm:items-center shrink-0 ${
          ocultarTitulo ? 'justify-end' : 'justify-between'
        } gap-2 mb-3`}
      >
        {!ocultarTitulo && (
          <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-500">
            {titulo}
          </h3>
        )}
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
          <span className="inline-flex items-center gap-1.5 text-green-700">
            <span className="h-2.5 w-4 rounded-full bg-green-600" /> Excelente (1%)
          </span>
          <span className="inline-flex items-center gap-1.5 text-yellow-700">
            <span className="h-2.5 w-4 rounded-full bg-yellow-500" /> Normal (3%)
          </span>
          <span className="inline-flex items-center gap-1.5 text-red-700">
            <span className="h-2.5 w-4 rounded-full bg-red-600" /> Baja (5%)
          </span>
          {!modoImpresion && (
            <div className="flex items-center gap-1 print:hidden">
              <BotonExportarGrafica onClick={() => setExportarPdfOpen(true)} />
              <button
                type="button"
                onClick={() => setExpandido(true)}
                aria-label="Expandir gráfica"
                title="Expandir"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300 transition-colors cursor-pointer"
              >
                <Icon name="open_in_full" size="15px" weight={500} />
              </button>
            </div>
          )}
        </div>
      </div>

      <div className={`${alturaClass} w-full`} data-pptx-chart={chartKey}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 26, right: 24, left: -8, bottom: 4 }}>
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                {maxData <= 0 ? (
                  <>
                    <stop offset="0%" stopColor={COLOR_VERDE} stopOpacity={0.25} />
                    <stop offset="100%" stopColor={COLOR_VERDE} stopOpacity={0.03} />
                  </>
                ) : (
                  <>
                    {f5 > 0 && (
                      <>
                        <stop offset="0%" stopColor={COLOR_ROJO} stopOpacity={0.3} />
                        <stop offset={`${f5.toFixed(2)}%`} stopColor={COLOR_ROJO} stopOpacity={0.18} />
                      </>
                    )}
                    {f3 > f5 && (
                      <>
                        <stop
                          offset={`${f5.toFixed(2)}%`}
                          stopColor={COLOR_AMARILLO}
                          stopOpacity={0.26}
                        />
                        <stop
                          offset={`${f3.toFixed(2)}%`}
                          stopColor={COLOR_AMARILLO}
                          stopOpacity={0.14}
                        />
                      </>
                    )}
                    <stop offset={`${f3.toFixed(2)}%`} stopColor={COLOR_VERDE} stopOpacity={0.22} />
                    <stop offset="100%" stopColor={COLOR_VERDE} stopOpacity={0.03} />
                  </>
                )}
              </linearGradient>

              {spanStroke > 0 && (
                <linearGradient id={strokeId} x1="0" y1="0" x2="0" y2="1">
                  {s5 > 0 && (
                    <>
                      <stop offset="0%" stopColor={COLOR_ROJO} />
                      <stop offset={`${s5.toFixed(2)}%`} stopColor={COLOR_ROJO} />
                    </>
                  )}
                  {s3 > s5 && (
                    <>
                      <stop offset={`${s5.toFixed(2)}%`} stopColor={COLOR_AMARILLO} />
                      <stop offset={`${s3.toFixed(2)}%`} stopColor={COLOR_AMARILLO} />
                    </>
                  )}
                  <stop offset={`${s3.toFixed(2)}%`} stopColor={COLOR_VERDE} />
                  <stop offset="100%" stopColor={COLOR_VERDE} />
                </linearGradient>
              )}
            </defs>

            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            <XAxis
              dataKey="semana"
              axisLine={false}
              tickLine={false}
              interval="preserveStartEnd"
              tick={{ fontSize: 11, fill: '#64748b' }}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              width={44}
              domain={[0, maxY]}
              tick={{ fontSize: 11, fill: '#64748b' }}
              tickFormatter={(v) => `${v}%`}
            />
            <Tooltip
              contentStyle={TOOLTIP_STYLE}
              formatter={(val: unknown) => [`${val}%`, '% Defectos']}
            />
            <ReferenceLine y={LIMITE_EXCELENTE} stroke={COLOR_VERDE} strokeWidth={2.5} />
            <ReferenceLine y={LIMITE_NORMAL} stroke={COLOR_AMARILLO} strokeWidth={2.5} />
            <ReferenceLine y={LIMITE_BAJA} stroke={COLOR_ROJO} strokeWidth={2.5} />
            <Area
              type="linear"
              dataKey="porcentaje"
              stroke={strokeTendencia}
              strokeWidth={3}
              fill={`url(#${gradId})`}
              isAnimationActive={false}
              dot={(props: {
                cx?: number;
                cy?: number;
                payload?: { porcentaje: number };
                index?: number;
              }) => {
                const { cx, cy, payload, index } = props;
                if (cx === undefined || cy === undefined) return <g key={`dot-${index}`} />;
                const pct = payload?.porcentaje ?? 0;
                const dotColor =
                  pct > LIMITE_BAJA
                    ? COLOR_ROJO
                    : pct > LIMITE_NORMAL
                      ? COLOR_AMARILLO
                      : COLOR_VERDE;
                return (
                  <circle
                    key={`dot-${index}`}
                    cx={cx}
                    cy={cy}
                    r={5}
                    fill={dotColor}
                    stroke="#fff"
                    strokeWidth={2.5}
                  />
                );
              }}
            >
              <LabelList
                dataKey="porcentaje"
                position="top"
                offset={10}
                formatter={(v: unknown) => `${v}%`}
                style={{ fontSize: 11, fill: '#0f172a', fontWeight: 700 }}
              />
            </Area>
          </AreaChart>
        </ResponsiveContainer>
      </div>
      {!modoImpresion && (
        <>
          <Modal isOpen={expandido} onClose={() => setExpandido(false)} size="5xl">
            <ModalHeader title={titulo} onClose={() => setExpandido(false)} />
            <ModalBody>
              <GraficoControlBandas
                titulo={titulo}
                datos={datos}
                chartKey={chartKey}
                alturaClass="h-[420px]"
                modoImpresion={true}
              />
            </ModalBody>
          </Modal>

          <KpiExportarGraficaModal
            isOpen={exportarPdfOpen}
            onClose={() => setExportarPdfOpen(false)}
            encabezadoIzquierda="CALIDAD"
            tituloGrafica={titulo}
            semanaIso={semanaIso ?? datos[datos.length - 1]?.semanaIso ?? 0}
            anioIso={anioIso ?? datos[datos.length - 1]?.anioIso ?? new Date().getFullYear()}
          >
            {(esImpresion) => (
              <GraficoControlBandas
                titulo={titulo}
                datos={datos}
                chartKey={chartKey}
                alturaClass={esImpresion ? 'h-[172mm]' : 'h-[445px]'}
                modoImpresion={true}
                ocultarTitulo={true}
              />
            )}
          </KpiExportarGraficaModal>
        </>
      )}
    </div>
  );
}

interface KpiGraficosControlProps {
  tendenciaGeneralPlanta: KpiTendenciaPunto[];
  tendenciaCsc: KpiTendenciaPunto[];
  semanaIso?: number;
  anioIso?: number;
  modoImpresion?: boolean;
}

export function KpiGraficosControl({
  tendenciaGeneralPlanta,
  tendenciaCsc,
  semanaIso,
  anioIso,
  modoImpresion = false,
}: KpiGraficosControlProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 print:break-after-page">
      <GraficoControlBandas
        titulo="Gráfico de Control % Semanal (Planta)"
        datos={tendenciaGeneralPlanta}
        chartKey="planta"
        semanaIso={semanaIso}
        anioIso={anioIso}
        modoImpresion={modoImpresion}
      />
      <GraficoControlBandas
        titulo="Gráfico de Control % de Calidad CSC"
        datos={tendenciaCsc}
        chartKey="csc"
        semanaIso={semanaIso}
        anioIso={anioIso}
        modoImpresion={modoImpresion}
      />
    </div>
  );
}
