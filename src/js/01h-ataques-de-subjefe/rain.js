// Ataque de subjefe: rain
import { rand } from '../01-utilidades.js';
import { defSubMove } from '../01a-registro.js';
import { G } from '../07-estado.js';
import { hazard } from '../14-enemigos.js';
import { subIdle } from '../15-subjefes.js';
defSubMove('rain', {
  hacer(e, dt, c) {
    const { p, S, ph2 } = c;
    e.timer += dt;
    const n = ph2 ? 7 : 5;
    while (e.k < n && e.timer >= e.k * .16) {
      const t = .5 + e.k * .1, j = e.k === 0 ? 0 : 70;
      const E = S.efectos;   // v0.72: si el subjefe tiene dibujo, cae del cielo y estalla al tocar el suelo
      hazard(p.x + G.pv.x * t * .8 + rand(-j, j), p.y + G.pv.y * t * .8 + rand(-j, j), 38, .85, 1, S.pc || '#e3a24a',
        E && E.cae ? { fx: E.cae, s: 2.4, fy: 18, caida: 160, fxT: .5, fxFin: E.estalla, sFin: 2.6, fyFin: 8 } : undefined);
      e.k++;
    }
    if (e.timer > 1.4) subIdle(e);
  }
});
