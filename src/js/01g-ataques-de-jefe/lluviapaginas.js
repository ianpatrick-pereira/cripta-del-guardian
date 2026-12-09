// Ataque de El Escriba Ciego (v0.85): lluvia de páginas. Alza los brazos y aparecen páginas afiladas en un círculo
// a tu alrededor; un momento después vuelan hacia donde estabas (10 en fase 2, 14 en fase 3).
import { ctx } from '../00-inicio.js';
import { TAU } from '../01-utilidades.js';
import { defBossMove } from '../01a-registro.js';
import { ANIM } from '../02-pixel-art.js';
import { sfx } from '../05-audio.js';
import { G } from '../07-estado.js';
import { enemyShoot } from '../14-enemigos.js';
import { bossIdle } from '../16-jefes.js';
const R_PAG = 230, AVISO_PAG = .8;
defBossMove('lluviapaginas', {
  hacer(e, dt, c) {
    const { p, ph3 } = c;
    e.timer += dt;
    if (e.k === 0 && e.timer >= .4) {
      e.k = 1; e.pag = { x: p.x, y: p.y, n: ph3 ? 14 : 10, off: Math.random() * TAU };
      sfx(1300, .3, 'triangle', .03, -500);
    }
    if (e.k === 1 && e.timer >= .4 + AVISO_PAG) {
      e.k = 2;
      const P = e.pag;
      for (let i = 0; i < P.n; i++) {
        const a = P.off + i * TAU / P.n, x = P.x + Math.cos(a) * R_PAG, y = P.y + Math.sin(a) * R_PAG;
        const pr = enemyShoot(e, a + Math.PI, 300, 8, '#e8d8ff', 1); pr.x = x; pr.y = y; pr.life = 1.6;
        if (ANIM.es_pagina) { pr.anim = 'es_pagina'; pr.ss = 1.2; pr.rotOff = 0; }
      }
      sfx(900, .2, 'sawtooth', .03, -600);
    }
    if (e.k === 2 && e.timer >= .4 + AVISO_PAG + .5) bossIdle(e);
  },
  aviso(e) {
    if (e.st !== 'lluviapaginas' || e.k !== 1) return;
    const P = e.pag, k = Math.min(1, (e.timer - .4) / AVISO_PAG);
    ctx.globalAlpha = .4 + .5 * k; ctx.fillStyle = '#e8d8ff';
    for (let i = 0; i < P.n; i++) { const a = P.off + i * TAU / P.n; ctx.save(); ctx.translate(P.x + Math.cos(a) * R_PAG, P.y + Math.sin(a) * R_PAG); ctx.rotate(a + G.time * 6); ctx.fillRect(-5, -7, 10, 14); ctx.restore(); }
    ctx.globalAlpha = 1;
  },
  // fila «muerte» de escriba_atq: alza los brazos y llueven páginas
  pose(e, A) { const c = A.muerte.cuadros; return e.st === 'prep' ? c[0] : c[1 + Math.floor(e.timer * 6) % 3]; }
});
