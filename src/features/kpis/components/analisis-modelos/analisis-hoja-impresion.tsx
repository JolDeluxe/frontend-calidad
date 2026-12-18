import { useMemo } from 'react';
import type {
  KpiFichaDepartamento,
  KpisAnalisisModelosResponse,
} from '../../types/kpis.types';
import {
  obtenerEtiquetasUnidad,
  type UnidadMedidaLinea,
} from '@/shared/utils/unidad-medida.utils';
import {
  construirResumenGeneralPorDepartamento,
  construirTop10DefectosConTop3Modelos,
  construirTop10ModelosConTop3Defectos,
} from '../../utils/analisis-modelos.utils';

export type TipoHojaAnalisisPdf = 'analisis-deptos' | 'analisis-defectos' | 'analisis-modelos';

interface AnalisisHojaImpresionProps {
  tipo: TipoHojaAnalisisPdf;
  analisisData: KpisAnalisisModelosResponse;
  fichas: KpiFichaDepartamento[];
  periodoLabel?: string;
  unidadMedida?: UnidadMedidaLinea;
  esUltima?: boolean;
}

/**
 * Hojas horizontales imprimibles (y previsualizables dentro de `MiniPreviewHoja`)
 * para la exportación PDF de «Análisis Defectos × Modelos», manteniendo exactamente
 * la identidad institucional Cuadra y el formato `264mm × 188mm` de KPIs.
 */
export function AnalisisHojaImpresion({
  tipo,
  analisisData,
  fichas,
  periodoLabel,
  unidadMedida = 'PARES',
  esUltima = false,
}: AnalisisHojaImpresionProps) {
  const etiquetasUnidad = obtenerEtiquetasUnidad(unidadMedida);
  const resumenDeptos = useMemo(
    () => (tipo === 'analisis-deptos' ? construirResumenGeneralPorDepartamento(fichas) : null),
    [tipo, fichas],
  );

  const top10Defectos = useMemo(
    () => (tipo === 'analisis-defectos' ? construirTop10DefectosConTop3Modelos(analisisData) : []),
    [tipo, analisisData],
  );

  const top10Modelos = useMemo(
    () => (tipo === 'analisis-modelos' ? construirTop10ModelosConTop3Defectos(analisisData) : []),
    [tipo, analisisData],
  );

  const subtituloHoja =
    tipo === 'analisis-deptos'
      ? 'Defectos por Departamento'
      : tipo === 'analisis-defectos'
        ? 'Top 10 Defectos de la Semana · Top 3 Modelos'
        : 'Top 10 Modelos con Más Defectos · Top 3 Defectos';

  return (
    <article
      className={`bg-white rounded-2xl border border-slate-200 p-4 space-y-3 print:min-h-[188mm] print:flex print:flex-col print:justify-between print:shadow-none print:border-slate-300 print:break-inside-avoid ${
        esUltima ? '' : 'print:break-after-page'
      }`}
    >
      {/* Encabezado institucional Cuadra (idéntico al resto de hojas PDF de KPIs) */}
      <div className="grid grid-cols-3 items-center gap-2 border-b border-slate-100 pb-2 shrink-0">
        <div className="justify-self-start min-w-0">
          <h2 className="text-lg font-black uppercase tracking-tight text-slate-900 leading-tight truncate">
            {analisisData.ambito.nombre}
          </h2>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#1e4f9c]">
            {subtituloHoja}
          </p>
        </div>

        <div className="flex justify-center">
          <img
            src="/img/01_Cuadra.png"
            alt="Cuadra"
            className="h-7 w-auto object-contain"
          />
        </div>

        <div className="justify-self-end text-right">
          <span className="block text-lg font-black tracking-tight text-slate-700 uppercase leading-tight">
            {periodoLabel ?? `Semana ${analisisData.semana.semanaIso} · ${analisisData.semana.anioIso}`}
          </span>
          <span className="block text-[10px] font-semibold text-slate-400">
            Total: {analisisData.resumen.totalParesDefectuosos.toLocaleString('es-MX')} {etiquetasUnidad.plural}
          </span>
        </div>
      </div>

      {/* HOJA GENERAL 1: Defectos por Departamento + Tarjetas Top 3 */}
      {tipo === 'analisis-deptos' && resumenDeptos && (
        <div className="flex-1 flex flex-col justify-between gap-3">
          {/* Gráfica horizontal determinista (CSS barras institucionales) */}
          <div className="rounded-xl border border-slate-200/90 bg-slate-50/40 p-3 space-y-2">
            <div className="flex items-baseline justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Distribución de Pares Defectuosos por Departamento
              </span>
              <span className="font-codigo text-[11px] font-bold text-slate-600">
                Total planta: {resumenDeptos.totalGeneralPares.toLocaleString('es-MX')} prs
              </span>
            </div>

            <div className="space-y-1.5">
              {(() => {
                const maxPares = Math.max(
                  ...resumenDeptos.departamentos.map((d) => d.paresDefectuosos),
                  1,
                );
                return resumenDeptos.departamentos.map((depto, idx) => {
                  const ancho = (depto.paresDefectuosos / maxPares) * 100;
                  return (
                    <div
                      key={depto.departamentoId}
                      className="grid grid-cols-12 items-center gap-2 text-[11px]"
                    >
                      <span className="col-span-3 font-bold text-slate-800 truncate">
                        {idx + 1}. {depto.nombre}
                      </span>
                      <div className="col-span-7 h-3.5 rounded bg-slate-200/70 overflow-hidden">
                        <div
                          className={`h-full rounded ${idx === 0 ? 'bg-[#153e75]' : 'bg-[#1e4f9c]'}`}
                          style={{
                            width: `${depto.paresDefectuosos > 0 ? Math.max(2, ancho) : 0}%`,
                          }}
                        />
                      </div>
                      <span className="col-span-2 text-right font-codigo font-bold text-slate-900 whitespace-nowrap">
                        {depto.paresDefectuosos.toLocaleString('es-MX')}{' '}
                        <span className="text-[10px] font-normal text-slate-500">
                          ({depto.porcentajeGeneral.toFixed(1)}%)
                        </span>
                      </span>
                    </div>
                  );
                });
              })()}
            </div>
          </div>

          {/* Rejilla compacta con Top 3 de cada departamento */}
          <div className="grid grid-cols-4 gap-2.5 flex-1 content-start">
            {resumenDeptos.departamentos.map((depto) => (
              <div
                key={depto.departamentoId}
                className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-1.5"
              >
                <div className="flex items-baseline justify-between gap-1 border-b border-slate-100 pb-1">
                  <span className="text-[10px] font-extrabold uppercase text-slate-800 truncate">
                    {depto.nombre}
                  </span>
                  <span className="font-codigo text-[11px] font-black text-[#1e4f9c] shrink-0">
                    {depto.paresDefectuosos.toLocaleString('es-MX')}
                  </span>
                </div>
                {depto.top3Defectos.length === 0 ? (
                  <p className="text-[10px] text-slate-400 italic">Sin defectos</p>
                ) : (
                  <ol className="space-y-1">
                    {depto.top3Defectos.map((d, idx) => (
                      <li
                        key={`${depto.departamentoId}-${idx}`}
                        className="flex items-baseline justify-between gap-1.5 text-[10px]"
                      >
                        <span className="text-slate-600 truncate">
                          {idx + 1}. {d.defecto}
                        </span>
                        <span className="font-codigo font-bold text-slate-800 shrink-0">
                          {d.totalPares.toLocaleString('es-MX')}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* HOJA DEFECTOS: Top 10 Defectos de la Semana + Top 3 Modelos de cada defecto */}
      {tipo === 'analisis-defectos' && (
        <div className="flex-1 grid grid-cols-2 gap-2.5 content-start">
          {(() => {
            const maxPares = Math.max(...top10Defectos.map((d) => d.paresDefectuosos), 1);
            return top10Defectos.map((def, idx) => {
              const ancho = (def.paresDefectuosos / maxPares) * 100;
              return (
                <div
                  key={def.defectoId}
                  className="rounded-xl border border-slate-200/90 bg-slate-50/40 p-2.5 space-y-1.5"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-900 truncate">
                      {idx + 1}. {def.defecto}
                    </span>
                    <span className="font-codigo text-xs font-black text-[#153e75] whitespace-nowrap shrink-0">
                      {def.paresDefectuosos.toLocaleString('es-MX')} prs{' '}
                      <span className="text-[10px] font-semibold text-slate-500">
                        ({def.participacionPct.toFixed(1)}%)
                      </span>
                    </span>
                  </div>

                  <div className="h-1.5 w-full rounded-full bg-slate-200/70 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${idx === 0 ? 'bg-[#153e75]' : 'bg-[#1e4f9c]'}`}
                      style={{ width: `${Math.max(3, ancho)}%` }}
                    />
                  </div>

                  <div className="pt-0.5 space-y-0.5">
                    {def.top3Modelos.map((m, mIdx) => (
                      <div
                        key={m.modeloKey}
                        className="flex items-baseline justify-between gap-2 text-[10px]"
                      >
                        <div className="min-w-0 flex items-baseline gap-1.5">
                          <span className="font-codigo text-slate-400">{mIdx + 1}.</span>
                          <span className="font-codigo font-bold text-slate-800 shrink-0">
                            {m.modelo}
                          </span>
                          {m.descripcion && (
                            <span className="text-slate-500 truncate">{m.descripcion}</span>
                          )}
                        </div>
                        <span className="font-codigo font-bold text-slate-800 whitespace-nowrap shrink-0">
                          {m.paresDefectuosos.toLocaleString('es-MX')}{' '}
                          {m.paresDefectuosos === 1 ? 'par' : 'prs'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            });
          })()}
        </div>
      )}

      {/* HOJA MODELOS: Top 10 Modelos con Más Defectos + Top 3 Defectos de cada modelo */}
      {tipo === 'analisis-modelos' && (
        <div className="flex-1 grid grid-cols-2 gap-2.5 content-start">
          {(() => {
            const maxPares = Math.max(...top10Modelos.map((m) => m.paresDefectuosos), 1);
            return top10Modelos.map((mod, idx) => {
              const ancho = (mod.paresDefectuosos / maxPares) * 100;
              return (
                <div
                  key={mod.modeloKey}
                  className="rounded-xl border border-slate-200/90 bg-slate-50/40 p-2.5 space-y-1.5"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="min-w-0 flex items-baseline gap-1.5">
                      <span className="text-xs font-extrabold text-slate-900 font-codigo shrink-0">
                        {idx + 1}. {mod.modelo}
                      </span>
                      {mod.descripcion && (
                        <span className="text-[10px] text-slate-500 truncate">
                          {mod.descripcion}
                        </span>
                      )}
                    </div>
                    <span className="font-codigo text-xs font-black text-[#153e75] whitespace-nowrap shrink-0">
                      {mod.paresDefectuosos.toLocaleString('es-MX')}{' '}
                      {mod.paresDefectuosos === 1 ? 'par' : 'prs'}
                    </span>
                  </div>

                  <div className="h-1.5 w-full rounded-full bg-slate-200/70 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${idx === 0 ? 'bg-[#153e75]' : 'bg-[#1e4f9c]'}`}
                      style={{ width: `${Math.max(3, ancho)}%` }}
                    />
                  </div>

                  <div className="pt-0.5 space-y-0.5">
                    {mod.top3Defectos.map((d, dIdx) => (
                      <div
                        key={d.defectoId}
                        className="flex items-baseline justify-between gap-2 text-[10px]"
                      >
                        <span className="text-slate-700 truncate">
                          <span className="font-codigo text-slate-400 mr-1">{dIdx + 1}.</span>
                          {d.defectoNombre}
                        </span>
                        <span className="font-codigo font-bold text-slate-800 whitespace-nowrap shrink-0">
                          {d.paresDefectuosos.toLocaleString('es-MX')}{' '}
                          {d.paresDefectuosos === 1 ? 'par' : 'prs'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            });
          })()}
        </div>
      )}
    </article>
  );
}
