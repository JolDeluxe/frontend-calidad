import { httpClient } from '@/lib/api/http-client';
import type { KpisReporteResponse } from '../types/kpis.types';

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
}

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
};
