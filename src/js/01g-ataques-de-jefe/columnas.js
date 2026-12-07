// Ataque del Protector (v0.80, fase 2 y 3): columnas de luz. Alza la espada y marca círculos en el suelo
// (donde estás y alrededor); al rato brota una columna de luz en cada uno (pr_columna).
import { TAU, rand } from '../01-utilidades.js';
import { defBossMove } from '../01a-registro.js';
import { sfx } from '../05-audio.js';
import { G } from '../07-estado.js';
import { shake } from '../09-efectos.js';
import { hurtPlayer } from '../13-armadura.js';
import { quien } from '../14-enemigos.js';
import { bossIdle } from '../16-jefes.js';
const AVISO_COL = .8, R_COL = 34;
defBossMove('columnas', {
  hacer(e, dt, c) {
    const { p, ph3 } = c;
    e.timer += dt;
    if (e.k === 0 && e.timer >= .4) {
      e.k = 1; e.cols = [{ x: p.x, y: p.y, t: 0 }];
      const n = ph3 ? 6 : 4;
      for (let i = 0; i < n; i++) { const a = i * TAU / n + rand(-.3, .3), d = rand(70, 150); e.cols.push({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, t: -i * .08 }); }
      for (const C of e.cols) G.parts.push({ x: C.x, y: C.y, vx: 0, vy: 0, life: AVISO_COL + .5 - C.t, max: AVISO_COL + .5 - C.t, fx: 'pr_columna', pre: AVISO_COL - C.t, s: 3.8, color: '', size: 0 });
      sfx(1200, .3, 'triangle', .03, -300);
    }
    if (e.k === 1) {
      for (const C of e.cols) {
        C.t += dt;
        if (!C.hecha && C.t >= AVISO_COL) { C.hecha = true; if (Math.hypot(p.x - C.x, p.y - C.y) < R_COL + p.r) hurtPlayer(2, quien(e)); }
      }
      if (e.cols.every(C => C.hecha)) { e.k = 2; e.timer = 0; shake(6); sfx(200, .3, 'sawtooth', .05, 300); }
    }
    if (e.k === 2 && e.timer > .5) bossIdle(e);
  },
  // fila «muerte» de protector_atq: alza la espada al cielo, brilla, apunta al suelo, se recupera
  pose(e, A) { const c = A.muerte.cuadros; return e.st === 'prep' || e.k === 0 ? c[e.timer < .2 ? 0 : 1] : e.k === 1 ? c[2] : c[3]; }
});
