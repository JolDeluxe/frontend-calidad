import { describe, expect, it } from 'bun:test';
import { httpClient } from '../src/lib/api/http-client';
import { kpisApi } from '../src/features/kpis/api/kpis-api';
import type {
  KpiAnalisisCruceItem,
  KpiAnalisisDefectoItem,
  KpiAnalisisModeloItem,
  KpiFichaDepartamento,
} from '../src/features/kpis/types/kpis.types';
import {
  construirResumenGeneralPorDepartamento,
  construirTop10DefectosConTop3Modelos,
  construirTop10ModelosConTop3Defectos,
  construirUrlRegistroDesdeIncidencia,
  filtrarModelosAnalisis,
  formatearFechaDetalleAnalisis,
  obtenerDefectosPorModelo,
  obtenerModelosPorDefecto,
  obtenerSubfichasLineaDepto,
  resolverAmbitoDesdeKpis,
} from '../src/features/kpis/utils/analisis-modelos.utils';

const MOCK_DEFECTOS: KpiAnalisisDefectoItem[] = [
  {
    defectoId: 10,
    clave: 1409,
    defecto: 'Cubre cierre mal colocada',
    clasificacion: 'MAYOR',
    paresDefectuosos: 20,
    incidencias: 7,
    participacionPct: 66.67,
    modelosAfectados: 3,
    modeloPrincipal: {
      modeloKey: '4Q18RS::CONCENTRADO',
      modelo: '4Q18RS',
      esConcentradoSinLote: true,
      pares: 12,
    },
  },
  {
    defectoId: 20,
    clave: 1101,
    defecto: 'Piel con falla zona A',
    clasificacion: 'CRITICO',
    paresDefectuosos: 10,
    incidencias: 4,
    participacionPct: 33.33,
    modelosAfectados: 1,
    modeloPrincipal: {
      modeloKey: '3Z3GTC',
      modelo: '3Z3GTC',
      esConcentradoSinLote: false,
      pares: 10,
    },
  },
];

const MOCK_MODELOS: KpiAnalisisModeloItem[] = [
  {
    modeloKey: '3Z3GTC',
    modelo: '3Z3GTC',
    descripcion: 'BOTA DE RES TORO CUELLO CAFE',
    variantesDescripcion: 2,
    esConcentradoSinLote: false,
    etiquetaEspecial: null,
    paresDefectuosos: 15,
    incidencias: 6,
    tiposDefectos: 2,
    participacionPct: 50,
    defectoPrincipal: { defectoId: 20, clave: 1101, defecto: 'Piel con falla zona A', pares: 10 },
  },
  {
    modeloKey: '4Q18RS::CONCENTRADO',
    modelo: '4Q18RS',
    descripcion: null,
    variantesDescripcion: 0,
    esConcentradoSinLote: true,
    etiquetaEspecial: 'Concentrado sin lote',
    paresDefectuosos: 12,
    incidencias: 4,
    tiposDefectos: 1,
    participacionPct: 40,
    defectoPrincipal: { defectoId: 10, clave: 1409, defecto: 'Cubre cierre mal colocada', pares: 12 },
  },
  {
    modeloKey: '4Q18RS',
    modelo: '4Q18RS',
    descripcion: 'BOTA VAQUERA RES NEGRO',
    variantesDescripcion: 1,
    esConcentradoSinLote: false,
    etiquetaEspecial: null,
    paresDefectuosos: 3,
    incidencias: 1,
    tiposDefectos: 1,
    participacionPct: 10,
    defectoPrincipal: { defectoId: 10, clave: 1409, defecto: 'Cubre cierre mal colocada', pares: 3 },
  },
];

const MOCK_CRUCES: KpiAnalisisCruceItem[] = [
  {
    defectoId: 10,
    defectoClave: 1409,
    defectoNombre: 'Cubre cierre mal colocada',
    modeloKey: '4Q18RS::CONCENTRADO',
    modelo: '4Q18RS',
    esConcentradoSinLote: true,
    paresDefectuosos: 12,
    incidencias: 4,
    participacionPct: 40,
  },
  {
    defectoId: 10,
    defectoClave: 1409,
    defectoNombre: 'Cubre cierre mal colocada',
    modeloKey: '3Z3GTC',
    modelo: '3Z3GTC',
    esConcentradoSinLote: false,
    paresDefectuosos: 5,
    incidencias: 2,
    participacionPct: 16.67,
  },
  {
    defectoId: 10,
    defectoClave: 1409,
    defectoNombre: 'Cubre cierre mal colocada',
    modeloKey: '4Q18RS',
    modelo: '4Q18RS',
    esConcentradoSinLote: false,
    paresDefectuosos: 3,
    incidencias: 1,
    participacionPct: 10,
  },
  {
    defectoId: 20,
    defectoClave: 1101,
    defectoNombre: 'Piel con falla zona A',
    modeloKey: '3Z3GTC',
    modelo: '3Z3GTC',
    esConcentradoSinLote: false,
    paresDefectuosos: 10,
    incidencias: 4,
    participacionPct: 33.33,
  },
];

describe('Etapa 2 Frontend — Análisis Defectos × Modelos (KPIs)', () => {
  it('1. Resuelve correctamente ámbito para GENERAL, departamentos, SIGMA y ACABADO L1/L2', () => {
    expect(resolverAmbitoDesdeKpis('TODOS')).toBe('GENERAL');
    expect(resolverAmbitoDesdeKpis('')).toBe('GENERAL');
    expect(resolverAmbitoDesdeKpis('1')).toBe('DEPTO:1');
    expect(resolverAmbitoDesdeKpis('GRP:SIGMA')).toBe('GRP:SIGMA');
    expect(resolverAmbitoDesdeKpis('6', 'GENERAL')).toBe('DEPTO:6');
    expect(resolverAmbitoDesdeKpis('6', 'L1')).toBe('DEPTO:6:L1');
    expect(resolverAmbitoDesdeKpis('6', 'L2')).toBe('DEPTO:6:L2');

    const fichasMock = [
      { fichaId: 'DEPTO:6', departamentoId: 6, nombre: 'ACABADO', esAcabadoPorLinea: false },
      { fichaId: 'DEPTO:6:L1', departamentoId: 6, nombre: 'ACABADO — LÍNEA 1', esAcabadoPorLinea: true },
      { fichaId: 'DEPTO:6:L2', departamentoId: 6, nombre: 'ACABADO — LÍNEA 2', esAcabadoPorLinea: true },
      { fichaId: 'GRP:SIGMA', departamentoId: null, nombre: 'SIGMA', esAcabadoPorLinea: false },
    ] as unknown as KpiFichaDepartamento[];

    expect(obtenerSubfichasLineaDepto('6', fichasMock).map((s) => s.codigo)).toEqual(['L1', 'L2']);
    expect(obtenerSubfichasLineaDepto('TODOS', fichasMock)).toEqual([]);
    expect(obtenerSubfichasLineaDepto('GRP:SIGMA', fichasMock)).toEqual([]);
  });

  it('2. Perspectiva A: obtiene modelos afectados por defecto sin confundir 4Q18RS físico con Concentrado sin lote', () => {
    const modelosDef10 = obtenerModelosPorDefecto(MOCK_CRUCES, MOCK_MODELOS, 10, 20);
    expect(modelosDef10.map((m) => m.modeloKey)).toEqual([
      '4Q18RS::CONCENTRADO',
      '3Z3GTC',
      '4Q18RS',
    ]);
    expect(modelosDef10[0].esConcentradoSinLote).toBe(true);
    expect(modelosDef10[0].etiquetaEspecial).toBe('Concentrado sin lote');
    expect(modelosDef10[0].participacionEnDefectoPct).toBe(60);

    expect(modelosDef10[2].esConcentradoSinLote).toBe(false);
    expect(modelosDef10[2].descripcion).toBe('BOTA VAQUERA RES NEGRO');
    expect(modelosDef10[2].participacionEnDefectoPct).toBe(15);
  });

  it('3. Perspectiva B: obtiene defectos por modelo separados estrictamente por modeloKey', () => {
    const defectos3Z = obtenerDefectosPorModelo(MOCK_CRUCES, MOCK_DEFECTOS, '3Z3GTC', 15);
    expect(defectos3Z.map((d) => d.defectoId)).toEqual([20, 10]);
    expect(defectos3Z[0].clasificacion).toBe('CRITICO');
    expect(defectos3Z[0].participacionEnModeloPct).toBe(66.67);
    expect(defectos3Z[1].participacionEnModeloPct).toBe(33.33);

    const defectosConcentrado = obtenerDefectosPorModelo(
      MOCK_CRUCES,
      MOCK_DEFECTOS,
      '4Q18RS::CONCENTRADO',
      12,
    );
    expect(defectosConcentrado).toHaveLength(1);
    expect(defectosConcentrado[0].paresDefectuosos).toBe(12);

    const defectosFisico4Q = obtenerDefectosPorModelo(MOCK_CRUCES, MOCK_DEFECTOS, '4Q18RS', 3);
    expect(defectosFisico4Q).toHaveLength(1);
    expect(defectosFisico4Q[0].paresDefectuosos).toBe(3);
  });

  it('4. Perspectiva B: limita a Top 10 por defecto, permite Ver todos y busca fuera del Top 10', () => {
    const quinceModelos: KpiAnalisisModeloItem[] = Array.from({ length: 15 }, (_, idx) => ({
      modeloKey: `MOD-${String(idx + 1).padStart(2, '0')}`,
      modelo: `MOD-${String(idx + 1).padStart(2, '0')}`,
      descripcion: idx === 13 ? 'BOTIN AVESTRUZ ESPECIAL' : `DESCRIPCION ${idx + 1}`,
      variantesDescripcion: 1,
      esConcentradoSinLote: false,
      etiquetaEspecial: null,
      paresDefectuosos: 30 - idx,
      incidencias: 2,
      tiposDefectos: 1,
      participacionPct: 5,
      defectoPrincipal: null,
    }));

    const top10 = filtrarModelosAnalisis(quinceModelos, '', false, 10);
    expect(top10.visibles).toHaveLength(10);
    expect(top10.totalFiltrados).toBe(15);
    expect(top10.hayMasOcultos).toBe(true);

    const todos = filtrarModelosAnalisis(quinceModelos, '', true, 10);
    expect(todos.visibles).toHaveLength(15);
    expect(todos.hayMasOcultos).toBe(false);

    const busqueda = filtrarModelosAnalisis(quinceModelos, 'avestruz', false, 10);
    expect(busqueda.visibles).toHaveLength(1);
    expect(busqueda.visibles[0].modelo).toBe('MOD-14');
    expect(busqueda.hayMasOcultos).toBe(false);
  });

  it('5. Perspectiva D: formatea fechas respetando LEGACY (sin hora artificial) y WEB (hora México)', () => {
    const legacyFmt = formatearFechaDetalleAnalisis('2026-12-15T12:00:00.000Z', 'LEGACY');
    expect(legacyFmt).toBe('15/12/2026');
    expect(legacyFmt).not.toContain('06:00');

    // 2026-12-16T05:30:00Z = 15/12/2026 23:30 en America/Mexico_City (UTC-6)
    const webFmt = formatearFechaDetalleAnalisis('2026-12-16T05:30:00.000Z', 'WEB');
    expect(webFmt).toContain('15/12/2026');
    expect(webFmt).toMatch(/11:30|23:30/);
  });

  it('6. Perspectiva D: construye enlace a /registro preservando semana de calidad y término de búsqueda', () => {
    const urlConLote = construirUrlRegistroDesdeIncidencia(
      { lote: '43107', folio: '10638', modelo: '3Z3GTC', esConcentradoSinLote: false },
      { anioIso: 2026, semanaIso: 50 },
    );
    expect(urlConLote).toBe('/registro?periodo=semana&semanaIso=2026-W50&anioIso=2026&semana=50&q=43107');

    const urlConcentrado = construirUrlRegistroDesdeIncidencia(
      { lote: null, folio: 'ADO-900', modelo: '4Q18RS', esConcentradoSinLote: true },
      { anioIso: 2026, semanaIso: 50 },
    );
    expect(urlConcentrado).toBe('/registro?periodo=semana&semanaIso=2026-W50&anioIso=2026&semana=50&q=ADO-900');
  });

  it('7. Cliente API serializa exactamente los parámetros de análisis y detalle paginado', async () => {
    const originalGet = httpClient.get;
    const urlsLlamadas: string[] = [];

    (httpClient as unknown as { get: (url: string) => Promise<{ success: boolean; data: unknown }> }).get =
      async (url: string) => {
        urlsLlamadas.push(url);
        return { success: true, data: {} };
      };

    try {
      await kpisApi.getAnalisisModelos({
        anioIso: 2026,
        semanaIso: 50,
        ambito: 'GRP:SIGMA',
        incluirConcentradoSinLote: false,
        modo: 'completo',
      });

      await kpisApi.getAnalisisModelosDetalle({
        anioIso: 2026,
        semanaIso: 50,
        ambito: 'DEPTO:6:L1',
        defectoId: 10,
        modelo: '4Q18RS',
        soloConcentradoSinLote: true,
        incluirConcentradoSinLote: true,
        page: 2,
        limit: 25,
      });

      expect(urlsLlamadas[0]).toBe(
        '/kpis/analisis-modelos?anioIso=2026&semanaIso=50&ambito=GRP%3ASIGMA&incluirConcentradoSinLote=false&modo=completo',
      );
      expect(urlsLlamadas[1]).toBe(
        '/kpis/analisis-modelos/detalle?anioIso=2026&semanaIso=50&ambito=DEPTO%3A6%3AL1&defectoId=10&modelo=4Q18RS&soloConcentradoSinLote=true&incluirConcentradoSinLote=true&page=2&limit=25',
      );
    } finally {
      (httpClient as unknown as { get: typeof originalGet }).get = originalGet;
    }
  });

  it('8. Vista GENERAL: construye resumen por departamento sin duplicar SIGMA ni ACABADO L1/L2 y calcula porcentajes exactos', () => {
    const fichasMock = [
      {
        fichaId: 'DEPTO:1',
        departamentoId: 1,
        nombre: 'CORTE',
        esAcabadoPorLinea: false,
        esAgrupacion: false,
        kpis: { defectosTotales: 100 },
        topDefectosSemana: [
          { clave: 1101, defecto: 'Defecto B', clasificacion: 'MAYOR', totalPares: 20 },
          { clave: 1102, defecto: 'Defecto A', clasificacion: 'CRITICO', totalPares: 50 },
          { clave: 1103, defecto: 'Defecto C', clasificacion: 'MENOR', totalPares: 18 },
          { clave: 1104, defecto: 'Defecto D', clasificacion: 'MENOR', totalPares: 12 },
        ],
      },
      {
        fichaId: 'DEPTO:5',
        departamentoId: 5,
        nombre: 'MONTADO',
        esAcabadoPorLinea: false,
        esAgrupacion: false,
        kpis: { defectosTotales: 300 },
        topDefectosSemana: [
          { clave: 1501, defecto: 'Sin escuadra', clasificacion: 'MAYOR', totalPares: 180 },
        ],
      },
      {
        fichaId: 'DEPTO:2',
        departamentoId: 2,
        nombre: 'PRELIMINARES',
        esAcabadoPorLinea: false,
        esAgrupacion: false,
        kpis: { defectosTotales: 0 },
        topDefectosSemana: [],
      },
      // Deben excluirse para evitar duplicación
      {
        fichaId: 'GRP:SIGMA',
        departamentoId: null,
        nombre: 'SIGMA',
        esAcabadoPorLinea: false,
        esAgrupacion: true,
        kpis: { defectosTotales: 50 },
        topDefectosSemana: [],
      },
      {
        fichaId: 'DEPTO:6:L1',
        departamentoId: 6,
        nombre: 'ACABADO — Línea 1',
        esAcabadoPorLinea: true,
        esAgrupacion: false,
        kpis: { defectosTotales: 40 },
        topDefectosSemana: [],
      },
    ] as unknown as KpiFichaDepartamento[];

    const res = construirResumenGeneralPorDepartamento(fichasMock);
    expect(res.totalGeneralPares).toBe(400);
    expect(res.departamentos.map((d) => d.nombre)).toEqual(['MONTADO', 'CORTE', 'PRELIMINARES']);
    expect(res.departamentos[0].porcentajeGeneral).toBe(75);
    expect(res.departamentos[1].porcentajeGeneral).toBe(25);
    expect(res.departamentos[2].porcentajeGeneral).toBe(0);

    // Top 3 ordenado por totalPares DESC sin perder orden
    expect(res.departamentos[1].top3Defectos).toEqual([
      { defecto: 'Defecto A', totalPares: 50 },
      { defecto: 'Defecto B', totalPares: 20 },
      { defecto: 'Defecto C', totalPares: 18 },
    ]);

    // Semana vacía sin NaN
    const vacio = construirResumenGeneralPorDepartamento([
      { ...fichasMock[2] } as unknown as KpiFichaDepartamento,
    ]);
    expect(vacio.totalGeneralPares).toBe(0);
    expect(vacio.departamentos[0].porcentajeGeneral).toBe(0);
  });

  it('9. Hojas PDF de Análisis: construye Top 10 Defectos con Top 3 Modelos y Top 10 Modelos con Top 3 Defectos usando pares reales', () => {
    const hojaDefectos = construirTop10DefectosConTop3Modelos({
      defectos: MOCK_DEFECTOS,
      modelos: MOCK_MODELOS,
      cruces: MOCK_CRUCES,
    });
    expect(hojaDefectos).toHaveLength(2);
    expect(hojaDefectos[0].defecto).toBe('Cubre cierre mal colocada');
    expect(hojaDefectos[0].paresDefectuosos).toBe(20);
    expect(hojaDefectos[0].top3Modelos.map((m) => [m.modeloKey, m.paresDefectuosos])).toEqual([
      ['4Q18RS::CONCENTRADO', 12],
      ['3Z3GTC', 5],
      ['4Q18RS', 3],
    ]);
    expect(hojaDefectos[0].top3Modelos[1].descripcion).toBe('BOTA DE RES TORO CUELLO CAFE');

    const hojaModelos = construirTop10ModelosConTop3Defectos({
      defectos: MOCK_DEFECTOS,
      modelos: MOCK_MODELOS,
      cruces: MOCK_CRUCES,
    });
    expect(hojaModelos).toHaveLength(3);
    expect(hojaModelos[0].modelo).toBe('3Z3GTC');
    expect(hojaModelos[0].paresDefectuosos).toBe(15);
    expect(hojaModelos[0].top3Defectos.map((d) => [d.defectoNombre, d.paresDefectuosos])).toEqual([
      ['Piel con falla zona A', 10],
      ['Cubre cierre mal colocada', 5],
    ]);
  });
});
