import type {
  KpiAnalisisCruceItem,
  KpiAnalisisDefectoItem,
  KpiAnalisisDetalleItem,
  KpiAnalisisModeloItem,
  KpiFichaDepartamento,
  KpisAnalisisModelosResponse,
} from '../types/kpis.types';

export type SubfiltroLineaAcabado = 'GENERAL' | 'L1' | 'L2';

export interface ModeloAfectadoPorDefecto {
  modeloKey: string;
  modelo: string;
  descripcion: string | null;
  variantesDescripcion: number;
  esConcentradoSinLote: boolean;
  etiquetaEspecial: string | null;
  paresDefectuosos: number;
  incidencias: number;
  participacionEnDefectoPct: number;
  participacionEnAmbitoPct: number;
}

export interface DefectoEnModelo {
  defectoId: number;
  defectoClave: number;
  defectoNombre: string;
  clasificacion: 'CRITICO' | 'MAYOR' | 'MENOR';
  paresDefectuosos: number;
  incidencias: number;
  participacionEnModeloPct: number;
  participacionEnAmbitoPct: number;
}

export interface ResumenDepartamentoGeneralItem {
  departamentoId: number;
  nombre: string;
  paresDefectuosos: number;
  porcentajeGeneral: number;
  top3Defectos: Array<{
    defecto: string;
    totalPares: number;
  }>;
}

export interface ResumenGeneralDepartamentos {
  totalGeneralPares: number;
  departamentos: ResumenDepartamentoGeneralItem[];
}

/**
 * Construye el resumen general por departamento a partir de las fichas departamentales
 * ya calculadas por `/api/v1/kpis/semana`, excluyendo agrupaciones (`SIGMA`) y sub-fichas
 * por línea (`ACABADO L1/L2`) para evitar duplicaciones y conciliar al 100% con el total de planta.
 */
export function construirResumenGeneralPorDepartamento(
  fichas: KpiFichaDepartamento[],
): ResumenGeneralDepartamentos {
  const individuales = fichas.filter(
    (f) => !f.esAcabadoPorLinea && !f.esAgrupacion && f.departamentoId !== null,
  );

  const totalGeneralPares = individuales.reduce(
    (acc, f) => acc + (f.kpis.defectosTotales || 0),
    0,
  );

  const departamentos: ResumenDepartamentoGeneralItem[] = individuales
    .map((f) => {
      const pares = f.kpis.defectosTotales || 0;
      const pct =
        totalGeneralPares > 0 ? Number(((pares / totalGeneralPares) * 100).toFixed(1)) : 0;
      const top3Defectos = [...(f.topDefectosSemana || [])]
        .sort((a, b) => b.totalPares - a.totalPares)
        .slice(0, 3)
        .map((d) => ({
          defecto: d.defecto,
          totalPares: d.totalPares,
        }));

      return {
        departamentoId: f.departamentoId!,
        nombre: f.nombre,
        paresDefectuosos: pares,
        porcentajeGeneral: pct,
        top3Defectos,
      };
    })
    .sort((a, b) => {
      if (b.paresDefectuosos !== a.paresDefectuosos) {
        return b.paresDefectuosos - a.paresDefectuosos;
      }
      return a.nombre.localeCompare(b.nombre, 'es-MX');
    });

  return {
    totalGeneralPares,
    departamentos,
  };
}

/**
 * Detecta si el departamento activo en `/kpis` tiene fichas desglosadas por línea
 * (actualmente ACABADO con Línea 1 y Línea 2).
 */
export function obtenerSubfichasLineaDepto(
  deptoActivo: string,
  fichas: KpiFichaDepartamento[],
): Array<{ codigo: 'L1' | 'L2'; etiqueta: string; fichaId: string }> {
  if (!deptoActivo || deptoActivo === 'TODOS' || deptoActivo.startsWith('GRP:')) {
    return [];
  }
  const deptoId = Number(deptoActivo);
  if (Number.isNaN(deptoId) || deptoId <= 0) return [];

  const subfichas = fichas.filter((f) => f.departamentoId === deptoId && f.esAcabadoPorLinea);
  const resultado: Array<{ codigo: 'L1' | 'L2'; etiqueta: string; fichaId: string }> = [];

  for (const ficha of subfichas) {
    const upperId = ficha.fichaId.toUpperCase();
    const upperNombre = ficha.nombre.toUpperCase();
    if (upperId.endsWith(':L1') || upperNombre.includes('LÍNEA 1') || upperNombre.includes('LINEA 1')) {
      resultado.push({ codigo: 'L1', etiqueta: 'Línea 1', fichaId: ficha.fichaId });
    } else if (upperId.endsWith(':L2') || upperNombre.includes('LÍNEA 2') || upperNombre.includes('LINEA 2')) {
      resultado.push({ codigo: 'L2', etiqueta: 'Línea 2', fichaId: ficha.fichaId });
    }
  }

  return resultado;
}

/**
 * Convierte el selector `deptoActivo` de `/kpis` (y subfiltro de línea cuando aplica)
 * en la clave `ambito` oficial aceptada por `GET /api/v1/kpis/analisis-modelos`.
 */
export function resolverAmbitoDesdeKpis(
  deptoActivo: string,
  lineaSubfiltro: SubfiltroLineaAcabado = 'GENERAL',
): string {
  const limpio = (deptoActivo || '').trim();
  if (!limpio || limpio.toUpperCase() === 'TODOS' || limpio.toUpperCase() === 'GENERAL') {
    return 'GENERAL';
  }
  if (limpio.toUpperCase().startsWith('GRP:')) {
    return limpio.toUpperCase();
  }
  if (limpio.toUpperCase().startsWith('DEPTO:')) {
    return limpio.toUpperCase();
  }
  const deptoId = Number(limpio);
  if (!Number.isNaN(deptoId) && deptoId > 0) {
    if (lineaSubfiltro === 'L1' || lineaSubfiltro === 'L2') {
      return `DEPTO:${deptoId}:${lineaSubfiltro}`;
    }
    return `DEPTO:${deptoId}`;
  }
  return 'GENERAL';
}

/**
 * Obtiene el desglose de modelos afectados para un defecto específico a partir de `cruces`,
 * enriquecido con metadatos de `modelos` y ordenado por `paresDefectuosos DESC`.
 */
export function obtenerModelosPorDefecto(
  cruces: KpiAnalisisCruceItem[],
  modelos: KpiAnalisisModeloItem[],
  defectoId: number,
  totalParesDefecto?: number,
): ModeloAfectadoPorDefecto[] {
  const modelosByKey = new Map<string, KpiAnalisisModeloItem>();
  for (const m of modelos) {
    modelosByKey.set(m.modeloKey, m);
  }

  const filtrados = cruces.filter((c) => c.defectoId === defectoId);
  const denominador =
    totalParesDefecto && totalParesDefecto > 0
      ? totalParesDefecto
      : filtrados.reduce((acc, item) => acc + item.paresDefectuosos, 0);

  return filtrados
    .map((c) => {
      const meta = modelosByKey.get(c.modeloKey);
      const pctDefecto =
        denominador > 0 ? Math.round((c.paresDefectuosos / denominador) * 10000) / 100 : 0;
      return {
        modeloKey: c.modeloKey,
        modelo: c.modelo,
        descripcion: meta?.descripcion ?? null,
        variantesDescripcion: meta?.variantesDescripcion ?? 0,
        esConcentradoSinLote: c.esConcentradoSinLote,
        etiquetaEspecial: meta?.etiquetaEspecial ?? (c.esConcentradoSinLote ? 'Concentrado sin lote' : null),
        paresDefectuosos: c.paresDefectuosos,
        incidencias: c.incidencias,
        participacionEnDefectoPct: pctDefecto,
        participacionEnAmbitoPct: c.participacionPct,
      };
    })
    .sort((a, b) => {
      if (b.paresDefectuosos !== a.paresDefectuosos) return b.paresDefectuosos - a.paresDefectuosos;
      if (b.incidencias !== a.incidencias) return b.incidencias - a.incidencias;
      if (a.esConcentradoSinLote !== b.esConcentradoSinLote) {
        return a.esConcentradoSinLote ? 1 : -1;
      }
      return a.modelo.localeCompare(b.modelo, 'es-MX');
    });
}

/**
 * Obtiene el desglose de defectos que afectan a un modelo específico (`modeloKey`)
 * a partir de `cruces`, enriquecido con `clasificacion` de `defectos` y ordenado por `paresDefectuosos DESC`.
 */
export function obtenerDefectosPorModelo(
  cruces: KpiAnalisisCruceItem[],
  defectos: KpiAnalisisDefectoItem[],
  modeloKey: string,
  totalParesModelo?: number,
): DefectoEnModelo[] {
  const defectosById = new Map<number, KpiAnalisisDefectoItem>();
  for (const d of defectos) {
    defectosById.set(d.defectoId, d);
  }

  const filtrados = cruces.filter((c) => c.modeloKey === modeloKey);
  const denominador =
    totalParesModelo && totalParesModelo > 0
      ? totalParesModelo
      : filtrados.reduce((acc, item) => acc + item.paresDefectuosos, 0);

  return filtrados
    .map((c) => {
      const meta = defectosById.get(c.defectoId);
      const pctModelo =
        denominador > 0 ? Math.round((c.paresDefectuosos / denominador) * 10000) / 100 : 0;
      return {
        defectoId: c.defectoId,
        defectoClave: c.defectoClave,
        defectoNombre: c.defectoNombre,
        clasificacion: meta?.clasificacion ?? 'MENOR',
        paresDefectuosos: c.paresDefectuosos,
        incidencias: c.incidencias,
        participacionEnModeloPct: pctModelo,
        participacionEnAmbitoPct: c.participacionPct,
      };
    })
    .sort((a, b) => {
      if (b.paresDefectuosos !== a.paresDefectuosos) return b.paresDefectuosos - a.paresDefectuosos;
      if (b.incidencias !== a.incidencias) return b.incidencias - a.incidencias;
      return a.defectoNombre.localeCompare(b.defectoNombre, 'es-MX');
    });
}

/**
 * Filtra modelos por búsqueda (código, descripción o etiqueta especial)
 * y aplica límite Top 10 cuando no hay búsqueda activa y `mostrarTodos` es `false`.
 */
export function filtrarModelosAnalisis(
  modelos: KpiAnalisisModeloItem[],
  busqueda: string,
  mostrarTodos: boolean,
  limiteTop = 10,
): {
  visibles: KpiAnalisisModeloItem[];
  totalFiltrados: number;
  hayMasOcultos: boolean;
} {
  const q = busqueda.trim().toLowerCase();
  const filtrados = q
    ? modelos.filter((m) => {
        const enModelo = m.modelo.toLowerCase().includes(q);
        const enDescripcion = (m.descripcion ?? '').toLowerCase().includes(q);
        const enEtiqueta = (m.etiquetaEspecial ?? '').toLowerCase().includes(q);
        const enDefectoPrincipal = (m.defectoPrincipal?.defecto ?? '').toLowerCase().includes(q);
        return enModelo || enDescripcion || enEtiqueta || enDefectoPrincipal;
      })
    : modelos;

  if (q || mostrarTodos || filtrados.length <= limiteTop) {
    return {
      visibles: filtrados,
      totalFiltrados: filtrados.length,
      hayMasOcultos: false,
    };
  }

  return {
    visibles: filtrados.slice(0, limiteTop),
    totalFiltrados: filtrados.length,
    hayMasOcultos: true,
  };
}

/**
 * Formatea una fecha del detalle de incidencias siguiendo la Estrategia A:
 * - LEGACY: fecha calendario en UTC sin hora artificial (nunca 06:00 a.m.).
 * - WEB: fecha y hora real en `America/Mexico_City`.
 */
export function formatearFechaDetalleAnalisis(
  fechaIso: string,
  procedencia: 'WEB' | 'LEGACY',
): string {
  const dt = new Date(fechaIso);
  if (Number.isNaN(dt.getTime())) return fechaIso;

  try {
    if (procedencia === 'LEGACY') {
      return dt.toLocaleDateString('es-MX', {
        timeZone: 'UTC',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
    }
    return dt.toLocaleString('es-MX', {
      timeZone: 'America/Mexico_City',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return fechaIso;
  }
}

/**
 * Construye el enlace a `/registro` para consultar la incidencia en el histórico operativo
 * conservando la semana de calidad (miércoles a martes) y un término de búsqueda seguro.
 */
export function construirUrlRegistroDesdeIncidencia(
  item: Pick<KpiAnalisisDetalleItem, 'lote' | 'folio' | 'modelo' | 'esConcentradoSinLote'>,
  semana: { anioIso: number; semanaIso: number },
): string {
  const semanaIsoCodigo = `${semana.anioIso}-W${String(semana.semanaIso).padStart(2, '0')}`;
  const params = new URLSearchParams({
    periodo: 'semana',
    semanaIso: semanaIsoCodigo,
    anioIso: String(semana.anioIso),
    semana: String(semana.semanaIso),
  });

  const termino = item.lote?.trim()
    ? item.lote.trim()
    : item.esConcentradoSinLote && item.folio?.trim()
      ? item.folio.trim()
      : item.modelo.trim();

  if (termino) {
    params.set('q', termino);
  }

  return `/registro?${params.toString()}`;
}

export interface DefectoImprimibleConTop3Modelos {
  defectoId: number;
  defecto: string;
  paresDefectuosos: number;
  participacionPct: number;
  top3Modelos: Array<{
    modeloKey: string;
    modelo: string;
    descripcion: string | null;
    paresDefectuosos: number;
  }>;
}

export interface ModeloImprimibleConTop3Defectos {
  modeloKey: string;
  modelo: string;
  descripcion: string | null;
  paresDefectuosos: number;
  top3Defectos: Array<{
    defectoId: number;
    defectoNombre: string;
    paresDefectuosos: number;
  }>;
}

/**
 * Construye los datos de la Hoja «Top 10 Defectos de la Semana» para exportación PDF:
 * toma los 10 defectos con más pares defectuosos y, para cada uno, su Top 3 de modelos
 * afectados directamente desde los cruces reales del mismo ámbito.
 */
export function construirTop10DefectosConTop3Modelos(
  data: Pick<KpisAnalisisModelosResponse, 'defectos' | 'modelos' | 'cruces'>,
): DefectoImprimibleConTop3Modelos[] {
  return data.defectos.slice(0, 10).map((def) => {
    const modelosAfectados = obtenerModelosPorDefecto(
      data.cruces,
      data.modelos,
      def.defectoId,
      def.paresDefectuosos,
    )
      .slice(0, 3)
      .map((m) => ({
        modeloKey: m.modeloKey,
        modelo: m.modelo,
        descripcion: m.descripcion,
        paresDefectuosos: m.paresDefectuosos,
      }));

    return {
      defectoId: def.defectoId,
      defecto: def.defecto,
      paresDefectuosos: def.paresDefectuosos,
      participacionPct: def.participacionPct,
      top3Modelos: modelosAfectados,
    };
  });
}

/**
 * Construye los datos de la Hoja «Top 10 Modelos con Más Defectos» para exportación PDF:
 * toma los 10 modelos con más pares defectuosos y, para cada uno, su Top 3 de defectos
 * directamente desde los cruces reales del mismo ámbito.
 */
export function construirTop10ModelosConTop3Defectos(
  data: Pick<KpisAnalisisModelosResponse, 'defectos' | 'modelos' | 'cruces'>,
): ModeloImprimibleConTop3Defectos[] {
  return data.modelos.slice(0, 10).map((mod) => {
    const defectosModelo = obtenerDefectosPorModelo(
      data.cruces,
      data.defectos,
      mod.modeloKey,
      mod.paresDefectuosos,
    )
      .slice(0, 3)
      .map((d) => ({
        defectoId: d.defectoId,
        defectoNombre: d.defectoNombre,
        paresDefectuosos: d.paresDefectuosos,
      }));

    return {
      modeloKey: mod.modeloKey,
      modelo: mod.modelo,
      descripcion: mod.descripcion,
      paresDefectuosos: mod.paresDefectuosos,
      top3Defectos: defectosModelo,
    };
  });
}
