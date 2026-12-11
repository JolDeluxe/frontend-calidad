import {
  CartesianGrid,
  LabelList,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { KpiTendenciaPunto } from '../types/kpis.types';

interface GraficoControlBandasProps {
  titulo: string;
  datos: KpiTendenciaPunto[];
  chartKey: 'planta' | 'csc';
}

function GraficoControlBandas({ titulo, datos, chartKey }: GraficoControlBandasProps) {
  const chartData = datos.map((p) => ({
    semana: `Sem. ${p.semanaIso}`,
    porcentaje: p.porcentaje,
  }));

  return (
    <div className="rounded-2xl bg-slate-800 text-white p-5 shadow-xs print:border print:border-slate-400">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
        <h3 className="text-sm sm:text-base font-black uppercase tracking-wide text-white">
          {titulo}
        </h3>
        <div className="flex items-center gap-3 text-[11px] font-semibold">
          <span className="inline-flex items-center gap-1 text-emerald-400">
            <span className="h-2 w-4 rounded-full bg-emerald-500" /> Excelente (1%)
          </span>
          <span className="inline-flex items-center gap-1 text-amber-300">
            <span className="h-2 w-4 rounded-full bg-yellow-400" /> Normal (3%)
          </span>
          <span className="inline-flex items-center gap-1 text-rose-400">
            <span className="h-2 w-4 rounded-full bg-rose-500" /> Baja (5%)
          </span>
        </div>
      </div>

      <div className="h-64 w-full" data-pptx-chart={chartKey}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 20, right: 20, left: -8, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#475569" />
            <XAxis dataKey="semana" tick={{ fontSize: 11, fill: '#e2e8f0' }} />
            <YAxis
              tick={{ fontSize: 11, fill: '#e2e8f0' }}
              tickFormatter={(v) => `${v}%`}
            />
            <Tooltip
              contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#f8fafc', fontSize: 12 }}
              formatter={(val: unknown) => [`${val}%`, '% Defectos']}
            />
            <ReferenceLine y={1} stroke="#10b981" strokeWidth={2.5} />
            <ReferenceLine y={3} stroke="#facc15" strokeWidth={2.5} />
            <ReferenceLine y={5} stroke="#ef4444" strokeWidth={2.5} />
            <Line
              type="monotone"
              dataKey="porcentaje"
              stroke="#60a5fa"
              strokeWidth={3}
              isAnimationActive={false}
              dot={{ r: 4, fill: '#60a5fa' }}
            >
              <LabelList
                dataKey="porcentaje"
                position="top"
                formatter={(v: unknown) => `${v}%`}
                style={{ fontSize: 10, fill: '#ffffff', fontWeight: 700 }}
              />
            </Line>
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

interface KpiGraficosControlProps {
  tendenciaGeneralPlanta: KpiTendenciaPunto[];
  tendenciaCsc: KpiTendenciaPunto[];
}

export function KpiGraficosControl({
  tendenciaGeneralPlanta,
  tendenciaCsc,
}: KpiGraficosControlProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 print:break-after-page">
      <GraficoControlBandas
        titulo="Gráfico de Control % Semanal (Planta)"
        datos={tendenciaGeneralPlanta}
        chartKey="planta"
      />
      <GraficoControlBandas
        titulo="Gráfico de Control % de Calidad CSC (Adorno)"
        datos={tendenciaCsc}
        chartKey="csc"
      />
    </div>
  );
}
