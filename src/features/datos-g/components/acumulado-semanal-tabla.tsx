import { type ReactNode } from 'react';
import { Icon } from '@/components/ui/icon';
import { Tooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils/cn';
import type { AcumuladoSemanalResponse, CeldaSemanaDepto } from '../types/datos-g.types';
import {
  esLineaCodigoAccesorios,
  obtenerEtiquetasUnidad,
} from '@/shared/utils/unidad-medida.utils';

interface AcumuladoSemanalTablaProps {
  data: AcumuladoSemanalResponse;
  toolbar?: ReactNode;
  puedeCapturarProduccion?: boolean;
  onCapturarProduccion?: () => void;
  onQuitarSemana?: (semanaIso: number) => void;
  onAgregarSemanaAnterior?: () => void;
}

function formatearPct(valor: number | null): string {
  if (valor === null || Number.isNaN(valor)) return '';
  return `${valor.toFixed(2)}%`;
}

function CeldaPorcentaje({
  celda,
  esSemanaObjetivo,
}: {
  celda: CeldaSemanaDepto;
  esSemanaObjetivo: boolean;
}) {
  if (celda.inconsistencia === 'PRODUCCION_CERO_CON_DEFECTOS') {
    return (
      <Tooltip
        text={`Producción capturada en 0 con ${celda.paresDefectuosos} pares con defecto`}
        position="top"
        triggerClassName="w-full justify-center"
      >
        <span className="inline-flex items-center gap-1 font-codigo text-xs font-semibold text-rose-700">
          <Icon name="error_outline" size="14px" />
          0 / {celda.paresDefectuosos}
        </span>
      </Tooltip>
    );
  }

  if (celda.estadoProduccion === 'SIN_CAPTURA') {
    return null;
  }

  const superaMeta = celda.cumpleMeta === false;
  const porcentajeEsCero = celda.porcentajeDefecto === 0;
  const cumpleMetaConActividad =
    celda.cumpleMeta === true && celda.paresDefectuosos > 0 && !porcentajeEsCero;

  if (esSemanaObjetivo) {
    return (
      <span
        className={cn(
          'font-codigo text-[10px] lg:text-[11px] xl:text-xs font-bold tabular-nums',
          cumpleMetaConActividad && 'text-emerald-700',
          superaMeta && 'text-rose-700',
          (!cumpleMetaConActividad || porcentajeEsCero) && !superaMeta && 'text-slate-600',
        )}
      >
        {formatearPct(celda.porcentajeDefecto)}
      </span>
    );
  }

  return (
    <span
      className={cn(
        'font-codigo text-[10px] lg:text-[11px] xl:text-xs font-medium tabular-nums',
        superaMeta ? 'text-rose-700' : 'text-slate-800',
      )}
    >
      {formatearPct(celda.porcentajeDefecto)}
    </span>
  );
}

export function AcumuladoSemanalTabla({
  data,
  toolbar,
  puedeCapturarProduccion = false,
  onCapturarProduccion,
  onQuitarSemana,
  onAgregarSemanaAnterior,
}: AcumuladoSemanalTablaProps) {
  const {
    ventanaCuatroSemanas,
    semanasDisponiblesAnteriores = [],
    departamentos,
    totales,
  } = data;

  return (
    <div className="bg-white rounded-xl shadow-xs border border-border flex flex-col w-full min-w-0">
      {toolbar && (
        <div className="p-2 sm:p-2.5 xl:p-3 border-b border-border/80 bg-white rounded-t-xl">
          {toolbar}
        </div>
      )}
      <div className="overflow-x-auto custom-scrollbar rounded-b-xl">
        <table className="w-full text-left border-collapse text-[10px] lg:text-[11px] xl:text-xs">
          <thead className="sticky top-0 z-20">
            <tr className="bg-slate-100 border-b border-border text-text-secondary uppercase tracking-wide font-semibold text-[10px] xl:text-2xs select-none">
              <th rowSpan={2} className="py-2 px-1.5 sm:px-2 xl:px-3 text-center border-r border-border/60">
                Departamento
              </th>
              <th rowSpan={2} className="py-2 px-1.5 sm:px-2 xl:px-3 text-center border-r border-border/60">
                Producción
              </th>
              <th rowSpan={2} className="py-2 px-1.5 sm:px-2 xl:px-3 text-center border-r border-border/60">
                Def. ({obtenerEtiquetasUnidad(esLineaCodigoAccesorios(data.lineaActiva?.codigo) ? 'PIEZAS' : 'PARES').corta})
              </th>
              <th
                colSpan={ventanaCuatroSemanas.length}
                className="py-1.5 px-1.5 sm:px-2 xl:px-3 text-center border-b border-r border-border/60"
              >
                <div className="inline-flex items-center justify-center gap-1.5">
                  {semanasDisponiblesAnteriores.length > 0 && onAgregarSemanaAnterior && (
                    <button
                      type="button"
                      onClick={onAgregarSemanaAnterior}
                      title="Agregar semana anterior"
                      aria-label="Agregar semana anterior"
                      className="inline-flex items-center justify-center h-4 w-4 rounded bg-white border border-slate-300 text-slate-600 hover:border-marca-primario hover:text-marca-primario cursor-pointer"
                    >
                      <Icon name="add" size="12px" />
                    </button>
                  )}
                  <span>% Defectos Semanal</span>
                </div>
              </th>
              {ventanaCuatroSemanas.length > 1 && (
                <th rowSpan={2} className="py-2 px-1.5 sm:px-2 xl:px-3 text-center border-r border-border/60">
                  <div className="flex flex-col items-center leading-tight">
                    <span>Acum.</span>
                    <span className="normal-case font-medium text-[9px] text-slate-500 whitespace-nowrap">
                      {ventanaCuatroSemanas.length <= 4
                        ? `Sem. ${ventanaCuatroSemanas.map((s) => s.semanaIso).join(', ')}`
                        : `Sem. ${ventanaCuatroSemanas[0]!.semanaIso} a ${ventanaCuatroSemanas[ventanaCuatroSemanas.length - 1]!.semanaIso}`}
                    </span>
                  </div>
                </th>
              )}
              <th rowSpan={2} className="py-2 px-1.5 sm:px-2 xl:px-3 text-center border-r border-border/60">
                <span className="whitespace-nowrap">Meta %</span>
              </th>
              <th
                colSpan={3}
                className="py-1.5 px-1.5 sm:px-2 xl:px-3 text-center border-b border-border/60"
              >
                Top 3 Defectos (Sem. {data.semanaObjetivo.semanaIso} / Ant. Sem. {data.semanaAnterior.semanaIso} · {obtenerEtiquetasUnidad(esLineaCodigoAccesorios(data.lineaActiva?.codigo) ? 'PIEZAS' : 'PARES').corta})
              </th>
            </tr>
            <tr className="bg-slate-100 border-b border-border text-text-secondary uppercase tracking-wide font-semibold text-[10px] xl:text-2xs select-none">
              {ventanaCuatroSemanas.map((sem) => (
                <th
                  key={sem.yearWeek}
                  className={cn(
                    'py-1.5 px-1.5 sm:px-2 xl:px-2.5 text-center font-codigo border-r border-border/60 whitespace-nowrap',
                    sem.esSemanaActual && 'bg-marca-primario/10 text-marca-primario font-bold',
                  )}
                >
                  <div className="inline-flex items-center justify-center gap-1">
                    <span>Sem. {sem.semanaIso}</span>
                    {!sem.esSemanaActual && onQuitarSemana && (
                      <button
                        type="button"
                        onClick={() => onQuitarSemana(sem.semanaIso)}
                        title={`Ocultar Semana ${sem.semanaIso}`}
                        aria-label={`Ocultar Semana ${sem.semanaIso}`}
                        className="inline-flex items-center justify-center h-3.5 w-3.5 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Icon name="close" size="11px" />
                      </button>
                    )}
                  </div>
                </th>
              ))}
              <th className="py-1.5 px-1.5 sm:px-2 xl:px-2.5 text-center border-r border-border/50 w-[13%]">
                #1
              </th>
              <th className="py-1.5 px-1.5 sm:px-2 xl:px-2.5 text-center border-r border-border/50 w-[13%]">
                #2
              </th>
              <th className="py-1.5 px-1.5 sm:px-2 xl:px-2.5 text-center w-[13%]">
                #3
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-border/70">
            {departamentos.length === 0 ? (
              <tr>
                <td colSpan={(ventanaCuatroSemanas.length > 1 ? 8 : 7) + ventanaCuatroSemanas.length} className="py-12 text-center text-slate-500 text-sm">
                  {data.lineaActiva
                    ? `No hay departamentos asignados o visibles para la línea ${data.lineaActiva.nombre} en esta semana.`
                    : 'No hay departamentos visibles configurados para esta semana.'}
                </td>
              </tr>
            ) : (
              departamentos.map((fila) => {
                const acumCumple = fila.acumulado.cumpleMetaAcumulado;
                const metaAnualDifiere =
                  fila.acumulado.metaAcumuladaPonderadaPct !== null &&
                  fila.metaDefectoPct !== null &&
                  fila.acumulado.metaAcumuladaPonderadaPct !== fila.metaDefectoPct;
                const evaluacionAnualIncompleta =
                  !fila.acumulado.metaAcumuladaCompleta &&
                  fila.acumulado.semanasSinMetaCount > 0;

                const tooltipAcumParts: string[] = [];
                if (fila.acumulado.metaAcumuladaPonderadaPct !== null) {
                  tooltipAcumParts.push(
                    `Meta anual: ${fila.acumulado.metaAcumuladaPonderadaPct.toFixed(2)}%`,
                  );
                } else if (evaluacionAnualIncompleta) {
                  tooltipAcumParts.push(
                    `Falta definir la meta en ${fila.acumulado.semanasSinMetaCount} semana(s) con producción`,
                  );
                }
                if (metaAnualDifiere) {
                  tooltipAcumParts.push(
                    `La meta vigente es ${fila.metaDefectoPct!.toFixed(2)}% porque cambió durante el año`,
                  );
                }
                if (!fila.acumulado.acumuladoCompleto && fila.acumulado.porcentajeAcumulado !== null) {
                  tooltipAcumParts.push(
                    `Calculado sobre ${fila.acumulado.semanasCapturadasCount} semana(s) con producción capturada`,
                  );
                }

                return (
                  <tr
                    key={fila.claveDeptoReporte}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-2 px-1.5 sm:px-2 xl:px-3 font-semibold text-slate-900 border-r border-border/40 leading-tight">
                      {fila.nombre}
                    </td>

                    <td className="py-2 px-1.5 sm:px-2 xl:px-3 text-left font-codigo border-r border-border/40 whitespace-nowrap tabular-nums">
                      {fila.estadoProduccionActual === 'SIN_CAPTURA' ? (
                        puedeCapturarProduccion && onCapturarProduccion ? (
                          <div className="flex items-center justify-center">
                            <button
                              type="button"
                              onClick={onCapturarProduccion}
                              title="Capturar producción semanal"
                              aria-label={`Capturar producción de ${fila.nombre}`}
                              className="inline-flex items-center justify-center h-6 w-6 rounded-md border border-dashed border-slate-300 text-slate-400 hover:border-marca-primario hover:text-marca-primario hover:bg-marca-primario/5 transition-colors cursor-pointer"
                            >
                              <Icon name="add" size="15px" />
                            </button>
                          </div>
                        ) : null
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-slate-800">
                            {fila.produccionActual?.toLocaleString('es-MX')}
                          </span>
                          {puedeCapturarProduccion && onCapturarProduccion && (
                            <button
                              type="button"
                              onClick={onCapturarProduccion}
                              title="Editar producción semanal"
                              aria-label={`Editar producción de ${fila.nombre}`}
                              className="inline-flex items-center justify-center h-6 w-6 rounded-md text-slate-400 hover:text-marca-primario hover:bg-slate-100 transition-colors cursor-pointer"
                            >
                              <Icon name="edit" size="14px" />
                            </button>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="py-2 px-1.5 sm:px-2 xl:px-3 text-right font-codigo border-r border-border/40 whitespace-nowrap tabular-nums">
                      <span className="font-semibold text-slate-900">
                        {fila.defectosActual.toLocaleString('es-MX')}
                      </span>
                    </td>

                    {fila.cuatroSemanas.map((celda, idx) => {
                      const esObj = idx === fila.cuatroSemanas.length - 1;
                      const cumpleObj =
                        esObj &&
                        celda.cumpleMeta === true &&
                        celda.paresDefectuosos > 0 &&
                        celda.porcentajeDefecto !== 0;
                      const superaObj = esObj && celda.cumpleMeta === false;
                      const cumpleSemana =
                        celda.cumpleMeta === true &&
                        celda.paresDefectuosos > 0 &&
                        celda.porcentajeDefecto !== 0;

                      return (
                        <td
                          key={celda.yearWeek}
                          className={cn(
                            'py-2 px-1.5 sm:px-2 xl:px-2.5 text-center border-r border-border/40 whitespace-nowrap',
                            cumpleObj && 'bg-emerald-50/70',
                            superaObj && 'bg-rose-50/70',
                          )}
                        >
                          <span className={cn(cumpleSemana && 'text-emerald-700')}>
                            <CeldaPorcentaje celda={celda} esSemanaObjetivo={esObj} />
                          </span>
                        </td>
                      );
                    })}

                    {ventanaCuatroSemanas.length > 1 && (
                      <td className="py-2 px-1.5 sm:px-2 xl:px-2.5 text-center font-codigo border-r border-border/40 whitespace-nowrap tabular-nums">
                        <div className="inline-flex items-center justify-center gap-0.5">
                          <span
                            className={cn(
                              'font-semibold',
                              acumCumple === false && 'text-rose-700',
                              acumCumple === true && fila.acumulado.porcentajeAcumulado !== 0 && 'text-emerald-700',
                              (acumCumple === null || fila.acumulado.porcentajeAcumulado === 0) &&
                                'text-slate-600',
                            )}
                          >
                            {formatearPct(fila.acumulado.porcentajeAcumulado)}
                          </span>
                          {(!fila.acumulado.acumuladoCompleto || evaluacionAnualIncompleta) &&
                            fila.acumulado.porcentajeAcumulado !== null && (
                              <Tooltip
                                text={tooltipAcumParts.join(' • ')}
                                position="top"
                                triggerClassName="w-auto"
                              >
                                <span className="text-amber-600 font-bold cursor-help">*</span>
                              </Tooltip>
                            )}
                        </div>
                      </td>
                    )}

                    <td className="py-2 px-1.5 sm:px-2 xl:px-2.5 text-center font-codigo border-r border-border/40 whitespace-nowrap tabular-nums text-slate-600">
                      <div className="flex flex-col items-center leading-tight">
                        <span>{formatearPct(fila.metaDefectoPct)}</span>
                        {metaAnualDifiere && (
                          <span className="text-[10px] text-slate-400">
                            Meta anual {formatearPct(fila.acumulado.metaAcumuladaPonderadaPct)}
                          </span>
                        )}
                        {evaluacionAnualIncompleta && (
                          <span className="text-[10px] text-amber-600">
                            {fila.acumulado.semanasSinMetaCount} sem. sin meta
                          </span>
                        )}
                      </div>
                    </td>

                    {[0, 1, 2].map((posIdx) => {
                      const top = fila.topDefectos[posIdx];
                      const cambioPares = top ? top.paresActual - top.paresAnterior : 0;
                      const superaMetaActual = fila.cumpleMetaActual === false;
                      return (
                        <td
                          key={posIdx}
                          className={cn(
                            'py-1.5 px-1.5 sm:px-2 xl:px-2.5 align-top text-[11px] xl:text-xs w-[13%] whitespace-normal break-words',
                            posIdx < 2 && 'border-r border-border/40',
                          )}
                        >
                          {top ? (
                            <div className={cn(!superaMetaActual && 'opacity-45')}>
                              <p
                                className={cn(
                                  'leading-snug break-words',
                                  superaMetaActual
                                    ? 'font-semibold text-slate-900'
                                    : 'font-normal text-slate-400',
                                )}
                              >
                                {top.nombre}
                              </p>
                              <p className="font-codigo text-[11px] xl:text-xs mt-0.5 tabular-nums whitespace-nowrap">
                                {cambioPares !== 0 && (
                                  <Tooltip
                                    text={
                                      cambioPares > 0
                                        ? `Subió ${cambioPares} prs. Es desfavorable: hubo más pares con este defecto.`
                                        : `Bajó ${Math.abs(cambioPares)} prs. Es favorable: hubo menos pares con este defecto.`
                                    }
                                    position="top"
                                    triggerClassName="inline-flex align-middle mr-1"
                                  >
                                    <Icon
                                      name={cambioPares > 0 ? 'arrow_upward' : 'arrow_downward'}
                                      size="11px"
                                      className={
                                        !superaMetaActual
                                          ? 'text-slate-400'
                                          : cambioPares > 0
                                            ? 'text-rose-600'
                                            : 'text-emerald-600'
                                      }
                                    />
                                  </Tooltip>
                                )}
                                <span
                                  className={
                                    superaMetaActual
                                      ? 'font-bold text-slate-900'
                                      : 'font-normal text-slate-400'
                                  }
                                >
                                  {top.paresActual}
                                </span>
                                <span className="text-slate-300 mx-1">/</span>
                                <span className="font-normal text-slate-400">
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
              })
            )}
          </tbody>

          {departamentos.length > 0 && (
            <tfoot>
              <tr className="border-t-2 border-border bg-slate-100/90 font-bold text-slate-900 text-[10px] lg:text-[11px] xl:text-xs">
                <td className="py-2 px-1.5 sm:px-2 xl:px-3 uppercase tracking-wide border-r border-border/60">
                  Total General
                </td>
                <td className="py-2 px-1.5 sm:px-2 xl:px-3 text-left font-codigo border-r border-border/60 whitespace-nowrap tabular-nums">
                  {totales.produccionActual !== null
                    ? totales.produccionActual.toLocaleString('es-MX')
                    : ''}
                </td>
                <td className="py-2 px-1.5 sm:px-2 xl:px-3 text-right font-codigo border-r border-border/60 whitespace-nowrap tabular-nums">
                  {totales.defectosActual.toLocaleString('es-MX')}
                </td>

                {totales.cuatroSemanas.map((semTot, idx) => {
                  const esObj = idx === totales.cuatroSemanas.length - 1;
                  const semanaCumple = semTot.cumpleMeta === true && semTot.porcentajeDefecto !== 0;
                  return (
                    <td
                      key={semTot.yearWeek}
                      className={cn(
                        'py-2 px-1.5 sm:px-2 xl:px-2.5 text-center font-codigo border-r border-border/60 whitespace-nowrap tabular-nums',
                        esObj && (semanaCumple ? 'bg-emerald-50/70' : 'bg-marca-primario/10'),
                        semTot.cumpleMeta === false && 'text-rose-700',
                        semTot.cumpleMeta === true &&
                          semTot.porcentajeDefecto !== 0 &&
                          (esObj ? 'bg-emerald-50/70 text-emerald-700' : 'text-slate-800'),
                        esObj && semTot.porcentajeDefecto === 0 && 'text-slate-600',
                        semTot.cumpleMeta === null && esObj && 'text-marca-primario',
                      )}
                    >
                      {formatearPct(semTot.porcentajeDefecto)}
                    </td>
                  );
                })}

                {ventanaCuatroSemanas.length > 1 && (
                  <td className="py-2 px-1.5 sm:px-2 xl:px-2.5 text-center font-codigo border-r border-border/60 whitespace-nowrap tabular-nums">
                    <div className="inline-flex items-center justify-center gap-0.5">
                      <span
                        className={cn(
                          totales.acumulado.cumpleMetaGeneralAcumulado === false && 'text-rose-700',
                          totales.acumulado.cumpleMetaGeneralAcumulado === true &&
                            totales.acumulado.porcentajeAcumulado !== 0 &&
                            'text-emerald-700',
                          totales.acumulado.porcentajeAcumulado === 0 && 'text-slate-600',
                        )}
                      >
                        {formatearPct(totales.acumulado.porcentajeAcumulado)}
                      </span>
                      {!totales.acumulado.metaAcumuladaCompleta &&
                        totales.acumulado.semanasSinMetaCount > 0 && (
                          <Tooltip
                            text={`Falta definir la meta de defectos en ${totales.acumulado.semanasSinMetaCount} semana(s) con producción`}
                            position="top"
                            triggerClassName="w-auto"
                          >
                            <span className="text-amber-600 font-bold cursor-help">*</span>
                          </Tooltip>
                        )}
                    </div>
                  </td>
                )}

                <td className="py-2 px-1.5 sm:px-2 xl:px-2.5 text-center font-codigo border-r border-border/60 whitespace-nowrap tabular-nums">
                  {totales.metaGeneralPct !== null ? formatearPct(totales.metaGeneralPct) : ''}
                </td>

                <td colSpan={3} className="py-2 px-1.5 sm:px-2 xl:px-3 text-[10px] xl:text-[11px] font-normal text-slate-500">
                  {!totales.acumulado.metaAcumuladaCompleta &&
                  totales.acumulado.semanasSinMetaCount > 0
                    ? `Falta definir la meta de defectos para ${totales.acumulado.semanasSinMetaCount} semana(s) con producción.`
                    : ''}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
