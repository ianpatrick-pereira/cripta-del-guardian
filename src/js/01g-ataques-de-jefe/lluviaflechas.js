// Ataque de La Cazadora Errante (v0.82): lluvia de flechas. Dispara al cielo y marca círculos en el suelo (donde
// estás y alrededor); al rato caen las flechas en cada uno. 5 círculos en fase 1, 7 en fase 2, 9 en fase 3.
import { TAU, rand } from '../01-utilidades.js';
import { ctx } from '../00-inicio.js';
import { defBossMove } from '../01a-registro.js';
import { sfx } from '../05-audio.js';
import { G } from '../07-estado.js';
import { shake } from '../09-efectos.js';
import { hurtPlayer } from '../13-armadura.js';
import { quien } from '../14-enemigos.js';
import { bossIdle } from '../16-jefes.js';
const AVISO_LL = .9, R_LL = 36;
defBossMove('lluviaflechas', {
  hacer(e, dt, c) {
    const { p, ph2, ph3 } = c;
    e.timer += dt;
    if (e.k === 0 && e.timer >= .45) {
      e.k = 1; e.lluvia = [{ x: p.x, y: p.y, t: 0 }];
      const n = ph3 ? 8 : ph2 ? 6 : 4;
      for (let i = 0; i < n; i++) { const a = i * TAU / n + rand(-.3, .3), d = rand(60, 160); e.lluvia.push({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, t: -i * .07 }); }
      for (const C of e.lluvia) if (ANIM_LL()) G.parts.push({ x: C.x, y: C.y, vx: 0, vy: 0, life: AVISO_LL + .4 - C.t, max: AVISO_LL + .4 - C.t, fx: 'cz_lluvia', pre: AVISO_LL - C.t, s: 4, color: '', size: 0 });
      sfx(1400, .25, 'triangle', .03, -600);
    }
    if (e.k === 1) {
      for (const C of e.lluvia) {
        C.t += dt;
        if (!C.hecha && C.t >= AVISO_LL) {
          C.hecha = true; if (Math.hypot(p.x - C.x, p.y - C.y) < R_LL + p.r) hurtPlayer(2, quien(e));
          if (ANIM_LL()) G.parts.push({ x: C.x, y: C.y - 6, vx: 0, vy: 0, life: .35, max: .35, fx: 'cz_impacto', s: 2.4, rot: 0, color: '', size: 0 });
          else for (let i = 0; i < 5; i++) G.parts.push({ x: C.x + rand(-R_LL, R_LL) * .7, y: C.y + rand(-R_LL, R_LL) * .5, vx: 0, vy: 420, life: .15, max: .15, color: '#bff4ff', size: 3 });
        }
      }
      if (e.lluvia.every(C => C.hecha)) { e.k = 2; e.timer = 0; shake(5); sfx(300, .25, 'square', .04, -100); }
    }
    if (e.k === 2 && e.timer > .4) bossIdle(e);
  },
  // círculos donde caerán las flechas (si no hay dibujo de Patrick)
  aviso(e) {
    if (e.st !== 'lluviaflechas' || e.k !== 1 || ANIM_LL()) return;
    for (const C of e.lluvia) {
      if (C.hecha) continue;
      const k = Math.max(0, Math.min(1, C.t / AVISO_LL));
      ctx.fillStyle = `rgba(159,240,255,${.1 + .2 * k})`; ctx.beginPath(); ctx.arc(C.x, C.y, R_LL * (.4 + .6 * k), 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(159,240,255,.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(C.x, C.y, R_LL, 0, TAU); ctx.stroke();
    }
  },
  // fila «caminar» de cazadora_atq: apunta arriba, dispara arriba, brazos alzados, se recupera
  pose(e, A) { const c = A.caminar.cuadros; return e.st === 'prep' ? c[0] : e.k === 0 ? c[1] : e.k === 1 ? c[2] : c[3]; }
});
import { ANIM } from '../02-pixel-art.js';
function ANIM_LL() { return !!ANIM.cz_lluvia; }
