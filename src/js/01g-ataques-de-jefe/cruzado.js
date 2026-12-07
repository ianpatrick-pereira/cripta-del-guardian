// Ataque de El Rōnin sin Rostro (v0.83): cortes cruzados. Corta el aire dos veces y aparecen dos líneas en X donde
// estás; estallan al rato. 1 X en fase 1, 2 en fase 2 (la segunda más tarde), 3 en fase 3.
import { rand } from '../01-utilidades.js';
import { defBossMove } from '../01a-registro.js';
import { sfx } from '../05-audio.js';
import { G } from '../07-estado.js';
import { bossIdle } from '../16-jefes.js';
import { lineaDiferida } from '../26f-silencio.js';
const LARGO_X = 150;
function equis(e, x, y, giro, t) {
  for (const a of [Math.PI / 4 + giro, -Math.PI / 4 + giro])
    lineaDiferida(e, x - Math.cos(a) * LARGO_X, y - Math.sin(a) * LARGO_X, x + Math.cos(a) * LARGO_X, y + Math.sin(a) * LARGO_X, t, 2);
}
defBossMove('cruzado', {
  hacer(e, dt, c) {
    const { p, ph2, ph3 } = c;
    e.timer += dt;
    const n = ph3 ? 3 : ph2 ? 2 : 1;
    if (e.k < n && e.timer >= .4 + e.k * .45) {
      const off = e.k === 0 ? 0 : 90;
      equis(e, p.x + rand(-off, off), p.y + rand(-off, off), e.k * .4, .9);
      sfx(1600 - e.k * 200, .12, 'sawtooth', .03, -900);
      e.k++;
      G.parts.push({ x: e.x, y: e.y, vx: 0, vy: 0, life: .2, max: .2, color: 'rgba(201,160,255,.6)', size: 14 });
    }
    if (e.timer >= .4 + n * .45 + .5) bossIdle(e);
  },
  // fila «caminar» de ronin_atq: desenvaina, corta en X, pose, envaina
  pose(e, A) { const c = A.caminar.cuadros; return e.st === 'prep' ? c[0] : e.timer < .6 ? c[1] : e.k < 3 && e.timer < 1.4 ? c[2] : c[3]; }
});
