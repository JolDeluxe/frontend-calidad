import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { KpiAnalisisDefectoItem } from '../../types/kpis.types';

interface AnalisisDefectosPanelProps {
  defectos: KpiAnalisisDefectoItem[];
  defectoSeleccionadoId: number | null;
  activoEnDesglose: boolean;
  onSeleccionarDefecto: (defectoId: number) => void;
}

const TOOLTIP_STYLE = {
  borderRadius: 12,
  border: '1px solid #e2e8f0',
  boxShadow: '0 8px 24px rgba(15, 23, 42, 0.10)',
  fontSize: 12,
  padding: '8px 12px',
};

function acortar(texto: string, max = 26): string {
  if (texto.length <= max) return texto;
  return `${texto.slice(0, max - 1)}…`;
}

function YAxisDefectoTick({
  x = 0,
  y = 0,
  payload,
  index,
  onSelectIndex,
}: {
  x?: number | string;
  y?: number | string;
  payload?: { value?: string };
  index?: number;
  onSelectIndex?: (idx: number) => void;
}) {
  return (
    <text
      x={Number(x) - 6}
      y={Number(y)}
      dy={4}
      textAnchor="end"
      fill="#334155"
      fontSize={11}
      fontWeight={500}
      className={onSelectIndex ? 'cursor-pointer hover:fill-[#1e4f9c]' : undefined}
      onClick={
        onSelectIndex && typeof index === 'number' ? () => onSelectIndex(index) : undefined
      }
    >
      {payload?.value ?? ''}
    </text>
  );
}

/**
 * Gráfica horizontal Top 10 Defectos de la Semana (estilo `kpi-ficha-departamento.tsx`).
 */
export function AnalisisDefectosPanel({
  defectos,
  defectoSeleccionadoId,
  activoEnDesglose,
  onSeleccionarDefecto,
}: AnalisisDefectosPanelProps) {
  const chartData = useMemo(
    () =>
      defectos.slice(0, 10).map((d, idx) => ({
        defectoId: d.defectoId,
        etiqueta: `${idx + 1}. ${acortar(d.defecto, 25)}`,
        nombreCompleto: d.defecto,
        pares: d.paresDefectuosos,
        modelosAfectados: d.modelosAfectados,
        pctLabel: `${d.paresDefectuosos.toLocaleString('es-MX')} (${d.participacionPct.toFixed(1)}%)`,
      })),
    [defectos],
  );

  const altura = Math.max(210, chartData.length * 36 + 16);

  return (
    <div
      className={`rounded-xl border p-4 bg-slate-50/40 flex flex-col space-y-3 transition-colors ${
        activoEnDesglose ? 'border-[#1e4f9c]/50 bg-white shadow-2xs' : 'border-slate-200/90'
      }`}
    >
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
          Top 10 Defectos de la Semana
        </h3>
        <p className="text-[11px] text-slate-400">
          Clic en una barra para ver qué modelos tuvieron ese defecto
        </p>
      </div>

      {chartData.length === 0 ? (
        <div className="py-10 text-center text-xs text-slate-400">
          Sin defectos registrados.
        </div>
      ) : (
        <div style={{ height: altura }} className="w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 4, right: 94, left: 4, bottom: 4 }}
              barCategoryGap={8}
            >
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
              <XAxis type="number" hide domain={[0, 'dataMax']} />
              <YAxis
                type="category"
                dataKey="etiqueta"
                interval={0}
                width={185}
                axisLine={false}
                tickLine={false}
                tick={
                  <YAxisDefectoTick
                    onSelectIndex={(idx) => {
                      const entry = chartData[idx];
                      if (entry) onSeleccionarDefecto(entry.defectoId);
                    }}
                  />
                }
              />
              <Tooltip
                cursor={{ fill: '#f8fafc' }}
                contentStyle={TOOLTIP_STYLE}
                formatter={(
                  val: unknown,
                  _name: unknown,
                  item: { payload?: { modelosAfectados?: number } },
                ) => {
                  const num = Number(val ?? 0);
                  const mods = item?.payload?.modelosAfectados ?? 0;
                  return [
                    `${num.toLocaleString('es-MX')} prs · ${mods} modelos`,
                    'Defectos',
                  ];
                }}
                labelFormatter={(_label, payload) => payload?.[0]?.payload?.nombreCompleto || ''}
              />
              <Bar
                dataKey="pares"
                radius={[0, 6, 6, 0]}
                barSize={16}
                minPointSize={3}
                background={{ fill: '#f1f5f9', radius: 6 }}
                isAnimationActive={false}
                className="cursor-pointer"
                onClick={(_barData, index) => {
                  const entry = chartData[index];
                  if (entry) {
                    onSeleccionarDefecto(entry.defectoId);
                  }
                }}
              >
                {chartData.map((entry, idx) => {
                  const seleccionado =
                    activoEnDesglose && entry.defectoId === defectoSeleccionadoId;
                  const fill = seleccionado
                    ? '#153e75'
                    : activoEnDesglose
                      ? '#8aa9d6'
                      : idx === 0
                        ? '#153e75'
                        : '#1e4f9c';
                  return <Cell key={`def-${entry.defectoId}`} fill={fill} />;
                })}
                <LabelList
                  dataKey="pctLabel"
                  position="right"
                  style={{ fontSize: 11, fill: '#0f172a', fontWeight: 700 }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
