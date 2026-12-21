export interface LineaOperativa {
  id: number;
  codigo: string;
  nombre: string;
  unidadMedida?: 'PARES' | 'PIEZAS';
  estado?: 'ACTIVO' | 'INACTIVO';
}

export interface ProduccionLote {
  id: number;
  listaLote: string;
  lista: string;
  lote: string;
  idProducto: string;
  modelo: string;
  cantidad: number;
  descripcion: string | null;
  cliente: string;
  horma: string | null;
  estado: 'ACTIVO' | 'INACTIVO';
}

export interface LoteCoincidenciaResumen {
  id: number;
  listaLote: string;
  lista: string;
  lote: string;
  idProducto: string;
  modelo: string;
  cantidad: number;
  descripcion: string | null;
  cliente: string;
  horma: string | null;
}

export interface DefectoItemStaging {
  idTemporal: string;
  defectoId: number;
  clave: number;
  defecto: string;
  clasificacion: 'CRITICO' | 'MAYOR' | 'MENOR';
  departamentoResponsableId: number;
  departamentoResponsableNombre: string;
  paresDefectuosos: number;
  notas?: string;
}

export type ModalidadPeriodoInspeccion =
  | 'hoy'
  | 'ultimos'
  | 'todos'
  | 'anio'
  | 'mes'
  | 'semana'
  | 'dia'
  | 'rango';

export interface InspeccionFilaResponse {
  /** Referencia pública UUID (codigo_publico) presente para todos los roles */
  ref?: string;
  /** Solo presente cuando el usuario autenticado es SUPER_ADMIN */
  id?: number;
  /** Solo presente cuando el usuario autenticado es SUPER_ADMIN */
  inspeccionId?: number;
  consecutivoTerminal?: number | null;
  serieConsecutivo?: string | null;
  noOriginalLegacy?: string | null;
  noOriginalLegacyEsNumerico?: boolean;
  archivoOrigenLegacy?: string | null;
  anioOrigenLegacy?: number | null;
  folio: string;
  departamentoAuditoria: string;
  departamentoAuditoriaCodigo: string;
  procedencia?: 'WEB' | 'LEGACY';
  fecha: string;
  lista: string;
  lote: string;
  linea: string;
  modelo: string;
  descripcion: string | null;
  horma: string;
  cliente: string;
  cantidadLote: number;
  defDepto: string;
  defectoId: number;
  defectoClave: number;
  defectoNombre: string;
  clasificacion: 'CRITICO' | 'MAYOR' | 'MENOR';
  paresDefectuosos: number;
  notas: string | null;
  inspectorId?: number;
  usuario: string;
  terminal?: string | null;
  terminalId?: number | null;
  lugarDeteccion?: string | null;
  esDeptoExterno?: boolean;
  nomenclatura?: string | null;
  eliminadoEn?: string | null;
  eliminadoPor?: number | null;
  eliminadoPorNombre?: string | null;
  eliminadoMotivo?: string | null;
  esLocalPendiente?: boolean;
  idLocalCliente?: string;
  estadoColaLocal?:
    | 'PENDIENTE'
    | 'SINCRONIZANDO'
    | 'ERROR_REINTENTABLE'
    | 'REQUIERE_REVISION'
    | 'RECHAZADA';
  ultimoErrorSync?: string | null;
  esContingencia?: boolean;
  motivoContingencia?: string | null;
}

export interface GetFilasInspeccionResponse {
  items: InspeccionFilaResponse[];
  total: number;
  totalDefectos?: number;
  totalInspecciones?: number;
  totalPares?: number;
  periodo: ModalidadPeriodoInspeccion;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ProgresoExportacion {
  cargados: number;
  total: number;
  porcentaje: number;
  paginaActual: number;
  totalPaginas: number;
}

export interface ExportarFilasInspeccionResponse {
  items: InspeccionFilaResponse[];
  total: number;
  totalDefectos: number;
  totalInspecciones: number;
  totalParesDefectuosos: number;
  periodo: ModalidadPeriodoInspeccion;
  page?: number;
  limit?: number;
  totalPages?: number;
}

export interface PeriodoAnioDisponible {
  anio: number;
  totalDefectos: number;
  totalInspecciones: number;
}

export interface PeriodoAnioIsoDisponible {
  anioIso: number;
  totalDefectos: number;
  totalInspecciones: number;
}

export interface PeriodoMesDisponible {
  mes: number;
  anio: number;
  nombre: string;
  label: string;
  totalDefectos: number;
  totalInspecciones: number;
}

export interface PeriodoSemanaIsoDisponible {
  anioIso: number;
  semana: number;
  codigo: string;
  fechaInicio: string;
  fechaFin: string;
  label: string;
  etiqueta?: string;
  totalDefectos: number;
  totalInspecciones: number;
}

export interface PeriodoDiaDisponible {
  fecha: string;
  anio: number;
  mes: number;
  dia: number;
  diaSemana: string;
  label: string;
  totalDefectos: number;
  totalInspecciones: number;
}

export interface PeriodosDisponiblesResponse {
  anios: PeriodoAnioDisponible[];
  aniosIso: PeriodoAnioIsoDisponible[];
  anioSeleccionado: number | null;
  anioIsoSeleccionado: number | null;
  mesSeleccionado: number | null;
  meses: PeriodoMesDisponible[];
  semanas: PeriodoSemanaIsoDisponible[];
  dias: PeriodoDiaDisponible[];
  rangoTotal: {
    fechaMinima: string | null;
    fechaMaxima: string | null;
    hoy: string;
  };
}

export interface InspectorActivoItem {
  id: number;
  usuario: string;
  nombre: string;
  departamentosIds?: number[];
  departamentos?: Array<{
    id: number;
    codigo: string;
    nombre: string;
  }>;
  rol?: {
    id: number;
    codigo: string;
    nombre: string;
  };
}

export interface DefectoCatalogoFiltroItem {
  id: number;
  clave: number;
  defecto: string;
  clasificacion: 'CRITICO' | 'MAYOR' | 'MENOR';
  activo?: boolean;
}

export interface FiltrosInspeccionesQueryParams {
  periodo?: ModalidadPeriodoInspeccion;
  dia?: string;
  semana?: number;
  anioIso?: number;
  mes?: number;
  anio?: number;
  fechaDesde?: string;
  fechaHasta?: string;
  busqueda?: string;
  lote?: string;
  defectoClave?: number;
  departamentoId?: number;
  departamentosIds?: number[];
  departamentoAuditoriaId?: number;
  departamentoResponsableId?: number;
  clasificacion?: 'CRITICO' | 'MAYOR' | 'MENOR';
  lineaId?: number;
  lineaTexto?: string;
  inspectorId?: number;
  terminalId?: number;
  soloEliminados?: boolean;
  soloExternos?: boolean;
}

export interface GetFilasInspeccionQueryParams extends FiltrosInspeccionesQueryParams {
  page?: number;
  limit?: number;
}

export interface GetPeriodosDisponiblesQueryParams {
  anio?: number;
  anioIso?: number;
  mes?: number;
  departamentoId?: number;
  departamentosIds?: number[];
  departamentoAuditoriaId?: number;
  departamentoResponsableId?: number;
  inspectorId?: number;
  lineaId?: number;
  lineaTexto?: string;
  defectoClave?: number;
  clasificacion?: 'CRITICO' | 'MAYOR' | 'MENOR';
  lote?: string;
  busqueda?: string;
  terminalId?: number;
  soloEliminados?: boolean;
}

export interface CreateInspeccionPayload {
  lote?: string | null;
  lista?: string | null;
  loteId?: number | null;
  modeloTexto?: string | null;
  departamentoAuditoriaId?: number | null;
  lineaId?: number | null;
  lineaTexto?: string | null;
  horma?: string | null;
  notas?: string | null;
  detalles: Array<{
    defectoId: number;
    defectoClave?: number;
    defectoNombre?: string;
    clasificacion?: 'CRITICO' | 'MAYOR' | 'MENOR';
    defDeptoId: number;
    defDeptoNombre?: string;
    paresDefectuosos: number;
    notas?: string;
  }>;
}

export interface TerminalMultidepartamentoItem {
  id: number;
  nombre: string;
  departamentosIds: number[];
  departamentos: Array<{
    id: number;
    codigo: string;
    nombre: string;
    numeroLineas: number;
    esPrincipal: boolean;
  }>;
}

export interface TerminalCatalogoItem {
  id: number;
  nombre: string;
  lugarDeteccion: string;
  departamentoPrincipalId: number;
  departamentosIds: number[];
  departamentos: Array<{
    id: number;
    codigo: string;
    nombre: string;
    numeroLineas: number;
    esPrincipal: boolean;
  }>;
}

export interface ResumenLineaOperativaItem {
  linea: string;
  registros: number;
  cantidad: number;
}

export interface ResumenDepartamentoItem {
  departamentoId: number;
  departamentoNombre: string;
  registros: number;
  cantidad: number;
}

export interface ResumenExternoPorAreaItem {
  departamentoId: number;
  departamentoNombre: string;
  registros: number;
  cantidad: number;
}

export interface ResumenSemanalTerminalResponse {
  periodo: {
    anioIso: number;
    semanaIso: number;
    codigo: string;
    fechaInicio: string;
    fechaFin: string;
    esSemanaAnteriorPorMiercoles: boolean;
    semanaEtiqueta: string;
    rangoEtiqueta: string;
  };
  terminal: {
    nombre: string;
    lugarDeteccion: string;
    departamentos: Array<{
      id: number;
      codigo: string;
      nombre: string;
    }>;
    manejaLineas: boolean;
  };
  lineaNegocio: {
    id: number;
    codigo: string;
    nombre: string;
    unidadMedida: 'PARES' | 'PIEZAS';
    unidadSingular: string;
    unidadPlural: string;
    unidadAbreviatura: string;
  };
  miTerminal: {
    totalRegistros: number;
    totalCantidad: number;
    desgloseLineas: ResumenLineaOperativaItem[];
    sinLinea: {
      registros: number;
      cantidad: number;
    } | null;
    porDepartamento: ResumenDepartamentoItem[];
  };
  totalGeneralPlanta: {
    totalRegistros: number;
    totalCantidad: number;
    porDepartamento: ResumenDepartamentoItem[];
  };
  defectosPropiosEnOtrasAreas: {
    totalRegistros: number;
    totalCantidad: number;
    porArea: ResumenExternoPorAreaItem[];
  };
}
