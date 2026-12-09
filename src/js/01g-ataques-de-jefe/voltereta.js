// Ataque de La Cazadora Errante (v0.82): voltereta. Si estás cerca, salta hacia atrás alejándose de ti y en el aire
// suelta un abanico de flechas (3 en fase 1, 5 en fase 2, 7 en fase 3). Así nunca se deja acorralar.
import { defBossMove } from '../01a-registro.js';
import { sfx } from '../05-audio.js';
import { moveEnt } from '../08-colisiones.js';
import { bossIdle } from '../16-jefes.js';
import { flechaEspectral } from './tiroespectral.js';
defBossMove('voltereta', {
  hacer(e, dt, c) {
    const { p, ph2, ph3 } = c;
    e.timer += dt;
    if (e.k === 0) { e.k = 1; e.huye = Math.atan2(e.y - p.y, e.x - p.x); sfx(500, .2, 'triangle', .04, 300); }
    if (e.k === 1) {
      moveEnt(e, Math.cos(e.huye) * 520 * dt, Math.sin(e.huye) * 520 * dt);
      if (e.timer >= .25) {
        e.k = 2; const n = ph3 ? 7 : ph2 ? 5 : 3, a = Math.atan2(p.y - e.y, p.x - e.x);
        for (let i = 0; i < n; i++) flechaEspectral(e, a + (i - (n - 1) / 2) * .22, 480);
        sfx(1000, .1, 'triangle', .04, -400);
      }
    }
    if (e.k === 2) moveEnt(e, Math.cos(e.huye) * 260 * dt, Math.sin(e.huye) * 260 * dt);
    if (e.timer >= .5) bossIdle(e);
  },
  // fila «herido» de cazadora_atq: agacha, voltereta, cae, lista
  pose(e, A) { const c = A.herido.cuadros; return e.st === 'prep' ? c[0] : e.timer < .25 ? c[1] : e.timer < .4 ? c[2] : c[3]; }
});
