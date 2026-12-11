/**
 * Catálogo tipado de paths de ruta de la aplicación.
 * Centraliza todas las rutas eliminando strings mágicos dispersos.
 */
export const ROUTES = {
  /** Raíz de la aplicación */
  ROOT: '/',

  /** Pantalla de inicio de sesión */
  LOGIN: '/login',

  /** Panel de control principal */
  DASHBOARD: '/',

  /** Módulo Principal Sistema / Auditoría (Base) */
  SISTEMA: '/sistema',

  /** Submódulo: Eventos de Auditoría Funcional (Página principal siempre visible) */
  AUDITORIA_EVENTOS: '/sistema/auditoria',

  /** Submódulo: Logs Técnicos Estructurados (Pino JSON) */
  AUDITORIA_LOGS: '/sistema/logs',

  /** Submódulo: Consola PM2 en Vivo */
  AUDITORIA_CONSOLA: '/sistema/consola',

  /** Submódulo: Gestión de Terminales Físicas y Códigos OTP */
  AUDITORIA_TERMINALES: '/sistema/terminales',

  /** Submódulo: Matriz Maestra de Visibilidad de Defectos por Departamento */
  MATRIZ_VISIBILIDAD: '/sistema/matriz-visibilidad',

  /** Submódulo: Historial de Sincronización Legacy y Registros Rechazados */
  SINCRONIZACION_TXT: '/sistema/sincronizacion',

  /** Catálogos Administrativos */
  DEPARTAMENTOS: '/departamentos',
  DEFECTOS: '/defectos',
  USUARIOS: '/usuarios',

  /** Módulo Operativo de Inspección de Defectos */
  INSPECCIONES: '/inspecciones',

  /** Módulo de Indicadores Semanales y Juntas de Calidad (Reemplazo de Excel DatosG) */
  DATOS_G: '/datos-g',

  /** Módulo de KPIs y Análisis de Defectos por Departamento */
  KPIS: '/kpis',
  KPIS_JUNTA: '/kpis/junta',

  /** Módulo de Registro Histórico de Defectos (ADMIN y COORD) */
  REGISTRO: '/registro',
  INSPECCION_CAPTURA: '/inspecciones/captura',

  /** Modo Proyección Kiosco / TV */
  PROYECCION: '/proyeccion',

  // Alias de compatibilidad para evitar roturas
  AUDITORIA: '/sistema/auditoria',
  LOGS: '/sistema/logs',
  MONITOR: '/sistema/auditoria',
} as const;

export type AppRoute = (typeof ROUTES)[keyof typeof ROUTES];
