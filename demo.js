/* Choque de demostración: dos carros en un riel, dibujados con sus marcadores. */
(function (raiz) {
  'use strict';
  const m = { A: .5, B: .25 }, CR = .8, V = 28, ANCHO = 12;
  function crear(D) {
    const c = document.createElement('canvas'), W = c.width = 1280, H = c.height = 720, g = c.getContext('2d');
    const e = 1040 / D, k = D / 100, y = 330, xB = 48 * k, xA = 10 * k, L = ANCHO * k, v = V * k;
    const tc = (xB - xA - L) / v + .8, vA = v * (m.A - CR * m.B) / (m.A + m.B), vB = v * (1 + CR) * m.A / (m.A + m.B);
    const pos = t => t < .8 ? [xA, xB] : t < tc ? [xA + v * (t - .8), xB] : [xB - L + vA * (t - tc), xB + vB * (t - tc)];
    const T = tc + 42 * k / vB + .4;
    const X = x => 120 + e * x;
    function marca(id, x, y) {
      const s = 5 * k * e, b = Detector.CODIGOS[id], q = s / 6; g.fillStyle = '#fff'; g.fillRect(x - s * .67, y - s * .67, s * 1.34, s * 1.34);
      g.fillStyle = '#161616'; g.fillRect(x - s / 2, y - s / 2, s, s); g.fillStyle = '#fff';
      for (let i = 0; i < 16; i++) if (b[i] === '1') g.fillRect(x - s / 2 + q * (1 + i % 4) - .3, y - s / 2 + q * (1 + (i >> 2)) - .3, q + .6, q + .6);
    }
    function dibujar(t) {
      const [a, b] = pos(t);
      g.fillStyle = '#C9CFD4'; g.fillRect(0, 0, W, H); g.fillStyle = '#8D969E'; g.fillRect(0, y + 78, W, H);
      g.fillStyle = '#59636C'; g.fillRect(50, y + 58, W - 100, 20);
      g.fillStyle = '#6C7780'; g.fillRect(X(0) - 5, y, 10, 60); g.fillRect(X(D) - 5, y, 10, 60);
      for (const [x, f] of [[a, '#7D8790'], [b, '#A3ABB2']]) {
        g.fillStyle = f; g.fillRect(X(x) - L * e / 2, y - 42, L * e, 86); g.fillStyle = '#2A2F34';
        for (const d of [-.3, .3]) { g.beginPath(); g.arc(X(x + d * L), y + 46, 13, 0, 7); g.fill(); }
      }
      marca('1', X(0), y); marca('2', X(D), y); marca('A', X(a), y); marca('B', X(b), y);
    }
    return { lienzo: c, dibujar, T, real: { v, vA, vB, tc } };
  }
  raiz.Demo = { crear };
})(this);
