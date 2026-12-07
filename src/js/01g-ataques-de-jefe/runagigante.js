// Ataque de El Escriba Ciego (v0.85): runa gigante. Dibuja en el suelo un círculo de runas donde estás que se va
// llenando; al completarse estalla. 1 runa en fase 1, 2 en fase 2 y 3 en fase 3 (las demás cerca de ti).
import { ctx } from '../00-inicio.js';
import { TAU, rand } from '../01-utilidades.js';
import { defBossMove } from '../01a-registro.js';
import { ANIM, drawSpr } from '../02-pixel-art.js';
import { noise, sfx } from '../05-audio.js';
import { G } from '../07-estado.js';
import { shake } from '../09-efectos.js';
import { hurtPlayer } from '../13-armadura.js';
import { quien } from '../14-enemigos.js';
import { bossIdle } from '../16-jefes.js';
const RUNA_LLENA = 1.6, R_RUNA = 80;
defBossMove('runagigante', {
  hacer(e, dt, c) {
    const { p, ph2, ph3 } = c;
    e.timer += dt;
    if (e.k === 0 && e.timer >= .4) {
      e.k = 1; e.runas = [{ x: p.x, y: p.y, t: 0 }];
      const n = ph3 ? 2 : ph2 ? 1 : 0;
      for (let i = 0; i < n; i++) { const a = rand(0, TAU), d = rand(110, 170); e.runas.push({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, t: -.25 * (i + 1) }); }
      sfx(600, .5, 'sine', .03, -200);
    }
    if (e.k === 1) {
      for (const R of e.runas) {
        R.t += dt;
        if (!R.hecha && R.t >= RUNA_LLENA) {
          R.hecha = true; if (Math.hypot(p.x - R.x, p.y - R.y) < R_RUNA + p.r) hurtPlayer(2, quien(e));
          if (ANIM.es_runa) G.parts.push({ x: R.x, y: R.y, vx: 0, vy: 0, life: .4, max: .4, fx: 'es_estalla', s: R_RUNA / 11, color: '', size: 0 });
          else for (let i = 0; i < 16; i++) { const a = i * TAU / 16; G.parts.push({ x: R.x, y: R.y, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260, life: .3, max: .3, color: '#c9a0ff', size: 4 }); }
          shake(6); noise(.2, .06, 900); sfx(200, .3, 'square', .04, -80);
        }
      }
      if (e.runas.every(R => R.hecha)) { e.k = 2; e.timer = 0; }
    }
    if (e.k === 2 && e.timer > .4) bossIdle(e);
  },
  aviso(e) {
    if (e.st !== 'runagigante' || e.k !== 1) return;
    for (const R of e.runas) {
      if (R.hecha || R.t < 0) continue;
      const k = Math.min(1, R.t / RUNA_LLENA);
      if (ANIM.es_runa) { drawSpr('es_runa~reposo~' + Math.min(3, Math.floor(k * 4)), R.x, R.y, R_RUNA / 11, { alpha: .9 }); continue; }
      ctx.fillStyle = `rgba(176,112,255,${.08 + .2 * k})`; ctx.beginPath(); ctx.arc(R.x, R.y, R_RUNA, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#b070ff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(R.x, R.y, R_RUNA, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.stroke();
      ctx.lineWidth = 1.5; ctx.beginPath(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * TAU * 2 / 5; ctx[i ? 'lineTo' : 'moveTo'](R.x + Math.cos(a) * R_RUNA * .8, R.y + Math.sin(a) * R_RUNA * .8); } ctx.closePath(); ctx.globalAlpha = k; ctx.stroke(); ctx.globalAlpha = 1;
    }
  },
  // fila «reposo» de escriba_atq: dibuja la runa en el suelo con las cuatro plumas
  pose(e, A) { const c = A.reposo.cuadros; return e.st === 'prep' ? c[0] : c[1 + Math.floor(e.timer * 6) % 3]; }
});
