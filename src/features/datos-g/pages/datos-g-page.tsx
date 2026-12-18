import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { GenerarJuntaModal } from '@/features/kpis/components/generar-junta-modal';
import {
  esLineaCodigoAccesorios,
  resolverUnidadMedida,
} from '@/shared/utils/unidad-medida.utils';
import { ApiError } from '@/lib/api/http-client';
import { datosGApi } from '../api/datos-g-api';
import type {
  AcumuladoSemanalResponse,
  ContextoDatosGResponse,
} from '../types/datos-g.types';
import { AcumuladoSemanalTabla } from '../components/acumulado-semanal-tabla';
import { CapturaProduccionModal } from '../components/captura-produccion-modal';
import { ConfiguracionMetricasModal } from '../components/configuracion-metricas-modal';

export function DatosGPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const anioParam = searchParams.get('anio');
  const semanaParam = searchParams.get('semana');
  const lineaIdParam = searchParams.get('lineaId');

  const anioSeleccionado =
    anioParam && !Number.isNaN(Number(anioParam)) ? Number(anioParam) : undefined;
  const semanaSeleccionada =
    semanaParam && !Number.isNaN(Number(semanaParam))
      ? Number(semanaParam)
      : undefined;
  const lineaIdSeleccionada =
    lineaIdParam && !Number.isNaN(Number(lineaIdParam)) && Number(lineaIdParam) > 0
      ? Number(lineaIdParam)
      : undefined;

  const [contexto, setContexto] = useState<ContextoDatosGResponse | null>(null);
  const [data, setData] = useState<AcumuladoSemanalResponse | null>(null);
  const [cargando, setCargando] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [modalProduccionOpen, setModalProduccionOpen] = useState(false);
  const [modalConfigOpen, setModalConfigOpen] = useState(false);
  const [modalJuntaOpen, setModalJuntaOpen] = useState(false);
  const [semanasVentana, setSemanasVentana] = useState<number[] | undefined>(undefined);

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const [ctxRes, acumRes] = await Promise.all([
        datosGApi.getContexto(),
        datosGApi.getAcumuladoSemanal(
          anioSeleccionado,
          semanaSeleccionada,
          lineaIdSeleccionada,
          semanasVentana,
        ),
      ]);
      setContexto(ctxRes);
      setData(acumRes);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'No se pudo obtener la información de Datos G.';
      setError(msg);
    } finally {
      setCargando(false);
    }
  }, [anioSeleccionado, semanaSeleccionada, lineaIdSeleccionada, semanasVentana]);

  useEffect(() => {
    void cargarDatos();
  }, [cargarDatos]);

  const navegarASemana = (anio?: number, semana?: number) => {
    setSemanasVentana(undefined);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (anio === undefined || semana === undefined) {
          next.delete('anio');
          next.delete('semana');
        } else {
          next.set('anio', String(anio));
          next.set('semana', String(semana));
        }
        return next;
      },
      { replace: true },
    );
  };

  const navegarALinea = (lineaId: number) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('lineaId', String(lineaId));
        return next;
      },
      { replace: true },
    );
  };

  const handleSemanaAnterior = () => {
    if (!data) return;
    navegarASemana(data.semanaAnterior.anioIso, data.semanaAnterior.semanaIso);
  };

  const handleSemanaSiguiente = () => {
    if (!data) return;
    const { anioIso, semanaIso, maxSemanasAnio } = data.semanaObjetivo;
    if (semanaIso < maxSemanasAnio) {
      navegarASemana(anioIso, semanaIso + 1);
    } else {
      navegarASemana(anioIso + 1, 1);
    }
  };

  if (cargando && !data) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="bg-white rounded-xl border border-rose-200 p-8 text-center space-y-3 shadow-xs">
        <Icon name="error" size="32px" className="text-rose-600 mx-auto" />
        <h3 className="text-base font-bold text-slate-900">
          No se pudieron cargar los datos de la semana.
        </h3>
        <p className="text-xs text-slate-600 max-w-md mx-auto">{error}</p>
        <div className="flex justify-center gap-2 pt-2">
          <Button variant="neutral" size="sm" onClick={() => navegarASemana(undefined, undefined)}>
            Ir a junta actual
          </Button>
          <Button variant="primary" size="sm" icon="refresh" onClick={() => void cargarDatos()}>
            Reintentar
          </Button>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const {
    semanaObjetivo,
    capacidades,
    totales,
  } = data;

  const mostrarBotonCaptura = capacidades.puedeCapturarProduccion;

  const ultimaConcluida = contexto?.semanaObjetivoDefault;

  const aniosSelector = (
    contexto?.aniosDisponibles?.length
      ? contexto.aniosDisponibles
      : [semanaObjetivo.anioIso]
  ).filter((y) => !ultimaConcluida || y <= ultimaConcluida.anioIso);

  const maxSemanaPermitidaAnio = ultimaConcluida
    ? semanaObjetivo.anioIso < ultimaConcluida.anioIso
      ? semanaObjetivo.maxSemanasAnio
      : semanaObjetivo.anioIso === ultimaConcluida.anioIso
      ? ultimaConcluida.semanaIso
      : 0
    : semanaObjetivo.maxSemanasAnio;

  const puedeAvanzarSemana =
    !ultimaConcluida || semanaObjetivo.yearWeek < ultimaConcluida.yearWeek;

  const lineasTabs = data.lineasDisponibles?.length
    ? data.lineasDisponibles
    : contexto?.lineasDisponibles || [];
  const lineaActivaId =
    data.lineaActiva?.id ?? lineaIdSeleccionada ?? lineasTabs[0]?.id;

  const mostrarAvisoCaptura =
    totales.departamentosIncluidosCount > 0 && !totales.capturaSemanaActualCompleta;

  const periodoDescripcion = `${semanaObjetivo.label.replace(/\s*\(SEMANA \d+\)/i, '')} (${semanaObjetivo.anioIso})`;

  return (
    <div className="flex-1 flex flex-col min-h-0 space-y-3">
      {/* Encabezado Principal idéntico a Registro */}
      <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1 border-b border-border/80">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 uppercase">
            ACUMULADO SEMANAL
          </h1>
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-marca-primario/10 text-marca-primario">
            Semana {semanaObjetivo.semanaIso}
          </span>
          {mostrarAvisoCaptura && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
              <Icon name="warning" size="14px" className="text-amber-600" />
              Producción capturada en {totales.departamentosConCapturaActualCount} de{' '}
              {totales.departamentosIncluidosCount} deptos
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-xs text-slate-600">
          <Icon name="calendar_today" size="14px" className="text-marca-primario shrink-0" />
          <span className="font-semibold text-slate-700 truncate max-w-xs sm:max-w-md">
            {periodoDescripcion}
          </span>
          {cargando && <Spinner size="xs" className="ml-1" />}
        </div>
      </div>

      {/* Pestañas exclusivas por Línea de Producción (sin opción "TODAS") */}
      {lineasTabs.length > 0 && (
        <div
          role="tablist"
          aria-label="Líneas de producción"
          className="flex flex-wrap items-center gap-1.5 border-b border-border/80 pb-2"
        >
          {lineasTabs.map((linea) => {
            const activa = linea.id === lineaActivaId;
            return (
              <button
                key={linea.id}
                type="button"
                role="tab"
                aria-selected={activa}
                onClick={() => navegarALinea(linea.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wide transition-colors cursor-pointer ${
                  activa
                    ? 'bg-marca-primario text-white shadow-xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                {linea.nombre}
              </button>
            );
          })}
        </div>
      )}

      {/* Tabla principal con barra de herramientas integrada en thead (igual que Registro) */}
      <AcumuladoSemanalTabla
        data={data}
        puedeCapturarProduccion={mostrarBotonCaptura}
        onCapturarProduccion={() => setModalProduccionOpen(true)}
        onQuitarSemana={(semanaIso) => {
          const actuales = data.ventanaCuatroSemanas.map((s) => s.semanaIso);
          setSemanasVentana(actuales.filter((w) => w !== semanaIso));
        }}
        onAgregarSemanaAnterior={() => {
          const disponibles = data.semanasDisponiblesAnteriores || [];
          const ultimaDisponible = disponibles[disponibles.length - 1];
          if (ultimaDisponible === undefined) return;
          const actuales = data.ventanaCuatroSemanas.map((s) => s.semanaIso);
          setSemanasVentana([ultimaDisponible, ...actuales]);
        }}
        toolbar={
          <div className="flex flex-wrap items-center justify-between gap-2 w-full select-none">
            {/* Lado izquierdo: Navegación de año y semana */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleSemanaAnterior}
                title="Semana anterior"
                aria-label="Semana anterior"
                className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
              >
                <Icon name="chevron_left" size="16px" />
              </button>

              <select
                value={semanaObjetivo.anioIso}
                onChange={(e) => navegarASemana(Number(e.target.value), 1)}
                aria-label="Año"
                className="w-20 h-8 bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-brand-accent/50 cursor-pointer"
              >
                {aniosSelector.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>

              <select
                value={semanaObjetivo.semanaIso}
                onChange={(e) =>
                  navegarASemana(semanaObjetivo.anioIso, Number(e.target.value))
                }
                aria-label="Semana"
                className="w-28 h-8 bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-brand-accent/50 cursor-pointer"
              >
                {Array.from(
                  { length: maxSemanaPermitidaAnio },
                  (_, idx) => idx + 1,
                ).map((w) => (
                  <option key={w} value={w}>
                    Semana {w}
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={!puedeAvanzarSemana}
                onClick={() => {
                  if (puedeAvanzarSemana) handleSemanaSiguiente();
                }}
                title="Semana siguiente"
                aria-label="Semana siguiente"
                className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Icon name="chevron_right" size="16px" />
              </button>

              {contexto &&
                semanaObjetivo.yearWeek !==
                  contexto.semanaObjetivoDefault.yearWeek && (
                  <button
                    type="button"
                    onClick={() => navegarASemana(undefined, undefined)}
                    className="h-8 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-marca-primario hover:bg-slate-50 cursor-pointer"
                  >
                    Junta actual
                  </button>
                )}
            </div>

            {/* Lado derecho: Acciones operativas */}
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                icon="dashboard"
                type="button"
                onClick={() => setModalJuntaOpen(true)}
              >
                Generar junta
              </Button>

              {mostrarBotonCaptura && (
                <Button
                  variant="primary"
                  size="sm"
                  icon="edit_note"
                  onClick={() => setModalProduccionOpen(true)}
                >
                  Producción
                </Button>
              )}

              {capacidades.puedeConfigurarMetricas && (
                <button
                  type="button"
                  onClick={() => setModalConfigOpen(true)}
                  title="Configurar departamentos"
                  aria-label="Configurar departamentos"
                  className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 cursor-pointer transition-colors"
                >
                  <Icon name="settings" size="18px" />
                </button>
              )}
            </div>
          </div>
        }
      />

      {/* Modales */}
      <CapturaProduccionModal
        isOpen={modalProduccionOpen}
        onClose={() => setModalProduccionOpen(false)}
        anioIso={semanaObjetivo.anioIso}
        semanaIso={semanaObjetivo.semanaIso}
        aniosDisponibles={aniosSelector}
        ultimaConcluida={ultimaConcluida}
        lineaId={lineaActivaId}
        esAccesorios={esLineaCodigoAccesorios(data.lineaActiva?.codigo)}
        unidadMedida={resolverUnidadMedida({ lineaCodigo: data.lineaActiva?.codigo })}
        capacidades={capacidades}
        onSaved={() => void cargarDatos()}
      />

      <ConfiguracionMetricasModal
        isOpen={modalConfigOpen}
        onClose={() => setModalConfigOpen(false)}
        semanaEnCursoPlanta={data.semanaEnCursoPlanta}
        lineaId={lineaActivaId}
        puedeConfigurar={capacidades.puedeConfigurarMetricas}
        onSaved={() => void cargarDatos()}
      />

      <GenerarJuntaModal
        isOpen={modalJuntaOpen}
        onClose={() => setModalJuntaOpen(false)}
        anioIso={semanaObjetivo.anioIso}
        semanaIso={semanaObjetivo.semanaIso}
        lineaId={lineaActivaId}
      />
    </div>
  );
}
