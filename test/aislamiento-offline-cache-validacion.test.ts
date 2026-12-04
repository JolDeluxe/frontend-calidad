import { describe, it, expect, spyOn, afterEach } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { inspeccionesOfflineService } from '../src/features/inspecciones/services/inspecciones-offline.service';
import { idbDatabase, type ColaInspeccionStore } from '../src/lib/db/idb-database';
import { catalogoOfflineService } from '../src/features/catalogo-offline/services/catalogo-offline.service';
import { terminalStorage } from '../src/features/terminales/services/terminal-storage';
import { httpClient } from '../src/lib/api/http-client';

const spies: Array<{ mockRestore: () => void }> = [];

afterEach(() => {
  while (spies.length > 0) {
    spies.pop()!.mockRestore();
  }
});

function crearItemCola(overrides: Partial<ColaInspeccionStore>): ColaInspeccionStore {
  return {
    idLocalCliente: overrides.idLocalCliente ?? 'local-1',
    inspectorId: 10,
    inspectorNombre: 'Inspector Test',
    inspectorUsuario: 'insp_test',
    offlineToken: 'tok-abc',
    terminalId: overrides.terminalId as number,
    terminalNombre: overrides.terminalNombre ?? 'SIGMA',
    departamentoAuditoriaId: overrides.departamentoAuditoriaId ?? 2,
    fechaCapturaDispositivo: overrides.fechaCapturaDispositivo ?? '2026-12-03T12:00:00.000Z',
    estado: overrides.estado ?? 'PENDIENTE',
    intentos: 0,
    esContingencia: false,
    payloadHash: 'hash-1',
    creadoEn: '2026-12-03T12:00:00.000Z',
    actualizadoEn: '2026-12-03T12:00:00.000Z',
    payload: {
      lote: '38475',
      lista: '26L54',
      detalles: [
        {
          defectoId: 1,
          defectoClave: 1201,
          defectoNombre: 'Defecto Test',
          clasificacion: 'MAYOR',
          defDeptoId: 2,
          defDeptoNombre: 'PRELIMINARES',
          paresDefectuosos: 1,
        },
      ],
    },
  };
}

describe('Validación automatizada — Offline y Caché aislada por terminal', () => {
  describe('C. Offline — Capturas sin terminalId y aislamiento por terminal', () => {
    it('C1. obtenerFilasEnColaLocal oculta capturas sin terminalId y no mezcla terminales', async () => {
      const colaMock: ColaInspeccionStore[] = [
        crearItemCola({ idLocalCliente: 'sigma-1', terminalId: 2, terminalNombre: 'SIGMA', departamentoAuditoriaId: 2 }),
        crearItemCola({ idLocalCliente: 'pespunte-1', terminalId: 4, terminalNombre: 'PC-PESPUNTE-01', departamentoAuditoriaId: 2 }),
        crearItemCola({ idLocalCliente: 'sin-term-1', terminalId: undefined as any, departamentoAuditoriaId: 2 }),
      ];

      spies.push(spyOn(idbDatabase, 'getAvailable').mockReturnValue(true));
      spies.push(spyOn(idbDatabase, 'getAll').mockResolvedValue(colaMock as any));
      spies.push(spyOn(idbDatabase, 'get').mockResolvedValue(undefined));
      spies.push(spyOn(catalogoOfflineService, 'getDefectosLocales').mockResolvedValue([]));
      spies.push(spyOn(catalogoOfflineService, 'getLoteLocal').mockResolvedValue(undefined));

      // Al consultar terminalId = 2 (SIGMA), solo aparece sigma-1
      const filasSigma = await inspeccionesOfflineService.obtenerFilasEnColaLocal({
        terminalId: 2,
        departamentoAuditoriaId: 2,
      });
      expect(filasSigma.length).toBe(1);
      expect(filasSigma[0].idLocalCliente).toBe('sigma-1');

      // Al consultar terminalId = 4 (PC-PESPUNTE-01), solo aparece pespunte-1
      const filasPespunte = await inspeccionesOfflineService.obtenerFilasEnColaLocal({
        terminalId: 4,
        departamentoAuditoriaId: 2,
      });
      expect(filasPespunte.length).toBe(1);
      expect(filasPespunte[0].idLocalCliente).toBe('pespunte-1');

      // Sin terminalId en filtros, las capturas sin terminalId tampoco se muestran
      const filasSinFiltro = await inspeccionesOfflineService.obtenerFilasEnColaLocal({
        departamentoAuditoriaId: 2,
      });
      expect(filasSinFiltro.some((f) => f.idLocalCliente === 'sin-term-1')).toBe(false);
    });

    it('C2. sincronizarCola NO sincroniza ni elimina capturas sin terminalId', async () => {
      const itemHuerfano = crearItemCola({
        idLocalCliente: 'huerfana-sin-term',
        terminalId: undefined as any,
        estado: 'PENDIENTE',
      });
      const colaMock: ColaInspeccionStore[] = [itemHuerfano];

      spies.push(spyOn(terminalStorage, 'getCredential').mockReturnValue('cred-valida'));
      spies.push(spyOn(idbDatabase, 'getAvailable').mockReturnValue(true));
      spies.push(spyOn(idbDatabase, 'getAll').mockResolvedValue(colaMock as any));
      const spyPut = spyOn(idbDatabase, 'put').mockResolvedValue(undefined as any);
      const spyDelete = spyOn(idbDatabase, 'delete').mockResolvedValue(undefined as any);
      const spyPost = spyOn(httpClient, 'post').mockResolvedValue({ data: { resultados: [] } } as any);
      spies.push(spyPut, spyDelete, spyPost);

      const res = await inspeccionesOfflineService.sincronizarCola({ forceIgnoreBackoff: true });

      expect(res.sincronizadas).toBe(0);
      // 1. No se envía a /inspecciones/sync
      expect(spyPost).not.toHaveBeenCalled();
      // 2. No se modifica en cola_inspecciones (se permite sync_locks)
      const putsEnCola = spyPut.mock.calls.filter((call) => call[0] === 'cola_inspecciones');
      expect(putsEnCola.length).toBe(0);
      // 3. No se elimina de cola_inspecciones
      const deletesEnCola = spyDelete.mock.calls.filter((call) => call[0] === 'cola_inspecciones');
      expect(deletesEnCola.length).toBe(0);
      // 4. Permanece intacta en cola_inspecciones
      expect(colaMock.length).toBe(1);
      expect(colaMock[0]).toEqual(itemHuerfano);
      expect(colaMock[0].estado).toBe('PENDIENTE');
      expect(colaMock[0].terminalId).toBeUndefined();
    });
  });

  describe('D. Caché y condiciones de carrera en inspecciones-page.tsx', () => {
    it('D1. leerCacheFilasServidor y guardarCacheFilasServidor no tienen fallbacks cruzados a global ni a depto 6', () => {
      const src = readFileSync(
        resolve(import.meta.dir, '../src/features/inspecciones/pages/inspecciones-page.tsx'),
        'utf-8',
      );
      expect(src).not.toContain('keyGlobal');
      expect(src).not.toContain('keyMontado');
      expect(src).not.toContain(`${'${CACHE_FILAS_KEY_PREFIX}'}global_`);
      expect(src).toContain('const requestSeqRef = useRef<number>(0);');
      expect(src).toContain('if (reqSeq !== requestSeqRef.current) return;');
    });
  });
});
