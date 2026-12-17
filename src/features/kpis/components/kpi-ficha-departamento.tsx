import { useId, useState } from 'react';
import { Icon } from '@/components/ui/icon';
import { Modal, ModalBody, ModalHeader } from '@/components/ui/modal';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { KpiFichaDepartamento } from '../types/kpis.types';
import { BotonExportarGrafica, KpiExportarGraficaModal } from './kpi-exportar-grafica-modal';

const COLORES_AREA = [
  '#1e4f9c', // azul institucional
  '#c27803', // ambar oscuro
  '#6d3fb0', // violeta profundo
  '#0f766e', // verde petroleo
  '#b42343', // carmin
  '#4b5563', // gris grafito
  '#0e7490', // cian oscuro
];


const TOOLTIP_STYLE = {
  borderRadius: 12,
  border: '1px solid #e2e8f0',
  boxShadow: '0 8px 24px rgba(15, 23, 42, 0.10)',
  fontSize: 12,
  padding: '8px 12px',
};

function acortar(texto: string, max = 30): string {
  if (texto.length <= max) return texto;
  return `${texto.slice(0, max - 1)}…`;
}

interface KpiFichaDepartamentoCardProps {
  ficha: KpiFichaDepartamento;
  vista?: 'completa' | 'hoja1' | 'hoja2';
  modoImpresion?: boolean;
  modoPptx?: boolean;
  periodoLabel?: string;
  className?: string;
}

export function KpiFichaDepartamentoCard({
  ficha,
  vista = 'completa',
  modoImpresion = false,
  modoPptx = false,
  periodoLabel,
  className = '',
}: KpiFichaDepartamentoCardProps) {
  const gradId = `tend-${useId().replace(/:/g, '')}`;
  const [expandido, setExpandido] = useState<'tendencia' | 'top10' | 'donde' | 'semana' | 'areas' | null>(null);
  const [exportarGrafica, setExportarGrafica] = useState<'tendencia' | 'top10' | 'donde' | 'semana' | 'areas' | null>(null);
  const mostrarAccionesGrafica = !modoImpresion && !modoPptx;
  const [verTodosSemana, setVerTodosSemana] = useState(false);
  const [verTodosAreas, setVerTodosAreas] = useState(false);
  const [verTodosTop10, setVerTodosTop10] = useState(false);
  const areasTotalesMap = new Map<string, number>();
  for (const d of ficha.topDefectosApilados) {
    for (const [area, cant] of Object.entries(d.desglosePorArea)) {
      areasTotalesMap.set(area, (areasTotalesMap.get(area) ?? 0) + Number(cant ?? 0));
    }
  }
  const areasPresentes = Array.from(areasTotalesMap.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([area]) => area);

  const dataBarrasTotales = ficha.topDefectosSemana.slice(0, 10).map((d) => ({
    nombre: acortar(d.defecto, 34),
    nombreCompleto: d.defecto,
    total: d.totalPares,
  }));

  const dataBarrasApiladas = ficha.topDefectosApilados.slice(0, 10).map((d) => ({
    nombre: acortar(d.defecto, 34),
    nombreCompleto: d.defecto,
    total: d.totalPares,
    ...d.desglosePorArea,
  }));

  const dataTendencia = ficha.tendenciaSemanal.map((p) => ({
    semana: modoPptx || modoImpresion ? String(p.semanaIso) : `SEM ${p.semanaIso}`,
    porcentaje: p.porcentaje,
    defectos: p.defectos,
    produccion: p.produccion,
  }));

  const dataTop10Anual = ficha.top10Anual.map((d) => ({
    nombre: acortar(d.defecto, 22),
    nombreCompleto: d.defecto,
    total: d.totalPares,
  }));

  const mostrarIndice = ficha.mostrarIndiceDefectos !== false;
  const mostrarTendencia = ficha.mostrarTendenciaSemanal !== false;
  const mostrarEficiencia = ficha.mostrarEficiencia !== false;

  const meta = ficha.kpis.metaDefectoPct;
  const superaMeta =
    meta !== null && ficha.kpis.produccionLograda > 0 && ficha.kpis.indiceDefectosPct > meta;
  const cumpleMeta =
    meta !== null && ficha.kpis.produccionLograda > 0 && ficha.kpis.indiceDefectosPct <= meta;

  const COLOR_FUERA = '#c62828';
  const COLOR_DENTRO = '#16803c';
  const COLOR_NEUTRO = '#1e4f9c';
  const valsTendencia = dataTendencia.map((d) => d.porcentaje);
  const maxTendencia = valsTendencia.length > 0 ? Math.max(...valsTendencia) : 0;
  const minTendencia = valsTendencia.length > 0 ? Math.min(...valsTendencia) : 0;
  const offMeta =
    meta !== null && maxTendencia > meta && minTendencia <= meta && maxTendencia > minTendencia
      ? (maxTendencia - meta) / (maxTendencia - minTendencia)
      : null;
  const offFill =
    meta !== null && maxTendencia > meta && maxTendencia > 0
      ? Math.max(0, Math.min(1, (maxTendencia - meta) / maxTendencia))
      : null;
  const strokeId = `${gradId}-trazo`;

  const renderTendencia = (g: boolean, idSuffix = '') => {
    const localGradId = `${gradId}${idSuffix}`;
    const localStrokeId = `${strokeId}${idSuffix}`;
    const localStrokeTendencia =
      meta === null
        ? COLOR_NEUTRO
        : minTendencia > meta
          ? COLOR_FUERA
          : maxTendencia <= meta
            ? COLOR_DENTRO
            : `url(#${localStrokeId})`;

    return (
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={dataTendencia} margin={{ top: 26, right: 24, left: -8, bottom: 4 }}>
          <defs>
            <linearGradient id={localGradId} x1="0" y1="0" x2="0" y2="1">
            {meta === null ? (
              <>
                <stop offset="0%" stopColor={COLOR_NEUTRO} stopOpacity={0.28} />
                <stop offset="100%" stopColor={COLOR_NEUTRO} stopOpacity={0.02} />
              </>
            ) : offFill !== null ? (
              <>
                <stop offset="0%" stopColor={COLOR_FUERA} stopOpacity={0.28} />
                <stop offset={`${(offFill * 100).toFixed(2)}%`} stopColor={COLOR_FUERA} stopOpacity={0.14} />
                <stop offset={`${(offFill * 100).toFixed(2)}%`} stopColor={COLOR_DENTRO} stopOpacity={0.14} />
                <stop offset="100%" stopColor={COLOR_DENTRO} stopOpacity={0.02} />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor={COLOR_DENTRO} stopOpacity={0.26} />
                <stop offset="100%" stopColor={COLOR_DENTRO} stopOpacity={0.02} />
              </>
            )}
          </linearGradient>
          {offMeta !== null && (
            <linearGradient id={localStrokeId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={COLOR_FUERA} />
              <stop offset={`${(offMeta * 100).toFixed(2)}%`} stopColor={COLOR_FUERA} />
              <stop offset={`${(offMeta * 100).toFixed(2)}%`} stopColor={COLOR_DENTRO} />
              <stop offset="100%" stopColor={COLOR_DENTRO} />
            </linearGradient>
          )}
        </defs>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
        <XAxis
          dataKey="semana"
          axisLine={false}
          tickLine={false}
          interval="preserveStartEnd"
          tick={{ fontSize: g ? 12 : 10, fill: '#64748b' }}
        />
        <YAxis
          axisLine={false}
          tickLine={false}
          width={44}
          tick={{ fontSize: g ? 12 : 10, fill: '#64748b' }}
          tickFormatter={(v) => `${v}%`}
        />
        <Tooltip
          contentStyle={TOOLTIP_STYLE}
          formatter={(val: unknown) => [`${val}%`, '% Defectos']}
        />
        {meta !== null && (
          <ReferenceLine
            y={meta}
            stroke="#94a3b8"
            strokeDasharray="5 4"
            label={{
              value: `Meta ${meta.toFixed(2)}%`,
              position: 'insideTopRight',
              fontSize: 10,
              fill: '#64748b',
            }}
          />
        )}
        <Area
          type="linear"
          dataKey="porcentaje"
          stroke={localStrokeTendencia}
          strokeWidth={3}
          fill={`url(#${localGradId})`}
          isAnimationActive={false}
          dot={(props: { cx?: number; cy?: number; payload?: { porcentaje: number }; index?: number }) => {
            const { cx, cy, payload, index } = props;
            if (cx === undefined || cy === undefined) return <g key={`dot-${index}`} />;
            const pct = payload?.porcentaje ?? 0;
            const dirColor = meta !== null ? (pct > meta ? COLOR_FUERA : COLOR_DENTRO) : COLOR_NEUTRO;
            return (
              <circle
                key={`dot-${index}`}
                cx={cx}
                cy={cy}
                r={g ? 6 : 5}
                fill={dirColor}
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
            style={{ fontSize: g ? 12 : 10, fill: '#0f172a', fontWeight: 700 }}
          />
        </Area>
      </AreaChart>
    </ResponsiveContainer>
    );
  };

  const renderTop10 = (g: boolean) => {
    const puedeDesplegar = !g && !modoImpresion && dataTop10Anual.length > 6;
    const visibles = g || modoImpresion || verTodosTop10 || dataTop10Anual.length <= 6 ? dataTop10Anual : dataTop10Anual.slice(0, 5);
    const totalAcumulado = dataTop10Anual.reduce((acc, f) => acc + f.total, 0);
    const chartData = visibles.map((f, idx) => ({
      etiqueta: `${idx + 1}. ${acortar(f.nombreCompleto, g ? 40 : 25)}`,
      nombreCompleto: f.nombreCompleto,
      total: f.total,
      totalLabel: f.total.toLocaleString('es-MX'),
    }));
    const altura = modoImpresion
      ? Math.max(150, chartData.length * (chartData.length > 6 ? 23 : 27) + 14)
      : Math.max(190, chartData.length * (g ? 46 : 36) + 20);

    return (
      <div
        data-pptx-chart="top10"
        onClick={puedeDesplegar ? () => setVerTodosTop10((v) => !v) : undefined}
        className={puedeDesplegar ? 'cursor-pointer' : undefined}
        title={puedeDesplegar ? (verTodosTop10 ? 'Clic para ver Top 5' : 'Clic para ver todos') : undefined}
      >
        <div style={{ height: altura }} className="w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 4, right: g ? 68 : 58, left: 4, bottom: 4 }}
              barCategoryGap={8}
            >
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
              <XAxis type="number" hide domain={[0, 'dataMax']} />
              <YAxis
                type="category"
                dataKey="etiqueta"
                interval={0}
                width={g ? 265 : 185}
                axisLine={false}
                tickLine={false}
                tick={<YAxisEtiquetaTick fontSize={g ? 12 : 11} />}
              />
              <Tooltip
                cursor={{ fill: '#f8fafc' }}
                contentStyle={TOOLTIP_STYLE}
                itemSorter={(item) => -Number(item.value ?? 0)}
                formatter={(val: unknown) => {
                  const num = Number(val ?? 0);
                  const pct = totalAcumulado > 0 ? ((num / totalAcumulado) * 100).toFixed(1) : '0.0';
                  return [`${num.toLocaleString('es-MX')} prs (${pct}%)`, 'Acumulado'];
                }}
                labelFormatter={(_label, payload) => payload?.[0]?.payload?.nombreCompleto || ''}
              />
              <Bar
                dataKey="total"
                radius={[0, 6, 6, 0]}
                barSize={g ? 22 : 16}
                minPointSize={3}
                background={{ fill: '#f1f5f9', radius: 6 }}
                isAnimationActive={false}
              >
                {chartData.map((_entry, idx) => (
                  <Cell key={`cell-top-${idx}`} fill={idx === 0 ? '#153e75' : '#1e4f9c'} />
                ))}
                <LabelList
                  dataKey="totalLabel"
                  position="right"
                  style={{ fontSize: g ? 12 : 11, fill: '#0f172a', fontWeight: 700 }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  };

  const renderDonde = (g: boolean) => (
    <div className={g ? 'space-y-4' : 'space-y-3'}>
      {ficha.desgloseCaptura.map((row) => {
        const esDeptoFiltrado = row.departamentoAuditorId === ficha.departamentoId;
        return (
          <div key={row.departamentoAuditorId} className="space-y-1.5">
            <div className={`flex items-center justify-between ${g ? 'text-base' : 'text-xs sm:text-[13px]'}`}>
              <span
                className={
                  esDeptoFiltrado ? 'font-bold text-[#16803c]' : 'font-semibold text-slate-700'
                }
              >
                {row.departamentoAuditor}
              </span>
              <span className="font-codigo tabular-nums text-slate-900">
                <strong>{row.cantidad.toLocaleString('es-MX')}</strong>{' '}
                <span className="text-slate-400">({row.porcentaje.toFixed(1)}%)</span>
              </span>
            </div>
            <div
              className={`${g ? 'h-2.5' : 'h-2'} w-full rounded-full bg-slate-200/70 overflow-hidden`}
            >
              <div
                className={`h-full rounded-full ${esDeptoFiltrado ? 'bg-[#16803c]' : 'bg-[#1e4f9c]'}`}
                style={{ width: `${Math.min(100, row.porcentaje)}%`, minWidth: row.cantidad > 0 ? 2 : 0 }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );

  const renderListaSemana = (g: boolean) => {
    const puedeDesplegar = !g && mostrarAccionesGrafica && dataBarrasTotales.length > 6;
    const visibles = g || modoImpresion || verTodosSemana || dataBarrasTotales.length <= 6 ? dataBarrasTotales : dataBarrasTotales.slice(0, 5);
    const totalSemana =
      ficha.kpis.defectosTotales > 0
        ? ficha.kpis.defectosTotales
        : dataBarrasTotales.reduce((acc, f) => acc + f.total, 0);
    const chartData = visibles.map((f, idx) => {
      const pct = totalSemana > 0 ? (f.total / totalSemana) * 100 : 0;
      return {
        etiqueta: `${idx + 1}. ${acortar(f.nombreCompleto, g ? 40 : 25)}`,
        nombreCompleto: f.nombreCompleto,
        total: f.total,
        pctLabel: `${f.total.toLocaleString('es-MX')} (${pct.toFixed(1)}%)`,
      };
    });
    const altura = modoImpresion
      ? Math.max(150, chartData.length * (chartData.length > 6 ? 23 : 27) + 14)
      : Math.max(190, chartData.length * (g ? 46 : 36) + 20);

    return (
      <div
        data-pptx-chart="semana"
        onClick={puedeDesplegar ? () => setVerTodosSemana((v) => !v) : undefined}
        className={puedeDesplegar ? 'cursor-pointer' : undefined}
        title={puedeDesplegar ? (verTodosSemana ? 'Clic para ver Top 5' : 'Clic para ver todos') : undefined}
      >
        <div style={{ height: altura }} className="w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 4, right: g ? 112 : 88, left: 4, bottom: 4 }}
              barCategoryGap={8}
            >
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
              <XAxis type="number" hide domain={[0, 'dataMax']} />
              <YAxis
                type="category"
                dataKey="etiqueta"
                interval={0}
                width={g ? 265 : 185}
                axisLine={false}
                tickLine={false}
                tick={<YAxisEtiquetaTick fontSize={g ? 12 : 11} />}
              />
              <Tooltip
                cursor={{ fill: '#f8fafc' }}
                contentStyle={TOOLTIP_STYLE}
                itemSorter={(item) => -Number(item.value ?? 0)}
                formatter={(val: unknown) => {
                  const num = Number(val ?? 0);
                  const pct = totalSemana > 0 ? ((num / totalSemana) * 100).toFixed(1) : '0.0';
                  return [`${num.toLocaleString('es-MX')} prs (${pct}%)`, 'Defectos'];
                }}
                labelFormatter={(_label, payload) => payload?.[0]?.payload?.nombreCompleto || ''}
              />
              <Bar
                dataKey="total"
                radius={[0, 6, 6, 0]}
                barSize={g ? 22 : 16}
                minPointSize={3}
                background={{ fill: '#f1f5f9', radius: 6 }}
                isAnimationActive={false}
              >
                {chartData.map((_entry, idx) => (
                  <Cell key={`cell-sem-${idx}`} fill={idx === 0 ? '#153e75' : '#1e4f9c'} />
                ))}
                <LabelList
                  dataKey="pctLabel"
                  position="right"
                  style={{ fontSize: g ? 12 : 11, fill: '#0f172a', fontWeight: 700 }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  };

  const renderListaAreas = (g: boolean) => {
    const puedeDesplegar = !g && mostrarAccionesGrafica && dataBarrasApiladas.length > 6;
    const visibles = g || modoImpresion || verTodosAreas || dataBarrasApiladas.length <= 6 ? dataBarrasApiladas : dataBarrasApiladas.slice(0, 5);
    const chartData = visibles.map((f, idx) => {
      const partes = areasPresentes
        .map((area, aIdx) => ({
          area,
          color: COLORES_AREA[aIdx % COLORES_AREA.length],
          cantidad: Number((f as Record<string, unknown>)[area] ?? 0),
        }))
        .filter((p) => p.cantidad > 0)
        .sort((a, b) => b.cantidad - a.cantidad);
      return {
        ...f,
        etiqueta: `${idx + 1}. ${acortar(f.nombreCompleto, g ? 35 : 21)}`,
        partes,
      };
    });
    const altura = modoImpresion
      ? Math.max(170, chartData.length * (chartData.length > 6 ? 23 : 27) + 34)
      : Math.max(215, chartData.length * (g ? 46 : 36) + 48);
    const anchoPartes = (row: (typeof chartData)[number]) =>
      row.partes.reduce(
        (acc, p) => acc + p.cantidad.toLocaleString('es-MX').length * (g ? 6.8 : 5.5) + (g ? 15 : 12),
        0,
      );
    const maxPartesWidth = Math.max(...chartData.map(anchoPartes), 24);
    const hayMultiArea = chartData.some((c) => c.partes.length > 1);
    const gapTotal = hayMultiArea ? (g ? 36 : 30) : 4;
    const rightAxisWidth = maxPartesWidth + gapTotal + 8;

    return (
      <div
        data-pptx-chart="areas"
        onClick={puedeDesplegar ? () => setVerTodosAreas((v) => !v) : undefined}
        className={puedeDesplegar ? 'cursor-pointer' : undefined}
        title={puedeDesplegar ? (verTodosAreas ? 'Clic para ver Top 5' : 'Clic para ver todos') : undefined}
      >
        <div style={{ height: altura }} className="w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 4, right: 6, left: 4, bottom: 4 }}
              barCategoryGap={8}
            >
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
              <XAxis type="number" hide domain={[0, 'dataMax']} />
              <YAxis
                yAxisId="left"
                type="category"
                dataKey="etiqueta"
                interval={0}
                width={g ? 235 : 155}
                axisLine={false}
                tickLine={false}
                tick={<YAxisEtiquetaTick fontSize={g ? 12 : 10.5} />}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                type="category"
                dataKey="etiqueta"
                interval={0}
                width={rightAxisWidth}
                axisLine={false}
                tickLine={false}
                tick={(props: { x?: number | string; y?: number | string; index?: number }) => {
                  const row = chartData[props.index ?? 0];
                  const xPos = Number(props.x ?? 0);
                  const yPos = Number(props.y ?? 0);
                  if (!row) return <g />;
                  let xCursor = 0;
                  const dividerX = maxPartesWidth + 4;
                  const totalColX = maxPartesWidth + gapTotal;
                  return (
                    <g transform={`translate(${xPos + 6}, ${yPos})`}>
                      {row.partes.map((p) => {
                        const txt = p.cantidad.toLocaleString('es-MX');
                        const itemX = xCursor;
                        xCursor += txt.length * (g ? 6.8 : 5.5) + (g ? 15 : 12);
                        return (
                          <g key={p.area} transform={`translate(${itemX}, 0)`}>
                            <circle cx={3} cy={0} r={g ? 3.5 : 3} fill={p.color} />
                            <text
                              x={8}
                              y={3.5}
                              fontSize={g ? 11.5 : 10}
                              fontWeight={600}
                              fill="#334155"
                            >
                              {txt}
                            </text>
                          </g>
                        );
                      })}
                      {row.partes.length > 1 && (
                        <>
                          <line
                            x1={dividerX}
                            y1={-6}
                            x2={dividerX}
                            y2={6}
                            stroke="#cbd5e1"
                            strokeWidth={1}
                          />
                          <text
                            x={totalColX}
                            y={3.5}
                            textAnchor="end"
                            fontSize={g ? 12 : 10.5}
                            fontWeight={800}
                            fill="#0f172a"
                          >
                            {row.total.toLocaleString('es-MX')}
                          </text>
                        </>
                      )}
                    </g>
                  );
                }}
              />
              <Tooltip
                cursor={{ fill: '#f1f5f9', opacity: 0.5 }}
                contentStyle={TOOLTIP_STYLE}
                itemSorter={(item) => -Number(item.value ?? 0)}
                formatter={(val: unknown, name: unknown, item: { payload?: { total?: number } }) => {
                  const num = Number(val ?? 0);
                  const total = Number(item?.payload?.total ?? 0);
                  const pct = total > 0 ? ((num / total) * 100).toFixed(1) : '0.0';
                  return [`${num.toLocaleString('es-MX')} prs (${pct}%)`, String(name ?? '')];
                }}
                labelFormatter={(_label, payload) => {
                  const row = payload?.[0]?.payload;
                  if (!row) return '';
                  return `${row.nombreCompleto} · Total: ${Number(row.total ?? 0).toLocaleString('es-MX')} prs`;
                }}
              />
              <Legend
                iconType="circle"
                iconSize={8}
                itemSorter={(item) => -(areasTotalesMap.get(String(item?.value ?? '')) ?? 0)}
                wrapperStyle={{ fontSize: g ? 12 : 10, paddingTop: 6 }}
              />
              {areasPresentes.map((area, idx) => (
                <Bar
                  key={area}
                  yAxisId="left"
                  dataKey={area}
                  stackId="a"
                  barSize={g ? 22 : 16}
                  isAnimationActive={false}
                  fill={COLORES_AREA[idx % COLORES_AREA.length]}
                  stroke="#ffffff"
                  strokeWidth={1}
                  background={idx === 0 ? { fill: '#f1f5f9', radius: 6 } : undefined}
                  radius={idx === areasPresentes.length - 1 ? [0, 6, 6, 0] : 0}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  };

  const encabezado = (
    <div className={`grid grid-cols-3 items-center gap-2 border-b border-slate-100 ${modoImpresion ? 'pb-2' : 'pb-4'}`}>
      <div className="flex items-center gap-2.5 flex-wrap justify-self-start">
        <h2 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 uppercase">
          {ficha.nombre}
        </h2>
        {ficha.esAcabadoPorLinea && (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
            Por línea
          </span>
        )}
      </div>
      <div className="flex justify-center">
        <img
          src="/img/01_Cuadra.png"
          alt="Cuadra"
          className="h-7 sm:h-8 w-auto object-contain"
        />
      </div>
      <span className="justify-self-end text-xl sm:text-2xl font-black tracking-tight text-slate-700 uppercase">
        {periodoLabel ?? `Semana ${ficha.kpis.semana} · ${ficha.kpis.anio}`}
      </span>
    </div>
  );

  const bloqueHoja1 = (
    <div className="grid grid-cols-12 gap-3 sm:gap-5 items-stretch print:flex-1 print:h-full">
      {/* Columna Izquierda (5 cols): 3 KPIs arriba + ¿Dónde se detectaron? en medio + Eficiencia abajo */}
      <div className="col-span-5 min-w-0 flex flex-col justify-between gap-3">
        {/* KPIs principales: Defectos Totales | Prod. Lograda | (Índice de Defectos si aplica) */}
        <div className={`grid ${mostrarIndice ? 'grid-cols-3' : 'grid-cols-2'} gap-2`}>
          <div className="rounded-xl border border-slate-200/90 bg-slate-50/50 px-3 py-2.5 flex flex-col justify-between min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 leading-tight">
              Defectos Totales
            </span>
            <span className="mt-1 text-lg sm:text-xl font-black font-codigo text-slate-900 tabular-nums">
              {ficha.kpis.defectosTotales.toLocaleString('es-MX')}
            </span>
          </div>

          <div className="rounded-xl border border-slate-200/90 bg-slate-50/50 px-3 py-2.5 flex flex-col justify-between min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 leading-tight">
              Prod. Lograda
            </span>
            <div className="mt-1">
              <p className="text-lg sm:text-xl font-black font-codigo text-slate-900 tabular-nums">
                {ficha.kpis.produccionLograda.toLocaleString('es-MX')}
              </p>
              {ficha.esAcabadoPorLinea && (
                <span className="text-[9px] text-slate-400 block">Total depto.</span>
              )}
            </div>
          </div>

          {mostrarIndice && (
            <div
              className={`rounded-xl border px-3 py-2.5 flex flex-col justify-between min-w-0 ${
                superaMeta
                  ? 'border-[#f3b8b8] bg-[#fdf0f0]'
                  : cumpleMeta
                    ? 'border-[#a9dcb9] bg-[#effaf2]'
                    : 'border-slate-200/90 bg-slate-50/50'
              }`}
            >
              <span
                className={`text-[10px] font-bold uppercase tracking-wider leading-tight ${
                  superaMeta
                    ? 'text-[#c62828]'
                    : cumpleMeta
                      ? 'text-[#16803c]'
                      : 'text-slate-500'
                }`}
              >
                Índice de Defectos
              </span>
              <div className="mt-1">
                <p
                  className={`text-lg sm:text-xl font-black font-codigo tabular-nums ${
                    superaMeta
                      ? 'text-[#c62828]'
                      : cumpleMeta
                        ? 'text-[#16803c]'
                        : 'text-slate-900'
                  }`}
                >
                  {ficha.kpis.indiceDefectosPct.toFixed(2)}%
                </p>
                {meta !== null && (
                  <span className="text-[10px] font-medium text-slate-500 block">
                    Meta: {meta.toFixed(2)}%
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Bloque medio: Defectos Totales | Otras áreas + ¿Dónde se detectaron? */}
        <div className="flex-1 rounded-xl border border-slate-200/90 bg-slate-50/40 p-3 sm:p-4 flex flex-col justify-start space-y-4">
          <div className="pb-2.5 border-b border-slate-200/80 grid grid-cols-2 divide-x divide-slate-200/80">
            <div className="pr-2.5 flex items-baseline justify-between gap-2 min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 leading-tight">
                Defectos Totales
              </span>
              <span className="text-lg sm:text-xl font-black font-codigo text-slate-900 tabular-nums shrink-0">
                {ficha.kpis.defectosTotales.toLocaleString('es-MX')}
              </span>
            </div>
            <div className="pl-2.5 flex items-baseline justify-between gap-2 min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 leading-tight">
                Defectos encontrados en otras áreas
              </span>
              <span className="text-lg sm:text-xl font-black font-codigo text-[#1e4f9c] tabular-nums shrink-0">
                {ficha.eficienciaInspector.defectosEnOtrasAreas.toLocaleString('es-MX')}
              </span>
            </div>
          </div>

          <div className="flex flex-col justify-start">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                ¿Dónde se detectaron?
              </h3>
              {ficha.desgloseCaptura.length > 0 && mostrarAccionesGrafica && (
                <div className="flex items-center gap-1.5">
                  <BotonExportarGrafica onClick={() => setExportarGrafica('donde')} />
                  <BotonExpandir onClick={() => setExpandido('donde')} />
                </div>
              )}
            </div>
            {ficha.desgloseCaptura.length === 0 ? (
              <p className="py-3 text-center text-xs text-slate-400">
                Sin defectos registrados en esta semana
              </p>
            ) : (
              renderDonde(false)
            )}
          </div>
        </div>

        {/* Bloque inferior: En otras áreas | Devoluciones | Eficiencia (solo si aplica) */}
        {mostrarEficiencia && (
          <div className="rounded-xl border border-slate-200/90 bg-slate-50/40 p-3 space-y-2">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Eficiencia ({ficha.nombre})
            </span>
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-lg border border-slate-200/80 bg-white px-2.5 py-2 text-center">
                <span className="block text-[9px] font-bold uppercase tracking-wider text-slate-500 leading-tight">
                  En otras áreas
                </span>
                <span className="mt-1 block text-base sm:text-lg font-black font-codigo text-[#1e4f9c] tabular-nums">
                  {ficha.eficienciaInspector.defectosEnOtrasAreas.toLocaleString('es-MX')}
                </span>
              </div>
              <div className="rounded-lg border border-slate-200/80 bg-white px-2.5 py-2 text-center">
                <span className="block text-[9px] font-bold uppercase tracking-wider text-slate-500 leading-tight">
                  Devoluciones
                </span>
                <span className="mt-1 block text-base sm:text-lg font-black font-codigo text-slate-900 tabular-nums">
                  {ficha.eficienciaInspector.devoluciones.toLocaleString('es-MX')}
                </span>
              </div>
              <div className="rounded-lg border border-slate-200/80 bg-white px-2.5 py-2 text-center">
                <span className="block text-[9px] font-bold uppercase tracking-wider text-slate-500 leading-tight">
                  Eficiencia
                </span>
                <span className="mt-1 block text-base sm:text-lg font-black font-codigo text-slate-900 tabular-nums">
                  {ficha.eficienciaInspector.porcentajeEficiencia.toFixed(2)}%
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Columna Derecha (7 cols): Defectos de la Semana arriba + Por Área de Captura abajo */}
      <div className="col-span-7 min-w-0 flex flex-col gap-3">
        <div className="min-w-0 overflow-hidden rounded-xl border border-slate-200/90 p-3 sm:p-4 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Defectos de la Semana
            </h3>
            <div className="flex items-center gap-1.5">
              {mostrarAccionesGrafica && (
                <BotonTopToggle
                  verTodos={verTodosSemana}
                  total={dataBarrasTotales.length}
                  onToggle={() => setVerTodosSemana((v) => !v)}
                />
              )}
              {dataBarrasTotales.length > 0 && mostrarAccionesGrafica && (
                <>
                  <BotonExportarGrafica onClick={() => setExportarGrafica('semana')} />
                  <BotonExpandir onClick={() => setExpandido('semana')} />
                </>
              )}
            </div>
          </div>
          {dataBarrasTotales.length === 0 ? (
            <div className="h-24 flex items-center justify-center text-xs text-slate-400">
              Sin defectos en esta semana
            </div>
          ) : (
            renderListaSemana(false)
          )}
        </div>

        <div className="min-w-0 overflow-hidden rounded-xl border border-slate-200/90 p-3 sm:p-4 flex flex-col flex-1">
          <div className="flex items-center justify-between gap-2 mb-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Por Área de Captura
            </h3>
            <div className="flex items-center gap-1.5">
              {mostrarAccionesGrafica && (
                <BotonTopToggle
                  verTodos={verTodosAreas}
                  total={dataBarrasApiladas.length}
                  onToggle={() => setVerTodosAreas((v) => !v)}
                />
              )}
              {dataBarrasApiladas.length > 0 && mostrarAccionesGrafica && (
                <>
                  <BotonExportarGrafica onClick={() => setExportarGrafica('areas')} />
                  <BotonExpandir onClick={() => setExpandido('areas')} />
                </>
              )}
            </div>
          </div>
          {dataBarrasApiladas.length === 0 ? (
            <div className="h-24 flex items-center justify-center text-xs text-slate-400">
              Sin datos para desglosar
            </div>
          ) : (
            renderListaAreas(false)
          )}
        </div>
      </div>
    </div>
  );

  const bloqueHoja2 = (
      <div className={`grid ${mostrarTendencia ? 'grid-cols-2' : 'grid-cols-1'} gap-3 sm:gap-5 print:flex-1 print:h-full`}>
        {mostrarTendencia && (
          <div className="min-w-0 overflow-hidden rounded-xl border border-slate-200/90 p-3 sm:p-4 flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Tendencia Semanal de Calidad ({ficha.nombre})
              </h3>
              {mostrarAccionesGrafica && (
                <div className="flex items-center gap-1.5">
                  <BotonExportarGrafica onClick={() => setExportarGrafica('tendencia')} />
                  <BotonExpandir onClick={() => setExpandido('tendencia')} />
                </div>
              )}
            </div>
            <div className="flex-1 min-h-56 w-full" data-pptx-chart="tendencia">{renderTendencia(false)}</div>
          </div>
        )}

        <div className="min-w-0 overflow-hidden rounded-xl border border-slate-200/90 p-3 sm:p-4 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Top 10 Defectos Acumulados ({ficha.kpis.anio})
            </h3>
            <div className="flex items-center gap-1.5">
              <BotonTopToggle
                verTodos={verTodosTop10}
                total={dataTop10Anual.length}
                onToggle={() => setVerTodosTop10((v) => !v)}
              />
              {dataTop10Anual.length > 0 && mostrarAccionesGrafica && (
                <>
                  <BotonExportarGrafica onClick={() => setExportarGrafica('top10')} />
                  <BotonExpandir onClick={() => setExpandido('top10')} />
                </>
              )}
            </div>
          </div>
          {dataTop10Anual.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400">
              Sin defectos acumulados en el año
            </div>
          ) : (
            renderTop10(false)
          )}
        </div>
      </div>
  );

  const modales = (
    <>
      <Modal isOpen={expandido === 'tendencia'} onClose={() => setExpandido(null)} size="5xl">
        <ModalHeader onClose={() => setExpandido(null)}>
          <h2 className="text-lg font-bold text-slate-800 pr-10">
            Tendencia Semanal de Calidad ({ficha.nombre})
          </h2>
        </ModalHeader>
        <ModalBody>
          <div className="h-[60vh] w-full">{renderTendencia(true, '-modal')}</div>
        </ModalBody>
      </Modal>

      <Modal isOpen={expandido === 'top10'} onClose={() => setExpandido(null)} size="5xl">
        <ModalHeader onClose={() => setExpandido(null)}>
          <h2 className="text-lg font-bold text-slate-800 pr-10">
            Top 10 Defectos Acumulados ({ficha.kpis.anio})
          </h2>
        </ModalHeader>
        <ModalBody>{renderTop10(true)}</ModalBody>
      </Modal>

      <Modal isOpen={expandido === 'donde'} onClose={() => setExpandido(null)} size="2xl">
        <ModalHeader onClose={() => setExpandido(null)}>
          <h2 className="text-lg font-bold text-slate-800 pr-10">¿Dónde se detectaron? · {ficha.nombre}</h2>
        </ModalHeader>
        <ModalBody>{renderDonde(true)}</ModalBody>
      </Modal>

      <Modal isOpen={expandido === 'semana'} onClose={() => setExpandido(null)} size="4xl">
        <ModalHeader onClose={() => setExpandido(null)}>
          <h2 className="text-lg font-bold text-slate-800 pr-10">
            Defectos de la Semana · {ficha.nombre}
          </h2>
        </ModalHeader>
        <ModalBody>{renderListaSemana(true)}</ModalBody>
      </Modal>

      <Modal isOpen={expandido === 'areas'} onClose={() => setExpandido(null)} size="5xl">
        <ModalHeader onClose={() => setExpandido(null)}>
          <h2 className="text-lg font-bold text-slate-800 pr-10">
            Por Área de Captura · {ficha.nombre}
          </h2>
        </ModalHeader>
        <ModalBody>{renderListaAreas(true)}</ModalBody>
      </Modal>

      {mostrarAccionesGrafica && exportarGrafica && (
        <KpiExportarGraficaModal
          isOpen={true}
          onClose={() => setExportarGrafica(null)}
          encabezadoIzquierda={ficha.nombre}
          tituloGrafica={
            exportarGrafica === 'tendencia'
              ? `TENDENCIA SEMANAL DE CALIDAD (${ficha.nombre})`
              : exportarGrafica === 'top10'
                ? `TOP 10 DEFECTOS ACUMULADOS (${ficha.kpis.anio})`
                : exportarGrafica === 'donde'
                  ? '¿DÓNDE SE DETECTARON?'
                  : exportarGrafica === 'semana'
                    ? 'DEFECTOS DE LA SEMANA'
                    : 'POR ÁREA DE CAPTURA'
          }
          semanaIso={ficha.kpis.semana}
          anioIso={ficha.kpis.anio}
        >
          {(esImpresion) =>
            exportarGrafica === 'tendencia' ? (
              <div className={esImpresion ? 'h-[172mm] w-full' : 'h-[445px] w-full'}>
                {renderTendencia(true, esImpresion ? '-print' : '-export')}
              </div>
            ) : exportarGrafica === 'top10' ? (
              <div className="flex-1 min-h-0 w-full overflow-hidden">{renderTop10(true)}</div>
            ) : exportarGrafica === 'donde' ? (
              <div className="flex-1 min-h-0 w-full overflow-hidden">{renderDonde(true)}</div>
            ) : exportarGrafica === 'semana' ? (
              <div className="flex-1 min-h-0 w-full overflow-hidden">{renderListaSemana(true)}</div>
            ) : (
              <div className="flex-1 min-h-0 w-full overflow-hidden">{renderListaAreas(true)}</div>
            )
          }
        </KpiExportarGraficaModal>
      )}
    </>
  );

  if (vista === 'hoja1') {
    return (
      <article className={`bg-white rounded-2xl border border-border shadow-xs p-5 sm:p-6 space-y-5 break-inside-avoid print:min-h-[188mm] print:flex print:flex-col print:justify-between print:break-inside-avoid print:break-after-page print:shadow-none print:border-slate-300 print:p-3 print:space-y-2.5 ${className}`.trim()}>
        {encabezado}
        <div className="flex-1 min-h-0 flex flex-col justify-center print:justify-stretch">{bloqueHoja1}</div>
        {modales}
      </article>
    );
  }

  if (vista === 'hoja2') {
    return (
      <article className="bg-white rounded-2xl border border-border shadow-xs p-5 sm:p-6 space-y-5 break-inside-avoid print:break-inside-avoid print:break-after-page print:shadow-none print:border-slate-300 print:p-4 print:space-y-3">
        {encabezado}
        {bloqueHoja2}
        {modales}
      </article>
    );
  }

  if (modoImpresion) {
    return (
      <>
        <article className="bg-white rounded-2xl border border-slate-300 p-4 space-y-3 break-inside-avoid break-after-page">
          {encabezado}
          {bloqueHoja1}
        </article>
        <article className="bg-white rounded-2xl border border-slate-300 p-4 space-y-3 break-inside-avoid break-after-page">
          {encabezado}
          {bloqueHoja2}
        </article>
      </>
    );
  }

  return (
    <article className="bg-white rounded-2xl border border-border shadow-xs p-5 sm:p-6 space-y-6 print:break-after-page print:shadow-none print:border-slate-300">
      {encabezado}
      {bloqueHoja1}
      {bloqueHoja2}
      {modales}
    </article>
  );
}

function YAxisEtiquetaTick({
  x,
  y,
  payload,
  fontSize,
}: {
  x?: number | string;
  y?: number | string;
  payload?: { value?: string };
  fontSize: number;
}) {
  return (
    <text
      x={Number(x ?? 0) - 6}
      y={Number(y ?? 0)}
      dy={4}
      textAnchor="end"
      fill="#334155"
      fontSize={fontSize}
      fontWeight={500}
    >
      {payload?.value ?? ''}
    </text>
  );
}

function BotonTopToggle({
  verTodos,
  total,
  onToggle,
}: {
  verTodos: boolean;
  total: number;
  onToggle: () => void;
}) {
  if (total <= 6) return null;
  return (
    <button
      type="button"
      onClick={onToggle}
      className="print:hidden inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
    >
      {verTodos ? 'Ver Top 5' : `Ver todos (${total})`}
      <Icon name={verTodos ? 'expand_less' : 'expand_more'} size="14px" />
    </button>
  );
}

function BotonExpandir({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Expandir gráfica"
      title="Expandir"
      className="print:hidden inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300 transition-colors"
    >
      <Icon name="open_in_full" size="15px" weight={500} />
    </button>
  );
}


