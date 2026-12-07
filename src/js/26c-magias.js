// v0.72: las tres magias del Nigromante (subclases luz, sombra y tierra). Cada una trae 3 hechizos:
//   F el principal (el de la subclase), Q y E dos extra. Todos suben con el nivel de la subclase (Nv1 a Nv5).
//   Luz:    Juicio sagrado (columna que ciega), Lanza de luz (rayo que marca), Santuario (cura y deshace balas)
//   Sombra: Plaga de sombras (salta y levanta muertos), Paso sombrío (teletransporte), Drenar alma (roba vida)
//   Tierra: Terremoto (grieta que aturde), Muro de hueso y piedra (para balas), Raíces del osario (inmovilizan)
// Se dibujan por código; si existe la hoja HD de la magia (lz_*, sm_*, ti_*) se usa esa.
import { updateSilencio } from './26f-silencio.js';
import { updatePluma } from './26g-pluma.js';
import { updateGolond } from './26d-golondrinas.js';
import { pulso } from './37i-pulido.js';
import { tr } from './00b-textos.js';
import { ctx } from './00-inicio.js';
import { TAU, TILE, angTo, clamp, dist, rand } from './01-utilidades.js';
import { ANIM, animKey, drawSpr } from './02-pixel-art.js';
import { noise, sfx } from './05-audio.js';
import { REF_DPS, STAR_MUL } from './03-datos-del-juego.js';
import { G } from './07-estado.js';
import { hitsWall, solidAt } from './08-colisiones.js';
import { addText, burst, shake } from './09-efectos.js';
import { nearestEnemy } from './11-jugador.js';
import { summonBones } from './12-armas-con-estilo-propio.js';
import { hurtEnemy } from './14-enemigos.js';
import { bestDmg, subLv } from './26-clases.js';
import { BESTIA_SENDA, BS_COL, castBestia, drawBestia, updateBestia } from './25c-bestia.js';
import { CABALLERO, CB_COL, castCaballero, drawCaballero, drawCaballeroSuelo, updateCaballero } from './25b-caballero.js';
import { ARQUERA, AQ_COL, castArquera, drawArquera, drawArqueraSuelo, updateArquera } from './26a-arquera.js';
import { NINJA, NJ_COL, castNinja, drawNinja, drawNinjaSuelo, updateNinja } from './26b-ninja.js';

// nombre, recarga y descripción de los hechizos extra (Q y E); el principal (F) está en SPECS (26-clases.js)
const MAGIAS = {
  luz: {
    Q: { n: tr('Lanza de luz'), cd: 5, d: tr('Un rayo recto que atraviesa a todos y los marca: reciben un 15 % más de daño (25 % desde Nv3).') },
    E: { n: tr('Santuario'), cd: 14, d: tr('Un círculo sagrado: dentro te curas poco a poco y las balas enemigas que entran se deshacen.') }
  },
  sombra: {
    Q: { n: tr('Paso sombrío'), cd: 6, d: tr('Te teletransportas hacia donde apuntas, invulnerable, y dejas una explosión de sombra atrás.') },
    E: { n: tr('Drenar alma'), cd: 10, d: tr('Un rayo que roba vida al enemigo más cercano durante 2,5 s y te cura.') }
  },
  tierra: {
    Q: { n: tr('Muro de hueso y piedra'), cd: 9, d: tr('Levantas un muro delante de ti que para los disparos enemigos unos segundos.') },
    E: { n: tr('Raíces del osario'), cd: 11, d: tr('Raíces y huesos brotan donde apuntas y atrapan a los enemigos sin dejarlos moverse.') }
  },
  ...BESTIA_SENDA,   // v0.77: Senda de La Bestia (25c-bestia.js)
  ...CABALLERO,   // v0.75: y las del Caballero (25b-caballero.js)
  ...ARQUERA,   // v0.74: y las de la Arquera (26a-arquera.js)
  ...NINJA   // v0.73: las sendas del Asesino usan el mismo sistema (F/Q/E, 26b-ninja.js)
};
// daño base de las magias (Patrick): un poco más que un arma de 4★ (bastón a 1 golpe cada 0,4 s, ×3,1 de la 4.ª estrella, +15 %),
// sin importar qué arma lleves; si tu arma es aún más fuerte (5★, forjada), usa la del arma
const BASE_MAGIA = REF_DPS.staff * .4 * STAR_MUL[3] * 1.15;
const dmgMagia = p => Math.max(BASE_MAGIA, bestDmg(p));
const esMagia = p => !!(p && p.spec && MAGIAS[p.spec]);
const M = () => G.magia || (G.magia = { cols: [], rayos: [], zonas: [], drenes: [], grietas: [], muros: [] });
const cdMagia = (p, k) => (p.mcd && p.mcd[k]) || 0;

// punto hacia donde apuntas (como mucho a «max» px), sin atravesar paredes
function puntoApunta(p, max, r = 6) {
  const d = Math.min(max, p.aimD || max), dx = Math.cos(p.aim), dy = Math.sin(p.aim);
  let t = 0;
  while (t + 8 <= d && !hitsWall(p.x + dx * (t + 8), p.y + dy * (t + 8), r)) t += 8;
  return { x: p.x + dx * t, y: p.y + dy * t, d: t };
}
// largo de un rayo recto hasta la primera pared
function largoRayo(p, max) {
  const dx = Math.cos(p.aim), dy = Math.sin(p.aim);
  let len = 0;
  while (len < max && !solidAt(Math.floor((p.x + dx * len) / TILE), Math.floor((p.y + dy * len) / TILE))) len += 10;
  return len;
}
const vivos = () => G.enemies.filter(e => !e.dead && !e.air);
// efecto HD suelto (partícula con dibujo); si no hay hoja, no hace nada
const fxHD = (fx, x, y, s, life, rot = 0) => { if (ANIM[fx]) G.parts.push({ x, y, vx: 0, vy: 0, life, max: life, fx, s, rot, color: '', size: 0 }); };
// tramo de rayo HD que se repite a lo largo de una línea (cuadro c de la hoja), con la punta opcional al final
function tramos(key, x, y, a, len, s, alpha, punta = -1, puntaX = 0) {
  const seg = 24 * s, dx = Math.cos(a), dy = Math.sin(a), finTramos = punta >= 0 ? len - seg * .5 : len;
  for (let d = seg / 2; d - seg / 2 < finTramos; d += seg) drawSpr(key + '~reposo~0', x + dx * d, y + dy * d, s, { rot: a, alpha, luz: .4 * alpha });
  if (punta >= 0) { const d = len - (puntaX - 48) * s / 4; drawSpr(key + '~reposo~' + punta, x + dx * d, y + dy * d, s, { rot: a, alpha, luz: .5 * alpha }); }
}

// lanza el hechizo k ('F', 'Q' o 'E') de la magia elegida; devuelve false si no se pudo
function castMagia(p, k) {
  if (!esMagia(p)) return false;
  if (k !== 'F' && cdMagia(p, k) > 0) return false;
  const m = p.spec, L = subLv(p), base = dmgMagia(p), S = M();
  let ok = true;
  if (BESTIA_SENDA[m]) ok = castBestia(p, k, L);
  else if (CABALLERO[m]) ok = castCaballero(p, k, L);
  else if (ARQUERA[m]) ok = castArquera(p, k, L);
  else if (NINJA[m]) ok = castNinja(p, k, L);
  else if (m === 'luz') {
    if (k === 'F') {   // Juicio sagrado: una columna (3 en Nv5) cae donde apuntas, daña mucho y ciega
      const c = puntoApunta(p, 300), pts = [c];
      if (L >= 5) for (let i = 0; i < 2; i++) { const a = rand(0, TAU); pts.push({ x: c.x + Math.cos(a) * 75, y: c.y + Math.sin(a) * 75, d: 0 }); }
      for (const q of pts) S.cols.push({ x: q.x, y: q.y, t: 0, pre: .45, fin: 1, R: 70 + 4 * L, dmg: Math.round(base * (4 + .6 * L)), ciego: 2 + .2 * L, hecho: false });
      sfx(900, .4, 'triangle', .05, 400);
    } else if (k === 'Q') {   // Lanza de luz: rayo que atraviesa y marca
      const len = largoRayo(p, 620), a = p.aim, dx = Math.cos(a), dy = Math.sin(a);
      for (const e of vivos()) {
        const t = clamp((e.x - p.x) * dx + (e.y - p.y) * dy, 0, len), px = p.x + dx * t, py = p.y + dy * t;
        if (Math.hypot(e.x - px, e.y - py) > e.r + 14) continue;
        e.marcaT = 4; e.marcaK = L >= 3 ? .25 : .15;
        hurtEnemy(e, Math.round(base * (2 + .3 * L)), a, 160, { cls: true });
      }
      S.rayos.push({ x: p.x, y: p.y, a, len, t: .35, max: .35, c: '#ffe9a0', w: 14, hd: 'lanza' });
      sfx(1300, .25, 'sawtooth', .05, -900); shake(4);
    } else {   // Santuario: círculo a tus pies
      const t = 4 + .5 * L;
      S.zonas.push({ k: 'santuario', x: p.x, y: p.y, R: 85 + 5 * L, t, max: t, tick: 1.2, cada: 2.5 - .2 * L });
      sfx(660, .5, 'sine', .05, 300);
    }
  } else if (m === 'sombra') {
    if (k === 'F') {   // Plaga de sombras: se pega a un enemigo, le hace daño y salta a los cercanos
      const e = nearestEnemy(p, 360);
      if (!e) { addText(p.x, p.y - 26, tr('No hay nadie cerca'), '#9d95ab', 12); p.abilCd = 1; return false; }
      plagar(e, 4 + .5 * L, Math.max(1, Math.round(base * (.5 + .08 * L))));
      S.rayos.push({ x: p.x, y: p.y, a: angTo(p, e), len: dist(p, e), t: .3, max: .3, c: '#7a3ab8', w: 8, hd: 'hilo' });
      sfx(120, .5, 'sawtooth', .05, -40); noise(.3, .04, 400);
    } else if (k === 'Q') {   // Paso sombrío
      const d = puntoApunta(p, 230, (p.r || 10) + 2);
      if (d.d < 20) return false;
      const R = 75, dm = Math.round(base * (1.5 + .25 * L));
      for (const e of vivos()) if (dist(e, p) < R + e.r) hurtEnemy(e, dm, angTo(p, e), 260, { cls: true, explosion: true });
      if (ANIM.sm_estallido) { fxHD('sm_estallido', p.x, p.y, 3.2, .45); fxHD('sm_silueta', p.x, p.y - 10, 1.6, .5); } else S.zonas.push({ k: 'estallido', x: p.x, y: p.y, R, t: .45, max: .45 });
      burst(p.x, p.y, '#3a2a4a', 16, 160, 5);
      p.x = d.x; p.y = d.y; p.inv = Math.max(p.inv, .4); p.veilT = Math.max(p.veilT, .3);
      burst(p.x, p.y, '#7a3ab8', 12, 120, 4); fxHD('sm_charco', p.x, p.y + 10, 1.4, .4); fxHD('sm_humo', p.x, p.y - 6, 1.6, .6);
      sfx(260, .25, 'sine', .05, -200);
    } else {   // Drenar alma
      S.drenes.push({ t: 2.5, tick: 0, tgt: null, n: 0, cura: 0, max: 1 + Math.floor(L / 3), dmg: Math.max(1, Math.round(base * (.35 + .05 * L))) });
      sfx(180, .6, 'sine', .04, -60);
    }
  } else if (m === 'tierra') {
    if (k === 'F') {   // Terremoto: grieta en línea que avanza
      const len = largoRayo(p, 340), a = p.aim;
      S.grietas.push({ x: p.x, y: p.y, a, len, t: 0, fin: len / 34 * .045 + .7, R: 30, dmg: Math.round(base * (3 + .5 * L)), stag: 1 + .2 * L, hit: new Set() });
      shake(10); sfx(60, .6, 'sawtooth', .07, -20); noise(.5, .06, 300);
    } else if (k === 'Q') {   // Muro de hueso y piedra
      const t = 4 + .5 * L, a = p.aim;
      S.muros.push({ x: p.x + Math.cos(a) * 70, y: p.y + Math.sin(a) * 70, a: a + Math.PI / 2, largo: 100 + 10 * L, t, max: t });
      shake(5); sfx(90, .35, 'square', .05, -30);
    } else {   // Raíces del osario
      const c = puntoApunta(p, 260), t = 2.5 + .3 * L;
      S.zonas.push({ k: 'raices', x: c.x, y: c.y, R: 75 + 8 * L, t, max: t, tick: 0, dmg: Math.max(1, Math.round(base * (.4 + .05 * L))) });
      sfx(140, .4, 'triangle', .05, -60);
    }
  } else ok = false;
  if (ok && k !== 'F') { p.mcd = p.mcd || {}; p.mcd[k] = MAGIAS[m][k].cd * (1 - p.ms.cd); }
  if (ok && k !== 'F') pulso(p.x, p.y, { luz: '#ffe08a', sombra: '#b07aff', tierra: '#d09a60', ...NJ_COL, ...AQ_COL, ...CB_COL, ...BS_COL }[m] || '#ece4cf', k === 'F' ? 52 : 38);   // v0.71: onda al lanzar
  return ok;
}
function plagar(e, t, dmg) {
  e.plagaT = Math.max(e.plagaT || 0, t); e.plagaD = Math.max(e.plagaD || 0, dmg); e.plagaTick = e.plagaTick || .5;
}
// al morir con la plaga encima se levanta como esqueleto aliado unos segundos
function plagaMuerte(p, e) {
  if (!(e.plagaT > 0) || !esMagia(p) || p.spec !== 'sombra' || e.isBoss) return;
  const w = p.slots[p.cur]; if (!w) return;
  if ((G.allies || []).filter(A => A.plaga).length >= 3 + Math.floor(subLv(p) / 2)) return;
  summonBones(p, w, false, Math.max(2, Math.round(dmgMagia(p) * (.8 + .1 * subLv(p)))));
  const A = G.allies[G.allies.length - 1];
  if (A) { A.x = e.x; A.y = e.y; A.t = 5 + .5 * subLv(p); A.plaga = true; }
  fxHD('sm_alza', e.x, e.y - 12, 1.6, .7);
  burst(e.x, e.y, '#7a3ab8', 10, 100);
}

function updateMagias(dt) {
  const p = G.player;
  if (p && p.mcd) for (const k in p.mcd) p.mcd[k] -= dt;
  updateNinja(dt); updateArquera(dt); updateCaballero(dt); updateBestia(dt); updateGolond(dt); updateSilencio(dt); updatePluma(dt);
  if (!G.magia) return;
  const S = G.magia;
  for (const C of S.cols) {
    C.t += dt;
    if (!C.hecho && C.t >= C.pre) {
      C.hecho = true; shake(7); sfx(400, .3, 'square', .05, -200);
      for (const e of vivos()) {
        if (dist(e, C) > C.R + e.r) continue;
        hurtEnemy(e, C.dmg, angTo(C, e), 220, { cls: true, explosion: true });
        if (e.isBoss || e.isSub) { e.slowT = Math.max(e.slowT || 0, 1); e.slowK = .5; } else e.ciegoT = Math.max(e.ciegoT || 0, C.ciego);
      }
      for (let i = 0; i < 14; i++) { const a = rand(0, TAU); G.parts.push({ x: C.x, y: C.y, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160 - 40, life: .5, max: .5, color: i % 2 ? '#ffe9a0' : '#fff6d8', size: 3 }); }
    }
  }
  S.cols = S.cols.filter(C => C.t < C.fin);
  for (const R of S.rayos) R.t -= dt;
  S.rayos = S.rayos.filter(R => R.t > 0);
  for (const Z of S.zonas) {
    Z.t -= dt;
    if (Z.k === 'santuario') {
      for (const pr of G.proj) if (pr.owner === 'enemy' && pr.life > 0 && dist(pr, Z) < Z.R) { pr.life = 0; burst(pr.x, pr.y, '#ffe9a0', 5, 90, 2); fxHD('lz_deshace', pr.x, pr.y, 1.3, .3); }
      if (dist(p, Z) < Z.R && (Z.tick -= dt) <= 0) {
        Z.tick = Z.cada;
        if (p.hp < p.maxHp && !G.over) { p.hp++; addText(p.x, p.y - 26, '+1', '#ffe9a0', 13); burst(p.x, p.y, '#ffe9a0', 8, 90); fxHD('lz_cura', p.x, p.y - 14, 1.6, .7); sfx(880, .15, 'sine', .04, 300); }
      }
    } else if (Z.k === 'raices') {
      for (const e of vivos()) if (dist(e, Z) < Z.R + e.r) { e.slowT = Math.max(e.slowT || 0, .35); e.slowK = e.isBoss ? .5 : e.isSub ? .25 : .02; }
      if ((Z.tick -= dt) <= 0) { Z.tick = .5; for (const e of vivos()) if (dist(e, Z) < Z.R + e.r) hurtEnemy(e, Z.dmg, angTo(Z, e), 0, { cls: true, explosion: true }); }
    }
  }
  S.zonas = S.zonas.filter(Z => Z.t > 0);
  for (const D of S.drenes) {
    D.t -= dt; D.tick -= dt;
    if (!D.tgt || D.tgt.dead || dist(p, D.tgt) > 300) D.tgt = nearestEnemy(p, 280);
    if (D.tgt && D.tick <= 0) {
      D.tick = .25; D.n++;
      hurtEnemy(D.tgt, D.dmg, angTo(p, D.tgt), 0, { cls: true });
      if (D.n % 6 === 0 && D.cura < D.max && p.hp < p.maxHp && !G.over) { D.cura++; p.hp++; addText(p.x, p.y - 26, '+1', '#c77dff', 13); fxHD('sm_cura', p.x, p.y - 14, 1.6, .7); sfx(700, .12, 'sine', .04, 200); }
    }
  }
  S.drenes = S.drenes.filter(D => D.t > 0);
  for (const Gr of S.grietas) {
    Gr.t += dt;
    const hasta = Math.min(Gr.len, Gr.t / .045 * 34), dx = Math.cos(Gr.a), dy = Math.sin(Gr.a);
    for (const e of vivos()) {
      if (Gr.hit.has(e)) continue;
      const t = clamp((e.x - Gr.x) * dx + (e.y - Gr.y) * dy, 0, hasta);
      if (Math.hypot(e.x - (Gr.x + dx * t), e.y - (Gr.y + dy * t)) > Gr.R + e.r) continue;
      Gr.hit.add(e); hurtEnemy(e, Gr.dmg, Gr.a, 180, { cls: true, explosion: true }); fxHD('ti_roca', e.x, e.y - 8, 1.6, .45);
      if (!e.isBoss) e.stagT = Math.max(e.stagT || 0, e.isSub ? Gr.stag / 2 : Gr.stag);
    }
    if (hasta < Gr.len && Math.random() < dt * 30) G.parts.push({ x: Gr.x + dx * hasta + rand(-8, 8), y: Gr.y + dy * hasta + rand(-8, 8), vx: rand(-40, 40), vy: -80, life: .4, max: .4, color: '#8a6a4a', size: 4 });
  }
  for (const Gr of S.grietas) if (Gr.t >= Gr.fin - dt && !Gr.polvo) { Gr.polvo = true; fxHD('ti_polvo', Gr.x + Math.cos(Gr.a) * Gr.len, Gr.y + Math.sin(Gr.a) * Gr.len - 6, 2, .6); }
  S.grietas = S.grietas.filter(Gr => Gr.t < Gr.fin);
  for (const W of S.muros) {
    W.t -= dt;
    const cx = Math.cos(W.a), cy = Math.sin(W.a);
    for (const pr of G.proj) {
      if (pr.owner !== 'enemy' || pr.life <= 0) continue;
      const t = clamp((pr.x - W.x) * cx + (pr.y - W.y) * cy, -W.largo / 2, W.largo / 2);
      if (Math.hypot(pr.x - (W.x + cx * t), pr.y - (W.y + cy * t)) < 12 + (pr.r || 4)) { pr.life = 0; burst(pr.x, pr.y, '#a89a8a', 4, 80, 3); fxHD('ti_chispa', pr.x, pr.y, 1.2, .25); }
    }
  }
  for (const W of S.muros) if (W.t <= 0) for (const d of [-.25, .25]) fxHD('ti_muro', W.x + Math.cos(W.a) * W.largo * d, W.y + Math.sin(W.a) * W.largo * d, W.largo / 48, .5, W.a);
  S.muros = S.muros.filter(W => W.t > 0);
  // plaga: daño cada medio segundo y salta a un enemigo cercano que no la tenga
  for (const e of G.enemies) {
    if (!(e.plagaT > 0) || e.dead) continue;
    e.plagaT -= dt; e.plagaTick -= dt;
    if (Math.random() < dt * 10) G.parts.push({ x: e.x + rand(-e.r, e.r), y: e.y - rand(0, e.r), vx: 0, vy: -30, life: .5, max: .5, color: 'rgba(90,40,140,.8)', size: 4 });
    if (e.plagaTick <= 0) {
      e.plagaTick = .5;
      const o = vivos().filter(x => x !== e && !(x.plagaT > 0) && dist(x, e) < 110).sort((a, b) => dist(a, e) - dist(b, e))[0];
      if (o) { plagar(o, Math.max(2, e.plagaT), e.plagaD); S.rayos.push({ x: e.x, y: e.y, a: angTo(e, o), len: dist(e, o), t: .25, max: .25, c: '#7a3ab8', w: 5, hd: 'hilo' }); }
      hurtEnemy(e, e.plagaD, 0, 0, { cls: true, explosion: true });
    }
  }
}

// lo que va en el suelo (debajo de los personajes)
function drawMagiasSuelo() {
  drawNinjaSuelo(); drawArqueraSuelo(); drawCaballeroSuelo();
  if (!G.magia) return;
  const S = G.magia;
  for (const Z of S.zonas) {
    const al = Math.min(1, Z.t * 2, (Z.max - Z.t) * 6);
    if (Z.k === 'santuario') {
      if (ANIM.lz_santuario) { drawSpr(animKey('lz_santuario', 'reposo', G.time), Z.x, Z.y, Z.R / 8.75, { alpha: .45 * al, luz: .3 }); continue; }
      ctx.fillStyle = `rgba(255,233,160,${.12 * al})`; ctx.beginPath(); ctx.arc(Z.x, Z.y, Z.R, 0, TAU); ctx.fill();
      ctx.strokeStyle = `rgba(255,220,120,${(.55 + .2 * Math.sin(G.time * 5)) * al})`; ctx.lineWidth = 3; ctx.stroke();
      ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(Z.x - 14, Z.y); ctx.lineTo(Z.x + 14, Z.y); ctx.moveTo(Z.x, Z.y - 14); ctx.lineTo(Z.x, Z.y + 14); ctx.stroke();
    } else if (Z.k === 'raices' && ANIM.ti_raices) {
      drawSpr('ti_raices~reposo~0', Z.x, Z.y, Z.R / 11, { alpha: .5 * al });
      const fr = Z.t < .4 ? 2 : (Z.max - Z.t) < .3 ? 0 : 1;
      for (const e of G.enemies) if (!e.dead && !e.air && dist(e, Z) < Z.R + e.r) drawSpr('ti_raiz~reposo~' + fr, e.x, e.y + e.r * .2, Math.max(1.3, e.r / 9), { alpha: al });
    } else if (Z.k === 'raices') {
      ctx.fillStyle = `rgba(70,50,30,${.3 * al})`; ctx.beginPath(); ctx.arc(Z.x, Z.y, Z.R, 0, TAU); ctx.fill();
      ctx.strokeStyle = `rgba(170,140,100,${.75 * al})`; ctx.lineWidth = 3;
      for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + Z.x * .01, r1 = Z.R * .25, r2 = Z.R * (.7 + .25 * Math.sin(G.time * 3 + i)); ctx.beginPath(); ctx.moveTo(Z.x + Math.cos(a) * r1, Z.y + Math.sin(a) * r1); ctx.quadraticCurveTo(Z.x + Math.cos(a + .4) * r2 * .6, Z.y + Math.sin(a + .4) * r2 * .6, Z.x + Math.cos(a) * r2, Z.y + Math.sin(a) * r2); ctx.stroke(); }
    } else if (Z.k === 'estallido') {
      const k = Z.t / Z.max;
      ctx.fillStyle = `rgba(60,20,90,${.5 * k})`; ctx.beginPath(); ctx.arc(Z.x, Z.y, Z.R * (1.1 - .5 * k), 0, TAU); ctx.fill();
    }
  }
  for (const C of S.cols) if (C.t < C.pre) {   // aviso del Juicio
    const k = C.t / C.pre;
    if (ANIM.lz_juicio) { drawSpr('lz_juicio~reposo~0', C.x, C.y, C.R / 7.7, { alpha: .5 + .5 * k, luz: .3 * k }); continue; }
    ctx.strokeStyle = `rgba(255,220,120,${.4 + .5 * k})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(C.x, C.y, C.R, 0, TAU); ctx.stroke();
    ctx.fillStyle = `rgba(255,233,160,${.15 * k})`; ctx.beginPath(); ctx.arc(C.x, C.y, C.R * k, 0, TAU); ctx.fill();
  }
  for (const Gr of S.grietas) {
    if (ANIM.ti_grieta) { const hasta = Math.min(Gr.len, Gr.t / .045 * 34); if (hasta > 8) tramos('ti_grieta', Gr.x, Gr.y + 6, Gr.a, hasta, 2, Math.min(1, (Gr.fin - Gr.t) * 2), hasta < Gr.len ? 1 : -1, 81); continue; }
    const hasta = Math.min(Gr.len, Gr.t / .045 * 34), al = Math.min(1, (Gr.fin - Gr.t) * 2), dx = Math.cos(Gr.a), dy = Math.sin(Gr.a), nx = -dy, ny = dx;
    ctx.strokeStyle = `rgba(30,20,15,${.85 * al})`; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(Gr.x, Gr.y);
    for (let t = 17; t < hasta; t += 17) { const z = Math.sin(t * .7 + Gr.x) * 9; ctx.lineTo(Gr.x + dx * t + nx * z, Gr.y + dy * t + ny * z); }
    ctx.stroke(); ctx.strokeStyle = `rgba(255,170,90,${.5 * al})`; ctx.lineWidth = 2; ctx.stroke();
  }
}
// lo que va por encima (columnas de luz, rayos, muros)
function drawMagias() {
  drawNinja(); drawArquera(); drawCaballero(); drawBestia();
  if (!G.magia) return;
  const S = G.magia, p = G.player;
  for (const W of S.muros) {
    const al = Math.min(1, W.t * 3, (W.max - W.t) * 6);
    if (ANIM.ti_muro) {   // el dibujo se repite a lo largo del muro para que no quede demasiado grueso
      const n = Math.max(2, Math.round(W.largo / 62)), sc = W.largo / (24 * n), fr = W.t < W.max * .35 ? 1 : 0, dx = Math.cos(W.a), dy = Math.sin(W.a);
      for (let i = 0; i < n; i++) { const d = (i + .5) * W.largo / n - W.largo / 2; drawSpr('ti_muro~reposo~' + fr, W.x + dx * d, W.y + dy * d, sc, { rot: W.a, alpha: Math.min(1, (W.max - W.t) * 6) }); }
      continue;
    }
    ctx.save(); ctx.translate(W.x, W.y); ctx.rotate(W.a); ctx.globalAlpha = al;
    ctx.fillStyle = '#4a4038'; ctx.fillRect(-W.largo / 2, -9, W.largo, 18);
    ctx.fillStyle = '#6b5e52'; for (let x = -W.largo / 2; x < W.largo / 2; x += 18) ctx.fillRect(x + 2, -8, 14, 7);
    ctx.fillStyle = '#d8d0b8'; for (let x = -W.largo / 2 + 6; x < W.largo / 2; x += 26) ctx.fillRect(x, 1, 8, 4);
    ctx.restore(); ctx.globalAlpha = 1;
  }
  for (const C of S.cols) if (C.t >= C.pre) {
    const k = 1 - (C.t - C.pre) / (C.fin - C.pre);
    if (ANIM.lz_juicio) { drawSpr(animKey('lz_juicio', 'muerte', C.t - C.pre, true), C.x, C.y - 42 * 6 / 4, 6, { alpha: Math.min(1, k * 1.5), luz: .1 * k }); continue; }
    const g = ctx.createLinearGradient(C.x, C.y - 300, C.x, C.y);
    g.addColorStop(0, 'rgba(255,246,216,0)'); g.addColorStop(1, `rgba(255,233,160,${.85 * k})`);
    ctx.fillStyle = g; const w = 26 * (.5 + k); ctx.fillRect(C.x - w / 2, C.y - 300, w, 300);
    ctx.fillStyle = `rgba(255,246,216,${.5 * k})`; ctx.beginPath(); ctx.ellipse(C.x, C.y, C.R * (1.2 - .4 * k), C.R * .45 * (1.2 - .4 * k), 0, 0, TAU); ctx.fill();
  }
  for (const R of S.rayos) {
    const k = R.t / R.max, x2 = R.x + Math.cos(R.a) * R.len, y2 = R.y + Math.sin(R.a) * R.len;
    if (R.hd === 'lanza' && ANIM.lz_lanza) { tramos('lz_lanza', R.x, R.y, R.a, R.len, 3.2, Math.min(1, k * 1.6), 1, 86); continue; }
    if (R.hd === 'hilo' && ANIM.sm_hilo) { tramos('sm_hilo', R.x, R.y, R.a, R.len, 2, Math.min(1, k * 1.6)); continue; }
    ctx.globalAlpha = k; ctx.strokeStyle = R.c; ctx.lineWidth = R.w * k; ctx.beginPath(); ctx.moveTo(R.x, R.y); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1, R.w * .25 * k); ctx.stroke(); ctx.globalAlpha = 1;
  }
  for (const D of S.drenes) if (D.tgt && !D.tgt.dead && ANIM.sm_rayo) {
    const a = angTo(p, D.tgt), len = dist(p, D.tgt);
    drawSpr('sm_marca~reposo~0', D.tgt.x, D.tgt.y + D.tgt.r * .6, 1.6, { alpha: .9 });
    tramos('sm_rayo', p.x, p.y - 8, a, len, 1.8, .9);
    if (Math.random() < .25) G.parts.push({ x: D.tgt.x, y: D.tgt.y - 6, vx: (p.x - D.tgt.x) * 2, vy: (p.y - D.tgt.y) * 2, life: .45, max: .45, fx: 'sm_alma', s: 1.1, rot: a + Math.PI, color: '', size: 0 });
  }
  for (const D of S.drenes) if (D.tgt && !D.tgt.dead && !ANIM.sm_rayo) {
    ctx.strokeStyle = `rgba(160,80,220,${.5 + .3 * Math.sin(G.time * 20)})`; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(D.tgt.x, D.tgt.y - 6);
    const mx = (p.x + D.tgt.x) / 2 + Math.sin(G.time * 9) * 12, my = (p.y + D.tgt.y) / 2 + Math.cos(G.time * 7) * 12;
    ctx.quadraticCurveTo(mx, my, p.x, p.y - 8); ctx.stroke();
    if (Math.random() < .4) G.parts.push({ x: D.tgt.x, y: D.tgt.y, vx: (p.x - D.tgt.x) * 2, vy: (p.y - D.tgt.y) * 2, life: .45, max: .45, color: '#c77dff', size: 3 });
  }
  // marcas y cegueras sobre los enemigos
  for (const e of G.enemies) {
    if (e.dead) continue;
    if (e.marcaT > 0) {
      if (ANIM.lz_marca) drawSpr('lz_marca~reposo~0', e.x, e.y - e.r - 18 + Math.sin(G.time * 4) * 2, 3, { alpha: Math.min(1, e.marcaT), luz: .4 });
      else { ctx.strokeStyle = `rgba(255,220,120,${Math.min(1, e.marcaT)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e.x, e.y - e.r - 14, 5, 0, TAU); ctx.stroke(); }
    }
    if (e.plagaT > 0 && ANIM.sm_plaga) drawSpr(animKey('sm_plaga', 'reposo', G.time + e.x * .01), e.x, e.y - e.r * .3, Math.max(1.4, e.r / 7.3), { alpha: .75 * Math.min(1, e.plagaT * 2) });
    if (e.ciegoT > 0 && !e.isBoss) {
      if (ANIM.lz_ciego) drawSpr('lz_ciego~reposo~0', e.x, e.y - e.r - 10, 2.4, { alpha: Math.min(1, e.ciegoT), luz: .3 });
      else for (let i = 0; i < 3; i++) { const a = G.time * 4 + i * TAU / 3; ctx.fillStyle = '#ffe9a0'; ctx.fillRect(e.x + Math.cos(a) * 10 - 1.5, e.y - e.r - 8 + Math.sin(a) * 4 - 1.5, 3, 3); }
    }
  }
}
// texto corto de las recargas para el HUD: «Q 3 s · E ✓»
function hudMagias(p) {
  if (!esMagia(p)) return '';
  const t = k => cdMagia(p, k) > 0 ? `${k} ${Math.ceil(cdMagia(p, k))} s` : `${k} ✓`;
  return `${t('Q')} · ${t('E')}`;
}

export { MAGIAS, castMagia, cdMagia, drawMagias, drawMagiasSuelo, esMagia, hudMagias, plagaMuerte, updateMagias };
