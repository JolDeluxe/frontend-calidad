import { useEffect, useMemo, useState } from 'react';
import { Modal, ModalHeader, ModalBody, ModalFooter } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/http-client';
import { datosGApi } from '../api/datos-g-api';
import type {
  ConfiguracionDeptoItem,
  GuardarConfiguracionVigenciaPayload,
  HistorialVigenciaItem,
  SemanaResumenInfo,
} from '../types/datos-g.types';

interface ConfiguracionMetricasModalProps {
  isOpen: boolean;
  onClose: () => void;
  semanaEnCursoPlanta: SemanaResumenInfo;
  lineaId?: number;
  puedeConfigurar: boolean;
  onSaved: () => void;
}

interface DraftCfgRow {
  claveDeptoReporte: string;
  departamentoId: number | null;
  codigo: string;
  nombre: string;
  incluirEnReporte: boolean;
  metaTexto: string;
}

export function ConfiguracionMetricasModal({
  isOpen,
  onClose,
  semanaEnCursoPlanta,
  lineaId,
  puedeConfigurar,
  onSaved,
}: ConfiguracionMetricasModalProps) {
  const [filas, setFilas] = useState<DraftCfgRow[]>([]);
  const [metaGeneralTexto, setMetaGeneralTexto] = useState<string>('4.00');
  const [filasExternas, setFilasExternas] = useState<ConfiguracionDeptoItem[]>([]);
  const [historial, setHistorial] = useState<HistorialVigenciaItem[]>([]);
  const [vistaTab, setVistaTab] = useState<'vigente' | 'historial'>('vigente');
  const [aniosExpandidos, setAniosExpandidos] = useState<Record<number, boolean>>({});
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  // Mini-modal de confirmación de año al guardar
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [anioDestino, setAnioDestino] = useState<number>(semanaEnCursoPlanta.anioIso);

  const cargarConfiguracion = async (anio: number, semana: number) => {
    setCargando(true);
    setErrorLocal(null);
    try {
      const res = await datosGApi.getConfiguracion(anio, semana, lineaId);
      const catalogados = res.departamentos.filter((d) => !d.esExternoSinCatalogo);
      const externos = res.departamentos.filter((d) => d.esExternoSinCatalogo);

      setFilas(
        catalogados.map((d: ConfiguracionDeptoItem) => ({
          claveDeptoReporte: d.claveDeptoReporte,
          departamentoId: d.departamentoId,
          codigo: d.codigo,
          nombre: d.nombre,
          incluirEnReporte: d.incluirEnReporte,
          metaTexto: d.metaDefectoPct !== null ? d.metaDefectoPct.toFixed(2) : '',
        })),
      );
      setFilasExternas(externos);
      setMetaGeneralTexto(
        res.metaGeneralPct !== null && res.metaGeneralPct !== undefined
          ? res.metaGeneralPct.toFixed(2)
          : '4.00',
      );
      setHistorial(res.historialVigencias);

      // Expandir el año más reciente por defecto en Historial
      const aniosUnicos = Array.from(
        new Set(res.historialVigencias.map((h) => h.anioIsoVigencia)),
      ).sort((a, b) => b - a);
      if (aniosUnicos.length > 0) {
        setAniosExpandidos({ [aniosUnicos[0]!]: true });
      }
    } catch (err) {
      setErrorLocal(
        err instanceof ApiError
          ? err.message
          : 'No se pudo cargar la configuración.',
      );
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setVistaTab('vigente');
    setConfirmOpen(false);
    setAnioDestino(semanaEnCursoPlanta.anioIso);
    void cargarConfiguracion(semanaEnCursoPlanta.anioIso, semanaEnCursoPlanta.semanaIso);
  }, [isOpen, semanaEnCursoPlanta.anioIso, semanaEnCursoPlanta.semanaIso, lineaId]);

  const historialPorAnio = useMemo(() => {
    // Una sola meta anual por departamento dentro de cada año (la más reciente registrada)
    const mapa = new Map<number, Map<string, HistorialVigenciaItem>>();
    for (const h of historial) {
      if (h.metaDefectoPct === null) continue;
      let porDepto = mapa.get(h.anioIsoVigencia);
      if (!porDepto) {
        porDepto = new Map<string, HistorialVigenciaItem>();
        mapa.set(h.anioIsoVigencia, porDepto);
      }
      const existente = porDepto.get(h.claveDeptoReporte);
      if (!existente || h.vigenteDesdeYearWeek > existente.vigenteDesdeYearWeek) {
        porDepto.set(h.claveDeptoReporte, h);
      }
    }
    return Array.from(mapa.entries())
      .sort((a, b) => b[0] - a[0])
      .map(
        ([anio, porDepto]) =>
          [
            anio,
            Array.from(porDepto.values()).sort((a, b) => a.ordenReporte - b.ordenReporte),
          ] as [number, HistorialVigenciaItem[]],
      );
  }, [historial]);

  const actualizarFila = (clave: string, patch: Partial<DraftCfgRow>) => {
    setFilas((prev) =>
      prev.map((f) => (f.claveDeptoReporte === clave ? { ...f, ...patch } : f)),
    );
  };

  const reordenarPorDrop = (origen: number, destino: number) => {
    if (origen === destino || origen < 0 || destino < 0) return;
    setFilas((prev) => {
      const copia = [...prev];
      const [item] = copia.splice(origen, 1);
      if (!item) return prev;
      copia.splice(destino, 0, item);
      return copia;
    });
  };

  const validarFilas = () => {
    const mgTrim = metaGeneralTexto.trim();
    const mgNum = Number(mgTrim);
    if (mgTrim === '' || Number.isNaN(mgNum) || mgNum < 0 || mgNum > 100) {
      setErrorLocal('La meta general anual debe ser un número entre 0 y 100%.');
      return false;
    }

    for (const f of filas) {
      const metaTrim = f.metaTexto.trim();
      if (f.incluirEnReporte && metaTrim === '') {
        setErrorLocal(`Indica la meta de defectos para "${f.nombre}".`);
        return false;
      }
      if (metaTrim !== '') {
        const metaNum = Number(metaTrim);
        if (Number.isNaN(metaNum) || metaNum < 0 || metaNum > 100) {
          setErrorLocal(`La meta de defectos para "${f.nombre}" debe estar entre 0 y 100%.`);
          return false;
        }
      }
    }
    setErrorLocal(null);
    return true;
  };

  const handleAbrirConfirmacion = () => {
    if (!puedeConfigurar) return;
    if (!validarFilas()) return;
    setConfirmOpen(true);
  };

  const handleConfirmarGuardado = async () => {
    if (!puedeConfigurar) return;
    if (!validarFilas()) return;

    const configuraciones: GuardarConfiguracionVigenciaPayload['configuraciones'] = filas.map(
      (f, i) => {
      const metaTrim = f.metaTexto.trim();
      return {
        claveDeptoReporte: f.claveDeptoReporte,
        departamentoId: f.departamentoId,
        departamentoCodigoExterno: null,
        departamentoNombreExterno: null,
        incluirEnReporte: f.incluirEnReporte,
        ordenReporte: (i + 1) * 10,
        metaDefectoPct: metaTrim === '' ? null : Number(metaTrim),
      };
    });

    for (const ext of filasExternas) {
      configuraciones.push({
        claveDeptoReporte: ext.claveDeptoReporte,
        departamentoId: null,
        departamentoCodigoExterno: ext.codigo,
        departamentoNombreExterno: ext.nombre,
        incluirEnReporte: ext.incluirEnReporte,
        ordenReporte: ext.ordenReporte,
        metaDefectoPct: ext.metaDefectoPct,
      });
    }

    const semanaFinal = 1;
    const yearWeekFinal = anioDestino * 100 + semanaFinal;
    const esHistorica = yearWeekFinal < semanaEnCursoPlanta.yearWeek;

    setGuardando(true);
    try {
      await datosGApi.guardarConfiguracion({
        lineaId,
        anioIsoVigencia: anioDestino,
        semanaIsoVigencia: semanaFinal,
        ...(esHistorica ? { permitirCorreccionHistorica: true } : {}),
        metaGeneralPct: Number(metaGeneralTexto.trim()),
        configuraciones,
      });
      toast.success(`Configuración guardada para todo el año ${anioDestino}.`);
      setConfirmOpen(false);
      onSaved();
      onClose();
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : 'Error al guardar la configuración.';
      setErrorLocal(msg);
      toast.error(msg);
    } finally {
      setGuardando(false);
    }
  };

  const toggleAnio = (anio: number) => {
    setAniosExpandidos((prev) => ({ ...prev, [anio]: !prev[anio] }));
  };

  const aniosOpciones = [
    semanaEnCursoPlanta.anioIso,
    semanaEnCursoPlanta.anioIso + 1,
  ];

  return (
    <>
      <Modal isOpen={isOpen} onClose={onClose} size="3xl">
        <ModalHeader title="Departamentos del reporte" onClose={onClose} />

        <ModalBody className="space-y-4">
          {/* Pestañas alargadas */}
          <div className="grid grid-cols-2 w-full rounded-lg border border-slate-200 bg-slate-100 p-1 text-xs">
            <button
              type="button"
              onClick={() => setVistaTab('vigente')}
              className={`py-2 rounded-md font-semibold cursor-pointer transition-colors ${
                vistaTab === 'vigente'
                  ? 'bg-white text-marca-primario shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Departamentos
            </button>
            <button
              type="button"
              onClick={() => setVistaTab('historial')}
              className={`py-2 rounded-md font-semibold cursor-pointer transition-colors ${
                vistaTab === 'historial'
                  ? 'bg-white text-marca-primario shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Historial ({historialPorAnio.reduce((acc, [, list]) => acc + list.length, 0)})
            </button>
          </div>

          {errorLocal && (
            <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-rose-900 font-medium">
              {errorLocal}
            </div>
          )}

          {cargando ? (
            <div className="py-10 text-center text-sm text-slate-500">
              Cargando departamentos...
            </div>
          ) : vistaTab === 'vigente' ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  TOTAL GENERAL
                </p>
                <div className="inline-flex items-center gap-1.5">
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    max={100}
                    value={metaGeneralTexto}
                    disabled={!puedeConfigurar || guardando}
                    onChange={(e) => setMetaGeneralTexto(e.target.value)}
                    aria-label="Meta General Anual (%)"
                    className="h-9 w-24 rounded-lg border border-slate-300 bg-white px-2.5 text-right font-codigo text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-marca-secundario/40 disabled:bg-slate-100"
                  />
                  <span className="text-xs font-semibold text-slate-500">%</span>
                </div>
              </div>

              <div className="border border-border rounded-xl overflow-hidden bg-white max-h-[48vh] overflow-y-auto custom-scrollbar">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-100 border-b border-border text-xs uppercase text-text-secondary font-semibold sticky top-0 z-10">
                    <th className="py-2.5 px-2 w-10" aria-label="Reordenar" />
                    <th className="py-2.5 px-3 text-center w-20">Visible</th>
                    <th className="py-2.5 px-3">Departamento</th>
                    <th className="py-2.5 px-4 text-right w-40 whitespace-nowrap">Meta %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {filas.map((f, index) => (
                    <tr
                      key={f.claveDeptoReporte}
                      draggable={puedeConfigurar && !guardando}
                      onDragStart={(e) => {
                        setDragIndex(index);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'move';
                        if (dragOverIndex !== index) setDragOverIndex(index);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (dragIndex !== null) {
                          reordenarPorDrop(dragIndex, index);
                        }
                        setDragIndex(null);
                        setDragOverIndex(null);
                      }}
                      onDragEnd={() => {
                        setDragIndex(null);
                        setDragOverIndex(null);
                      }}
                      className={`transition-colors ${
                        dragIndex === index
                          ? 'opacity-45 bg-marca-primario/5'
                          : dragOverIndex === index
                            ? 'bg-marca-primario/10 border-t-2 border-marca-primario'
                            : f.incluirEnReporte
                              ? 'bg-white hover:bg-slate-50/70'
                              : 'bg-slate-50/70 text-slate-400'
                      }`}
                    >
                      <td className="py-2.5 px-2 text-center">
                        <span
                          className={`inline-flex items-center justify-center text-slate-400 hover:text-marca-primario ${
                            puedeConfigurar && !guardando
                              ? 'cursor-grab active:cursor-grabbing'
                              : 'opacity-40 cursor-default'
                          }`}
                          title="Arrastra para reordenar"
                        >
                          <Icon name="drag_indicator" size="18px" />
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <input
                          type="checkbox"
                          disabled={!puedeConfigurar || guardando}
                          checked={f.incluirEnReporte}
                          onChange={(e) =>
                            actualizarFila(f.claveDeptoReporte, {
                              incluirEnReporte: e.target.checked,
                            })
                          }
                          aria-label={`Mostrar ${f.nombre} en Datos G`}
                          className="h-4 w-4 rounded border-slate-300 cursor-pointer"
                        />
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-800 select-none">
                        {f.nombre}
                      </td>
                      <td className="py-2 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <input
                            type="number"
                            step="0.01"
                            min={0}
                            max={100}
                            disabled={!puedeConfigurar || guardando}
                            value={f.metaTexto}
                            onChange={(e) =>
                              actualizarFila(f.claveDeptoReporte, {
                                metaTexto: e.target.value,
                              })
                            }
                            placeholder="0.00"
                            className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-codigo text-sm text-right text-slate-900 focus:outline-none focus:ring-2 focus:ring-marca-primario/25"
                          />
                          <span className="text-xs font-semibold text-slate-500 shrink-0">
                            %
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[54vh] overflow-y-auto custom-scrollbar pr-0.5">
              {historialPorAnio.length === 0 ? (
                <div className="border border-border rounded-xl py-10 text-center text-xs text-slate-500 bg-white">
                  No existen cambios registrados todavía.
                </div>
              ) : (
                historialPorAnio.map(([anio, items]) => {
                  const abierto = Boolean(aniosExpandidos[anio]);
                  return (
                    <div
                      key={anio}
                      className="border border-border rounded-xl overflow-hidden bg-white"
                    >
                      <button
                        type="button"
                        onClick={() => toggleAnio(anio)}
                        className="w-full flex items-center justify-between px-4 py-2.5 bg-slate-100 hover:bg-slate-200/70 transition-colors cursor-pointer text-left"
                      >
                        <div className="flex items-center gap-2">
                          <Icon
                            name={abierto ? 'expand_more' : 'chevron_right'}
                            size="18px"
                            className="text-slate-600"
                          />
                          <span className="text-sm font-bold text-slate-800">Año {anio}</span>
                          <span className="text-xs text-slate-500">
                            ({items.length} {items.length === 1 ? 'registro' : 'registros'})
                          </span>
                        </div>
                      </button>

                      {abierto && (
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-slate-50 border-y border-border text-[11px] uppercase text-text-secondary font-semibold">
                              <th className="py-2 px-3">Departamento</th>
                              <th className="py-2 px-3 text-right whitespace-nowrap">Meta anual (%)</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border/70">
                            {items.map((h) => (
                              <tr key={h.id} className="hover:bg-slate-50/70">
                                <td className="py-2 px-3 font-medium text-slate-800">
                                  {h.departamentoNombre}
                                </td>
                                <td className="py-2 px-3 text-right font-codigo text-slate-800">
                                  {h.metaDefectoPct !== null
                                    ? `${h.metaDefectoPct.toFixed(2)}%`
                                    : '—'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}
        </ModalBody>

        <ModalFooter>
          <Button variant="cancelar" onClick={onClose} disabled={guardando}>
            Cancelar
          </Button>
          {puedeConfigurar && vistaTab === 'vigente' && (
            <Button
              variant="guardar"
              icon="save"
              disabled={cargando || guardando}
              onClick={handleAbrirConfirmacion}
            >
              Guardar
            </Button>
          )}
        </ModalFooter>
      </Modal>

      {/* Mini-modal de confirmación anual */}
      <Modal isOpen={confirmOpen} onClose={() => setConfirmOpen(false)} size="sm">
        <ModalHeader
          title="Guardar cambios"
          onClose={() => setConfirmOpen(false)}
        />
        <ModalBody className="space-y-3 text-xs text-slate-700">
          <p className="text-slate-600">
            Selecciona el año en que se aplicarán estos cambios. La configuración de años anteriores
            se conservará.
          </p>

          <div className="flex items-center gap-2.5 pt-1">
            <label htmlFor="select-anio-meta" className="font-semibold text-slate-800">
              Año:
            </label>
            <select
              id="select-anio-meta"
              value={anioDestino}
              onChange={(e) => setAnioDestino(Number(e.target.value))}
              className="h-9 flex-1 bg-white border border-slate-300 rounded-lg px-3 text-sm text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-brand-accent/50 cursor-pointer"
            >
              {aniosOpciones.map((a) => (
                <option key={a} value={a}>
                  Año {a}
                </option>
              ))}
            </select>
          </div>
        </ModalBody>
        <ModalFooter>
          <Button
            variant="cancelar"
            onClick={() => setConfirmOpen(false)}
            disabled={guardando}
          >
            Cancelar
          </Button>
          <Button
            variant="guardar"
            icon="check"
            isLoading={guardando}
            onClick={() => void handleConfirmarGuardado()}
          >
            Guardar para {anioDestino}
          </Button>
        </ModalFooter>
      </Modal>
    </>
  );
}
