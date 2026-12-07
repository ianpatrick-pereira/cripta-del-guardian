// Ataque de El Rōnin sin Rostro (v0.83, fases 2 y 3): torbellino. Gira con la katana avanzando hacia ti y corta
// todo lo que tenga cerca; al terminar deja líneas en estrella que estallan (4 en fase 2, 6 en fase 3).
import { ctx } from '../00-inicio.js';
import { TAU, dist } from '../01-utilidades.js';
import { defBossMove } from '../01a-registro.js';
import { sfx } from '../05-audio.js';
import { moveEnt } from '../08-colisiones.js';
import { hurtPlayer } from '../13-armadura.js';
import { quien } from '../14-enemigos.js';
import { bossIdle } from '../16-jefes.js';
import { lineaDiferida } from '../26f-silencio.js';
const R_TORB = 78, T_TORB = 1.4;
defBossMove('torbellino', {
  hacer(e, dt, c) {
    const { p, ph3 } = c;
    e.timer += dt;
    if (e.k === 0) { e.k = 1; e.tick = 0; sfx(300, .6, 'sawtooth', .04, 400); }
    if (e.k === 1) {
      const a = Math.atan2(p.y - e.y, p.x - e.x);
      moveEnt(e, Math.cos(a) * 110 * dt, Math.sin(a) * 110 * dt);
      if ((e.tick -= dt) <= 0) { e.tick = .3; if (dist(e, p) < R_TORB + p.r) hurtPlayer(2, quien(e)); }
      if (e.timer >= T_TORB) {
        e.k = 2; e.timer = 0;
        const n = ph3 ? 6 : 4, g = Math.random() * TAU;
        for (let i = 0; i < n; i++) { const an = g + i * TAU / n; lineaDiferida(e, e.x, e.y, e.x + Math.cos(an) * 220, e.y + Math.sin(an) * 220, .6, 2); }
      }
    }
    if (e.k === 2 && e.timer > .5) bossIdle(e);
  },
  aviso(e) {
    if (e.st !== 'torbellino' || e.k !== 1) return;
    ctx.strokeStyle = 'rgba(201,160,255,.45)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e.x, e.y, R_TORB, 0, TAU); ctx.stroke();
  },
  // fila «herido» de ronin_atq: desenvaina, giro 1, giro 2, se recupera
  pose(e, A) { const c = A.herido.cuadros; return e.st === 'prep' ? c[0] : e.k === 1 ? c[1 + (Math.floor(e.timer * 10) % 2)] : c[3]; }
});
