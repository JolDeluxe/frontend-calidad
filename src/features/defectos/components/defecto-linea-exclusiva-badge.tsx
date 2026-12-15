import { Label } from '@/components/ui/label';
import type { LineaExclusivaDefecto } from '../types/defectos.types';

export interface DefectoLineaExclusivaBadgeProps {
  lineaExclusiva?: LineaExclusivaDefecto | null;
  compact?: boolean;
}

/**
 * Etiqueta visual que indica si un defecto pertenece exclusivamente a L1 o L2.
 * No renderiza nada cuando no tiene línea específica asignada (celda vacía).
 */
export function DefectoLineaExclusivaBadge({
  lineaExclusiva,
  compact = false,
}: DefectoLineaExclusivaBadgeProps) {
  if (!lineaExclusiva) return null;

  const esL1 = lineaExclusiva === 'L1';
  return (
    <span
      className={`inline-flex items-center justify-center rounded-md border font-bold uppercase tracking-wide shrink-0 ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-0.5 text-xs'
      } ${
        esL1
          ? 'bg-sky-50 text-sky-700 border-sky-200'
          : 'bg-violet-50 text-violet-700 border-violet-200'
      }`}
      title={`Exclusivo de Línea ${esL1 ? '1' : '2'}`}
    >
      {compact ? lineaExclusiva : `Línea ${esL1 ? '1' : '2'} (${lineaExclusiva})`}
    </span>
  );
}

export interface LineaExclusivaSelectorProps {
  numeroLineas: number;
  value: '' | LineaExclusivaDefecto;
  onChange: (val: '' | LineaExclusivaDefecto) => void;
  disabled?: boolean;
}

/**
 * Selector segmentado dinámico de línea del departamento.
 * Solo se renderiza cuando el departamento seleccionado opera con más de 1 línea.
 */
export function LineaExclusivaSelector({
  numeroLineas,
  value,
  onChange,
  disabled = false,
}: LineaExclusivaSelectorProps) {
  if (numeroLineas <= 1) return null;

  const opcionesLineas = Array.from(
    { length: Math.min(2, numeroLineas) },
    (_, i) => `L${i + 1}` as LineaExclusivaDefecto,
  );

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-xl border border-border/80 bg-app-surface-muted/40">
      <div className="min-w-0">
        <Label className="block text-xs font-semibold text-text-primary">
          Línea del departamento
        </Label>
        <span className="text-[11px] text-text-muted block">
          Déjalo en «Todas» si aplica igual en L1 y L2, o elige una línea específica.
        </span>
      </div>

      <div
        className="inline-flex items-center p-1 rounded-lg bg-app-surface border border-border shrink-0"
        role="group"
        aria-label="Línea del departamento"
      >
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange('')}
          className={`px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer disabled:opacity-50 ${
            value === ''
              ? 'bg-brand-primary text-white shadow-2xs'
              : 'text-text-secondary hover:text-text-primary hover:bg-app-surface-muted'
          }`}
        >
          Todas
        </button>
        {opcionesLineas.map((lin) => (
          <button
            key={lin}
            type="button"
            disabled={disabled}
            onClick={() => onChange(lin)}
            className={`px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer disabled:opacity-50 ${
              value === lin
                ? 'bg-brand-primary text-white shadow-2xs'
                : 'text-text-secondary hover:text-text-primary hover:bg-app-surface-muted'
            }`}
          >
            {lin}
          </button>
        ))}
      </div>
    </div>
  );
}
