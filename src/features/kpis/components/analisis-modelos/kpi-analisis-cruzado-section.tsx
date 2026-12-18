import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { kpisApi } from '../../api/kpis-api';
import type {
  KpiFichaDepartamento,
  KpisAnalisisModelosResponse,
  PeriodoKpis,
} from '../../types/kpis.types';
import {
  obtenerEtiquetasUnidad,
  type UnidadMedidaLinea,
} from '@/shared/utils/unidad-medida.utils';
import {
  obtenerDefectosPorModelo,
  obtenerModelosPorDefecto,
  obtenerSubfichasLineaDepto,
  resolverAmbitoDesdeKpis,
  type SubfiltroLineaAcabado,
} from '../../utils/analisis-modelos.utils';
import { AnalisisDefectosPanel } from './analisis-defectos-panel';
import { AnalisisGeneralDepartamentos } from './analisis-general-departamentos';
import { AnalisisModelosPanel } from './analisis-modelos-panel';

interface KpiAnalisisCruzadoSectionProps {
  periodo?: PeriodoKpis;
  lineaId?: number;
  unidadMedida?: UnidadMedidaLinea;
  anioIso: number;
  semanaIso: number;
  anio?: number;
  mes?: number;
  fechaDesde?: string;
  fechaHasta?: string;
  periodoLabel?: string;
  deptoActivo: string;
  fichas: KpiFichaDepartamento[];
  onSeleccionarDepto?: (deptoId: string) => void;
  onAnalisisCargado?: (data: KpisAnalisisModelosResponse | null) => void;
}

type EjeDesglose = 'defecto' | 'modelo';

/**
 * Ficha «Análisis Defectos × Modelos» — vista única, limpia y ejecutiva:
 * - En GENERAL: gráfica «Defectos por Departamento» + tarjetas Top 3 por área
 * - 2 gráficas horizontales Top 10 (Defectos y Modelos con Más Defectos)
 * - 1 panel limpio de desglose al hacer clic en cualquier barra
 */
export function KpiAnalisisCruzadoSection({
  periodo = 'semana',
  lineaId,
  unidadMedida = 'PARES',
  anioIso,
  semanaIso,
  anio,
  mes,
  fechaDesde,
  fechaHasta,
  periodoLabel,
  deptoActivo,
  fichas,
  onSeleccionarDepto,
  onAnalisisCargado,
}: KpiAnalisisCruzadoSectionProps) {
  const etiquetasUnidad = obtenerEtiquetasUnidad(unidadMedida);
  const [ejeDesglose, setEjeDesglose] = useState<EjeDesglose>('defecto');
  const [lineaSubfiltro, setLineaSubfiltro] = useState<SubfiltroLineaAcabado>('GENERAL');

  const [data, setData] = useState<KpisAnalisisModelosResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  const [defectoSeleccionadoId, setDefectoSeleccionadoId] = useState<number | null>(null);
  const [modeloSeleccionadoKey, setModeloSeleccionadoKey] = useState<string | null>(null);
  const [limiteModelosDesglose, setLimiteModelosDesglose] = useState(10);
  const [limiteDefectosDesglose, setLimiteDefectosDesglose] = useState(10);

  useEffect(() => {
    setLimiteModelosDesglose(10);
  }, [defectoSeleccionadoId, deptoActivo, periodo, anioIso, semanaIso, anio, mes, fechaDesde, fechaHasta]);

  useEffect(() => {
    setLimiteDefectosDesglose(10);
  }, [modeloSeleccionadoKey, deptoActivo, periodo, anioIso, semanaIso, anio, mes, fechaDesde, fechaHasta]);

  const subfichasLinea = useMemo(
    () => obtenerSubfichasLineaDepto(deptoActivo, fichas),
    [deptoActivo, fichas],
  );

  useEffect(() => {
    setLineaSubfiltro('GENERAL');
  }, [deptoActivo]);

  const ambito = useMemo(
    () =>
      resolverAmbitoDesdeKpis(
        deptoActivo,
        subfichasLinea.length > 0 ? lineaSubfiltro : 'GENERAL',
      ),
    [deptoActivo, subfichasLinea.length, lineaSubfiltro],
  );

  const cargarAnalisis = useCallback(
    async (signal: { cancelled: boolean }) => {
      try {
        setLoading(true);
        setErrorMsg(null);
        const res = await kpisApi.getAnalisisModelos({
          periodo,
          lineaId,
          anioIso,
          semanaIso,
          anio,
          mes,
          fechaDesde,
          fechaHasta,
          ambito,
          incluirConcentradoSinLote: true,
          modo: 'completo',
        });
        if (!signal.cancelled) {
          setData(res);
          onAnalisisCargado?.(res);
          setDefectoSeleccionadoId((prev) =>
            prev !== null && res.defectos.some((d) => d.defectoId === prev)
              ? prev
              : (res.defectos[0]?.defectoId ?? null),
          );
          setModeloSeleccionadoKey((prev) =>
            prev !== null && res.modelos.some((m) => m.modeloKey === prev)
              ? prev
              : (res.modelos[0]?.modeloKey ?? null),
          );
        }
      } catch (err) {
        console.error('Error al cargar análisis Defectos × Modelos:', err);
        if (!signal.cancelled) {
          setErrorMsg('No se pudo cargar el análisis de Defectos × Modelos para esta semana.');
        }
      } finally {
        if (!signal.cancelled) {
          setLoading(false);
        }
      }
    },
    [periodo, lineaId, anioIso, semanaIso, anio, mes, fechaDesde, fechaHasta, ambito, onAnalisisCargado],
  );

  useEffect(() => {
    const signal = { cancelled: false };
    void cargarAnalisis(signal);
    return () => {
      signal.cancelled = true;
    };
  }, [cargarAnalisis, retryTick]);

  const defectoActivo = useMemo(() => {
    if (!data || data.defectos.length === 0) return null;
    return data.defectos.find((d) => d.defectoId === defectoSeleccionadoId) ?? data.defectos[0];
  }, [data, defectoSeleccionadoId]);

  const modeloActivo = useMemo(() => {
    if (!data || data.modelos.length === 0) return null;
    return data.modelos.find((m) => m.modeloKey === modeloSeleccionadoKey) ?? data.modelos[0];
  }, [data, modeloSeleccionadoKey]);

  const modelosDelDefecto = useMemo(() => {
    if (!data || !defectoActivo) return [];
    return obtenerModelosPorDefecto(
      data.cruces,
      data.modelos,
      defectoActivo.defectoId,
      defectoActivo.paresDefectuosos,
    );
  }, [data, defectoActivo]);

  const defectosDelModelo = useMemo(() => {
    if (!data || !modeloActivo) return [];
    return obtenerDefectosPorModelo(
      data.cruces,
      data.defectos,
      modeloActivo.modeloKey,
      modeloActivo.paresDefectuosos,
    );
  }, [data, modeloActivo]);

  const handleSeleccionarDefecto = (defectoId: number) => {
    setDefectoSeleccionadoId(defectoId);
    setEjeDesglose('defecto');
  };

  const handleSeleccionarModelo = (modeloKey: string) => {
    setModeloSeleccionadoKey(modeloKey);
    setEjeDesglose('modelo');
  };

  const resumen = data?.resumen;
  const tituloAmbito =
    data?.ambito.nombre ?? (deptoActivo === 'TODOS' ? 'GENERAL' : deptoActivo);

  return (
    <article className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5">
      {/* Encabezado idéntico a `kpi-ficha-departamento.tsx` */}
      <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2.5 flex-wrap sm:justify-self-start">
          <h2 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 uppercase">
            {tituloAmbito}
          </h2>
          {subfichasLinea.length > 0 && (
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setLineaSubfiltro('GENERAL')}
                className={`px-2 py-0.5 rounded-md font-semibold cursor-pointer ${
                  lineaSubfiltro === 'GENERAL'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Todas
              </button>
              {subfichasLinea.map((sf) => (
                <button
                  key={sf.codigo}
                  type="button"
                  onClick={() => setLineaSubfiltro(sf.codigo)}
                  className={`px-2 py-0.5 rounded-md font-semibold cursor-pointer ${
                    lineaSubfiltro === sf.codigo
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {sf.etiqueta}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="hidden sm:flex justify-center">
          <img src="/img/01_Cuadra.png" alt="Cuadra" className="h-7 sm:h-8 w-auto object-contain" />
        </div>

        <span className="sm:justify-self-end text-lg sm:text-2xl font-black tracking-tight text-slate-700 uppercase">
          {periodoLabel ?? `Semana ${semanaIso} · ${anioIso}`}
        </span>
      </div>

      {/* Error */}
      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 flex items-center justify-between gap-3 text-sm text-rose-800">
          <span>{errorMsg}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setRetryTick((t) => t + 1)}
          >
            Reintentar
          </Button>
        </div>
      )}

      {/* Carga inicial */}
      {loading && !data ? (
        <div className="py-12 text-center text-sm text-slate-400">
          Calculando análisis de defectos y modelos...
        </div>
      ) : data && resumen ? (
        <div className={`space-y-5 transition-opacity ${loading ? 'opacity-60' : 'opacity-100'}`}>
          {resumen.totalParesDefectuosos === 0 ? (
            <div className="rounded-xl border border-slate-200/90 bg-slate-50/40 p-10 text-center text-sm text-slate-500">
              Sin pares defectuosos registrados en este periodo para el ámbito seleccionado.
            </div>
          ) : (
            <>
              {/* Vista global de GENERAL: gráfica por departamento + tarjetas Top 3 */}
              {deptoActivo === 'TODOS' && onSeleccionarDepto && (
                <AnalisisGeneralDepartamentos
                  fichas={fichas}
                  onSeleccionarDepto={onSeleccionarDepto}
                />
              )}

              {/* 2 gráficas horizontales Top 10 lado a lado */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <AnalisisDefectosPanel
                  defectos={data.defectos}
                  defectoSeleccionadoId={defectoActivo?.defectoId ?? null}
                  activoEnDesglose={ejeDesglose === 'defecto'}
                  onSeleccionarDefecto={handleSeleccionarDefecto}
                />

                <AnalisisModelosPanel
                  modelos={data.modelos}
                  modeloSeleccionadoKey={modeloActivo?.modeloKey ?? null}
                  activoEnDesglose={ejeDesglose === 'modelo'}
                  onSeleccionarModelo={handleSeleccionarModelo}
                />
              </div>

              {/* Desglose limpio del defecto seleccionado (solo lectura) */}
              {ejeDesglose === 'defecto' && defectoActivo && (
                <div className="rounded-xl border border-slate-200/90 bg-slate-50/40 p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-slate-200/70 pb-3">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                        Modelos afectados por el defecto seleccionado
                        {modelosDelDefecto.length > 10 && (
                          <span className="ml-1.5 font-semibold normal-case text-slate-400">
                            (Mostrando {Math.min(limiteModelosDesglose, modelosDelDefecto.length)} de{' '}
                            {modelosDelDefecto.length})
                          </span>
                        )}
                      </span>
                      <h3 className="text-base font-black text-slate-900 mt-0.5">
                        {defectoActivo.defecto}
                      </h3>
                    </div>
                    <span className="font-codigo text-base font-black text-[#1e4f9c] tabular-nums shrink-0">
                      {defectoActivo.paresDefectuosos.toLocaleString('es-MX')}{' '}
                      <span className="text-xs font-semibold text-slate-500">
                        {defectoActivo.paresDefectuosos === 1
                          ? etiquetasUnidad.singular
                          : etiquetasUnidad.plural}
                      </span>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3">
                    {modelosDelDefecto.slice(0, limiteModelosDesglose).map((m, idx) => (
                      <div key={m.modeloKey} className="space-y-1.5">
                        <div className="flex items-baseline justify-between gap-2 text-xs sm:text-[13px]">
                          <div className="min-w-0 flex items-baseline gap-1.5">
                            <span className="font-codigo text-[11px] font-bold text-slate-400 tabular-nums shrink-0">
                              {idx + 1}.
                            </span>
                            <span className="font-codigo font-bold text-slate-900 shrink-0">
                              {m.modelo}
                            </span>
                            {m.descripcion && (
                              <span className="text-[11px] text-slate-500 truncate">
                                {m.descripcion}
                              </span>
                            )}
                          </div>
                          <span className="font-codigo tabular-nums font-bold text-slate-900 shrink-0">
                            {m.paresDefectuosos.toLocaleString('es-MX')}{' '}
                            <span className="font-normal text-slate-400">
                              {m.paresDefectuosos === 1
                                ? etiquetasUnidad.singular
                                : etiquetasUnidad.corta}
                            </span>
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-200/70 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#1e4f9c]"
                            style={{
                              width: `${Math.min(100, Math.max(2, m.participacionEnDefectoPct))}%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  {modelosDelDefecto.length > 10 && (
                    <div className="flex items-center justify-center gap-2 pt-1">
                      {limiteModelosDesglose < modelosDelDefecto.length && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setLimiteModelosDesglose((prev) => prev + 10)}
                          className="h-8 px-3 text-xs font-semibold border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          Ver {Math.min(10, modelosDelDefecto.length - limiteModelosDesglose)} más
                          {' '}({modelosDelDefecto.length - limiteModelosDesglose} restantes)
                        </Button>
                      )}
                      {limiteModelosDesglose > 10 && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setLimiteModelosDesglose(10)}
                          className="h-8 px-3 text-xs font-semibold border-slate-200 bg-white text-slate-500 hover:text-slate-700 cursor-pointer"
                        >
                          Mostrar solo Top 10
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Desglose limpio del modelo seleccionado (solo lectura) */}
              {ejeDesglose === 'modelo' && modeloActivo && (
                <div className="rounded-xl border border-slate-200/90 bg-slate-50/40 p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-slate-200/70 pb-3">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                        Defectos que afectan al modelo seleccionado
                        {defectosDelModelo.length > 10 && (
                          <span className="ml-1.5 font-semibold normal-case text-slate-400">
                            (Mostrando {Math.min(limiteDefectosDesglose, defectosDelModelo.length)} de{' '}
                            {defectosDelModelo.length})
                          </span>
                        )}
                      </span>
                      <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                        <h3 className="text-base font-black font-codigo text-[#1e4f9c]">
                          {modeloActivo.modelo}
                        </h3>
                        {modeloActivo.descripcion && (
                          <span className="text-sm font-medium text-slate-600">
                            {modeloActivo.descripcion}
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="font-codigo text-base font-black text-slate-900 tabular-nums shrink-0">
                      {modeloActivo.paresDefectuosos.toLocaleString('es-MX')}{' '}
                      <span className="text-xs font-semibold text-slate-500">
                        {modeloActivo.paresDefectuosos === 1
                          ? etiquetasUnidad.singular
                          : etiquetasUnidad.plural}
                      </span>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3">
                    {defectosDelModelo.slice(0, limiteDefectosDesglose).map((d, idx) => (
                      <div key={d.defectoId} className="space-y-1.5">
                        <div className="flex items-baseline justify-between gap-2 text-xs sm:text-[13px]">
                          <div className="min-w-0 flex items-baseline gap-1.5">
                            <span className="font-codigo text-[11px] font-bold text-slate-400 tabular-nums shrink-0">
                              {idx + 1}.
                            </span>
                            <span className="truncate font-semibold text-slate-800">
                              {d.defectoNombre}
                            </span>
                          </div>
                          <span className="font-codigo tabular-nums font-bold text-slate-900 shrink-0">
                            {d.paresDefectuosos.toLocaleString('es-MX')}{' '}
                            <span className="font-normal text-slate-400">
                              {d.paresDefectuosos === 1
                                ? etiquetasUnidad.singular
                                : etiquetasUnidad.corta}
                            </span>
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-200/70 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#1e4f9c]"
                            style={{
                              width: `${Math.min(100, Math.max(2, d.participacionEnModeloPct))}%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  {defectosDelModelo.length > 10 && (
                    <div className="flex items-center justify-center gap-2 pt-1">
                      {limiteDefectosDesglose < defectosDelModelo.length && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setLimiteDefectosDesglose((prev) => prev + 10)}
                          className="h-8 px-3 text-xs font-semibold border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          Ver {Math.min(10, defectosDelModelo.length - limiteDefectosDesglose)} más
                          {' '}({defectosDelModelo.length - limiteDefectosDesglose} restantes)
                        </Button>
                      )}
                      {limiteDefectosDesglose > 10 && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setLimiteDefectosDesglose(10)}
                          className="h-8 px-3 text-xs font-semibold border-slate-200 bg-white text-slate-500 hover:text-slate-700 cursor-pointer"
                        >
                          Mostrar solo Top 10
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      ) : null}
    </article>
  );
}
