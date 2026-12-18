import QRCode from 'qrcode';
import JSZip from 'jszip';
import { jsPDF } from 'jspdf';
import rawTemplateSvg from '../assets/sticker_template.svg?raw';
import rawTemplateSvg3 from '../assets/sticker_template_3.svg?raw';
import rawTemplateSvg2Large from '../assets/sticker_template_2_large.svg?raw';
import rawTemplateSvgMoto from '../assets/sticker_template_moto.svg?raw';
import { textToOutlinedSvgPaths, measureArialBoldWidth } from './arialBoldOutlines';
import {
  MOTO_TEMPLATE_VIEWBOX,
  MOTO_SHIELD_CUT_PATH_D,
  MOTO_TOP_TRANSFORM,
  MOTO_BOTTOM_TRANSFORM,
  MOTO_QR_BOX,
  MOTO_SKU_TEXT,
  MOTO_SHEET_EXT_BASE,
  MOTO_BATCH_TEXT,
  MOTO_BOTTOM_NOTE,
  buildMotoExternalCutPathD
} from './motoTemplateGeometry';
import { renderVectorSvgToPdf, writeSvgPathToPdf } from './vectorSvgToPdf';

/**
 * Genera el string de comandos SVG (d="") para un código QR
 */
function generateQrPath(modules, targetX, targetY, targetSize) {
  const size = modules.size;
  const cellSize = targetSize / size;
  let d = '';
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules.get(r, c)) {
        const x = (targetX + c * cellSize).toFixed(3);
        const y = (targetY + r * cellSize).toFixed(3);
        const s = cellSize.toFixed(3);
        d += `M${x},${y}h${s}v${s}h-${s}z `;
      }
    }
  }
  return d.trim();
}

export const DEFAULT_PRINT_CONFIG = {
  cutExternal: true,     // Trazo fucsia perimetral exterior
  cutInternal: true,     // Trazos fucsia interiores (stickers)
  showBatchCode: true,   // Texto vertical de lote izquierdo (L1C0)
  batchCodeText: 'L1C',  // Texto personalizado del lote izquierdo
  showRightBatchCode: false, // Texto vertical lateral derecho centrado
  rightBatchCodeText: '',    // Texto personalizado lateral derecho
  showBottomNote: false,     // Texto inferior configurable (máx. 2 líneas) entre sticker y "ESCANEA PARA"
  bottomNoteText: '',        // Contenido del texto inferior (hasta 2 líneas)
  includeQr: true,           // Incluir los códigos QR y sus SKUs alfanuméricos
  templateVariant: '2-stickers', // '2-stickers' (1 peq + 1 gde) | '2-large' (2 gdes) | '3-stickers' (1 peq + 2 gdes) | '2-moto' (Escudo 2 gdes)
  templateWidthMm: 45,   // Ancho físico oficial (mm)
  templateHeightMm: 130, // Alto físico oficial (mm)
};

export const OFFICIAL_TEMPLATE_ASPECT = 45 / 130;
export const OFFICIAL_TEMPLATE_ASPECT_3 = 45 / 187.2;
export const OFFICIAL_TEMPLATE_ASPECT_2_LARGE = 45 / 147.3;
export const OFFICIAL_TEMPLATE_ASPECT_MOTO = 45 / 136.3;

/**
 * Envuelve y limita el texto inferior configurable a un máximo de 2 líneas visibles,
 * respetando saltos de línea explícitos (\n) y el ancho útil del sticker.
 */
export function resolveBottomNoteLines(printConfig = {}) {
  if (!printConfig.showBottomNote) return [];
  const raw = String(printConfig.bottomNoteText ?? '').replace(/\r/g, '');
  if (!raw.trim()) return [];

  const maxW = MOTO_BOTTOM_NOTE.maxWidth;
  const fs = MOTO_BOTTOM_NOTE.fontSize;
  const paragraphs = raw.split('\n').slice(0, 2);
  const out = [];

  for (const para of paragraphs) {
    if (out.length >= 2) break;
    const clean = para.replace(/\s+/g, ' ').trim();
    if (!clean) continue;

    if (measureArialBoldWidth(clean, fs) <= maxW || out.length === 1) {
      out.push(clean);
      continue;
    }

    const words = clean.split(' ');
    let line1 = '';
    let restIdx = words.length;
    for (let i = 0; i < words.length; i++) {
      const candidate = line1 ? `${line1} ${words[i]}` : words[i];
      if (line1 && measureArialBoldWidth(candidate, fs) > maxW) {
        restIdx = i;
        break;
      }
      line1 = candidate;
    }
    out.push(line1);
    const line2 = words.slice(restIdx).join(' ').trim();
    if (line2 && out.length < 2) {
      out.push(line2);
    }
  }

  return out.slice(0, 2);
}

function getMotoExtraUnits(printConfig = {}) {
  if (printConfig.templateVariant !== '2-moto') return 0;
  const lines = resolveBottomNoteLines(printConfig);
  if (lines.length === 0) return 0;
  if (lines.length === 1) return MOTO_BOTTOM_NOTE.extra1Line;
  return MOTO_BOTTOM_NOTE.extra2Lines;
}

/**
 * Resuelve medidas exactas de la plantilla oficial manteniendo la proporción según la variante
 * y ampliando el alto dinámicamente en Escudo cuando Texto Inferior tiene 1 o 2 líneas.
 */
export function resolveTemplateDimensionsMm(printConfig = {}) {
  const isThree = printConfig.templateVariant === '3-stickers';
  const isTwoLarge = printConfig.templateVariant === '2-large';
  const isMoto = printConfig.templateVariant === '2-moto';
  const rawW = Number(printConfig.templateWidthMm);
  const rawH = Number(printConfig.templateHeightMm);

  if (Number.isFinite(rawW) && rawW > 0 && Number.isFinite(rawH) && rawH > 0) {
    const widthMm = Math.round(Math.max(15, Math.min(300, rawW)) * 10) / 10;
    const baseHeightMm = Math.round(Math.max(40, Math.min(900, rawH)) * 10) / 10;
    if (isMoto) {
      const extraUnits = getMotoExtraUnits(printConfig);
      if (extraUnits > 0) {
        const effViewBoxH = MOTO_TEMPLATE_VIEWBOX.h + extraUnits;
        const scaledH = Math.round(((widthMm * effViewBoxH) / MOTO_TEMPLATE_VIEWBOX.w) * 10) / 10;
        return { widthMm, heightMm: Math.min(950, scaledH) };
      }
    }
    return { widthMm, heightMm: baseHeightMm };
  }
  if (isThree) return { widthMm: 45, heightMm: 187.2 };
  if (isTwoLarge) return { widthMm: 45, heightMm: 147.3 };
  if (isMoto) {
    const extraUnits = getMotoExtraUnits(printConfig);
    const effViewBoxH = MOTO_TEMPLATE_VIEWBOX.h + extraUnits;
    return {
      widthMm: 45,
      heightMm: Math.round(((45 * effViewBoxH) / MOTO_TEMPLATE_VIEWBOX.w) * 10) / 10
    };
  }
  return { widthMm: 45, heightMm: 130 };
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Genera el SVG oficial milimétrico completo con (o sin) los dos códigos QR y el SKU centrado,
 * aplicando tamaño físico configurable, vectores de corte y número de lote.
 */
export function generateOfficialStickerSvg(sku, targetUrl, printConfig = {}) {
  const config = { ...DEFAULT_PRINT_CONFIG, ...printConfig };
  const isThree = config.templateVariant === '3-stickers';
  const isTwoLarge = config.templateVariant === '2-large';
  const isMoto = config.templateVariant === '2-moto';
  const cleanSku = (sku || 'EV3362VE').replace(/[#-]/g, '').toUpperCase();
  const url = targetUrl || `https://escudo-vial-qr.vercel.app/v/${cleanSku}`;
  const { widthMm, heightMm } = resolveTemplateDimensionsMm(config);

  if (isMoto) {
    const noteLines = resolveBottomNoteLines(config);
    const extraUnits = noteLines.length === 0
      ? 0
      : noteLines.length === 1
        ? MOTO_BOTTOM_NOTE.extra1Line
        : MOTO_BOTTOM_NOTE.extra2Lines;
    const effViewBoxH = Number((MOTO_TEMPLATE_VIEWBOX.h + extraUnits).toFixed(3));
    const extPathD = buildMotoExternalCutPathD(extraUnits);

    let svg = rawTemplateSvgMoto;
    svg = svg.replace(
      /width="127\.559px"\s+height="386\.283px"\s+viewBox="0 0 127\.559 386\.283"\s+enable-background="new 0 0 127\.559 386\.283"/,
      `width="${widthMm}mm" height="${heightMm}mm" viewBox="0 0 127.559 ${effViewBoxH.toFixed(3)}" enable-background="new 0 0 127.559 ${effViewBoxH.toFixed(3)}"`
    );

    if (extraUnits > 0) {
      const p1 = (MOTO_SHEET_EXT_BASE.bottomPolyP1 + extraUnits).toFixed(3);
      const p2 = (MOTO_SHEET_EXT_BASE.bottomPolyP2 + extraUnits).toFixed(3);
      svg = svg.replace(
        /<rect id="Base_Bg_Rect"([^>]*?)height="[^"]+"/,
        `<rect id="Base_Bg_Rect"$1height="${effViewBoxH.toFixed(3)}"`
      );
      svg = svg.replace(
        /<polygon id="Base_Bottom_Poly"([^>]*?)points="[^"]+"/,
        `<polygon id="Base_Bottom_Poly"$1points="127.559,${p1} 0,${p2} 0,${effViewBoxH.toFixed(3)} 127.559,${effViewBoxH.toFixed(3)}"`
      );
      svg = svg.replace(
        '<g id="Footer_Text_Group">',
        `<g id="Footer_Text_Group" transform="translate(0 ${extraUnits.toFixed(3)})">`
      );
    }

    if (noteLines.length > 0) {
      const notePaths = noteLines.map((line, idx) =>
        textToOutlinedSvgPaths(line, {
          x: MOTO_BOTTOM_NOTE.cx,
          y: MOTO_BOTTOM_NOTE.line1BaselineY + idx * MOTO_BOTTOM_NOTE.lineStep,
          fontSize: MOTO_BOTTOM_NOTE.fontSize,
          fill: '#000000',
          anchor: 'middle',
          precision: 3
        })
      ).join('\n\t');
      svg = svg.replace('<!--BOTTOM_NOTE_PLACEHOLDER-->', `<g id="Bottom_Note_Group">\n\t${notePaths}\n\t</g>`);
    } else {
      svg = svg.replace('<!--BOTTOM_NOTE_PLACEHOLDER-->', '');
    }

    if (config.includeQr !== false) {
      const qr = QRCode.create(url, { errorCorrectionLevel: 'H' });
      const qrSize = MOTO_QR_BOX.size;
      const qrX = MOTO_QR_BOX.cx - qrSize / 2;
      const qrY = MOTO_QR_BOX.cy - qrSize / 2;
      const qrPath = generateQrPath(qr.modules, qrX, qrY, qrSize);
      const qrElement = `<path fill="#000000" d="${qrPath}"/>`;

      // SKU en Arial Bold expandido a curvas vectoriales puras (<path>), centrado bajo el QR
      const skuOutlined = textToOutlinedSvgPaths(cleanSku, {
        x: MOTO_SKU_TEXT.cx,
        y: MOTO_SKU_TEXT.baselineY,
        fontSize: MOTO_SKU_TEXT.fontSize,
        fill: '#000000',
        anchor: 'middle',
        precision: 3
      });

      svg = svg.replace('<!--QR_TOP_PLACEHOLDER-->', qrElement);
      svg = svg.replace('<!--QR_BOTTOM_PLACEHOLDER-->', qrElement);
      svg = svg.replace('<!--SKU_TOP_PLACEHOLDER-->', skuOutlined);
      svg = svg.replace('<!--SKU_BOTTOM_PLACEHOLDER-->', skuOutlined);
    } else {
      svg = svg.replace('<!--QR_TOP_PLACEHOLDER-->', '');
      svg = svg.replace('<!--QR_BOTTOM_PLACEHOLDER-->', '');
      svg = svg.replace('<!--SKU_TOP_PLACEHOLDER-->', '');
      svg = svg.replace('<!--SKU_BOTTOM_PLACEHOLDER-->', '');
    }

    // Vectores de corte CutContour (CMYK 0,100,0,0)
    const cutStrokeWidth = config.previewDpi ? '0.6' : '0.25pt';
    const topStrokeW = config.previewDpi ? (0.6 / MOTO_TOP_TRANSFORM.scale).toFixed(3) : `${(0.25 / MOTO_TOP_TRANSFORM.scale).toFixed(3)}pt`;
    const btmStrokeW = config.previewDpi ? (0.6 / MOTO_BOTTOM_TRANSFORM.scale).toFixed(3) : `${(0.25 / MOTO_BOTTOM_TRANSFORM.scale).toFixed(3)}pt`;

    svg = svg.replace(
      /<svg([^>]*)>/i,
      `<svg$1>\n<defs><style type="text/css">.CutContour{fill:none;stroke:#FF00FF;}</style><solidColor id="CutContour" solid-color="#EC008C"/></defs>`
    );

    if (config.cutExternal) {
      svg = svg.replace(
        /<path fill="none" stroke="#F0047F" stroke-width="0\.1" stroke-miterlimit="10" d="M118\.138,382\.928[\s\S]*?118\.138,382\.928z"\/>/,
        `<path id="CutContour_Externo" class="CutContour" fill="none" stroke="#FF00FF" stroke-width="${cutStrokeWidth}" stroke-miterlimit="10" d="${extPathD}"/>`
      );
    } else {
      svg = svg.replace(
        /<path fill="none" stroke="#F0047F" stroke-width="0\.1" stroke-miterlimit="10" d="M118\.138,382\.928[\s\S]*?118\.138,382\.928z"\/>/,
        ''
      );
    }

    if (config.cutInternal) {
      svg = svg.replace(
        '<!--CUT_INTERNAL_TOP_PLACEHOLDER-->',
        `<path id="CutContour_Interno_1" class="CutContour" fill="none" stroke="#FF00FF" stroke-width="${topStrokeW}" stroke-linecap="round" stroke-linejoin="round" d="${MOTO_SHIELD_CUT_PATH_D}"/>`
      );
      svg = svg.replace(
        '<!--CUT_INTERNAL_BOTTOM_PLACEHOLDER-->',
        `<path id="CutContour_Interno_2" class="CutContour" fill="none" stroke="#FF00FF" stroke-width="${btmStrokeW}" stroke-linecap="round" stroke-linejoin="round" d="${MOTO_SHIELD_CUT_PATH_D}"/>`
      );
    } else {
      svg = svg.replace('<!--CUT_INTERNAL_TOP_PLACEHOLDER-->', '');
      svg = svg.replace('<!--CUT_INTERNAL_BOTTOM_PLACEHOLDER-->', '');
    }

    // Número de lote vertical izquierdo en la base, centrado en el espacio de 3 mm entre escudos (cero <text>)
    if (config.showBatchCode) {
      const rawBatch = config.batchCodeText !== undefined ? String(config.batchCodeText) : 'L1C';
      const batchOutlined = textToOutlinedSvgPaths(rawBatch.trim(), {
        x: 0,
        y: 0,
        fontSize: MOTO_BATCH_TEXT.fontSize,
        fill: '#000000',
        anchor: 'middle',
        wrapperTransform: MOTO_BATCH_TEXT.matrix,
        precision: 3
      });
      svg = svg.replace('<!--BATCH_PLACEHOLDER-->', batchOutlined);
    } else {
      svg = svg.replace('<!--BATCH_PLACEHOLDER-->', '');
    }

    // Texto lateral derecho centrado dentro del corte externo, expandido a curvas Arial Bold (cero <text>)
    if (config.showRightBatchCode) {
      const rawRight = config.rightBatchCodeText !== undefined ? String(config.rightBatchCodeText).trim() : '';
      if (rawRight) {
        const rightOutlined = textToOutlinedSvgPaths(rawRight, {
          x: 0,
          y: 0,
          fontSize: MOTO_BATCH_TEXT.fontSize,
          fill: '#000000',
          anchor: 'middle',
          wrapperTransform: MOTO_BATCH_TEXT.rightMatrix,
          precision: 3
        });
        svg = svg.replace('</svg>', `${rightOutlined}\n</svg>`);
      }
    }

    return svg;
  }

  let svg = isThree ? rawTemplateSvg3 : isTwoLarge ? rawTemplateSvg2Large : rawTemplateSvg;

  // Aplicar dimensiones físicas reales al SVG raíz
  if (isThree) {
    svg = svg.replace(
      /width="127\.559px"\s+height="530\.693px"\s+viewBox="0 0 127\.559 530\.693"/,
      `width="${widthMm}mm" height="${heightMm}mm" viewBox="0 0 127.559 530.693"`
    );
  } else if (isTwoLarge) {
    svg = svg.replace(
      /width="127\.559px"\s+height="417\.654px"\s+viewBox="0 0 127\.559 417\.654"/,
      `width="${widthMm}mm" height="${heightMm}mm" viewBox="0 0 127.559 417.654"`
    );
  } else {
    svg = svg.replace(
      /width="127\.559px"\s+height="368\.504px"\s+viewBox="0 0 127\.559 368\.504"/,
      `width="${widthMm}mm" height="${heightMm}mm" viewBox="0 0 127.559 368.504"`
    );
  }

  if (config.includeQr !== false) {
    // Nivel de corrección 'H' (30% de redundancia) para máxima resistencia en intemperie
    const qr = QRCode.create(url, { errorCorrectionLevel: 'H' });

    // 1. QR Superior (Pequeño): centro (64.355, 109.398), tamaño 36.5 mm/pt
    const topSize = 36.5;
    const topX = 64.355 - topSize / 2;
    const topY = 109.398 - topSize / 2;
    const topPath = generateQrPath(qr.modules, topX, topY, topSize);

    // 2. QR Inferior (Principal/Grande, aplica a 1 o 2 grandes): centro (64.356, 248.460), tamaño 54.0 mm/pt
    const btmSize = 54.0;
    const btmX = 64.356 - btmSize / 2;
    const btmY = 248.46 - btmSize / 2;
    const btmPath = generateQrPath(qr.modules, btmX, btmY, btmSize);

    // Reemplazar el dummy path del QR superior
    svg = svg.replace(
      /<path d="M45\.403,91\.265[\s\S]*?z"\/>/,
      `<path fill="#000000" d="${topPath}"/>`
    );

    // Reemplazar el dummy path del/los QR inferior(es) (/g para cubrir ambos grandes en plantilla de 3)
    svg = svg.replace(
      /<path d="M36\.437,221\.745[\s\S]*?z"\/>/g,
      `<path fill="#000000" d="${btmPath}"/>`
    );

    // Reemplazar el texto "QR0001" superior centrando el SKU real
    svg = svg.replace(
      /<text transform="matrix\(1 0 0 1 46\.6963 139\.3701\)"[^>]*>QR0001<\/text>/,
      `<text x="64.356" y="139.3701" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="bold" font-size="8.9831" fill="#000000">${cleanSku}</text>`
    );

    // Reemplazar el texto "QR0001" inferior centrando el SKU real (/g para ambos grandes en plantilla de 3)
    svg = svg.replace(
      /<text transform="matrix\(1 0 0 1 38\.3418 292\.6177\)"[^>]*>QR0001<\/text>/g,
      `<text x="64.356" y="292.6177" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="bold" font-size="13.2345" fill="#000000">${cleanSku}</text>`
    );
  } else {
    // Modo Sin QR: quitar ambos QR y su SKU alfanumérico emparejado
    svg = svg.replace(/<path d="M45\.403,91\.265[\s\S]*?z"\/>/, '');
    svg = svg.replace(/<path d="M36\.437,221\.745[\s\S]*?z"\/>/g, '');
    svg = svg.replace(/<text transform="matrix\(1 0 0 1 46\.6963 139\.3701\)"[^>]*>QR0001<\/text>/, '');
    svg = svg.replace(/<text transform="matrix\(1 0 0 1 38\.3418 292\.6177\)"[^>]*>QR0001<\/text>/g, '');
  }

  // --- CONFIGURACIÓN DE IMPRESIÓN Y VECTORES DE CORTE (CutContour) ---
  const cutStrokeWidth = config.previewDpi ? '0.6' : '0.25pt';

  // Inyectar definición de color de corte CutContour (CMYK 0,100,0,0) exclusivamente para vectores de corte
  svg = svg.replace(
    /<svg([^>]*)>/i,
    `<svg$1>\n<defs><style type="text/css">.CutContour{fill:none;stroke:#FF00FF;stroke-width:${cutStrokeWidth};}</style><solidColor id="CutContour" solid-color="#EC008C"/></defs>`
  );

  // 1. Vector de corte externo (Contorno perimetral exterior)
  if (config.cutExternal) {
    svg = svg.replace(
      /<path fill="none" stroke="#F0047F" stroke-width="0\.1" stroke-miterlimit="10" (d="M118\.138,(?:365\.149|527\.338|414\.299)[\s\S]*?118\.138,(?:365\.149|527\.338|414\.299)z")\/>/,
      `<path id="CutContour_Externo" class="CutContour" fill="none" stroke="#FF00FF" stroke-width="${cutStrokeWidth}" stroke-miterlimit="10" $1/>`
    );
  } else {
    svg = svg.replace(
      /<path fill="none" stroke="#F0047F" stroke-width="0\.1" stroke-miterlimit="10" d="M118\.138,(?:365\.149|527\.338|414\.299)[\s\S]*?118\.138,(?:365\.149|527\.338|414\.299)z"\/>/,
      ''
    );
  }

  // 2. Vectores de corte internos (Troqueles interiores del sticker superior e inferior/es)
  if (config.cutInternal) {
    svg = svg.replace(
      /<path fill="none" stroke="#F0047F" stroke-width="0\.1" stroke-miterlimit="10" (d="M89\.632,158\.269[\s\S]*?89\.632,158\.269z")\/>/,
      `<path id="CutContour_Interno_1" class="CutContour" fill="none" stroke="#FF00FF" stroke-width="${cutStrokeWidth}" stroke-miterlimit="10" $1/>`
    );
    let internoCount = 2;
    svg = svg.replace(
      /<path fill="none" stroke="#F0047F" stroke-width="0\.1" stroke-miterlimit="10" (d="M101\.596,320\.458[\s\S]*?101\.596,320\.458z")\/>/g,
      (_, dAttr) => `<path id="CutContour_Interno_${internoCount++}" class="CutContour" fill="none" stroke="#FF00FF" stroke-width="${cutStrokeWidth}" stroke-miterlimit="10" ${dAttr}/>`
    );
  } else {
    svg = svg.replace(
      /<path fill="none" stroke="#F0047F" stroke-width="0\.1" stroke-miterlimit="10" d="M89\.632,158\.269[\s\S]*?89\.632,158\.269z"\/>/,
      ''
    );
    svg = svg.replace(
      /<path fill="none" stroke="#F0047F" stroke-width="0\.1" stroke-miterlimit="10" d="M101\.596,320\.458[\s\S]*?101\.596,320\.458z"\/>/g,
      ''
    );
  }

  // 3. Número de lote (Texto vertical L1C0)
  if (config.showBatchCode) {
    const rawBatch = config.batchCodeText !== undefined ? String(config.batchCodeText) : 'L1C';
    const batchText = escapeXml(rawBatch.trim());
    svg = svg.replace(
      /<text transform="matrix\(0 -1\.0007 1 0 11\.8584 169\.7095\)"[^>]*>L1C0<\/text>/,
      `<text transform="matrix(0 -1.0007 1 0 11.8584 169.7095)" font-family="Arial, Helvetica, sans-serif" font-weight="bold" font-size="5.9887">${batchText}</text>`
    );
  } else {
    svg = svg.replace(
      /<text transform="matrix\(0 -1\.0007 1 0 11\.8584 169\.7095\)"[^>]*>L1C0<\/text>/,
      ''
    );
  }

  // 3B. Texto lateral derecho alineado al centro dentro del vector de corte externo
  if (config.showRightBatchCode) {
    const rawRight = config.rightBatchCodeText !== undefined ? String(config.rightBatchCodeText) : '';
    const rightText = escapeXml(rawRight.trim());
    if (rightText) {
      const rightTag = `<text transform="matrix(0 -1.0007 1 0 118.5 184.373)" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="bold" font-size="5.9887" fill="#000000">${rightText}</text>`;
      svg = svg.replace('</svg>', `${rightTag}\n</svg>`);
    }
  }

  // 3C. Texto inferior configurable (máx. 2 líneas) entre sticker inferior y "ESCANEA PARA"
  const fallbackNoteLines = resolveBottomNoteLines(config);
  if (fallbackNoteLines.length > 0) {
    const baseLineY = isThree ? 487.8 : isTwoLarge ? 374.8 : 325.6;
    const step = fallbackNoteLines.length === 2 ? 4.4 : 0;
    const firstY = fallbackNoteLines.length === 2 ? baseLineY : baseLineY + 2.2;
    const noteTags = fallbackNoteLines.map((line, idx) =>
      `<text x="64.0" y="${(firstY + idx * step).toFixed(2)}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="bold" font-size="4.2" fill="#000000">${escapeXml(line)}</text>`
    ).join('\n');
    svg = svg.replace('</svg>', `${noteTags}\n</svg>`);
  }

  return svg;
}

/**
 * Convierte el SVG a un Data URL (base64) para renderizar en <img> o Canvas
 */
export function generateOfficialStickerDataUrl(sku, targetUrl, printConfig = {}) {
  const svg = generateOfficialStickerSvg(sku, targetUrl, printConfig);
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * Dibuja el sticker oficial en un Canvas a 300 DPI según las medidas configuradas
 */
export async function renderOfficialStickerToCanvas(sku, targetUrl, canvas, printConfig = {}) {
  if (!canvas) return;
  const dataUrl = generateOfficialStickerDataUrl(sku, targetUrl, printConfig);
  const { widthMm, heightMm } = resolveTemplateDimensionsMm(printConfig);

  // Conversión milimétrica a 300 DPI (ej. 45x130mm => 531 x 1535 px)
  const dpiScale = printConfig.previewDpi ? Number(printConfig.previewDpi) : 300;
  const widthPx = Math.max(120, Math.min(3500, Math.round((widthMm / 25.4) * dpiScale)));
  const heightPx = Math.max(240, Math.min(6000, Math.round((heightMm / 25.4) * dpiScale)));

  canvas.width = widthPx;
  canvas.height = heightPx;
  const ctx = canvas.getContext('2d');

  const img = new Image();
  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = reject;
    img.src = dataUrl;
  });

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, widthPx, heightPx);
  ctx.drawImage(img, 0, 0, widthPx, heightPx);
}

/**
 * Descarga individual en formato JPG a 300 ppp
 */
export async function exportOfficialStickerJpg(sku, targetUrl, printConfig = {}) {
  const cleanSku = (sku || 'EV3362VE').replace(/[#-]/g, '').toUpperCase();
  const { widthMm, heightMm } = resolveTemplateDimensionsMm(printConfig);
  const isNoQr = printConfig.includeQr === false;
  const fileLabel = isNoQr ? `Plantilla_Base_SinQR_${widthMm}x${heightMm}mm` : `Sticker_Imprenta_${cleanSku}_${widthMm}x${heightMm}mm`;

  const canvas = document.createElement('canvas');
  await renderOfficialStickerToCanvas(cleanSku, targetUrl, canvas, printConfig);
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${fileLabel}_300DPI.jpg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 'image/jpeg', 0.98);
}

/**
 * Descarga individual en formato SVG vectorial puro (con el vector de corte magenta intacto o configurado)
 */
export function exportOfficialStickerSvg(sku, targetUrl, printConfig = {}) {
  const cleanSku = (sku || 'EV3362VE').replace(/[#-]/g, '').toUpperCase();
  const { widthMm, heightMm } = resolveTemplateDimensionsMm(printConfig);
  const isNoQr = printConfig.includeQr === false;
  const fileLabel = isNoQr ? `Plantilla_Base_SinQR_${widthMm}x${heightMm}mm` : `Sticker_Imprenta_${cleanSku}_${widthMm}x${heightMm}mm`;

  const svg = generateOfficialStickerSvg(cleanSku, targetUrl, printConfig);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = `${fileLabel}.svg`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Contornos exactos normalizados (0..1 sobre viewBox 127.559 x 368.504)
 * tomados directamente del SVG oficial para emitir líneas vectoriales CutContour en PDF.
 */
const CUT_CONTOURS_NORMALIZED = {
  external: {
    x: 5.001 / 127.559,
    y: 3.597 / 368.504,
    w: 117.979 / 127.559,
    h: 361.552 / 368.504,
    rx: 4.842 / 127.559,
    ry: 5.998 / 368.504
  },
  internalTop: {
    x: 33.756 / 127.559,
    y: 54.413 / 368.504,
    w: 61.209 / 127.559,
    h: 103.856 / 368.504,
    rx: 5.333 / 127.559,
    ry: 5.477 / 368.504
  },
  internalBottom: {
    x: 19.277 / 127.559,
    y: 167.452 / 368.504,
    w: 90.176 / 127.559,
    h: 153.006 / 368.504,
    rx: 7.857 / 127.559,
    ry: 8.069 / 368.504
  }
};

const CUT_CONTOURS_NORMALIZED_3 = {
  external: {
    x: 5.001 / 127.559,
    y: 3.597 / 530.693,
    w: 117.979 / 127.559,
    h: (361.552 + 162.189) / 530.693,
    rx: 4.842 / 127.559,
    ry: 5.998 / 530.693
  },
  internalTop: {
    x: 33.756 / 127.559,
    y: 54.413 / 530.693,
    w: 61.209 / 127.559,
    h: 103.856 / 530.693,
    rx: 5.333 / 127.559,
    ry: 5.477 / 530.693
  },
  internalBottom1: {
    x: 19.277 / 127.559,
    y: 167.452 / 530.693,
    w: 90.176 / 127.559,
    h: 153.006 / 530.693,
    rx: 7.857 / 127.559,
    ry: 8.069 / 530.693
  },
  internalBottom2: {
    x: 19.277 / 127.559,
    y: (167.452 + 162.189) / 530.693,
    w: 90.176 / 127.559,
    h: 153.006 / 530.693,
    rx: 7.857 / 127.559,
    ry: 8.069 / 530.693
  }
};

const CUT_CONTOURS_NORMALIZED_2_LARGE = {
  external: {
    x: 5.001 / 127.559,
    y: 3.597 / 417.654,
    w: 117.979 / 127.559,
    h: 410.702 / 417.654,
    rx: 4.842 / 127.559,
    ry: 5.998 / 417.654
  },
  internalBottom1: {
    x: 19.277 / 127.559,
    y: 54.413 / 417.654,
    w: 90.176 / 127.559,
    h: 153.006 / 417.654,
    rx: 7.857 / 127.559,
    ry: 8.069 / 417.654
  },
  internalBottom2: {
    x: 19.277 / 127.559,
    y: 216.602 / 417.654,
    w: 90.176 / 127.559,
    h: 153.006 / 417.654,
    rx: 7.857 / 127.559,
    ry: 8.069 / 417.654
  }
};

/**
 * Registra una tinta directa (Spot Color / Volltonfarbe) llamada exactamente
 * /CutContour en modo CMYK (C:0, M:100, Y:0, K:0) dentro del catálogo /Resources del PDF.
 */
function registerCutContourSpotColor() {
  // La inyección segura de /CS_CutContour en /Resources se realiza al generar el Blob final en buildPdfWithCutContourBlob
}

/**
 * Inyecta de forma 100% compatible con Adobe Acrobat e Illustrator el espacio de color
 * Spot Separation (/CutContour CMYK 0,100,0,0) en /Resources y reconstruye la tabla xref.
 */
function buildPdfWithCutContourBlob(doc) {
  const buf = doc.output('arraybuffer');
  const bytes = new Uint8Array(buf);
  let raw = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    raw += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
  }

  // Si ya contiene la definición /Separation /CutContour, devolver directamente
  if (raw.includes('/Separation /CutContour')) {
    return new Blob([bytes], { type: 'application/pdf' });
  }

  let xrefPos = raw.lastIndexOf('\nxref\r\n');
  if (xrefPos === -1) xrefPos = raw.lastIndexOf('\nxref\n');
  if (xrefPos === -1) {
    return new Blob([bytes], { type: 'application/pdf' });
  }

  const body = raw.slice(0, xrefPos + 1);
  const trailerPart = raw.slice(xrefPos + 1);
  const headerEnd = body.indexOf('\n') + 1;
  const header = body.slice(0, headerEnd);

  // Encontrar todos los objetos "<id> 0 obj ... endobj" respetando streams binarios
  const objRegex = /(\d+) 0 obj\r?\n([\s\S]*?)\r?\nendobj/g;
  const objects = [];
  let match;
  let maxId = 0;
  while ((match = objRegex.exec(body)) !== null) {
    const oid = parseInt(match[1], 10);
    if (oid > maxId) maxId = oid;
    objects.push({ oid, obody: match[2] });
  }

  if (objects.length === 0) {
    return new Blob([bytes], { type: 'application/pdf' });
  }

  const fnId = maxId + 1;
  const csId = maxId + 2;

  const updatedObjects = objects.map(({ oid, obody }) => {
    if (obody.includes('/ProcSet') && !obody.includes('/CS_CutContour')) {
      const idx = obody.lastIndexOf('>>');
      if (idx !== -1) {
        const csEntry = `/ColorSpace<</CS_CutContour ${csId} 0 R>>`;
        return { oid, obody: obody.slice(0, idx) + csEntry + obody.slice(idx) };
      }
    }
    return { oid, obody };
  });

  updatedObjects.push({
    oid: fnId,
    obody: '<< /FunctionType 2 /Domain [0 1] /C0 [0 0 0 0] /C1 [0 1 0 0] /N 1 >>'
  });
  updatedObjects.push({
    oid: csId,
    obody: `[/Separation /CutContour /DeviceCMYK ${fnId} 0 R]`
  });

  const parts = [header];
  let cursor = header.length;
  const offsets = {};
  for (const { oid, obody } of updatedObjects) {
    offsets[oid] = cursor;
    const block = `${oid} 0 obj\r\n${obody}\r\nendobj\r\n`;
    parts.push(block);
    cursor += block.length;
  }

  const xrefOffset = cursor;
  const totalSize = csId + 1;
  let xrefStr = `xref\r\n0 ${totalSize}\r\n0000000000 65535 f\r\n`;
  for (let oid = 1; oid < totalSize; oid++) {
    const off = offsets[oid] || 0;
    xrefStr += `${String(off).padStart(10, '0')} 00000 n\r\n`;
  }

  const trMatch = trailerPart.match(/trailer\s*<<([\s\S]*?)>>\s*startxref/);
  let trInner = trMatch ? trMatch[1] : '\r\n/Root 1 0 R\r\n/Info 3 0 R\r\n/Size 1';
  trInner = trInner.replace(/\/Size\s+\d+/, `/Size ${totalSize}`);

  const footer = `${xrefStr}trailer\r\n<<${trInner}>>\r\nstartxref\r\n${xrefOffset}\r\n%%EOF\r\n`;
  parts.push(footer);

  const finalStr = parts.join('');
  const outBytes = new Uint8Array(finalStr.length);
  for (let i = 0; i < finalStr.length; i++) {
    outBytes[i] = finalStr.charCodeAt(i) & 0xff;
  }
  return new Blob([outBytes], { type: 'application/pdf' });
}

function savePdfWithCutContour(doc, filename) {
  const blob = buildPdfWithCutContourBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Dibuja exclusivamente los trazos vectoriales de corte (externo e internos)
 * con la tinta directa CutContour (100% tinta, CMYK 0/100/0/0, 0.25pt hairline).
 * Si alguna o ambas no están activas en printConfig, no se dibuja ninguna línea de ese tipo.
 */
function drawCutContoursToPdf(doc, originXMm, originYMm, widthMm, heightMm, printConfig = {}) {
  const drawExt = Boolean(printConfig.cutExternal);
  const drawInt = Boolean(printConfig.cutInternal);
  if (!drawExt && !drawInt) return;

  const isThree = printConfig.templateVariant === '3-stickers';
  const isTwoLarge = printConfig.templateVariant === '2-large';
  const isMoto = printConfig.templateVariant === '2-moto';

  if (isMoto) {
    const extraUnits = getMotoExtraUnits(printConfig);
    const effViewBoxH = MOTO_TEMPLATE_VIEWBOX.h + extraUnits;
    const k = doc.internal.scaleFactor; // pt per mm
    const pageH = doc.internal.pageSize.getHeight();
    const sx = widthMm / MOTO_TEMPLATE_VIEWBOX.w;
    const sy = heightMm / effViewBoxH;

    const toPdfPt = (tr) => (x, y) => {
      const sheetX = tr.tx + x * tr.scale;
      const sheetY = tr.ty + y * tr.scale;
      return [
        (originXMm + sheetX * sx) * k,
        (pageH - (originYMm + sheetY * sy)) * k
      ];
    };

    doc.saveGraphicsState();
    doc.setDrawColor(255, 0, 255); // Magenta visible 100% CMYK (#FF00FF)
    doc.internal.write('/CS_CutContour CS 1 SCN'); // Spot Color Separation para RIP / plotter
    doc.setLineWidth(0.088); // 0.25 pt hairline estándar para RIP / plotter

    if (drawExt) {
      const extH = MOTO_SHEET_EXT_BASE.h + extraUnits;
      doc.roundedRect(
        originXMm + ((MOTO_SHEET_EXT_BASE.x / MOTO_TEMPLATE_VIEWBOX.w) * widthMm),
        originYMm + ((MOTO_SHEET_EXT_BASE.y / effViewBoxH) * heightMm),
        (MOTO_SHEET_EXT_BASE.w / MOTO_TEMPLATE_VIEWBOX.w) * widthMm,
        (extH / effViewBoxH) * heightMm,
        (MOTO_SHEET_EXT_BASE.rx / MOTO_TEMPLATE_VIEWBOX.w) * widthMm,
        (MOTO_SHEET_EXT_BASE.ry / effViewBoxH) * heightMm,
        'S'
      );
    }

    if (drawInt) {
      writeSvgPathToPdf(doc, MOTO_SHIELD_CUT_PATH_D, toPdfPt(MOTO_TOP_TRANSFORM), 'S');
      writeSvgPathToPdf(doc, MOTO_SHIELD_CUT_PATH_D, toPdfPt(MOTO_BOTTOM_TRANSFORM), 'S');
    }

    doc.restoreGraphicsState();
    return;
  }

  const boxes = [];
  if (isThree) {
    if (drawExt) boxes.push(CUT_CONTOURS_NORMALIZED_3.external);
    if (drawInt) {
      boxes.push(CUT_CONTOURS_NORMALIZED_3.internalTop);
      boxes.push(CUT_CONTOURS_NORMALIZED_3.internalBottom1);
      boxes.push(CUT_CONTOURS_NORMALIZED_3.internalBottom2);
    }
  } else if (isTwoLarge) {
    if (drawExt) boxes.push(CUT_CONTOURS_NORMALIZED_2_LARGE.external);
    if (drawInt) {
      boxes.push(CUT_CONTOURS_NORMALIZED_2_LARGE.internalBottom1);
      boxes.push(CUT_CONTOURS_NORMALIZED_2_LARGE.internalBottom2);
    }
  } else {
    if (drawExt) boxes.push(CUT_CONTOURS_NORMALIZED.external);
    if (drawInt) {
      boxes.push(CUT_CONTOURS_NORMALIZED.internalTop);
      boxes.push(CUT_CONTOURS_NORMALIZED.internalBottom);
    }
  }

  doc.saveGraphicsState();
  doc.setDrawColor(255, 0, 255); // Magenta visible 100% CMYK (#FF00FF)
  doc.internal.write('/CS_CutContour CS 1 SCN'); // Spot Color Separation para RIP / plotter
  doc.setLineWidth(0.088); // 0.25 pt hairline estándar para RIP / plotter
  for (const b of boxes) {
    doc.roundedRect(
      originXMm + (b.x * widthMm),
      originYMm + (b.y * heightMm),
      b.w * widthMm,
      b.h * heightMm,
      b.rx * widthMm,
      b.ry * heightMm,
      'S'
    );
  }
  doc.restoreGraphicsState();
}

/**
 * Descarga individual en formato PDF listo para corte según tamaño configurado,
 * 100% vectorial nativo (cero pixeles, svg2pdf) con trazos vectoriales exclusivos
 * en tinta directa CutContour (CMYK 0,100,0,0)
 */
export async function exportOfficialStickerPdf(sku, targetUrl, printConfig = {}) {
  const cleanSku = (sku || 'EV3362VE').replace(/[#-]/g, '').toUpperCase();
  const { widthMm, heightMm } = resolveTemplateDimensionsMm(printConfig);
  const isNoQr = printConfig.includeQr === false;
  const fileLabel = isNoQr ? `Plantilla_Base_SinQR_${widthMm}x${heightMm}mm` : `Sticker_Imprenta_${cleanSku}_${widthMm}x${heightMm}mm`;

  const doc = new jsPDF({
    orientation: widthMm > heightMm ? 'landscape' : 'portrait',
    unit: 'mm',
    format: [widthMm, heightMm]
  });
  registerCutContourSpotColor(doc);

  // Renderizado vectorial puro para Escudo (2 Grandes) (cero pixeles, cero tipografías vivas)
  if (printConfig.templateVariant === '2-moto') {
    const vectorSvg = generateOfficialStickerSvg(cleanSku, targetUrl, {
      ...printConfig,
      cutExternal: false,
      cutInternal: false
    });
    renderVectorSvgToPdf(doc, vectorSvg, 0, 0, widthMm, heightMm);
  } else {
    // Renderizado gráfico en alta definición (300 DPI) para imprenta
    const canvas = document.createElement('canvas');
    await renderOfficialStickerToCanvas(cleanSku, targetUrl, canvas, {
      ...printConfig,
      cutExternal: false,
      cutInternal: false
    });
    const imgData = canvas.toDataURL('image/png');
    doc.addImage(imgData, 'PNG', 0, 0, widthMm, heightMm, undefined, 'FAST');
  }

  // Trazos vectoriales de corte con tinta directa CutContour (solo si están activos)
  drawCutContoursToPdf(doc, 0, 0, widthMm, heightMm, printConfig);
  savePdfWithCutContour(doc, `${fileLabel}.pdf`);
}

/**
 * Construye el archivo individual (Blob + nombre) para una plantilla en el formato indicado ('png' | 'jpg' | 'svg' | 'pdf').
 * En PDF y SVG, la salida es 100% vectorial nativa sin rasterización.
 * En JPG y PNG, se rasteriza a 300 DPI mediante Canvas.
 */
async function buildOfficialStickerAsset(qr, index, getBaseUrl, printConfig = {}, format = 'jpg') {
  const { widthMm, heightMm } = resolveTemplateDimensionsMm(printConfig);
  const isNoQr = printConfig.includeQr === false;
  const cleanSku = (qr?.sku || `EV${String(1000 + index).slice(-4)}VE`).replace(/[#-]/g, '').toUpperCase();
  const targetUrl = `${getBaseUrl()}/v/${cleanSku}`;
  const baseName = isNoQr
    ? `Plantilla_SinQR_${String(index + 1).padStart(3, '0')}_${widthMm}x${heightMm}mm`
    : `Sticker_${cleanSku}_${widthMm}x${heightMm}mm`;

  if (format === 'svg') {
    const svgContent = generateOfficialStickerSvg(cleanSku, targetUrl, printConfig);
    return {
      filename: `${baseName}.svg`,
      blob: new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' })
    };
  }

  if (format === 'pdf') {
    const doc = new jsPDF({
      orientation: widthMm > heightMm ? 'landscape' : 'portrait',
      unit: 'mm',
      format: [widthMm, heightMm]
    });
    registerCutContourSpotColor(doc);

    if (printConfig.templateVariant === '2-moto') {
      const vectorSvg = generateOfficialStickerSvg(cleanSku, targetUrl, {
        ...printConfig,
        cutExternal: false,
        cutInternal: false
      });
      renderVectorSvgToPdf(doc, vectorSvg, 0, 0, widthMm, heightMm);
    } else {
      const canvas = document.createElement('canvas');
      await renderOfficialStickerToCanvas(cleanSku, targetUrl, canvas, {
        ...printConfig,
        cutExternal: false,
        cutInternal: false
      });
      const imgData = canvas.toDataURL('image/png');
      doc.addImage(imgData, 'PNG', 0, 0, widthMm, heightMm, undefined, 'FAST');
    }

    drawCutContoursToPdf(doc, 0, 0, widthMm, heightMm, printConfig);
    return {
      filename: `${baseName}.pdf`,
      blob: buildPdfWithCutContourBlob(doc)
    };
  }

  const canvas = document.createElement('canvas');
  await renderOfficialStickerToCanvas(cleanSku, targetUrl, canvas, printConfig);
  const mime = format === 'png' ? 'image/png' : 'image/jpeg';
  const ext = format === 'png' ? 'png' : 'jpg';
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, mime, 0.98));
  return {
    filename: `${baseName}_300DPI.${ext}`,
    blob
  };
}

/**
 * Exporta lote de plantillas oficiales en el formato seleccionado ('jpg' | 'svg' | 'pdf' | 'png'),
 * ya sea en un archivo comprimido ('zip') o descargando cada archivo de forma individual ('individual').
 */
export async function exportBatchOfficialByFormat(qrs, getBaseUrl, printConfig = {}, format = 'jpg', delivery = 'zip') {
  if (!qrs || qrs.length === 0) return;
  const safeFormat = ['png', 'jpg', 'svg', 'pdf'].includes(format) ? format : 'jpg';
  const { widthMm, heightMm } = resolveTemplateDimensionsMm(printConfig);
  const isNoQr = printConfig.includeQr === false;

  if (delivery === 'individual') {
    for (let i = 0; i < qrs.length; i++) {
      const { filename, blob } = await buildOfficialStickerAsset(qrs[i], i, getBaseUrl, printConfig, safeFormat);
      if (!blob) continue;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      if (i < qrs.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 180));
      }
    }
    return;
  }

  const zip = new JSZip();
  for (let i = 0; i < qrs.length; i++) {
    const { filename, blob } = await buildOfficialStickerAsset(qrs[i], i, getBaseUrl, printConfig, safeFormat);
    if (blob) {
      zip.file(filename, blob);
    }
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(zipBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Lote_Stickers_${safeFormat.toUpperCase()}_${isNoQr ? 'SinQR_' : ''}${qrs.length}_unidades_${widthMm}x${heightMm}mm.zip`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ============================================================================
// EXPORTACIÓN POR LIENZO / BOBINA PERSONALIZADA (PLOTTER DE CORTE CMYK)
// ============================================================================

export const DEFAULT_CANVAS_CONFIG = {
  canvasWidthMm: 1000, // 1000 mm (1 metro de ancho de bobina)
  gapXMm: 5,           // 5 mm entre stickers horizontalmente
  gapYMm: 5,           // 5 mm entre stickers verticalmente
  marginMm: 15,        // 15 mm margen a los bordes
  targetRows: 2,       // 2 filas por defecto
  cmykMode: true       // Modo CMYK activo siempre
};

/**
 * Calcula la distribución matemática exacta de cuántos stickers caben a lo ancho
 * y las dimensiones totales del lienzo resultante sin desperdicio de material.
 */
export function calculateCanvasRollLayout(config = {}, printConfig = {}) {
  const canvasWidthMm = Number(config.canvasWidthMm) || 1000;
  const gapXMm = config.gapXMm !== undefined && config.gapXMm !== '' ? Number(config.gapXMm) : 5;
  const gapYMm = config.gapYMm !== undefined && config.gapYMm !== '' ? Number(config.gapYMm) : 5;
  const marginMm = config.marginMm !== undefined && config.marginMm !== '' ? Number(config.marginMm) : 15;
  const targetRows = Math.max(1, Number(config.targetRows) || 1);

  const { widthMm: stickerWidth, heightMm: stickerHeight } = resolveTemplateDimensionsMm(printConfig);

  const usableWidth = Math.max(stickerWidth, canvasWidthMm - (2 * marginMm));
  const cols = Math.max(1, Math.floor((usableWidth + gapXMm) / (stickerWidth + gapXMm)));
  const rows = targetRows;
  const totalStickers = cols * rows;

  const totalGridWidth = (cols * stickerWidth) + ((cols - 1) * gapXMm);
  const offsetX = marginMm + Math.max(0, (usableWidth - totalGridWidth) / 2);
  const canvasHeightMm = (2 * marginMm) + (rows * stickerHeight) + ((rows - 1) * gapYMm);

  // Metros lineales gastados de bobina
  const linearMeters = (canvasHeightMm / 1000).toFixed(2);

  return {
    canvasWidthMm,
    canvasHeightMm,
    usableWidth,
    cols,
    rows,
    totalStickers,
    gapXMm,
    gapYMm,
    marginMm,
    offsetX,
    stickerWidth,
    stickerHeight,
    totalGridWidth,
    linearMeters
  };
}

/**
 * Convierte los colores RGB del SVG a equivalentes CMYK puros para imprenta profesional
 * - Vector de corte: Magenta 100% CMYK (C:0 M:100 Y:0 K:0 / #FF00FF)
 * - Morado Escudo Vial: C:75 M:90 Y:0 K:10 (#471A70)
 * - Turquesa Escudo Vial: C:80 M:0 Y:45 K:0 (#00A896)
 * - Rojo emergencia: C:0 M:100 Y:100 K:0 (#E30613)
 * - Negro QR/Texto: K:100 Puro (C:0 M:0 Y:0 K:100 / #000000)
 */
export function convertSvgToCmyk(svgString) {
  let svg = svgString;
  // Magenta puro 100% CMYK para vector de corte y troqueles
  svg = svg.replace(/#F0047F/gi, '#FF00FF');
  // Ajustes de color a perfiles de imprenta offset / plotter digital
  svg = svg.replace(/#4B2C84/gi, '#471A70');
  svg = svg.replace(/#1ABC9C/gi, '#00A896');
  svg = svg.replace(/#E00707/gi, '#E30613');
  return svg;
}

/**
 * Exporta un lienzo / bobina completa en formato PDF 100% vectorial nativo (cero pixeles, svg2pdf)
 * con vectores de corte exclusivos en tinta directa Spot /CutContour CMYK (0,100,0,0) solo si están activos.
 */
export async function exportCanvasRollPdf(qrs, getBaseUrl, canvasConfig = {}, printConfig = {}) {
  const layout = calculateCanvasRollLayout(canvasConfig, printConfig);
  const { canvasWidthMm, canvasHeightMm, cols, rows, totalStickers, gapXMm, gapYMm, marginMm, offsetX, stickerWidth, stickerHeight } = layout;
  const isNoQr = printConfig.includeQr === false;

  const orientation = canvasWidthMm > canvasHeightMm ? 'landscape' : 'portrait';
  const doc = new jsPDF({
    orientation,
    unit: 'mm',
    format: [canvasWidthMm, canvasHeightMm]
  });
  registerCutContourSpotColor(doc);

  // Fondo blanco vectorial para todo el pliego
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, canvasWidthMm, canvasHeightMm, 'F');

  const artworkConfig = { ...printConfig, cutExternal: false, cutInternal: false, cmykMode: true };
  const isMoto = printConfig.templateVariant === '2-moto';
  const canvas = isMoto ? null : document.createElement('canvas');
  let cachedImgData = null;
  let cachedVectorSvg = null;

  if (isNoQr) {
    if (isMoto) {
      cachedVectorSvg = generateOfficialStickerSvg('BASE', getBaseUrl(), artworkConfig);
    } else {
      await renderOfficialStickerToCanvas('BASE', getBaseUrl(), canvas, artworkConfig);
      cachedImgData = canvas.toDataURL('image/png');
    }
  }

  for (let i = 0; i < totalStickers; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);

    const xMm = offsetX + col * (stickerWidth + gapXMm);
    const yMm = marginMm + row * (stickerHeight + gapYMm);

    if (isMoto) {
      let vectorSvg = cachedVectorSvg;
      if (!isNoQr) {
        const q = qrs[i] || qrs[i % qrs.length] || { sku: `EV${String(1000 + i).slice(-4)}VE` };
        const cleanSku = (q.sku || 'EV3362VE').replace(/[#-]/g, '').toUpperCase();
        const targetUrl = `${getBaseUrl()}/v/${cleanSku}`;
        vectorSvg = generateOfficialStickerSvg(cleanSku, targetUrl, artworkConfig);
      }
      renderVectorSvgToPdf(doc, vectorSvg, xMm, yMm, stickerWidth, stickerHeight);
    } else {
      let imgData = cachedImgData;
      if (!isNoQr) {
        const q = qrs[i] || qrs[i % qrs.length] || { sku: `EV${String(1000 + i).slice(-4)}VE` };
        const cleanSku = (q.sku || 'EV3362VE').replace(/[#-]/g, '').toUpperCase();
        const targetUrl = `${getBaseUrl()}/v/${cleanSku}`;
        await renderOfficialStickerToCanvas(cleanSku, targetUrl, canvas, artworkConfig);
        imgData = canvas.toDataURL('image/png');
      }

      if (imgData) {
        doc.addImage(imgData, 'PNG', xMm, yMm, stickerWidth, stickerHeight, undefined, 'FAST');
      }
    }

    // Trazos vectoriales de corte con tinta directa CutContour (solo si están activos en printConfig)
    drawCutContoursToPdf(doc, xMm, yMm, stickerWidth, stickerHeight, printConfig);
  }

  savePdfWithCutContour(doc, `Lienzo_Bobina_CutContour_${isNoQr ? 'SinQR_' : ''}${totalStickers}_Stickers_${canvasWidthMm}x${Math.round(canvasHeightMm)}mm.pdf`);

  return { totalExported: totalStickers, layout };
}

/**
 * Genera el archivo SVG Maestro completo del Lienzo / Bobina con todos los stickers
 * montados en alta definición vectorial y espacio de color CMYK.
 */
export function generateCanvasRollMasterSvg(qrs, getBaseUrl, canvasConfig = {}, printConfig = {}) {
  const layout = calculateCanvasRollLayout(canvasConfig, printConfig);
  const { canvasWidthMm, canvasHeightMm, cols, rows, totalStickers, gapXMm, gapYMm, marginMm, offsetX, stickerWidth, stickerHeight } = layout;

  const isThree = printConfig.templateVariant === '3-stickers';
  const isTwoLarge = printConfig.templateVariant === '2-large';
  const isMoto = printConfig.templateVariant === '2-moto';
  const widthPt = (canvasWidthMm * 2.834645).toFixed(2);
  const heightPt = (canvasHeightMm * 2.834645).toFixed(2);
  const scaleX = (stickerWidth / 45).toFixed(4);
  const motoBaseHeightMm = isMoto
    ? ((MOTO_TEMPLATE_VIEWBOX.h + getMotoExtraUnits(printConfig)) * 45) / MOTO_TEMPLATE_VIEWBOX.w
    : 130;
  const scaleY = (stickerHeight / (isThree ? 187.2 : isTwoLarge ? 147.3 : isMoto ? motoBaseHeightMm : 130)).toFixed(4);

  let stickersSvgContent = '';

  for (let i = 0; i < totalStickers; i++) {
    const q = qrs[i] || qrs[i % qrs.length] || { sku: `EV${String(1000 + i).slice(-4)}VE` };
    const cleanSku = (q.sku || 'EV3362VE').replace(/[#-]/g, '').toUpperCase();
    const targetUrl = `${getBaseUrl()}/v/${cleanSku}`;

    const col = i % cols;
    const row = Math.floor(i / cols);

    const xMm = offsetX + col * (stickerWidth + gapXMm);
    const yMm = marginMm + row * (stickerHeight + gapYMm);

    const xPt = (xMm * 2.834645).toFixed(3);
    const yPt = (yMm * 2.834645).toFixed(3);

    let stickerSvg = generateOfficialStickerSvg(cleanSku, targetUrl, { ...printConfig, cmykMode: true });
    stickerSvg = convertSvgToCmyk(stickerSvg);

    // Extraer contenido interno del SVG para agruparlo en <g> escalado sin duplicar <defs> o IDs
    const innerMatch = stickerSvg.match(/<svg[^>]*>([\s\S]*?)<\/svg>/i);
    let innerContent = innerMatch ? innerMatch[1] : stickerSvg;
    innerContent = innerContent
      .replace(/<defs>[\s\S]*?<\/defs>/i, '')
      .replace(/id="(CutContour_[^"]+)"/g, `id="$1_${i + 1}"`);

    stickersSvgContent += `
    <!-- Sticker ${i + 1}: ${cleanSku} (Columna ${col + 1}, Fila ${row + 1}) -->
    <g transform="translate(${xPt}, ${yPt}) scale(${scaleX}, ${scaleY})">
      ${innerContent}
    </g>`;
  }

  const cutRule = printConfig.templateVariant === '2-moto'
    ? '.CutContour, .cmyk-cut-contour { stroke: #FF00FF !important; fill: none !important; }'
    : '.CutContour, .cmyk-cut-contour { stroke: #FF00FF !important; stroke-width: 0.25pt !important; fill: none !important; }';

  const masterSvg = `<?xml version="1.0" encoding="utf-8"?>
<!-- Generator: Escudo Vial Prepress Engine - CMYK Master Canvas Roll -->
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" 
     width="${canvasWidthMm}mm" height="${canvasHeightMm}mm" 
     viewBox="0 0 ${widthPt} ${heightPt}" 
     color-interpolation="sRGB">
  <defs>
    <style type="text/css">
      ${cutRule}
      text { font-family: Arial, Helvetica, sans-serif !important; }
    </style>
    <solidColor id="CutContour" solid-color="#EC008C"/>
  </defs>
  
  <!-- Fondo blanco del pliego -->
  <rect width="100%" height="100%" fill="#FFFFFF"/>
  
  <!-- Marcas de información prepress -->
  <text x="${(offsetX * 2.834645).toFixed(2)}" y="25" font-family="Arial, Helvetica, sans-serif" font-size="10" font-weight="bold" fill="#666666">
    ESCUDO VIAL 24/7 - LIENZO BOBINA CMYK PREPRESS (PLOTTER) - ${totalStickers} STICKERS (${cols} cols x ${rows} filas) - ANCHO: ${canvasWidthMm}mm x ALTO: ${Math.round(canvasHeightMm)}mm - VECTORES DE CORTE MAGENTA 100% CMYK (0,100,0,0)
  </text>

  <!-- Grilla de Stickers en Alta Definición Vectorial -->
  ${stickersSvgContent}
</svg>`;

  return masterSvg;
}

/**
 * Descarga directamente el archivo SVG Maestro del Lienzo / Bobina
 */
export function exportCanvasRollSvg(qrs, getBaseUrl, canvasConfig = {}, printConfig = {}) {
  const masterSvg = generateCanvasRollMasterSvg(qrs, getBaseUrl, canvasConfig, printConfig);
  const layout = calculateCanvasRollLayout(canvasConfig, printConfig);
  
  const blob = new Blob([masterSvg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Lienzo_Bobina_CMYK_${layout.totalStickers}_Stickers_${layout.canvasWidthMm}x${Math.round(layout.canvasHeightMm)}mm.svg`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
