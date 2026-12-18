/**
 * Geometría exacta compartida para la plantilla oficial Escudo (2 Grandes) (sticker_template_moto.svg).
 * Espaciados base: 2 mm franja morada -> Escudo 1, 3 mm entre escudos, 3 mm Escudo 2 -> texto inferior.
 * Cuando se activa Texto Inferior (máx. 2 líneas), la lámina crece proporcionalmente sin deformar el arte.
 */
export const MOTO_TEMPLATE_VIEWBOX = { w: 127.559, h: 386.283 };
export const MOTO_TEMPLATE_HEIGHT_MM = 136.3;

export const MOTO_SHIELD_CUT_PATH_D = "M186.35,5.6a12.19,12.19,0,0,1,3.36.26,22.46,22.46,0,0,1,4.95,2c4.52,2.48,11.5,6.92,15.61,9.22,1,.56,5.87,3,7.49,3.79,2.54,1.2,8.27,3.79,8.82,4,1,.42,4.77,2,5.8,2.52,1.9.85,17.94,6.59,21.81,7.85.54.18,7.32,2.1,10.47,2.92,5.39,1.4,11.44,2.69,15.63,3.54,1.17.24,13.88,2.39,16.88,2.8,1.95.27,6.64.84,7.23.91,1.65.19,9.49,1.08,11.48,1.19,4.11.23,9.34-.08,13.06.15a10,10,0,0,1,3.85.91,14.47,14.47,0,0,1,4.4,3.05c5.36,5.63,14.5,16.44,20,22.51,1.66,1.84,3.37,3.35,5,5.06a25.6,25.6,0,0,1,2.28,2.71,5.7,5.7,0,0,1,.8,1.62c.51,1.55,1.45,3.46,1.53,5.44.37,8.6.15,132.13.05,139.57-.08,6-.39,11.12-.78,17.06-.23,3.5-.45,6.51-1,10-1,6.88-2.18,13.89-3.71,21.31-1.14,5.5-2.43,10.15-3.92,15.58-1,3.48-1.9,6.44-3.06,9.86-1.52,4.45-2.88,8.24-4.59,12.62-1.54,3.94-2.9,7.3-4.7,11.13-2.51,5.33-4.77,9.85-7.61,15s-6.05,10.34-8.77,14.72c-1.16,1.87-2.31,3.37-3.58,5.16-2.23,3.12-4.16,5.93-6.54,9-3.11,4-5.77,7.5-9.12,11.33s-6.52,7-10.13,10.67c-3.28,3.33-6.07,6.21-9.55,9.34s-6.67,5.67-10.38,8.59c-4.74,3.72-8.86,6.84-13.74,10.36-3.49,2.51-6.56,4.56-10.18,6.88s-6.92,4.35-10.67,6.46c-2.18,1.22-11.5,6.34-14.4,7.79-7,3.52-15.42,7.59-23.88,11.32-5.64,2.48-12,4.93-16.4,6.43a18.27,18.27,0,0,1-7.51,0c-4.44-1.5-10.76-3.95-16.4-6.43-8.46-3.73-16.87-7.8-23.88-11.32-2.9-1.45-12.22-6.57-14.4-7.79-3.75-2.11-7-4.11-10.67-6.46s-6.69-4.37-10.18-6.88c-4.89-3.52-9-6.64-13.74-10.36-3.71-2.92-6.88-5.44-10.38-8.59s-6.27-6-9.55-9.34c-3.61-3.67-6.74-6.8-10.13-10.67s-6-7.3-9.12-11.33c-2.38-3.09-9-12.31-10.12-14.18-2.72-4.38-5.88-9.47-8.77-14.72s-5.1-9.68-7.61-15c-1.8-3.83-3.16-7.19-4.7-11.13-1.71-4.38-3.07-8.17-4.59-12.62-1.16-3.42-2.1-6.38-3.06-9.86-1.49-5.43-2.78-10.08-3.92-15.58-1.53-7.42-2.68-14.43-3.72-21.31-.52-3.47-.75-6.48-1-10-.39-5.94-.7-11.08-.78-17.06-.1-7.44,0-25.92-.06-28.43-.07-18.63-.06-53,0-77.49,0-11.78-.23-25,.14-33.65.08-2,1-3.89,1.53-5.44a5.7,5.7,0,0,1,.8-1.62,25.6,25.6,0,0,1,2.28-2.71c1.59-1.71,19.59-21.94,25-27.57a14.47,14.47,0,0,1,4.4-3.05,9.93,9.93,0,0,1,3.85-.91c3.72-.23,8.95.08,13.06-.15,2-.11,16.76-1.83,18.71-2.1,3-.41,15.71-2.56,16.88-2.8,4.19-.85,10.24-2.14,15.63-3.54,3.15-.82,21.67-6.82,26.46-8.54,2.05-.74,10.65-4.33,11.62-4.75.55-.24,6.28-2.83,8.82-4,1.62-.76,18.58-10.53,23.1-13a22.46,22.46,0,0,1,4.95-2A12.14,12.14,0,0,1,186.35,5.6Z";

export const MOTO_TOP_TRANSFORM = {
  tx: 5.6935,
  ty: 49.536,
  scale: 0.312765
};

export const MOTO_BOTTOM_TRANSFORM = {
  tx: 5.6935,
  ty: 199.7357,
  scale: 0.312765
};

// Coordenadas internas dentro de Sticker VECTOR NUEVO.svg (viewBox 0 0 370.09 462.38)
export const MOTO_QR_BOX = {
  cx: 186.61,
  cy: 245.345,
  size: 124.5
};

export const MOTO_SKU_TEXT = {
  cx: 186.61,
  baselineY: 343.15,
  fontSize: 26
};

// Parámetros base de la lámina y corte exterior (extensible hacia abajo por Texto Inferior)
export const MOTO_SHEET_EXT_BASE = {
  x: 5.001,
  y: 3.597,
  w: 117.979,
  h: 379.331,
  bottomY: 382.928,
  rx: 4.842,
  ry: 5.998,
  bottomPolyP1: 299.32,
  bottomPolyP2: 237.744
};

export const MOTO_EXTERNAL_CUT = {
  x: 5.001 / 127.559,
  y: 3.597 / 386.283,
  w: 117.979 / 127.559,
  h: 379.331 / 386.283,
  rx: 4.842 / 127.559,
  ry: 5.998 / 386.283
};

// Textos verticales laterales centrados en el bolsillo libre entre ambos escudos grandes
export const MOTO_BATCH_TEXT = {
  matrix: 'matrix(0 -1.0007 1 0 11.8584 195.228)',
  rightMatrix: 'matrix(0 -1.0007 1 0 119.5 188.728)',
  fontSize: 5.9887
};

// Texto inferior configurable (máx. 2 líneas) entre Escudo 2 y "ESCANEA PARA SOLICITAR ASISTENCIA"
export const MOTO_BOTTOM_NOTE = {
  cx: 63.9905,
  fontSize: 5.6,
  lineStep: 6.8,
  line1BaselineY: 352.854,
  maxWidth: 106,
  extra1Line: 6.844,
  extra2Lines: 13.644
};

/**
 * Construye el path d="" del contorno externo para cualquier extensión extraUnits >= 0.
 */
export function buildMotoExternalCutPathD(extraUnits = 0) {
  const extBottom = Number((MOTO_SHEET_EXT_BASE.bottomY + extraUnits).toFixed(3));
  const extH = Number((MOTO_SHEET_EXT_BASE.h + extraUnits).toFixed(3));
  const vLen = (extH - 2 * MOTO_SHEET_EXT_BASE.ry).toFixed(3);
  const cY = (extBottom - 2.686).toFixed(3);
  return `M118.138,${extBottom.toFixed(3)}H9.843c-2.674,0-4.842-2.686-4.842-5.998V9.595c0-3.313,2.168-5.998,4.842-5.998h108.295c2.674,0,4.842,2.685,4.842,5.998v${vLen}C122.979,${cY},120.812,${extBottom.toFixed(3)},118.138,${extBottom.toFixed(3)}z`;
}
