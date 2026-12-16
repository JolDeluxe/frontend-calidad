import { httpClient } from '@/lib/api/http-client';
import type {
  CalidadCscSemanalResponse,
  KpisReporteResponse,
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
    anioIso?: number;
    semanaIso?: number;
    departamentoId?: number;
    lineaId?: number;
  }): Promise<KpisReporteResponse> => {
    const q = new URLSearchParams();
    if (params?.anioIso !== undefined) q.set('anioIso', String(params.anioIso));
    if (params?.semanaIso !== undefined) q.set('semanaIso', String(params.semanaIso));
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
};
