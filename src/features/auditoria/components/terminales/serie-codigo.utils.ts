/**
 * Genera un código interno válido (A-Z, 0-9, _, máx. 40 chars) a partir
 * de un nombre descriptivo de serie de consecutivo.
 */
export function generarCodigoSerieDesdeNombre(nombre: string): string {
  return nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
}
