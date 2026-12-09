import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils/cn';
import {
  auditoriaApi,
  type EjecucionSyncLegacyItem,
  type RechazoFilaLegacy,
} from '../api/auditoria-api';

const ITEMS_PER_PAGE = 100;

const ARCHIVOS_TXT = [
  'Defectos_corte.txt',
  'Defectos_Preliminares.txt',
  'Defectos_Bordado.txt',
  'Defectos_Pespunte.txt',
  'Defectos_Montado.txt',
  'Defectos_Avios.txt',
  'Defectos_Acabado.txt',
];

function formatearFechaHora(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('es-MX', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function traducirMotivo(motivo: string): { titulo: string; detalle: string } {
  const [codigo, extra] = motivo.split(':');
  switch (codigo) {
    case 'PARES_INVALIDOS':
      return {
        titulo: 'Cantidad de pares vacía o en 0',
        detalle: `La columna Prs tiene "${extra ?? '0'}"`,
      };
    case 'DEFECTO_NO_EXISTE_EN_CATALOGO':
      return {
        titulo: 'Código de defecto no encontrado',
        detalle: `La clave ${extra ?? '—'} no existe en el catálogo`,
      };
    case 'LOTE_VACIO_O_SINTETICO':
      return {
        titulo: 'Sin número de lote',
        detalle: 'La columna Lote venía vacía en el archivo TXT',
      };
    case 'DUPLICADO_EN_MISMO_ARCHIVO':
      return {
        titulo: 'Registro repetido en el archivo',
        detalle: 'Ya existe otra fila con el mismo folio No. en ese año',
      };
    case 'FECHA_INVALIDA':
      return {
        titulo: 'Fecha inválida o vacía',
        detalle: 'No tiene formato DD/MM/AAAA',
      };
    case 'COLUMNAS_INSUFICIENTES':
      return {
        titulo: 'Fila incompleta',
        detalle: 'Faltan columnas en el renglón del TXT',
      };
    case 'DEPARTAMENTO_ADORNO_SEGREGADO':
      return {
        titulo: 'Departamento Adorno excluido',
        detalle: 'Adorno se captura/sincroniza por separado',
      };
    default:
      return { titulo: codigo || motivo, detalle: extra ?? '' };
  }
}

function obtenerDetalleFallo(detalleErrores: EjecucionSyncLegacyItem['detalleErrores']): {
  titulo: string;
  descripcion: string;
} {
  let raw = '';
  if (!detalleErrores) {
    return { titulo: 'Error sin detalle', descripcion: 'No se guardó información adicional.' };
  }
  if (typeof detalleErrores === 'string') {
    raw = detalleErrores;
  } else {
    const msg = detalleErrores.mensaje || detalleErrores.message || detalleErrores.error;
    raw = typeof msg === 'string' && msg.trim() ? msg : JSON.stringify(detalleErrores);
  }

  if (
    raw.includes('SIMULAD') ||
    raw.includes('SIMULATED') ||
    raw.includes('scheduler_test') ||
    raw.includes('Test_Orphan') ||
    raw.includes('CORRUPT_HEADER_WITHOUT_TABS')
  ) {
    return {
      titulo: 'Prueba técnica del sistema (no es error de producción)',
      descripcion: 'Registro generado automáticamente durante pruebas de desarrollo/validación.',
    };
  }
  if (raw.startsWith('ARCHIVO_INESTABLE_EN_ESCRITURA')) {
    return {
      titulo: 'El archivo se estaba guardando al mismo tiempo',
      descripcion:
        'Alguien modificó el archivo TXT justo mientras se leía. Se canceló por seguridad para reintentar después.',
    };
  }
  if (raw.startsWith('INTERRUPCION_APAGADO_SERVIDOR')) {
    return {
      titulo: 'El servidor se reinició durante la carga',
      descripcion: 'La sincronización se detuvo porque el servidor se apagó de forma ordenada.',
    };
  }
  if (raw.startsWith('INTERRUPCION_REINICIO_BACKEND')) {
    return {
      titulo: 'Carga interrumpida por reinicio del servidor',
      descripcion: 'Una ejecución anterior quedó abierta tras un reinicio y se cerró automáticamente.',
    };
  }
  if (raw.startsWith('ESTRUCTURA_INVALIDA')) {
    return {
      titulo: 'Encabezado o formato del TXT dañado',
      descripcion: 'El archivo no tiene las columnas estándar separadas por tabulador.',
    };
  }
  if (raw.includes('El archivo origen no existe o es inaccesible')) {
    return {
      titulo: 'Archivo no encontrado o sin acceso',
      descripcion: 'El sistema no pudo abrir la ruta del archivo TXT en ese momento.',
    };
  }
  return { titulo: 'Error en la ejecución', descripcion: raw };
}

function formatearDepartamento(depto: string): string {
  const clean = (depto || '').trim().toUpperCase();
  if (clean === 'BORDADO_Y_LASER') return 'BORDADO Y LÁSER';
  return clean.replace(/_/g, ' ');
}

function extraerColumnasPreview(rechazo: RechazoFilaLegacy, archivo: string) {
  const parts = (rechazo.rawPreview || '').split('\t');
  const esAvios = archivo === 'Defectos_Avios.txt';
  return {
    fecha: (parts[2] || '').replace(/\s+/g, ''),
    lista: (parts[3] || '').trim(),
    lote: (parts[4] || '').trim(),
    linea: esAvios ? 'L1' : (parts[5] || '').trim(),
    modelo: (esAvios ? parts[5] : parts[6] || '').trim(),
    descripcion: (esAvios ? parts[6] : parts[7] || '').trim(),
    defectoClave: (esAvios ? parts[8] : parts[9] || '').trim(),
    defectoNombre: (esAvios ? parts[9] : parts[10] || '').trim(),
    prs: (esAvios ? parts[10] : parts[11] || '').trim(),
  };
}

export function SincronizacionTxtPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const archivoFiltro = searchParams.get('archivo') || '';
  const soloConRechazos = searchParams.get('rechazos') !== '0';
  const ocultarRepetidos = searchParams.get('unicos') !== '0';

  const [items, setItems] = useState<EjecucionSyncLegacyItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [cargandoMas, setCargandoMas] = useState(false);
  const [syncRunning, setSyncRunning] = useState(false);
  const [syncBanner, setSyncBanner] = useState<{
    tipo: 'info' | 'success' | 'warning';
    texto: string;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRegistros, setTotalRegistros] = useState(0);
  const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>({});

  const updateUrlParams = useCallback(
    (updates: { archivo?: string; rechazos?: boolean; unicos?: boolean }) => {
      const next = new URLSearchParams(searchParams);
      if (updates.archivo !== undefined) {
        if (updates.archivo) next.set('archivo', updates.archivo);
        else next.delete('archivo');
      }
      if (updates.rechazos !== undefined) {
        if (updates.rechazos) next.delete('rechazos');
        else next.set('rechazos', '0');
      }
      if (updates.unicos !== undefined) {
        if (updates.unicos) next.delete('unicos');
        else next.set('unicos', '0');
      }
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const cargarHistorial = useCallback(
    async (targetPage = 1, append = false) => {
      try {
        if (append) setCargandoMas(true);
        else setLoading(true);
        setErrorMsg(null);
        const res = await auditoriaApi.getLegacySyncHistory({
          page: targetPage,
          limit: ITEMS_PER_PAGE,
          archivo: archivoFiltro || undefined,
        });
        const data = res?.data;
        if (data) {
          setItems((prev) => (append ? [...prev, ...data.items] : data.items));
          setPage(data.pagination.page);
          setTotalPages(data.pagination.totalPages || 1);
          setTotalRegistros(data.pagination.total);
          if (!append) setExpandedIds({});
        }
      } catch (err) {
        console.error('Error al cargar historial de sincronización TXT:', err);
        setErrorMsg('No se pudo cargar el historial de sincronizaciones TXT.');
      } finally {
        setLoading(false);
        setCargandoMas(false);
      }
    },
    [archivoFiltro],
  );

  useEffect(() => {
    void cargarHistorial(1, false);
  }, [cargarHistorial]);

  const handleCargarMas = () => {
    if (cargandoMas || page >= totalPages) return;
    void cargarHistorial(page + 1, true);
  };

  const handleRunSync = async () => {
    try {
      setSyncRunning(true);
      setSyncBanner({
        tipo: 'info',
        texto: 'Sincronizando archivos TXT... esperando resultado.',
      });
      setErrorMsg(null);
      const res = await auditoriaApi.runLegacySync(
        archivoFiltro ? { archivo: archivoFiltro } : undefined,
      );
      const cycleId = res?.data?.cycleId;

      let ultima = null as {
        cycleId: string | null;
        registrosInsertados: number;
        registrosActualizados: number;
        registrosRechazados: number;
      } | null;

      for (let intento = 0; intento < 25; intento += 1) {
        await new Promise((resolve) => setTimeout(resolve, 1200));
        const statusRes = await auditoriaApi.getLegacySyncStatus();
        const st = statusRes?.data;
        if (!st) continue;
        const terminoCiclo =
          st.estadoActual === 'INACTIVO' &&
          (!cycleId || st.ultimaEjecucion?.cycleId === cycleId);
        if (terminoCiclo) {
          ultima = st.ultimaEjecucion;
          break;
        }
      }

      await cargarHistorial(1, false);

      if (ultima) {
        const ins = ultima.registrosInsertados;
        const act = ultima.registrosActualizados;
        const rech = ultima.registrosRechazados;
        if (rech > 0) {
          setSyncBanner({
            tipo: 'warning',
            texto: `Sincronización finalizada: ${ins} nuevas, ${act} actualizadas y ${rech} fila(s) rechazada(s).`,
          });
        } else if (ins > 0 || act > 0) {
          setSyncBanner({
            tipo: 'success',
            texto: `Sincronización finalizada: ${ins} fila(s) nueva(s) y ${act} actualizada(s), sin rechazos.`,
          });
        } else {
          setSyncBanner({
            tipo: 'success',
            texto: 'Sincronización finalizada: sin cambios nuevos ni filas rechazadas.',
          });
        }
      } else {
        setSyncBanner({
          tipo: 'info',
          texto: 'La sincronización sigue procesándose en segundo plano. Recarga en unos segundos para ver el resumen.',
        });
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'No se pudo iniciar la sincronización manual.';
      setSyncBanner(null);
      setErrorMsg(msg);
    } finally {
      setSyncRunning(false);
    }
  };

  const toggleExpand = (id: number) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Deduplicar rechazos ya detectados en ejecuciones anteriores (de más antigua a más reciente)
  const itemsProcesados = useMemo(() => {
    if (!ocultarRepetidos) {
      return items.map((it) => ({
        ...it,
        rechazosVisibles:
          typeof it.detalleErrores === 'object' && it.detalleErrores !== null
            ? (it.detalleErrores.rechazos ?? [])
            : [],
      }));
    }

    const vistos = new Set<string>();
    const resultadoReverso: Array<
      EjecucionSyncLegacyItem & { rechazosVisibles: RechazoFilaLegacy[] }
    > = [];

    for (let i = items.length - 1; i >= 0; i -= 1) {
      const it = items[i]!;
      const rechazosOrig =
        typeof it.detalleErrores === 'object' && it.detalleErrores !== null
          ? (it.detalleErrores.rechazos ?? [])
          : [];
      const rechazosNuevos: RechazoFilaLegacy[] = [];
      for (const r of rechazosOrig) {
        const key = `${it.archivo}|${r.lineNumber}|${r.noOriginal}|${r.motivo}`;
        if (!vistos.has(key)) {
          vistos.add(key);
          rechazosNuevos.push(r);
        }
      }
      resultadoReverso.push({
        ...it,
        rechazosVisibles: rechazosNuevos,
      });
    }

    return resultadoReverso.reverse();
  }, [items, ocultarRepetidos]);

  const itemsVisibles = useMemo(() => {
    if (!soloConRechazos) return itemsProcesados;
    return itemsProcesados.filter(
      (it) =>
        it.rechazosVisibles.length > 0 ||
        it.estado === 'FALLIDO' ||
        (!ocultarRepetidos && it.registrosRechazados > 0),
    );
  }, [itemsProcesados, soloConRechazos, ocultarRepetidos]);

  const totalRechazadosPagina = useMemo(
    () => itemsProcesados.reduce((acc, it) => acc + it.rechazosVisibles.length, 0),
    [itemsProcesados],
  );

  return (
    <div className="flex-1 flex flex-col min-h-0 space-y-3">
      {/* Encabezado */}
      <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-border/80">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 uppercase">
              RECHAZOS EN CARGA TXT
            </h1>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
              {totalRechazadosPagina} filas omitidas en esta página
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Filas de los archivos <span className="font-codigo">.txt</span> que el sistema omitió por venir incompletas o con datos inválidos. Haz clic en una carga para ver qué línea falló.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleRunSync()}
            disabled={syncRunning}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-marca-primario text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            <Icon name="sync" size="15px" className={cn(syncRunning && 'animate-spin')} />
            {syncRunning ? 'Iniciando...' : 'Sincronizar ahora'}
          </button>
        </div>
      </div>

      {/* Alertas */}
      {syncBanner && (
        <div
          className={cn(
            'rounded-lg border px-3 py-2 text-xs flex items-center gap-2',
            syncBanner.tipo === 'success' && 'border-emerald-200 bg-emerald-50 text-emerald-800',
            syncBanner.tipo === 'warning' && 'border-amber-200 bg-amber-50 text-amber-800',
            syncBanner.tipo === 'info' && 'border-sky-200 bg-sky-50 text-sky-800',
          )}
        >
          <Icon
            name={
              syncBanner.tipo === 'warning'
                ? 'warning'
                : syncBanner.tipo === 'info'
                  ? 'sync'
                  : 'check_circle'
            }
            size="16px"
            className={cn(syncBanner.tipo === 'info' && syncRunning && 'animate-spin')}
          />
          <span>{syncBanner.texto}</span>
        </div>
      )}
      {errorMsg && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 flex items-center gap-2">
          <Icon name="error" size="16px" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Filtros */}
      <div className="bg-white rounded-xl border border-border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <span>Archivo:</span>
            <select
              value={archivoFiltro}
              onChange={(e) => updateUrlParams({ archivo: e.target.value })}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-marca-primario/30"
            >
              <option value="">Todos los archivos TXT</option>
              {ARCHIVOS_TXT.map((arch) => (
                <option key={arch} value={arch}>
                  {arch}
                </option>
              ))}
            </select>
          </label>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none whitespace-nowrap">
            <input
              type="checkbox"
              checked={soloConRechazos}
              onChange={(e) => updateUrlParams({ rechazos: e.target.checked })}
              className="h-4 w-4 shrink-0 rounded border-slate-300 text-marca-primario focus:ring-marca-primario cursor-pointer"
            />
            <span>Solo cargas rechazadas</span>
          </label>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none whitespace-nowrap">
            <input
              type="checkbox"
              checked={ocultarRepetidos}
              onChange={(e) => updateUrlParams({ unicos: e.target.checked })}
              className="h-4 w-4 shrink-0 rounded border-slate-300 text-marca-primario focus:ring-marca-primario cursor-pointer"
            />
            <span>Ocultar errores ya detectados</span>
          </label>
        </div>

        <span className="text-xs text-slate-500">
          Mostrando <strong>{itemsVisibles.length}</strong> de <strong>{items.length}</strong> cargas en esta página
        </span>
      </div>

      {/* Tabla principal */}
      <div className="bg-white rounded-xl border border-border overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-border text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                <th className="py-2.5 px-3 w-8" />
                <th className="py-2.5 px-3">Fecha de carga</th>
                <th className="py-2.5 px-3">Archivo TXT</th>
                <th className="py-2.5 px-3">Departamento</th>
                <th className="py-2.5 px-3 text-center">Resultado</th>
                <th className="py-2.5 px-3 text-right">Filas leídas</th>
                <th className="py-2.5 px-3 text-right">Nuevas</th>
                <th className="py-2.5 px-3 text-right">Rechazadas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {loading && items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500">
                    Cargando historial de sincronizaciones...
                  </td>
                </tr>
              ) : itemsVisibles.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500">
                    {soloConRechazos
                      ? 'En esta página no hubo cargas con filas rechazadas. Desmarca el filtro para ver todas las cargas o cambia de página.'
                      : 'No hay registros de sincronización.'}
                  </td>
                </tr>
              ) : (
                itemsVisibles.map((item) => {
                  const rechazos = item.rechazosVisibles;
                  const cantRechazosVisibles = ocultarRepetidos
                    ? rechazos.length
                    : item.registrosRechazados;
                  const tieneDetalle =
                    rechazos.length > 0 ||
                    item.estado === 'FALLIDO' ||
                    (!ocultarRepetidos && item.registrosRechazados > 0);
                  const abierto = Boolean(expandedIds[item.id]);
                  const soloRepetidos =
                    ocultarRepetidos && item.registrosRechazados > 0 && rechazos.length === 0;

                  return (
                    <Fragment key={item.id}>
                      <tr
                        onClick={() => tieneDetalle && toggleExpand(item.id)}
                        className={cn(
                          'transition-colors',
                          tieneDetalle ? 'cursor-pointer hover:bg-amber-50/40' : 'hover:bg-slate-50/70',
                          abierto && 'bg-amber-50/30',
                        )}
                      >
                        <td className="py-2.5 px-3 text-slate-400">
                          {tieneDetalle && (
                            <Icon
                              name={abierto ? 'expand_more' : 'chevron_right'}
                              size="16px"
                            />
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-codigo whitespace-nowrap text-slate-700">
                          {formatearFechaHora(item.iniciadoEn)}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap">
                          {item.archivo}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                          {formatearDepartamento(item.departamento)}
                        </td>
                        <td className="py-2.5 px-3 text-center whitespace-nowrap">
                          <span
                            className={cn(
                              'inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold',
                              item.estado === 'EXITOSO' &&
                                item.registrosRechazados === 0 &&
                                'bg-emerald-100 text-emerald-800',
                              item.estado === 'EXITOSO' &&
                                cantRechazosVisibles > 0 &&
                                'bg-amber-100 text-amber-800',
                              item.estado === 'EXITOSO' &&
                                soloRepetidos &&
                                'bg-slate-100 text-slate-600',
                              item.estado === 'FALLIDO' && 'bg-rose-100 text-rose-800',
                              item.estado === 'EN_PROCESO' && 'bg-sky-100 text-sky-800',
                            )}
                          >
                            {item.estado === 'EXITOSO' && cantRechazosVisibles > 0
                              ? 'CON RECHAZOS'
                              : item.estado === 'EXITOSO' && soloRepetidos
                                ? 'YA REPORTADOS'
                                : item.estado === 'EXITOSO'
                                  ? 'SIN ERRORES'
                                  : item.estado}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-codigo tabular-nums text-slate-600">
                          {item.registrosDetectados.toLocaleString('es-MX')}
                        </td>
                        <td className="py-2.5 px-3 text-right font-codigo tabular-nums text-emerald-700 font-semibold">
                          {item.registrosInsertados.toLocaleString('es-MX')}
                        </td>
                        <td className="py-2.5 px-3 text-right font-codigo tabular-nums">
                          <span
                            className={cn(
                              'font-bold',
                              cantRechazosVisibles > 0 ? 'text-rose-700' : 'text-slate-400',
                            )}
                          >
                            {cantRechazosVisibles.toLocaleString('es-MX')}
                          </span>
                        </td>
                      </tr>

                      {abierto && (
                        <tr className="bg-slate-50/90">
                          <td colSpan={8} className="px-4 py-3 border-t border-border/50">
                            {item.estado === 'FALLIDO' && rechazos.length === 0 ? (
                              (() => {
                                const fallo = obtenerDetalleFallo(item.detalleErrores);
                                return (
                                  <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900">
                                    <span className="font-bold block">{fallo.titulo}</span>
                                    <span className="text-[11px] text-rose-700 block mt-0.5">
                                      {fallo.descripcion}
                                    </span>
                                  </div>
                                );
                              })()
                            ) : rechazos.length === 0 ? (
                              <p className="text-xs text-slate-500">
                                Se omitieron {item.registrosRechazados} filas, pero no hay detalle guardado para esta ejecución.
                              </p>
                            ) : (
                              <div className="space-y-2">
                                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
                                  <span>
                                    Filas omitidas en {item.archivo} ({rechazos.length}
                                    {item.registrosRechazados > rechazos.length
                                      ? ` de ${item.registrosRechazados}`
                                      : ''}
                                    )
                                  </span>
                                </div>
                                <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                                  <table className="w-full text-left border-collapse text-[11px]">
                                    <thead>
                                      <tr className="bg-slate-100 border-b border-slate-200 text-slate-600 uppercase">
                                        <th className="py-1.5 px-2.5 whitespace-nowrap">Ubicación en TXT</th>
                                        <th className="py-1.5 px-2.5">¿Por qué se omitió?</th>
                                        <th className="py-1.5 px-2.5 whitespace-nowrap">Fecha</th>
                                        <th className="py-1.5 px-2.5 whitespace-nowrap">Lista / Lote</th>
                                        <th className="py-1.5 px-2.5">Modelo / Descripción</th>
                                        <th className="py-1.5 px-2.5">Defecto</th>
                                        <th className="py-1.5 px-2.5 text-center whitespace-nowrap">Prs</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                      {rechazos.map((r, idx) => {
                                        const info = traducirMotivo(r.motivo);
                                        const cols = extraerColumnasPreview(r, item.archivo);
                                        return (
                                          <tr key={`${item.id}-${r.lineNumber}-${idx}`} className="hover:bg-slate-50 align-top">
                                            <td className="py-1.5 px-2.5 whitespace-nowrap">
                                              <span className="font-codigo font-bold text-slate-900">
                                                Línea {r.lineNumber}
                                              </span>
                                              {r.noOriginal && (
                                                <span className="block text-[10px] text-slate-500 font-codigo">
                                                  Folio: {r.noOriginal}
                                                </span>
                                              )}
                                            </td>
                                            <td className="py-1.5 px-2.5">
                                              <span className="inline-block px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 font-semibold">
                                                {info.titulo}
                                              </span>
                                              {info.detalle && (
                                                <span className="block text-[10px] text-slate-500 mt-0.5">
                                                  {info.detalle}
                                                </span>
                                              )}
                                            </td>
                                            <td className="py-1.5 px-2.5 font-codigo whitespace-nowrap text-slate-700">
                                              {cols.fecha || <span className="text-rose-600 italic">Vacía</span>}
                                            </td>
                                            <td className="py-1.5 px-2.5 font-codigo whitespace-nowrap text-slate-700">
                                              <div>
                                                <span className="text-[10px] text-slate-400">Lista: </span>
                                                {cols.lista || '—'}
                                              </div>
                                              <div>
                                                <span className="text-[10px] text-slate-400">Lote: </span>
                                                {cols.lote || <span className="text-rose-600 font-semibold italic">Vacío</span>}
                                              </div>
                                            </td>
                                            <td className="py-1.5 px-2.5 text-slate-700 max-w-xs">
                                              <span className="font-codigo font-semibold text-slate-800">
                                                {cols.modelo || '—'}
                                              </span>
                                              {cols.descripcion && (
                                                <span className="block text-[10px] text-slate-500 truncate">
                                                  {cols.descripcion}
                                                </span>
                                              )}
                                            </td>
                                            <td className="py-1.5 px-2.5 text-slate-700 max-w-xs">
                                              {cols.defectoClave && (
                                                <span className="font-codigo text-[10px] text-slate-500 mr-1">
                                                  [{cols.defectoClave}]
                                                </span>
                                              )}
                                              <span>{cols.defectoNombre || '—'}</span>
                                            </td>
                                            <td className="py-1.5 px-2.5 text-center font-codigo whitespace-nowrap">
                                              {cols.prs ? (
                                                <span className="font-semibold text-slate-800">{cols.prs}</span>
                                              ) : (
                                                <span className="text-rose-600 font-semibold italic">Vacío</span>
                                              )}
                                            </td>
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Cargar más (igual que Registro Histórico) */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 border-t border-border bg-app-surface text-xs rounded-b-xl">
          <div className="flex flex-wrap items-center gap-2 text-text-secondary">
            <span>
              Mostrando <strong className="text-text-primary font-bold">{itemsVisibles.length}</strong> cargas visibles
              {' · '}
              <strong className="text-text-primary font-bold">{items.length}</strong> de{' '}
              <strong className="text-text-primary font-bold">{totalRegistros || items.length}</strong> en historial
            </span>
          </div>

          {page < totalPages && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={cargandoMas}
              onClick={handleCargarMas}
              className="text-xs font-semibold px-5 py-2 cursor-pointer"
            >
              {cargandoMas ? (
                <>
                  <Spinner size="xs" className="mr-2" />
                  <span>Cargando más cargas...</span>
                </>
              ) : (
                <>
                  <Icon name="expand_more" size="16px" className="mr-1.5" />
                  <span>Ver más cargas</span>
                </>
              )}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
