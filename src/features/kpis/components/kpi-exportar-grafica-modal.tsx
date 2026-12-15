import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Modal, ModalBody, ModalFooter, ModalHeader } from '@/components/ui/modal';

interface BotonExportarGraficaProps {
  onClick: () => void;
  title?: string;
}

export function BotonExportarGrafica({
  onClick,
  title = 'Exportar gráfica a PDF',
}: BotonExportarGraficaProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={title}
      title={title}
      className="print:hidden inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-marca-primario focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300 transition-colors cursor-pointer"
    >
      <Icon name="download" size="16px" weight={500} />
    </button>
  );
}

interface KpiExportarGraficaModalProps {
  isOpen: boolean;
  onClose: () => void;
  encabezadoIzquierda: string;
  tituloGrafica: string;
  semanaIso: number;
  anioIso: number;
  children: ReactNode | ((esImpresion: boolean) => ReactNode);
}

export function KpiExportarGraficaModal({
  isOpen,
  onClose,
  encabezadoIzquierda,
  tituloGrafica,
  semanaIso,
  anioIso,
  children,
}: KpiExportarGraficaModalProps) {
  const [imprimiendo, setImprimiendo] = useState(false);

  const handleExportarPdf = () => {
    setImprimiendo(true);
    setTimeout(() => {
      window.dispatchEvent(new Event('resize'));
      setTimeout(() => {
        window.print();
        setImprimiendo(false);
      }, 450);
    }, 350);
  };

  const renderHoja = (esImpresion: boolean) => (
    <article
      className={
        esImpresion
          ? 'w-[265mm] h-[198mm] bg-white p-3 flex flex-col justify-between overflow-hidden box-border'
          : 'w-full aspect-[279.4/215.9] max-h-[68vh] bg-white border border-slate-200 rounded-xl p-3.5 sm:p-4 flex flex-col justify-between shadow-sm overflow-hidden'
      }
    >
      <header className="grid grid-cols-3 items-center gap-2 border-b border-slate-200 pb-2 shrink-0">
        <h2 className="text-base sm:text-lg font-black uppercase tracking-tight text-slate-900 justify-self-start truncate max-w-full">
          {encabezadoIzquierda}
        </h2>
        <div className="flex justify-center">
          <img
            src="/img/01_Cuadra.png"
            alt="Cuadra"
            className="h-6 sm:h-7 w-auto object-contain"
          />
        </div>
        <span className="justify-self-end text-sm sm:text-base font-black uppercase tracking-tight text-slate-700 whitespace-nowrap">
          SEMANA {semanaIso} · {anioIso}
        </span>
      </header>

      <div className="pt-2 pb-1 shrink-0">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
          {tituloGrafica}
        </h3>
      </div>

      <div className="flex-1 min-h-0 w-full flex flex-col">
        {typeof children === 'function' ? children(esImpresion) : children}
      </div>
    </article>
  );

  return (
    <>
      <Modal isOpen={isOpen} onClose={onClose} size="5xl">
        <ModalHeader
          title={`Exportar PDF · ${encabezadoIzquierda} · ${tituloGrafica}`}
          onClose={onClose}
        />
        <ModalBody className="bg-slate-100/80 p-3 sm:p-4">
          {renderHoja(false)}
        </ModalBody>
        <ModalFooter>
          <Button variant="cancelar" onClick={onClose} disabled={imprimiendo}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            onClick={handleExportarPdf}
            disabled={imprimiendo}
            className="inline-flex items-center gap-1.5"
          >
            <Icon name="download" size="xs" />
            <span>{imprimiendo ? 'Preparando PDF...' : 'Exportar PDF'}</span>
          </Button>
        </ModalFooter>
      </Modal>

      {imprimiendo &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            id="kpi-single-chart-print"
            style={{
              position: 'fixed',
              left: '-9999px',
              top: 0,
              width: '265mm',
              height: '198mm',
              background: '#ffffff',
            }}
          >
            <style>{`
              @media print {
                body > *:not(#kpi-single-chart-print) { display: none !important; }
                #kpi-single-chart-print {
                  position: static !important;
                  left: auto !important;
                  top: auto !important;
                  width: 265mm !important;
                  height: 198mm !important;
                  display: block !important;
                }
              }
            `}</style>
            {renderHoja(true)}
          </div>,
          document.body
        )}
    </>
  );
}
