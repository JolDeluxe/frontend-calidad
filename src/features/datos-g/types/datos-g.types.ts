export type EstadoProduccionSemanal =
  | 'SIN_CAPTURA'
  | 'CAPTURADA_CERO'
  | 'CAPTURADA_POSITIVA';

export type TipoInconsistenciaCelda =
  | 'NINGUNA'
  | 'SIN_PRODUCCION_CON_DEFECTOS'
  | 'PRODUCCION_CERO_CON_DEFECTOS';

export interface LineaDatosGItem {
  id: number;
  codigo: string;
  nombre: string;
}

export interface CapacidadesDatosG {
  puedeConsultar: boolean;
  puedeCapturarProduccion: boolean;
  puedeConfigurarMetricas: boolean;
}

export interface SemanaResumenInfo {
  anioIso: number;
  semanaIso: number;
  yearWeek: number;
  codigo: string;
  fechaInicio: string;
  fechaFin: string;
  label: string;
  maxSemanasAnio?: number;
}

export interface CeldaSemanaDepto {
  anioIso: number;
  semanaIso: number;
  yearWeek: number;
  codigo: string;
  estadoProduccion: EstadoProduccionSemanal;
  produccionPares: number | null;
  paresDefectuosos: number;
  porcentajeDefecto: number | null;
  metaDefectoPct: number | null;
  cumpleMeta: boolean | null;
  inconsistencia: TipoInconsistenciaCelda;
}

export interface SemanaIncompletaDetalle {
  anioIso: number;
  semanaIso: number;
  yearWeek: number;
  defectosPares: number;
  motivo: 'SIN_PRODUCCION' | 'PRODUCCION_CERO_CON_DEFECTOS';
}

export interface AcumuladoDeptoResumen {
  anioIso: number;
  desdeSemanaIso: number;
  hastaSemanaIso: number;
  produccionAcumulada: number;
  defectosConProduccionValida: number;
  defectosSinProduccion: number;
  defectosEnProduccionCero: number;
  defectosTotalesPeriodo: number;
  porcentajeAcumulado: number | null;
  metaAcumuladaPonderadaPct: number | null;
  metaAcumuladaCompleta: boolean;
  semanasSinMetaCount: number;
  cumpleMetaAcumulado: boolean | null;
  acumuladoCompleto: boolean;
  semanasCapturadasCount: number;
  semanasIncompletas: SemanaIncompletaDetalle[];
}

export interface TopDefectoComparativoItem {
  posicion: 1 | 2 | 3;
  defectoId: number;
  clave: number;
  nombre: string;
  paresActual: number;
  paresAnterior: number;
  incidenciasActual: number;
  esNuevo: boolean;
  comparativoTexto: string;
}

export interface FilaDepartamentoAcumulado {
  claveDeptoReporte: string;
  departamentoId: number | null;
  codigo: string;
  nombre: string;
  esExternoSinCatalogo: boolean;
  ordenReporte: number;
  metaDefectoPct: number | null;
  vigenteDesdeYearWeek: number | null;
  estadoProduccionActual: EstadoProduccionSemanal;
  produccionActual: number | null;
  defectosActual: number;
  porcentajeActual: number | null;
  inconsistenciaActual: TipoInconsistenciaCelda;
  cumpleMetaActual: boolean | null;
  estadoProduccionAnterior: EstadoProduccionSemanal;
  produccionAnterior: number | null;
  defectosAnterior: number;
  porcentajeAnterior: number | null;
  variacionDefectosPares: number;
  variacionPorcentajePuntos: number | null;
  cuatroSemanas: CeldaSemanaDepto[];
  acumulado: AcumuladoDeptoResumen;
  topDefectos: TopDefectoComparativoItem[];
}

export interface PendienteIdentificacionItem {
  claveDeptoReporte: string;
  departamentoId: number | null;
  codigo: string;
  nombre: string;
  clasificacionEstado:
    | 'CATALOGADO_PENDIENTE_CONFIRMACION'
    | 'REFERENCIA_HISTORICA_SIN_CATALOGO';
  motivoExclusion: string;
  produccionSemanaActual: number | null;
  estadoProduccionActual: EstadoProduccionSemanal;
  defectosMaterializadosSemanaActual: number;
  defectosMaterializadosSemanaAnterior: number;
  registrosHistoricosSinMaterializarSemanaActual: number;
  paresHistoricosSinMaterializarSemanaActual: number;
  registrosHistoricosSinMaterializarTotal: number;
  paresHistoricosSinMaterializarTotal: number;
}

export interface AlertaOperativaDatosG {
  tipo:
    | 'METAS_INCOMPLETAS'
    | 'PRODUCCION_PENDIENTE_SEMANA_ACTUAL'
    | 'INCONSISTENCIA_PRODUCCION_CERO'
    | 'ACUMULADO_INCOMPLETO';
  severidad: 'warning' | 'error' | 'info';
  mensaje: string;
  detalles?: string[];
}

export interface CierreSemanaEstado {
  estado: 'ABIERTA' | 'CERRADA';
  cerradaEn: string | null;
  cerradaPorNombre: string | null;
  reabiertaEn: string | null;
  reabiertaPorNombre: string | null;
  motivoUltimoCambio: string | null;
  notas: string | null;
}

export interface AcumuladoSemanalResponse {
  semanaObjetivo: SemanaResumenInfo & { maxSemanasAnio: number };
  semanaAnterior: SemanaResumenInfo;
  semanaEnCursoPlanta: SemanaResumenInfo;
  ventanaCuatroSemanas: Array<{
    anioIso: number;
    semanaIso: number;
    yearWeek: number;
    codigo: string;
    fechaInicio: string;
    fechaFin: string;
    esSemanaActual: boolean;
    esSemanaAnterior: boolean;
  }>;
  semanasDisponiblesAnteriores: number[];
  capacidades: CapacidadesDatosG;
  lineaActiva: LineaDatosGItem | null;
  lineasDisponibles: LineaDatosGItem[];
  configuracionMetas: {
    completa: boolean;
    departamentosSinMeta: string[];
    metaGeneralPct: number | null;
  };
  departamentos: FilaDepartamentoAcumulado[];
  totales: {
    departamentosIncluidosCount: number;
    departamentosConCapturaActualCount: number;
    capturaSemanaActualCompleta: boolean;
    produccionActual: number | null;
    defectosActual: number;
    porcentajeActual: number | null;
    produccionAnterior: number | null;
    defectosAnterior: number;
    porcentajeAnterior: number | null;
    variacionDefectosPares: number;
    variacionPorcentajePuntos: number | null;
    metaGeneralPct: number | null;
    cumpleMetaGeneralActual: boolean | null;
    cuatroSemanas: Array<{
      anioIso: number;
      semanaIso: number;
      yearWeek: number;
      codigo: string;
      produccionTotal: number | null;
      defectosTotal: number;
      porcentajeDefecto: number | null;
      metaDefectoPct: number | null;
      cumpleMeta: boolean | null;
      capturaCompleta: boolean;
    }>;
    acumulado: {
      anioIso: number;
      desdeSemanaIso: number;
      hastaSemanaIso: number;
      produccionAcumulada: number;
      defectosConProduccionValida: number;
      defectosSinProduccion: number;
      defectosEnProduccionCero: number;
      defectosTotalesPeriodo: number;
      porcentajeAcumulado: number | null;
      metaAcumuladaPonderadaPct: number | null;
      metaAcumuladaCompleta: boolean;
      semanasSinMetaCount: number;
      cumpleMetaGeneralAcumulado: boolean | null;
      acumuladoCompleto: boolean;
      departamentosConAcumuladoIncompleto: string[];
    };
  };
  pendientesIdentificacion: PendienteIdentificacionItem[];
  alertas: AlertaOperativaDatosG[];
}

export interface ContextoDatosGResponse {
  capacidades: CapacidadesDatosG;
  lineasDisponibles: LineaDatosGItem[];
  semanaObjetivoDefault: SemanaResumenInfo;
  semanaEnCursoPlanta: SemanaResumenInfo;
  aniosDisponibles: number[];
}

export interface DepartamentoProduccionEditable {
  claveDeptoReporte: string;
  departamentoId: number | null;
  codigo: string;
  nombre: string;
  esExternoSinCatalogo: boolean;
  incluirEnReporte: boolean;
  ordenReporte: number;
  estadoProduccion: EstadoProduccionSemanal;
  produccionPares: number | null;
  devolucionesPares: number | null;
  notas: string | null;
  paresDefectuososSemana: number;
  actualizadoEn: string | null;
  actualizadoPorNombre: string | null;
}

export interface ProduccionSemanalDetalleResponse {
  semana: SemanaResumenInfo;
  departamentos: DepartamentoProduccionEditable[];
}

export interface GuardarProduccionSemanalPayload {
  anioIso: number;
  semanaIso: number;
  registros: Array<{
    claveDeptoReporte: string;
    departamentoId?: number | null;
    departamentoCodigoExterno?: string | null;
    departamentoNombreExterno?: string | null;
    produccionPares: number | null;
    devolucionesPares?: number | null;
    notas?: string | null;
  }>;
}

export interface CierreSemanalHistItem {
  id: number;
  anioIso: number;
  semanaIso: number;
  yearWeek: number;
  codigo: string;
  estado: 'ABIERTA' | 'CERRADA';
  cerradaEn: string | null;
  cerradaPorNombre: string | null;
  reabiertaEn: string | null;
  reabiertaPorNombre: string | null;
  motivoUltimoCambio: string | null;
  notas: string | null;
  departamentosCapturados: number;
  produccionTotalCapturada: number;
}

export interface ConfiguracionDeptoItem {
  claveDeptoReporte: string;
  departamentoId: number | null;
  codigo: string;
  nombre: string;
  esExternoSinCatalogo: boolean;
  esPendienteIdentificacionPorDefecto: boolean;
  incluirEnReporte: boolean;
  ordenReporte: number;
  metaDefectoPct: number | null;
  vigenteDesdeYearWeek: number | null;
  tieneVigenciaExplicita: boolean;
}

export interface HistorialVigenciaItem {
  id: number;
  claveDeptoReporte: string;
  departamentoNombre: string;
  anioIsoVigencia: number;
  semanaIsoVigencia: number;
  vigenteDesdeYearWeek: number;
  incluirEnReporte: boolean;
  ordenReporte: number;
  metaDefectoPct: number | null;
  motivo: string;
  autorNombre: string;
  fechaActualizacion: string;
}

export interface ConfiguracionReporteResponse {
  semanaConsultada: SemanaResumenInfo;
  metaGeneralPct: number | null;
  departamentos: ConfiguracionDeptoItem[];
  historialVigencias: HistorialVigenciaItem[];
}

export interface GuardarConfiguracionVigenciaPayload {
  lineaId?: number;
  anioIsoVigencia: number;
  semanaIsoVigencia: number;
  permitirCorreccionHistorica?: boolean;
  motivoCorreccionHistorica?: string;
  metaGeneralPct?: number | null;
  configuraciones: Array<{
    claveDeptoReporte: string;
    departamentoId?: number | null;
    departamentoCodigoExterno?: string | null;
    departamentoNombreExterno?: string | null;
    incluirEnReporte: boolean;
    ordenReporte: number;
    metaDefectoPct: number | null;
  }>;
}
