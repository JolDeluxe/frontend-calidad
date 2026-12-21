import { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Spinner } from '@/components/ui/spinner';
import { Modal, ModalHeader, ModalBody, ModalFooter } from '@/components/ui/modal';
import { toast } from '@/components/ui/toast';
import {
  terminalesApi,
  type ConsecutivoSerieItem,
  type TerminalGestionItem,
} from '@/features/terminales/api/terminales-api';
import { generarCodigoSerieDesdeNombre } from './serie-codigo.utils';

export interface SeriesTablaProps {
  series: ConsecutivoSerieItem[];
  terminales: TerminalGestionItem[];
  isLoading: boolean;
  onSeriesUpdated: (series: ConsecutivoSerieItem[]) => void;
}

export function SeriesTabla({
  series,
  terminales,
  isLoading,
  onSeriesUpdated,
}: SeriesTablaProps) {
  const [busqueda, setBusqueda] = useState('');
  const [serieDetalle, setSerieDetalle] = useState<ConsecutivoSerieItem | null>(null);

  // Creación inline de nueva serie
  const [mostrarCrear, setMostrarCrear] = useState(false);
  const [nuevoNombre, setNuevoNombre] = useState('');
  const [nuevoCodigo, setNuevoCodigo] = useState('');
  const [codigoEditadoManual, setCodigoEditadoManual] = useState(false);
  const [creando, setCreando] = useState(false);

  // Mapear terminales y departamentos asociados por código de serie
  const infoPorSerie = useMemo(() => {
    const mapa = new Map<
      string,
      {
        terminales: TerminalGestionItem[];
        departamentosNombres: string[];
      }
    >();

    for (const s of series) {
      const asignadas = terminales.filter((t) => t.serieConsecutivo === s.codigo);
      const deptosSet = new Set<string>();
      for (const t of asignadas) {
        const lista =
          t.departamentosActivos && t.departamentosActivos.length > 0
            ? t.departamentosActivos
            : t.departamento
            ? [{ nombre: t.departamento.nombre }]
            : [];
        for (const d of lista) {
          if (d.nombre) deptosSet.add(d.nombre);
        }
      }
      mapa.set(s.codigo, {
        terminales: asignadas,
        departamentosNombres: Array.from(deptosSet).sort(),
      });
    }
    return mapa;
  }, [series, terminales]);

  const seriesFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return series;
    return series.filter(
      (s) => s.nombre.toLowerCase().includes(q) || s.codigo.toLowerCase().includes(q),
    );
  }, [series, busqueda]);

  const handleNombreChange = (val: string) => {
    setNuevoNombre(val);
    if (!codigoEditadoManual) {
      setNuevoCodigo(generarCodigoSerieDesdeNombre(val));
    }
  };

  const handleCrearSerie = async (e: React.FormEvent) => {
    e.preventDefault();
    const nombreLimpio = nuevoNombre.trim();
    const codigoLimpio = generarCodigoSerieDesdeNombre(nuevoCodigo || nombreLimpio);

    if (nombreLimpio.length < 2) {
      toast.error('Ingresa un nombre descriptivo para la serie');
      return;
    }
    if (codigoLimpio.length < 2) {
      toast.error('El código interno debe tener al menos 2 caracteres (A-Z, 0-9, _)');
      return;
    }

    setCreando(true);
    try {
      await terminalesApi.crearSerie({
        codigo: codigoLimpio,
        nombre: nombreLimpio,
      });
      const actualizadas = await terminalesApi.getSeries();
      onSeriesUpdated(actualizadas);
      setMostrarCrear(false);
      setNuevoNombre('');
      setNuevoCodigo('');
      setCodigoEditadoManual(false);
      toast.success(`Serie "${nombreLimpio}" creada correctamente`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Error al crear la serie');
    } finally {
      setCreando(false);
    }
  };

  const detalleInfo = serieDetalle ? infoPorSerie.get(serieDetalle.codigo) : null;

  return (
    <>
      <div className="flex-1 flex flex-col min-h-0 bg-app-surface border border-border rounded-xl shadow-xs overflow-hidden">
        {/* Toolbar */}
        <div className="p-3 border-b border-border/80 bg-app-surface space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="relative w-56 sm:w-72 shrink-0">
              <Icon
                name="search"
                size="16px"
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                placeholder="Buscar serie por nombre o código..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="w-full pl-8 pr-7 py-1.5 bg-white border border-slate-300 rounded-lg text-xs placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-accent/50 focus:border-brand-primary transition-all text-slate-800"
              />
              {busqueda && (
                <button
                  type="button"
                  onClick={() => setBusqueda('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  title="Limpiar búsqueda"
                >
                  <Icon name="close" size="14px" />
                </button>
              )}
            </div>

            <Button
              type="button"
              variant={mostrarCrear ? 'outline' : 'primary'}
              size="sm"
              onClick={() => setMostrarCrear((prev) => !prev)}
              className="h-8 px-3 text-xs font-bold gap-1.5 cursor-pointer"
            >
              <Icon name={mostrarCrear ? 'close' : 'add'} size="16px" />
              <span>{mostrarCrear ? 'Cancelar' : 'Nueva serie'}</span>
            </Button>
          </div>

          {mostrarCrear && (
            <form
              onSubmit={handleCrearSerie}
              className="rounded-xl border border-brand-primary/25 bg-brand-primary/5 p-3.5 space-y-2.5 animate-in fade-in duration-150"
            >
              <p className="text-[11px] text-slate-700">
                Una serie nueva comienza con su propio consecutivo independiente a partir de{' '}
                <strong className="font-mono">#1</strong>.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-700">
                    Nombre de la serie *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Cintos y Chamarras"
                    value={nuevoNombre}
                    onChange={(e) => handleNombreChange(e.target.value)}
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
                    value={nuevoCodigo}
                    onChange={(e) => {
                      setCodigoEditadoManual(true);
                      setNuevoCodigo(e.target.value.toUpperCase());
                    }}
                    maxLength={40}
                    className="w-full h-8 px-2.5 border border-slate-300 rounded-lg text-xs font-mono uppercase bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-accent/40"
                  />
                </div>
                <div className="flex justify-end sm:justify-start">
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={creando || nuevoNombre.trim().length < 2}
                    className="h-8 px-4 text-xs font-bold cursor-pointer"
                  >
                    {creando ? 'Guardando...' : 'Crear serie'}
                  </Button>
                </div>
              </div>
            </form>
          )}
        </div>

        {/* Tabla de Series */}
        <div className="flex-1 overflow-auto min-h-[300px]">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead className="sticky top-0 z-10 bg-slate-100 border-b border-border text-[11px] font-bold uppercase tracking-wider text-text-secondary select-none">
              <tr>
                <th className="py-2.5 px-4">Serie</th>
                <th className="py-2.5 px-4 text-right">Último</th>
                <th className="py-2.5 px-4 text-right">Siguiente</th>
                <th className="py-2.5 px-4 text-center">Terminales</th>
                <th className="py-2.5 px-4 text-center">Departamentos</th>
                <th className="py-2.5 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60 text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="text-center py-12">
                    <div className="inline-flex items-center gap-2 text-text-muted">
                      <Spinner size="md" />
                      <span>Cargando series de consecutivos...</span>
                    </div>
                  </td>
                </tr>
              ) : seriesFiltradas.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-text-muted">
                    <Icon
                      name="tag"
                      size="32px"
                      className="mx-auto mb-2 opacity-40 text-slate-400"
                    />
                    <p className="font-semibold text-slate-700">No se encontraron series</p>
                    <p className="text-[11px] text-slate-400">
                      Crea una nueva serie para iniciar una numeración independiente
                    </p>
                  </td>
                </tr>
              ) : (
                seriesFiltradas.map((s) => {
                  const info = infoPorSerie.get(s.codigo);
                  const cantDeptos = info?.departamentosNombres.length ?? 0;
                  return (
                    <tr key={s.codigo} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4">
                        <div className="text-sm font-black text-slate-900 leading-snug">
                          {s.nombre}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                          {s.codigo}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <span className="font-mono text-sm font-black text-slate-900 tabular-nums">
                          #{s.ultimoConsecutivo.toLocaleString('es-MX')}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <span className="font-mono text-sm font-bold text-brand-primary tabular-nums">
                          #{(s.ultimoConsecutivo + 1).toLocaleString('es-MX')}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center font-semibold text-slate-700 tabular-nums">
                        {s.terminalesCount}
                      </td>
                      <td className="py-3 px-4 text-center font-semibold text-slate-700 tabular-nums">
                        {cantDeptos}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setSerieDetalle(s)}
                          className="h-7.5 px-2.5 text-[11px] font-bold text-slate-700 bg-white border-slate-300 hover:bg-slate-50 cursor-pointer"
                        >
                          Ver detalle
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-3.5 border-t border-border bg-app-surface text-xs rounded-b-xl select-none">
          <span className="text-text-secondary">
            Mostrando{' '}
            <strong className="text-text-primary font-bold">{seriesFiltradas.length}</strong> de{' '}
            <strong className="text-text-primary font-bold">{series.length}</strong> series
            registradas
          </span>
          <span className="text-[11px] text-slate-400">
            Solo lectura · Los contadores no se reinician ni se eliminan
          </span>
        </div>
      </div>

      {/* Modal de detalle (solo lectura) */}
      <Modal
        isOpen={Boolean(serieDetalle)}
        onClose={() => setSerieDetalle(null)}
        className="max-w-lg w-full"
      >
        <ModalHeader
          title={serieDetalle ? `Serie: ${serieDetalle.nombre}` : 'Detalle de serie'}
          onClose={() => setSerieDetalle(null)}
        />
        {serieDetalle && (
          <>
            <ModalBody className="space-y-4 pt-2 text-xs">
              {/* Resumen numérico */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Código interno
                  </p>
                  <p className="font-mono text-sm font-bold text-slate-800 mt-0.5">
                    {serieDetalle.codigo}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Creada el{' '}
                    {new Date(serieDetalle.fechaCreacion).toLocaleDateString('es-MX', {
                      dateStyle: 'medium',
                    })}
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Último
                    </p>
                    <p className="font-mono text-xl font-black text-slate-900 tabular-nums">
                      #{serieDetalle.ultimoConsecutivo.toLocaleString('es-MX')}
                    </p>
                  </div>
                  <div className="h-9 w-px bg-slate-200" aria-hidden="true" />
                  <div className="text-right">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-brand-primary">
                      Siguiente
                    </p>
                    <p className="font-mono text-xl font-black text-brand-primary tabular-nums">
                      #{(serieDetalle.ultimoConsecutivo + 1).toLocaleString('es-MX')}
                    </p>
                  </div>
                </div>
              </div>

              {/* Terminales asignadas */}
              <div className="space-y-2">
                <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                  Terminales que utilizan esta serie ({detalleInfo?.terminales.length ?? 0})
                </h4>
                {!detalleInfo || detalleInfo.terminales.length === 0 ? (
                  <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
                    Ninguna terminal asignada actualmente.
                  </p>
                ) : (
                  <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden">
                    {detalleInfo.terminales.map((t) => {
                      const activa = t.estado === 'ACTIVO' && !t.fechaRevocacion;
                      const deptos =
                        t.departamentosActivos && t.departamentosActivos.length > 0
                          ? t.departamentosActivos.map((d) => d.nombre).join(' · ')
                          : t.departamento?.nombre || '—';
                      return (
                        <div
                          key={t.id}
                          className="flex items-center justify-between gap-2 px-3 py-2.5 bg-white"
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 truncate">{t.nombre}</p>
                            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 truncate">
                              {deptos}
                            </p>
                          </div>
                          <span
                            className={`text-[10px] font-bold shrink-0 ${
                              activa ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {activa ? 'Activa' : 'Inactiva'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Nota de integridad */}
              <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200/80 rounded-lg px-3 py-2 leading-relaxed">
                Para proteger la trazabilidad de los registros históricos, las series no se pueden
                eliminar ni reiniciar desde esta vista.
              </p>
            </ModalBody>
            <ModalFooter className="flex justify-end border-t border-border pt-3">
              <Button variant="outline" size="sm" onClick={() => setSerieDetalle(null)}>
                Cerrar
              </Button>
            </ModalFooter>
          </>
        )}
      </Modal>
    </>
  );
}
