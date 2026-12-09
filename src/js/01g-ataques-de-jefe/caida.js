// Ataque de El Rōnin sin Rostro (v0.83): caída. Salta muy alto y cae donde estabas clavando la katana: onda de choque
// y, desde la fase 2, cuatro cortes en cruz que estallan al rato.
import { ctx } from '../00-inicio.js';
import { TAU, dist } from '../01-utilidades.js';
import { defBossMove } from '../01a-registro.js';
import { ANIM } from '../02-pixel-art.js';
import { noise, sfx } from '../05-audio.js';
import { G } from '../07-estado.js';
import { hitsWall } from '../08-colisiones.js';
import { shake } from '../09-efectos.js';
import { hurtPlayer } from '../13-armadura.js';
import { quien } from '../14-enemigos.js';
import { bossIdle } from '../16-jefes.js';
import { lineaDiferida } from '../26f-silencio.js';
const R_CAIDA = 85;
defBossMove('caida', {
  hacer(e, dt, c) {
    const { p, ph2 } = c;
    e.timer += dt;
    if (e.k === 0) { e.air = true; e.k = 1; sfx(260, .4, 'triangle', .04, 300); }
    if (e.k === 1 && e.timer < .6) e.tgt = hitsWall(p.x, p.y, e.r) ? { x: e.x, y: e.y } : { x: p.x, y: p.y };
    if (e.k === 1 && e.timer >= 1.1) {
      e.k = 2; e.air = false;
      if (!hitsWall(e.tgt.x, e.tgt.y, e.r)) { e.x = e.tgt.x; e.y = e.tgt.y; }
      shake(14); noise(.3, .1, 500); sfx(90, .4, 'square', .06, -40);
      if (ANIM.rn_impacto) G.parts.push({ x: e.x, y: e.y + 10, vx: 0, vy: 0, life: .5, max: .5, fx: 'rn_impacto', s: R_CAIDA / 9, color: '', size: 0 });
      if (dist(e, p) < R_CAIDA + p.r) hurtPlayer(3, quien(e));
      if (ph2) for (let i = 0; i < 4; i++) { const an = i * TAU / 4 + Math.PI / 4; lineaDiferida(e, e.x, e.y, e.x + Math.cos(an) * 200, e.y + Math.sin(an) * 200, .5, 2); }
    }
    if (e.timer > 1.6) bossIdle(e);
  },
  aviso(e) {
    if (e.st !== 'caida' || e.k !== 1 || !e.tgt) return;
    const k = Math.min(1, e.timer / 1.1);
    ctx.fillStyle = `rgba(201,160,255,${.1 + .2 * k})`; ctx.beginPath(); ctx.arc(e.tgt.x, e.tgt.y, R_CAIDA * (.5 + .5 * k), 0, TAU); ctx.fill();
    ctx.strokeStyle = '#c9a0ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e.tgt.x, e.tgt.y, R_CAIDA, 0, TAU); ctx.stroke();
  },
  // fila «muerte» de ronin_atq: se agacha, salta, cae con la katana abajo, impacto
  pose(e, A) { const c = A.muerte.cuadros; return e.st === 'prep' ? c[0] : e.k === 1 ? c[e.timer < .3 ? 1 : 2] : c[3]; }
});
