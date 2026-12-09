import { useEffect, useState } from 'react';
import { Modal, ModalHeader, ModalBody, ModalFooter } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/http-client';
import { datosGApi } from '../api/datos-g-api';
import type {
  CapacidadesDatosG,
  DepartamentoProduccionEditable,
  ProduccionSemanalDetalleResponse,
  SemanaResumenInfo,
} from '../types/datos-g.types';

interface CapturaProduccionModalProps {
  isOpen: boolean;
  onClose: () => void;
  anioIso: number;
  semanaIso: number;
  aniosDisponibles?: number[];
  ultimaConcluida?: SemanaResumenInfo;
  lineaId?: number;
  capacidades: CapacidadesDatosG;
  onSaved: () => void;
}

export function CapturaProduccionModal({
  isOpen,
  onClose,
  anioIso,
  semanaIso,
  aniosDisponibles,
  ultimaConcluida,
  lineaId,
  capacidades,
  onSaved,
}: CapturaProduccionModalProps) {
  const [anioSel, setAnioSel] = useState(anioIso);
  const [semanaSel, setSemanaSel] = useState(semanaIso);
  const [detalle, setDetalle] = useState<ProduccionSemanalDetalleResponse | null>(null);
  const [valores, setValores] = useState<Record<string, string>>({});
  const [devoluciones, setDevoluciones] = useState<Record<string, string>>({});
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setAnioSel(anioIso);
    setSemanaSel(semanaIso);
  }, [isOpen, anioIso, semanaIso]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelado = false;

    const cargar = async () => {
      setCargando(true);
      setErrorLocal(null);
      try {
        const res = await datosGApi.getProduccionSemanal(anioSel, semanaSel, lineaId);
        if (cancelado) return;
        setDetalle(res);
        const initial: Record<string, string> = {};
        const initialDev: Record<string, string> = {};
        for (const d of res.departamentos) {
          initial[d.claveDeptoReporte] =
            d.produccionPares !== null ? String(d.produccionPares) : '';
          initialDev[d.claveDeptoReporte] =
            d.devolucionesPares !== null ? String(d.devolucionesPares) : '';
        }
        setValores(initial);
        setDevoluciones(initialDev);
      } catch (err) {
        if (cancelado) return;
        const msg =
          err instanceof ApiError
            ? err.message
            : 'No se pudo cargar la producción semanal.';
        setErrorLocal(msg);
      } finally {
        if (!cancelado) setCargando(false);
      }
    };

    void cargar();
    return () => {
      cancelado = true;
    };
  }, [isOpen, anioSel, semanaSel, lineaId]);

  const listaAnios =
    aniosDisponibles && aniosDisponibles.length > 0 ? aniosDisponibles : [anioSel];
  const maxSemanaAnio =
    ultimaConcluida && anioSel === ultimaConcluida.anioIso
      ? ultimaConcluida.semanaIso
      : 52;
  const yearWeekSel = anioSel * 100 + semanaSel;
  const puedeAvanzar = !ultimaConcluida || yearWeekSel < ultimaConcluida.yearWeek;

  const moverSemanaAnterior = () => {
    if (semanaSel > 1) {
      setSemanaSel(semanaSel - 1);
    } else {
      const anioAnt = anioSel - 1;
      if (listaAnios.includes(anioAnt)) {
        setAnioSel(anioAnt);
        setSemanaSel(52);
      }
    }
  };

  const moverSemanaSiguiente = () => {
    if (!puedeAvanzar) return;
    if (semanaSel < maxSemanaAnio) {
      setSemanaSel(semanaSel + 1);
    } else {
      const anioSig = anioSel + 1;
      if (listaAnios.includes(anioSig)) {
        setAnioSel(anioSig);
        setSemanaSel(1);
      }
    }
  };

  const puedeEditar = capacidades.puedeCapturarProduccion;

  const deptosVisibles: DepartamentoProduccionEditable[] = (
    detalle?.departamentos || []
  ).filter((d) => d.incluirEnReporte);

  const actualizarValor = (clave: string, valor: string) => {
    if (valor !== '' && !/^\d+$/.test(valor)) return;
    setValores((prev) => ({
      ...prev,
      [clave]: valor,
    }));
    if (valor.trim() === '') {
      setDevoluciones((prev) => ({
        ...prev,
        [clave]: '',
      }));
    }
  };

  const actualizarDevolucion = (clave: string, valor: string) => {
    if (valor !== '' && !/^\d+$/.test(valor)) return;
    setDevoluciones((prev) => ({
      ...prev,
      [clave]: valor,
    }));
  };

  const handleGuardar = async () => {
    if (!detalle || !puedeEditar) return;
    setErrorLocal(null);

    const registros = deptosVisibles.map((d) => {
      const raw = (valores[d.claveDeptoReporte] ?? '').trim();
      const rawDev = (devoluciones[d.claveDeptoReporte] ?? '').trim();
      return {
        claveDeptoReporte: d.claveDeptoReporte,
        departamentoId: d.departamentoId,
        departamentoCodigoExterno: d.esExternoSinCatalogo ? d.codigo : null,
        departamentoNombreExterno: d.esExternoSinCatalogo ? d.nombre : null,
        produccionPares: raw === '' ? null : Number(raw),
        devolucionesPares: raw === '' || rawDev === '' ? null : Number(rawDev),
      };
    });

    setGuardando(true);
    try {
      await datosGApi.guardarProduccionSemanal({
        anioIso: anioSel,
        semanaIso: semanaSel,
        registros,
      });
      toast.success(`Producción guardada para la Semana ${detalle.semana.semanaIso}`);
      onSaved();
      onClose();
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Error al guardar la producción semanal.';
      setErrorLocal(msg);
      toast.error(msg);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="3xl">
      <ModalHeader title="Capturar Producción Semanal" onClose={onClose} />

      <ModalBody className="space-y-4">
        <div className="flex flex-col gap-2 pb-3 border-b border-border/60">
          <div className="flex items-center justify-between gap-2 w-full">
            <button
              type="button"
              disabled={cargando || guardando}
              onClick={moverSemanaAnterior}
              title="Semana anterior"
              aria-label="Semana anterior"
              className="h-9 w-9 shrink-0 inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 cursor-pointer disabled:opacity-40"
            >
              <Icon name="chevron_left" size="20px" />
            </button>

            <div className="flex items-center justify-center gap-2 flex-1">
              <select
                value={anioSel}
                disabled={cargando || guardando}
                onChange={(e) => {
                  const nuevoAnio = Number(e.target.value);
                  setAnioSel(nuevoAnio);
                  if (
                    ultimaConcluida &&
                    nuevoAnio === ultimaConcluida.anioIso &&
                    semanaSel > ultimaConcluida.semanaIso
                  ) {
                    setSemanaSel(ultimaConcluida.semanaIso);
                  }
                }}
                aria-label="Año"
                className="h-9 min-w-[92px] bg-white border border-slate-300 rounded-lg px-3 text-sm text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-brand-accent/50 cursor-pointer"
              >
                {listaAnios.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>

              <select
                value={semanaSel}
                disabled={cargando || guardando}
                onChange={(e) => setSemanaSel(Number(e.target.value))}
                aria-label="Semana"
                className="h-9 min-w-[132px] bg-white border border-slate-300 rounded-lg px-3 text-sm text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-brand-accent/50 cursor-pointer"
              >
                {Array.from({ length: maxSemanaAnio }, (_, idx) => idx + 1).map((w) => (
                  <option key={w} value={w}>
                    Semana {w}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              disabled={cargando || guardando || !puedeAvanzar}
              onClick={moverSemanaSiguiente}
              title="Semana siguiente"
              aria-label="Semana siguiente"
              className="h-9 w-9 shrink-0 inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Icon name="chevron_right" size="20px" />
            </button>
          </div>

          {detalle && (
            <p className="text-xs text-slate-500 text-center">
              {detalle.semana.label}
            </p>
          )}
        </div>

        {cargando ? (
          <div className="py-10 text-center text-sm text-slate-500">
            Cargando departamentos...
          </div>
        ) : detalle ? (
          <>

            {errorLocal && (
              <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-rose-900 font-medium">
                {errorLocal}
              </div>
            )}

            <div className="border border-border rounded-xl overflow-hidden bg-white">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-app-surface-muted/60 border-b border-border text-xs uppercase text-text-secondary font-semibold">
                    <th className="py-2.5 px-4">Departamento</th>
                    <th className="py-2.5 px-4 text-right">Defectos</th>
                    <th className="py-2.5 px-4 text-right w-40">Producción</th>
                    <th className="py-2.5 px-4 text-right w-40">Devoluciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {deptosVisibles.map((d) => {
                    const valor = valores[d.claveDeptoReporte] ?? '';
                    const valorDev = devoluciones[d.claveDeptoReporte] ?? '';
                    const sinProduccion = valor.trim() === '';
                    const esCeroConDefectos =
                      valor.trim() === '0' && d.paresDefectuososSemana > 0;

                    return (
                      <tr key={d.claveDeptoReporte} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 font-semibold text-slate-800">
                          {d.nombre}
                        </td>
                        <td className="py-2.5 px-4 text-right font-codigo text-slate-600 tabular-nums">
                          {d.paresDefectuososSemana.toLocaleString('es-MX')}
                        </td>
                        <td className="py-2 px-4">
                          <input
                            type="text"
                            inputMode="numeric"
                            disabled={!puedeEditar || guardando}
                            value={valor}
                            onChange={(e) =>
                              actualizarValor(d.claveDeptoReporte, e.target.value)
                            }
                            placeholder="Sin captura"
                            className={`w-full rounded-lg border px-3 py-1.5 font-codigo text-sm text-right focus:outline-none focus:ring-2 ${
                              esCeroConDefectos
                                ? 'border-rose-400 bg-rose-50 text-rose-900 focus:ring-rose-300'
                                : 'border-slate-300 bg-white text-slate-900 focus:ring-marca-primario/25'
                            } disabled:bg-slate-100 disabled:text-slate-500`}
                          />
                          {esCeroConDefectos && (
                            <span
                              title={`Hay ${d.paresDefectuososSemana} defectos capturados con producción 0`}
                              className="block text-[11px] text-rose-700 text-right mt-0.5 whitespace-nowrap"
                            >
                              Prod. en 0
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-4">
                          <input
                            type="text"
                            inputMode="numeric"
                            disabled={!puedeEditar || guardando || sinProduccion}
                            value={valorDev}
                            onChange={(e) =>
                              actualizarDevolucion(d.claveDeptoReporte, e.target.value)
                            }
                            placeholder={sinProduccion ? 'Captura prod.' : 'Sin captura'}
                            title={
                              sinProduccion
                                ? 'Captura primero la producción del departamento'
                                : 'Devoluciones de la semana'
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-codigo text-sm text-right text-slate-900 focus:outline-none focus:ring-2 focus:ring-marca-primario/25 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <div className="py-8 text-center text-sm text-rose-700">
            {errorLocal || 'No se encontró información disponible.'}
          </div>
        )}
      </ModalBody>

      <ModalFooter>
        <Button variant="cancelar" onClick={onClose} disabled={guardando}>
          Cancelar
        </Button>
        {puedeEditar && (
          <Button
            variant="guardar"
            icon="save"
            isLoading={guardando}
            disabled={cargando || !detalle}
            onClick={() => void handleGuardar()}
          >
            Guardar
          </Button>
        )}
      </ModalFooter>
    </Modal>
  );
}
