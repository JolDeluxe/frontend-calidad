import { Icon } from '@/components/ui/icon';
import type { PendienteIdentificacionItem } from '../types/datos-g.types';

interface PendientesIdentificacionPanelProps {
  items: PendienteIdentificacionItem[];
  semanaCodigo: string;
}

export function PendientesIdentificacionPanel({
  items,
  semanaCodigo,
}: PendientesIdentificacionPanelProps) {
  if (items.length === 0) return null;

  return (
    <section className="bg-white rounded-lg border border-amber-300/80 shadow-xs overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-amber-50/80 border-b border-amber-200">
        <div className="flex items-center gap-2">
          <Icon name="help_clinic" size="20px" className="text-amber-800" />
          <div>
            <h3 className="fuente-titulos text-base sm:text-lg uppercase tracking-wide text-amber-950">
              Departamentos y Referencias Pendientes de Identificación
            </h3>
            <p className="text-xs text-amber-900/80">
              Excluidos de la tabla principal y de los totales generales hasta confirmar su correspondencia real en planta. No se fusionan ni reasignan automáticamente.
            </p>
          </div>
        </div>
        <span className="font-codigo text-xs bg-amber-200/70 text-amber-950 px-2.5 py-1 rounded-sm font-bold">
          {items.length} registro(s) separados
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 p-4">
        {items.map((item) => (
          <div
            key={item.claveDeptoReporte}
            className="rounded-md border border-slate-200 bg-slate-50/60 p-3.5 flex flex-col justify-between gap-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-sm text-slate-900 uppercase">
                    {item.nombre}
                  </span>
                  <span className="font-codigo text-[10px] px-2 py-0.5 rounded-xs bg-slate-200 text-slate-700 font-semibold">
                    {item.claveDeptoReporte}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {item.motivoExclusion}
                </p>
              </div>
              <span
                className={`shrink-0 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-xs border ${
                  item.clasificacionEstado === 'REFERENCIA_HISTORICA_SIN_CATALOGO'
                    ? 'bg-purple-50 text-purple-800 border-purple-200'
                    : 'bg-sky-50 text-sky-800 border-sky-200'
                }`}
              >
                {item.clasificacionEstado === 'REFERENCIA_HISTORICA_SIN_CATALOGO'
                  ? 'Sin catálogo en BD'
                  : 'En catálogo (Separado)'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200/80 text-xs">
              <div className="bg-white rounded-sm p-2 border border-slate-200/70">
                <span className="block text-[10px] uppercase text-slate-500 font-semibold">
                  Prod. {semanaCodigo}
                </span>
                <span className="font-codigo font-bold text-slate-800 mt-0.5 block">
                  {item.produccionSemanaActual !== null
                    ? item.produccionSemanaActual.toLocaleString('es-MX')
                    : 'Sin captura'}
                </span>
              </div>

              <div className="bg-white rounded-sm p-2 border border-slate-200/70">
                <span className="block text-[10px] uppercase text-slate-500 font-semibold">
                  Defectos BD (Act / Ant)
                </span>
                <span className="font-codigo font-bold text-slate-800 mt-0.5 block">
                  {item.defectosMaterializadosSemanaActual} / {item.defectosMaterializadosSemanaAnterior}
                </span>
              </div>

              <div className="bg-white rounded-sm p-2 border border-slate-200/70">
                <span className="block text-[10px] uppercase text-slate-500 font-semibold">
                  Histórico sin vincular
                </span>
                <span className="font-codigo font-bold text-slate-800 mt-0.5 block">
                  {item.registrosHistoricosSinMaterializarTotal} reg. ({item.paresHistoricosSinMaterializarTotal} prs)
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
