import { useState, useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Modal, ModalHeader, ModalBody, ModalFooter } from '@/components/ui/modal';
import { toast } from '@/components/ui/toast';
import {
  terminalesApi,
  type ConsecutivoSerieItem,
  type TerminalGestionItem,
} from '@/features/terminales/api/terminales-api';
import type { Departamento } from '@/features/departamentos/types/departamentos.types';
import { generarCodigoSerieDesdeNombre } from './serie-codigo.utils';

export interface TerminalConfigModalProps {
  isOpen: boolean;
  modo: 'alta' | 'editar';
  terminal?: TerminalGestionItem | null;
  departamentos: Departamento[];
  series: ConsecutivoSerieItem[];
  onClose: () => void;
  onSeriesUpdated: (series: ConsecutivoSerieItem[]) => void;
  onSubmitAlta?: (data: {
    nombre: string;
    departamentosIds: number[];
    serieConsecutivo?: string;
  }) => Promise<void>;
  onSubmitEditar?: (data: {
    terminal: TerminalGestionItem;
    nombre: string;
    departamentosIds: number[];
    serieConsecutivo: string;
  }) => Promise<void>;
}

export function TerminalConfigModal({
  isOpen,
  modo,
  terminal,
  departamentos,
  series,
  onClose,
  onSeriesUpdated,
  onSubmitAlta,
  onSubmitEditar,
}: TerminalConfigModalProps) {
  const [nombre, setNombre] = useState('');
  const [deptosIds, setDeptosIds] = useState<number[]>([]);
  const [serieCodigo, setSerieCodigo] = useState('');
  const [cargandoSugerencia, setCargandoSugerencia] = useState(false);
  const [guardando, setGuardando] = useState(false);

  // Creación inline de nueva serie
  const [mostrarCrearSerie, setMostrarCrearSerie] = useState(false);
  const [nuevaSerieNombre, setNuevaSerieNombre] = useState('');
  const [nuevaSerieCodigo, setNuevaSerieCodigo] = useState('');
  const [codigoEditadoManual, setCodigoEditadoManual] = useState(false);
  const [creandoSerie, setCreandoSerie] = useState(false);

  // Inicializar estado al abrir el modal
  useEffect(() => {
    if (!isOpen) return;

    setMostrarCrearSerie(false);
    setNuevaSerieNombre('');
    setNuevaSerieCodigo('');
    setCodigoEditadoManual(false);

    if (modo === 'editar' && terminal) {
      setNombre(terminal.nombre);
      const ids =
        terminal.departamentosIds && terminal.departamentosIds.length > 0
          ? terminal.departamentosIds
          : [terminal.departamentoId];
      setDeptosIds(ids);
      setSerieCodigo(terminal.serieConsecutivo || '');
    } else {
      setNombre('');
      setDeptosIds([]);
      setSerieCodigo('');
    }
  }, [isOpen, modo, terminal]);

  const serieSeleccionada = useMemo(
    () => series.find((s) => s.codigo === serieCodigo) || null,
    [series, serieCodigo],
  );

  const deptosSeleccionados = useMemo(
    () =>
      deptosIds
        .map((id) => departamentos.find((d) => d.id === id))
        .filter((d): d is Departamento => Boolean(d)),
    [deptosIds, departamentos],
  );

  const sugerirNombreParaAlta = async (deptoId: number) => {
    try {
      setCargandoSugerencia(true);
      const nombreAuto = await terminalesApi.sugerirNombre(deptoId);
      setNombre(nombreAuto);
    } catch {
      const dep = departamentos.find((d) => d.id === deptoId);
      setNombre(`PC-${dep ? dep.codigo.toUpperCase() : 'TERMINAL'}-01`);
    } finally {
      setCargandoSugerencia(false);
    }
  };

  const toggleDepto = (deptoId: number) => {
    setDeptosIds((prev) => {
      const existe = prev.includes(deptoId);
      if (existe) {
        if (modo === 'editar' && prev.length <= 1) {
          toast.warning('La terminal debe tener al menos un departamento asignado');
          return prev;
        }
        return prev.filter((id) => id !== deptoId);
      }
      const next = [...prev, deptoId];
      if (modo === 'alta' && next.length === 1 && !nombre.trim()) {
        void sugerirNombreParaAlta(deptoId);
      }
      return next;
    });
  };

  const marcarPrincipal = (deptoId: number) => {
    setDeptosIds((prev) => {
      if (!prev.includes(deptoId) || prev[0] === deptoId) return prev;
      return [deptoId, ...prev.filter((id) => id !== deptoId)];
    });
  };

  const handleNombreNuevaSerieChange = (val: string) => {
    setNuevaSerieNombre(val);
    if (!codigoEditadoManual) {
      setNuevaSerieCodigo(generarCodigoSerieDesdeNombre(val));
    }
  };

  const handleCrearSerieInline = async () => {
    const nombreLimpio = nuevaSerieNombre.trim();
    const codigoLimpio = generarCodigoSerieDesdeNombre(nuevaSerieCodigo || nombreLimpio);

    if (nombreLimpio.length < 2) {
      toast.error('Ingresa un nombre descriptivo para la serie');
      return;
    }
    if (codigoLimpio.length < 2) {
      toast.error('El código interno debe tener al menos 2 caracteres (A-Z, 0-9, _)');
      return;
    }

    setCreandoSerie(true);
    try {
      const creada = await terminalesApi.crearSerie({
        codigo: codigoLimpio,
        nombre: nombreLimpio,
      });
      const actualizadas = await terminalesApi.getSeries();
      onSeriesUpdated(actualizadas);
      setSerieCodigo(creada.codigo);
      setMostrarCrearSerie(false);
      setNuevaSerieNombre('');
      setNuevaSerieCodigo('');
      setCodigoEditadoManual(false);
      toast.success(`Serie "${creada.nombre}" creada y seleccionada`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Error al crear la serie');
    } finally {
      setCreandoSerie(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (deptosIds.length === 0) {
      toast.error('Debe seleccionar al menos un departamento');
      return;
    }

    const nombreLimpio = nombre.trim();
    if (modo === 'editar' && nombreLimpio.length < 2) {
      toast.error('El nombre de la terminal debe tener al menos 2 caracteres');
      return;
    }

    setGuardando(true);
    try {
      if (modo === 'alta' && onSubmitAlta) {
        await onSubmitAlta({
          nombre: nombreLimpio,
          departamentosIds: deptosIds,
          serieConsecutivo: serieCodigo.trim() || undefined,
        });
      } else if (modo === 'editar' && terminal && onSubmitEditar) {
        await onSubmitEditar({
          terminal,
          nombre: nombreLimpio,
          departamentosIds: deptosIds,
          serieConsecutivo: serieCodigo.trim().toUpperCase(),
        });
      }
    } finally {
      setGuardando(false);
    }
  };

  if (!isOpen) return null;

  const titulo = modo === 'alta' ? 'Nueva terminal de captura' : `Configurar ${terminal?.nombre}`;
  const subtituloLugar =
    deptosSeleccionados.length >= 2
      ? nombre.trim() || terminal?.nombre || 'esta estación'
      : deptosSeleccionados[0]?.nombre || '—';

  return (
    <Modal isOpen={isOpen} onClose={onClose} className="max-w-xl w-full">
      <ModalHeader title={titulo} onClose={onClose} />
      <form onSubmit={handleSubmit}>
        <ModalBody className="space-y-5 pt-2 text-xs">
          {/* 01. IDENTIFICACIÓN */}
          <section className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] font-black text-brand-primary">01</span>
              <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                Identificación
              </h3>
            </div>
            <div className="relative">
              <input
                type="text"
                required
                minLength={2}
                maxLength={60}
                value={cargandoSugerencia ? 'Calculando sugerencia...' : nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej. SIGMA, PC-CORTE-01, MESA-CONTROL"
                className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg text-sm font-bold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-accent/40 focus:border-brand-primary"
              />
              {cargandoSugerencia && (
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
                  <Icon name="sync" size="15px" className="animate-spin" />
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500">
              Nombre visible con el que los administradores identificarán esta estación.
            </p>
          </section>

          <hr className="border-slate-100" />

          {/* 02. DEPARTAMENTOS ASIGNADOS */}
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] font-black text-brand-primary">02</span>
                <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                  Departamentos asignados
                </h3>
              </div>
              <span className="text-[11px] font-medium text-slate-500">
                {deptosIds.length}{' '}
                {deptosIds.length === 1 ? 'seleccionado' : 'seleccionados'}
              </span>
            </div>

            <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100 bg-white">
              {departamentos.map((d) => {
                const seleccionado = deptosIds.includes(d.id);
                const esPrincipal = deptosIds[0] === d.id;
                return (
                  <div
                    key={d.id}
                    className={`flex items-center justify-between gap-2 px-3 py-2 transition-colors ${
                      seleccionado ? 'bg-slate-50/90' : 'hover:bg-slate-50/60'
                    }`}
                  >
                    <label className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
                      <input
                        type="checkbox"
                        checked={seleccionado}
                        onChange={() => toggleDepto(d.id)}
                        className="rounded border-slate-300 text-brand-primary focus:ring-brand-primary w-4 h-4 cursor-pointer shrink-0"
                      />
                      <span
                        className={`uppercase text-xs truncate ${
                          seleccionado ? 'font-bold text-slate-900' : 'font-medium text-slate-600'
                        }`}
                      >
                        {d.nombre}
                      </span>
                    </label>

                    {seleccionado && (
                      <div className="shrink-0">
                        {esPrincipal ? (
                          <span className="text-[10px] font-bold uppercase tracking-wide text-brand-primary">
                            Principal
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => marcarPrincipal(d.id)}
                            className="text-[10px] font-semibold text-slate-500 hover:text-brand-primary cursor-pointer underline-offset-2 hover:underline"
                          >
                            Hacer principal
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {deptosSeleccionados.length > 0 && (
              <p className="text-[11px] text-slate-500 leading-relaxed">
                {deptosSeleccionados.length === 1 ? (
                  <>
                    Estación individual · Los defectos capturados se registran en{' '}
                    <strong className="text-slate-700 uppercase">{subtituloLugar}</strong>.
                  </>
                ) : (
                  <>
                    Estación compartida · Defectos propios se asignan a su departamento; externos
                    se registran en{' '}
                    <strong className="text-slate-700 uppercase">{subtituloLugar}</strong>.
                  </>
                )}
              </p>
            )}
          </section>

          <hr className="border-slate-100" />

          {/* 03. NUMERACIÓN DE DEFECTOS */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] font-black text-brand-primary">03</span>
                <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                  Numeración de defectos
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setMostrarCrearSerie((prev) => !prev)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-primary hover:underline cursor-pointer"
              >
                <Icon name={mostrarCrearSerie ? 'close' : 'add'} size="14px" />
                <span>{mostrarCrearSerie ? 'Cancelar nueva serie' : 'Crear nueva serie'}</span>
              </button>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-slate-600">
                Serie de consecutivos
              </label>
              <select
                value={serieCodigo}
                onChange={(e) => setSerieCodigo(e.target.value)}
                className="w-full h-9 px-3 border border-slate-300 rounded-lg text-xs font-semibold bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-accent/40 focus:border-brand-primary"
              >
                <option value="">— Sin serie asignada —</option>
                {series.map((s) => (
                  <option key={s.codigo} value={s.codigo}>
                    {s.nombre} ({s.codigo}) · Último #{s.ultimoConsecutivo}
                  </option>
                ))}
              </select>
            </div>

            {/* Vista previa clara de la numeración */}
            {serieSeleccionada ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Serie seleccionada
                  </p>
                  <p className="text-sm font-black text-slate-900 truncate">
                    {serieSeleccionada.nombre}
                  </p>
                  <p className="text-[11px] font-mono text-slate-500">
                    Código: {serieSeleccionada.codigo}
                  </p>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-right">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Último
                    </p>
                    <p className="font-mono text-lg font-black text-slate-800 tabular-nums leading-tight">
                      #{serieSeleccionada.ultimoConsecutivo.toLocaleString('es-MX')}
                    </p>
                  </div>
                  <div className="h-8 w-px bg-slate-200" aria-hidden="true" />
                  <div className="text-right">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-brand-primary">
                      Siguiente
                    </p>
                    <p className="font-mono text-lg font-black text-brand-primary tabular-nums leading-tight">
                      #{(serieSeleccionada.ultimoConsecutivo + 1).toLocaleString('es-MX')}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-[11px] text-amber-700 font-medium bg-amber-50/80 border border-amber-200/80 rounded-lg px-3 py-2">
                Sin serie asignada. La terminal no podrá registrar capturas hasta seleccionar o
                crear una serie.
              </p>
            )}

            {/* Formulario inline desplegable para crear nueva serie */}
            {mostrarCrearSerie && (
              <div className="rounded-xl border border-brand-primary/25 bg-brand-primary/5 p-3.5 space-y-2.5 animate-in fade-in duration-150">
                <p className="text-[11px] text-slate-700">
                  Una serie nueva comienza con su propio consecutivo independiente a partir de{' '}
                  <strong className="font-mono">#1</strong>.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-700">
                      Nombre de la serie *
                    </label>
                    <input
                      type="text"
                      placeholder="Ej. Cintos y Chamarras"
                      value={nuevaSerieNombre}
                      onChange={(e) => handleNombreNuevaSerieChange(e.target.value)}
                      maxLength={100}
                      className="w-full h-8 px-2.5 border border-slate-300 rounded-lg text-xs bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-accent/40"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-700">
                      Código interno
                    </label>
                    <input
                      type="text"
                      placeholder="CINTOS_Y_CHAMARRAS"
                      value={nuevaSerieCodigo}
                      onChange={(e) => {
                        setCodigoEditadoManual(true);
                        setNuevaSerieCodigo(e.target.value.toUpperCase());
                      }}
                      maxLength={40}
                      className="w-full h-8 px-2.5 border border-slate-300 rounded-lg text-xs font-mono uppercase bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-accent/40"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-0.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setMostrarCrearSerie(false);
                      setNuevaSerieNombre('');
                      setNuevaSerieCodigo('');
                      setCodigoEditadoManual(false);
                    }}
                    className="h-7 px-3 text-xs cursor-pointer"
                  >
                    Cancelar
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    disabled={creandoSerie || nuevaSerieNombre.trim().length < 2}
                    onClick={() => void handleCrearSerieInline()}
                    className="h-7 px-3 text-xs cursor-pointer"
                  >
                    {creandoSerie ? 'Creando...' : 'Crear y seleccionar'}
                  </Button>
                </div>
              </div>
            )}
          </section>
        </ModalBody>

        <ModalFooter className="flex justify-end gap-2 border-t border-border pt-3">
          <Button variant="outline" size="sm" type="button" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            size="sm"
            type="submit"
            disabled={guardando || deptosIds.length === 0 || cargandoSugerencia}
          >
            {guardando
              ? 'Guardando...'
              : modo === 'alta'
              ? 'Crear terminal'
              : 'Guardar cambios'}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
