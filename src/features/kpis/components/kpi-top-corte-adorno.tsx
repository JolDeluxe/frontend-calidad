import { useMemo, useState } from 'react';
import { Icon } from '@/components/ui/icon';
import {
  Bar,
  BarChart,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Modal, ModalBody, ModalHeader } from '@/components/ui/modal';
import type { KpiTopCorteAdornoItem } from '../types/kpis.types';
import { BotonExportarGrafica, KpiExportarGraficaModal } from './kpi-exportar-grafica-modal';

interface KpiTopCorteAdornoProps {
  datos: KpiTopCorteAdornoItem[];
  semanaIso: number;
  anioIso: number;
  modoImpresion?: boolean;
  alturaClass?: string;
  className?: string;
}

const COLOR_AZUL_BARRA = '#005a9c';

function envolverTextoCompleto(texto: string, maxPorLinea = 28): string[] {
  const palabras = (texto || '').trim().split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return [''];
  const lineas: string[] = [];
  let actual = '';

  for (const palabra of palabras) {
    if (!actual) {
      actual = palabra;
    } else if ((actual + ' ' + palabra).length <= maxPorLinea) {
      actual += ' ' + palabra;
    } else {
      lineas.push(actual);
      actual = palabra;
    }
  }
  if (actual) lineas.push(actual);
  return lineas;
}

interface CustomTickProps {
  x?: number;
  y?: number;
  payload?: { value: string };
  itemMap: Map<string, KpiTopCorteAdornoItem>;
  alturaTextoVertical: number;
  compacto: boolean;
}

function acortarDepto(nombre: string): string {
  const up = (nombre || '').trim().toUpperCase();
  if (up === 'PESPUNTE OPERATIVO') return 'PESPUNTE';
  if (up === 'BORDADO Y LASER' || up === 'BORDADO Y LÁSER') return 'BORDADO';
  return up;
}

function CustomVerticalXAxisTick({
  x = 0,
  y = 0,
  payload,
  itemMap,
  alturaTextoVertical,
  compacto,
}: CustomTickProps) {
  const item = payload?.value ? itemMap.get(payload.value) : undefined;
  if (!item) return null;

  const lineas = envolverTextoCompleto(item.nombre, 20);
  const lineStep = compacto ? 11.5 : 12.5;
  const totalWidth = (lineas.length - 1) * lineStep;
  const startOffset = -totalWidth / 2;

  return (
    <g transform={`translate(${x},${y})`}>
      {/* Nombre completo del defecto en vertical, envuelto en múltiples líneas si es largo */}
      <g transform="translate(0, 10) rotate(-90)">
        {lineas.map((linea, idx) => (
          <text
            key={idx}
            x={0}
            y={startOffset + idx * lineStep}
            textAnchor="end"
            dominantBaseline="central"
            fill="#1e293b"
            fontSize={compacto ? 10.5 : 11.5}
            fontWeight={500}
          >
            {linea}
          </text>
        ))}
      </g>

      {/* Departamento en horizontal debajo del defecto */}
      <text
        x={0}
        y={alturaTextoVertical + 14}
        textAnchor="middle"
        fill="#64748b"
        fontSize={compacto ? 9 : 10}
        fontWeight={700}
      >
        {acortarDepto(item.departamentoNombre)}
      </text>
    </g>
  );
}

export function KpiTopCorteAdornoCard({
  datos,
  semanaIso,
  anioIso,
  modoImpresion = false,
  alturaClass,
  className = '',
}: KpiTopCorteAdornoProps) {
  const [expandido, setExpandido] = useState(false);
  const [exportarPdfOpen, setExportarPdfOpen] = useState(false);

  const chartData = useMemo(
    () =>
      [...datos]
        .sort((a, b) => b.pares - a.pares)
        .slice(0, 10)
        .map((d, idx) => ({
          ...d,
          uid: `${idx}:${d.departamentoId}:${d.defectoId}`,
          etiquetaBar: d.pares.toLocaleString('es-MX'),
        })),
    [datos]
  );

  const itemMap = useMemo(() => {
    const m = new Map<string, KpiTopCorteAdornoItem>();
    for (const d of chartData) m.set(d.uid, d);
    return m;
  }, [chartData]);

  const alturaTextoVertical = useMemo(() => {
    const maxLineaLen = chartData.reduce((max, it) => {
      const lineas = envolverTextoCompleto(it.nombre, 20);
      const localMax = lineas.reduce((m, l) => Math.max(m, l.length), 0);
      return Math.max(max, localMax);
    }, 10);
    return Math.max(110, Math.ceil(maxLineaLen * 6.8) + 16);
  }, [chartData]);

  const alturaEjeX = alturaTextoVertical + 26;

  const renderGrafica = (compacto: boolean, alturaClass?: string) => {
    if (chartData.length === 0) {
      return (
        <div className="h-64 flex items-center justify-center text-xs text-slate-400">
          Sin defectos registrados de CORTE a ADORNO en esta semana
        </div>
      );
    }

    return (
      <div className={alturaClass ?? (compacto ? 'h-[360px] w-full' : 'h-[440px] print:h-[155mm] w-full')}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            margin={{ top: 26, right: 16, left: 16, bottom: 6 }}
          >
            <XAxis
              dataKey="uid"
              interval={0}
              tickLine={false}
              axisLine={{ stroke: '#cbd5e1' }}
              height={alturaEjeX}
              tick={(props: any) => (
                <CustomVerticalXAxisTick
                  {...props}
                  itemMap={itemMap}
                  alturaTextoVertical={alturaTextoVertical}
                  compacto={compacto}
                />
              )}
            />
            <YAxis hide />
            <Tooltip
              cursor={{ fill: '#f8fafc' }}
              contentStyle={{
                backgroundColor: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: '8px',
                fontSize: '12px',
                color: '#0f172a',
                boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
              }}
              formatter={(value: any) => [`${Number(value).toLocaleString('es-MX')} prs`, 'Defectos']}
              labelFormatter={(uid: any) => {
                const it = itemMap.get(String(uid));
                return it ? `${it.nombre} · ${it.departamentoNombre}` : '';
              }}
            />
            <Bar dataKey="pares" fill={COLOR_AZUL_BARRA} barSize={compacto ? 28 : 34} isAnimationActive={false}>
              <LabelList
                dataKey="etiquetaBar"
                position="top"
                offset={6}
                style={{ fontSize: compacto ? 11.5 : 12.5, fontWeight: 700, fill: '#0f172a' }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  };

  return (
    <>
      <div className={`rounded-2xl border border-slate-200 bg-white p-4 text-slate-900 shadow-xs print:border-slate-300 ${className}`.trim()}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2 shrink-0">
          <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-500">
            TOP 10 DEFECTOS DE CORTE - ADORNO
          </h3>
          {!modoImpresion && chartData.length > 0 && (
            <div className="flex items-center gap-1.5 print:hidden">
              <BotonExportarGrafica onClick={() => setExportarPdfOpen(true)} />
              <button
                type="button"
                onClick={() => setExpandido(true)}
                aria-label="Expandir gráfica"
                title="Expandir"
                className="print:hidden inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300 transition-colors cursor-pointer"
              >
                <Icon name="open_in_full" size="15px" weight={500} />
              </button>
            </div>
          )}
        </div>

        {renderGrafica(true, alturaClass)}
      </div>

      {!modoImpresion && (
        <>
          <Modal isOpen={expandido} onClose={() => setExpandido(false)} size="5xl">
            <ModalHeader
              title="TOP 10 DEFECTOS DE CORTE - ADORNO"
              onClose={() => setExpandido(false)}
            />
            <ModalBody>{renderGrafica(false, 'h-[490px] w-full')}</ModalBody>
          </Modal>

          <KpiExportarGraficaModal
            isOpen={exportarPdfOpen}
            onClose={() => setExportarPdfOpen(false)}
            encabezadoIzquierda="CALIDAD"
            tituloGrafica="TOP 10 DEFECTOS DE CORTE - ADORNO"
            semanaIso={semanaIso}
            anioIso={anioIso}
          >
            {(esImpresion) =>
              renderGrafica(false, esImpresion ? 'h-[174mm] w-full' : 'h-[455px] w-full')
            }
          </KpiExportarGraficaModal>
        </>
      )}
    </>
  );
}
