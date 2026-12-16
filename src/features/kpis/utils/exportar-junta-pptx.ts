import PptxGenJS from 'pptxgenjs';
import type { AcumuladoSemanalResponse } from '../../datos-g/types/datos-g.types';
import type { KpiFichaDepartamento, KpisReporteResponse } from '../types/kpis.types';

interface ImagenGrafica {
  dataUrl: string;
  width: number;
  height: number;
}

export interface ExportarJuntaPptxOptions {
  data: KpisReporteResponse;
  acumuladoData: AcumuladoSemanalResponse | null;
  semanasAcumulado: number[];
  portadaUrl: string;
  raizDom: HTMLElement;
  onProgress?: (progresoPct: number, etapa: string) => void;
}

const FONT = 'Arial';
const COLOR_NAVY = '1E4F9C';
const COLOR_GREEN = '16803C';
const COLOR_RED = 'C62828';
const COLOR_SLATE_900 = '0F172A';
const COLOR_SLATE_700 = '334155';
const COLOR_SLATE_500 = '64748B';
const COLOR_SLATE_200 = 'E2E8F0';
const COLOR_SLATE_100 = 'F1F5F9';
const COLOR_SLATE_50 = 'F8FAFC';

async function cargarImagenDataUrl(url: string): Promise<string | null> {
  try {
    const resp = await fetch(url);
    if (!resp.ok) return null;
    const blob = await resp.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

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

    // Extraer leyenda HTML de Recharts (si existe) para incluirla en la imagen del PPTX
    const legendItems = Array.from(
      contEl?.querySelectorAll<HTMLLIElement>('.recharts-legend-wrapper li.recharts-legend-item') ?? [],
    )
      .map((li) => {
        const iconEl = li.querySelector<SVGElement>('.recharts-legend-icon');
        const innerShape = iconEl?.querySelector<SVGElement>('path, circle, rect') ?? iconEl;
        const labelEl = li.querySelector<HTMLElement>('.recharts-legend-item-text');
        const labelColor = labelEl ? labelEl.style.color || getComputedStyle(labelEl).color : '';
        const iconFill =
          innerShape?.getAttribute('fill') ||
          innerShape?.style.fill ||
          (innerShape ? getComputedStyle(innerShape).fill : '');
        const color =
          (iconFill && iconFill !== 'none' ? iconFill : '') ||
          (labelColor && labelColor !== 'none' ? labelColor : '') ||
          '#1e4f9c';
        const text = (labelEl?.textContent || '').trim();
        return text ? { color, text } : null;
      })
      .filter((x): x is { color: string; text: string } => x !== null);

    const legendHeight = legendItems.length > 0 ? 24 : 0;
    const totalHeight = height + legendHeight;

    const scale = 3;
    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = totalHeight * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = fondoHex;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);

    if (legendItems.length > 0) {
      ctx.font = '600 10px Arial, Helvetica, sans-serif';
      ctx.textBaseline = 'middle';
      const itemWidths = legendItems.map((it) => 12 + ctx.measureText(it.text).width);
      const gap = 14;
      const totalLegendWidth =
        itemWidths.reduce((acc, w) => acc + w, 0) + gap * Math.max(0, legendItems.length - 1);
      let cursorX = Math.max(8, (width - totalLegendWidth) / 2);
      const centerY = height + 10;

      legendItems.forEach((it, idx) => {
        ctx.beginPath();
        ctx.arc(cursorX + 4, centerY, 3.8, 0, Math.PI * 2);
        ctx.fillStyle = it.color;
        ctx.fill();

        ctx.fillStyle = it.color;
        ctx.fillText(it.text, cursorX + 11, centerY + 0.5);
        cursorX += (itemWidths[idx] ?? 40) + gap;
      });
    }

    return {
      dataUrl: canvas.toDataURL('image/png'),
      width,
      height: totalHeight,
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
  logoDataUrl: string | null,
) {
  slide.addText(titulo.toUpperCase(), {
    x: 0.45,
    y: 0.28,
    w: 5.2,
    h: 0.42,
    fontFace: FONT,
    fontSize: 19,
    bold: true,
    color: COLOR_SLATE_900,
    margin: 0,
  });

  if (subtitulo) {
    slide.addText(subtitulo, {
      x: 0.45,
      y: 0.68,
      w: 5.2,
      h: 0.24,
      fontFace: FONT,
      fontSize: 9.5,
      color: COLOR_SLATE_500,
      margin: 0,
    });
  }

  if (logoDataUrl) {
    slide.addImage({
      data: logoDataUrl,
      x: 5.9,
      y: 0.22,
      w: 1.53,
      h: 0.48,
      sizing: { type: 'contain', w: 1.53, h: 0.48 },
    });
  }

  slide.addText(semanaTexto.toUpperCase(), {
    x: 7.6,
    y: 0.28,
    w: 5.28,
    h: 0.42,
    align: 'right',
    fontFace: FONT,
    fontSize: 17,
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

export async function exportarJuntaAPowerPoint({
  data,
  acumuladoData,
  semanasAcumulado,
  portadaUrl,
  raizDom,
  onProgress,
}: ExportarJuntaPptxOptions): Promise<void> {
  onProgress?.(5, 'Cargando logotipos y portada...');
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE';
  pptx.author = 'Sistema de Calidad Cuadra';
  pptx.title = `Junta de Calidad · Semana ${data.semana.semanaIso} · ${data.semana.anioIso}`;

  const semanaTexto = `Semana ${data.semana.semanaIso} · ${data.semana.anioIso}`;
  const [logoDataUrl, portadaDataUrl] = await Promise.all([
    cargarImagenDataUrl('/img/01_Cuadra.png'),
    cargarImagenDataUrl(portadaUrl),
  ]);
  onProgress?.(12, 'Generando portada...');

  // ── Diapositiva 1: PORTADA ────────────────────────────────────────────────
  const slidePortada = pptx.addSlide();
  slidePortada.background = { color: 'FFFFFF' };
  if (portadaDataUrl) {
    slidePortada.addImage({
      data: portadaDataUrl,
      x: 0,
      y: 0,
      w: 13.333,
      h: 7.5,
      sizing: { type: 'cover', w: 13.333, h: 7.5 },
    });
  }
  slidePortada.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: 13.333,
    h: 7.5,
    fill: { color: 'FFFFFF', transparency: 30 },
    line: { type: 'none' },
  });
  if (logoDataUrl) {
    slidePortada.addImage({
      data: logoDataUrl,
      x: 4.91,
      y: 2.2,
      w: 3.5,
      h: 1.05,
      sizing: { type: 'contain', w: 3.5, h: 1.05 },
    });
  } else {
    slidePortada.addText('CUADRA', {
      x: 2.0,
      y: 2.35,
      w: 9.333,
      h: 0.7,
      align: 'center',
      fontFace: FONT,
      fontSize: 34,
      bold: true,
      color: COLOR_SLATE_900,
    });
  }
  slidePortada.addText('CALIDAD', {
    x: 2.0,
    y: 3.55,
    w: 9.333,
    h: 0.65,
    align: 'center',
    fontFace: FONT,
    fontSize: 32,
    bold: true,
    charSpacing: 6,
    color: COLOR_SLATE_900,
    margin: 0,
  });
  slidePortada.addText(semanaTexto.toUpperCase(), {
    x: 2.0,
    y: 4.35,
    w: 9.333,
    h: 0.38,
    align: 'center',
    fontFace: FONT,
    fontSize: 16,
    bold: true,
    color: COLOR_SLATE_700,
    margin: 0,
  });
  slidePortada.addText(data.semana.label, {
    x: 2.0,
    y: 4.78,
    w: 9.333,
    h: 0.32,
    align: 'center',
    fontFace: FONT,
    fontSize: 12,
    color: COLOR_SLATE_500,
    margin: 0,
  });

  // ── Diapositivas 2..19: 2 por Departamento ────────────────────────────────
  const totalFichas = data.fichas.length;
  for (let idx = 0; idx < totalFichas; idx++) {
    const ficha = data.fichas[idx]!;
    const pctBase = 15 + Math.round(((idx + 1) / Math.max(1, totalFichas)) * 65);
    onProgress?.(pctBase, `Capturando ${ficha.nombre} (${idx + 1}/${totalFichas})...`);
    await agregarDiapositivasDepartamento(pptx, ficha, raizDom, semanaTexto, logoDataUrl);
  }

  // ── Diapositiva 20: GRÁFICO DE CONTROL % DE CALIDAD CSC ───────────────────
  onProgress?.(84, 'Capturando Gráfico de Control % de Calidad CSC...');
  const slideCsc = pptx.addSlide();
  slideCsc.background = { color: 'FFFFFF' };
  agregarEncabezadoSlide(
    slideCsc,
    pptx,
    'Gráfico de Control % de Calidad CSC',
    data.semana.label,
    semanaTexto,
    logoDataUrl,
  );
  const imgCsc = await capturarSvgGrafica(raizDom, 'CSC', 'csc', '#ffffff');
  agregarSlideGraficoControlUnico(
    slideCsc,
    pptx,
    'Gráfico de Control % de Calidad CSC',
    imgCsc,
  );

  // ── Diapositiva 21: RESUMEN DE DEFECTOS EN PLANTA ─────────────────────────
  onProgress?.(89, 'Generando Resumen de Defectos en Planta...');
  const slideResumen = pptx.addSlide();
  slideResumen.background = { color: 'FFFFFF' };
  agregarEncabezadoSlide(
    slideResumen,
    pptx,
    'Resumen de Defectos en Planta',
    data.semana.label,
    semanaTexto,
    logoDataUrl,
  );
  agregarTablaResumenPlanta(slideResumen, acumuladoData, semanasAcumulado);

  // ── Diapositiva 22: GRÁFICO DE CONTROL % SEMANAL ──────────────────────────
  onProgress?.(94, 'Capturando Gráfico de Control % Semanal...');
  const slideSemanal = pptx.addSlide();
  slideSemanal.background = { color: 'FFFFFF' };
  agregarEncabezadoSlide(
    slideSemanal,
    pptx,
    'Gráfico de Control % Semanal',
    data.semana.label,
    semanaTexto,
    logoDataUrl,
  );
  const imgPlanta = await capturarSvgGrafica(raizDom, 'SEMANAL_PLANTA', 'planta', '#ffffff');
  agregarSlideGraficoControlUnico(
    slideSemanal,
    pptx,
    'Gráfico de Control % Semanal (Planta)',
    imgPlanta,
  );

  onProgress?.(98, 'Empaquetando archivo PowerPoint (.pptx)...');
  await pptx.writeFile({
    fileName: construirNombreArchivoJunta(data),
  });
  onProgress?.(100, 'Presentación PowerPoint descargada.');
}

function agregarSlideGraficoControlUnico(
  slide: PptxGenJS.Slide,
  pptx: PptxGenJS,
  tituloCard: string,
  img: ImagenGrafica | null,
) {
  slide.addShape(pptx.ShapeType.roundRect, {
    x: 0.45,
    y: 1.12,
    w: 12.43,
    h: 5.95,
    rectRadius: 0.12,
    fill: { color: 'FFFFFF' },
    line: { color: COLOR_SLATE_200, width: 1 },
  });
  slide.addText(tituloCard.toUpperCase(), {
    x: 0.7,
    y: 1.32,
    w: 11.9,
    h: 0.34,
    fontFace: FONT,
    fontSize: 11,
    bold: true,
    color: COLOR_SLATE_500,
    margin: 0,
  });
  agregarImagenContenida(slide, img, {
    x: 0.65,
    y: 1.74,
    w: 12.03,
    h: 5.12,
  });
}

function agregarTablaResumenPlanta(
  slide: PptxGenJS.Slide,
  acumuladoData: AcumuladoSemanalResponse | null,
  semanasAcumulado: number[],
) {
  if (!acumuladoData) {
    slide.addText('Sin información de acumulado semanal disponible.', {
      x: 0.45,
      y: 2.2,
      w: 12.43,
      h: 0.5,
      align: 'center',
      fontFace: FONT,
      fontSize: 12,
      color: COLOR_SLATE_500,
    });
    return;
  }

  const semanasSorted = [...semanasAcumulado].sort((a, b) => a - b);
  const textoSemanas =
    semanasSorted.length > 0 ? `S${semanasSorted.join(', S')}` : 'Ventana';

  const headerStyle = {
    bold: true,
    fontSize: 8.5,
    fontFace: FONT,
    color: COLOR_SLATE_900,
    fill: { color: COLOR_SLATE_100 },
    align: 'center' as const,
    valign: 'middle' as const,
    border: { type: 'solid' as const, pt: 0.75, color: COLOR_SLATE_200 },
  };

  const semObjNum = acumuladoData.semanaObjetivo.semanaIso;
  const semAntNum = acumuladoData.semanaAnterior.semanaIso;

  const rows: PptxGenJS.TableRow[] = [
    [
      { text: 'DEPARTAMENTO', options: { ...headerStyle, align: 'left', rowspan: 2 } },
      { text: 'PRODUCCIÓN', options: { ...headerStyle, rowspan: 2 } },
      { text: 'DEF. (PRS)', options: { ...headerStyle, rowspan: 2 } },
      {
        text: `% DEFECTOS\nSEM. ${semObjNum}`,
        options: {
          ...headerStyle,
          fill: { color: 'E8EEF7' },
          color: COLOR_NAVY,
          rowspan: 2,
        },
      },
      { text: `ACUMULADO\n(${textoSemanas})`, options: { ...headerStyle, rowspan: 2 } },
      { text: 'META %', options: { ...headerStyle, rowspan: 2 } },
      {
        text: `TOP 3 DEFECTOS (SEM. ${semObjNum} / ANT. SEM. ${semAntNum} · PRS)`,
        options: { ...headerStyle, fontSize: 8, colspan: 3 },
      },
    ],
    [
      { text: '#1', options: { ...headerStyle, fontSize: 8 } },
      { text: '#2', options: { ...headerStyle, fontSize: 8 } },
      { text: '#3', options: { ...headerStyle, fontSize: 8 } },
    ],
  ];

  const baseCell = {
    fontFace: FONT,
    fontSize: 8.5,
    color: COLOR_SLATE_900,
    valign: 'middle' as const,
    border: { type: 'solid' as const, pt: 0.5, color: COLOR_SLATE_200 },
  };

  for (const dep of acumuladoData.departamentos) {
    const superaActual = dep.cumpleMetaActual === false;
    const pctColor =
      dep.cumpleMetaActual === true
        ? { fill: { color: 'ECFDF5' }, color: '15803D', bold: true }
        : superaActual
          ? { fill: { color: 'FFF1F2' }, color: 'BE123C', bold: true }
          : { fill: { color: 'FFFFFF' }, color: COLOR_SLATE_700, bold: true };

    const acumColor =
      dep.acumulado.cumpleMetaAcumulado === true
        ? '15803D'
        : dep.acumulado.cumpleMetaAcumulado === false
          ? 'BE123C'
          : COLOR_SLATE_700;

    const topCeldas = [0, 1, 2].map((idx) => {
      const top = superaActual ? dep.topDefectos[idx] : undefined;
      if (!top) {
        return {
          text: '',
          options: { ...baseCell },
        };
      }
      return {
        text: `${top.nombre}\n${top.paresActual} / ${top.paresAnterior} prs`,
        options: { ...baseCell, fontSize: 7.5, bold: true, color: COLOR_SLATE_900, align: 'left' as const },
      };
    });

    rows.push([
      { text: dep.nombre, options: { ...baseCell, bold: true, align: 'left' } },
      {
        text: dep.produccionActual !== null ? dep.produccionActual.toLocaleString('es-MX') : '—',
        options: { ...baseCell, align: 'right' },
      },
      {
        text: dep.defectosActual.toLocaleString('es-MX'),
        options: { ...baseCell, bold: true, align: 'right' },
      },
      {
        text: dep.porcentajeActual !== null ? `${dep.porcentajeActual.toFixed(2)}%` : '—',
        options: { ...baseCell, ...pctColor, align: 'center' },
      },
      {
        text:
          dep.acumulado.porcentajeAcumulado !== null
            ? `${dep.acumulado.porcentajeAcumulado.toFixed(2)}%`
            : '—',
        options: { ...baseCell, bold: true, color: acumColor, align: 'center' },
      },
      {
        text: dep.metaDefectoPct !== null ? `${dep.metaDefectoPct.toFixed(2)}%` : '—',
        options: { ...baseCell, color: COLOR_SLATE_700, align: 'center' },
      },
      ...topCeldas,
    ]);
  }

  const tot = acumuladoData.totales;
  const totPctStyle =
    tot.cumpleMetaGeneralActual === true
      ? { fill: { color: 'DCFCE7' }, color: '166534', bold: true }
      : tot.cumpleMetaGeneralActual === false
        ? { fill: { color: 'FEE2E2' }, color: 'B91C1C', bold: true }
        : { fill: { color: COLOR_SLATE_100 }, color: COLOR_SLATE_900, bold: true };
  const totAcumColor =
    tot.acumulado.cumpleMetaGeneralAcumulado === true
      ? '166534'
      : tot.acumulado.cumpleMetaGeneralAcumulado === false
        ? 'B91C1C'
        : COLOR_SLATE_900;

  const totalCell = {
    ...baseCell,
    bold: true,
    fill: { color: COLOR_SLATE_100 },
  };

  rows.push([
    { text: 'TOTAL GENERAL', options: { ...totalCell, align: 'left' } },
    {
      text: tot.produccionActual !== null ? tot.produccionActual.toLocaleString('es-MX') : '—',
      options: { ...totalCell, align: 'right' },
    },
    {
      text: tot.defectosActual.toLocaleString('es-MX'),
      options: { ...totalCell, align: 'right' },
    },
    {
      text: tot.porcentajeActual !== null ? `${tot.porcentajeActual.toFixed(2)}%` : '—',
      options: { ...totalCell, ...totPctStyle, align: 'center' },
    },
    {
      text:
        tot.acumulado.porcentajeAcumulado !== null
          ? `${tot.acumulado.porcentajeAcumulado.toFixed(2)}%`
          : '—',
      options: { ...totalCell, color: totAcumColor, align: 'center' },
    },
    {
      text: tot.metaGeneralPct !== null ? `${tot.metaGeneralPct.toFixed(2)}%` : '—',
      options: { ...totalCell, align: 'center' },
    },
    { text: '', options: { ...totalCell, colspan: 3 } },
  ]);

  slide.addTable(rows, {
    x: 0.45,
    y: 1.12,
    w: 12.43,
    colW: [1.65, 0.85, 0.72, 1.0, 1.15, 0.78, 2.09, 2.09, 2.1],
    rowH: 0.56,
    autoPage: false,
  });
}

async function agregarDiapositivasDepartamento(
  pptx: PptxGenJS,
  ficha: KpiFichaDepartamento,
  raizDom: HTMLElement,
  semanaTexto: string,
  logoDataUrl: string | null,
) {
  const mostrarIndice = ficha.mostrarIndiceDefectos !== false;
  const mostrarTendencia = ficha.mostrarTendenciaSemanal !== false;
  const mostrarEficiencia = ficha.mostrarEficiencia !== false;

  const slide1Id = `${ficha.fichaId}:1`;
  const slide2Id = `${ficha.fichaId}:2`;

  const [imgSemana, imgAreas, imgTendencia, imgTop10] = await Promise.all([
    capturarSvgGrafica(raizDom, slide1Id, 'semana', '#ffffff'),
    capturarSvgGrafica(raizDom, slide1Id, 'areas', '#ffffff'),
    mostrarTendencia
      ? capturarSvgGrafica(raizDom, slide2Id, 'tendencia', '#ffffff')
      : Promise.resolve(null),
    capturarSvgGrafica(raizDom, slide2Id, 'top10', '#ffffff'),
  ]);

  // ── Diapositiva A: Resumen y Defectos de la Semana (Layout 5/12 + 7/12) ───
  const s1 = pptx.addSlide();
  s1.background = { color: 'FFFFFF' };
  agregarEncabezadoSlide(s1, pptx, ficha.nombre, null, semanaTexto, logoDataUrl);

  // Columna Izquierda (x: 0.45, w: 5.05)
  // Fila 1: KPIs arriba (Defectos Totales | Prod. Lograda | [Índice de Defectos])
  const gapMini = 0.11;
  const wMini = mostrarIndice ? 1.61 : (5.05 - gapMini) / 2;

  agregarCardSimple(s1, pptx, {
    x: 0.45,
    y: 0.94,
    w: wMini,
    h: 0.96,
    etiqueta: 'Defectos Totales',
    valor: ficha.kpis.defectosTotales.toLocaleString('es-MX'),
  });

  agregarCardSimple(s1, pptx, {
    x: 0.45 + wMini + gapMini,
    y: 0.94,
    w: wMini,
    h: 0.96,
    etiqueta: 'Prod. Lograda',
    valor: ficha.kpis.produccionLograda.toLocaleString('es-MX'),
  });

  if (mostrarIndice) {
    const meta = ficha.kpis.metaDefectoPct;
    const supera =
      meta !== null && ficha.kpis.produccionLograda > 0 && ficha.kpis.indiceDefectosPct > meta;
    const cumple =
      meta !== null && ficha.kpis.produccionLograda > 0 && ficha.kpis.indiceDefectosPct <= meta;
    agregarCardSimple(s1, pptx, {
      x: 0.45 + (wMini + gapMini) * 2,
      y: 0.94,
      w: wMini,
      h: 0.96,
      etiqueta: 'Índice de Defectos',
      valor: `${ficha.kpis.indiceDefectosPct.toFixed(2)}%`,
      subvalor: meta !== null ? `Meta: ${meta.toFixed(2)}%` : undefined,
      bg: supera ? 'FDF0F0' : cumple ? 'EFFAF2' : COLOR_SLATE_50,
      borde: supera ? 'F3B8B8' : cumple ? 'A9DCB9' : COLOR_SLATE_200,
      colorEtiqueta: supera ? COLOR_RED : cumple ? COLOR_GREEN : COLOR_SLATE_500,
      colorValor: supera ? COLOR_RED : cumple ? COLOR_GREEN : COLOR_SLATE_900,
    });
  }

  // Fila 2: Card central con Split 50/50 + ¿Dónde se detectaron?
  s1.addShape(pptx.ShapeType.roundRect, {
    x: 0.45,
    y: 2.02,
    w: 5.05,
    h: 3.74,
    rectRadius: 0.08,
    fill: { color: 'FFFFFF' },
    line: { color: COLOR_SLATE_200, width: 1 },
  });

  s1.addText('DEFECTOS TOTALES', {
    x: 0.62,
    y: 2.16,
    w: 1.55,
    h: 0.24,
    fontFace: FONT,
    fontSize: 7.5,
    bold: true,
    color: COLOR_SLATE_500,
    margin: 0,
  });
  s1.addText(ficha.kpis.defectosTotales.toLocaleString('es-MX'), {
    x: 2.1,
    y: 2.12,
    w: 0.72,
    h: 0.3,
    align: 'right',
    fontFace: FONT,
    fontSize: 15,
    bold: true,
    color: COLOR_SLATE_900,
    margin: 0,
  });
  s1.addShape(pptx.ShapeType.line, {
    x: 2.94,
    y: 2.14,
    w: 0,
    h: 0.28,
    line: { color: COLOR_SLATE_200, width: 1 },
  });
  s1.addText('DEFECTOS ENCONTRADOS EN OTRAS ÁREAS', {
    x: 3.04,
    y: 2.13,
    w: 1.75,
    h: 0.3,
    fontFace: FONT,
    fontSize: 7,
    bold: true,
    color: COLOR_SLATE_500,
    margin: 0,
  });
  s1.addText(ficha.eficienciaInspector.defectosEnOtrasAreas.toLocaleString('es-MX'), {
    x: 4.72,
    y: 2.12,
    w: 0.64,
    h: 0.3,
    align: 'right',
    fontFace: FONT,
    fontSize: 15,
    bold: true,
    color: COLOR_NAVY,
    margin: 0,
  });
  s1.addShape(pptx.ShapeType.line, {
    x: 0.62,
    y: 2.52,
    w: 4.71,
    h: 0,
    line: { color: COLOR_SLATE_200, width: 0.75 },
  });

  s1.addText('¿DÓNDE SE DETECTARON?', {
    x: 0.62,
    y: 2.64,
    w: 4.71,
    h: 0.22,
    fontFace: FONT,
    fontSize: 8.5,
    bold: true,
    color: COLOR_SLATE_500,
    margin: 0,
  });

  const filasDonde = ficha.desgloseCaptura.slice(0, 6);
  const pasoY = filasDonde.length > 4 ? 0.44 : 0.56;
  filasDonde.forEach((row, idx) => {
    const yFila = 2.96 + idx * pasoY;
    const esDepto = row.departamentoAuditorId === ficha.departamentoId;
    const colorBarra = esDepto ? COLOR_GREEN : COLOR_NAVY;
    s1.addText(row.departamentoAuditor, {
      x: 0.62,
      y: yFila,
      w: 2.9,
      h: 0.2,
      fontFace: FONT,
      fontSize: 9,
      bold: esDepto,
      color: esDepto ? COLOR_GREEN : COLOR_SLATE_700,
      margin: 0,
    });
    s1.addText(`${row.cantidad.toLocaleString('es-MX')} (${row.porcentaje.toFixed(1)}%)`, {
      x: 3.55,
      y: yFila,
      w: 1.78,
      h: 0.2,
      align: 'right',
      fontFace: FONT,
      fontSize: 9,
      bold: true,
      color: COLOR_SLATE_900,
      margin: 0,
    });
    s1.addShape(pptx.ShapeType.roundRect, {
      x: 0.62,
      y: yFila + 0.22,
      w: 4.71,
      h: 0.08,
      rectRadius: 0.03,
      fill: { color: COLOR_SLATE_200 },
      line: { type: 'none' },
    });
    const anchoBarra = Math.max(0.05, (Math.min(100, row.porcentaje) / 100) * 4.71);
    s1.addShape(pptx.ShapeType.roundRect, {
      x: 0.62,
      y: yFila + 0.22,
      w: anchoBarra,
      h: 0.08,
      rectRadius: 0.03,
      fill: { color: colorBarra },
      line: { type: 'none' },
    });
  });

  // Fila 3: Bloque Eficiencia (Depto) con 3 mini-tarjetas internas (solo si aplica)
  if (mostrarEficiencia) {
    s1.addShape(pptx.ShapeType.roundRect, {
      x: 0.45,
      y: 5.88,
      w: 5.05,
      h: 1.26,
      rectRadius: 0.08,
      fill: { color: COLOR_SLATE_50 },
      line: { color: COLOR_SLATE_200, width: 1 },
    });
    s1.addText(`EFICIENCIA (${ficha.nombre.toUpperCase()})`, {
      x: 0.62,
      y: 5.96,
      w: 4.71,
      h: 0.2,
      fontFace: FONT,
      fontSize: 8,
      bold: true,
      color: COLOR_SLATE_500,
      margin: 0,
    });
    const efItems = [
      {
        etq: 'EN OTRAS ÁREAS',
        val: ficha.eficienciaInspector.defectosEnOtrasAreas.toLocaleString('es-MX'),
        color: COLOR_NAVY,
      },
      {
        etq: 'DEVOLUCIONES',
        val: ficha.eficienciaInspector.devoluciones.toLocaleString('es-MX'),
        color: COLOR_SLATE_900,
      },
      {
        etq: 'EFICIENCIA',
        val: `${ficha.eficienciaInspector.porcentajeEficiencia.toFixed(2)}%`,
        color: COLOR_SLATE_900,
      },
    ];
    efItems.forEach((item, idx) => {
      const xBox = 0.6 + idx * 1.62;
      s1.addShape(pptx.ShapeType.roundRect, {
        x: xBox,
        y: 6.22,
        w: 1.52,
        h: 0.8,
        rectRadius: 0.06,
        fill: { color: 'FFFFFF' },
        line: { color: COLOR_SLATE_200, width: 0.75 },
      });
      s1.addText(item.etq, {
        x: xBox + 0.06,
        y: 6.3,
        w: 1.4,
        h: 0.22,
        align: 'center',
        fontFace: FONT,
        fontSize: 7,
        bold: true,
        color: COLOR_SLATE_500,
        margin: 0,
      });
      s1.addText(item.val, {
        x: xBox + 0.06,
        y: 6.58,
        w: 1.4,
        h: 0.34,
        align: 'center',
        fontFace: FONT,
        fontSize: 15,
        bold: true,
        color: item.color,
        margin: 0,
      });
    });
  }

  // Columna Derecha (x: 5.68, w: 7.20): Defectos de la Semana arriba + Por Área de Captura abajo
  const graficasDer = [
    { y: 0.94, h: 3.02, titulo: 'Defectos de la Semana', img: imgSemana },
    { y: 4.08, h: 3.06, titulo: 'Por Área de Captura', img: imgAreas },
  ];
  for (const g of graficasDer) {
    s1.addShape(pptx.ShapeType.roundRect, {
      x: 5.68,
      y: g.y,
      w: 7.2,
      h: g.h,
      rectRadius: 0.08,
      fill: { color: 'FFFFFF' },
      line: { color: COLOR_SLATE_200, width: 1 },
    });
    s1.addText(g.titulo.toUpperCase(), {
      x: 5.86,
      y: g.y + 0.1,
      w: 6.84,
      h: 0.22,
      fontFace: FONT,
      fontSize: 8.5,
      bold: true,
      color: COLOR_SLATE_500,
      margin: 0,
    });
    agregarImagenContenida(s1, g.img, {
      x: 5.8,
      y: g.y + 0.36,
      w: 6.96,
      h: g.h - 0.44,
    });
  }

  // ── Diapositiva B: Tendencia Semanal + Top 10 Acumulados ──────────────────
  const s2 = pptx.addSlide();
  s2.background = { color: 'FFFFFF' };
  agregarEncabezadoSlide(s2, pptx, ficha.nombre, null, semanaTexto, logoDataUrl);

  const graficasB = mostrarTendencia
    ? [
        { x: 0.45, w: 6.12, titulo: `Tendencia Semanal de Calidad (${ficha.nombre})`, img: imgTendencia },
        { x: 6.76, w: 6.12, titulo: `Top 10 Defectos Acumulados (${ficha.kpis.anio})`, img: imgTop10 },
      ]
    : [
        { x: 0.45, w: 12.43, titulo: `Top 10 Defectos Acumulados (${ficha.kpis.anio})`, img: imgTop10 },
      ];
  for (const g of graficasB) {
    s2.addShape(pptx.ShapeType.roundRect, {
      x: g.x,
      y: 0.96,
      w: g.w,
      h: 6.18,
      rectRadius: 0.08,
      fill: { color: 'FFFFFF' },
      line: { color: COLOR_SLATE_200, width: 1 },
    });
    s2.addText(g.titulo.toUpperCase(), {
      x: g.x + 0.16,
      y: 1.08,
      w: g.w - 0.32,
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
      w: g.w - 0.24,
      h: 5.56,
    });
  }
}
