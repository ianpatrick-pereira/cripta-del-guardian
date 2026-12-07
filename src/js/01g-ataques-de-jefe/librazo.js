// Ataque de El Escriba Ciego (v0.85): librazo. Cierra de golpe un libro enorme: una onda de páginas sale en todas
// direcciones (12 en fase 1, 18 en fase 2, dos ondas en fase 3).
import { TAU } from '../01-utilidades.js';
import { defBossMove } from '../01a-registro.js';
import { ANIM } from '../02-pixel-art.js';
import { noise, sfx } from '../05-audio.js';
import { shake } from '../09-efectos.js';
import { enemyShoot } from '../14-enemigos.js';
import { bossIdle } from '../16-jefes.js';
function ondaPaginas(e, n, off) {
  for (let i = 0; i < n; i++) {
    const pr = enemyShoot(e, off + i * TAU / n, 230, 8, '#e8d8ff', 1);
    if (ANIM.es_pagina) { pr.anim = 'es_pagina'; pr.ss = 1.2; pr.rotOff = 0; }
  }
}
defBossMove('librazo', {
  hacer(e, dt, c) {
    const { ph2, ph3 } = c;
    e.timer += dt;
    if (e.k === 0 && e.timer >= .7) { e.k = 1; ondaPaginas(e, ph2 ? 18 : 12, 0); shake(9); noise(.2, .08, 400); sfx(110, .3, 'square', .05, -40); }
    if (e.k === 1 && ph3 && e.timer >= 1.1) { e.k = 2; ondaPaginas(e, 18, TAU / 36); sfx(110, .3, 'square', .05, -40); }
    if (e.timer >= 1.5) bossIdle(e);
  },
  // fila «herido» de escriba_atq: abre el libro, lo alza, lo cierra de golpe, onda
  pose(e, A) { const c = A.herido.cuadros; return e.st === 'prep' ? c[0] : e.timer < .4 ? c[1] : e.timer < .8 ? c[2] : c[3]; }
});
