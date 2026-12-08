import { httpClient, type ApiResponse } from '@/lib/api/http-client';
import type {
  AcumuladoSemanalResponse,
  ConfiguracionReporteResponse,
  ContextoDatosGResponse,
  GuardarConfiguracionVigenciaPayload,
  GuardarProduccionSemanalPayload,
  ProduccionSemanalDetalleResponse,
} from '../types/datos-g.types';

function buildSemanaQuery(
  anioIso?: number,
  semanaIso?: number,
  lineaId?: number,
  semanasVentana?: number[],
): string {
  const q = new URLSearchParams();
  if (anioIso !== undefined) q.set('anioIso', String(anioIso));
  if (semanaIso !== undefined) q.set('semanaIso', String(semanaIso));
  if (lineaId !== undefined) q.set('lineaId', String(lineaId));
  if (semanasVentana && semanasVentana.length > 0) {
    q.set('semanasVentana', semanasVentana.join(','));
  }
  const str = q.toString();
  return str ? `?${str}` : '';
}

export const datosGApi = {
  getContexto: async (): Promise<ContextoDatosGResponse> => {
    const res = await httpClient.get<ApiResponse<ContextoDatosGResponse>>(
      '/datos-g/contexto',
    );
    return res.data!;
  },

  getAcumuladoSemanal: async (
    anioIso?: number,
    semanaIso?: number,
    lineaId?: number,
    semanasVentana?: number[],
  ): Promise<AcumuladoSemanalResponse> => {
    const res = await httpClient.get<ApiResponse<AcumuladoSemanalResponse>>(
      `/datos-g/acumulado-semanal${buildSemanaQuery(anioIso, semanaIso, lineaId, semanasVentana)}`,
    );
    return res.data!;
  },

  getProduccionSemanal: async (
    anioIso?: number,
    semanaIso?: number,
    lineaId?: number,
  ): Promise<ProduccionSemanalDetalleResponse> => {
    const res = await httpClient.get<ApiResponse<ProduccionSemanalDetalleResponse>>(
      `/datos-g/produccion-semanal${buildSemanaQuery(anioIso, semanaIso, lineaId)}`,
    );
    return res.data!;
  },

  guardarProduccionSemanal: async (payload: GuardarProduccionSemanalPayload) => {
    const res = await httpClient.put<ApiResponse<{ codigo: string; registrosProcesados: number }>>(
      '/datos-g/produccion-semanal',
      payload,
    );
    return res.data!;
  },

  getConfiguracion: async (
    anioIso?: number,
    semanaIso?: number,
    lineaId?: number,
  ): Promise<ConfiguracionReporteResponse> => {
    const res = await httpClient.get<ApiResponse<ConfiguracionReporteResponse>>(
      `/datos-g/configuracion${buildSemanaQuery(anioIso, semanaIso, lineaId)}`,
    );
    return res.data!;
  },

  guardarConfiguracion: async (payload: GuardarConfiguracionVigenciaPayload) => {
    const res = await httpClient.put<
      ApiResponse<{ codigo: string; actualizadosCount: number }>
    >('/datos-g/configuracion', payload);
    return res.data!;
  },
};
