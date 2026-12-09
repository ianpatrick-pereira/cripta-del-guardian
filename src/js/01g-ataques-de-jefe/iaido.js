// Ataque de El Rōnin sin Rostro (v0.83): iaido. Se agacha con la mano en la empuñadura, cruza la sala de un tajo
// (te corta si estás en su camino) y deja la línea del corte, que estalla un momento después. 1 vez en fase 1,
// 2 en fase 2 y 3 en fase 3.
import { ctx } from '../00-inicio.js';
import { dist } from '../01-utilidades.js';
import { defBossMove } from '../01a-registro.js';
import { sfx } from '../05-audio.js';
import { G } from '../07-estado.js';
import { moveEnt } from '../08-colisiones.js';
import { hurtPlayer } from '../13-armadura.js';
import { leadAng, quien } from '../14-enemigos.js';
import { bossIdle } from '../16-jefes.js';
import { lineaDiferida } from '../26f-silencio.js';
const VEL_IAIDO = 900, T_IAIDO = .3;
defBossMove('iaido', {
  hacer(e, dt, c) {
    const { p, ph2, ph3 } = c;
    e.timer += dt;
    if (!e.reps) e.reps = ph3 ? 3 : ph2 ? 2 : 1;
    if (e.k === 0) {
      if (e.timer < .45) e.ca = leadAng(e, VEL_IAIDO, .3);
      if (e.timer >= (ph2 ? .55 : .7)) { e.k = 1; e.timer = 0; e.pego = false; e.ini = { x: e.x, y: e.y }; sfx(2200, .08, 'square', .03, -1600); }
    } else if (e.k === 1) {
      moveEnt(e, Math.cos(e.ca) * VEL_IAIDO * dt, Math.sin(e.ca) * VEL_IAIDO * dt);
      if (!e.pego && dist(e, p) < e.r + p.r + 16) { e.pego = true; hurtPlayer(3, quien(e)); }
      G.parts.push({ x: e.x, y: e.y, vx: 0, vy: 0, life: .2, max: .2, color: 'rgba(201,160,255,.5)', size: 10 });
      if (e.timer >= T_IAIDO) { e.k = 2; e.timer = 0; lineaDiferida(e, e.ini.x, e.ini.y, e.x, e.y, .55, 2); }
    } else if (e.timer > .35) { if (--e.reps > 0) { e.k = 0; e.timer = .2; } else bossIdle(e); }
  },
  // la franja por donde va a cortar
  aviso(e) {
    if (e.st !== 'iaido' || e.k !== 0) return;
    const L = VEL_IAIDO * T_IAIDO;
    ctx.globalAlpha = .18; ctx.strokeStyle = '#c9a0ff'; ctx.lineWidth = e.r * 1.6;
    ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x + Math.cos(e.ca) * L, e.y + Math.sin(e.ca) * L); ctx.stroke(); ctx.globalAlpha = 1;
  },
  // fila «reposo» de ronin_atq: mano en la empuñadura, se lanza, corte terminado, envaina
  pose(e, A) { const c = A.reposo.cuadros; return e.st === 'prep' || e.k === 0 ? c[0] : e.k === 1 ? c[1] : c[e.timer < .2 ? 2 : 3]; }
});
