// Ataque del Protector (v0.81): giro de luz. Gira con la espada extendida avanzando hacia ti; corta todo lo que
// tenga cerca y lanza arcos de luz en espiral (1 por vuelta en fase 2, 2 opuestos en fase 3).
import { ctx } from '../00-inicio.js';
import { TAU, dist } from '../01-utilidades.js';
import { defBossMove } from '../01a-registro.js';
import { sfx } from '../05-audio.js';
import { G } from '../07-estado.js';
import { moveEnt } from '../08-colisiones.js';
import { hurtPlayer } from '../13-armadura.js';
import { quien } from '../14-enemigos.js';
import { bossIdle } from '../16-jefes.js';
import { arcoLuz } from './ondaluz.js';
const R_GIRO = 82, T_GIRO = 1.8;
defBossMove('giro', {
  hacer(e, dt, c) {
    const { p, ph3 } = c;
    e.timer += dt;
    if (e.k === 0) { e.k = 1; e.giroA = 0; e.tiroT = 0; e.corteT = 0; sfx(380, .5, 'sawtooth', .04, 300); }
    const a = Math.atan2(p.y - e.y, p.x - e.x);
    moveEnt(e, Math.cos(a) * 90 * dt, Math.sin(a) * 90 * dt);
    e.giroA += dt * 14; e.tiroT -= dt; e.corteT -= dt;
    if (e.corteT <= 0) {
      e.corteT = .3;
      G.parts.push({ x: e.x, y: e.y, vx: 0, vy: 0, life: .3, max: .3, fx: 'pr_tajo', pre: .1, s: 2.6, rot: e.giroA, color: '', size: 0 });
      if (dist(e, p) < R_GIRO + p.r) hurtPlayer(2, quien(e));
    }
    if (e.tiroT <= 0) { e.tiroT = .16; arcoLuz(e, e.giroA, 260); if (ph3) arcoLuz(e, e.giroA + Math.PI, 260); }
    if (e.timer > T_GIRO) bossIdle(e);
  },
  aviso(e) {
    if (e.st !== 'giro') return;
    ctx.strokeStyle = 'rgba(255,224,138,.45)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e.x, e.y, R_GIRO, 0, TAU); ctx.stroke();
  },
  // reposo de protector_atq: cuadros de corte alternados muy rápido (parece que gira)
  pose(e, A) { const c = A.reposo.cuadros; return e.st === 'prep' ? c[0] : c[2 + (Math.floor(G.time * 12) % 2)]; }
});
