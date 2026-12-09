import { useId, useState } from 'react';
import { Icon } from '@/components/ui/icon';
import { Modal, ModalBody, ModalHeader } from '@/components/ui/modal';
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
import type { KpiFichaDepartamento } from '../types/kpis.types';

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
}

export function KpiFichaDepartamentoCard({ ficha }: KpiFichaDepartamentoCardProps) {
  const gradId = `tend-${useId().replace(/:/g, '')}`;
  const [expandido, setExpandido] = useState<'tendencia' | 'top10' | 'donde' | 'semana' | 'areas' | null>(null);
  const areasPresentes = Array.from(
    new Set(
      ficha.topDefectosApilados.flatMap((d) => Object.keys(d.desglosePorArea)),
    ),
  );

  const dataBarrasTotales = ficha.topDefectosSemana.slice(0, 10).map((d) => ({
    nombre: acortar(d.defecto, 34),
    nombreCompleto: d.defecto,
    total: d.totalPares,
  }));

  const dataBarrasApiladas = ficha.topDefectosApilados.slice(0, 10).map((d) => ({
    nombre: acortar(d.defecto, 34),
    nombreCompleto: d.defecto,
    ...d.desglosePorArea,
  }));

  const dataTendencia = ficha.tendenciaSemanal.map((p) => ({
    semana: `SEM ${p.semanaIso}`,
    porcentaje: p.porcentaje,
    defectos: p.defectos,
    produccion: p.produccion,
  }));

  const dataTop10Anual = ficha.top10Anual.map((d) => ({
    nombre: acortar(d.defecto, 22),
    nombreCompleto: d.defecto,
    total: d.totalPares,
  }));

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
  const strokeTendencia =
    meta === null
      ? COLOR_NEUTRO
      : minTendencia > meta
        ? COLOR_FUERA
        : maxTendencia <= meta
          ? COLOR_DENTRO
          : `url(#${strokeId})`;

  const renderTendencia = (g: boolean) => (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={dataTendencia} margin={{ top: 26, right: 24, left: -8, bottom: 4 }}>
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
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
            <linearGradient id={strokeId} x1="0" y1="0" x2="0" y2="1">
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
          type="monotone"
          dataKey="porcentaje"
          stroke={strokeTendencia}
          strokeWidth={3}
          fill={`url(#${gradId})`}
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

  const renderTop10 = (g: boolean) => {
    const maximo = Math.max(...dataTop10Anual.map((f) => f.total), 1);
    return (
      <div className={g ? 'space-y-5' : 'space-y-2'}>
        {dataTop10Anual.map((fila, idx) => {
          const esTop1 = idx === 0;
          return (
          <div
            key={`${fila.nombreCompleto}-${idx}`}
            className={`space-y-1 ${esTop1 ? 'rounded-lg bg-slate-100/90 px-2.5 py-1.5 -mx-2.5' : ''}`}
          >
            <div className="flex items-baseline justify-between gap-3">
              <span
                className={`min-w-0 ${esTop1 ? 'font-bold text-slate-950' : 'font-medium text-slate-600'} ${g ? 'text-base' : 'text-xs truncate'}`}
                title={fila.nombreCompleto}
              >
                <span className={`font-codigo mr-1.5 ${esTop1 ? 'font-bold text-[#1e4f9c]' : 'text-slate-400'}`}>{idx + 1}.</span>
                {fila.nombreCompleto}
              </span>
              <span
                className={`font-black font-codigo text-slate-900 tabular-nums whitespace-nowrap ${g ? 'text-lg' : 'text-xs'}`}
              >
                {fila.total.toLocaleString('es-MX')}
              </span>
            </div>
            <div
              className={`${g ? 'h-2.5' : 'h-1.5'} w-full rounded-full ${esTop1 ? 'bg-slate-200/80' : 'bg-slate-100'} overflow-hidden`}
            >
              <div
                className="h-full rounded-full bg-[#1e4f9c]"
                style={{ width: `${Math.max((fila.total / maximo) * 100, 1.5)}%` }}
              />
            </div>
          </div>
          );
        })}
      </div>
    );
  };

  const renderDonde = (g: boolean) => (
    <div className={g ? 'space-y-4' : 'space-y-2'}>
      {ficha.desgloseCaptura.map((row) => {
        const esDeptoFiltrado = row.departamentoAuditorId === ficha.departamentoId;
        return (
          <div key={row.departamentoAuditorId} className="space-y-1">
            <div className={`flex items-center justify-between ${g ? 'text-base' : 'text-xs'}`}>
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
              className={`${g ? 'h-2.5' : 'h-1.5'} w-full rounded-full bg-slate-200/70 overflow-hidden`}
            >
              <div
                className={`h-full rounded-full ${esDeptoFiltrado ? 'bg-[#16803c]' : 'bg-[#1e4f9c]'}`}
                style={{ width: `${Math.min(100, row.porcentaje)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );

  const renderListaSemana = (g: boolean) => {
    const totalSemana = dataBarrasTotales.reduce((acc, f) => acc + f.total, 0);
    return (
      <div className={g ? 'space-y-5' : 'space-y-2.5'}>
        {dataBarrasTotales.map((fila, idx) => {
          const pct = totalSemana > 0 ? (fila.total / totalSemana) * 100 : 0;
          const esTop1 = idx === 0;
          return (
            <div
              key={fila.nombreCompleto}
              className={`space-y-1 ${esTop1 ? 'rounded-lg bg-slate-100/90 px-2.5 py-1.5 -mx-2.5' : ''}`}
            >
              <div className="flex items-baseline justify-between gap-3">
                <span
                  className={`min-w-0 ${esTop1 ? 'font-bold text-slate-950' : 'font-medium text-slate-600'} ${g ? 'text-base' : 'text-xs truncate'}`}
                  title={fila.nombreCompleto}
                >
                  <span className={`font-codigo mr-1.5 ${esTop1 ? 'font-bold text-[#1e4f9c]' : 'text-slate-400'}`}>{idx + 1}.</span>
                  {fila.nombreCompleto}
                </span>
                <span
                  className={`font-black font-codigo text-slate-900 tabular-nums whitespace-nowrap ${g ? 'text-lg' : 'text-xs'}`}
                >
                  {fila.total.toLocaleString('es-MX')}{' '}
                  <span
                    className={`font-medium text-slate-400 ${g ? 'text-sm' : 'text-[10px]'}`}
                  >
                    ({pct.toFixed(1)}%)
                  </span>
                </span>
              </div>
              <div
                className={`${g ? 'h-2.5' : 'h-1.5'} w-full rounded-full bg-slate-100 overflow-hidden`}
              >
                <div
                  className="h-full rounded-full bg-[#1e4f9c]"
                  style={{ width: `${Math.max(pct, 1.5)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const renderListaAreas = (g: boolean) => (
    <div className={g ? 'space-y-5' : 'space-y-2.5'}>
      {dataBarrasApiladas.map((fila, filaIdx) => {
        const esTop1 = filaIdx === 0;
        const partes = areasPresentes
          .map((area, idx) => ({
            area,
            color: COLORES_AREA[idx % COLORES_AREA.length],
            cantidad: Number((fila as Record<string, unknown>)[area] ?? 0),
          }))
          .filter((p) => p.cantidad > 0)
          .sort((a, b) => b.cantidad - a.cantidad);
        const total = partes.reduce((acc, p) => acc + p.cantidad, 0);
        return (
          <div
            key={fila.nombreCompleto}
            className={`space-y-1 ${esTop1 ? 'rounded-lg bg-slate-100/90 px-2.5 py-1.5 -mx-2.5' : ''}`}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
              <span
                className={`min-w-0 grow basis-40 ${esTop1 ? 'font-bold text-slate-950' : 'font-medium text-slate-600'} ${g ? 'text-base' : 'text-xs truncate'}`}
                title={fila.nombreCompleto}
              >
                {fila.nombreCompleto}
              </span>
              <div className="flex shrink-0 items-baseline gap-x-2.5">
                {partes.map((p) => (
                  <span
                    key={p.area}
                    className={`inline-flex items-center gap-1 text-slate-600 ${g ? 'text-sm' : 'text-[10px]'}`}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: p.color }}
                    />
                    {p.area}
                    <strong className="font-codigo tabular-nums text-slate-900">
                      {p.cantidad.toLocaleString('es-MX')}
                    </strong>
                    {partes.length > 1 && (
                      <span className="text-slate-400">({((p.cantidad / total) * 100).toFixed(1)}%)</span>
                    )}
                  </span>
                ))}
                {partes.length > 1 && (
                  <span
                    className={`border-l border-slate-200 pl-2.5 font-black font-codigo text-slate-900 tabular-nums ${g ? 'text-lg' : 'text-xs'}`}
                  >
                    {total.toLocaleString('es-MX')}
                  </span>
                )}
              </div>
            </div>
            <div
              className={`flex ${g ? 'h-2.5' : 'h-1.5'} w-full gap-0.5 rounded-full overflow-hidden bg-slate-100`}
            >
              {partes.map((p) => (
                <div
                  key={p.area}
                  className="h-full rounded-full"
                  title={`${p.area}: ${p.cantidad}`}
                  style={{ flexGrow: p.cantidad, flexBasis: 0, minWidth: 6, backgroundColor: p.color }}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <article className="bg-white rounded-2xl border border-border shadow-xs p-5 sm:p-6 space-y-6 print:break-after-page print:shadow-none print:border-slate-300">
      {/* Encabezado limpio */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-3 flex-wrap">
          <h2 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 uppercase">
            {ficha.nombre}
          </h2>
          {ficha.esAcabadoPorLinea && (
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
              Por línea
            </span>
          )}
        </div>
        <span className="text-xl sm:text-2xl font-black tracking-tight text-slate-700 uppercase">
          Semana {ficha.kpis.semana} · {ficha.kpis.anio}
        </span>
      </div>

      {/* Bloque superior: Izquierda 2 + 2 + 1 (Eficiencia) compactas del mismo alto que Derecha (¿Dónde se detectaron?) */}
      <div className="grid grid-cols-12 gap-3 sm:gap-5 items-stretch">
        {/* Columna Izquierda (6 cols): 2 + 2 + 1 (Eficiencia) */}
        <div className="col-span-6 min-w-0 grid grid-cols-2 gap-2 sm:gap-2.5 content-between">
          {/* Card 1: Defectos Totales (248 | Otras áreas 20) */}
          <div className="rounded-xl border border-slate-200/90 bg-slate-50/50 px-3.5 py-2.5 flex flex-col justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Defectos Totales
            </span>
            <div className="mt-1 flex items-baseline gap-2 flex-wrap">
              <span className="text-xl sm:text-2xl font-black font-codigo text-slate-900 tabular-nums">
                {ficha.kpis.defectosTotales.toLocaleString('es-MX')}
              </span>
              <span className="text-slate-300 font-light">|</span>
              <span className="text-[11px] sm:text-xs font-semibold text-slate-500">
                Encontrado en otras áreas{' '}
                <strong className="font-codigo font-bold text-base sm:text-lg text-[#1e4f9c] tabular-nums">
                  {ficha.eficienciaInspector.defectosEnOtrasAreas.toLocaleString('es-MX')}
                </strong>
              </span>
            </div>
          </div>

          {/* Card 2: Índice de Defectos */}
          <div
            className={`rounded-xl border px-3.5 py-2.5 flex flex-col justify-between ${
              superaMeta
                ? 'border-[#f3b8b8] bg-[#fdf0f0]'
                : cumpleMeta
                  ? 'border-[#a9dcb9] bg-[#effaf2]'
                  : 'border-slate-200/90 bg-slate-50/50'
            }`}
          >
            <span
              className={`text-[11px] font-bold uppercase tracking-wider ${
                superaMeta
                  ? 'text-[#c62828]'
                  : cumpleMeta
                    ? 'text-[#16803c]'
                    : 'text-slate-500'
              }`}
            >
              Índice de Defectos
            </span>
            <div className="mt-1 flex items-baseline justify-between gap-2 flex-wrap">
              <p
                className={`text-xl sm:text-2xl font-black font-codigo tabular-nums ${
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
                <span className="text-[11px] font-medium text-slate-500">
                  Meta: {meta.toFixed(2)}%
                </span>
              )}
            </div>
          </div>

          {/* Card 3: Prod. Lograda */}
          <div className="rounded-xl border border-slate-200/90 bg-slate-50/50 px-3.5 py-2.5 flex flex-col justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Prod. Lograda
            </span>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <p className="text-xl sm:text-2xl font-black font-codigo text-slate-900 tabular-nums">
                {ficha.kpis.produccionLograda.toLocaleString('es-MX')}
              </p>
              {ficha.esAcabadoPorLinea && (
                <span className="text-[10px] text-slate-400">
                  Total depto.
                </span>
              )}
            </div>
          </div>

          {/* Card 4: Devoluciones */}
          <div className="rounded-xl border border-slate-200/90 bg-slate-50/50 px-3.5 py-2.5 flex flex-col justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Devoluciones
            </span>
            <p className="text-xl sm:text-2xl font-black font-codigo text-slate-900 mt-1 tabular-nums">
              {ficha.eficienciaInspector.devoluciones.toLocaleString('es-MX')}
            </p>
          </div>

          {/* Card 5 (1 completa abajo): Eficiencia */}
          <div className="col-span-2 rounded-xl border border-slate-200/90 bg-slate-50/50 px-4 py-2.5 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Eficiencia
            </span>
            <span className="text-xl sm:text-2xl font-black font-codigo text-slate-900 tabular-nums">
              {ficha.eficienciaInspector.porcentajeEficiencia.toFixed(2)}%
            </span>
          </div>
        </div>

        {/* Columna Derecha (6 cols): Defectos Totales + Otras áreas + ¿Dónde se detectaron? */}
        <div className="col-span-6 min-w-0 rounded-xl border border-slate-200/90 bg-slate-50/40 p-3 sm:p-4 flex flex-col justify-between space-y-3">
          <div className="pb-2.5 border-b border-slate-200/80">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Defectos Totales
              </span>
              <span className="text-xl sm:text-2xl font-black font-codigo text-slate-900 tabular-nums">
                {ficha.kpis.defectosTotales.toLocaleString('es-MX')}
              </span>
            </div>
            <div className="flex items-center justify-between mt-0.5 text-xs">
              <span className="font-medium text-slate-500">
                Defectos encontrados en otras áreas
              </span>
              <span className="font-codigo font-bold text-[#1e4f9c] tabular-nums">
                {ficha.eficienciaInspector.defectosEnOtrasAreas.toLocaleString('es-MX')}
              </span>
            </div>
          </div>

          <div className="flex-1 flex flex-col justify-center">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                ¿Dónde se detectaron?
              </h3>
              {ficha.desgloseCaptura.length > 0 && (
                <BotonExpandir onClick={() => setExpandido('donde')} />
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
      </div>

      {/* Bloque de Gráficas 1 (2 en 2): Defectos de la Semana + Por Área de Captura */}
      <div className="grid grid-cols-2 gap-3 sm:gap-5">
        <div className="min-w-0 rounded-xl border border-slate-200/90 p-3 sm:p-4 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Defectos de la Semana
            </h3>
            {dataBarrasTotales.length > 0 && (
              <BotonExpandir onClick={() => setExpandido('semana')} />
            )}
          </div>
          {dataBarrasTotales.length === 0 ? (
            <div className="h-24 flex items-center justify-center text-xs text-slate-400">
              Sin defectos en esta semana
            </div>
          ) : (
            renderListaSemana(false)
          )}
        </div>

        <div className="min-w-0 rounded-xl border border-slate-200/90 p-3 sm:p-4 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Por Área de Captura
            </h3>
            {dataBarrasApiladas.length > 0 && (
              <BotonExpandir onClick={() => setExpandido('areas')} />
            )}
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

      {/* Fila 3: Tendencia Semanal + Top 10 Acumulado (expandibles en modal) */}
      <div className="grid grid-cols-2 gap-3 sm:gap-5">
        <div className="min-w-0 rounded-xl border border-slate-200/90 p-3 sm:p-4 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Tendencia Semanal de Calidad ({ficha.nombre})
            </h3>
            <BotonExpandir onClick={() => setExpandido('tendencia')} />
          </div>
          <div className="flex-1 min-h-56 w-full">{renderTendencia(false)}</div>
        </div>

        <div className="min-w-0 rounded-xl border border-slate-200/90 p-3 sm:p-4 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Top 10 Defectos Acumulados ({ficha.kpis.anio})
            </h3>
            {dataTop10Anual.length > 0 && (
              <BotonExpandir onClick={() => setExpandido('top10')} />
            )}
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

      <Modal isOpen={expandido === 'tendencia'} onClose={() => setExpandido(null)} size="5xl">
        <ModalHeader onClose={() => setExpandido(null)}>
          <h2 className="text-lg font-bold text-slate-800 pr-10">
            Tendencia Semanal de Calidad ({ficha.nombre})
          </h2>
        </ModalHeader>
        <ModalBody>
          <div className="h-[60vh] w-full">{renderTendencia(true)}</div>
        </ModalBody>
      </Modal>

      <Modal isOpen={expandido === 'top10'} onClose={() => setExpandido(null)} size="5xl">
        <ModalHeader onClose={() => setExpandido(null)}>
          <h2 className="text-lg font-bold text-slate-800 pr-10">
            Top 10 Defectos Acumulados ({ficha.kpis.anio})
          </h2>
        </ModalHeader>
        <ModalBody>
          {renderTop10(true)}
        </ModalBody>
      </Modal>

      <Modal isOpen={expandido === 'donde'} onClose={() => setExpandido(null)} size="2xl">
        <ModalHeader onClose={() => setExpandido(null)}>
          <h2 className="text-lg font-bold text-slate-800 pr-10">¿Dónde se detectaron? · {ficha.nombre}</h2>
        </ModalHeader>
        <ModalBody>{renderDonde(true)}</ModalBody>
      </Modal>

      <Modal isOpen={expandido === 'semana'} onClose={() => setExpandido(null)} size="4xl">
        <ModalHeader onClose={() => setExpandido(null)}>
          <h2 className="text-lg font-bold text-slate-800 pr-10">Defectos de la Semana · {ficha.nombre}</h2>
        </ModalHeader>
        <ModalBody>{renderListaSemana(true)}</ModalBody>
      </Modal>

      <Modal isOpen={expandido === 'areas'} onClose={() => setExpandido(null)} size="5xl">
        <ModalHeader onClose={() => setExpandido(null)}>
          <h2 className="text-lg font-bold text-slate-800 pr-10">Por Área de Captura · {ficha.nombre}</h2>
        </ModalHeader>
        <ModalBody>{renderListaAreas(true)}</ModalBody>
      </Modal>
    </article>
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


