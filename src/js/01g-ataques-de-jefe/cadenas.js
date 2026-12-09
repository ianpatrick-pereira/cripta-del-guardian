// Ataque del Señor del Osario (v0.72): Red de cadenas.
// Lanza redes de cadenas y huesos que giran despacio; si te atrapan, te frenan (src/sprites/os_red.png).
import { defBossMove } from '../01a-registro.js';
import { sfx } from '../05-audio.js';
import { enemyShoot } from '../14-enemigos.js';
import { bossIdle } from '../16-jefes.js';
defBossMove('cadenas', {
  hacer(e, dt, c) {
    const { a, ph2 } = c;
    e.timer += dt;
    const tandas = ph2 ? 3 : 2, n = ph2 ? 4 : 3;
    while (e.k < tandas && e.timer >= .3 + e.k * .6) {
      for (let i = 0; i < n; i++) { const pr = enemyShoot(e, a + (i - (n - 1) / 2) * .38 + (e.k % 2 ? .19 : 0), 125, 11, '#bfe8ff', 1, 'web'); pr.anim = 'os_red'; pr.ss = 1.5; pr.gira = i % 2 ? 2.4 : -2.4; }
      e.k++; sfx(180, .2, 'triangle', .04, -60);
    }
    if (e.timer > .3 + tandas * .6 + .4) bossIdle(e);
  }
});
