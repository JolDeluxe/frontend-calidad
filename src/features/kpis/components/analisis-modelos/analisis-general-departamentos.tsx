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
import { Icon } from '@/components/ui/icon';
import type { KpiFichaDepartamento } from '../../types/kpis.types';
import { construirResumenGeneralPorDepartamento } from '../../utils/analisis-modelos.utils';

interface AnalisisGeneralDepartamentosProps {
  fichas: KpiFichaDepartamento[];
  onSeleccionarDepto: (deptoId: string) => void;
}

const TOOLTIP_STYLE = {
  borderRadius: 12,
  border: '1px solid #e2e8f0',
  boxShadow: '0 8px 24px rgba(15, 23, 42, 0.10)',
  fontSize: 12,
  padding: '8px 12px',
};

function YAxisDeptoTick({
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
      fontWeight={600}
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
 * Vista global exclusiva de GENERAL (`/kpis?vista=analisis&depto=TODOS`):
 * 1. Gráfica horizontal Recharts «Defectos por Departamento» (pares y % sobre el total general).
 * 2. Tarjetas compactas por departamento con su total de pares y Top 3 defectos de la semana.
 * Reutiliza 100% las fichas departamentales ya cargadas sin consultas adicionales.
 */
export function AnalisisGeneralDepartamentos({
  fichas,
  onSeleccionarDepto,
}: AnalisisGeneralDepartamentosProps) {
  const { totalGeneralPares, departamentos } = useMemo(
    () => construirResumenGeneralPorDepartamento(fichas),
    [fichas],
  );

  const chartData = useMemo(
    () =>
      departamentos.map((d, idx) => ({
        departamentoId: d.departamentoId,
        etiqueta: `${idx + 1}. ${d.nombre}`,
        nombre: d.nombre,
        pares: d.paresDefectuosos,
        porcentaje: d.porcentajeGeneral,
        label: `${d.paresDefectuosos.toLocaleString('es-MX')} (${d.porcentajeGeneral.toFixed(1)}%)`,
      })),
    [departamentos],
  );

  if (departamentos.length === 0) return null;

  const altura = Math.max(180, chartData.length * 36 + 16);

  return (
    <div className="space-y-4">
      {/* 1. Gráfica horizontal: Defectos por Departamento */}
      <div className="rounded-xl border border-slate-200/90 bg-slate-50/40 p-4 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Defectos por Departamento
            </h3>
            <p className="text-[11px] text-slate-400">
              Clic en un departamento para abrir su análisis individual
            </p>
          </div>
          <span className="font-codigo text-xs font-bold text-slate-600 tabular-nums">
            Total planta: {totalGeneralPares.toLocaleString('es-MX')} prs
          </span>
        </div>

        <div style={{ height: altura }} className="w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 4, right: 98, left: 4, bottom: 4 }}
              barCategoryGap={8}
            >
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
              <XAxis type="number" hide domain={[0, 'dataMax']} />
              <YAxis
                type="category"
                dataKey="etiqueta"
                interval={0}
                width={155}
                axisLine={false}
                tickLine={false}
                tick={
                  <YAxisDeptoTick
                    onSelectIndex={(idx) => {
                      const entry = chartData[idx];
                      if (entry) onSeleccionarDepto(String(entry.departamentoId));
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
                  item: { payload?: { porcentaje?: number } },
                ) => {
                  const num = Number(val ?? 0);
                  const pct = item?.payload?.porcentaje ?? 0;
                  return [`${num.toLocaleString('es-MX')} prs (${pct.toFixed(1)}%)`, 'Defectos'];
                }}
                labelFormatter={(_label, payload) => payload?.[0]?.payload?.nombre || ''}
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
                    onSeleccionarDepto(String(entry.departamentoId));
                  }
                }}
              >
                {chartData.map((entry, idx) => (
                  <Cell
                    key={`depto-${entry.departamentoId}`}
                    fill={idx === 0 ? '#153e75' : '#1e4f9c'}
                  />
                ))}
                <LabelList
                  dataKey="label"
                  position="right"
                  style={{ fontSize: 11, fill: '#0f172a', fontWeight: 700 }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 2. Tarjetas compactas por departamento con Top 3 defectos */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
        {departamentos.map((depto) => (
          <button
            key={depto.departamentoId}
            type="button"
            onClick={() => onSeleccionarDepto(String(depto.departamentoId))}
            className="rounded-xl border border-slate-200/90 bg-white p-3.5 text-left hover:border-[#1e4f9c] hover:shadow-2xs transition-all cursor-pointer flex flex-col justify-between gap-2.5 group"
          >
            <div className="flex items-baseline justify-between gap-2 border-b border-slate-100 pb-2">
              <span className="text-xs font-extrabold uppercase tracking-wide text-slate-800 group-hover:text-[#1e4f9c] truncate">
                {depto.nombre}
              </span>
              <span className="font-codigo text-xs font-black text-slate-900 tabular-nums shrink-0">
                {depto.paresDefectuosos.toLocaleString('es-MX')}{' '}
                <span className="font-normal text-[10px] text-slate-400">
                  {depto.paresDefectuosos === 1 ? 'par' : 'prs'}
                </span>
              </span>
            </div>

            {depto.top3Defectos.length === 0 ? (
              <p className="text-[11px] text-slate-400 italic py-1">
                Sin defectos registrados
              </p>
            ) : (
              <ol className="space-y-1.5">
                {depto.top3Defectos.map((def, idx) => (
                  <li
                    key={`${depto.departamentoId}-${idx}-${def.defecto}`}
                    className="flex items-baseline justify-between gap-2 text-[11px]"
                  >
                    <span className="text-slate-600 truncate" title={def.defecto}>
                      <span className="font-codigo text-slate-400 mr-1">{idx + 1}.</span>
                      {def.defecto}
                    </span>
                    <span className="font-codigo font-bold text-slate-800 tabular-nums shrink-0">
                      {def.totalPares.toLocaleString('es-MX')}
                    </span>
                  </li>
                ))}
              </ol>
            )}

            <div className="pt-1 flex items-center justify-between text-[10px] text-slate-400">
              <span className="font-codigo">{depto.porcentajeGeneral.toFixed(1)}% del total</span>
              <span className="inline-flex items-center gap-0.5 font-semibold text-[#1e4f9c] opacity-80 group-hover:opacity-100">
                <span>Ver detalle</span>
                <Icon name="chevron_right" size="13px" />
              </span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
