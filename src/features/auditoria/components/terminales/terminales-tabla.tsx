import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Spinner } from '@/components/ui/spinner';
import type { TerminalGestionItem } from '@/features/terminales/api/terminales-api';

export interface TerminalesTablaProps {
  items: TerminalGestionItem[];
  isLoading: boolean;
  totalItems: number;
  toolbar: React.ReactNode;
  generandoOtpId: number | null;
  onSolicitarOtp: (terminal: TerminalGestionItem) => void;
  onAbrirReasignar: (terminal: TerminalGestionItem) => void;
  onAbrirRevocar: (terminal: TerminalGestionItem) => void;
}

export function TerminalesTabla({
  items,
  isLoading,
  totalItems,
  toolbar,
  generandoOtpId,
  onSolicitarOtp,
  onAbrirReasignar,
  onAbrirRevocar,
}: TerminalesTablaProps) {
  const [menuAbiertoId, setMenuAbiertoId] = useState<number | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (menuAbiertoId === null) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setMenuAbiertoId(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuAbiertoId(null);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuAbiertoId]);

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-app-surface border border-border rounded-xl shadow-xs overflow-hidden">
      {/* Barra de herramientas integrada */}
      <div className="p-3 border-b border-border/80 bg-app-surface">{toolbar}</div>

      {/* Contenedor scrolleable */}
      <div className="flex-1 overflow-auto min-h-[300px]">
        <table className="w-full text-left border-collapse min-w-[720px]">
          <thead className="sticky top-0 z-10 bg-slate-100 border-b border-border text-[11px] font-bold uppercase tracking-wider text-text-secondary select-none">
            <tr>
              <th className="py-2.5 px-4">Terminal</th>
              <th className="py-2.5 px-4">Serie</th>
              <th className="py-2.5 px-4 text-right">Último</th>
              <th className="py-2.5 px-4">Estado</th>
              <th className="py-2.5 px-4">Último acceso</th>
              <th className="py-2.5 px-4 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60 text-xs">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="text-center py-12">
                  <div className="inline-flex items-center gap-2 text-text-muted">
                    <Spinner size="md" />
                    <span>Cargando terminales físicas...</span>
                  </div>
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-center py-12 text-text-muted">
                  <Icon
                    name="devices"
                    size="32px"
                    className="mx-auto mb-2 opacity-40 text-slate-400"
                  />
                  <p className="font-semibold text-slate-700">No se encontraron terminales</p>
                  <p className="text-[11px] text-slate-400">
                    Intente modificando el término de búsqueda o filtros
                  </p>
                </td>
              </tr>
            ) : (
              items.map((t) => {
                const deptosActivos =
                  t.departamentosActivos && t.departamentosActivos.length > 0
                    ? t.departamentosActivos
                    : t.departamento
                    ? [
                        {
                          departamentoId: t.departamento.id,
                          codigo: t.departamento.codigo,
                          nombre: t.departamento.nombre,
                          numeroLineas: 1,
                          esPrincipal: true,
                        },
                      ]
                    : [];

                const listaDeptosTexto =
                  deptosActivos.length > 0
                    ? deptosActivos.map((d) => d.nombre).join(' · ')
                    : 'Sin departamento asignado';
                const estaActiva = t.estado === 'ACTIVO' && !t.fechaRevocacion;
                const tieneSerie = Boolean(t.serieConsecutivo);
                const menuAbierto = menuAbiertoId === t.id;

                return (
                  <tr key={t.id} className="hover:bg-slate-50/80 transition-colors">
                    {/* Terminal + departamentos en jerarquía clara */}
                    <td className="py-3 px-4">
                      <div className="text-sm font-black text-slate-900 tracking-tight leading-snug">
                        {t.nombre}
                      </div>
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mt-0.5">
                        {listaDeptosTexto}
                      </div>
                    </td>

                    {/* Serie utilizada */}
                    <td className="py-3 px-4">
                      {tieneSerie ? (
                        <div>
                          <div className="font-bold text-slate-800 leading-snug">
                            {t.serie?.nombre || t.serieConsecutivo}
                          </div>
                          {t.serie?.nombre && t.serie.nombre.toUpperCase() !== t.serieConsecutivo && (
                            <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                              {t.serieConsecutivo}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-[11px] font-semibold text-amber-700">
                          Sin serie asignada
                        </span>
                      )}
                    </td>

                    {/* Último consecutivo con tipografía numérica destacada */}
                    <td className="py-3 px-4 text-right">
                      {tieneSerie && t.serie ? (
                        <span
                          className="font-mono text-sm font-black text-slate-900 tabular-nums"
                          title={`Siguiente consecutivo: #${t.serie.ultimoConsecutivo + 1}`}
                        >
                          #{t.serie.ultimoConsecutivo.toLocaleString('es-MX')}
                        </span>
                      ) : (
                        <span className="font-mono text-xs text-slate-300">—</span>
                      )}
                    </td>

                    {/* Estado de configuración claro y discreto */}
                    <td className="py-3 px-4">
                      {!estaActiva ? (
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-rose-700">
                          <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                          Inactiva
                        </span>
                      ) : tieneSerie ? (
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700">
                          <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                          Configurada
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-700">
                          <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                          Configuración pendiente
                        </span>
                      )}
                    </td>

                    {/* Último acceso */}
                    <td className="py-3 px-4 text-slate-600 text-[11px] font-mono whitespace-nowrap">
                      {t.fechaUltimoAcceso
                        ? new Date(t.fechaUltimoAcceso).toLocaleString('es-MX', {
                            dateStyle: 'short',
                            timeStyle: 'short',
                          })
                        : 'Nunca'}
                    </td>

                    {/* Acciones: OTP directo + menú contextual de tres puntos */}
                    <td className="py-3 px-4 text-right">
                      {estaActiva ? (
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => onSolicitarOtp(t)}
                            disabled={generandoOtpId === t.id}
                            className="h-7.5 text-[11px] font-bold px-2.5 text-slate-700 bg-white border-slate-300 hover:bg-slate-50 cursor-pointer"
                            title="Generar código OTP para vincular en la estación física"
                          >
                            {generandoOtpId === t.id ? (
                              <Spinner size="xs" />
                            ) : (
                              <>
                                <Icon name="key" size="14px" className="mr-1 text-slate-500" />
                                <span>OTP</span>
                              </>
                            )}
                          </Button>

                          <div
                            className="relative"
                            ref={menuAbierto ? menuContainerRef : undefined}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setMenuAbiertoId((prev) => (prev === t.id ? null : t.id))
                              }
                              className="h-7.5 w-7.5 inline-flex items-center justify-center rounded-lg border border-transparent text-slate-500 hover:text-slate-900 hover:bg-slate-100 hover:border-slate-200 transition-colors cursor-pointer"
                              aria-label={`Más acciones para ${t.nombre}`}
                              aria-expanded={menuAbierto}
                            >
                              <Icon name="more_vert" size="18px" />
                            </button>

                            {menuAbierto && (
                              <div className="absolute right-0 mt-1 w-40 rounded-xl border border-slate-200 bg-white shadow-lg py-1 z-30 text-left animate-in fade-in duration-100">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMenuAbiertoId(null);
                                    onAbrirReasignar(t);
                                  }}
                                  className="w-full px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                                >
                                  <Icon name="settings" size="15px" className="text-slate-400" />
                                  <span>Configurar</span>
                                </button>
                                <div className="my-1 border-t border-slate-100" />
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMenuAbiertoId(null);
                                    onAbrirRevocar(t);
                                  }}
                                  className="w-full px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer"
                                >
                                  <Icon name="block" size="15px" className="text-rose-500" />
                                  <span>Revocar terminal</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400 italic">Sin acciones</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Footer de conteo */}
      <div className="flex items-center justify-between p-3.5 border-t border-border bg-app-surface text-xs rounded-b-xl select-none">
        <span className="text-text-secondary">
          Mostrando <strong className="text-text-primary font-bold">{items.length}</strong> de{' '}
          <strong className="text-text-primary font-bold">{totalItems}</strong> terminales físicas
          registradas
        </span>
      </div>
    </div>
  );
}
