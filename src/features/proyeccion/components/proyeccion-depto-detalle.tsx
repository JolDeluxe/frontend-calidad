import { KpiFichaDepartamentoCard } from '@/features/kpis/components/kpi-ficha-departamento';
import type { KpiFichaDepartamento } from '../types/proyeccion.types';

interface ProyeccionDeptoDetalleProps {
  ficha: KpiFichaDepartamento;
}

export function ProyeccionDeptoDetalle({ ficha }: ProyeccionDeptoDetalleProps) {
  return (
    <div className="h-full w-full p-3 sm:p-4 lg:p-5 flex flex-col overflow-hidden select-none">
      <KpiFichaDepartamentoCard
        ficha={ficha}
        vista="hoja1"
        modoPptx={true}
        className="h-full flex flex-col overflow-hidden p-4 sm:p-5 space-y-3"
      />
    </div>
  );
}
