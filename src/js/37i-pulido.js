// v0.71: pulido de animaciones. Solo dibujo (no cambia el juego): polvo al pisar, estela al esquivar,
// inclinación al correr, onda al lanzar una habilidad y números de daño que «saltan».
// Usa su propio azar para no mover el Math.random del juego (las partidas de prueba siguen iguales).
import { ctx } from './00-inicio.js';
import { TAU } from './01-utilidades.js';
import { drawSpr } from './02-pixel-art.js';
import { G } from './07-estado.js';
import { CLS_COLOR } from './31b-iconos.js';

let semilla = 12345;
const azar = (a, b) => { semilla = (semilla * 1664525 + 1013904223) >>> 0; return a + (b - a) * semilla / 4294967296; };

// estado de dibujo de la partida actual (se rehace al empezar otra)
const P = () => { if (!G.pul) G.pul = { polvo: [], estela: [], ondas: [], ultT: G.time, pasoAnt: 0, estelaT: 0, incl: 0 }; return G.pul; };

// avanza los efectos con el tiempo del juego (pausa y cámara lenta incluidas)
function avanza() {
  const S = P(), dt = Math.max(0, Math.min(.1, G.time - S.ultT)); S.ultT = G.time;
  for (const d of S.polvo) { d.t -= dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vx *= Math.exp(-6 * dt); d.vy *= Math.exp(-6 * dt); }
  S.polvo = S.polvo.filter(d => d.t > 0);
  for (const e of S.estela) e.t -= dt;
  S.estela = S.estela.filter(e => e.t > 0);
  for (const o of S.ondas) o.t -= dt;
  S.ondas = S.ondas.filter(o => o.t > 0);
  return dt;
}

// polvo que levanta un pie: 3 motas pequeñas que se abren y se apagan
function polvo(x, y, dir, n = 3, fuerza = 1) {
  const S = P();
  for (let i = 0; i < n; i++) S.polvo.push({ x: x + azar(-4, 4), y: y + azar(-1, 2), vx: -dir * azar(10, 30) * fuerza + azar(-12, 12), vy: azar(-18, -4) * fuerza, t: .35, max: .35, r: azar(2, 3.6) * fuerza });
}

// onda que sale del personaje al lanzar su habilidad (o un hechizo)
function pulso(x, y, color, R = 46) { P().ondas.push({ x, y, color, R, t: .38, max: .38 }); }

// Se llama desde drawPlayer antes de pintar al personaje. Devuelve cuánto se inclina (radianes).
// spr / opts: el cuadro que se va a dibujar (para la estela del esquive)
function pulidoJugador(p, spr, y, opts, anda) {
  const S = P(), dt = avanza();
  // polvo: cada medio paso (un pie toca el suelo)
  const fase = Math.floor(p.walk / Math.PI);
  if (anda && fase !== S.pasoAnt) polvo(p.x + (fase % 2 ? 4 : -4), p.y + p.r * .8, Math.sign(G.pv.x) || (p.flip ? -1 : 1));
  S.pasoAnt = fase;
  // esquive: copias que se quedan atrás; al empezar, una nube más grande
  if (p.dashT > 0) {
    if (!S.enDash) polvo(p.x, p.y + p.r * .8, Math.sign(p.dvx) || 1, 6, 1.4);
    S.estelaT -= dt;
    if (S.estelaT <= 0) { S.estelaT = .035; S.estela.push({ x: p.x, y, spr, flip: opts.flip, sx: opts.sx, sy: opts.sy, t: .22, max: .22 }); }
  }
  S.enDash = p.dashT > 0;
  // inclinación suave hacia donde corre
  const meta = anda ? Math.max(-1, Math.min(1, G.pv.x / 180)) * .07 : 0;
  S.incl += (meta - S.incl) * Math.min(1, dt * 12);
  // dibuja polvo y estela (debajo del personaje)
  for (const d of S.polvo) {
    const k = d.t / d.max;
    ctx.fillStyle = `rgba(150,140,128,${.45 * k})`;
    const r = d.r * (1.4 - .5 * k); ctx.fillRect(Math.round(d.x - r), Math.round(d.y - r), Math.ceil(r * 2), Math.ceil(r * 2));
  }
  const tinte = CLS_COLOR[p.char] || '#ece4cf';
  for (const e of S.estela) drawSpr(e.spr, e.x, e.y, 2, { flip: e.flip, sx: e.sx, sy: e.sy, tint: tinte, alpha: .32 * (e.t / e.max) ** 1.5 });
  return S.incl;
}

// ondas de habilidad (encima de todo lo del suelo)
function drawOndas() {
  if (!G.pul) return;
  for (const o of G.pul.ondas) {
    if (o.boca) {   // destello al disparar: un punto de luz que se apaga
      const k = 1 - o.t / o.max;
      ctx.globalAlpha = .85 * (1 - k); ctx.fillStyle = o.color; ctx.beginPath(); ctx.arc(o.x, o.y + 4, o.R * (1 - .5 * k), 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff8e0'; ctx.beginPath(); ctx.arc(o.x, o.y + 4, o.R * .45 * (1 - k), 0, TAU); ctx.fill();
      continue;
    }
    if (o.chispa) {
      const k = 1 - o.t / o.max, r = o.R * (.4 + .6 * k);
      ctx.globalAlpha = 1 - k; ctx.strokeStyle = o.color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(o.x, o.y + 4, r, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#fff8e0';
      for (let i = 0; i < 4; i++) { const a = o.rot + i * Math.PI / 2, d = r * 1.25; ctx.fillRect(o.x + Math.cos(a) * d - 1.5, o.y + 4 + Math.sin(a) * d - 1.5, 3, 3); }
      continue;
    }
    const k = 1 - o.t / o.max, e = 1 - (1 - k) * (1 - k);   // sale rápido y frena
    ctx.globalAlpha = (1 - k) * .8; ctx.strokeStyle = o.color; ctx.lineWidth = 4 * (1 - k) + 1;
    ctx.beginPath(); ctx.ellipse(o.x, o.y + 4, o.R * e, o.R * e * .6, 0, 0, TAU); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// estela de lo que dispara el jugador: una cola que se afina detrás de la flecha, bala u orbe
function estelaProy(pr) {
  const v = Math.hypot(pr.vx, pr.vy); if (v < 150 || pr.ghost || pr.thrown) return;
  const len = Math.min(46, v * .055), ux = pr.vx / v, uy = pr.vy / v, w = Math.max(2, (pr.r || 4) * 1.1);
  const g = ctx.createLinearGradient(pr.x, pr.y, pr.x - ux * len, pr.y - uy * len);
  const c = pr.color && pr.color[0] === '#' && pr.color.length === 7 ? pr.color : '#ece4cf';
  g.addColorStop(0, c + '99'); g.addColorStop(1, c + '00');
  ctx.strokeStyle = g; ctx.lineCap = 'round';
  ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(pr.x - ux * 3, pr.y - uy * 3); ctx.lineTo(pr.x - ux * len, pr.y - uy * len); ctx.stroke();
  ctx.lineWidth = w * .4; ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.moveTo(pr.x - ux * 3, pr.y - uy * 3); ctx.lineTo(pr.x - ux * len * .5, pr.y - uy * len * .5); ctx.stroke();
  ctx.lineCap = 'butt';
}

// golpe de un proyectil: anillo corto y 4 rayitas en cruz que se abren
function chispaGolpe(x, y, color = '#ece4cf') {
  const S = P(); if (S.ondas.length > 40) return;
  S.ondas.push({ x, y: y - 4, color, R: 14, t: .16, max: .16, chispa: true, rot: azar(0, 1.5) });
}
// destello en la boca del arma al disparar
function destelloDisparo(x, y, color = '#ffe8a0', a = 0) {
  const S = P(); S.retro = { a, t0: G.time };   // el cuerpo retrocede un poco con el disparo
  if (S.ondas.length > 40) return;
  S.ondas.push({ x, y: y - 4, color, R: 6, t: .07, max: .07, boca: true });
}

// cuánto se mueve el cuerpo al atacar: un paso hacia el golpe cuerpo a cuerpo, un retroceso al disparar
function empuje(p) {
  let dx = 0, dy = 0;
  if (p.swing && p.swing.dur > 0) { const k = Math.sin(Math.min(1, p.swing.t / p.swing.dur) * Math.PI) * 3; dx += Math.cos(p.swing.a) * k; dy += Math.sin(p.swing.a) * k * .6; }
  const R = G.pul && G.pul.retro, e = R ? G.time - R.t0 : 9;
  if (e >= 0 && e < .1) { const k = (1 - e / .1) * 2; dx -= Math.cos(R.a) * k; dy -= Math.sin(R.a) * k * .6; }
  dy -= p.saltoH || 0;   // v0.75: Salto devastador del Caballero
  return { dx, dy };
}

// números y avisos: aparecen un poco más grandes y se asientan (0,12 s)
const escalaTexto = t => 1 + .45 * Math.max(0, (t.life - .68) / .12);

export { drawOndas, empuje, escalaTexto, estelaProy, destelloDisparo, chispaGolpe, polvo, pulidoJugador, pulso };
