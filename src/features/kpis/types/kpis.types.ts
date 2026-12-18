export interface KpiTopDefectoItem {
  clave: number;
  defecto: string;
  clasificacion: string;
  totalPares: number;
}

export interface KpiTopDefectoApiladoItem {
  clave: number;
  defecto: string;
  totalPares: number;
  desglosePorArea: Record<string, number>;
}

export interface KpiDesgloseCapturaItem {
  departamentoAuditorId: number;
  departamentoAuditor: string;
  cantidad: number;
  porcentaje: number;
}

export interface KpiTendenciaPunto {
  anioIso: number;
  semanaIso: number;
  yearWeek: number;
  defectos: number;
  produccion: number;
  porcentaje: number;
}

export interface KpiFichaDepartamento {
  fichaId: string;
  departamentoId: number | null;
  codigo: string;
  nombre: string;
  lineaCodigo: string | null;
  esAcabadoPorLinea: boolean;
  esAgrupacion?: boolean;
  integrantesIds?: number[];
  mostrarIndiceDefectos?: boolean;
  mostrarTendenciaSemanal?: boolean;
  mostrarEficiencia?: boolean;
  kpis: {
    semana: number;
    anio: number;
    defectosTotales: number;
    produccionLograda: number;
    indiceDefectosPct: number;
    metaDefectoPct: number | null;
  };
  desgloseCaptura: KpiDesgloseCapturaItem[];
  eficienciaInspector: {
    defectosEnOtrasAreas: number;
    devoluciones: number;
    porcentajeEficiencia: number;
  };
  topDefectosSemana: KpiTopDefectoItem[];
  topDefectosApilados: KpiTopDefectoApiladoItem[];
  tendenciaSemanal: KpiTendenciaPunto[];
  top10Anual: KpiTopDefectoItem[];
}

export interface KpiTopCorteAdornoItem {
  defectoId: number;
  clave: number;
  nombre: string;
  departamentoId: number;
  departamentoCodigo: string;
  departamentoNombre: string;
  pares: number;
  porcentaje: number;
}

export type PeriodoKpis = 'semana' | 'mes' | 'rango';

export interface LineaNegocioKpisInfo {
  id: number;
  codigo: string;
  nombre: string;
  unidadMedida: 'PARES' | 'PIEZAS';
}

export interface KpisReporteResponse {
  linea?: LineaNegocioKpisInfo;
  lineasNegocioDisponibles?: LineaNegocioKpisInfo[];
  periodo?: PeriodoKpis;
  periodoDetalle?: {
    periodo: PeriodoKpis;
    anio?: number;
    mes?: number;
    fechaInicio: string;
    fechaFin: string;
    label: string;
    labelCorto: string;
  };
  semana: {
    anioIso: number;
    semanaIso: number;
    yearWeek: number;
    codigo: string;
    fechaInicio: string;
    fechaFin: string;
    label: string;
  };
  ultimaConcluida: {
    anioIso: number;
    semanaIso: number;
    yearWeek: number;
  };
  aniosDisponibles: number[];
  lineasDisponibles: Array<{ id: number; codigo: string; nombre: string }>;
  departamentosCatalogo: Array<{ id: number; codigo: string; nombre: string }>;
  resumenPlanta: {
    defectosTotales: number;
    produccionTotal: number;
    indiceGeneralPct: number;
    metaGeneralPct?: number;
  };
  tendenciaGeneralPlanta: KpiTendenciaPunto[];
  tendenciaCsc: KpiTendenciaPunto[];
  top10CorteAdorno?: KpiTopCorteAdornoItem[];
  fichas: KpiFichaDepartamento[];
}

export interface CalidadCscSemanalResponse {
  anioIso: number;
  semanaIso: number;
  yearWeek: number;
  totalRechazos: number | null;
  paresSinIncidencia: number | null;
  totalProducidos: number | null;
  porcentajeCalidad: number | null;
  fechaActualizacion: string | null;
}

export type EstadoFuenteSync = 'PENDIENTE' | 'EN_PROCESO' | 'EXITOSO' | 'FALLIDO';

export interface SincronizacionArchivosInicioResponse {
  desde: string;
  ejecucionId?: string | null;
  yaEnCurso?: boolean;
  skipReason?: string | null;
  totalFuentes: number;
  archivosLegacy: string[];
  legacyAccepted: boolean;
}

export type ResultadoEstadoSync = 'EN_CURSO' | 'EXITOSO' | 'CON_ERRORES' | 'DESCONOCIDO';

export interface SincronizacionArchivosEstadoResponse {
  enCurso: boolean;
  procesoActivo?: boolean;
  finalizado: boolean;
  resultadoEstado?: ResultadoEstadoSync;
  ejecucionId?: string | null;
  completados: number;
  total: number;
  porcentaje: number;
  resumen: {
    totalInsertados: number;
    totalActualizados: number;
    cambiosArchivos: Array<{
      archivo: string;
      insertados: number;
      actualizados: number;
    }>;
  };
  detalle: {
    legacyCompletados: number;
    legacyTotal: number;
    adorno: EstadoFuenteSync;
  };
  errores: string[];
}

export interface KpiAnalisisDefectoItem {
  defectoId: number;
  clave: number;
  defecto: string;
  clasificacion: 'CRITICO' | 'MAYOR' | 'MENOR';
  paresDefectuosos: number;
  incidencias: number;
  participacionPct: number;
  modelosAfectados: number;
  modeloPrincipal: {
    modeloKey: string;
    modelo: string;
    esConcentradoSinLote: boolean;
    pares: number;
  } | null;
}

export interface KpiAnalisisModeloItem {
  modeloKey: string;
  modelo: string;
  descripcion: string | null;
  variantesDescripcion: number;
  esConcentradoSinLote: boolean;
  etiquetaEspecial: string | null;
  paresDefectuosos: number;
  incidencias: number;
  tiposDefectos: number;
  participacionPct: number;
  defectoPrincipal: {
    defectoId: number;
    clave: number;
    defecto: string;
    pares: number;
  } | null;
}

export interface KpiAnalisisCruceItem {
  defectoId: number;
  defectoClave: number;
  defectoNombre: string;
  modeloKey: string;
  modelo: string;
  esConcentradoSinLote: boolean;
  paresDefectuosos: number;
  incidencias: number;
  participacionPct: number;
}

export interface KpisAnalisisModelosResponse {
  semana: {
    anioIso: number;
    semanaIso: number;
    yearWeek: number;
    codigo: string;
    fechaInicio: string;
    fechaFin: string;
    label: string;
  };
  ambito: {
    clave: string;
    nombre: string;
    tipo: 'GENERAL' | 'DEPARTAMENTO' | 'LINEA' | 'AGRUPACION';
    lineaCodigo: string | null;
  };
  resumen: {
    totalParesOficialKpis: number;
    totalIncidenciasOficialKpis: number;
    totalParesDefectuosos: number;
    totalIncidencias: number;
    totalDefectosDistintos: number;
    totalModelosDistintos: number;
    concentracionTop5ModelosPct: number;
    concentracionTop5DefectosPct: number;
    contieneConcentradoSinLote: boolean;
    incluirConcentradoSinLote: boolean;
    paresConcentradoSinLote: number;
    incidenciasConcentradoSinLote: number;
  };
  defectos: KpiAnalisisDefectoItem[];
  modelos: KpiAnalisisModeloItem[];
  cruces: KpiAnalisisCruceItem[];
}

export interface KpiAnalisisDetalleItem {
  detalleId: number;
  inspeccionId: number;
  folio: string;
  fecha: string;
  procedencia: 'WEB' | 'LEGACY';
  lote: string | null;
  lista: string | null;
  modelo: string;
  descripcion: string | null;
  esConcentradoSinLote: boolean;
  etiquetaEspecial: string | null;
  defectoId: number;
  defectoClave: number;
  defectoNombre: string;
  clasificacion: 'CRITICO' | 'MAYOR' | 'MENOR';
  paresDefectuosos: number;
  departamentoResponsableId: number;
  departamentoResponsable: string;
  departamentoAuditoriaId: number;
  departamentoAuditoria: string;
  lugarDeteccion: string;
  esDeptoExterno: boolean;
  linea: string | null;
  inspector: string;
}

export interface KpisAnalisisDetalleResponse {
  semana: {
    anioIso: number;
    semanaIso: number;
    yearWeek: number;
    fechaInicio: string;
    fechaFin: string;
    label: string;
  };
  ambito: {
    clave: string;
    nombre: string;
    tipo: 'GENERAL' | 'DEPARTAMENTO' | 'LINEA' | 'AGRUPACION';
    lineaCodigo: string | null;
  };
  filtrosAplicados: {
    defectoId: number | null;
    modelo: string | null;
    soloConcentradoSinLote: boolean | null;
    incluirConcentradoSinLote: boolean;
  };
  totales: {
    totalIncidencias: number;
    totalParesDefectuosos: number;
  };
  paginacion: {
    page: number;
    limit: number;
    totalPages: number;
  };
  items: KpiAnalisisDetalleItem[];
}

export interface GetAnalisisModelosParams {
  periodo?: PeriodoKpis;
  lineaId?: number;
  anioIso?: number;
  semanaIso?: number;
  anio?: number;
  mes?: number;
  fechaDesde?: string;
  fechaHasta?: string;
  ambito?: string;
  incluirConcentradoSinLote?: boolean;
  modo?: 'completo' | 'resumen';
}

export interface GetAnalisisModelosDetalleParams {
  periodo?: PeriodoKpis;
  lineaId?: number;
  anioIso?: number;
  semanaIso?: number;
  anio?: number;
  mes?: number;
  fechaDesde?: string;
  fechaHasta?: string;
  ambito?: string;
  defectoId?: number;
  modelo?: string;
  soloConcentradoSinLote?: boolean;
  incluirConcentradoSinLote?: boolean;
  page?: number;
  limit?: number;
}
