// Ataque del Señor del Osario (v0.72): Embestida helada.
// Carga con el cetro por delante dejando una estela de escarcha y huesos; al chocar revienta el hielo (os_estela, os_impacto).
import { ctx } from '../00-inicio.js';
import { defBossMove } from '../01a-registro.js';
import { sfx } from '../05-audio.js';
import { G } from '../07-estado.js';
import { moveEnt, pushOutProps } from '../08-colisiones.js';
import { burst, damageProp, shake } from '../09-efectos.js';
import { leadAng } from '../14-enemigos.js';
import { bossIdle, bossRing } from '../16-jefes.js';
const fx = (fx, x, y, s, life, rot = 0) => G.parts.push({ x, y, vx: 0, vy: 0, life, max: life, fx, s, rot, color: '', size: 0 });
defBossMove('carga', {
  hacer(e, dt, c) {
    const { ph2, ph3, bcol } = c;
    e.timer += dt;
    const wind = ph2 ? .6 : .8, sp = ph2 ? 620 : 520;
    if (!e.reps) e.reps = ph3 ? 3 : ph2 ? 2 : 1;
    if (e.k === 0) {
      if (e.timer < wind - .22) e.ca = leadAng(e, sp, .5);
      if (e.timer >= wind) { e.k = 1; e.timer = 0; sfx(80, .3, 'sawtooth', .05); }
    } else {
      const hit = moveEnt(e, Math.cos(e.ca) * sp * dt, Math.sin(e.ca) * sp * dt);
      const o = pushOutProps(e); if (o && o.kind !== 'merchant') damageProp(o, 99);
      e.estT = (e.estT || 0) - dt;
      if (e.estT <= 0) { e.estT = .045; fx('os_estela', e.x - Math.cos(e.ca) * 20, e.y + 4 - Math.sin(e.ca) * 20, 3.2, .35, e.ca); }
      if (hit || e.timer > .75) {
        const ix = e.x + Math.cos(e.ca) * e.r, iy = e.y + Math.sin(e.ca) * e.r;
        if (hit) { shake(12); burst(ix, iy, '#bfe8ff', 16, 200); fx('os_impacto', ix, iy - 14, 3.4, .5); if (ph2) bossRing(e, 12, 170, bcol); }
        if (--e.reps > 0) { e.k = 0; e.timer = .3; } else bossIdle(e);
      }
    }
  },
  // aviso: la franja por donde va a pasar
  aviso(e) {
    if (e.k !== 0) return;
    ctx.globalAlpha = .22; ctx.strokeStyle = '#9bd8ff'; ctx.lineWidth = e.r * 2;
    ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x + Math.cos(e.ca) * 420, e.y + Math.sin(e.ca) * 420); ctx.stroke(); ctx.globalAlpha = 1;
  }
});
