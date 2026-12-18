export type UnidadMedidaLinea = 'PARES' | 'PIEZAS';

export interface EtiquetasUnidadMedida {
  unidad: UnidadMedidaLinea;
  esPiezas: boolean;
  titulo: string;       // "Pares" | "Piezas"
  singular: string;     // "par" | "pieza"
  plural: string;       // "pares" | "piezas"
  corta: string;        // "prs" | "pzas"
  cortaMayus: string;   // "PRS" | "PZAS"
}

export function esLineaCodigoAccesorios(codigo?: string | null): boolean {
  const norm = (codigo ?? '').trim().toUpperCase();
  return norm === 'ACCESORIOS' || norm === 'ACCESORIO';
}

export function resolverUnidadMedida(opts: {
  unidadMedida?: UnidadMedidaLinea | null;
  lineaCodigo?: string | null;
}): UnidadMedidaLinea {
  if (opts.unidadMedida === 'PIEZAS' || opts.unidadMedida === 'PARES') {
    return opts.unidadMedida;
  }
  return esLineaCodigoAccesorios(opts.lineaCodigo) ? 'PIEZAS' : 'PARES';
}

export function obtenerEtiquetasUnidad(unidad: UnidadMedidaLinea = 'PARES'): EtiquetasUnidadMedida {
  if (unidad === 'PIEZAS') {
    return {
      unidad: 'PIEZAS',
      esPiezas: true,
      titulo: 'Piezas',
      singular: 'pieza',
      plural: 'piezas',
      corta: 'pzas',
      cortaMayus: 'PZAS',
    };
  }

  return {
    unidad: 'PARES',
    esPiezas: false,
    titulo: 'Pares',
    singular: 'par',
    plural: 'pares',
    corta: 'prs',
    cortaMayus: 'PRS',
  };
}

export function formatearCantidadUnidad(
  cantidad: number,
  unidad: UnidadMedidaLinea = 'PARES',
  modo: 'corto' | 'largo' = 'corto',
): string {
  const etq = obtenerEtiquetasUnidad(unidad);
  const numStr = cantidad.toLocaleString('es-MX');
  if (modo === 'largo') {
    return `${numStr} ${cantidad === 1 ? etq.singular : etq.plural}`;
  }
  return `${numStr} ${cantidad === 1 ? etq.singular : etq.corta}`;
}
