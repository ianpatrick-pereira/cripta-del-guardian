// Ataque del Protector (v0.80): tajo de luz. Toma impulso, se lanza hacia ti con las alas y corta en horizontal.
// Fase 2: dos tajos seguidos; fase 3: tres. Deja una estela de luz (pr_tajo) y cada corte suelta arcos de luz.
import { ctx } from '../00-inicio.js';
import { dist } from '../01-utilidades.js';
import { defBossMove } from '../01a-registro.js';
import { sfx } from '../05-audio.js';
import { G } from '../07-estado.js';
import { moveEnt } from '../08-colisiones.js';
import { shake } from '../09-efectos.js';
import { hurtPlayer } from '../13-armadura.js';
import { leadAng, quien } from '../14-enemigos.js';
import { bossIdle } from '../16-jefes.js';
import { arcoLuz } from './ondaluz.js';
defBossMove('tajoluz', {
  hacer(e, dt, c) {
    const { p, ph2, ph3 } = c;
    e.timer += dt;
    if (!e.reps) e.reps = ph3 ? 3 : ph2 ? 2 : 1;
    const wind = ph2 ? .55 : .75, sp = ph2 ? 620 : 540;
    if (e.k === 0) {
      if (e.timer < wind - .2) e.ca = leadAng(e, sp, .4);
      if (e.timer >= wind) { e.k = 1; e.timer = 0; e.pego = false; sfx(700, .25, 'sawtooth', .05, -500); }
    } else if (e.k === 1) {
      moveEnt(e, Math.cos(e.ca) * sp * dt, Math.sin(e.ca) * sp * dt);
      if (!e.pego && dist(e, p) < e.r + p.r + 26) { e.pego = true; hurtPlayer(3, quien(e)); }
      if (e.timer > .32) {
        e.k = 2; e.timer = 0; shake(6);
        // al cortar suelta arcos de luz hacia ti (1 en fase 1, 3 después)
        const a = Math.atan2(p.y - e.y, p.x - e.x);
        for (let i = 0, n = ph2 ? 3 : 1; i < n; i++) arcoLuz(e, a + (i - (n - 1) / 2) * .3, 340);
        G.parts.push({ x: e.x + Math.cos(e.ca) * 30, y: e.y + Math.sin(e.ca) * 30, vx: 0, vy: 0, life: .45, max: .45, fx: 'pr_tajo', pre: .2, s: 2.6, rot: e.ca, color: '', size: 0 });
      }
    } else if (e.timer > .25) { if (--e.reps > 0) { e.k = 0; e.timer = .25; } else bossIdle(e); }
  },
  // aviso: la franja por donde va a cortar
  aviso(e) {
    if (e.st !== 'tajoluz' || e.k !== 0) return;
    ctx.globalAlpha = .2; ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = e.r * 2;
    ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x + Math.cos(e.ca) * 200, e.y + Math.sin(e.ca) * 200); ctx.stroke(); ctx.globalAlpha = 1;
  },
  // fila «reposo» de protector_atq: se agacha, se lanza, corta, se recupera
  pose(e, A) { const c = A.reposo.cuadros; return e.st === 'prep' || e.k === 0 ? c[0] : e.k === 1 ? c[e.timer < .12 ? 1 : 2] : c[3]; }
});
