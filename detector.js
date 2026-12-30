/* Detector de marcadores cuadrados para medir en vivo (FIS101, Lab 3).
   Código propio, sin dependencias. Marcador: 6x6 celdas, borde negro de una celda y
   16 bits al centro. Los códigos salen de pruebas/codigos.py. */
(function (raiz) {
  'use strict';
  const CODIGOS = /*CODIGOS*/{"1": "0000101101001100", "2": "1001100101100001", "A": "0010001100100111", "B": "1110110101011001"}/*FIN*/;   // nombre -> 16 bits, fila por fila (1 = blanco)

  const rotar = b => { // giro de 90 grados horario de una matriz 4x4
    const r = new Array(16);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) r[i * 4 + j] = b[(3 - j) * 4 + i];
    return r;
  };
  const TABLA = [];
  for (const [id, s] of Object.entries(CODIGOS)) {
    let b = [...s].map(Number);
    for (let g = 0; g < 4; g++) { TABLA.push({ id, g, b }); b = rotar(b); }
  }

  let N = 0, integral, bin, cola;
  function reservar(n, w) {
    if (n <= N) return;
    N = n; integral = new Float64Array(n + w + 4096); bin = new Uint8Array(n); cola = new Int32Array(n);
  }

  function bil(g, w, h, x, y) {
    if (x < 0) x = 0; else if (x > w - 1.001) x = w - 1.001;
    if (y < 0) y = 0; else if (y > h - 1.001) y = h - 1.001;
    const i = x | 0, j = y | 0, a = x - i, b = y - j, k = j * w + i;
    return (g[k] * (1 - a) + g[k + 1] * a) * (1 - b) + (g[k + w] * (1 - a) + g[k + w + 1] * a) * b;
  }

  // Homografía del cuadrado unitario al cuadrilátero p (esquinas en orden)
  function homografia(p) {
    const [a, b, c, d] = p;
    const sx = a.x - b.x + c.x - d.x, sy = a.y - b.y + c.y - d.y;
    const dx1 = b.x - c.x, dx2 = d.x - c.x, dy1 = b.y - c.y, dy2 = d.y - c.y;
    const den = dx1 * dy2 - dx2 * dy1; if (Math.abs(den) < 1e-9) return null;
    const g = (sx * dy2 - dx2 * sy) / den, h = (dx1 * sy - sx * dy1) / den;
    return [b.x - a.x + g * b.x, d.x - a.x + h * d.x, a.x, b.y - a.y + g * b.y, d.y - a.y + h * d.y, a.y, g, h];
  }
  const aplicar = (H, u, v) => {
    const z = H[6] * u + H[7] * v + 1;
    return { x: (H[0] * u + H[1] * v + H[2]) / z, y: (H[3] * u + H[4] * v + H[5]) / z };
  };

  // Ajusta una recta a cada lado buscando el borde con precisión menor que un pixel
  function refinar(g, w, h, p) {
    const rectas = [];
    for (let i = 0; i < 4; i++) {
      const a = p[i], b = p[(i + 1) % 4], L = Math.hypot(b.x - a.x, b.y - a.y);
      const tx = (b.x - a.x) / L, ty = (b.y - a.y) / L, nx = ty, ny = -tx; // hacia afuera
      const r = Math.max(2, L * 0.07), paso = 0.5, P = [];
      for (let k = 0; k < 14; k++) {
        const s = 0.12 + 0.76 * k / 13, x = a.x + (b.x - a.x) * s, y = a.y + (b.y - a.y) * s;
        let sw = 0, sd = 0, prev = bil(g, w, h, x - nx * r, y - ny * r), mx = 0;
        const D = [];
        for (let d = -r + paso; d <= r + 1e-6; d += paso) {
          const v = bil(g, w, h, x + nx * d, y + ny * d), e = v - prev; prev = v;
          D.push([d - paso / 2, e]); if (e > mx) mx = e;
        }
        if (mx < 4) continue;
        for (const [d, e] of D) if (e > 0.25 * mx) { sw += e; sd += e * d; }
        if (sw > 12) P.push({ x: x + nx * sd / sw, y: y + ny * sd / sw });
      }
      if (P.length < 5) return null;
      let R = recta(P);
      const Q = P.filter(q => Math.abs((q.x - R.x) * R.ny_ - (q.y - R.y) * R.nx_) < 1.2);
      if (Q.length >= 5) R = recta(Q);
      rectas.push(R);
    }
    const q = [];
    for (let i = 0; i < 4; i++) { const c = cruce(rectas[(i + 3) % 4], rectas[i]); if (!c) return null; q.push(c); }
    for (let i = 0; i < 4; i++) if (Math.hypot(q[i].x - p[i].x, q[i].y - p[i].y) > 6) return null;
    return q;
  }
  function recta(P) {
    let mx = 0, my = 0; for (const p of P) { mx += p.x; my += p.y; } mx /= P.length; my /= P.length;
    let a = 0, b = 0, c = 0; for (const p of P) { const x = p.x - mx, y = p.y - my; a += x * x; b += x * y; c += y * y; }
    const t = 0.5 * Math.atan2(2 * b, a - c);
    return { x: mx, y: my, nx_: Math.cos(t), ny_: Math.sin(t) }; // (nx_, ny_) es la dirección
  }
  function cruce(r, s) {
    const den = r.nx_ * s.ny_ - r.ny_ * s.nx_; if (Math.abs(den) < 1e-6) return null;
    const t = ((s.x - r.x) * s.ny_ - (s.y - r.y) * s.nx_) / den;
    return { x: r.x + t * r.nx_, y: r.y + t * r.ny_ };
  }

  function leer(g, w, h, p, maxErr) {
    const H = homografia(p); if (!H) return null;
    const V = new Float64Array(36); let mn = 255, mx = 0;
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
      let s = 0;
      for (const [a, b] of [[0, 0], [-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2]]) {
        const q = aplicar(H, (j + .5 + a) / 6, (i + .5 + b) / 6); s += bil(g, w, h, q.x, q.y);
      }
      s /= 5; V[i * 6 + j] = s; if (s < mn) mn = s; if (s > mx) mx = s;
    }
    if (mx - mn < 25) return null;
    const u = (mn + mx) / 2; let mal = 0; const b = [];
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
      const blanco = V[i * 6 + j] > u ? 1 : 0;
      if (i === 0 || j === 0 || i === 5 || j === 5) mal += blanco; else b.push(blanco);
    }
    if (mal > 2) return null;
    let mejor = null;
    for (const c of TABLA) {
      let e = 0; for (let k = 0; k < 16; k++) e += b[k] !== c.b[k];
      if (!mejor || e < mejor.e) mejor = { id: c.id, g: c.g, e };
    }
    return mejor && mejor.e <= maxErr ? mejor : null;
  }

  /* gris: Uint8Array w*h. Devuelve [{id, x, y, lado, esquinas, errores}] */
  function detectar(gris, w, h, op) {
    op = op || {};
    const n = w * h, minLado = op.minLado || 14, maxErr = op.maxErr == null ? 2 : op.maxErr;
    reservar(n, w + h);
    const W1 = w + 1; if (integral.length < W1 * (h + 1)) integral = new Float64Array(W1 * (h + 1));
    integral.fill(0, 0, W1);
    for (let y = 0, k = 0; y < h; y++) {
      let s = 0; const f = (y + 1) * W1; integral[f] = 0;
      for (let x = 0; x < w; x++, k++) { s += gris[k]; integral[f + x + 1] = integral[f - W1 + x + 1] + s; }
    }
    const r = Math.max(8, Math.round((op.lado || w / 14) * 0.45));
    for (let y = 0, k = 0; y < h; y++) {
      const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
      for (let x = 0; x < w; x++, k++) {
        const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), A = (x1 - x0) * (y1 - y0);
        const m = (integral[y1 * W1 + x1] - integral[y0 * W1 + x1] - integral[y1 * W1 + x0] + integral[y0 * W1 + x0]) / A;
        bin[k] = gris[k] < m - 6 ? 1 : 0;
      }
    }
    const res = [];
    for (let k0 = 0; k0 < n; k0++) {
      if (bin[k0] !== 1) continue;
      let a = 0, z = 1; cola[0] = k0; bin[k0] = 2; let sx = 0, sy = 0, xa = w, xb = 0, ya = h, yb = 0;
      while (a < z) {
        const k = cola[a++], x = k % w, y = (k / w) | 0;
        sx += x; sy += y; if (x < xa) xa = x; if (x > xb) xb = x; if (y < ya) ya = y; if (y > yb) yb = y;
        if (x > 0 && bin[k - 1] === 1) { bin[k - 1] = 2; cola[z++] = k - 1; }
        if (x < w - 1 && bin[k + 1] === 1) { bin[k + 1] = 2; cola[z++] = k + 1; }
        if (y > 0 && bin[k - w] === 1) { bin[k - w] = 2; cola[z++] = k - w; }
        if (y < h - 1 && bin[k + w] === 1) { bin[k + w] = 2; cola[z++] = k + w; }
      }
      const bw = xb - xa + 1, bh = yb - ya + 1;
      if (bw < minLado || bh < minLado || bw > 4 * bh || bh > 4 * bw || z < 0.2 * bw * bh || bw > w * 0.6) continue;
      if (xa <= 1 || ya <= 1 || xb >= w - 2 || yb >= h - 2) continue;
      const p = esquinas(z, sx / z, sy / z, w); if (!p) continue;
      let lados = p.map((q, i) => Math.hypot(q.x - p[(i + 1) % 4].x, q.y - p[(i + 1) % 4].y));
      const lm = Math.min(...lados), lM = Math.max(...lados);
      if (lm < minLado * 0.7 || lM > 2.5 * lm) continue;
      const q = refinar(gris, w, h, p) || p;
      const c = leer(gris, w, h, q, maxErr); if (!c) continue;
      const E = [0, 1, 2, 3].map(i => q[(i + c.g) % 4]);
      const H = homografia(q), C = aplicar(H, .5, .5);
      res.push({ id: c.id, x: C.x, y: C.y, lado: (lados[0] + lados[1] + lados[2] + lados[3]) / 4, esquinas: E, errores: c.e });
    }
    const uno = {}; for (const m of res) if (!uno[m.id] || m.errores < uno[m.id].errores) uno[m.id] = m;
    return Object.values(uno);
  }

  function esquinas(z, cx, cy, w) {
    let d = -1, a, b, c, e;
    for (let i = 0; i < z; i++) { const k = cola[i], x = k % w - cx, y = ((k / w) | 0) - cy, q = x * x + y * y; if (q > d) { d = q; a = k; } }
    const P = k => ({ x: k % w, y: (k / w) | 0 }), A = P(a); d = -1;
    for (let i = 0; i < z; i++) { const k = cola[i], x = k % w - A.x, y = ((k / w) | 0) - A.y, q = x * x + y * y; if (q > d) { d = q; b = k; } }
    const B = P(b), ux = B.x - A.x, uy = B.y - A.y; let mx = 0, mn = 0;
    for (let i = 0; i < z; i++) { const k = cola[i], s = ux * (((k / w) | 0) - A.y) - uy * (k % w - A.x); if (s > mx) { mx = s; c = k; } if (s < mn) { mn = s; e = k; } }
    if (c === undefined || e === undefined) return null;
    return [A, P(e), B, P(c)]; // horario en la imagen
  }

  const api = { detectar, CODIGOS };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Detector = api;
})(this);
