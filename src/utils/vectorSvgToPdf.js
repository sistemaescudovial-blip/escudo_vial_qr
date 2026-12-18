/**
 * Motor vectorial puro SVG -> jsPDF (sin rasterización, sin dependencias externas ni fuentes embebidas).
 * Diseñado específicamente para exportar plantillas 100% expandidas a curvas (<path>, <polygon>, <rect>)
 * y emitir trazos de corte Spot Color /CutContour con curvas Bézier exactas.
 */

const TOKEN_RE = /[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g;

function mulMat(m1, m2) {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5]
  ];
}

function applyMat(m, x, y) {
  return [
    m[0] * x + m[2] * y + m[4],
    m[1] * x + m[3] * y + m[5]
  ];
}

function parseTransform(str) {
  let m = [1, 0, 0, 1, 0, 0];
  if (!str) return m;
  const re = /(matrix|translate|scale|rotate)\s*\(([^)]+)\)/gi;
  let match;
  while ((match = re.exec(str)) !== null) {
    const fn = match[1].toLowerCase();
    const nums = match[2].trim().split(/[\s,]+/).map(Number).filter(Number.isFinite);
    let local = [1, 0, 0, 1, 0, 0];
    if (fn === 'matrix' && nums.length >= 6) {
      local = nums.slice(0, 6);
    } else if (fn === 'translate') {
      local = [1, 0, 0, 1, nums[0] || 0, nums[1] || 0];
    } else if (fn === 'scale') {
      const sx = nums[0] !== undefined ? nums[0] : 1;
      const sy = nums[1] !== undefined ? nums[1] : sx;
      local = [sx, 0, 0, sy, 0, 0];
    } else if (fn === 'rotate') {
      const rad = ((nums[0] || 0) * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      if (nums.length >= 3) {
        const cx = nums[1];
        const cy = nums[2];
        local = mulMat(mulMat([1, 0, 0, 1, cx, cy], [cos, sin, -sin, cos, 0, 0]), [1, 0, 0, 1, -cx, -cy]);
      } else {
        local = [cos, sin, -sin, cos, 0, 0];
      }
    }
    m = mulMat(m, local);
  }
  return m;
}

function parseHexColor(val) {
  if (!val || val === 'none' || val === 'transparent') return null;
  const s = String(val).trim();
  if (s.startsWith('#')) {
    let hex = s.slice(1);
    if (hex.length === 3) {
      hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    }
    if (hex.length === 6) {
      return [
        parseInt(hex.slice(0, 2), 16) / 255,
        parseInt(hex.slice(2, 4), 16) / 255,
        parseInt(hex.slice(4, 6), 16) / 255
      ];
    }
  }
  const rgb = s.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
  if (rgb) {
    return [Number(rgb[1]) / 255, Number(rgb[2]) / 255, Number(rgb[3]) / 255];
  }
  return null;
}

function fmtPdf(n) {
  const v = Number(n.toFixed(3));
  return Object.is(v, -0) ? '0' : String(v);
}

/**
 * Convierte un arco elíptico SVG (A/a) en segmentos Bézier cúbicos absolutos.
 */
function arcToCubics(x1, y1, rxIn, ryIn, phiDeg, largeArcFlag, sweepFlag, x2, y2) {
  if (Math.abs(x1 - x2) < 1e-9 && Math.abs(y1 - y2) < 1e-9) return [];
  let rx = Math.abs(rxIn);
  let ry = Math.abs(ryIn);
  if (rx < 1e-9 || ry < 1e-9) {
    return [['L', x2, y2]];
  }
  const phi = (phiDeg * Math.PI) / 180;
  const cosP = Math.cos(phi);
  const sinP = Math.sin(phi);
  const dx = (x1 - x2) / 2;
  const dy = (y1 - y2) / 2;
  const x1p = cosP * dx + sinP * dy;
  const y1p = -sinP * dx + cosP * dy;

  const lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lam > 1) {
    const s = Math.sqrt(lam);
    rx *= s;
    ry *= s;
  }

  const sign = largeArcFlag === sweepFlag ? -1 : 1;
  const num = Math.max(0, rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p);
  const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p || 1e-9;
  const coef = sign * Math.sqrt(num / den);
  const cxp = (coef * rx * y1p) / ry;
  const cyp = (coef * -ry * x1p) / rx;

  const cx = cosP * cxp - sinP * cyp + (x1 + x2) / 2;
  const cy = sinP * cxp + cosP * cyp + (y1 + y2) / 2;

  const vecAngle = (ux, uy, vx, vy) => {
    const dot = ux * vx + uy * vy;
    const mag = Math.hypot(ux, uy) * Math.hypot(vx, vy) || 1;
    let ang = Math.acos(Math.max(-1, Math.min(1, dot / mag)));
    if (ux * vy - uy * vx < 0) ang = -ang;
    return ang;
  };

  let theta1 = vecAngle(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let dTheta = vecAngle((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (!sweepFlag && dTheta > 0) dTheta -= Math.PI * 2;
  if (sweepFlag && dTheta < 0) dTheta += Math.PI * 2;

  const segs = Math.max(1, Math.ceil(Math.abs(dTheta) / (Math.PI / 2)));
  const step = dTheta / segs;
  const alpha = (4 / 3) * Math.tan(step / 4);
  const cubics = [];

  for (let i = 0; i < segs; i++) {
    const a1 = theta1 + i * step;
    const a2 = a1 + step;
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);
    const c2 = Math.cos(a2);
    const s2 = Math.sin(a2);
    const e1x = rx * (c1 - alpha * s1);
    const e1y = ry * (s1 + alpha * c1);
    const e2x = rx * (c2 + alpha * s2);
    const e2y = ry * (s2 - alpha * c2);
    const ex = rx * c2;
    const ey = ry * s2;
    cubics.push([
      'C',
      cosP * e1x - sinP * e1y + cx,
      sinP * e1x + cosP * e1y + cy,
      cosP * e2x - sinP * e2y + cx,
      sinP * e2x + cosP * e2y + cy,
      cosP * ex - sinP * ey + cx,
      sinP * ex + cosP * ey + cy
    ]);
  }
  return cubics;
}

/**
 * Parsea un atributo SVG d="" a una lista de operadores absolutos (M, L, C, Z).
 */
export function parseSvgPathToAbsOps(d) {
  const tokens = d ? d.match(TOKEN_RE) : null;
  if (!tokens) return [];

  const ops = [];
  let i = 0;
  let cmd = '';
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  let lastCx = 0;
  let lastCy = 0;
  let lastCmd = '';

  const isCmd = (t) => /^[a-zA-Z]$/.test(t);
  const nextNum = () => Number(tokens[i++]);

  while (i < tokens.length) {
    if (isCmd(tokens[i])) {
      cmd = tokens[i++];
    } else if (!cmd) {
      break;
    }

    if (cmd === 'M' || cmd === 'm') {
      let x = nextNum();
      let y = nextNum();
      if (cmd === 'm') { x += cx; y += cy; }
      ops.push(['M', x, y]);
      cx = sx = x;
      cy = sy = y;
      lastCmd = cmd;
      cmd = cmd === 'm' ? 'l' : 'L';
    } else if (cmd === 'L' || cmd === 'l') {
      let x = nextNum();
      let y = nextNum();
      if (cmd === 'l') { x += cx; y += cy; }
      ops.push(['L', x, y]);
      cx = x; cy = y;
      lastCmd = cmd;
    } else if (cmd === 'H' || cmd === 'h') {
      let x = nextNum();
      if (cmd === 'h') x += cx;
      ops.push(['L', x, cy]);
      cx = x;
      lastCmd = cmd;
    } else if (cmd === 'V' || cmd === 'v') {
      let y = nextNum();
      if (cmd === 'v') y += cy;
      ops.push(['L', cx, y]);
      cy = y;
      lastCmd = cmd;
    } else if (cmd === 'C' || cmd === 'c') {
      let x1 = nextNum(), y1 = nextNum(), x2 = nextNum(), y2 = nextNum(), x = nextNum(), y = nextNum();
      if (cmd === 'c') {
        x1 += cx; y1 += cy; x2 += cx; y2 += cy; x += cx; y += cy;
      }
      ops.push(['C', x1, y1, x2, y2, x, y]);
      lastCx = x2; lastCy = y2;
      cx = x; cy = y;
      lastCmd = cmd;
    } else if (cmd === 'S' || cmd === 's') {
      let x1 = cx, y1 = cy;
      if (/[CcSs]/.test(lastCmd)) {
        x1 = 2 * cx - lastCx;
        y1 = 2 * cy - lastCy;
      }
      let x2 = nextNum(), y2 = nextNum(), x = nextNum(), y = nextNum();
      if (cmd === 's') {
        x2 += cx; y2 += cy; x += cx; y += cy;
      }
      ops.push(['C', x1, y1, x2, y2, x, y]);
      lastCx = x2; lastCy = y2;
      cx = x; cy = y;
      lastCmd = cmd;
    } else if (cmd === 'Q' || cmd === 'q') {
      let qx = nextNum(), qy = nextNum(), x = nextNum(), y = nextNum();
      if (cmd === 'q') { qx += cx; qy += cy; x += cx; y += cy; }
      const c1x = cx + (2 / 3) * (qx - cx);
      const c1y = cy + (2 / 3) * (qy - cy);
      const c2x = x + (2 / 3) * (qx - x);
      const c2y = y + (2 / 3) * (qy - y);
      ops.push(['C', c1x, c1y, c2x, c2y, x, y]);
      lastCx = qx; lastCy = qy;
      cx = x; cy = y;
      lastCmd = cmd;
    } else if (cmd === 'T' || cmd === 't') {
      let qx = cx, qy = cy;
      if (/[QqTt]/.test(lastCmd)) {
        qx = 2 * cx - lastCx;
        qy = 2 * cy - lastCy;
      }
      let x = nextNum(), y = nextNum();
      if (cmd === 't') { x += cx; y += cy; }
      const c1x = cx + (2 / 3) * (qx - cx);
      const c1y = cy + (2 / 3) * (qy - cy);
      const c2x = x + (2 / 3) * (qx - x);
      const c2y = y + (2 / 3) * (qy - y);
      ops.push(['C', c1x, c1y, c2x, c2y, x, y]);
      lastCx = qx; lastCy = qy;
      cx = x; cy = y;
      lastCmd = cmd;
    } else if (cmd === 'A' || cmd === 'a') {
      const rx = nextNum();
      const ry = nextNum();
      const rot = nextNum();
      const la = nextNum();
      const sw = nextNum();
      let x = nextNum();
      let y = nextNum();
      if (cmd === 'a') { x += cx; y += cy; }
      const cubics = arcToCubics(cx, cy, rx, ry, rot, Boolean(la), Boolean(sw), x, y);
      for (const c of cubics) ops.push(c);
      cx = x; cy = y;
      lastCmd = cmd;
    } else if (cmd === 'Z' || cmd === 'z') {
      ops.push(['Z']);
      cx = sx; cy = sy;
      lastCmd = cmd;
      cmd = '';
    } else {
      break;
    }
  }
  return ops;
}

/**
 * Emite un trazado SVG d="" como operadores nativos PDF (m / l / c / h) usando
 * una función transformPt(x, y) -> [pdfXPt, pdfYPt] ya en espacio usuario PDF (origen abajo-izquierda).
 */
export function writeSvgPathToPdf(doc, d, transformPt, paintOp = 'S') {
  const ops = parseSvgPathToAbsOps(d);
  if (ops.length === 0) return;
  const lines = [];
  for (const op of ops) {
    if (op[0] === 'M') {
      const [x, y] = transformPt(op[1], op[2]);
      lines.push(`${fmtPdf(x)} ${fmtPdf(y)} m`);
    } else if (op[0] === 'L') {
      const [x, y] = transformPt(op[1], op[2]);
      lines.push(`${fmtPdf(x)} ${fmtPdf(y)} l`);
    } else if (op[0] === 'C') {
      const [x1, y1] = transformPt(op[1], op[2]);
      const [x2, y2] = transformPt(op[3], op[4]);
      const [x, y] = transformPt(op[5], op[6]);
      lines.push(`${fmtPdf(x1)} ${fmtPdf(y1)} ${fmtPdf(x2)} ${fmtPdf(y2)} ${fmtPdf(x)} ${fmtPdf(y)} c`);
    } else if (op[0] === 'Z') {
      lines.push('h');
    }
  }
  if (lines.length === 0) return;
  lines.push(paintOp);
  doc.internal.write(lines.join('\n'));
}

/**
 * Dibuja un SVG completo 100% expandido a curvas (<g>, <rect>, <polygon>, <path>) dentro de jsPDF
 * como vectores puros nativos (sin rasterización ni fuentes).
 * Omite automáticamente cualquier nodo CutContour_* (estos se dibujan después con Spot Color /CutContour).
 */
export function renderVectorSvgToPdf(doc, svgString, originXMm, originYMm, widthMm, heightMm) {
  if (!svgString || typeof DOMParser === 'undefined') return;

  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(svgString, 'image/svg+xml');
  const svgEl = xmlDoc.querySelector('svg');
  if (!svgEl) return;

  const vbAttr = svgEl.getAttribute('viewBox') || '0 0 127.559 368.504';
  const [, , vbW, vbH] = vbAttr.trim().split(/[\s,]+/).map(Number);
  if (!vbW || !vbH) return;

  const k = doc.internal.scaleFactor; // pt per mm
  const pageH = doc.internal.pageSize.getHeight();
  const sxRoot = widthMm / vbW;
  const syRoot = heightMm / vbH;

  // Matriz raíz: SVG viewBox (mm-scaled, Y-down) -> PDF pt (Y-up)
  const rootMat = [
    sxRoot * k, 0,
    0, -syRoot * k,
    originXMm * k, (pageH - originYMm) * k
  ];

  const avgScalePt = (Math.abs(sxRoot) + Math.abs(syRoot)) * 0.5 * k;

  const lineCapMap = { butt: 0, round: 1, square: 2 };
  const lineJoinMap = { miter: 0, round: 1, bevel: 2 };

  const resolveColor = (val) => {
    if (!val) return null;
    if (String(val).trim().toLowerCase() === 'none') return 'none';
    return parseHexColor(val);
  };

  function walk(node, parentMat, inheritedStyle) {
    if (node.nodeType !== 1) return;
    const tag = node.tagName.toLowerCase();
    if (tag === 'defs' || tag === 'style' || tag === 'title' || tag === 'metadata' || tag === 'solidcolor') return;

    const id = node.getAttribute('id') || '';
    const cls = node.getAttribute('class') || '';
    if (id.startsWith('CutContour') || cls.includes('CutContour')) return;

    const localMat = parseTransform(node.getAttribute('transform'));
    const mat = mulMat(parentMat, localMat);

    const style = { ...inheritedStyle };
    const attrFill = node.getAttribute('fill');
    if (attrFill !== null) style.fill = attrFill;
    const attrStroke = node.getAttribute('stroke');
    if (attrStroke !== null) style.stroke = attrStroke;
    const attrSw = node.getAttribute('stroke-width');
    if (attrSw !== null) style.strokeWidth = parseFloat(attrSw);
    const attrCap = node.getAttribute('stroke-linecap');
    if (attrCap !== null) style.lineCap = attrCap;
    const attrJoin = node.getAttribute('stroke-linejoin');
    if (attrJoin !== null) style.lineJoin = attrJoin;
    const attrRule = node.getAttribute('fill-rule');
    if (attrRule !== null) style.fillRule = attrRule;

    if (tag === 'svg' || tag === 'g') {
      for (const child of node.childNodes) {
        walk(child, mat, style);
      }
      return;
    }

    let d = '';
    if (tag === 'path') {
      d = node.getAttribute('d') || '';
    } else if (tag === 'rect') {
      const x = parseFloat(node.getAttribute('x') || '0');
      const y = parseFloat(node.getAttribute('y') || '0');
      const w = parseFloat(node.getAttribute('width') || '0');
      const h = parseFloat(node.getAttribute('height') || '0');
      if (w > 0 && h > 0) {
        d = `M${x},${y}H${x + w}V${y + h}H${x}Z`;
      }
    } else if (tag === 'polygon' || tag === 'polyline') {
      const rawPts = (node.getAttribute('points') || '').trim().split(/[\s,]+/).map(Number).filter(Number.isFinite);
      if (rawPts.length >= 4) {
        const segs = [`M${rawPts[0]},${rawPts[1]}`];
        for (let i = 2; i < rawPts.length - 1; i += 2) {
          segs.push(`L${rawPts[i]},${rawPts[i + 1]}`);
        }
        if (tag === 'polygon') segs.push('Z');
        d = segs.join(' ');
      }
    } else {
      return;
    }

    if (!d) return;

    const fill = style.fill !== undefined ? resolveColor(style.fill) : [0, 0, 0];
    const stroke = style.stroke !== undefined ? resolveColor(style.stroke) : null;
    const hasFill = Array.isArray(fill);
    const hasStroke = Array.isArray(stroke);
    if (!hasFill && !hasStroke) return;

    const isEvenOdd = style.fillRule === 'evenodd';
    const paintOp = hasFill && hasStroke
      ? (isEvenOdd ? 'B*' : 'B')
      : hasFill
        ? (isEvenOdd ? 'f*' : 'f')
        : 'S';

    doc.internal.write('q');
    if (hasFill) {
      doc.internal.write(`${fmtPdf(fill[0])} ${fmtPdf(fill[1])} ${fmtPdf(fill[2])} rg`);
    }
    if (hasStroke) {
      doc.internal.write(`${fmtPdf(stroke[0])} ${fmtPdf(stroke[1])} ${fmtPdf(stroke[2])} RG`);
      // Calcular factor de escala efectivo para grosor de trazo real
      const scaleFactor = Math.hypot(mat[0], mat[1]) || avgScalePt;
      const swPt = Math.max(0.05, (Number.isFinite(style.strokeWidth) ? style.strokeWidth : 1) * scaleFactor);
      doc.internal.write(`${fmtPdf(swPt)} w`);
      if (style.lineCap && lineCapMap[style.lineCap] !== undefined) {
        doc.internal.write(`${lineCapMap[style.lineCap]} J`);
      }
      if (style.lineJoin && lineJoinMap[style.lineJoin] !== undefined) {
        doc.internal.write(`${lineJoinMap[style.lineJoin]} j`);
      }
    }

    writeSvgPathToPdf(doc, d, (x, y) => applyMat(mat, x, y), paintOp);
    doc.internal.write('Q');
  }

  walk(svgEl, rootMat, { fill: '#000000', stroke: 'none', strokeWidth: 1 });
}
