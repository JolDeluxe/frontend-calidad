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

export interface KpisReporteResponse {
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
