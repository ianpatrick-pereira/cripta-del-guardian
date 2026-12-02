// v0.74: las tres sendas de la Arquera (subclases tiradora, ingeniera y capitana), con el mismo sistema que las magias:
//   F la técnica principal (la de la subclase), Q y E dos extra; todas suben con el nivel de la subclase (Nv1 a Nv5).
//   Tiradora:  Disparo perforante (cruza la sala), Ojo de halcón (todo crítico y cámara lenta), Tiro a la cabeza (si mata, se recarga)
//   Ingeniera: Ballesta automática (torreta), Flecha racimo (se abre en 8), Red de captura (atrapa a una zona)
//   Capitana:  Escuadra de arqueros (aliados), Estandarte de guerra (bandera que potencia), ¡Fuego a discreción! (descarga en una zona)
// Se dibujan por código. castMagia (26c) llama a castArquera; updateMagias / drawMagias* llaman a estas.
import { tr } from './00b-textos.js';
import { ctx } from './00-inicio.js';
import { TAU, TILE, angTo, dist, rand } from './01-utilidades.js';
import { ANIM, animKey, drawSpr } from './02-pixel-art.js';
import { noise, sfx } from './05-audio.js';
import { REF_DPS, STAR_MUL } from './03-datos-del-juego.js';
import { G } from './07-estado.js';
import { hitsWall, solidAt } from './08-colisiones.js';
import { addText, burst, shake } from './09-efectos.js';
import { hurtEnemy } from './14-enemigos.js';
import { bestDmg } from './26-clases.js';

const ARQUERA = {
  tiradora: {
    Q: { n: tr('Ojo de halcón'), cd: 14, d: tr('Unos segundos en los que todos tus disparos son críticos y todo va más lento menos tú.') },
    E: { n: tr('Tiro a la cabeza'), cd: 9, d: tr('Un disparo enorme al enemigo más cerca de donde apuntas; si lo mata, se recarga al instante.') }
  },
  ingeniera: {
    Q: { n: tr('Flecha racimo'), cd: 5, d: tr('Una flecha que al clavarse se abre en 8 flechitas hacia todos lados.') },
    E: { n: tr('Red de captura'), cd: 12, d: tr('Lanzas una red que atrapa a los enemigos de una zona: no se mueven ni atacan unos segundos (a los jefes solo los frena).') }
  },
  capitana: {
    Q: { n: tr('Estandarte de guerra'), cd: 14, d: tr('Clavas una bandera: cerca de ella tú y tus aliados disparan más rápido y hacen más daño.') },
    E: { n: tr('¡Fuego a discreción!'), cd: 10, d: tr('Tú y tus aliados lanzan una descarga de flechas que cae en la zona que marcas.') }
  }
};
const AQ_COL = { tiradora: '#ffd27a', ingeniera: '#c9a46a', capitana: '#d4474b' };
// mismo daño base que las técnicas del Asesino (magia ×1,3), o el del arma si pega más
const BASE_ARQUERA = REF_DPS.staff * .4 * STAR_MUL[3] * 1.15 * 1.3;
const dmgArquera = p => Math.max(BASE_ARQUERA, bestDmg(p));
const aqLv = L => 1 + .2 * (L - 1);
const AQ = () => G.arquera || (G.arquera = { rayos: [], torres: [], redes: [], aliados: [], bandera: null, descargas: [], trazos: [] });
const aqVivos = () => G.enemies.filter(e => !e.dead && !e.air);
// el estandarte potencia a quien está cerca
const enBandera = o => { const B = G.arquera && G.arquera.bandera; return !!(B && dist(o, B) < B.R); };
const aqDisparo = (x, y, a, v, dmg, extra = {}) => G.proj.push(Object.assign({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 4, dmg, owner: 'player', kind: 'arrow', pierce: 0, hit: new Set(), life: 1, color: '#e3c38a' }, extra));

// rayo recto que atraviesa paredes finas (hasta 1,5 baldosas seguidas de pared)
function largoPerforante(x, y, a, max) {
  const dx = Math.cos(a), dy = Math.sin(a);
  let len = 0, muro = 0;
  while (len < max) {
    if (solidAt(Math.floor((x + dx * len) / TILE), Math.floor((y + dy * len) / TILE))) { muro += 8; if (muro > TILE * 1.5) return len - muro; } else muro = 0;
    len += 8;
  }
  return len;
}

function castArquera(p, k, L) {
  const m = p.spec, base = dmgArquera(p), S = AQ(), lv = aqLv(L);
  if (m === 'tiradora') {
    if (k === 'F') {   // Disparo perforante: medio segundo apuntando y luego cruza la sala
      S.rayos.push({ carga: .5, a: p.aim, dmg: Math.round(base * (5 + .8 * L) * 1.1), t: 0 });
      sfx(300, .5, 'sine', .04, 600);
      return true;
    }
    if (k === 'Q') { p.halconT = 4 + .5 * L; addText(p.x, p.y - 30, tr('Ojo de halcón'), '#ffd27a', 13); sfx(1200, .4, 'triangle', .05, -600); return true; }
    // E: Tiro a la cabeza al enemigo más cerca de donde apuntas
    const c = { x: p.x + Math.cos(p.aim) * Math.min(400, p.aimD || 250), y: p.y + Math.sin(p.aim) * Math.min(400, p.aimD || 250) };
    const e = aqVivos().filter(e => dist(e, p) < 520).sort((a, b) => dist(a, c) - dist(b, c))[0];
    if (!e) { addText(p.x, p.y - 26, tr('No hay nadie cerca'), '#9d95ab', 12); return false; }
    S.trazos.push({ x: p.x, y: p.y - 4, x2: e.x, y2: e.y - 6, t: .3, max: .3, c: '#ffd27a', w: 4 });
    hurtEnemy(e, Math.round(base * (6 + L) * 1.1), angTo(p, e), 260, { cls: true, tecnica: true });
    burst(e.x, e.y - e.r, '#ffd27a', 14, 220, 3); shake(5); sfx(1500, .2, 'sawtooth', .05, -1300);
    if (e.dead || e.hp <= 0) { addText(p.x, p.y - 30, tr('¡Recargado!'), '#ffd27a', 12); p.aqRecarga = true; }   // castMagia pone la recarga; la quitamos después
    return true;
  }
  if (m === 'ingeniera') {
    if (k === 'F') {   // Ballesta automática (2 en Nv5)
      const n = L >= 5 ? 2 : 1, t = 8 + L;
      S.torres = [];   // las nuevas reemplazan a las anteriores
      for (let i = 0; i < n; i++) {
        const a = p.aim + (n > 1 ? (i ? 1.2 : -1.2) : 0), x = p.x + Math.cos(a) * 30, y = p.y + Math.sin(a) * 30;
        S.torres.push({ x: hitsWall(x, y, 8) ? p.x : x, y: hitsWall(x, y, 8) ? p.y : y, t, max: t, cd: .4 + i * .15, a: p.aim, dmg: Math.round(base * (.45 + .08 * L)) });
      }
      sfx(220, .2, 'square', .04, 200); burst(p.x, p.y, '#c9a46a', 10, 120, 3);
      return true;
    }
    if (k === 'Q') {   // Flecha racimo
      const dmg = Math.round(base * (1.2 + .2 * L)), hijo = Math.round(base * (.5 + .1 * L));
      const abrir = pr => { if (pr.abierta) return; pr.abierta = true; for (let i = 0; i < 8; i++) aqDisparo(pr.x, pr.y, i * TAU / 8 + .2, 480, hijo, { life: .5, pierce: 1, color: '#c9a46a' }); burst(pr.x, pr.y, '#c9a46a', 10, 160, 3); sfx(700, .1, 'square', .03, -300); };
      aqDisparo(p.x, p.y - 2, p.aim, 620, dmg, { r: 6, life: 1.2, color: '#ffd27a', alPegar: function () { abrir(this); }, alMorir: abrir });
      sfx(900, .1, 'triangle', .04, -300);
      return true;
    }
    // E: Red de captura donde apuntas
    const d = Math.min(260, p.aimD || 200), x = p.x + Math.cos(p.aim) * d, y = p.y + Math.sin(p.aim) * d;
    S.redes.push({ x0: p.x, y0: p.y, x, y, vuelo: .25, R: 70 + 6 * L, t: 2.5 + .3 * L, max: 2.5 + .3 * L, hecho: false });
    sfx(400, .15, 'triangle', .04, -200);
    return true;
  }
  if (m === 'capitana') {
    if (k === 'F') {   // Escuadra de arqueros: 3 (5 en Nv5)
      const n = L >= 5 ? 5 : 3, t = 8 + L;
      S.aliados = [];
      for (let i = 0; i < n; i++) {
        const a = p.aim + Math.PI + (i - (n - 1) / 2) * .7, x = p.x + Math.cos(a) * 36, y = p.y + Math.sin(a) * 36;
        S.aliados.push({ x: hitsWall(x, y, 8) ? p.x : x, y: hitsWall(x, y, 8) ? p.y : y, ox: Math.cos(a) * 36, oy: Math.sin(a) * 36, t, max: t, cd: .3 + i * .1, flip: false, dmg: Math.round(base * (.45 + .08 * L)), tiro: 0 });
      }
      burst(p.x, p.y, '#d4474b', 20, 160, 4); sfx(330, .2, 'square', .04, 200); sfx(200, .15, 'sawtooth', .03, 80);
      return true;
    }
    if (k === 'Q') {   // Estandarte de guerra
      const t = 8 + L;
      S.bandera = { x: p.x, y: p.y, R: 110 + 6 * L, t, max: t, k: 1.25 + .05 * L };
      sfx(500, .3, 'triangle', .05, 300); burst(p.x, p.y, '#d4474b', 16, 140, 3);
      return true;
    }
    // E: ¡Fuego a discreción!
    const d = Math.min(320, p.aimD || 220), x = p.x + Math.cos(p.aim) * d, y = p.y + Math.sin(p.aim) * d, nA = S.aliados.filter(a => a.t > 0).length;
    S.descargas.push({ x, y, R: 80 + 4 * L, pre: .5, t: 0, ticks: 0, dmg: Math.round(base * (.5 + .08 * L) * (1 + .25 * nA)), flechas: [] });
    addText(p.x, p.y - 30, tr('¡Fuego a discreción!'), '#d4474b', 13); sfx(260, .25, 'square', .05, 100);
    return true;
  }
  return false;
}

function updateArquera(dt) {
  const p = G.player;
  if (p) {
    if (p.halconT > 0) {   // ojo de halcón: todo lo demás va más lento
      p.halconT -= dt;
      for (const e of G.enemies) if (!e.dead) { e.slowT = Math.max(e.slowT || 0, .1); e.slowK = Math.min(e.slowK || 1, .5); }
    }
    if (p.aqRecarga && p.mcd) { p.mcd.E = 0; p.aqRecarga = false; }
  }
  if (!G.arquera || !p) return;
  const S = G.arquera;
  // Disparo perforante
  for (const R of S.rayos) {
    if (R.carga > 0) {
      R.carga -= dt; R.a = p.aim;
      if (R.carga <= 0) {
        const len = largoPerforante(p.x, p.y, R.a, 1100), dx = Math.cos(R.a), dy = Math.sin(R.a);
        for (const e of G.enemies) {
          if (e.dead || e.air) continue;
          const t = Math.max(0, Math.min(len, (e.x - p.x) * dx + (e.y - p.y) * dy)), px = p.x + dx * t, py = p.y + dy * t;
          if (Math.hypot(e.x - px, e.y - py) < e.r + 12) hurtEnemy(e, Math.round(R.dmg * (1 + Math.min(.5, t / 600))), R.a, 300, { cls: true, tecnica: true });   // más daño cuanto más lejos
        }
        S.trazos.push({ x: p.x, y: p.y - 4, x2: p.x + dx * len, y2: p.y - 4 + dy * len, t: .45, max: .45, c: '#ffd27a', w: 12 });
        shake(10); sfx(1400, .35, 'sawtooth', .06, -1200); noise(.3, .06, 2000);
        R.fin = true;
      }
    }
  }
  S.rayos = S.rayos.filter(R => !R.fin);
  for (const T of S.trazos) T.t -= dt;
  S.trazos = S.trazos.filter(T => T.t > 0);
  // torretas
  for (const T of S.torres) {
    T.t -= dt; T.cd -= dt;
    let tgt = null, bd = 380;
    for (const e of G.enemies) if (!e.dead && !e.air) { const d = dist(T, e); if (d < bd) { bd = d; tgt = e; } }
    if (tgt) { T.a = angTo(T, tgt); if (T.cd <= 0) { T.cd = enBandera(T) ? .26 : .35; aqDisparo(T.x, T.y - 8, T.a, 620, Math.round(T.dmg * (enBandera(T) ? S.bandera.k : 1)), { life: .8, color: '#c9a46a' }); T.retro = .08; sfx(1100, .03, 'square', .015, -400); } }
    T.retro = (T.retro || 0) - dt;
  }
  S.torres = S.torres.filter(T => T.t > 0);
  // redes: vuelan y al caer atrapan
  for (const N of S.redes) {
    if (N.vuelo > 0) { N.vuelo -= dt; if (N.vuelo <= 0) { burst(N.x, N.y, '#c9a46a', 12, 140, 3); sfx(200, .15, 'square', .04, -60); } continue; }
    N.t -= dt;
    if (!N.hecho) {
      N.hecho = true;
      for (const e of G.enemies) if (!e.dead && !e.air && dist(e, N) < N.R + e.r) {
        if (e.isBoss || e.isSub) { e.slowT = Math.max(e.slowT || 0, N.t * .6); e.slowK = .5; }
        else { e.redT = N.t; e.slowT = Math.max(e.slowT || 0, N.t); e.slowK = .02; }
      }
    }
  }
  S.redes = S.redes.filter(N => N.vuelo > 0 || N.t > 0);
  // aliados de la escuadra: siguen a la capitana y disparan
  for (const A of S.aliados) {
    A.t -= dt; A.cd -= dt; A.tiro -= dt;
    const tx = p.x + A.ox, ty = p.y + A.oy, d = Math.hypot(tx - A.x, ty - A.y);
    if (d > 6) { const v = Math.min(d, 240 * dt), nx = A.x + (tx - A.x) / d * v, ny = A.y + (ty - A.y) / d * v; if (!hitsWall(nx, ny, 7)) { A.x = nx; A.y = ny; } }
    let tgt = null, bd = 400;
    for (const e of G.enemies) if (!e.dead && !e.air) { const dd = dist(A, e); if (dd < bd) { bd = dd; tgt = e; } }
    if (tgt) {
      A.flip = tgt.x < A.x;
      if (A.cd <= 0) {
        const b = enBandera(A);
        A.cd = b ? .45 : .6; A.tiro = .15;
        aqDisparo(A.x, A.y - 6, angTo(A, tgt) + rand(-.05, .05), 560, Math.round(A.dmg * (b ? S.bandera.k : 1)), { life: .9 });
      }
    }
  }
  S.aliados = S.aliados.filter(A => A.t > 0);
  if (S.bandera) { S.bandera.t -= dt; if (S.bandera.t <= 0) S.bandera = null; }
  // descargas: medio segundo de aviso y 6 golpes de flechas
  for (const D of S.descargas) {
    D.t += dt;
    if (D.t < D.pre) continue;
    if (Math.random() < .9) for (let i = 0; i < 3; i++) { const a = rand(0, TAU), r = Math.sqrt(Math.random()) * D.R; D.flechas.push({ x: D.x + Math.cos(a) * r, y: D.y + Math.sin(a) * r, t: .18, max: .18 }); }
    if (D.t >= D.pre + D.ticks * .12 && D.ticks < 6) {
      D.ticks++;
      for (const e of G.enemies) if (!e.dead && !e.air && dist(e, D) < D.R + e.r) hurtEnemy(e, D.dmg, -Math.PI / 2, 40, { cls: true, tecnica: true });
      if (D.ticks === 1) { shake(5); noise(.6, .05, 1500); }
    }
  }
  for (const D of S.descargas) { for (const f of D.flechas) f.t -= dt; D.flechas = D.flechas.filter(f => f.t > 0); }
  S.descargas = S.descargas.filter(D => D.ticks < 6 || D.flechas.length);
}

function drawArqueraSuelo() {
  if (!G.arquera) return;
  const S = G.arquera;
  if (S.bandera) {
    const B = S.bandera, al = Math.min(1, (B.max - B.t) * 4, B.t * 2);
    ctx.fillStyle = `rgba(212,71,75,${.08 * al})`; ctx.beginPath(); ctx.ellipse(B.x, B.y, B.R, B.R * .62, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = `rgba(212,71,75,${(.35 + .15 * Math.sin(G.time * 4)) * al})`; ctx.lineWidth = 2; ctx.setLineDash([8, 6]); ctx.stroke(); ctx.setLineDash([]);
  }
  for (const D of S.descargas) {
    const k = Math.min(1, D.t / D.pre), al = D.ticks >= 6 ? .4 : 1;
    ctx.strokeStyle = `rgba(212,71,75,${.7 * al})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(D.x, D.y, D.R * k, D.R * k * .62, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = `rgba(212,71,75,${.12 * al})`; ctx.fill();
  }
  for (const N of S.redes) {
    if (N.vuelo > 0) continue;
    const al = Math.min(1, N.t * 2, (N.max - N.t) * 6), R = N.R;
    ctx.strokeStyle = `rgba(201,164,106,${.75 * al})`; ctx.lineWidth = 1.5;
    for (let i = -4; i <= 4; i++) {   // cuadrícula de cuerda dentro de la elipse
      const o = i / 4 * R, h = Math.sqrt(Math.max(0, R * R - o * o));
      ctx.beginPath(); ctx.moveTo(N.x + o - h * .3, N.y - h * .62); ctx.lineTo(N.x + o + h * .3, N.y + h * .62); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(N.x - h, N.y + o * .62 - h * .1); ctx.lineTo(N.x + h, N.y + o * .62 + h * .1); ctx.stroke();
    }
    ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(N.x, N.y, R, R * .62, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = `rgba(90,70,40,${al})`;
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8; ctx.fillRect(N.x + Math.cos(a) * R - 3, N.y + Math.sin(a) * R * .62 - 3, 6, 6); }   // pesas del borde
  }
}

function drawArquera() {
  const p = G.player;
  // atrapados en la red: cuerdas encima
  for (const e of G.enemies) if (!e.dead && e.redT > 0) {
    ctx.strokeStyle = 'rgba(201,164,106,.85)'; ctx.lineWidth = 1.5;
    for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(e.x - e.r, e.y - e.r * .4 + i * 6); ctx.lineTo(e.x + e.r, e.y - e.r * .4 - i * 6); ctx.stroke(); }
  }
  if (p && p.halconT > 0) {   // ojo de halcón: viñeta dorada y mira sobre ti
    const k = Math.min(1, p.halconT * 2) * .5;
    ctx.strokeStyle = `rgba(255,210,122,${.6 * k})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y - 4, 22 + 2 * Math.sin(G.time * 8), 0, TAU); ctx.stroke();
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + G.time; ctx.beginPath(); ctx.moveTo(p.x + Math.cos(a) * 16, p.y - 4 + Math.sin(a) * 16); ctx.lineTo(p.x + Math.cos(a) * 28, p.y - 4 + Math.sin(a) * 28); ctx.stroke(); }
  }
  if (!G.arquera || !p) return;
  const S = G.arquera;
  // carga del disparo perforante: línea de mira que se estrecha
  for (const R of S.rayos) if (R.carga > 0) {
    const k = 1 - R.carga / .5, len = largoPerforante(p.x, p.y, R.a, 1100);
    ctx.strokeStyle = `rgba(255,210,122,${.25 + .5 * k})`; ctx.lineWidth = 6 * (1 - k) + 1;
    ctx.beginPath(); ctx.moveTo(p.x, p.y - 4); ctx.lineTo(p.x + Math.cos(R.a) * len, p.y - 4 + Math.sin(R.a) * len); ctx.stroke();
    ctx.fillStyle = `rgba(255,240,200,${k})`; ctx.beginPath(); ctx.arc(p.x + Math.cos(R.a) * 14, p.y - 4 + Math.sin(R.a) * 14, 3 + 4 * k, 0, TAU); ctx.fill();
  }
  for (const T of S.trazos) {
    const k = T.t / T.max;
    ctx.strokeStyle = T.c; ctx.globalAlpha = k; ctx.lineWidth = T.w * k + 1;
    ctx.beginPath(); ctx.moveTo(T.x, T.y); ctx.lineTo(T.x2, T.y2); ctx.stroke();
    ctx.strokeStyle = '#fff8e0'; ctx.lineWidth = T.w * k * .35 + .5; ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // torretas: trípode de madera con ballesta que gira
  for (const T of S.torres) {
    const al = Math.min(1, (T.max - T.t) * 5, T.t * 3), r = (T.retro > 0 ? -3 : 0);
    ctx.globalAlpha = al;
    ctx.fillStyle = '#5a4028'; ctx.fillRect(T.x - 9, T.y - 2, 4, 10); ctx.fillRect(T.x + 5, T.y - 2, 4, 10); ctx.fillRect(T.x - 2, T.y, 4, 9);
    ctx.fillStyle = '#7a5a38'; ctx.fillRect(T.x - 7, T.y - 8, 14, 7);
    ctx.save(); ctx.translate(T.x, T.y - 10); ctx.rotate(T.a);
    ctx.fillStyle = '#8a6a44'; ctx.fillRect(-4 + r, -2, 18, 4);
    ctx.strokeStyle = '#c8ccd8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(10 + r, 0, 8, -1.2, 1.2); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#c9a46a'; ctx.fillRect(T.x - 8, T.y + 10, 16 * T.t / T.max, 2);   // tiempo que le queda
    ctx.globalAlpha = 1;
  }
  // redes en vuelo
  for (const N of S.redes) if (N.vuelo > 0) {
    const k = 1 - N.vuelo / .25, x = N.x0 + (N.x - N.x0) * k, y = N.y0 + (N.y - N.y0) * k - Math.sin(k * Math.PI) * 50, r = 10 + N.R * .8 * k;
    ctx.strokeStyle = 'rgba(201,164,106,.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, r, r * .5, G.time * 6, 0, TAU); ctx.stroke();
  }
  // escuadra
  for (const A of S.aliados) {
    const al = Math.min(1, (A.max - A.t) * 4, A.t * 2);
    if (ANIM.archer) drawSpr(animKey('archer', 'reposo', G.time + A.x * .01), A.x, A.y - 2, 1.6, { flip: A.flip, alpha: .9 * al });
    ctx.fillStyle = `rgba(212,71,75,${al})`; ctx.fillRect(A.x - 4, A.y - 26, 8, 3);   // brazalete rojo de la escuadra
    if (A.tiro > 0) { ctx.fillStyle = `rgba(255,232,160,${A.tiro / .15})`; ctx.beginPath(); ctx.arc(A.x + (A.flip ? -10 : 10), A.y - 8, 3, 0, TAU); ctx.fill(); }
  }
  // estandarte
  if (S.bandera) {
    const B = S.bandera, al = Math.min(1, (B.max - B.t) * 4, B.t * 2), ond = Math.sin(G.time * 6);
    ctx.globalAlpha = al;
    ctx.fillStyle = '#5a4028'; ctx.fillRect(B.x - 1.5, B.y - 46, 3, 48);
    ctx.fillStyle = '#d4474b'; ctx.beginPath(); ctx.moveTo(B.x + 1.5, B.y - 45); ctx.lineTo(B.x + 26, B.y - 41 + ond * 2); ctx.lineTo(B.x + 22, B.y - 33 + ond * 3); ctx.lineTo(B.x + 26, B.y - 25 + ond * 2); ctx.lineTo(B.x + 1.5, B.y - 27); ctx.fill();
    ctx.fillStyle = '#ffd27a'; ctx.fillRect(B.x + 8, B.y - 39 + ond, 6, 6);
    ctx.globalAlpha = 1;
  }
  // flechas que caen en la descarga
  for (const D of S.descargas) for (const f of D.flechas) {
    const k = f.t / f.max, y = f.y - 60 * k;
    ctx.strokeStyle = `rgba(232,220,190,${1 - k * .5})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(f.x + 6 * k, y - 12); ctx.lineTo(f.x, y); ctx.stroke();
    if (k < .2) { ctx.fillStyle = 'rgba(160,140,120,.6)'; ctx.fillRect(f.x - 2, f.y - 1, 4, 2); }
  }
}

export { ARQUERA, AQ_COL, castArquera, drawArquera, drawArqueraSuelo, enBandera, updateArquera };
