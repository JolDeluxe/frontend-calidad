import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Modal, ModalBody, ModalFooter, ModalHeader } from '@/components/ui/modal';
import { datosGApi } from '@/features/datos-g/api/datos-g-api';
import type { AcumuladoSemanalResponse } from '@/features/datos-g/types/datos-g.types';
import { cn } from '@/lib/utils/cn';

interface GenerarJuntaModalProps {
  isOpen: boolean;
  onClose: () => void;
  anioIso: number;
  semanaIso: number;
}

function formatearPct(valor: number | null): string {
  if (valor === null || Number.isNaN(valor)) return '—';
  return `${valor.toFixed(2)}%`;
}

export function GenerarJuntaModal({
  isOpen,
  onClose,
  anioIso,
  semanaIso,
}: GenerarJuntaModalProps) {
  const navigate = useNavigate();
  const [data, setData] = useState<AcumuladoSemanalResponse | null>(null);
  const [semanasVentana, setSemanasVentana] = useState<number[] | undefined>(undefined);
  const [cargando, setCargando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setCargando(true);
      const res = await datosGApi.getAcumuladoSemanal(anioIso, semanaIso, undefined, semanasVentana);
      setData(res);
    } catch (err) {
      console.error('Error al cargar acumulado para junta:', err);
    } finally {
      setCargando(false);
    }
  }, [anioIso, semanaIso, semanasVentana]);

  useEffect(() => {
    if (!isOpen) {
      setSemanasVentana(undefined);
      return;
    }
    void cargar();
  }, [isOpen, cargar]);

  const handleQuitarSemana = (sem: number) => {
    if (!data) return;
    const actuales = data.ventanaCuatroSemanas.map((s) => s.semanaIso);
    const next = actuales.filter((w) => w !== sem);
    if (next.length > 0) setSemanasVentana(next);
  };

  const handleAgregarSemanaAnterior = () => {
    if (!data || data.semanasDisponiblesAnteriores.length === 0) return;
    const actuales = data.ventanaCuatroSemanas.map((s) => s.semanaIso);
    const ultimaDisponible =
      data.semanasDisponiblesAnteriores[data.semanasDisponiblesAnteriores.length - 1];
    if (ultimaDisponible !== undefined) {
      setSemanasVentana([ultimaDisponible, ...actuales]);
    }
  };

  const handleSiguiente = () => {
    const lista =
      data?.ventanaCuatroSemanas.map((s) => s.semanaIso) ??
      semanasVentana ??
      [semanaIso];
    onClose();
    navigate(
      `/kpis?anio=${anioIso}&semana=${semanaIso}&junta=1&acumSemanas=${lista.join(',')}`,
    );
  };

  const ventana = data?.ventanaCuatroSemanas ?? [];
  const disponiblesAnt = data?.semanasDisponiblesAnteriores ?? [];
  const semanasTexto =
    ventana.length > 0
      ? ventana.map((s) => `Sem. ${s.semanaIso}`).join(', ')
      : `Sem. ${semanaIso}`;

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="3xl">
      <ModalHeader
        title={`Generar junta · Semana ${semanaIso} (${anioIso})`}
        onClose={onClose}
      />
      <ModalBody className="space-y-2.5 text-xs text-slate-700">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-2 text-[11px] text-rose-900">
          <div className="flex flex-wrap items-center gap-1.5">
            <span>Semanas que miden el Acumulado:</span>
            <span className="inline-flex items-center rounded-md bg-white border border-rose-300 px-2 py-0.5 font-codigo font-bold text-rose-700">
              {semanasTexto}
            </span>
          </div>
          {cargando && (
            <span className="text-[11px] font-semibold text-rose-700 shrink-0">
              Recalculando...
            </span>
          )}
        </div>

        {!data ? (
          <div className="py-10 text-center text-xs text-slate-500">
            Cargando tabla de Acumulado Semanal...
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wide text-slate-600">
                  <th rowSpan={2} className="py-1.5 px-3 text-left border-r border-slate-200">
                    Departamento
                  </th>
                  <th
                    colSpan={ventana.length}
                    className="py-1.5 px-2 text-center border-t-2 border-l-2 border-b border-rose-500 bg-rose-50/70 text-rose-800"
                  >
                    <div className="inline-flex items-center justify-center gap-1.5">
                      {disponiblesAnt.length > 0 && (
                        <button
                          type="button"
                          disabled={cargando}
                          onClick={handleAgregarSemanaAnterior}
                          title="Agregar semana anterior"
                          aria-label="Agregar semana anterior"
                          className="inline-flex items-center justify-center h-5 w-5 rounded-md bg-rose-600 text-white shadow-xs hover:bg-rose-700 animate-pulse cursor-pointer disabled:opacity-40"
                        >
                          <Icon name="add" size="14px" />
                        </button>
                      )}
                      <span>% Defectos Semanal</span>
                    </div>
                  </th>
                  <th
                    rowSpan={2}
                    className="py-1.5 px-2.5 text-center border-t-2 border-r-2 border-l border-rose-500 bg-rose-50/70 text-rose-900"
                  >
                    <span className="block">Acum.</span>
                    <span className="block normal-case font-semibold text-[9px] text-rose-700 whitespace-nowrap">
                      {ventana.length <= 4
                        ? semanasTexto
                        : `Sem. ${ventana[0]!.semanaIso} a ${ventana[ventana.length - 1]!.semanaIso}`}
                    </span>
                  </th>
                </tr>

                <tr className="bg-slate-100 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wide text-slate-600">
                  {ventana.map((sem, idx) => (
                    <th
                      key={sem.yearWeek}
                      className={cn(
                        'py-1.5 px-2 text-center font-codigo border-r border-slate-200 whitespace-nowrap',
                        idx === 0 && 'border-l-2 border-l-rose-500',
                        sem.esSemanaActual && 'bg-slate-200/80 text-slate-900',
                      )}
                    >
                      <div className="inline-flex items-center justify-center gap-1.5">
                        <span>SEM. {sem.semanaIso}</span>
                        {!sem.esSemanaActual && (
                          <button
                            type="button"
                            disabled={cargando}
                            onClick={() => handleQuitarSemana(sem.semanaIso)}
                            title={`Quitar Semana ${sem.semanaIso}`}
                            aria-label={`Quitar Semana ${sem.semanaIso}`}
                            className="inline-flex items-center justify-center h-4 w-4 rounded-full bg-rose-600 text-white hover:bg-rose-700 animate-pulse cursor-pointer disabled:opacity-40"
                          >
                            <Icon name="close" size="11px" />
                          </button>
                        )}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200">
                {data.departamentos.map((fila) => {
                  const acumCumple = fila.acumulado.cumpleMetaAcumulado;
                  return (
                    <tr key={fila.claveDeptoReporte} className="hover:bg-slate-50/70">
                      <td className="py-1.5 px-3 font-bold text-slate-900 border-r border-slate-200 whitespace-nowrap">
                        {fila.nombre}
                      </td>

                      {fila.cuatroSemanas.map((celda, idx) => {
                        const esActual = ventana[idx]?.esSemanaActual ?? false;
                        const supera = celda.cumpleMeta === false;
                        const cumple =
                          celda.cumpleMeta === true &&
                          celda.paresDefectuosos > 0 &&
                          celda.porcentajeDefecto !== 0;
                        return (
                          <td
                            key={celda.yearWeek}
                            className={cn(
                              'py-1.5 px-2 text-center font-codigo border-r border-slate-200 tabular-nums whitespace-nowrap',
                              idx === 0 && 'border-l-2 border-l-rose-500',
                              esActual && supera && 'bg-rose-50/90 font-bold',
                              esActual && cumple && 'bg-emerald-50/90 font-bold',
                              supera
                                ? 'text-rose-700'
                                : cumple
                                  ? 'text-emerald-700'
                                  : 'text-slate-700',
                            )}
                          >
                            {celda.estadoProduccion === 'SIN_CAPTURA'
                              ? ''
                              : formatearPct(celda.porcentajeDefecto)}
                          </td>
                        );
                      })}

                      <td
                        className={cn(
                          'py-1.5 px-2.5 text-center font-codigo font-bold border-r-2 border-r-rose-500 bg-rose-50/20 tabular-nums whitespace-nowrap',
                          acumCumple === false && 'text-rose-700',
                          acumCumple === true &&
                            fila.acumulado.porcentajeAcumulado !== 0 &&
                            'text-emerald-700',
                          (acumCumple === null || fila.acumulado.porcentajeAcumulado === 0) &&
                            'text-slate-700',
                        )}
                      >
                        {formatearPct(fila.acumulado.porcentajeAcumulado)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>

              <tfoot>
                <tr className="bg-slate-100 border-t-2 border-slate-300 font-bold text-slate-900">
                  <td className="py-1.5 px-3 border-r border-slate-200 uppercase">TOTAL GENERAL</td>

                  {data.totales.cuatroSemanas.map((celda, idx) => {
                    const supera = celda.cumpleMeta === false;
                    const cumple =
                      celda.cumpleMeta === true &&
                      celda.defectosTotal > 0 &&
                      celda.porcentajeDefecto !== 0;
                    return (
                      <td
                        key={celda.yearWeek}
                        className={cn(
                          'py-1.5 px-2 text-center font-codigo border-r border-b-2 border-b-rose-500 border-r-slate-200 tabular-nums whitespace-nowrap',
                          idx === 0 && 'border-l-2 border-l-rose-500',
                          supera
                            ? 'text-rose-700'
                            : cumple
                              ? 'text-emerald-700'
                              : 'text-slate-900',
                        )}
                      >
                        {formatearPct(celda.porcentajeDefecto)}
                      </td>
                    );
                  })}

                  <td
                    className={cn(
                      'py-1.5 px-2.5 text-center font-codigo font-black border-r-2 border-b-2 border-rose-500 bg-rose-50/30 tabular-nums whitespace-nowrap',
                      data.totales.acumulado.cumpleMetaGeneralAcumulado === false &&
                        'text-rose-700',
                      data.totales.acumulado.cumpleMetaGeneralAcumulado === true &&
                        'text-emerald-700',
                    )}
                  >
                    {formatearPct(data.totales.acumulado.porcentajeAcumulado)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </ModalBody>
      <ModalFooter>
        <Button
          type="button"
          variant="primary"
          disabled={cargando || !data}
          onClick={handleSiguiente}
          className="inline-flex items-center gap-1.5 cursor-pointer"
        >
          <span>Siguiente</span>
          <Icon name="arrow_forward" size="16px" />
        </Button>
      </ModalFooter>
    </Modal>
  );
}
