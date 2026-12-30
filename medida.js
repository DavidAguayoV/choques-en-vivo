/* De la imagen a la posición y la velocidad. Sin nada de choques: solo x, t y v. */
(function (raiz) {
  'use strict';
  /* Riel: guarda los marcadores fijos 1 y 2 (promedio de los últimos cuadros) y convierte
     un punto de la imagen en posición x sobre la recta 1 -> 2, en cm. Si la cámara está girada,
     la escala cambia a lo largo del riel; se corrige con el tamaño aparente de 1 y 2. */
  class Riel {
    constructor(D) { this.D = D; this.reiniciar(); }
    reiniciar() { this.h = { 1: [], 2: [] }; this.p = 1; this.listo = false; this.movida = false; }
    agregar(ms) {
      this.movida = false;
      for (const m of ms) {
        const h = this.h[m.id]; if (!h) continue;
        if (h.length > 5) {
          const a = media(h), d = Math.hypot(m.x - a.x, m.y - a.y);
          if (d > 0.12 * m.lado) { this.movida = true; h.length = 0; }
        }
        h.push({ x: m.x, y: m.y, e: m.esquinas }); if (h.length > 45) h.shift();
      }
      if (!this.h[1].length || !this.h[2].length) { this.listo = false; return; }
      this.a = media(this.h[1]); this.b = media(this.h[2]);
      const dx = this.b.x - this.a.x, dy = this.b.y - this.a.y; this.L2 = dx * dx + dy * dy; this.dx = dx; this.dy = dy;
      const s1 = this.largo(this.h[1]), s2 = this.largo(this.h[2]);
      this.p = Math.min(1.6, Math.max(0.62, Math.sqrt(s2 / s1)));
      this.listo = this.h[1].length > 4 && this.h[2].length > 4;
    }
    largo(h) { // tamaño del marcador medido a lo largo del riel
      let s = 0; const L = Math.sqrt(this.L2);
      for (const q of h) {
        const e = q.e, l = i => Math.abs((e[(i + 1) % 4].x - e[i].x) * this.dx + (e[(i + 1) % 4].y - e[i].y) * this.dy) / L;
        s += Math.max(l(0) + l(2), l(1) + l(3)) / 2;
      }
      return s / h.length;
    }
    x(q) { const u = ((q.x - this.a.x) * this.dx + (q.y - this.a.y) * this.dy) / this.L2; return this.D * u * this.p / (u * this.p + 1 - u); }
    punto(x) { const f = x / this.D, u = f / (this.p - f * this.p + f); return { x: this.a.x + u * this.dx, y: this.a.y + u * this.dy }; }
  }
  function media(h) { let x = 0, y = 0; for (const q of h) { x += q.x; y += q.y; } return { x: x / h.length, y: y / h.length }; }

  /* Recta x = x0 + v t por mínimos cuadrados. ev: error estándar de v */
  function recta(P) {
    const n = P.length; if (n < 3) return null;
    let mt = 0, mx = 0; for (const p of P) { mt += p.t; mx += p.x; } mt /= n; mx /= n;
    let a = 0, b = 0, c = 0; for (const p of P) { const t = p.t - mt, x = p.x - mx; a += t * t; b += t * x; c += x * x; }
    if (a < 1e-9) return null;
    const v = b / a, r = Math.max(0, c - v * b);
    return { v, x0: mx - v * mt, ev: Math.sqrt(r / (n - 2) / a), s: Math.sqrt(r / (n - 2)), n };
  }
  const api = { Riel, recta }; if (typeof module !== 'undefined') module.exports = api; else raiz.Medida = api;
})(this);
