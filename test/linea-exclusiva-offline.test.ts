import { describe, expect, test, spyOn } from "bun:test";
import {
  esDefectoCompatibleConLinea,
  mensajeIncompatibilidadLinea,
  normalizarLineaExclusiva,
} from "../src/features/defectos/utils/linea-exclusiva.utils";
import { catalogoOfflineService } from "../src/features/catalogo-offline/services/catalogo-offline.service";
import { inspeccionesOfflineService } from "../src/features/inspecciones/services/inspecciones-offline.service";
import { idbDatabase, type DefectoOfflineStore } from "../src/lib/db/idb-database";

describe("Frontend Offline — Exclusividad de línea L1/L2", () => {
  test("helpers normalizan línea y validan compatibilidad de defectos compartidos y exclusivos", () => {
    expect(normalizarLineaExclusiva("L1")).toBe("L1");
    expect(normalizarLineaExclusiva("Línea 2")).toBe("L2");
    expect(normalizarLineaExclusiva("L3")).toBeNull();
    expect(normalizarLineaExclusiva("")).toBeNull();

    expect(esDefectoCompatibleConLinea(null, "L1")).toBe(true);
    expect(esDefectoCompatibleConLinea(null, "L2")).toBe(true);
    expect(esDefectoCompatibleConLinea("L1", "L1")).toBe(true);
    expect(esDefectoCompatibleConLinea("L1", "L2")).toBe(false);
    expect(esDefectoCompatibleConLinea("L2", "L2")).toBe(true);
    expect(esDefectoCompatibleConLinea("L2", "L1")).toBe(false);
    expect(esDefectoCompatibleConLinea("L2", null)).toBe(true);
    expect(mensajeIncompatibilidadLinea("L1", "L2")).toContain("exclusivo de L1");
  });

  test("validarDefectoLocalParaCaptura y encolarCaptura rechazan defectos exclusivos de otra línea offline", async () => {
    const storeDefectosFake: DefectoOfflineStore[] = [
      {
        id: 1,
        clave: 1700,
        defecto: "Compartido",
        clasificacion: "MENOR",
        departamentoId: 6,
        lineaExclusiva: null,
        etapaId: 6,
        etapasPermitidasIds: [6],
        activo: true,
        permitidoEnEtapa: true,
      },
      {
        id: 2,
        clave: 1739,
        defecto: "Mal desbasurado o sin desbasurar",
        clasificacion: "MAYOR",
        departamentoId: 6,
        lineaExclusiva: "L1",
        etapaId: 6,
        etapasPermitidasIds: [6],
        activo: true,
        permitidoEnEtapa: true,
      },
      {
        id: 3,
        clave: 1740,
        defecto: "Mal entaconado",
        clasificacion: "CRITICO",
        departamentoId: 6,
        lineaExclusiva: "L2",
        etapaId: 6,
        etapasPermitidasIds: [6],
        activo: true,
        permitidoEnEtapa: true,
      },
    ];

    const spyAvail = spyOn(idbDatabase, "getAvailable").mockReturnValue(true);
    const spyGetAll = spyOn(idbDatabase, "getAll").mockImplementation(async (store: string) => {
      if (store === "cat_defectos") return storeDefectosFake as any;
      return [];
    });
    const spyGet = spyOn(idbDatabase, "get").mockImplementation(async (store: string, key: any) => {
      if (store === "meta_sincronizacion" && key === "defectos_etapa_id") {
        return { clave: "defectos_etapa_id", valor: 6 } as any;
      }
      if (store === "meta_sincronizacion" && key === "max_observed_timestamp_ms") {
        return { clave: "max_observed_timestamp_ms", valor: Date.now() } as any;
      }
      if (store === "terminal_profile") {
        return {
          id: "local",
          terminalId: 99,
          nombre: "PC-ACABADO",
          departamentoId: 6,
          departamentoCodigo: "ACABADO",
          departamentoNombre: "ACABADO",
          numeroLineas: 2,
          guardadoEn: new Date().toISOString(),
        } as any;
      }
      if (store === "sesion_offline") {
        return {
          id: "activa",
          inspectorId: 10,
          usuario: "insp",
          nombre: "Inspector",
          offlineToken: "tok",
          expiraEn: Math.floor(Date.now() / 1000) + 3600,
          vigenciaSegundos: 3600,
          guardadoEn: new Date().toISOString(),
        } as any;
      }
      return undefined;
    });
    const spyPut = spyOn(idbDatabase, "put").mockResolvedValue(undefined as any);
    const spyByIndex = spyOn(idbDatabase, "getAllByIndex").mockImplementation(async (store: string) => {
      if (store === "cat_lotes") {
        return [{
          id: 50,
          listaLote: "[L]99L1",
          lote: "L1",
          lista: "99",
          idProducto: "P1",
          modelo: "M1",
          cantidad: 20,
          horma: "H1",
          cliente: "C1",
          actualizadoEn: new Date().toISOString(),
        }] as any;
      }
      return [];
    });

    try {
      const compOk = await catalogoOfflineService.validarDefectoLocalParaCaptura(1700, 6, "L1");
      expect(compOk.estado).toBe("VALIDO");

      const l1Ok = await catalogoOfflineService.validarDefectoLocalParaCaptura(1739, 6, "L1");
      expect(l1Ok.estado).toBe("VALIDO");

      const l1RechazaL2 = await catalogoOfflineService.validarDefectoLocalParaCaptura(1740, 6, "L1");
      expect(l1RechazaL2.estado).toBe("NO_PERMITIDO_LINEA");

      const l2Ok = await catalogoOfflineService.validarDefectoLocalParaCaptura(1740, 6, "L2");
      expect(l2Ok.estado).toBe("VALIDO");

      const l2RechazaL1 = await catalogoOfflineService.validarDefectoLocalParaCaptura(1739, 6, "L2");
      expect(l2RechazaL1.estado).toBe("NO_PERMITIDO_LINEA");

      await expect(
        inspeccionesOfflineService.encolarCaptura({
          inspector: { id: 10, usuario: "insp", nombre: "Inspector" },
          payload: {
            lote: "L1",
            lista: "99",
            loteId: 50,
            lineaTexto: "L1",
            detalles: [{ defectoId: 3, defDeptoId: 6, paresDefectuosos: 1 }],
          },
        }),
      ).rejects.toThrow(/exclusivo de L2/i);
    } finally {
      spyAvail.mockRestore();
      spyGetAll.mockRestore();
      spyGet.mockRestore();
      spyPut.mockRestore();
      spyByIndex.mockRestore();
    }
  });
});
