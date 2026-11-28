// v0.70: agujeros negros del Orbe del vacío (Nigromante; idea elegida por Patrick).
// - Un agujero atrae a los enemigos que estén dentro hacia su centro (a los jefes casi nada, a los subjefes menos)
//   y les hace daño cada poco. El grande (Singularidad, el especial) explota al cerrarse.
// - Se dibuja con la hoja HD (va_mini, va_singular, va_explosion) si existe; si no, por código.
import { ctx } from './00-inicio.js';
import { TAU, dist } from './01-utilidades.js';
import { ANIM, animKey, drawSpr } from './02-pixel-art.js';
import { G } from './07-estado.js';
import { moveEnt } from './08-colisiones.js';
import { burst, shake } from './09-efectos.js';
import { sfx } from './05-audio.js';
import { hurtEnemy } from './14-enemigos.js';

/**
 * abre un agujero negro en (x, y)
 * @param {number} x @param {number} y
 * @param {{R: number, t: number, tira: number, dmg: number, tick: number, w: any, grande?: boolean, fin?: number}} o
 */
function abrirAgujero(x, y, o) {
  if (!G.agujeros) G.agujeros = [];
  G.agujeros.push({ x, y, max: o.t, k: .05, ...o });
}
function updateAgujeros(dt) {
  if (!G.agujeros || !G.agujeros.length) return;
  for (const A of G.agujeros) {
    A.t -= dt; A.k -= dt;
    const golpe = A.k <= 0; if (golpe) A.k = A.tick;
    for (const e of G.enemies) {
      if (e.dead || e.air) continue;
      const dx = A.x - e.x, dy = A.y - e.y, d = Math.hypot(dx, dy);
      if (d > A.R + e.r) continue;
      const f = e.isBoss ? .1 : e.isSub ? .4 : 1, v = Math.min(Math.max(0, d - 4), A.tira * f * dt);
      if (v > 0) moveEnt(e, dx / d * v, dy / d * v);
      if (golpe) hurtEnemy(e, A.dmg, Math.atan2(dy, dx), 0, { src: A.w, explosion: true });
    }
    if (A.t <= 0 && A.fin) {
      for (const e of G.enemies) if (!e.dead && !e.air && dist(A, e) < A.R * 1.1 + e.r) hurtEnemy(e, A.fin, Math.atan2(e.y - A.y, e.x - A.x), 260, { src: A.w, explosion: true });
      if (ANIM.va_explosion) G.parts.push({ x: A.x, y: A.y, vx: 0, vy: 0, life: .45, max: .45, fx: 'va_explosion', s: A.R / 11, rot: 0, color: '', size: 0 });
      burst(A.x, A.y, '#a070ff', 30, 260, 4, .5); burst(A.x, A.y, '#1a0b2e', 16, 160, 5, .4);
      shake(7); sfx(90, .5, 'sawtooth', .06, -40); sfx(900, .3, 'sine', .03, -800);
    }
  }
  G.agujeros = G.agujeros.filter(A => A.t > 0);
}
/** dibuja los agujeros en el suelo (debajo de los enemigos) */
function drawAgujeros() {
  if (!G.agujeros) return;
  for (const A of G.agujeros) {
    const vida = A.max - A.t, al = Math.min(1, vida * 6, A.t * 5), key = A.grande ? 'va_singular' : 'va_mini';
    if (ANIM[key]) {
      // el mini se abre y se cierra con su animación; el grande gira mientras dura
      const fr = A.grande ? animKey(key, 'reposo', G.time) : key + '~reposo~' + Math.min(3, Math.floor(vida / A.max * 4));
      drawSpr(fr, A.x, A.y, A.R / (A.grande ? 12.5 : 7.5), { alpha: al * (A.grande ? .8 : 1), rot: A.grande ? 0 : G.time * 3 });   // el remolino del dibujo mide ~R
      continue;
    }
    ctx.save(); ctx.globalAlpha = al;
    const g = ctx.createRadialGradient(A.x, A.y, 0, A.x, A.y, A.R);
    g.addColorStop(0, 'rgba(0,0,0,.95)'); g.addColorStop(.35, 'rgba(20,6,40,.85)'); g.addColorStop(.7, 'rgba(110,50,200,.35)'); g.addColorStop(1, 'rgba(110,50,200,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(A.x, A.y, A.R, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(190,140,255,.8)'; ctx.lineWidth = A.grande ? 3 : 2;
    for (let i = 0; i < 3; i++) {
      const a0 = G.time * (A.grande ? 4 : 6) + i * TAU / 3;
      ctx.beginPath(); ctx.arc(A.x, A.y, A.R * (.3 + .15 * i), a0, a0 + 1.6); ctx.stroke();
    }
    ctx.restore();
  }
}
export { abrirAgujero, drawAgujeros, updateAgujeros };
