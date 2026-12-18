import { httpClient } from '@/lib/api/http-client';
import type {
  CalidadCscSemanalResponse,
  GetAnalisisModelosDetalleParams,
  GetAnalisisModelosParams,
  KpisAnalisisDetalleResponse,
  KpisAnalisisModelosResponse,
  KpisReporteResponse,
  PeriodoKpis,
  SincronizacionArchivosEstadoResponse,
  SincronizacionArchivosInicioResponse,
} from '../types/kpis.types';

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
}

const SYNC_HTTP_TIMEOUT_MS = 15_000;

export const kpisApi = {
  getSemana: async (params?: {
    periodo?: PeriodoKpis;
    anioIso?: number;
    semanaIso?: number;
    anio?: number;
    mes?: number;
    fechaDesde?: string;
    fechaHasta?: string;
    departamentoId?: number;
    lineaId?: number;
  }): Promise<KpisReporteResponse> => {
    const q = new URLSearchParams();
    if (params?.periodo) q.set('periodo', params.periodo);
    if (params?.lineaId !== undefined) q.set('lineaId', String(params.lineaId));
    if (params?.anioIso !== undefined) q.set('anioIso', String(params.anioIso));
    if (params?.semanaIso !== undefined) q.set('semanaIso', String(params.semanaIso));
    if (params?.anio !== undefined) q.set('anio', String(params.anio));
    if (params?.mes !== undefined) q.set('mes', String(params.mes));
    if (params?.fechaDesde) q.set('fechaDesde', params.fechaDesde);
    if (params?.fechaHasta) q.set('fechaHasta', params.fechaHasta);
    if (params?.departamentoId !== undefined) {
      q.set('departamentoId', String(params.departamentoId));
    }
    if (params?.lineaId !== undefined) q.set('lineaId', String(params.lineaId));
    const qs = q.toString();
    const res = await httpClient.get<ApiResponse<KpisReporteResponse>>(
      `/kpis/semana${qs ? `?${qs}` : ''}`,
    );
    return res.data!;
  },

  getCalidadCsc: async (params?: {
    anioIso?: number;
    semanaIso?: number;
  }): Promise<CalidadCscSemanalResponse> => {
    const q = new URLSearchParams();
    if (params?.anioIso !== undefined) q.set('anioIso', String(params.anioIso));
    if (params?.semanaIso !== undefined) q.set('semanaIso', String(params.semanaIso));
    const qs = q.toString();
    const res = await httpClient.get<ApiResponse<CalidadCscSemanalResponse>>(
      `/kpis/calidad-csc${qs ? `?${qs}` : ''}`,
    );
    return res.data!;
  },

  guardarCalidadCsc: async (body: {
    anioIso: number;
    semanaIso: number;
    totalRechazos: number;
    paresSinIncidencia: number;
  }): Promise<CalidadCscSemanalResponse> => {
    const res = await httpClient.put<ApiResponse<CalidadCscSemanalResponse>>(
      '/kpis/calidad-csc',
      body,
    );
    return res.data!;
  },

  iniciarSincronizacionArchivos: async (): Promise<SincronizacionArchivosInicioResponse> => {
    const res = await httpClient.post<ApiResponse<SincronizacionArchivosInicioResponse>>(
      '/kpis/sincronizar-archivos',
      {},
      { signal: AbortSignal.timeout(SYNC_HTTP_TIMEOUT_MS) },
    );
    return res.data!;
  },

  getEstadoSincronizacionArchivos: async (
    desde: string,
    ejecucionId?: string | null,
  ): Promise<SincronizacionArchivosEstadoResponse> => {
    const q = new URLSearchParams({ desde });
    if (ejecucionId) q.set('ejecucionId', ejecucionId);
    const res = await httpClient.get<ApiResponse<SincronizacionArchivosEstadoResponse>>(
      `/kpis/sincronizar-archivos/estado?${q.toString()}`,
      { signal: AbortSignal.timeout(SYNC_HTTP_TIMEOUT_MS) },
    );
    return res.data!;
  },

  getAnalisisModelos: async (
    params?: GetAnalisisModelosParams,
  ): Promise<KpisAnalisisModelosResponse> => {
    const q = new URLSearchParams();
    if (params?.periodo) q.set('periodo', params.periodo);
    if (params?.lineaId !== undefined) q.set('lineaId', String(params.lineaId));
    if (params?.anioIso !== undefined) q.set('anioIso', String(params.anioIso));
    if (params?.semanaIso !== undefined) q.set('semanaIso', String(params.semanaIso));
    if (params?.anio !== undefined) q.set('anio', String(params.anio));
    if (params?.mes !== undefined) q.set('mes', String(params.mes));
    if (params?.fechaDesde) q.set('fechaDesde', params.fechaDesde);
    if (params?.fechaHasta) q.set('fechaHasta', params.fechaHasta);
    if (params?.ambito) q.set('ambito', params.ambito);
    if (params?.incluirConcentradoSinLote !== undefined) {
      q.set('incluirConcentradoSinLote', String(params.incluirConcentradoSinLote));
    }
    if (params?.modo) q.set('modo', params.modo);
    const qs = q.toString();
    const res = await httpClient.get<ApiResponse<KpisAnalisisModelosResponse>>(
      `/kpis/analisis-modelos${qs ? `?${qs}` : ''}`,
    );
    return res.data!;
  },

  getAnalisisModelosDetalle: async (
    params?: GetAnalisisModelosDetalleParams,
  ): Promise<KpisAnalisisDetalleResponse> => {
    const q = new URLSearchParams();
    if (params?.periodo) q.set('periodo', params.periodo);
    if (params?.lineaId !== undefined) q.set('lineaId', String(params.lineaId));
    if (params?.anioIso !== undefined) q.set('anioIso', String(params.anioIso));
    if (params?.semanaIso !== undefined) q.set('semanaIso', String(params.semanaIso));
    if (params?.anio !== undefined) q.set('anio', String(params.anio));
    if (params?.mes !== undefined) q.set('mes', String(params.mes));
    if (params?.fechaDesde) q.set('fechaDesde', params.fechaDesde);
    if (params?.fechaHasta) q.set('fechaHasta', params.fechaHasta);
    if (params?.ambito) q.set('ambito', params.ambito);
    if (params?.defectoId !== undefined) q.set('defectoId', String(params.defectoId));
    if (params?.modelo) q.set('modelo', params.modelo);
    if (params?.soloConcentradoSinLote !== undefined) {
      q.set('soloConcentradoSinLote', String(params.soloConcentradoSinLote));
    }
    if (params?.incluirConcentradoSinLote !== undefined) {
      q.set('incluirConcentradoSinLote', String(params.incluirConcentradoSinLote));
    }
    if (params?.page !== undefined) q.set('page', String(params.page));
    if (params?.limit !== undefined) q.set('limit', String(params.limit));
    const qs = q.toString();
    const res = await httpClient.get<ApiResponse<KpisAnalisisDetalleResponse>>(
      `/kpis/analisis-modelos/detalle${qs ? `?${qs}` : ''}`,
    );
    return res.data!;
  },
};
