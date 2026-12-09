// Ataque del Protector (v0.80): salto volando. Despega con las alas, cae donde estabas clavando la espada
// y suelta un anillo de luz (pr_impacto) y, en fase 2, balas de luz en círculo.
import { ctx } from '../00-inicio.js';
import { TAU, dist } from '../01-utilidades.js';
import { defBossMove } from '../01a-registro.js';
import { D } from '../03-datos-del-juego.js';
import { noise, sfx } from '../05-audio.js';
import { G } from '../07-estado.js';
import { hitsWall } from '../08-colisiones.js';
import { shake } from '../09-efectos.js';
import { hurtPlayer } from '../13-armadura.js';
import { quien } from '../14-enemigos.js';
import { bossIdle, bossRing } from '../16-jefes.js';
const R_VUELO = 90;
defBossMove('vuelo', {
  hacer(e, dt, c) {
    const { p, ph2 } = c;
    e.timer += dt;
    if (e.k === 0) { e.air = true; e.k = 1; sfx(300, .4, 'triangle', .04, 300); }
    if (e.k === 1 && e.timer < .5) { const t = .5 * D().lead, tx = p.x + G.pv.x * t, ty = p.y + G.pv.y * t; e.tgt = hitsWall(tx, ty, e.r) ? { x: p.x, y: p.y } : { x: tx, y: ty }; }
    if (e.timer >= 1.05 && e.k === 1) {
      e.k = 2; e.air = false;
      if (!hitsWall(e.tgt.x, e.tgt.y, e.r)) { e.x = e.tgt.x; e.y = e.tgt.y; }
      shake(14); noise(.3, .1, 600); sfx(120, .4, 'square', .06, -60);
      G.parts.push({ x: e.x, y: e.y + 16, vx: 0, vy: 0, life: .55, max: .55, fx: 'pr_impacto', pre: .1, s: R_VUELO / 8.5, color: '', size: 0 });
      if (dist(e, p) < R_VUELO + p.r) hurtPlayer(3, quien(e));
      if (ph2) bossRing(e, 12, 180, '#ffe08a');
    }
    if (e.timer > 1.6) bossIdle(e);
  },
  // círculo donde va a caer
  aviso(e) {
    if (e.st !== 'vuelo' || e.k !== 1 || !e.tgt) return;
    const k = Math.min(1, e.timer / 1.05);
    ctx.fillStyle = `rgba(255,224,138,${.12 + .18 * k})`; ctx.beginPath(); ctx.arc(e.tgt.x, e.tgt.y, R_VUELO * (.5 + .5 * k), 0, TAU); ctx.fill();
    ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e.tgt.x, e.tgt.y, R_VUELO, 0, TAU); ctx.stroke();
  },
  // fila «herido» de protector_atq: se agacha, despega, en el aire con la espada abajo, clava la espada
  pose(e, A) { const c = A.herido.cuadros; return e.st === 'prep' ? c[0] : e.k === 1 ? c[e.timer < .3 ? 1 : 2] : c[3]; }
});
