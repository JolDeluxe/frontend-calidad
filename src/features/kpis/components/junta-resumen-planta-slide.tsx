import { Icon } from '@/components/ui/icon';
import type { AcumuladoSemanalResponse } from '@/features/datos-g/types/datos-g.types';

interface JuntaResumenPlantaSlideProps {
  acumuladoData: AcumuladoSemanalResponse;
  semanasAcumulado: number[];
}

function formatearSubetiquetaSemanas(semanas: number[]): string {
  const ord = [...semanas].sort((a, b) => a - b);
  if (ord.length <= 1) return '';
  if (ord.length <= 4) return `Sem. ${ord.join(', ')}`;
  return `Sem. ${ord[0]} a ${ord[ord.length - 1]}`;
}

export function JuntaResumenPlantaSlide({
  acumuladoData,
  semanasAcumulado,
}: JuntaResumenPlantaSlideProps) {
  const { semanaObjetivo, semanaAnterior, departamentos, totales } = acumuladoData;
  const subetiquetaAcum = formatearSubetiquetaSemanas(semanasAcumulado);

  return (
    <article className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4 shadow-xl print:shadow-none print:border-slate-300 print:p-4 print:space-y-3 print:break-inside-avoid print:break-after-page">
      <div className="grid grid-cols-3 items-center gap-2 border-b border-slate-100 pb-3 print:pb-2">
        <div className="justify-self-start">
          <h2 className="text-lg sm:text-2xl font-black uppercase tracking-tight text-slate-900">
            RESUMEN DE DEFECTOS EN PLANTA
          </h2>
          <p className="text-xs font-medium text-slate-500">{semanaObjetivo.label}</p>
        </div>
        <div className="flex justify-center">
          <img
            src="/img/01_Cuadra.png"
            alt="Cuadra"
            className="h-7 sm:h-8 w-auto object-contain"
          />
        </div>
        <span className="justify-self-end text-lg sm:text-2xl font-black tracking-tight text-slate-700 uppercase">
          Semana {semanaObjetivo.semanaIso} · {semanaObjetivo.anioIso}
        </span>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wide text-slate-700">
              <th rowSpan={2} className="py-2 px-3 text-left border-r border-slate-200">
                Departamento
              </th>
              <th rowSpan={2} className="py-2 px-2.5 text-center border-r border-slate-200">
                Producción
              </th>
              <th rowSpan={2} className="py-2 px-2.5 text-center border-r border-slate-200">
                Def. (prs)
              </th>
              <th
                rowSpan={2}
                className="py-2 px-3 text-center border-r border-slate-200 bg-marca-primario/10 text-marca-primario"
              >
                <span className="block">% Defectos</span>
                <span className="block text-[11px] font-extrabold font-codigo">
                  Sem. {semanaObjetivo.semanaIso}
                </span>
              </th>
              <th rowSpan={2} className="py-2 px-2.5 text-center border-r border-slate-200">
                <span className="block">Acumulado</span>
                {subetiquetaAcum && (
                  <span className="block text-[10px] font-semibold text-slate-500 normal-case">
                    {subetiquetaAcum}
                  </span>
                )}
              </th>
              <th rowSpan={2} className="py-2 px-2.5 text-center border-r border-slate-200">
                Meta %
              </th>
              <th colSpan={3} className="py-1.5 px-2 text-center border-b border-slate-200">
                Top 3 Defectos (Sem. {semanaObjetivo.semanaIso} / Ant. Sem. {semanaAnterior.semanaIso} · prs)
              </th>
            </tr>
            <tr className="bg-slate-100 border-b border-slate-200 text-[10px] font-bold uppercase text-slate-600">
              <th className="py-1 px-2 text-center border-r border-slate-200 w-[14%]">#1</th>
              <th className="py-1 px-2 text-center border-r border-slate-200 w-[14%]">#2</th>
              <th className="py-1 px-2 text-center w-[14%]">#3</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {departamentos.map((fila) => {
              const pctActual = fila.porcentajeActual;
              const superaActual = fila.cumpleMetaActual === false;
              const cumpleActual = fila.cumpleMetaActual === true;
              const superaAcum = fila.acumulado.cumpleMetaAcumulado === false;
              const cumpleAcum = fila.acumulado.cumpleMetaAcumulado === true;

              return (
                <tr key={fila.claveDeptoReporte} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-3 font-bold text-slate-900 border-r border-slate-200 whitespace-nowrap">
                    {fila.nombre}
                  </td>
                  <td className="py-2.5 px-2.5 text-right font-codigo font-medium text-slate-800 border-r border-slate-200 tabular-nums">
                    {fila.produccionActual !== null
                      ? fila.produccionActual.toLocaleString('es-MX')
                      : '—'}
                  </td>
                  <td className="py-2.5 px-2.5 text-right font-codigo font-semibold text-slate-900 border-r border-slate-200 tabular-nums">
                    {fila.defectosActual.toLocaleString('es-MX')}
                  </td>
                  <td
                    className={`py-2.5 px-3 text-center font-codigo font-bold border-r border-slate-200 tabular-nums ${
                      superaActual
                        ? 'bg-rose-50/90 text-rose-700'
                        : cumpleActual
                          ? 'bg-emerald-50/90 text-emerald-700'
                          : 'text-slate-700'
                    }`}
                  >
                    {pctActual !== null ? `${pctActual.toFixed(2)}%` : '—'}
                  </td>
                  <td
                    className={`py-2.5 px-2.5 text-center font-codigo font-semibold border-r border-slate-200 tabular-nums ${
                      superaAcum
                        ? 'text-rose-700'
                        : cumpleAcum
                          ? 'text-emerald-700'
                          : 'text-slate-700'
                    }`}
                  >
                    {fila.acumulado.porcentajeAcumulado !== null
                      ? `${fila.acumulado.porcentajeAcumulado.toFixed(2)}%`
                      : '—'}
                  </td>
                  <td className="py-2.5 px-2.5 text-center font-codigo font-medium text-slate-600 border-r border-slate-200 tabular-nums">
                    {fila.metaDefectoPct !== null ? `${fila.metaDefectoPct.toFixed(2)}%` : '—'}
                  </td>
                  {[0, 1, 2].map((idx) => {
                    const top = superaActual ? fila.topDefectos[idx] : undefined;
                    const cambioPares = top ? top.paresActual - top.paresAnterior : 0;
                    return (
                      <td
                        key={idx}
                        className={`py-2 px-2.5 align-top whitespace-normal break-words ${
                          idx < 2 ? 'border-r border-slate-200' : ''
                        }`}
                      >
                        {top ? (
                          <div>
                            <p className="text-[11px] font-semibold leading-snug text-slate-900 break-words">
                              {top.nombre}
                            </p>
                            <p className="font-codigo text-[11px] mt-0.5 tabular-nums whitespace-nowrap">
                              {cambioPares !== 0 && (
                                <Icon
                                  name={cambioPares > 0 ? 'arrow_upward' : 'arrow_downward'}
                                  size="11px"
                                  className={`inline-block align-middle mr-1 ${
                                    cambioPares > 0 ? 'text-rose-600' : 'text-emerald-600'
                                  }`}
                                />
                              )}
                              <span className="font-bold text-slate-900">{top.paresActual}</span>
                              <span className="text-slate-300 mx-1">/</span>
                              <span className="font-normal text-slate-500">
                                {top.paresAnterior}
                              </span>
                              <span className="text-[10px] font-normal text-slate-400 ml-1">
                                prs
                              </span>
                            </p>
                          </div>
                        ) : null}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="bg-slate-100 border-t-2 border-slate-300 font-bold text-slate-900">
              <td className="py-2.5 px-3 border-r border-slate-200 uppercase">TOTAL GENERAL</td>
              <td className="py-2.5 px-2.5 text-right font-codigo border-r border-slate-200 tabular-nums">
                {totales.produccionActual !== null
                  ? totales.produccionActual.toLocaleString('es-MX')
                  : '—'}
              </td>
              <td className="py-2.5 px-2.5 text-right font-codigo border-r border-slate-200 tabular-nums">
                {totales.defectosActual.toLocaleString('es-MX')}
              </td>
              <td
                className={`py-2.5 px-3 text-center font-codigo font-black border-r border-slate-200 tabular-nums ${
                  totales.cumpleMetaGeneralActual === false
                    ? 'bg-rose-50 text-rose-700'
                    : totales.cumpleMetaGeneralActual === true
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'text-slate-800'
                }`}
              >
                {totales.porcentajeActual !== null
                  ? `${totales.porcentajeActual.toFixed(2)}%`
                  : '—'}
              </td>
              <td
                className={`py-2.5 px-2.5 text-center font-codigo border-r border-slate-200 tabular-nums ${
                  totales.acumulado.cumpleMetaGeneralAcumulado === false
                    ? 'text-rose-700'
                    : totales.acumulado.cumpleMetaGeneralAcumulado === true
                      ? 'text-emerald-700'
                      : 'text-slate-800'
                }`}
              >
                {totales.acumulado.porcentajeAcumulado !== null
                  ? `${totales.acumulado.porcentajeAcumulado.toFixed(2)}%`
                  : '—'}
              </td>
              <td className="py-2.5 px-2.5 text-center font-codigo text-slate-700 border-r border-slate-200 tabular-nums">
                {totales.metaGeneralPct !== null ? `${totales.metaGeneralPct.toFixed(2)}%` : '—'}
              </td>
              <td colSpan={3} className="py-2.5 px-2 text-center text-slate-400 font-normal" />
            </tr>
          </tfoot>
        </table>
      </div>
    </article>
  );
}
