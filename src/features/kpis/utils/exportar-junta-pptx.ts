import PptxGenJS from 'pptxgenjs';
import type { KpiFichaDepartamento, KpisReporteResponse } from '../types/kpis.types';

interface ImagenGrafica {
  dataUrl: string;
  width: number;
  height: number;
}

const FONT = 'Arial';
const COLOR_NAVY = '1E4F9C';
const COLOR_GREEN = '16803C';
const COLOR_RED = 'C62828';
const COLOR_SLATE_900 = '0F172A';
const COLOR_SLATE_700 = '334155';
const COLOR_SLATE_500 = '64748B';
const COLOR_SLATE_200 = 'E2E8F0';
const COLOR_SLATE_50 = 'F8FAFC';

async function capturarSvgGrafica(
  raiz: HTMLElement,
  slideId: string,
  chartKey: string,
  fondoHex = '#ffffff',
): Promise<ImagenGrafica | null> {
  const slideEl = raiz.querySelector<HTMLElement>(`[data-pptx-slide="${slideId}"]`);
  const contEl = slideEl?.querySelector<HTMLElement>(`[data-pptx-chart="${chartKey}"]`);
  const svgs = Array.from(
    contEl?.querySelectorAll<SVGSVGElement>('svg.recharts-surface') ??
      contEl?.querySelectorAll<SVGSVGElement>('svg') ??
      [],
  );
  // Elegir el SVG más grande (evita capturar íconos 14x14 de <Legend>)
  const svgEl = svgs.sort((a, b) => {
    const ra = a.getBoundingClientRect();
    const rb = b.getBoundingClientRect();
    return rb.width * rb.height - ra.width * ra.height;
  })[0];
  if (!svgEl) return null;

  const rect = svgEl.getBoundingClientRect();
  const width = Math.max(Math.round(rect.width), Number(svgEl.getAttribute('width')) || 440);
  const height = Math.max(Math.round(rect.height), Number(svgEl.getAttribute('height')) || 220);

  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  clone.style.fontFamily = 'Arial, Helvetica, sans-serif';

  const xml = new XMLSerializer().serializeToString(clone);
  const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = (err) => reject(err);
      image.src = url;
    });

    const scale = 3;
    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = fondoHex;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);

    return {
      dataUrl: canvas.toDataURL('image/png'),
      width,
      height,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function agregarEncabezadoSlide(
  slide: PptxGenJS.Slide,
  pptx: PptxGenJS,
  titulo: string,
  subtitulo: string | null,
  semanaTexto: string,
) {
  slide.addText(titulo.toUpperCase(), {
    x: 0.45,
    y: 0.28,
    w: 8.6,
    h: 0.42,
    fontFace: FONT,
    fontSize: 20,
    bold: true,
    color: COLOR_SLATE_900,
    margin: 0,
  });

  if (subtitulo) {
    slide.addText(subtitulo, {
      x: 0.45,
      y: 0.68,
      w: 8.6,
      h: 0.24,
      fontFace: FONT,
      fontSize: 10,
      color: COLOR_SLATE_500,
      margin: 0,
    });
  }

  slide.addText(semanaTexto.toUpperCase(), {
    x: 9.1,
    y: 0.28,
    w: 3.78,
    h: 0.42,
    align: 'right',
    fontFace: FONT,
    fontSize: 18,
    bold: true,
    color: COLOR_SLATE_700,
    margin: 0,
  });

  slide.addShape(pptx.ShapeType.line, {
    x: 0.45,
    y: subtitulo ? 0.96 : 0.78,
    w: 12.43,
    h: 0,
    line: { color: COLOR_SLATE_200, width: 1 },
  });
}

function agregarImagenContenida(
  slide: PptxGenJS.Slide,
  img: ImagenGrafica | null,
  box: { x: number; y: number; w: number; h: number },
) {
  if (!img) return;
  const ratioImg = img.width / img.height;
  const ratioBox = box.w / box.h;
  let w = box.w;
  let h = box.h;
  if (ratioImg > ratioBox) {
    h = box.w / ratioImg;
  } else {
    w = box.h * ratioImg;
  }
  const x = box.x + (box.w - w) / 2;
  const y = box.y + (box.h - h) / 2;
  slide.addImage({ data: img.dataUrl, x, y, w, h });
}

function agregarCardSimple(
  slide: PptxGenJS.Slide,
  pptx: PptxGenJS,
  opts: {
    x: number;
    y: number;
    w: number;
    h: number;
    etiqueta: string;
    valor: string;
    subvalor?: string;
    bg?: string;
    borde?: string;
    colorEtiqueta?: string;
    colorValor?: string;
  },
) {
  slide.addShape(pptx.ShapeType.roundRect, {
    x: opts.x,
    y: opts.y,
    w: opts.w,
    h: opts.h,
    rectRadius: 0.08,
    fill: { color: opts.bg ?? COLOR_SLATE_50 },
    line: { color: opts.borde ?? COLOR_SLATE_200, width: 1 },
  });
  slide.addText(opts.etiqueta.toUpperCase(), {
    x: opts.x + 0.14,
    y: opts.y + 0.09,
    w: opts.w - 0.28,
    h: 0.22,
    fontFace: FONT,
    fontSize: 8.5,
    bold: true,
    color: opts.colorEtiqueta ?? COLOR_SLATE_500,
    margin: 0,
  });
  slide.addText(opts.valor, {
    x: opts.x + 0.14,
    y: opts.y + 0.34,
    w: opts.w - 0.28,
    h: 0.4,
    fontFace: FONT,
    fontSize: 20,
    bold: true,
    color: opts.colorValor ?? COLOR_SLATE_900,
    margin: 0,
  });
  if (opts.subvalor) {
    slide.addText(opts.subvalor, {
      x: opts.x + 0.14,
      y: opts.y + opts.h - 0.25,
      w: opts.w - 0.28,
      h: 0.2,
      align: 'right',
      fontFace: FONT,
      fontSize: 8.5,
      color: COLOR_SLATE_500,
      margin: 0,
    });
  }
}

const MESES_ES = [
  'ENERO',
  'FEBRERO',
  'MARZO',
  'ABRIL',
  'MAYO',
  'JUNIO',
  'JULIO',
  'AGOSTO',
  'SEPTIEMBRE',
  'OCTUBRE',
  'NOVIEMBRE',
  'DICIEMBRE',
];

function construirNombreArchivoJunta(data: KpisReporteResponse): string {
  const { semanaIso, anioIso, fechaInicio, fechaFin } = data.semana;
  const pIni = fechaInicio.slice(0, 10).split('-').map(Number);
  const pFin = fechaFin.slice(0, 10).split('-').map(Number);
  if (pIni.length === 3 && pFin.length === 3) {
    const [, m1, d1] = pIni;
    const [, m2, d2] = pFin;
    const dd1 = String(d1).padStart(2, '0');
    const dd2 = String(d2).padStart(2, '0');
    const mes1 = MESES_ES[(m1 ?? 1) - 1] ?? '';
    const mes2 = MESES_ES[(m2 ?? 1) - 1] ?? '';
    if (m1 === m2) {
      return `SEMANA ${semanaIso} DEL ${dd1} AL ${dd2} DE ${mes2} DEL ${anioIso}.pptx`;
    }
    return `SEMANA ${semanaIso} DEL ${dd1} DE ${mes1} AL ${dd2} DE ${mes2} DEL ${anioIso}.pptx`;
  }
  return `SEMANA ${semanaIso} DEL ${anioIso}.pptx`;
}

export async function exportarJuntaAPowerPoint(
  data: KpisReporteResponse,
  raizDom: HTMLElement,
): Promise<void> {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE';
  pptx.author = 'Sistema de Calidad Cuadra';
  pptx.title = `Junta de Calidad · Semana ${data.semana.semanaIso} · ${data.semana.anioIso}`;

  const semanaTexto = `Semana ${data.semana.semanaIso} · ${data.semana.anioIso}`;

  // ── Diapositiva 1: GENERAL ────────────────────────────────────────────────
  const slideGen = pptx.addSlide();
  slideGen.background = { color: 'FFFFFF' };
  agregarEncabezadoSlide(
    slideGen,
    pptx,
    'Junta Semanal de Calidad · General',
    data.semana.label,
    semanaTexto,
  );

  agregarCardSimple(slideGen, pptx, {
    x: 0.45,
    y: 1.15,
    w: 3.98,
    h: 1.05,
    etiqueta: 'Defectos Totales Planta',
    valor: data.resumenPlanta.defectosTotales.toLocaleString('es-MX'),
    bg: 'FFFFFF',
  });
  agregarCardSimple(slideGen, pptx, {
    x: 4.67,
    y: 1.15,
    w: 3.98,
    h: 1.05,
    etiqueta: 'Producción Total Planta',
    valor: data.resumenPlanta.produccionTotal.toLocaleString('es-MX'),
    bg: 'FFFFFF',
  });
  agregarCardSimple(slideGen, pptx, {
    x: 8.9,
    y: 1.15,
    w: 3.98,
    h: 1.05,
    etiqueta: 'Índice General de Defectos',
    valor: `${data.resumenPlanta.indiceGeneralPct.toFixed(2)} %`,
    colorValor: COLOR_NAVY,
    bg: 'FFFFFF',
  });

  const [imgPlanta, imgCsc] = await Promise.all([
    capturarSvgGrafica(raizDom, 'GENERAL', 'planta', '#1e293b'),
    capturarSvgGrafica(raizDom, 'GENERAL', 'csc', '#1e293b'),
  ]);

  const darkBoxes = [
    { x: 0.45, titulo: 'Gráfico de Control % Semanal (Planta)', img: imgPlanta },
    { x: 6.77, titulo: 'Gráfico de Control % de Calidad CSC (Adorno)', img: imgCsc },
  ];
  for (const box of darkBoxes) {
    slideGen.addShape(pptx.ShapeType.roundRect, {
      x: box.x,
      y: 2.42,
      w: 6.1,
      h: 4.65,
      rectRadius: 0.1,
      fill: { color: '1E293B' },
      line: { color: '334155', width: 1 },
    });
    slideGen.addText(box.titulo.toUpperCase(), {
      x: box.x + 0.2,
      y: 2.58,
      w: 5.7,
      h: 0.3,
      fontFace: FONT,
      fontSize: 10.5,
      bold: true,
      color: 'FFFFFF',
      margin: 0,
    });
    agregarImagenContenida(slideGen, box.img, {
      x: box.x + 0.15,
      y: 2.95,
      w: 5.8,
      h: 3.95,
    });
  }

  // ── 2 Diapositivas por Departamento ───────────────────────────────────────
  for (const ficha of data.fichas) {
    await agregarDiapositivasDepartamento(pptx, ficha, raizDom, semanaTexto);
  }

  await pptx.writeFile({
    fileName: construirNombreArchivoJunta(data),
  });
}

async function agregarDiapositivasDepartamento(
  pptx: PptxGenJS,
  ficha: KpiFichaDepartamento,
  raizDom: HTMLElement,
  semanaTexto: string,
) {
  const slide1Id = `${ficha.fichaId}:1`;
  const slide2Id = `${ficha.fichaId}:2`;

  const [imgSemana, imgAreas, imgTendencia, imgTop10] = await Promise.all([
    capturarSvgGrafica(raizDom, slide1Id, 'semana', '#ffffff'),
    capturarSvgGrafica(raizDom, slide1Id, 'areas', '#ffffff'),
    capturarSvgGrafica(raizDom, slide2Id, 'tendencia', '#ffffff'),
    capturarSvgGrafica(raizDom, slide2Id, 'top10', '#ffffff'),
  ]);

  // ── Diapositiva A: Resumen y Defectos de la Semana ────────────────────────
  const s1 = pptx.addSlide();
  s1.background = { color: 'FFFFFF' };
  agregarEncabezadoSlide(s1, pptx, ficha.nombre, null, semanaTexto);

  // Card 1: 50/50 Defectos Totales | Encontrado en otras áreas
  s1.addShape(pptx.ShapeType.roundRect, {
    x: 0.45,
    y: 0.94,
    w: 2.98,
    h: 0.96,
    rectRadius: 0.08,
    fill: { color: COLOR_SLATE_50 },
    line: { color: COLOR_SLATE_200, width: 1 },
  });
  s1.addShape(pptx.ShapeType.line, {
    x: 1.94,
    y: 1.04,
    w: 0,
    h: 0.76,
    line: { color: COLOR_SLATE_200, width: 1 },
  });
  s1.addText('DEFECTOS TOTALES', {
    x: 0.56,
    y: 1.02,
    w: 1.3,
    h: 0.28,
    fontFace: FONT,
    fontSize: 7.5,
    bold: true,
    color: COLOR_SLATE_500,
    margin: 0,
  });
  s1.addText(ficha.kpis.defectosTotales.toLocaleString('es-MX'), {
    x: 0.56,
    y: 1.38,
    w: 1.3,
    h: 0.4,
    fontFace: FONT,
    fontSize: 18,
    bold: true,
    color: COLOR_SLATE_900,
    margin: 0,
  });
  s1.addText('ENCONTRADO EN OTRAS ÁREAS', {
    x: 2.02,
    y: 1.02,
    w: 1.34,
    h: 0.28,
    fontFace: FONT,
    fontSize: 7.5,
    bold: true,
    color: COLOR_SLATE_500,
    margin: 0,
  });
  s1.addText(ficha.eficienciaInspector.defectosEnOtrasAreas.toLocaleString('es-MX'), {
    x: 2.02,
    y: 1.38,
    w: 1.34,
    h: 0.4,
    fontFace: FONT,
    fontSize: 18,
    bold: true,
    color: COLOR_NAVY,
    margin: 0,
  });

  // Card 2: Índice de Defectos
  const meta = ficha.kpis.metaDefectoPct;
  const supera = meta !== null && ficha.kpis.produccionLograda > 0 && ficha.kpis.indiceDefectosPct > meta;
  const cumple = meta !== null && ficha.kpis.produccionLograda > 0 && ficha.kpis.indiceDefectosPct <= meta;
  agregarCardSimple(s1, pptx, {
    x: 3.56,
    y: 0.94,
    w: 2.98,
    h: 0.96,
    etiqueta: 'Índice de Defectos',
    valor: `${ficha.kpis.indiceDefectosPct.toFixed(2)}%`,
    subvalor: meta !== null ? `Meta: ${meta.toFixed(2)}%` : undefined,
    bg: supera ? 'FDF0F0' : cumple ? 'EFFAF2' : COLOR_SLATE_50,
    borde: supera ? 'F3B8B8' : cumple ? 'A9DCB9' : COLOR_SLATE_200,
    colorEtiqueta: supera ? COLOR_RED : cumple ? COLOR_GREEN : COLOR_SLATE_500,
    colorValor: supera ? COLOR_RED : cumple ? COLOR_GREEN : COLOR_SLATE_900,
  });

  // Card 3: Prod. Lograda & Card 4: Devoluciones
  agregarCardSimple(s1, pptx, {
    x: 0.45,
    y: 2.0,
    w: 2.98,
    h: 0.92,
    etiqueta: 'Prod. Lograda',
    valor: ficha.kpis.produccionLograda.toLocaleString('es-MX'),
  });
  agregarCardSimple(s1, pptx, {
    x: 3.56,
    y: 2.0,
    w: 2.98,
    h: 0.92,
    etiqueta: 'Devoluciones',
    valor: ficha.eficienciaInspector.devoluciones.toLocaleString('es-MX'),
  });

  // Card 5: Eficiencia
  s1.addShape(pptx.ShapeType.roundRect, {
    x: 0.45,
    y: 3.02,
    w: 6.09,
    h: 0.52,
    rectRadius: 0.08,
    fill: { color: COLOR_SLATE_50 },
    line: { color: COLOR_SLATE_200, width: 1 },
  });
  s1.addText('EFICIENCIA', {
    x: 0.62,
    y: 3.14,
    w: 2.5,
    h: 0.28,
    fontFace: FONT,
    fontSize: 9.5,
    bold: true,
    color: COLOR_SLATE_500,
    margin: 0,
  });
  s1.addText(`${ficha.eficienciaInspector.porcentajeEficiencia.toFixed(2)}%`, {
    x: 3.5,
    y: 3.1,
    w: 2.86,
    h: 0.34,
    align: 'right',
    fontFace: FONT,
    fontSize: 17,
    bold: true,
    color: COLOR_SLATE_900,
    margin: 0,
  });

  // Bloque derecho: ¿Dónde se detectaron?
  s1.addShape(pptx.ShapeType.roundRect, {
    x: 6.76,
    y: 0.94,
    w: 6.12,
    h: 2.6,
    rectRadius: 0.08,
    fill: { color: COLOR_SLATE_50 },
    line: { color: COLOR_SLATE_200, width: 1 },
  });
  s1.addText('¿DÓNDE SE DETECTARON?', {
    x: 6.94,
    y: 1.04,
    w: 5.76,
    h: 0.22,
    fontFace: FONT,
    fontSize: 8.5,
    bold: true,
    color: COLOR_SLATE_500,
    margin: 0,
  });

  const filasDonde = ficha.desgloseCaptura.slice(0, 6);
  const pasoY = filasDonde.length > 4 ? 0.34 : 0.44;
  filasDonde.forEach((row, idx) => {
    const yFila = 1.34 + idx * pasoY;
    const esDepto = row.departamentoAuditorId === ficha.departamentoId;
    const colorBarra = esDepto ? COLOR_GREEN : COLOR_NAVY;
    s1.addText(row.departamentoAuditor, {
      x: 6.94,
      y: yFila,
      w: 3.3,
      h: 0.2,
      fontFace: FONT,
      fontSize: 9,
      bold: esDepto,
      color: esDepto ? COLOR_GREEN : COLOR_SLATE_700,
      margin: 0,
    });
    s1.addText(`${row.cantidad.toLocaleString('es-MX')} (${row.porcentaje.toFixed(1)}%)`, {
      x: 10.3,
      y: yFila,
      w: 2.4,
      h: 0.2,
      align: 'right',
      fontFace: FONT,
      fontSize: 9,
      bold: true,
      color: COLOR_SLATE_900,
      margin: 0,
    });
    s1.addShape(pptx.ShapeType.roundRect, {
      x: 6.94,
      y: yFila + 0.21,
      w: 5.76,
      h: 0.07,
      rectRadius: 0.03,
      fill: { color: COLOR_SLATE_200 },
      line: { type: 'none' },
    });
    const anchoBarra = Math.max(0.05, (Math.min(100, row.porcentaje) / 100) * 5.76);
    s1.addShape(pptx.ShapeType.roundRect, {
      x: 6.94,
      y: yFila + 0.21,
      w: anchoBarra,
      h: 0.07,
      rectRadius: 0.03,
      fill: { color: colorBarra },
      line: { type: 'none' },
    });
  });

  // Gráficas inferiores de Diapositiva A
  const graficasA = [
    { x: 0.45, titulo: 'Defectos de la Semana', img: imgSemana },
    { x: 6.76, titulo: 'Por Área de Captura', img: imgAreas },
  ];
  for (const g of graficasA) {
    s1.addShape(pptx.ShapeType.roundRect, {
      x: g.x,
      y: 3.7,
      w: 6.12,
      h: 3.45,
      rectRadius: 0.08,
      fill: { color: 'FFFFFF' },
      line: { color: COLOR_SLATE_200, width: 1 },
    });
    s1.addText(g.titulo.toUpperCase(), {
      x: g.x + 0.16,
      y: 3.8,
      w: 5.8,
      h: 0.24,
      fontFace: FONT,
      fontSize: 9,
      bold: true,
      color: COLOR_SLATE_500,
      margin: 0,
    });
    agregarImagenContenida(s1, g.img, {
      x: g.x + 0.12,
      y: 4.08,
      w: 5.88,
      h: 2.98,
    });
  }

  // ── Diapositiva B: Tendencia Semanal + Top 10 Acumulados ──────────────────
  const s2 = pptx.addSlide();
  s2.background = { color: 'FFFFFF' };
  agregarEncabezadoSlide(s2, pptx, ficha.nombre, null, semanaTexto);

  const graficasB = [
    { x: 0.45, titulo: `Tendencia Semanal de Calidad (${ficha.nombre})`, img: imgTendencia },
    { x: 6.76, titulo: `Top 10 Defectos Acumulados (${ficha.kpis.anio})`, img: imgTop10 },
  ];
  for (const g of graficasB) {
    s2.addShape(pptx.ShapeType.roundRect, {
      x: g.x,
      y: 0.96,
      w: 6.12,
      h: 6.18,
      rectRadius: 0.08,
      fill: { color: 'FFFFFF' },
      line: { color: COLOR_SLATE_200, width: 1 },
    });
    s2.addText(g.titulo.toUpperCase(), {
      x: g.x + 0.16,
      y: 1.08,
      w: 5.8,
      h: 0.28,
      fontFace: FONT,
      fontSize: 10,
      bold: true,
      color: COLOR_SLATE_500,
      margin: 0,
    });
    agregarImagenContenida(s2, g.img, {
      x: g.x + 0.12,
      y: 1.44,
      w: 5.88,
      h: 5.56,
    });
  }
}
