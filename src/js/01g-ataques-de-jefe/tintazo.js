// Ataque de El Escriba Ciego (v0.85): tintazo. Lanza gotas de tinta desde sus cuatro manos, en abanico hacia ti:
// una tanda en fase 1, dos en fase 2 y tres en fase 3.
import { defBossMove } from '../01a-registro.js';
import { ANIM } from '../02-pixel-art.js';
import { sfx } from '../05-audio.js';
import { enemyShoot, leadAng } from '../14-enemigos.js';
import { bossIdle } from '../16-jefes.js';
defBossMove('tintazo', {
  hacer(e, dt, c) {
    const { ph2, ph3 } = c;
    e.timer += dt;
    const n = ph3 ? 3 : ph2 ? 2 : 1;
    if (e.k < n && e.timer >= .45 + e.k * .5) {
      const a = leadAng(e, 360, .6);
      for (let i = 0; i < 4; i++) {
        const pr = enemyShoot(e, a + (i - 1.5) * .2, 360, 8, '#7a3cff', 1);
        if (ANIM.pl_tinta) { pr.anim = 'pl_tinta'; pr.ss = 1.4; pr.rotOff = 0; }
      }
      sfx(500, .1, 'sine', .03, -200); e.k++;
    }
    if (e.timer >= .45 + n * .5 + .3) bossIdle(e);
  },
  // fila «caminar» de escriba_atq: echa los brazos atrás y lanza
  pose(e, A) { const c = A.caminar.cuadros; return e.st === 'prep' ? c[0] : c[Math.min(3, 1 + Math.floor((e.timer - .45) / .5 * 3) % 3)] || c[1]; }
});
