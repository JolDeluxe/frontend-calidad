import type { InspeccionFilaResponse } from '../types/inspecciones.types';

export interface NumeroRegistroDisplay {
  /** Texto compacto para la columna No. (ej. "#14", "HIST #142", "HIST", "—") */
  texto: string;
  /** True si corresponde a un registro LEGACY (se renderiza con estilo histórico diferenciado) */
  esHistorico: boolean;
  /** Tooltip explicativo */
  tooltip: string;
}

/**
 * Determina si el usuario autenticado es Super Administrador.
 * Solo SUPER_ADMIN visualiza la subetiqueta de ID real de BD en UI y exportaciones.
 */
export function esRolSuperAdmin(
  user?: {
    rolCodigo?: string | null;
    rol?: { codigo?: string | null; nombre?: string | null } | string | null;
  } | null,
): boolean {
  if (!user) return false;
  if (user.rolCodigo?.toUpperCase() === 'SUPER_ADMIN') return true;
  if (typeof user.rol === 'string') {
    const norm = user.rol.trim().toUpperCase();
    return norm === 'SUPER_ADMIN' || norm === 'SUPER ADMINISTRADOR';
  }
  const codigo = user.rol?.codigo?.trim().toUpperCase();
  const nombre = user.rol?.nombre?.trim().toUpperCase();
  return codigo === 'SUPER_ADMIN' || nombre === 'SUPER ADMINISTRADOR';
}

/**
 * Obtiene la clave única estable para React y acciones sobre una fila de inspección,
 * priorizando siempre `ref` (UUID público `codigoPublico`).
 */
export function obtenerRefFilaInspeccion(item: Pick<InspeccionFilaResponse, 'ref' | 'id' | 'idLocalCliente' | 'folio'>): string {
  if (item.ref) return item.ref;
  if (item.id !== undefined && item.id !== null) return String(item.id);
  if (item.idLocalCliente) return item.idLocalCliente;
  return item.folio;
}

/**
 * Formatea la columna "No." separando inequívocamente registros WEB de LEGACY.
 * - WEB con consecutivo: "#14"
 * - LEGACY con no_original numérico: "HIST #142"
 * - LEGACY sin no_original numérico (carga inicial o Df_Ado.txt hash): "HIST" (nunca inventa número)
 */
export function formatearNumeroRegistro(
  item: Pick<
    InspeccionFilaResponse,
    | 'procedencia'
    | 'consecutivoTerminal'
    | 'serieConsecutivo'
    | 'noOriginalLegacy'
    | 'noOriginalLegacyEsNumerico'
    | 'archivoOrigenLegacy'
    | 'anioOrigenLegacy'
  >,
): NumeroRegistroDisplay {
  if (item.procedencia === 'LEGACY') {
    const origen = [item.archivoOrigenLegacy, item.anioOrigenLegacy]
      .filter(Boolean)
      .join(' · ');
    if (item.noOriginalLegacy && item.noOriginalLegacyEsNumerico) {
      return {
        texto: `HIST ${item.noOriginalLegacy}`,
        esHistorico: true,
        tooltip: origen
          ? `Registro histórico LEGACY · No. original ${item.noOriginalLegacy} (${origen})`
          : `Registro histórico LEGACY · No. original ${item.noOriginalLegacy}`,
      };
    }
    return {
      texto: 'HIST',
      esHistorico: true,
      tooltip: item.noOriginalLegacy
        ? `Registro histórico LEGACY · Ref. ${item.noOriginalLegacy}${origen ? ` (${origen})` : ''}`
        : `Registro histórico LEGACY sin número original en archivo${origen ? ` (${origen})` : ''}`,
    };
  }

  if (item.consecutivoTerminal !== null && item.consecutivoTerminal !== undefined) {
    return {
      texto: String(item.consecutivoTerminal),
      esHistorico: false,
      tooltip: item.serieConsecutivo
        ? `Consecutivo permanente · Serie ${item.serieConsecutivo} · ${item.consecutivoTerminal}`
        : `Consecutivo permanente · ${item.consecutivoTerminal}`,
    };
  }

  return {
    texto: '—',
    esHistorico: false,
    tooltip: 'Registro WEB sin consecutivo asignado',
  };
}
