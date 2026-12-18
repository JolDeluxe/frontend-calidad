import { kpisApi } from '@/features/kpis/api/kpis-api';
import type { ProyeccionReporteSemanalResponse } from '../types/proyeccion.types';

export const proyeccionApi = {
  /**
   * Obtiene el reporte semanal oficial de KPIs para la última semana operativa
   * concluida (miércoles a martes, 1 semana atrás) desde el mismo endpoint
   * que utiliza /kpis (`GET /api/v1/kpis/semana`).
   */
  getReporteKpisSemana: async (params?: {
    anioIso?: number;
    semanaIso?: number;
    lineaId?: number;
  }): Promise<ProyeccionReporteSemanalResponse> => {
    return kpisApi.getSemana({
      anioIso: params?.anioIso,
      semanaIso: params?.semanaIso,
      lineaId: params?.lineaId,
    });
  },
};
