import type { LineaExclusivaDefecto } from '../types/defectos.types';

/**
 * Normaliza una cadena de línea operativa hacia 'L1' o 'L2' si corresponde exactamente.
 * Devuelve null para valores vacíos, desconocidos o de otras líneas (ej. L3).
 */
export function normalizarLineaExclusiva(linea?: string | null): LineaExclusivaDefecto | null {
  if (!linea) return null;
  const norm = linea
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '');

  if (norm === 'L1' || norm === '1' || norm === 'LINEA1') return 'L1';
  if (norm === 'L2' || norm === '2' || norm === 'LINEA2') return 'L2';
  return null;
}

/**
 * Determina si un defecto con `lineaExclusiva` es compatible con la línea operativa activa.
 * Si el defecto es compartido (null/undefined) o no hay una línea L1/L2 identificada, es compatible.
 */
export function esDefectoCompatibleConLinea(
  lineaExclusiva: LineaExclusivaDefecto | null | undefined,
  lineaActiva?: string | null,
): boolean {
  if (!lineaExclusiva) return true;
  const lineaNorm = normalizarLineaExclusiva(lineaActiva);
  if (!lineaNorm) return true;
  return lineaExclusiva === lineaNorm;
}

/**
 * Mensaje breve y claro cuando un defecto es exclusivo de otra línea operativa.
 */
export function mensajeIncompatibilidadLinea(
  lineaExclusiva: LineaExclusivaDefecto,
  lineaActiva?: string | null,
): string {
  const lineaNorm = normalizarLineaExclusiva(lineaActiva);
  return lineaNorm
    ? `Este defecto es exclusivo de ${lineaExclusiva} (lote en ${lineaNorm}).`
    : `Este defecto es exclusivo de ${lineaExclusiva}.`;
}
