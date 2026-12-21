import { useState, useEffect, useCallback, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Modal, ModalHeader, ModalBody, ModalFooter } from '@/components/ui/modal';
import { toast } from '@/components/ui/toast';
import {
  terminalesApi,
  type ConsecutivoSerieItem,
  type TerminalGestionItem,
  type SolicitarRecuperacionResult,
} from '@/features/terminales/api/terminales-api';
import { inspeccionesApi } from '@/features/inspecciones/api/inspecciones-api';
import type { Departamento } from '@/features/departamentos/types/departamentos.types';
import { TerminalesToolbar } from '../components/terminales/terminales-toolbar';
import { TerminalesTabla } from '../components/terminales/terminales-tabla';
import { SeriesTabla } from '../components/terminales/series-tabla';
import { TerminalConfigModal } from '../components/terminales/terminal-config-modal';
import { RespaldoOfflineModal } from '@/features/inspecciones/components/respaldo-offline-modal';

type PestanaActiva = 'terminales' | 'series';

export function TerminalesPage() {
  const [pestana, setPestana] = useState<PestanaActiva>('terminales');
  const [terminales, setTerminales] = useState<TerminalGestionItem[]>([]);
  const [departamentos, setDepartamentos] = useState<Departamento[]>([]);
  const [series, setSeries] = useState<ConsecutivoSerieItem[]>([]);
  const [cargando, setCargando] = useState(true);
  const [busqueda, setBusqueda] = useState('');
  const [deptoFiltro, setDeptoFiltro] = useState('');
  const [verInactivas, setVerInactivas] = useState(false);

  // Modal unificado de configuración (alta / editar)
  const [modalAltaAbierto, setModalAltaAbierto] = useState(false);
  const [terminalEditar, setTerminalEditar] = useState<TerminalGestionItem | null>(null);

  // Modal Credencial Creada
  const [credencialCreada, setCredencialCreada] = useState<{
    nombre: string;
    credencial: string;
  } | null>(null);

  // Modal OTP Generado
  const [otpGenerado, setOtpGenerado] = useState<SolicitarRecuperacionResult | null>(null);
  const [generandoOtpId, setGenerandoOtpId] = useState<number | null>(null);

  // Modal Revocar
  const [terminalRevocar, setTerminalRevocar] = useState<TerminalGestionItem | null>(null);
  const [guardandoRevocar, setGuardandoRevocar] = useState(false);

  // Modal Respaldo de Contingencia
  const [modalRespaldoAbierto, setModalRespaldoAbierto] = useState(false);

  const cargarDatos = useCallback(async () => {
    try {
      setCargando(true);
      const [terms, deptos, seriesRes] = await Promise.all([
        terminalesApi.getTerminales(),
        inspeccionesApi.getDepartamentos(),
        terminalesApi.getSeries().catch(() => [] as ConsecutivoSerieItem[]),
      ]);
      setTerminales(terms);
      setDepartamentos(deptos.filter((d) => d.estado === 'ACTIVO'));
      setSeries(seriesRes);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Error al cargar terminales');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void cargarDatos();
  }, [cargarDatos]);

  const handleCrearTerminal = async (data: {
    nombre: string;
    departamentosIds: number[];
    serieConsecutivo?: string;
  }) => {
    try {
      const res = await terminalesApi.crearTerminal({
        nombre: data.nombre || undefined,
        departamentoId: data.departamentosIds[0],
        departamentosIds: data.departamentosIds,
        serieConsecutivo: data.serieConsecutivo,
      });
      setModalAltaAbierto(false);
      setCredencialCreada({
        nombre: res.terminal.nombre,
        credencial: res.credencial,
      });
      void cargarDatos();
      toast.success('Terminal creada exitosamente', { title: 'Alta de Terminal' });
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Error al crear la terminal');
    }
  };

  const handleEditarTerminal = async (data: {
    terminal: TerminalGestionItem;
    nombre: string;
    departamentosIds: number[];
    serieConsecutivo: string;
  }) => {
    try {
      if (data.nombre !== data.terminal.nombre) {
        await terminalesApi.renombrarTerminal(data.terminal.id, {
          nombre: data.nombre,
        });
      }

      await terminalesApi.actualizarDepartamentosTerminal(data.terminal.id, {
        departamentosIds: data.departamentosIds,
        departamentoPrincipalId: data.departamentosIds[0],
      });

      if (
        data.serieConsecutivo &&
        data.serieConsecutivo !== (data.terminal.serieConsecutivo || '')
      ) {
        await terminalesApi.actualizarSerieTerminal(data.terminal.id, {
          serieConsecutivo: data.serieConsecutivo,
        });
      }

      setTerminalEditar(null);
      void cargarDatos();
      toast.success('Configuración de la terminal actualizada exitosamente');
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : 'Error al actualizar configuración de la terminal',
      );
    }
  };

  const handleSolicitarOtp = async (t: TerminalGestionItem) => {
    setGenerandoOtpId(t.id);
    try {
      const res = await terminalesApi.solicitarRecuperacion(t.id);
      setOtpGenerado(res);
      toast.success(`Código generado para ${t.nombre}`, { title: 'Recuperación OTP' });
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Error al generar código OTP');
    } finally {
      setGenerandoOtpId(null);
    }
  };

  const handleRevocar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!terminalRevocar) return;

    setGuardandoRevocar(true);
    try {
      await terminalesApi.revocarTerminal(terminalRevocar.id);
      setTerminalRevocar(null);
      void cargarDatos();
      toast.success('Terminal revocada y bloqueada exitosamente');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Error al revocar terminal');
    } finally {
      setGuardandoRevocar(false);
    }
  };

  // Filtrado de terminales
  const totalInactivas = useMemo(
    () => terminales.filter((t) => t.estado !== 'ACTIVO' || Boolean(t.fechaRevocacion)).length,
    [terminales],
  );

  const terminalesActivas = useMemo(
    () => terminales.filter((t) => t.estado === 'ACTIVO' && !t.fechaRevocacion),
    [terminales],
  );

  const terminalesSinSerie = useMemo(
    () => terminalesActivas.filter((t) => !t.serieConsecutivo).length,
    [terminalesActivas],
  );

  const terminalesFiltradas = useMemo(() => {
    return terminales.filter((t) => {
      const esInactiva = t.estado !== 'ACTIVO' || Boolean(t.fechaRevocacion);
      if (verInactivas ? !esInactiva : esInactiva) return false;

      if (busqueda && !t.nombre.toLowerCase().includes(busqueda.toLowerCase())) {
        return false;
      }

      if (deptoFiltro) {
        const deptoNum = Number(deptoFiltro);
        const pertenece =
          t.departamentoId === deptoNum ||
          (Array.isArray(t.departamentosIds) && t.departamentosIds.includes(deptoNum));
        if (!pertenece) return false;
      }

      return true;
    });
  }, [terminales, verInactivas, busqueda, deptoFiltro]);

  return (
    <div className="flex-1 flex flex-col min-h-0 space-y-3">
      {/* Encabezado principal */}
      <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-border/80">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 uppercase">
            Terminales
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Administración de estaciones físicas y sus series de consecutivos
            {terminalesSinSerie > 0 && (
              <span className="ml-2 font-semibold text-amber-700">
                · {terminalesSinSerie}{' '}
                {terminalesSinSerie === 1 ? 'pendiente de serie' : 'pendientes de serie'}
              </span>
            )}
          </p>
        </div>

        {/* Acciones principales */}
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="md"
            onClick={() => setModalRespaldoAbierto(true)}
            className="h-9 px-3.5 font-bold text-xs gap-1.5 shadow-2xs touch-manipulation cursor-pointer border-slate-300 text-slate-700 hover:bg-slate-50 flex items-center"
            title="Herramientas de respaldo y recuperación offline (.mbcbak)"
          >
            <Icon name="archive" size="17px" />
            <span className="hidden sm:inline">Contingencia</span>
          </Button>

          {pestana === 'terminales' && (
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => setModalAltaAbierto(true)}
              className="h-9 px-4 font-black text-xs uppercase tracking-wider gap-1.5 shadow-sm touch-manipulation cursor-pointer bg-brand-primary hover:bg-brand-primary-hover text-white flex items-center"
            >
              <Icon name="add" size="18px" />
              <span>Nueva terminal</span>
            </Button>
          )}
        </div>
      </div>

      {/* Pestañas: Terminales | Series */}
      <div className="shrink-0 inline-flex items-center gap-1 border-b border-border/80 w-full">
        <button
          type="button"
          onClick={() => setPestana('terminales')}
          className={`px-3.5 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer -mb-px flex items-center gap-1.5 ${
            pestana === 'terminales'
              ? 'border-brand-primary text-brand-primary'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <span>Terminales</span>
          <span className="font-mono text-[11px] font-semibold opacity-75">
            {terminalesActivas.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setPestana('series')}
          className={`px-3.5 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer -mb-px flex items-center gap-1.5 ${
            pestana === 'series'
              ? 'border-brand-primary text-brand-primary'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <span>Series</span>
          <span className="font-mono text-[11px] font-semibold opacity-75">{series.length}</span>
        </button>
      </div>

      {/* Contenido de pestaña activa */}
      {pestana === 'terminales' ? (
        <TerminalesTabla
          items={terminalesFiltradas}
          isLoading={cargando}
          totalItems={terminalesFiltradas.length}
          generandoOtpId={generandoOtpId}
          onSolicitarOtp={handleSolicitarOtp}
          onAbrirReasignar={(t) => setTerminalEditar(t)}
          onAbrirRevocar={(t) => setTerminalRevocar(t)}
          toolbar={
            <TerminalesToolbar
              busqueda={busqueda}
              onBusquedaChange={setBusqueda}
              deptoFiltro={deptoFiltro}
              onDeptoFiltroChange={setDeptoFiltro}
              deptos={departamentos}
              verInactivas={verInactivas}
              onToggleInactivas={() => setVerInactivas(!verInactivas)}
              totalInactivas={totalInactivas}
            />
          }
        />
      ) : (
        <SeriesTabla
          series={series}
          terminales={terminales}
          isLoading={cargando}
          onSeriesUpdated={setSeries}
        />
      )}

      {/* MODAL UNIFICADO: ALTA DE TERMINAL */}
      <TerminalConfigModal
        isOpen={modalAltaAbierto}
        modo="alta"
        departamentos={departamentos}
        series={series}
        onClose={() => setModalAltaAbierto(false)}
        onSeriesUpdated={setSeries}
        onSubmitAlta={handleCrearTerminal}
      />

      {/* MODAL UNIFICADO: CONFIGURAR TERMINAL */}
      <TerminalConfigModal
        isOpen={Boolean(terminalEditar)}
        modo="editar"
        terminal={terminalEditar}
        departamentos={departamentos}
        series={series}
        onClose={() => setTerminalEditar(null)}
        onSeriesUpdated={setSeries}
        onSubmitEditar={handleEditarTerminal}
      />

      {/* MODAL: CREDENCIAL INICIAL GENERADA */}
      <Modal
        isOpen={Boolean(credencialCreada)}
        onClose={() => setCredencialCreada(null)}
        className="max-w-lg w-full"
      >
        <ModalHeader title="Credencial física generada" onClose={() => setCredencialCreada(null)} />
        <ModalBody className="space-y-3 pt-1 text-xs">
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800">
            <p className="font-bold">¡Terminal {credencialCreada?.nombre} registrada exitosamente!</p>
            <p className="mt-1">
              Copie la siguiente credencial secreta. Solo se muestra una vez:
            </p>
          </div>
          <div className="p-3 bg-slate-900 text-emerald-300 font-mono rounded-lg break-all text-xs select-all border border-slate-800">
            {credencialCreada?.credencial}
          </div>
        </ModalBody>
        <ModalFooter className="flex justify-end border-t border-border pt-3">
          <Button variant="primary" size="sm" onClick={() => setCredencialCreada(null)}>
            Entendido
          </Button>
        </ModalFooter>
      </Modal>

      {/* MODAL: CÓDIGO OTP GENERADO */}
      <Modal
        isOpen={Boolean(otpGenerado)}
        onClose={() => setOtpGenerado(null)}
        className="max-w-sm w-full"
      >
        <ModalHeader title="Código OTP presencial" onClose={() => setOtpGenerado(null)} />
        <ModalBody className="text-center space-y-3 pt-2 text-xs">
          <p className="text-slate-600">
            Teclee este código de 6 dígitos directamente en la estación física:
          </p>
          <div className="py-3 px-6 bg-emerald-50 border-2 border-emerald-400 rounded-xl inline-block text-3xl font-black font-mono tracking-widest text-emerald-800 shadow-xs">
            {otpGenerado?.codigo}
          </div>
          <p className="text-[11px] text-slate-500">
            Expira el:{' '}
            <strong>
              {otpGenerado?.expiraEn
                ? new Date(otpGenerado.expiraEn).toLocaleString('es-MX', {
                    dateStyle: 'short',
                    timeStyle: 'short',
                  })
                : '24 horas'}
            </strong>
          </p>
        </ModalBody>
        <ModalFooter className="flex justify-center border-t border-border pt-3">
          <Button variant="primary" size="sm" onClick={() => setOtpGenerado(null)}>
            Cerrar
          </Button>
        </ModalFooter>
      </Modal>

      {/* MODAL: REVOCAR TERMINAL */}
      <Modal
        isOpen={Boolean(terminalRevocar)}
        onClose={() => setTerminalRevocar(null)}
        className="max-w-md w-full"
      >
        <ModalHeader
          title={`Revocar ${terminalRevocar?.nombre}`}
          onClose={() => setTerminalRevocar(null)}
        />
        <form onSubmit={handleRevocar}>
          <ModalBody className="space-y-4 pt-1 text-xs">
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-800">
              <p className="font-bold">¿Confirma la revocación de esta estación?</p>
              <p className="mt-1">
                La terminal quedará bloqueada inmediatamente y no podrá capturar inspecciones hasta
                que sea re-vinculada.
              </p>
            </div>
          </ModalBody>
          <ModalFooter className="flex justify-end gap-2 border-t border-border pt-3">
            <Button variant="outline" size="sm" type="button" onClick={() => setTerminalRevocar(null)}>
              Cancelar
            </Button>
            <Button variant="danger" size="sm" type="submit" disabled={guardandoRevocar}>
              {guardandoRevocar ? 'Revocando...' : 'Confirmar revocación'}
            </Button>
          </ModalFooter>
        </form>
      </Modal>

      {/* MODAL: RESPALDO Y CONTINGENCIA OFFLINE (.mbcbak) */}
      <RespaldoOfflineModal
        isOpen={modalRespaldoAbierto}
        onClose={() => setModalRespaldoAbierto(false)}
      />
    </div>
  );
}
