// ================= La Bestia (v0.77) =================
// Quinta clase: una criatura que pelea con su propio cuerpo. Sus armas son Garras, Colmillos, Cuernos y Cola
// (archivos en 01c-armas/), siempre cuerpo a cuerpo salvo las púas de la cola.
//   Instinto salvaje: con la mitad de la vida o menos hace +30 % de daño y corre un 15 % más.
//   Sed de sangre: cada 10 golpes cuerpo a cuerpo que acierta se cura 1.
//   Esquiva: un salto que araña a todo lo que atraviesa.
//   F · Rugido: aturde a los enemigos cercanos y da +25 % de daño 4 s.
import { tr } from './00b-textos.js';
import { TAU, TILE, angTo, dist } from './01-utilidades.js';
import { hitsWall, roomRectAt } from './08-colisiones.js';
import { ctx } from './00-inicio.js';
import { sfx, noise } from './05-audio.js';
import { cu } from './03-datos-del-juego.js';
import { G } from './07-estado.js';
import { addText, burst, shake, showBanner } from './09-efectos.js';
import { meleeHit } from './11-jugador.js';
import { hurtEnemy, quien } from './14-enemigos.js';
import { bestDmg } from './26-clases.js';

const BESTIA_COL = '#d86a3a';
// v0.79 (Patrick: le costaba aguantar fuera de la Forma Inmutable): Fuerza bestial y Piel gruesa siempre activas,
// y Frenesí (elegida por Patrick): cada baja da +6 % de daño y velocidad durante 5 s, acumulable hasta 5 veces
const FUERZA_BESTIAL = 1.15, PIEL_GRUESA = .15, FRENESI = .06, FRENESI_MAX = 5, FRENESI_T = 5;
const frenesiN = p => p.frenT > G.time ? p.frenN || 0 : 0;
function frenesi(p) {
  if (!esBestia(p)) return;
  p.frenN = Math.min(FRENESI_MAX, frenesiN(p) + 1); p.frenT = G.time + FRENESI_T;
  addText(p.x, p.y - 24, tr`Frenesí ×${p.frenN}`, '#d86a3a', 11);
}
/** fila de la hoja beast_atq que usa cada arma (la de las púas, «extra», la pone el cargado de la Cola) */
const FILA_BESTIA = { garras: 'reposo', colmillos: 'caminar', cuernos: 'herido', cola: 'muerte' };
const esBestia = p => !!p && p.char === 'beast';
/** sangrado (el mismo del Asesino, 26b): cada carga quita 1,2 % de la vida por segundo durante 3 s */
function sangrar(e, n = 1) {
  if (!e || e.dead) return;
  e.sangreN = Math.min(5, (e.sangreN || 0) + n); e.sangreT = 3;
}
/** daño extra de la clase sobre cada golpe (lo llama classHit) */
function bestiaK(p) {
  let k = FUERZA_BESTIAL * (1 + FRENESI * frenesiN(p));   // v0.79: Fuerza bestial (+15 % siempre) y Frenesí
  if (p.hp * 2 <= p.maxHp) k *= 1.3;                  // Instinto salvaje
  if (p.rugidoT > G.time) k *= 1.25;                  // Rugido
  if (p.inmutT > G.time) k *= INM_DANO * (1 + Math.min(.6, .02 * adaptTotal(p)));   // Forma Inmutable: +30 % base, +2 % por adaptación
  return k;
}
const sedCada = () => 10 - cu('b_sed');
// Forma Inmutable (v0.79, Patrick): al transformarse ya gana daño, resistencia y velocidad base, y cada adaptación los sube
const INM_DANO = 1.3, INM_RES = .2, INM_VEL = .2, INM_VIDA = 4;
const inmRes = p => INM_RES + Math.min(.3, .015 * adaptTotal(p));   // 20 % base, +1,5 % por adaptación (tope 50 %)
const bestiaVel = p => !esBestia(p) ? 0 : (p.hp * 2 <= p.maxHp ? .15 : 0) + FRENESI * frenesiN(p) + (p.inmutT > G.time ? INM_VEL + Math.min(.3, .015 * adaptTotal(p)) : 0);
/** Sed de sangre: cada 10 golpes cuerpo a cuerpo que aciertan, 1 de vida */
function sedDeSangre(p) {
  if (!esBestia(p)) return;
  if ((p.sedN = (p.sedN || 0) + 1) % sedCada() === 0 && p.hp < p.maxHp) { p.hp++; addText(p.x, p.y - 24, tr('+1 vida'), '#d4474b', 12); burst(p.x, p.y, '#d4474b', 6, 80); }
}
// F · Rugido
function rugido(p) {
  const R = 150 + 15 * cu('b_ruge'), dur = 1.2 + .2 * cu('b_ruge');
  for (const e of G.enemies) {
    if (e.dead || e.air || dist(e, p) > R + e.r) continue;
    const t = e.isBoss ? dur / 3 : e.isSub ? dur / 2 : dur;
    e.aturdT = Math.max(e.aturdT || 0, t); e.slowT = Math.max(e.slowT || 0, t); e.slowK = e.isBoss ? .5 : .05;
    hurtEnemy(e, Math.max(2, Math.round(bestDmg(p))), angTo(p, e), 300, { cls: true, explosion: true });
  }
  p.rugidoT = G.time + 4;
  (G.vfx || (G.vfx = [])).push({ k: 'glyph', x: p.x, y: p.y + 6, t: 0, max: .55, r: R, c: BESTIA_COL });
  for (let i = 0; i < 20; i++) { const a = i * TAU / 20; G.parts.push({ x: p.x, y: p.y, vx: Math.cos(a) * 320, vy: Math.sin(a) * 320, life: .35, max: .35, color: i % 2 ? BESTIA_COL : '#f2ecdc', size: 4 }); }
  addText(p.x, p.y - 34, tr('¡GRRAAH!'), BESTIA_COL, 15);
  shake(8); sfx(90, .5, 'sawtooth', .07, -40); noise(.35, .05, 500);
}
// esquiva: salto que araña (usa el mismo mecanismo que la embestida de la katana)
function saltoBestia(p) {
  const w = p.slots[p.cur];
  p.lunge = { dmg: Math.max(1, Math.round(bestDmg(p) * .8)), hit: new Set(), w, reps: 1, knives: 0, len: p.dashT };
  burst(p.x, p.y, '#5e4536', 8, 120, 4);
}

// ---- ayudas de las armas ----
/** zarpazo/mordida/cornada: un golpe en arco que además desangra (n cargas) */
function golpeBestia(p, w, o) {
  const { a, dmg, range = w.range, arc = w.arc, kb = 200, sangre = 0, dur = .14, spin = false } = o;
  p.swing = { t: 0, dur, a, arc: spin ? TAU : arc, range, dir: (p.swingDir = -(p.swingDir || 1)), spin, puno: o.puno };
  if (!o.puno) { p.bAtqAt = G.time; p.bAtqFila = FILA_BESTIA[w.style] || 'reposo'; }   // v0.79: pose de ataque (beast_atq)
  const vidas = G.enemies.map(e => e.dead ? undefined : e.hp);
  meleeHit(p, w, range, spin ? TAU : arc, dmg, kb, spin);
  let n = 0;
  G.enemies.forEach((e, i) => { if (vidas[i] !== undefined && e.hp < vidas[i]) { n++; if (sangre) sangrar(e, sangre); if (o.alPegar) o.alPegar(e); } });
  if (n) sedDeSangre(p);
  return n;
}
/** dibujo de los golpes de la Bestia (no lleva arma en la mano: es su cuerpo) */
function drawGolpeBestia(p, w, s, prog) {
  const al = 1 - prog, from = s.a - s.dir * s.arc / 2;
  if (s.puno && !s.spin) {   // puñetazo de la Forma Inmutable: un impacto blanco delante y una onda
    const R = s.range * (.55 + .45 * Math.min(1, prog * 2.5)), cx = p.x + Math.cos(s.a) * R, cy = p.y + Math.sin(s.a) * R;
    ctx.fillStyle = `rgba(242,236,220,${.85 * al})`; ctx.beginPath(); ctx.arc(cx, cy, 7 + 5 * prog, 0, TAU); ctx.fill();
    ctx.strokeStyle = `rgba(255,214,120,${.7 * al})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, 10 + s.range * .35 * prog, s.a - s.arc / 2, s.a + s.arc / 2); ctx.stroke();
    return;
  }
  if (s.spin) {   // coletazo: un anillo que gira
    ctx.strokeStyle = `rgba(216,106,58,${.5 * al})`; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(p.x, p.y, s.range * .8, s.a + prog * TAU, s.a + prog * TAU + TAU * .75); ctx.stroke();
    ctx.strokeStyle = `rgba(242,236,220,${.7 * al})`; ctx.lineWidth = 2; ctx.stroke();
    return;
  }
  if (w.shape === 'fangs') {   // mordida: dos mandíbulas que se cierran
    const R = s.range * .75, cx = p.x + Math.cos(s.a) * R, cy = p.y + Math.sin(s.a) * R, ab = (1 - Math.min(1, prog * 2.2)) * .9;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(s.a);
    for (const sg of [-1, 1]) {
      ctx.save(); ctx.rotate(sg * ab);
      ctx.fillStyle = `rgba(242,236,220,${.9 * al})`;
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-10 + i * 6, sg * 9); ctx.lineTo(-7 + i * 6, sg * 2); ctx.lineTo(-4 + i * 6, sg * 9); ctx.fill(); }
      ctx.strokeStyle = `rgba(216,106,58,${.7 * al})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-12, sg * 9); ctx.lineTo(14, sg * 9); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    return;
  }
  if (w.shape === 'horns') {   // cornada: una cuña que empuja hacia delante
    const L = s.range * (.6 + .5 * Math.min(1, prog * 2));
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(s.a);
    ctx.fillStyle = `rgba(216,106,58,${.4 * al})`; ctx.beginPath(); ctx.moveTo(8, -16); ctx.lineTo(L, 0); ctx.lineTo(8, 16); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = `rgba(242,236,220,${.8 * al})`; ctx.lineWidth = 2;
    for (const sg of [-1, 1]) { ctx.beginPath(); ctx.moveTo(10, sg * 10); ctx.quadraticCurveTo(L * .7, sg * 12, L, sg * 3); ctx.stroke(); }
    ctx.restore();
    return;
  }
  // garras: tres zarpazos paralelos
  const ang = from + s.dir * s.arc * prog, a0 = Math.min(from, ang), a1 = Math.max(from, ang);
  for (let j = -1; j <= 1; j++) {
    ctx.strokeStyle = j ? `rgba(216,106,58,${.75 * al})` : `rgba(242,236,220,${.9 * al})`; ctx.lineWidth = j ? 2.5 : 2;
    ctx.beginPath(); ctx.arc(p.x, p.y, s.range * (.6 + j * .12), a0, a1); ctx.stroke();
  }
}
/** recurso de clase bajo la habilidad: la Sed de sangre */
function bestiaRes(p) {
  if (p.hp * 2 <= p.maxHp) return { t: tr('Instinto salvaje'), c: '#d4474b' };
  const n = sedCada(); return { k: ((p.sedN || 0) % n) / (n - 1), c: '#b0303a' };
}


// ================= Senda de La Bestia (idea de Patrick, v0.77) =================
//   F · Olor a sangre: marca a un enemigo; pierde un trozo de su vida, pega menos y tus golpes le hacen más daño.
//   Q · Forma Inmutable: 2 minutos más grande y blanca; cada 5 s se adapta (+daño, +velocidad, −daño recibido).
//   E · Aullido letal: empuja a todos hacia las esquinas de la sala y los deja lentos.
const BESTIA_SENDA = {
  bestia: {
    Q: { n: tr('Forma Inmutable'), cd: 180, d: tr('Durante 2 minutos te vuelves más grande y blanca, peleas a puñetazos y ganas +4 de vida máxima, +30 % de daño, 20 % de resistencia, +20 % de velocidad y regeneras vida poco a poco. Cada 3 golpes del mismo ataque te adaptas a él (hasta 10 niveles): te quita un 10 % de su daño por nivel (inmune en el 10) y cada adaptación sube tu daño, resistencia y velocidad.') },
    E: { n: tr('Aullido letal'), cd: 14, d: tr('Un aullido que empuja a todos los enemigos hacia las esquinas de la sala y los deja muy lentos.') }
  },
  coloso: {
    Q: { n: tr('Piel de piedra'), cd: 14, d: tr('Durante 6 s recibes la mitad del daño y cada golpe que te dan lo devuelves a los que te rodean.') },
    E: { n: tr('Terremoto'), cd: 12, d: tr('Golpeas el suelo: tres anillos de grietas salen de ti, dañan y dejan aturdidos a los enemigos.') }
  },
  alfa: {
    Q: { n: tr('Marca del Alfa'), cd: 8, d: tr('Marcas al enemigo más cerca de donde apuntas: tú y tu manada le hacen +50 % de daño y la manada va solo por él.') },
    E: { n: tr('Cacería salvaje'), cd: 14, d: tr('Tú y tu manada caen sobre todos los enemigos cercanos: cada uno golpea tres veces.') }
  }
};
const BS_COL = { bestia: '#f2ecdc', coloso: '#c8a070', alfa: '#8a7ad8' };
const BASE_BESTIA = 8 * .4 * 3.1 * 1.15 * 1.3;   // REF_DPS.staff·0,4·STAR_MUL[3]·1,15·1,3, como las otras sendas
// Forma Inmutable (v0.77, como la pidió Patrick): se adapta a CADA ataque por separado.
// Cada 3 golpes del mismo atacante (p.adapt[quién].n) sube un nivel de adaptación a ese ataque, hasta 10:
// −10 % de daño de ese atacante por nivel (en el 10 ya no le hace nada) y +5 % de daño contra él por nivel
// (+1 % más por nivel de la senda). Todos los niveles juntos dan velocidad (+1,5 % cada uno, hasta +30 %).
const ADAPT_GOLPES = 3, ADAPT_TOPE = 10;
const adaptTotal = p => Object.values(p.adapt || {}).reduce((a, x) => a + x.lv, 0);
/** daño extra de la Bestia contra un enemigo al que ya se adaptó */
function adaptK(p, e) {
  if (!(p.inmutT > G.time) || !p.adapt) return 1;
  // contra quien ya conoce: +5-15 % por nivel (golpes y disparos suyos); además cada adaptación sube +2 % el daño contra todo (hasta +60 %)
  const q = quien(e) || '', lv = (p.adapt[q] ? p.adapt[q].lv : 0) + (p.adapt[tr`${q} (a distancia)`] ? p.adapt[tr`${q} (a distancia)`].lv : 0);
  return 1 + (.05 + .01 * (p.adaptL || 1)) * lv;
}
const BS = () => G.bestia || (G.bestia = { aullido: null, ondas: [], carga: null, grietas: [], caza: null });
const vivosB = () => G.enemies.filter(e => !e.dead && !e.air);
function castBestia(p, k, L) {
  if (p.spec === 'coloso') return castColoso(p, k, L);
  if (p.spec === 'alfa') return castAlfa(p, k, L);
  const base = Math.max(BASE_BESTIA, bestDmg(p)), S = BS(), lv = 1 + .2 * (L - 1);
  if (k === 'F') {   // Olor a sangre: el enemigo más cerca de donde apuntas
    const ax = p.x + Math.cos(p.aim) * 160, ay = p.y + Math.sin(p.aim) * 160;
    let e = null, bd = 1e9;
    for (const o of vivosB()) { const d = Math.hypot(o.x - ax, o.y - ay); if (d < bd && dist(o, p) < 520) { bd = d; e = o; } }
    if (!e) { addText(p.x, p.y - 26, tr('No hay nadie cerca'), '#9d95ab', 12); p.abilCd = 1; return false; }
    const t = 8 + L;
    e.olorT = G.time + t; e.olorK = 1.25 + .05 * L;
    e.almaT = Math.max(e.almaT || 0, t); e.almaK = Math.max(e.almaK || 0, .25 + .03 * L);   // pega menos (como el Grimorio)
    const quita = Math.round(e.max * (.08 + .02 * L) * (e.isBoss || e.isSub ? .25 : 1));
    hurtEnemy(e, Math.max(1, Math.round(quita)), angTo(p, e), 0, { cls: true, tecnica: true, explosion: true });
    sangrar(e, 2);
    addText(e.x, e.y - e.r - 22, tr('¡Presa!'), '#d4474b', 13);
    S.ondas.push({ x: e.x, y: e.y, R: 40, t: .35, max: .35, c: '#d4474b' });
    sfx(160, .3, 'sawtooth', .05, -60);
    return true;
  }
  if (k === 'Q') {   // Forma Inmutable
    p.inmutT = G.time + 120; p.adapt = {}; p.adaptL = L; p.maxHp += INM_VIDA; p.hp += INM_VIDA; p.inmVida = INM_VIDA; p.inmRegen = 0;
    showBanner(tr('Forma Inmutable'), '#f2ecdc', tr('Peleas a puñetazos. Cada 3 golpes iguales te adaptas a ese ataque'));
    burst(p.x, p.y, '#f2ecdc', 30, 220); shake(8); sfx(70, .8, 'sawtooth', .07, -20); noise(.5, .05, 400);
    return true;
  }
  // E · Aullido letal: 0,6 s empujando a cada enemigo hacia la esquina de la sala más cercana a él
  const room = roomRectAt(p.x, p.y);
  S.aullido = { t: .6, room, slow: 4 + .5 * L };
  for (const e of vivosB()) {
    if (dist(e, p) > 520) continue;
    e.slowT = Math.max(e.slowT || 0, S.aullido.slow); e.slowK = e.isBoss ? .6 : .3;
    hurtEnemy(e, Math.round(base * (1 + .2 * L) * lv), angTo(p, e), 0, { cls: true, tecnica: true, explosion: true });
  }
  S.ondas.push({ x: p.x, y: p.y, R: 320, t: .6, max: .6, c: '#f2ecdc' });
  addText(p.x, p.y - 34, tr('¡AUUUU!'), '#f2ecdc', 15); shake(10); sfx(240, .9, 'sawtooth', .06, -160);
  return true;
}
// esquina de la sala más cercana a un enemigo (en píxeles, un poco hacia dentro)
function esquina(r, e) {
  const x0 = (r.x + 1.5) * TILE, x1 = (r.x + r.w - 1.5) * TILE, y0 = (r.y + 1.5) * TILE, y1 = (r.y + r.h - 1.5) * TILE;
  return { x: Math.abs(e.x - x0) < Math.abs(e.x - x1) ? x0 : x1, y: Math.abs(e.y - y0) < Math.abs(e.y - y1) ? y0 : y1 };
}
function updateBestia(dt) {
  const p = G.player; if (!p) return;
  // Forma Inmutable: al terminar devuelve la vida extra; mientras dura, regenera 1 de vida lento (cada 8 s, −0,2 s por adaptación, mínimo 4 s)
  if (p.inmutT && p.inmutT <= G.time) { p.inmutT = 0; p.inmutFinT = G.time; p.adapt = null; p.maxHp -= p.inmVida || 0; p.hp = Math.min(p.hp, p.maxHp); p.inmVida = 0; }
  else if (p.inmutT > G.time && !G.over && (p.inmRegen = (p.inmRegen || 0) + dt) >= Math.max(4, 8 - .2 * adaptTotal(p))) {
    p.inmRegen = 0;
    if (p.hp < p.maxHp) { p.hp++; addText(p.x, p.y - 24, tr('+1 vida'), '#f2ecdc', 11); }
  }
  updateColosoAlfa(dt);
  const S = G.bestia; if (!S) return;
  const A = S.aullido;
  if (A) {
    A.t -= dt;
    if (A.room) for (const e of vivosB()) {
      if (e.isBoss || e.isSub) continue;
      const c = esquina(A.room, e), a = Math.atan2(c.y - e.y, c.x - e.x), d = Math.hypot(c.x - e.x, c.y - e.y);
      if (d > 12) { e.kx = Math.cos(a) * Math.min(900, d * 6); e.ky = Math.sin(a) * Math.min(900, d * 6); }
    }
    if (A.t <= 0) S.aullido = null;
  }
  for (const o of S.ondas) o.t -= dt;
  S.ondas = S.ondas.filter(o => o.t > 0);
}

// ---- Senda del Coloso ----
function castColoso(p, k, L) {
  const base = Math.max(BASE_BESTIA, bestDmg(p)), S = BS(), lv = 1 + .2 * (L - 1);
  if (k === 'F') {   // Estampida: carga arrastrando; los que chocan con la pared quedan aturdidos más tiempo
    S.carga = { t: .45, a: p.aim, presos: new Set(), dmg: Math.round(base * (2 + .3 * L) * lv), stun: .6 + .1 * L };
    p.inv = Math.max(p.inv, .55); shake(5); sfx(110, .4, 'sawtooth', .06, 60);
    return true;
  }
  if (k === 'Q') {   // Piel de piedra
    p.pielT = G.time + 6; p.pielD = Math.round(base * (.8 + .15 * L));
    addText(p.x, p.y - 30, tr('Piel de piedra'), '#c8a070', 13); burst(p.x, p.y, '#c8a070', 20, 160); sfx(90, .4, 'square', .05, -30);
    return true;
  }
  for (let i = 0; i < 3; i++) S.grietas.push({ x: p.x, y: p.y, R: (80 + 10 * L) * (i + 1) * .75, t: -i * .25, dur: .3, dmg: Math.round(base * (1.5 + .25 * L) * lv), stun: .8 + .1 * L, hecho: false });
  shake(10); sfx(60, .7, 'square', .07, -20); noise(.6, .06, 300);
  return true;
}
// ---- Senda del Alfa ----
function castAlfa(p, k, L) {
  const base = Math.max(BASE_BESTIA, bestDmg(p)), S = BS(), lv = 1 + .2 * (L - 1);
  if (k === 'F') {   // Aullido de la manada: 2 bestias menores (3 en Nv3, 4 en Nv5)
    if (!G.allies) G.allies = [];
    G.allies = G.allies.filter(A => !A.lobo);
    const n = L >= 5 ? 4 : L >= 3 ? 3 : 2, w = p.slots[p.cur];
    for (let i = 0; i < n; i++) {
      const a = i * TAU / n, x = p.x + Math.cos(a) * 28, y = p.y + Math.sin(a) * 28;
      G.allies.push({ x, y, r: 10, big: false, lobo: true, t: 15 + 2 * L, cd: .3, dmg: Math.max(2, Math.round(base * (.55 + .1 * L))), w, flip: false, rise: .3 });
      burst(x, y, '#8a7ad8', 8, 100);
    }
    addText(p.x, p.y - 34, tr('¡A cazar!'), '#8a7ad8', 14); sfx(300, .6, 'sawtooth', .05, -150);
    return true;
  }
  if (k === 'Q') {   // Marca del Alfa
    const ax = p.x + Math.cos(p.aim) * 160, ay = p.y + Math.sin(p.aim) * 160;
    let e = null, bd = 1e9;
    for (const o of vivosB()) { const d = Math.hypot(o.x - ax, o.y - ay); if (d < bd && dist(o, p) < 560) { bd = d; e = o; } }
    if (!e) { addText(p.x, p.y - 26, tr('No hay nadie cerca'), '#9d95ab', 12); return false; }
    e.alfaT = G.time + 6 + L; e.alfaK = 1.5 + .05 * L;
    addText(e.x, e.y - e.r - 22, tr('¡Presa del Alfa!'), '#8a7ad8', 12); S.ondas.push({ x: e.x, y: e.y, R: 40, t: .35, max: .35, c: '#8a7ad8' });
    sfx(700, .2, 'triangle', .04, -200);
    return true;
  }
  // Cacería salvaje: tú y cada miembro de la manada golpean 3 veces a enemigos cercanos
  const cazadores = [p, ...(G.allies || []).filter(A => A.lobo)];
  S.caza = { golpes: 3, tick: 0, cazadores, dmg: Math.round(base * (.7 + .12 * L) * lv), lineas: [] };
  addText(p.x, p.y - 34, tr('¡Cacería!'), '#8a7ad8', 15); shake(6); sfx(250, .5, 'sawtooth', .06, 100);
  return true;
}
function updateColosoAlfa(dt) {
  const p = G.player, S = G.bestia; if (!S || !p) return;
  const C = S.carga;
  if (C) {   // Estampida
    C.t -= dt;
    const dx = Math.cos(C.a), dy = Math.sin(C.a);
    if (!hitsWall(p.x + dx * 12, p.y + dy * 12, p.r)) { p.x += dx * 620 * dt; p.y += dy * 620 * dt; }
    for (const e of vivosB()) {
      if (!C.presos.has(e) && dist(e, p) < e.r + p.r + 14) { C.presos.add(e); hurtEnemy(e, C.dmg, C.a, 0, { cls: true, tecnica: true, melee: true }); }
      if (C.presos.has(e) && !e.isBoss && !e.isSub) {
        const nx = p.x + dx * (p.r + e.r + 4), ny = p.y + dy * (p.r + e.r + 4);
        if (hitsWall(nx, ny, e.r)) e.pared = true; else { e.x = nx; e.y = ny; }
      }
    }
    G.parts.push({ x: p.x, y: p.y + 8, vx: 0, vy: 0, life: .3, max: .3, color: 'rgba(200,160,112,.5)', size: 8 });
    if (C.t <= 0) {
      for (const e of C.presos) { if (e.dead) continue; const t = C.stun * (e.pared ? 2.5 : 1) * (e.isBoss ? .3 : 1); e.aturdT = Math.max(e.aturdT || 0, t); e.slowT = Math.max(e.slowT || 0, t); e.slowK = e.isBoss ? .5 : .05; if (e.pared) addText(e.x, e.y - e.r - 14, tr('¡Aturdido!'), '#c8a070', 11); e.pared = false; }
      S.carga = null; shake(6); burst(p.x, p.y, '#c8a070', 12, 140, 5);
    }
  }
  for (const g of S.grietas) {   // Terremoto
    g.t += dt;
    if (g.t >= 0 && !g.hecho) {
      g.hecho = true;
      for (const e of vivosB()) if (dist(e, g) < g.R + e.r && dist(e, g) > g.R * .45 - e.r) { hurtEnemy(e, g.dmg, angTo(g, e), 220, { cls: true, tecnica: true, explosion: true }); const t = e.isBoss ? g.stun / 3 : g.stun; e.aturdT = Math.max(e.aturdT || 0, t); e.slowT = Math.max(e.slowT || 0, t); e.slowK = .1; }
      shake(5);
    }
  }
  S.grietas = S.grietas.filter(g => g.t < g.dur);
  const K = S.caza;
  if (K) {   // Cacería salvaje
    K.tick -= dt;
    if (K.tick <= 0 && K.golpes > 0) {
      K.tick = .22; K.golpes--;
      for (const c of K.cazadores) {
        if (c !== p && !(c.t > 0)) continue;
        const cerca = vivosB().filter(e => dist(e, c) < 280); if (!cerca.length) continue;
        const e = cerca[Math.floor((K.golpes * 7 + cerca.length + (c === p ? 3 : 0)) % cerca.length)];
        hurtEnemy(e, K.dmg, angTo(c, e), 160, { cls: true, tecnica: true, melee: true });
        K.lineas.push({ x1: c.x, y1: c.y, x2: e.x, y2: e.y, t: .18 });
        if (c !== p) { c.x = e.x - Math.cos(angTo(c, e)) * (e.r + 10); c.y = e.y - Math.sin(angTo(c, e)) * (e.r + 10); }
      }
      sfx(500 + K.golpes * 80, .08, 'sawtooth', .04, -300);
    }
    for (const l of K.lineas) l.t -= dt;
    K.lineas = K.lineas.filter(l => l.t > 0);
    if (K.golpes <= 0 && !K.lineas.length) S.caza = null;
  }
}
/** Piel de piedra: mitad de daño y lo devuelve a los que están cerca */
function pielDePiedra(p, d) {
  if (!(p.pielT > G.time)) return d;
  for (const e of vivosB()) if (dist(e, p) < 70 + e.r) hurtEnemy(e, p.pielD, angTo(p, e), 260, { cls: true, tecnica: true });
  burst(p.x, p.y, '#c8a070', 8, 140, 3);
  const r = d * .5; return Math.floor(r) + (Math.random() < r % 1 ? 1 : 0);
}
function drawColosoAlfa() {
  const S = G.bestia, p = G.player;
  for (const e of G.enemies) {   // presa del Alfa
    if (e.dead || !(e.alfaT > G.time)) continue;
    ctx.strokeStyle = 'rgba(138,122,216,.8)'; ctx.lineWidth = 2;
    const y = e.y - e.r - 18;
    ctx.beginPath(); for (let i = 0; i < 3; i++) { ctx.moveTo(e.x - 6 + i * 6, y - 5); ctx.lineTo(e.x - 8 + i * 6, y + 5); } ctx.stroke();
  }
  if (p && p.pielT > G.time) { ctx.strokeStyle = `rgba(200,160,112,${.45 + .2 * Math.sin(G.time * 6)})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 10, 0, TAU); ctx.stroke(); }
  if (!S) return;
  for (const g of S.grietas) {
    if (g.t < 0) continue;
    const k = g.t / g.dur;
    ctx.strokeStyle = `rgba(200,160,112,${.8 * (1 - k)})`; ctx.lineWidth = 6 * (1 - k) + 2;
    ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = i * TAU / 16, r = g.R * (1 + ((i * 37) % 7 - 3) * .02); if (i) ctx.lineTo(g.x + Math.cos(a) * r, g.y + Math.sin(a) * r); else ctx.moveTo(g.x + Math.cos(a) * r, g.y + Math.sin(a) * r); } ctx.closePath(); ctx.stroke();
  }
  if (S.caza) for (const l of S.caza.lineas) { ctx.strokeStyle = `rgba(138,122,216,${l.t / .18})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(l.x1, l.y1); ctx.lineTo(l.x2, l.y2); ctx.stroke(); }
}

/** daño que recibe la Bestia: Piel de piedra y Forma Inmutable (se adapta a quien la golpea) */
function defensaBestia(p, d, por) {
  if (!esBestia(p)) return d;
  d = pielDePiedra(p, d);
  { const r = d * (1 - PIEL_GRUESA); d = Math.floor(r) + (Math.random() < r % 1 ? 1 : 0); }   // Piel gruesa: −15 % de daño
  if (!(p.inmutT > G.time)) return d;
  const k0 = por || tr('un golpe'), k = G.golpeDist ? tr`${k0} (a distancia)` : k0, A = p.adapt[k] || (p.adapt[k] = { n: 0, lv: 0 });
  const r = d * (1 - inmRes(p)) * (1 - A.lv / ADAPT_TOPE);   // resistencia de la forma y lo ya adaptado a ese ataque (antes de este golpe)
  if (A.lv < ADAPT_TOPE && ++A.n % ADAPT_GOLPES === 0) {
    A.lv++;
    addText(p.x, p.y - 36, A.lv >= ADAPT_TOPE ? tr`¡Inmune a ${k}!` : tr`Adaptación ${A.lv}/10 · ${k}`, '#f2ecdc', 12);
    BS().ondas.push({ x: p.x, y: p.y, R: 60, t: .4, max: .4, c: '#f2ecdc' }); sfx(520 + 40 * A.lv, .15, 'triangle', .04, 300);
  }
  if (A.lv >= ADAPT_TOPE) { addText(p.x, p.y - 26, tr('Adaptado'), '#f2ecdc', 11); return 0; }
  return Math.floor(r) + (Math.random() < r % 1 ? 1 : 0);
}
// v0.78: en Forma Inmutable no usa las armas: pelea a puñetazos, mucho más fuertes y sin gastar energía.
// Combo de 3 (el tercero es un golpe pesado que empuja y aturde); el ataque cargado es un golpazo al suelo alrededor.
const aturdirI = (e, t) => { t = e.isBoss ? t / 3 : e.isSub ? t / 2 : t; e.aturdT = Math.max(e.aturdT || 0, t); e.slowT = Math.max(e.slowT || 0, t); e.slowK = e.isBoss ? .5 : .05; };
const punoBase = p => Math.max(4, bestDmg(p)) * (1.8 + .1 * (p.adaptL || 1));   // más el +30 % de la forma
function punoInmutable(p) {
  if (!esBestia(p) || !(p.inmutT > G.time)) return false;
  const w = p.slots[p.cur], base = punoBase(p);
  const n = p.punoT > G.time ? ((p.punoN || 0) + 1) % 3 : 0; p.punoN = n; p.punoT = G.time + .8;
  p.cd = n === 2 ? .45 : .28;
  p.punoAt = G.time; p.punoFila = ['reposo', 'caminar', 'herido'][n];   // qué golpe va (para una hoja de golpes, si la hay)
  if (n < 2) { golpeBestia(p, w, { a: p.aim, dmg: Math.round(base), range: 56, arc: 1.5, kb: 280, dur: .12, puno: true }); sfx(150, .06, 'square', .04, -60); noise(.05, .05, 900); }
  else {
    golpeBestia(p, w, { a: p.aim, dmg: Math.round(base * 1.8), range: 82, arc: 2.4, kb: 520, dur: .2, puno: true, alPegar: e => aturdirI(e, .6) });
    shake(5); sfx(90, .14, 'sawtooth', .06, -40); noise(.12, .07, 500);
  }
  return true;
}
function golpazoInmutable(p) {
  if (!esBestia(p) || !(p.inmutT > G.time)) return false;
  const w = p.slots[p.cur], R = 130;
  p.cd = Math.max(p.cd, .5);
  p.punoAt = G.time; p.punoFila = 'muerte';
  golpeBestia(p, w, { a: p.aim, dmg: Math.round(punoBase(p) * 3.5), range: R, kb: 600, dur: .3, spin: true, puno: true, alPegar: e => aturdirI(e, 1.2) });
  BS().ondas.push({ x: p.x, y: p.y, R, t: .45, max: .45, c: '#f2ecdc' });
  addText(p.x, p.y - 32, tr('¡Golpazo!'), '#f2ecdc', 13); shake(9); sfx(70, .3, 'sawtooth', .07, -30); noise(.25, .08, 350);
  return true;
}
/** tamaño del dibujo de la Bestia (más grande en Forma Inmutable) */
const tamBestia = p => p.inmutT > G.time ? 1.3 : 1;
function drawBestia() {
  drawColosoAlfa();
  const S = G.bestia;
  for (const e of G.enemies) {   // la presa marcada por el Olor a sangre
    if (e.dead || !(e.olorT > G.time)) continue;
    const y = e.y - e.r - 18 - Math.sin(G.time * 5) * 2, r = 7;
    ctx.fillStyle = 'rgba(212,71,75,.85)'; ctx.beginPath(); ctx.moveTo(e.x, y - r); ctx.quadraticCurveTo(e.x + r, y + 2, e.x, y + r); ctx.quadraticCurveTo(e.x - r, y + 2, e.x, y - r); ctx.fill();
    ctx.strokeStyle = 'rgba(212,71,75,.4)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 6 + Math.sin(G.time * 6) * 2, 0, TAU); ctx.stroke();
  }
  if (!S) return;
  for (const o of S.ondas) {
    const k = 1 - o.t / o.max;
    ctx.strokeStyle = o.c; ctx.globalAlpha = 1 - k; ctx.lineWidth = 4 * (1 - k) + 1;
    ctx.beginPath(); ctx.arc(o.x, o.y, o.R * (.3 + .7 * k), 0, TAU); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

export { frenesi, adaptK, golpazoInmutable, punoInmutable, BESTIA_SENDA, BS_COL, castBestia, defensaBestia, drawBestia, tamBestia, updateBestia, BESTIA_COL, bestiaK, bestiaRes, bestiaVel, drawGolpeBestia, esBestia, golpeBestia, rugido, saltoBestia, sangrar, sedDeSangre };
