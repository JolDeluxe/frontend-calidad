import { useState } from 'react';
import { Icon } from '@/components/ui/icon';
import { DefectoClasificacionIndicator } from '@/features/defectos/components/defecto-clasificacion-indicator';
import type { DefectoItemCapturado } from '../defecto-modal-captura';
import type { Defecto } from '@/features/defectos/types/defectos.types';
import {
  obtenerEtiquetasUnidad,
  type UnidadMedidaLinea,
} from '@/shared/utils/unidad-medida.utils';

export interface CapturaDefectosTablaProps {
  defectosCapturados: DefectoItemCapturado[];
  totalParesFalla: number;
  unidadMedida?: UnidadMedidaLinea;
  departamentoAuditorId?: number;
  departamentosTerminalIds?: number[];
  terminalNombre?: string;
  catalogoDefectos: Defecto[];
  setClaveDefecto: (val: string) => void;
  setDefectoSeleccionado: (d: Defecto | null) => void;
  setParesDefecto: (pares: number) => void;
  handleEliminarItem: (idTemporal: string) => void;
  guardando: boolean;
}

export function CapturaDefectosTabla({
  defectosCapturados,
  totalParesFalla,
  unidadMedida = 'PARES',
  departamentoAuditorId,
  departamentosTerminalIds,
  terminalNombre,
  catalogoDefectos,
  setClaveDefecto,
  setDefectoSeleccionado,
  setParesDefecto,
  handleEliminarItem,
  guardando,
}: CapturaDefectosTablaProps) {
  // Estado para confirmación rápida en línea del botón de eliminar
  const [confirmandoEliminarId, setConfirmandoEliminarId] = useState<string | null>(null);

  // Conjunto de departamentos que pertenecen a esta terminal / estación
  const terminalDeptosSet = new Set(
    departamentosTerminalIds && departamentosTerminalIds.length > 0
      ? departamentosTerminalIds
      : departamentoAuditorId
      ? [departamentoAuditorId]
      : []
  );

  const esTerminalCompartida = (departamentosTerminalIds?.length ?? 0) >= 2;

  // Determinar si hay defectos de otros departamentos (externos a la terminal) en la lista capturada
  const hayDefectosExternos =
    terminalDeptosSet.size > 0 &&
    defectosCapturados.some(
      (item) =>
        item.departamentoResponsableId && !terminalDeptosSet.has(item.departamentoResponsableId)
    );

  // La columna Depto se muestra siempre que la terminal sea compartida o si hay defectos externos
  const mostrarColumnaDepto = esTerminalCompartida || hayDefectosExternos;

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-border-subtle shrink-0">
        <span className="text-xs font-black uppercase tracking-wider text-text-primary">
          DEFECTOS ({defectosCapturados.length})
        </span>
        <span className="text-xs font-black uppercase tracking-wider text-brand-primary">
          Total Fallas ({totalParesFalla})
        </span>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar border border-border rounded-xl bg-app-surface">
        {defectosCapturados.length === 0 ? (
          <div className="py-8 xl:py-16 px-4 text-center text-text-muted">
            <Icon name="playlist_add_check" size="40px" className="mx-auto mb-2 opacity-40 text-brand-primary" />
            <p className="text-xs font-semibold text-text-secondary">Sin defectos registrados</p>
            <p className="text-[11px] mt-0.5 text-text-muted">
              Capture clave o seleccione defecto arriba y presione [+]
            </p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-xs table-fixed">
            <thead className="sticky top-0 bg-app-surface-muted border-b border-border text-[11px] font-bold text-text-secondary uppercase">
              <tr>
                <th className="py-2.5 px-2 w-10 text-center">No.</th>
                <th className="py-2.5 px-3 w-16 text-center">Clave</th>
                <th className="py-2.5 px-3">Defecto</th>
                {/* Columna Depto: Se muestra si la terminal es compartida o si hay defectos externos */}
                {mostrarColumnaDepto && (
                  <th className="py-2.5 px-3 w-28 text-center">Depto</th>
                )}
                <th className="py-2.5 px-3 w-24 text-center">Clasif.</th>
                <th className="py-2.5 px-3 w-16 text-center">
                  {obtenerEtiquetasUnidad(unidadMedida).titulo}
                </th>
                {/* Columna de Acciones con separación visual marcada */}
                <th className="py-2.5 px-3 w-32 text-center border-l border-border/80">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {defectosCapturados.map((item, index) => {
                const estaConfirmando = confirmandoEliminarId === item.idTemporal;
                const esDeptoExterno =
                  terminalDeptosSet.size > 0 &&
                  Boolean(item.departamentoResponsableId) &&
                  !terminalDeptosSet.has(item.departamentoResponsableId);

                return (
                  <tr
                    key={item.idTemporal}
                    className={`transition-colors ${
                      esDeptoExterno
                        ? 'bg-amber-100/70 dark:bg-amber-950/30 hover:bg-amber-100 dark:hover:bg-amber-900/40'
                        : 'hover:bg-app-surface-muted/50'
                    }`}
                  >
                    <td className="py-2.5 px-2 text-center font-mono font-bold text-text-primary text-[11px]">
                      {index + 1}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono font-bold text-emerald-700 dark:text-emerald-400">
                      {item.clave}
                    </td>
                    <td className={`py-2.5 px-3 font-semibold ${esDeptoExterno ? 'text-slate-950 dark:text-slate-100' : 'text-text-primary'}`}>
                      <span className="block truncate" title={item.defecto}>
                        {item.defecto}
                      </span>
                    </td>
                    {/* Celda Depto */}
                    {mostrarColumnaDepto && (
                      <td className="py-2.5 px-3 text-center truncate">
                        <span
                          className={`text-xs ${
                            esDeptoExterno
                              ? 'text-slate-950 dark:text-slate-100 font-bold'
                              : 'text-text-secondary font-semibold'
                          }`}
                          title={
                            esDeptoExterno
                              ? `${item.departamentoResponsableNombre} (Externo: se registrará en ${terminalNombre || 'esta terminal'})`
                              : `${item.departamentoResponsableNombre} (Propio de la estación)`
                          }
                        >
                          {item.departamentoResponsableNombre}
                        </span>
                      </td>
                    )}
                    <td className="py-2.5 px-3 text-center">
                      <div className="inline-flex justify-center">
                        <DefectoClasificacionIndicator clasificacion={item.clasificacion} />
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-center font-bold text-emerald-700 dark:text-emerald-400 text-sm font-mono">
                      {item.pares}
                    </td>
                    {/* Columna de Acciones separada con borde izquierdo y espaciado */}
                    <td className="py-2.5 px-3 text-center border-l border-border/80 bg-app-surface-muted/20">
                      {estaConfirmando ? (
                        <div className="flex items-center justify-center gap-1.5 animate-in fade-in duration-150">
                          <button
                            type="button"
                            onClick={() => {
                              handleEliminarItem(item.idTemporal);
                              setConfirmandoEliminarId(null);
                            }}
                            disabled={guardando}
                            className="h-8 px-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-95 text-white font-bold text-[11px] shadow-sm cursor-pointer touch-manipulation transition-all flex items-center gap-1 shrink-0"
                            title="Confirmar eliminación"
                          >
                            <Icon name="check" size="14px" />
                            <span>Sí</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmandoEliminarId(null)}
                            className="h-8 px-2 rounded-xl border border-border bg-app-surface text-text-primary hover:bg-app-surface-muted active:scale-95 text-[11px] font-semibold cursor-pointer touch-manipulation transition-all flex items-center justify-center shrink-0 shadow-2xs"
                            title="Cancelar"
                          >
                            <span>No</span>
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              // Cargar en el formulario para editarlo
                              setClaveDefecto(String(item.clave));
                              const def = catalogoDefectos.find((d) => d.id === item.defectoId);
                              if (def) setDefectoSeleccionado(def);
                              setParesDefecto(item.pares);
                              handleEliminarItem(item.idTemporal);
                            }}
                            disabled={guardando}
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-text-secondary hover:text-brand-primary hover:bg-brand-primary/10 cursor-pointer touch-manipulation active:scale-95 transition-all border border-border/60 shadow-2xs"
                            title="Editar defecto"
                          >
                            <Icon name="edit" size="16px" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmandoEliminarId(item.idTemporal)}
                            disabled={guardando}
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-danger hover:bg-danger/10 hover:border-danger/30 cursor-pointer touch-manipulation active:scale-95 transition-all border border-border/60 shadow-2xs"
                            title="Remover defecto"
                          >
                            <Icon name="delete" size="16px" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Banner informativo si hay defectos de otros departamentos registrados */}
      {hayDefectosExternos && (
        <div className="mt-1 px-3 py-2 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 rounded-lg flex items-center gap-2 text-xs text-slate-950 dark:text-slate-100 font-medium shrink-0 animate-in fade-in duration-150">
          <Icon name="info" size="16px" className="text-amber-700 dark:text-amber-400 shrink-0" />
          <span>
            Defectos externos detectados (se registrarán como encontrados en{' '}
            <strong className="font-black uppercase font-mono text-slate-950 dark:text-white">{terminalNombre || 'esta terminal'}</strong>).
          </span>
        </div>
      )}
    </div>
  );
}
