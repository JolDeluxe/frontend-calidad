import { useState, useRef, useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '@/components/ui/icon';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { TableRowsSkeleton } from '@/components/ui/skeleton';
import { HighlightText } from '@/features/inspecciones/components/highlight-text';
import { DefectoClasificacionIndicator } from '@/features/defectos/components/defecto-clasificacion-indicator';
import { useAuthSession } from '@/providers/auth-provider';
import {
  esRolSuperAdmin,
  obtenerRefFilaInspeccion,
} from '@/features/inspecciones/utils/consecutivo-display.utils';
import type { InspeccionFilaResponse } from '../types/registro.types';

export interface RegistroHistoricoTablaProps {
  items: InspeccionFilaResponse[];
  busqueda?: string;
  isLoading?: boolean;
  totalItems?: number;
  totalInspecciones?: number;
  periodoDescripcion?: string;
  errorMensaje?: string | null;
  tieneFiltrosActivos?: boolean;
  mostrarColumnaLinea?: boolean;
  onReintentar?: () => void;
  onLimpiarFiltros?: () => void;
  toolbar?: ReactNode;
  puedeCargarMas?: boolean;
  cargandoMas?: boolean;
  onCargarMas?: () => void;
  onVerDetalle?: (item: InspeccionFilaResponse) => void;
}

/** Menú contextual de 3 puntos (mini-modal / dropdown flotante) para cada fila en Registro */
function MenuAccionesRegistro({
  row,
  onVerDetalle,
}: {
  row: InspeccionFilaResponse;
  onVerDetalle?: (row: InspeccionFilaResponse) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const handleToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isOpen && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      const menuWidth = 170;
      let left = rect.right - menuWidth;
      if (left < 10) left = 10;
      setCoords({
        top: rect.bottom + window.scrollY + 4,
        left: left + window.scrollX,
      });
    }
    setIsOpen(!isOpen);
  };

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        menuRef.current &&
        !menuRef.current.contains(event.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  return (
    <div className="relative inline-block text-left">
      <button
        ref={buttonRef}
        type="button"
        onClick={handleToggle}
        className="p-1 rounded-md text-text-muted hover:text-text-primary hover:bg-border/60 transition-colors cursor-pointer"
        title="Opciones"
      >
        <Icon name="more_vert" size="16px" />
      </button>

      {isOpen &&
        createPortal(
          <div
            ref={menuRef}
            style={{ top: `${coords.top}px`, left: `${coords.left}px` }}
            className="fixed z-50 w-44 bg-app-surface border border-border rounded-lg shadow-xl p-1 text-xs animate-in fade-in zoom-in-95 duration-100"
            onClick={(e) => e.stopPropagation()}
          >
            {onVerDetalle && (
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onVerDetalle(row);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 text-text-primary hover:bg-app-surface-muted rounded-md text-left transition-colors cursor-pointer font-medium"
              >
                <Icon name="visibility" size="14px" className="text-brand-primary" />
                <span>Ver detalles</span>
              </button>
            )}
          </div>,
          document.body
        )}
    </div>
  );
}

export function RegistroHistoricoTabla({
  items,
  busqueda = '',
  isLoading = false,
  totalItems = 0,
  periodoDescripcion,
  errorMensaje = null,
  tieneFiltrosActivos = false,
  mostrarColumnaLinea = true,
  onReintentar,
  onLimpiarFiltros,
  toolbar,
  puedeCargarMas = false,
  cargandoMas = false,
  onCargarMas,
  onVerDetalle,
}: RegistroHistoricoTablaProps): ReactNode {
  const { user } = useAuthSession();
  const esSuperAdmin = esRolSuperAdmin(user);

  const formatearFecha = (fechaIso: string, procedencia?: 'WEB' | 'LEGACY') => {
    try {
      const d = new Date(fechaIso);
      return d.toLocaleDateString('es-MX', {
        timeZone: procedencia === 'LEGACY' ? 'UTC' : 'America/Mexico_City',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
    } catch {
      return fechaIso;
    }
  };

  if (!isLoading && items.length === 0) {
    return (
      <div className="bg-white rounded-xl shadow-xs border border-border flex flex-col w-full min-w-0">
        <table className="w-full text-left border-collapse table-fixed text-[11px] xl:text-xs">
          <thead className="sticky top-0 z-30 shadow-xs">
            {toolbar && (
              <tr className="bg-white border-b border-border/80">
                <th colSpan={mostrarColumnaLinea ? 14 : 13} className="p-2 sm:p-2.5 xl:p-3 font-normal text-left bg-white rounded-t-xl">
                  {toolbar}
                </th>
              </tr>
            )}
            <tr className="bg-slate-100 border-b border-border text-text-secondary uppercase tracking-wider font-semibold text-2xs select-none">
              <th className={`py-2 px-1 ${esSuperAdmin ? 'w-[54px]' : 'w-[34px]'} text-center whitespace-nowrap`}>No</th>
              <th className="py-2 px-1 xl:px-1.5 w-[8%] truncate whitespace-nowrap">Depto</th>
              <th className="py-2 px-1 xl:px-1.5 w-[8%] text-center whitespace-nowrap">Fecha</th>
              <th className="py-2 px-1 xl:px-1.5 w-[5.5%] text-center whitespace-nowrap truncate">Lista</th>
              <th className="py-2 px-1 xl:px-1.5 w-[7%] text-center whitespace-nowrap truncate">Lote</th>
              {mostrarColumnaLinea && (
                <th className="py-2 px-0.5 w-[42px] text-center whitespace-nowrap">Línea</th>
              )}
              <th className="py-2 px-1 xl:px-1.5 w-[6.5%] truncate whitespace-nowrap">Modelo</th>
              <th className={`py-2 px-1.5 xl:px-2 ${mostrarColumnaLinea ? 'w-[26%]' : 'w-[28.5%]'} truncate whitespace-nowrap`}>Descripción</th>
              <th className="py-2 px-0.5 w-[48px] text-center font-mono whitespace-nowrap">Clave</th>
              <th className={`py-2 px-1.5 xl:px-2 ${mostrarColumnaLinea ? 'w-[18%]' : 'w-[19.5%]'} truncate whitespace-nowrap`}>Defecto</th>
              <th className="py-2 px-1 xl:px-1.5 w-[7%] text-center whitespace-nowrap">Clasif.</th>
              <th className="py-2 px-0.5 w-[38px] text-center whitespace-nowrap">Prs</th>
              <th className="py-2 px-1 xl:px-1.5 w-[8%] truncate whitespace-nowrap">Inspector</th>
              <th className="py-2 px-1 w-[32px] text-center"></th>
            </tr>
          </thead>
        </table>
        {errorMensaje ? (
          <div className="flex flex-col items-center justify-center py-14 px-4 text-center">
            <Icon name="error_outline" size="38px" className="mx-auto mb-2 text-rose-500 opacity-80" />
            <h4 className="text-sm font-semibold text-slate-900">
              No se pudo completar la consulta del histórico
            </h4>
            <p className="text-xs text-rose-700 mt-1 max-w-md mx-auto">{errorMensaje}</p>
            {onReintentar && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onReintentar}
                className="mt-3 text-xs font-semibold cursor-pointer gap-1.5"
              >
                <Icon name="refresh" size="14px" />
                <span>Reintentar consulta</span>
              </Button>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-16 px-4 text-text-muted text-center">
            <Icon name="search_off" size="40px" className="mx-auto mb-2 opacity-50" />
            <h4 className="text-sm font-semibold text-text-primary">
              No se encontraron defectos registrados
            </h4>
            <p className="text-xs text-text-muted/80 mt-1 max-w-md mx-auto">
              {periodoDescripcion
                ? `Sin registros para ${periodoDescripcion} con los filtros actuales.`
                : 'Intente con otro término de búsqueda o cambie el período, inspector, defecto o departamento.'}
            </p>
            {tieneFiltrosActivos && onLimpiarFiltros && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onLimpiarFiltros}
                className="mt-3 text-xs font-semibold cursor-pointer gap-1.5"
              >
                <Icon name="filter_alt_off" size="14px" />
                <span>Limpiar filtros</span>
              </Button>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-xs border border-border flex flex-col w-full min-w-0">
      {/* TABLA PRINCIPAL: ENCABEZADO Y FILTROS INTEGRADOS EN THEAD STICKY TOP-0 */}
      <table className="w-full text-left border-collapse table-fixed text-[11px] xl:text-xs">
        <thead className="sticky top-0 z-30 shadow-xs">
          {/* Fila 1: Filtros Integrados */}
          {toolbar && (
            <tr className="bg-white border-b border-border/80">
              <th colSpan={mostrarColumnaLinea ? 14 : 13} className="p-2 sm:p-2.5 xl:p-3 font-normal text-left bg-white rounded-t-xl">
                {toolbar}
              </th>
            </tr>
          )}

          {/* Fila 2: Títulos de Columnas Proporcionales y Equilibradas para que NUNCA se empalmen */}
          <tr className="bg-slate-100 border-b border-border text-text-secondary uppercase tracking-wider font-semibold text-2xs select-none">
            <th className={`py-2 px-1 ${esSuperAdmin ? 'w-[54px]' : 'w-[34px]'} text-center whitespace-nowrap`}>No</th>
            <th className="py-2 px-1 xl:px-1.5 w-[8%] truncate whitespace-nowrap">Depto</th>
            <th className="py-2 px-1 xl:px-1.5 w-[8%] text-center whitespace-nowrap">Fecha</th>
            <th className="py-2 px-1 xl:px-1.5 w-[5.5%] text-center whitespace-nowrap truncate">Lista</th>
            <th className="py-2 px-1 xl:px-1.5 w-[7%] text-center whitespace-nowrap truncate">Lote</th>
            {mostrarColumnaLinea && (
              <th className="py-2 px-0.5 w-[42px] text-center whitespace-nowrap">Línea</th>
            )}
            <th className="py-2 px-1 xl:px-1.5 w-[6.5%] truncate whitespace-nowrap">Modelo</th>
            <th className={`py-2 px-1.5 xl:px-2 ${mostrarColumnaLinea ? 'w-[26%]' : 'w-[28.5%]'} truncate whitespace-nowrap`}>Descripción</th>
            <th className="py-2 px-0.5 w-[48px] text-center font-mono whitespace-nowrap">Clave</th>
            <th className={`py-2 px-1.5 xl:px-2 ${mostrarColumnaLinea ? 'w-[18%]' : 'w-[19.5%]'} truncate whitespace-nowrap`}>Defecto</th>
            <th className="py-2 px-1 xl:px-1.5 w-[7%] text-center whitespace-nowrap">Clasif.</th>
            <th className="py-2 px-0.5 w-[38px] text-center whitespace-nowrap">Prs</th>
            <th className="py-2 px-1 xl:px-1.5 w-[8%] truncate whitespace-nowrap">Inspector</th>
            <th className="py-2 px-1 w-[32px] text-center"></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/60">
          {isLoading ? (
            <TableRowsSkeleton columns={mostrarColumnaLinea ? 14 : 13} rows={10} />
          ) : (
            items.map((row, idx) => {
              // Resaltar si el defecto es externo a los departamentos activos de la terminal
              const esDeptoExterno =
                typeof row.esDeptoExterno === 'boolean'
                  ? row.esDeptoExterno
                  : row.defDepto.trim().toUpperCase() !== row.departamentoAuditoria.trim().toUpperCase();
              const leyendaDeteccion =
                row.nomenclatura ||
                `DEFECTO DE ${row.defDepto.trim().toUpperCase()} ENCONTRADO EN ${(
                  row.lugarDeteccion || row.departamentoAuditoria
                )
                  .trim()
                  .toUpperCase()}`;
              const rowKey = obtenerRefFilaInspeccion(row);

              return (
                <tr
                  key={rowKey}
                  className="transition-colors duration-200 hover:bg-app-surface-muted/50"
                >
                  {/* No: Contador dinámico igual que antes; SUPER_ADMIN ve el ID real de BD como subetiqueta */}
                  <td className="py-2 px-1 text-center font-mono font-semibold text-slate-500 whitespace-nowrap">
                    {esSuperAdmin && row.id !== undefined ? (
                      <div className="flex flex-col items-center justify-center leading-tight">
                        <span>{idx + 1}</span>
                        <span className="text-[9px] font-normal text-slate-400 leading-none mt-0.5">
                          ID {row.id}
                        </span>
                      </div>
                    ) : (
                      idx + 1
                    )}
                  </td>

                  {/* Depto: Departamento al que pertenece el defecto */}
                  <td className="py-2 px-1.5 xl:px-2.5">
                    <div className="flex items-center gap-1 min-w-0">
                      <span className="font-bold text-slate-800 uppercase truncate" title={row.defDepto}>
                        {row.defDepto}
                      </span>
                      {esDeptoExterno && (
                        <div
                          className="group relative inline-flex items-center cursor-help shrink-0"
                          tabIndex={0}
                        >
                          <Icon
                            name="info"
                            size="11px"
                            className="text-amber-700 hover:text-amber-800 transition-colors"
                          />
                          <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-1.5 hidden group-hover:flex group-focus:flex flex-col items-center z-50 pointer-events-none">
                            <div className="bg-slate-900 text-white text-[11px] font-medium py-1 px-2.5 rounded shadow-lg whitespace-nowrap">
                              {leyendaDeteccion}
                            </div>
                            <div className="w-2 h-1 bg-slate-900 rotate-45 -mt-0.5" />
                          </div>
                        </div>
                      )}
                    </div>
                  </td>

                  {/* Fecha */}
                  <td className="py-2 px-1 xl:px-1.5 font-mono font-semibold text-slate-700 text-center whitespace-nowrap truncate">
                    {formatearFecha(row.fecha, row.procedencia)}
                  </td>

                  {/* Lista */}
                  <td className="py-2 px-1 xl:px-1.5 font-semibold text-slate-700 text-center whitespace-nowrap truncate" title={row.lista}>
                    <HighlightText text={row.lista} highlight={busqueda} />
                  </td>

                  {/* Lote */}
                  <td className="py-2 px-1 xl:px-1.5 font-mono font-extrabold text-xs text-marca-primario text-center whitespace-nowrap truncate" title={row.lote}>
                    <HighlightText text={row.lote} highlight={busqueda} />
                  </td>

                  {/* Línea */}
                  {mostrarColumnaLinea && (
                    <td className="py-2 px-0.5 text-center whitespace-nowrap">
                      {row.linea ? (
                        <span className="inline-block px-1 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700">
                          {row.linea}
                        </span>
                      ) : null}
                    </td>
                  )}

                  {/* Modelo */}
                  <td className="py-2 px-1 xl:px-1.5 font-semibold text-slate-900 whitespace-nowrap truncate" title={row.modelo}>
                    <HighlightText text={row.modelo} highlight={busqueda} />
                  </td>

                  {/* Descripción: Truncate con title para que nunca empuje la tabla */}
                  <td className="py-2 px-1.5 xl:px-2 text-text-muted truncate" title={row.descripcion || ''}>
                    {row.descripcion ? (
                      <HighlightText text={row.descripcion} highlight={busqueda} />
                    ) : (
                      ''
                    )}
                  </td>

                  {/* Clave de Defecto */}
                  <td className="py-2 px-0.5 text-center font-mono font-extrabold text-xs text-brand-primary whitespace-nowrap truncate" title={`Clave ${row.defectoClave}`}>
                    <HighlightText text={row.defectoClave} highlight={busqueda} />
                  </td>

                  {/* Defecto */}
                  <td className="py-2 px-1.5 xl:px-2 truncate" title={row.defectoNombre}>
                    <HighlightText text={row.defectoNombre} highlight={busqueda} />
                  </td>

                  {/* Clasificación */}
                  <td className="py-2 px-1 xl:px-1.5 text-center whitespace-nowrap">
                    <DefectoClasificacionIndicator clasificacion={row.clasificacion} />
                  </td>

                  {/* Prs */}
                  <td className="py-2 px-0.5 text-center whitespace-nowrap">
                    <span className="inline-flex items-center justify-center font-bold px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-900 text-xs">
                      {row.paresDefectuosos}
                    </span>
                  </td>

                  {/* Usuario Inspector */}
                  <td className="py-2 px-1 xl:px-1.5 text-text-muted text-[11px] whitespace-nowrap truncate" title={row.usuario}>
                    {row.usuario}
                  </td>

                  {/* Columna de Acción (3 puntos) */}
                  <td className="py-2 px-1 w-[32px] text-center whitespace-nowrap">
                    <MenuAccionesRegistro
                      row={row}
                      onVerDetalle={onVerDetalle}
                    />
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>

      {/* Footer: Contador y Botón "Ver más" */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 border-t border-border bg-app-surface text-xs rounded-b-xl">
        <div className="flex flex-wrap items-center gap-2 text-text-secondary">
          <span>
            Mostrando <strong className="text-text-primary font-bold">{items.length}</strong> de{' '}
            <strong className="text-text-primary font-bold">{totalItems || items.length}</strong> registros
          </span>
        </div>

        {puedeCargarMas && onCargarMas && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={cargandoMas}
            onClick={onCargarMas}
            className="text-xs font-semibold px-5 py-2 cursor-pointer"
          >
            {cargandoMas ? (
              <>
                <Spinner size="xs" className="mr-2" />
                <span>Cargando más defectos...</span>
              </>
            ) : (
              <>
                <Icon name="expand_more" size="16px" className="mr-1.5" />
                <span>Ver más defectos</span>
              </>
            )}
          </Button>
        )}
      </div>
    </div>
  );
}
