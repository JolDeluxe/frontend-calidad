import { useState, useEffect, useCallback } from 'react';
import { Modal, ModalHeader, ModalBody, ModalFooter } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { ApiError } from '@/lib/api/http-client';
import { inspeccionesApi } from '../api/inspecciones-api';
import type { ResumenSemanalTerminalResponse } from '../types/inspecciones.types';

export interface ResumenSemanalTerminalModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function formatearCantidad(cantidad: number, singular: string, plural: string): string {
  const num = cantidad.toLocaleString('es-MX');
  return `${num} ${cantidad === 1 ? singular : plural}`;
}

function formatearRegistros(registros: number): string {
  const num = registros.toLocaleString('es-MX');
  return `${num} ${registros === 1 ? 'registro' : 'registros'}`;
}

function formatearListaDepartamentos(deptos: Array<{ nombre: string }>): string {
  if (deptos.length === 0) return 'tu área';
  if (deptos.length === 1) return deptos[0]!.nombre;
  if (deptos.length === 2) return `${deptos[0]!.nombre} y ${deptos[1]!.nombre}`;
  return `${deptos.slice(0, -1).map((d) => d.nombre).join(', ')} y ${deptos[deptos.length - 1]!.nombre}`;
}

export function ResumenSemanalTerminalModal({
  isOpen,
  onClose,
}: ResumenSemanalTerminalModalProps) {
  const [data, setData] = useState<ResumenSemanalTerminalResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<{ tipo: 'auth' | 'red'; mensaje: string } | null>(null);
  const [desgloseExternosAbierto, setDesgloseExternosAbierto] = useState(false);

  const cargarResumen = useCallback(async (signal?: { cancelado: boolean }) => {
    setIsLoading(true);
    setError(null);

    try {
      const resp = await inspeccionesApi.getResumenSemanalTerminal();
      if (signal?.cancelado) return;
      setData(resp);
    } catch (err: unknown) {
      if (signal?.cancelado) return;
      // Nunca mostrar datos obsoletos ante error
      setData(null);
      if (err instanceof ApiError && (err.statusCode === 401 || err.statusCode === 403)) {
        setError({
          tipo: 'auth',
          mensaje:
            err.message ||
            'No tienes autorización o la estación no se encuentra vinculada para consultar este resumen.',
        });
      } else if (err instanceof ApiError) {
        setError({
          tipo: 'red',
          mensaje: err.message || 'No fue posible obtener el resumen semanal.',
        });
      } else {
        setError({
          tipo: 'red',
          mensaje:
            'Sin conexión con el servidor. Verifica la red e intenta nuevamente para consultar el resumen semanal.',
        });
      }
    } finally {
      if (!signal?.cancelado) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setDesgloseExternosAbierto(false);
      return;
    }

    const signal = { cancelado: false };
    void cargarResumen(signal);

    return () => {
      signal.cancelado = true;
    };
  }, [isOpen, cargarResumen]);

  if (!isOpen) return null;

  const unidadSingular = data?.lineaNegocio.unidadSingular ?? 'par';
  const unidadPlural = data?.lineaNegocio.unidadPlural ?? 'pares';
  const unidadAbrev = data?.lineaNegocio.unidadAbreviatura ?? 'prs';
  const nombreDeptosPropios = data ? formatearListaDepartamentos(data.terminal.departamentos) : '';
  const esAccesorios = Boolean(data?.lineaNegocio.codigo.toUpperCase().includes('ACCESORIO'));
  const mostrarOtrasAreas = Boolean(
    data && !esAccesorios && data.defectosPropiosEnOtrasAreas.porArea.length > 0,
  );

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="md">
      <ModalHeader onClose={onClose}>
        <div className="flex flex-col gap-0.5 pr-4">
          <div className="flex items-center gap-2">
            <Icon name="bar_chart" size="20px" className="text-brand-primary shrink-0" />
            <h2 className="text-base sm:text-lg font-black tracking-tight text-slate-900">
              Resumen semanal
            </h2>
          </div>
          {data && (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 font-medium">
              <span className="font-bold text-slate-700">{data.periodo.semanaEtiqueta}</span>
              <span aria-hidden="true">·</span>
              <span>{data.periodo.rangoEtiqueta}</span>
            </div>
          )}
        </div>
      </ModalHeader>

      <ModalBody className="space-y-3">
        {/* Aviso informativo cuando es miércoles y se muestra la semana anterior */}
        {data?.periodo.esSemanaAnteriorPorMiercoles && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-sky-50 border border-sky-200 text-sky-900 text-xs font-medium">
            <Icon name="info" size="16px" className="text-sky-600 shrink-0" />
            <span>
              Hoy es miércoles (inicio de semana operativa). Se muestra el cierre de la semana anterior.
            </span>
          </div>
        )}

        {/* Estado de carga */}
        {isLoading && (
          <div className="space-y-3 py-2" aria-busy="true">
            <div className="h-24 rounded-xl bg-slate-100 animate-pulse border border-slate-200/70" />
            <div className="h-20 rounded-xl bg-slate-100 animate-pulse border border-slate-200/70" />
            <div className="h-20 rounded-xl bg-slate-100 animate-pulse border border-slate-200/70" />
            <p className="text-center text-xs text-slate-500 font-medium pt-1">
              Cargando resumen semanal...
            </p>
          </div>
        )}

        {/* Estado de error (red o autorización) */}
        {!isLoading && error && (
          <div
            className={`rounded-xl border p-4 text-center space-y-3 ${
              error.tipo === 'auth'
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
          >
            <div className="mx-auto h-10 w-10 rounded-full bg-white/80 flex items-center justify-center border border-current/15">
              <Icon
                name={error.tipo === 'auth' ? 'lock' : 'wifi_off'}
                size="20px"
                className={error.tipo === 'auth' ? 'text-amber-700' : 'text-rose-600'}
              />
            </div>
            <p className="text-xs sm:text-sm font-medium leading-relaxed">{error.mensaje}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void cargarResumen()}
              className="h-8 px-3 text-xs font-bold bg-white cursor-pointer"
            >
              <Icon name="refresh" size="15px" className="mr-1" />
              Reintentar
            </Button>
          </div>
        )}

        {/* Contenido principal cargado */}
        {!isLoading && !error && data && (
          <div className="space-y-3">
            {/* Tarjeta 1: Capturado en esta estación */}
            <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="h-7 w-7 rounded-lg bg-brand-primary/10 text-brand-primary flex items-center justify-center shrink-0">
                    <Icon name="desktop_windows" size="16px" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Capturado en esta estación
                    </p>
                    <p className="text-xs font-bold text-slate-800 truncate uppercase">
                      {data.terminal.lugarDeteccion || data.terminal.nombre}
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-semibold text-slate-500 uppercase shrink-0">
                  {data.lineaNegocio.nombre}
                </span>
              </div>

              {data.miTerminal.totalRegistros === 0 ? (
                <p className="text-xs text-slate-500 bg-slate-50 rounded-lg px-3 py-2 border border-slate-100">
                  Sin capturas esta semana.
                </p>
              ) : (
                <>
                  <div className="flex items-baseline justify-between gap-3 pt-0.5">
                    <p className="text-2xl font-black tracking-tight text-slate-900">
                      {formatearCantidad(
                        data.miTerminal.totalCantidad,
                        unidadSingular,
                        unidadPlural,
                      )}
                    </p>
                    <span className="text-xs font-semibold text-slate-500">
                      {formatearRegistros(data.miTerminal.totalRegistros)}
                    </span>
                  </div>

                  {/* Desglose por departamento en esta estación */}
                  {data.miTerminal.porDepartamento.length > 0 && (
                    <div className="space-y-1 pt-2 border-t border-slate-100">
                      {data.miTerminal.porDepartamento.map((depto) => (
                        <div
                          key={depto.departamentoId}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200/80 text-xs"
                        >
                          <span className="font-bold text-slate-700 uppercase truncate">
                            {depto.departamentoNombre}
                          </span>
                          <span className="font-black text-slate-900 shrink-0">
                            {depto.cantidad.toLocaleString('es-MX')} {unidadAbrev}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Desglose L1 / L2 solo cuando la estación maneja líneas */}
                  {data.terminal.manejaLineas && data.miTerminal.desgloseLineas.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                      {data.miTerminal.desgloseLineas.map((item) => (
                        <div
                          key={item.linea}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                        >
                          <span className="font-black text-slate-800">{item.linea}:</span>
                          <span className="font-bold text-slate-700">
                            {item.cantidad.toLocaleString('es-MX')} {unidadAbrev}
                          </span>
                          <span className="text-slate-400 text-[11px]">
                            ({item.registros.toLocaleString('es-MX')})
                          </span>
                        </div>
                      ))}

                      {data.miTerminal.sinLinea && data.miTerminal.sinLinea.registros > 0 && (
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                          <span className="font-bold">Sin línea:</span>
                          <span className="font-bold">
                            {data.miTerminal.sinLinea.cantidad.toLocaleString('es-MX')} {unidadAbrev}
                          </span>
                          <span className="text-amber-700/80 text-[11px]">
                            ({data.miTerminal.sinLinea.registros.toLocaleString('es-MX')})
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </section>

            {/* Tarjeta 2: Total general de planta */}
            <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  Total general de la semana
                </p>
                <span className="text-[11px] font-semibold text-slate-500 uppercase">
                  {data.lineaNegocio.nombre}
                </span>
              </div>

              <div className="pt-0.5">
                <p className="text-xl font-black tracking-tight text-slate-900">
                  {formatearCantidad(
                    data.totalGeneralPlanta.totalCantidad,
                    unidadSingular,
                    unidadPlural,
                  )}
                </p>
              </div>

              {data.totalGeneralPlanta.porDepartamento.length > 0 && (
                <div className="space-y-1 pt-2 border-t border-slate-200/80">
                  {data.totalGeneralPlanta.porDepartamento.map((depto) => (
                    <div
                      key={depto.departamentoId}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200/80 text-xs"
                    >
                      <span className="font-bold text-slate-700 uppercase truncate">
                        {depto.departamentoNombre}
                      </span>
                      <span className="font-black text-slate-900 shrink-0">
                        {depto.cantidad.toLocaleString('es-MX')} {unidadAbrev}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Tarjeta 3: Defectos propios encontrados en otras áreas (solo BOTA y cuando existen) */}
            {mostrarOtrasAreas && (
              <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    <span className="h-7 w-7 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center shrink-0 mt-0.5">
                      <Icon name="alt_route" size="16px" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Defectos de {nombreDeptosPropios} encontrados en otras áreas
                      </p>
                      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 mt-1">
                        <span className="text-xl font-black tracking-tight text-slate-900">
                          {formatearCantidad(
                            data.defectosPropiosEnOtrasAreas.totalCantidad,
                            unidadSingular,
                            unidadPlural,
                          )}
                        </span>
                        <span className="text-xs font-semibold text-slate-500">
                          {formatearRegistros(data.defectosPropiosEnOtrasAreas.totalRegistros)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setDesgloseExternosAbierto((prev) => !prev)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 transition-colors cursor-pointer shrink-0"
                    aria-expanded={desgloseExternosAbierto}
                  >
                    <span>{desgloseExternosAbierto ? 'Ocultar desglose' : 'Ver desglose'}</span>
                    <Icon
                      name={desgloseExternosAbierto ? 'expand_less' : 'expand_more'}
                      size="16px"
                    />
                  </button>
                </div>

                {desgloseExternosAbierto && (
                  <div className="pt-2 border-t border-slate-100 space-y-1.5 animate-in fade-in duration-150">
                    {data.defectosPropiosEnOtrasAreas.porArea.map((area) => (
                      <div
                        key={area.departamentoId}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200/80 text-xs"
                      >
                        <span className="font-bold text-slate-800 uppercase truncate">
                          {area.departamentoNombre}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-black text-slate-900">
                            {formatearCantidad(area.cantidad, unidadSingular, unidadPlural)}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            ({formatearRegistros(area.registros)})
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </ModalBody>

      <ModalFooter>
        <div className="flex items-center justify-between w-full gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isLoading}
            onClick={() => void cargarResumen()}
            className="text-xs font-semibold text-slate-600 hover:text-slate-900 gap-1 cursor-pointer"
          >
            <Icon name="refresh" size="15px" />
            <span>Actualizar</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            className="text-xs font-bold px-4 cursor-pointer"
          >
            Cerrar
          </Button>
        </div>
      </ModalFooter>
    </Modal>
  );
}
