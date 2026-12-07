// Ataque del Protector (v0.81, pedido de Patrick: «que use la espada para atacar»): combo de espadazos.
// Se acerca de un paso rápido y corta delante de él en abanico; 2 cortes en fase 1, 3 en fase 2, 4 en fase 3.
// El último corte (desde la fase 2) suelta un abanico de arcos de luz.
import { ctx } from '../00-inicio.js';
import { angDiff, dist } from '../01-utilidades.js';
import { defBossMove } from '../01a-registro.js';
import { sfx } from '../05-audio.js';
import { G } from '../07-estado.js';
import { moveEnt } from '../08-colisiones.js';
import { shake } from '../09-efectos.js';
import { hurtPlayer } from '../13-armadura.js';
import { quien } from '../14-enemigos.js';
import { bossIdle } from '../16-jefes.js';
import { arcoLuz } from './ondaluz.js';
const ALC_ESP = 100, ARCO_ESP = 1.15;   // alcance del corte y medio ángulo del abanico
defBossMove('espadazo', {
  hacer(e, dt, c) {
    const { p, ph2, ph3 } = c;
    e.timer += dt;
    if (!e.reps) e.reps = ph3 ? 4 : ph2 ? 3 : 2;
    if (e.k === 0) {   // paso rápido hacia ti mientras levanta la espada
      e.ca = Math.atan2(p.y - e.y, p.x - e.x);
      if (dist(e, p) > ALC_ESP * .7) moveEnt(e, Math.cos(e.ca) * 380 * dt, Math.sin(e.ca) * 380 * dt);
      if (e.timer >= (ph2 ? .3 : .4)) { e.k = 1; e.timer = 0; e.pego = false; }
    } else if (e.k === 1) {   // corta
      if (e.timer >= .1 && !e.pego) {
        e.pego = true; shake(5); sfx(520 + 80 * e.reps, .16, 'sawtooth', .05, -420);
        const lado = e.reps % 2 ? 1 : -1;
        G.parts.push({ x: e.x + Math.cos(e.ca) * 44, y: e.y + Math.sin(e.ca) * 44, vx: 0, vy: 0, life: .35, max: .35, fx: 'pr_tajo', pre: .15, s: 2.4, rot: e.ca + lado * .5, color: '', size: 0 });
        if (dist(e, p) < ALC_ESP + p.r && Math.abs(angDiff(e.ca, Math.atan2(p.y - e.y, p.x - e.x))) < ARCO_ESP) hurtPlayer(2, quien(e));
        if (e.reps === 1 && ph2) for (let i = 0; i < 5; i++) arcoLuz(e, e.ca + (i - 2) * .28, 320);
      }
      if (e.timer >= .3) { e.pego = false; if (--e.reps > 0) { e.k = 0; e.timer = .12; } else { e.k = 2; e.timer = 0; } }
    } else if (e.timer > .3) bossIdle(e);
  },
  // aviso: el abanico donde va a cortar
  aviso(e) {
    if (e.st !== 'espadazo' || e.k !== 0 || e.ca === undefined) return;
    ctx.globalAlpha = .18; ctx.fillStyle = '#ffe08a';
    ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.arc(e.x, e.y, ALC_ESP, e.ca - ARCO_ESP, e.ca + ARCO_ESP); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
  },
  // fila «reposo» de protector_atq: se agacha (paso), se lanza (alza), corta, se recupera
  pose(e, A) { const c = A.reposo.cuadros; return e.st === 'prep' ? c[0] : e.k === 0 ? c[1] : e.k === 1 ? c[2] : c[3]; }
});
