import type { ReactNode } from 'react';
import type { UnidadMedidaLinea } from '@/shared/utils/unidad-medida.utils';

export interface LineaNegocioTabItem {
  id: number;
  codigo: string;
  nombre: string;
  unidadMedida?: UnidadMedidaLinea | null;
}

export interface ModuloLineaLayoutHeaderProps {
  /** Título principal del módulo (ej. "REGISTRO HISTÓRICO DE DEFECTOS") */
  titulo: string;
  /** Badges o chips opcionales junto al título */
  badges?: ReactNode;
  /** Indicador de período / fecha a la derecha del encabezado */
  derecha?: ReactNode;
  /** Líneas de negocio disponibles (BOTA, ACCESORIOS y futuras líneas) */
  lineas: LineaNegocioTabItem[];
  /** ID de la línea de negocio actualmente activa */
  lineaActivaId?: number | null;
  /** Callback al cambiar de línea */
  onSeleccionarLinea: (lineaId: number) => void;
  /** Deshabilita cambios mientras carga */
  disabled?: boolean;
  /** Oculta al imprimir (ej. PDF en KPIs) */
  ocultarEnImpresion?: boolean;
  /** Muestra la barra de pestañas arriba del título (usado en /inspecciones para roles administrativos) */
  tabsArriba?: boolean;
}

/**
 * Cabecera + barra de pestañas de Línea de Negocio unificada para los módulos
 * analíticos y de consulta (/registro, /kpis y /datos-g).
 *
 * - Mantiene estrictamente separadas las líneas (sin opción "Todas").
 * - Escalable automáticamente a cualquier línea futura registrada en BD.
 */
export function ModuloLineaLayoutHeader({
  titulo,
  badges,
  derecha,
  lineas,
  lineaActivaId,
  onSeleccionarLinea,
  disabled = false,
  ocultarEnImpresion = false,
  tabsArriba = false,
}: ModuloLineaLayoutHeaderProps) {
  const printClass = ocultarEnImpresion ? 'print:hidden' : '';

  const filaTitulo = (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1.5 border-b border-border/80">
      <div className="flex flex-wrap items-center gap-2.5">
        <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 uppercase">
          {titulo}
        </h1>
        {badges}
      </div>

      {derecha && <div className="flex items-center gap-1.5 text-xs text-slate-600">{derecha}</div>}
    </div>
  );

  const barraTabs = lineas.length > 0 && (
    <div
      role="tablist"
      aria-label="Líneas de negocio"
      className="flex items-center gap-1 overflow-x-auto border-b border-slate-200"
    >
      {lineas.map((linea) => {
        const activa = linea.id === lineaActivaId;
        return (
          <button
            key={linea.id}
            type="button"
            role="tab"
            aria-selected={activa}
            disabled={disabled}
            onClick={() => {
              if (!activa) onSeleccionarLinea(linea.id);
            }}
            className={`px-4 py-2 text-xs font-bold uppercase tracking-wide rounded-t-lg border-b-2 transition-all whitespace-nowrap cursor-pointer disabled:opacity-60 ${
              activa
                ? 'border-marca-primario text-marca-primario bg-marca-primario/[0.06]'
                : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-100/70'
            }`}
          >
            {linea.nombre}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className={`shrink-0 space-y-2.5 ${printClass}`}>
      {tabsArriba ? (
        <>
          {barraTabs}
          {filaTitulo}
        </>
      ) : (
        <>
          {filaTitulo}
          {barraTabs}
        </>
      )}
    </div>
  );
}
