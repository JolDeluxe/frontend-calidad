import { Icon } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import {
  obtenerEtiquetasUnidad,
  type UnidadMedidaLinea,
} from '@/shared/utils/unidad-medida.utils';
import type { ProduccionLote } from '../../types/inspecciones.types';

export interface CapturaLoteFichaProps {
  lote: ProduccionLote | null;
  error: string | null;
  cargando?: boolean;
  unidadMedida?: UnidadMedidaLinea;
  onSeleccionarLista?: () => void;
  tieneListasMultiples?: boolean;
  onCambiarLista?: () => void;
}

export function CapturaLoteFicha({
  lote,
  error,
  cargando,
  unidadMedida = 'PARES',
  onSeleccionarLista,
  tieneListasMultiples,
  onCambiarLista,
}: CapturaLoteFichaProps) {
  const etiquetasUnidad = obtenerEtiquetasUnidad(unidadMedida);
  if (cargando) {
    return (
      <div className="rounded-xl border border-border bg-app-surface p-3 xl:p-5 space-y-2 xl:space-y-3.5 shadow-2xs flex-1 min-h-0 flex flex-col justify-between overflow-hidden">
        {/* Fila 1 Skeleton: Lote y Lista */}
        <div className="grid grid-cols-12 gap-3 items-baseline border-b border-border-subtle pb-2 xl:pb-3">
          <div className="col-span-8 space-y-1.5">
            <Skeleton className="h-3 w-12" />
            <Skeleton className="h-8 xl:h-10 w-28" />
          </div>
          <div className="col-span-4 flex flex-col items-end space-y-1.5">
            <Skeleton className="h-3 w-10" />
            <Skeleton className="h-6 xl:h-7 w-16" />
          </div>
        </div>

        {/* Fila 2 Skeleton: Modelo y Pares */}
        <div className="flex-1 grid grid-cols-12 gap-3 items-center py-1 xl:py-2 min-h-0">
          <div className="col-span-7 sm:col-span-8 space-y-2">
            <Skeleton className="h-3 w-14" />
            <Skeleton className="h-6 xl:h-8 w-32" />
            <Skeleton className="h-3.5 w-48" />
          </div>
          <div className="col-span-5 sm:col-span-4 flex flex-col items-center justify-center bg-brand-primary/5 rounded-xl p-2 xl:p-3 border border-brand-primary/10 space-y-1.5">
            <Skeleton className="h-3 w-10" />
            <Skeleton className="h-8 xl:h-10 w-16" />
          </div>
        </div>

        {/* Fila 3 Skeleton: Horma y Cliente */}
        <div className="grid grid-cols-2 gap-2 xl:gap-3 pt-2 xl:pt-3 border-t border-border-subtle">
          <div className="bg-app-surface-muted/60 p-2 xl:p-3 rounded-lg border border-border-subtle space-y-1.5">
            <Skeleton className="h-2.5 w-12" />
            <Skeleton className="h-4 w-20" />
          </div>
          <div className="bg-app-surface-muted/60 p-2 xl:p-3 rounded-lg border border-border-subtle space-y-1.5">
            <Skeleton className="h-2.5 w-12" />
            <Skeleton className="h-4 w-24" />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    if (tieneListasMultiples && onSeleccionarLista) {
      return (
        <div className="rounded-xl border-2 border-amber-400 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 p-4 xl:p-6 text-center text-text-muted flex-1 flex flex-col items-center justify-center">
          <Icon name="layers" size="44px" className="mx-auto mb-3 text-amber-700 dark:text-amber-400 opacity-90" />
          <p className="text-sm font-black text-slate-900 dark:text-slate-100">
            {error}
          </p>
          <p className="text-xs mt-1.5 text-slate-700 dark:text-slate-300 font-medium max-w-xs">
            Seleccione el modelo correspondiente a la lista de producción activa en planta.
          </p>
          <button
            type="button"
            onClick={onSeleccionarLista}
            className="mt-4 px-4 py-2 bg-marca-primario hover:bg-marca-secundario text-white font-black text-xs rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer active:scale-95"
          >
            <Icon name="touch_app" size="18px" />
            <span>Seleccionar Modelo / Lista</span>
          </button>
        </div>
      );
    }

    return (
      <div className="rounded-xl border-2 border-amber-400 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 p-4 xl:p-6 text-center text-text-muted flex-1 flex flex-col items-center justify-center">
        <Icon name="search_off" size="44px" className="mx-auto mb-3 text-amber-700 dark:text-amber-400 opacity-90" />
        <p className="text-sm font-black text-slate-900 dark:text-slate-100">
          {error}
        </p>
        <p className="text-xs mt-1.5 text-slate-700 dark:text-slate-300 font-medium max-w-xs">
          Verifique que el número de lote sea correcto y corresponda a producción activa.
        </p>
      </div>
    );
  }

  if (!lote) {
    return (
      <div className="rounded-xl border border-dashed border-border p-4 xl:p-6 text-center text-text-muted bg-app-surface flex-1 flex flex-col items-center justify-center">
        <Icon name="inventory_2" size="44px" className="mx-auto mb-3 opacity-30 text-brand-primary" />
        <p className="text-sm font-bold text-text-primary">Ingrese un lote de producción</p>
        <p className="text-xs mt-1 text-text-secondary max-w-xs">
          Se validarán lote, lista, modelo y {etiquetasUnidad.plural} autorizados para la inspección.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-app-surface p-3 xl:p-5 space-y-2 xl:space-y-3.5 shadow-2xs flex-1 min-h-0 flex flex-col justify-between overflow-hidden">
      {/* 1. FILA SUPERIOR: LOTE (grande) vs LISTA (más pequeño) */}
      <div className="grid grid-cols-12 gap-3 items-baseline border-b border-border-subtle pb-2 xl:pb-3">
        <div className="col-span-8">
          <span className="block text-[11px] font-bold uppercase tracking-wider text-text-secondary mb-0.5">
            Lote
          </span>
          <span className="text-2xl xl:text-4xl font-black text-text-primary tracking-tight font-mono leading-none">
            {lote.lote}
          </span>
        </div>

        <div className="col-span-4 text-right">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-text-muted mb-0.5">
            Lista
          </span>
          <span className="text-base xl:text-xl font-bold text-text-secondary font-mono leading-none">
            {lote.lista}
          </span>
          {tieneListasMultiples && onCambiarLista && (
            <div className="mt-1">
              <button
                type="button"
                onClick={onCambiarLista}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-black text-marca-primario hover:text-marca-secundario bg-marca-primario/10 hover:bg-marca-primario/20 border border-marca-primario/30 transition-all cursor-pointer active:scale-95 whitespace-nowrap"
                title="Cambiar a otra lista de este lote"
              >
                <Icon name="swap_horiz" size="13px" />
                <span>Cambiar lista</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 2. FILA MEDIA: MODELO (que resalte más) vs PARES (que resalte grande) */}
      <div className="flex-1 grid grid-cols-12 gap-3 items-center py-1 xl:py-2 min-h-0">
        <div className="col-span-7 sm:col-span-8">
          <span className="block text-[11px] font-bold uppercase tracking-wider text-text-secondary mb-1">
            Modelo
          </span>
          <span className="text-xl xl:text-3xl font-black text-brand-primary tracking-tight block font-mono leading-tight">
            {lote.modelo}
          </span>
          {lote.descripcion && (
            <span className="text-[11px] xl:text-xs text-text-secondary font-medium block mt-1 line-clamp-2 leading-snug">
              {lote.descripcion}
            </span>
          )}
        </div>

        <div className="col-span-5 sm:col-span-4 text-center bg-brand-primary/5 rounded-xl p-2 xl:p-3 border border-brand-primary/10">
          <span className="block text-[11px] font-black uppercase tracking-wider text-brand-primary mb-0.5">
            {etiquetasUnidad.titulo}
          </span>
          <span className="text-2xl xl:text-4xl font-black text-brand-primary tracking-tight font-mono leading-none">
            {Math.floor(lote.cantidad)}
          </span>
        </div>
      </div>

      {/* 3. FILA INFERIOR: HORMA Y CLIENTE (como estaban) */}
      <div className="grid grid-cols-2 gap-2 xl:gap-3 pt-2 xl:pt-3 border-t border-border-subtle">
        <div className="bg-app-surface-muted/60 p-2 xl:p-3 rounded-lg border border-border-subtle">
          <span className="text-text-muted block text-[10px] font-bold uppercase tracking-wider mb-0.5">
            Horma
          </span>
          <span className="font-mono font-bold text-xs xl:text-base text-text-primary block truncate">
            {lote.horma || 'N/A'}
          </span>
        </div>

        <div className="bg-app-surface-muted/60 p-2 xl:p-3 rounded-lg border border-border-subtle">
          <span className="text-text-muted block text-[10px] font-bold uppercase tracking-wider mb-0.5">
            Cliente
          </span>
          <span className="font-bold text-xs xl:text-base text-brand-primary truncate block" title={lote.cliente}>
            {lote.cliente}
          </span>
        </div>
      </div>
    </div>
  );
}
