// Ataque del Señor del Osario (v0.72): Calaveras de fuego frío.
// Alza el cetro y lanza abanicos de calaveras envueltas en llamas azules (src/sprites/os_calavera.png).
import { defBossMove } from '../01a-registro.js';
import { sfx } from '../05-audio.js';
import { enemyShoot, leadAng } from '../14-enemigos.js';
import { bossIdle } from '../16-jefes.js';
defBossMove('calaveras', {
  hacer(e, dt, c) {
    const { ph2, ph3 } = c;
    e.timer += dt;
    const tandas = ph3 ? 4 : 3, n = ph2 ? 7 : 5, abre = ph2 ? .17 : .2;
    while (e.k < tandas && e.timer >= .35 + e.k * .42) {
      const A = leadAng(e, 230, .6), gira = e.k % 2 ? abre / 2 : 0;   // las tandas se alternan: el hueco cambia de sitio
      for (let i = 0; i < n; i++) { const pr = enemyShoot(e, A + (i - (n - 1) / 2) * abre + gira, 230, 7, '#9bd8ff'); pr.y -= 26; pr.anim = 'os_calavera'; pr.ss = 1.5; }
      e.k++; sfx(300, .12, 'sawtooth', .03, -140);
    }
    if (e.timer > .35 + tandas * .42 + .3) bossIdle(e);
  }
});
