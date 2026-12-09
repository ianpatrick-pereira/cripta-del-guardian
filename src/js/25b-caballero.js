// v0.75: las tres sendas del Caballero (subclases bastion, furia y campeon), con el mismo sistema que las magias:
//   F la técnica principal (la de la subclase), Q y E dos extra; todas suben con el nivel de la subclase (Nv1 a Nv5).
//   Bastión:   Muralla de escudos (cúpula invulnerable que empuja), Embestida con escudo (arrastra y aturde), Provocar (mitad de daño y devuelve golpes)
//   Berserker: Furia sangrienta (daño, velocidad y cura al matar), Torbellino (giras golpeando todo), Salto devastador (onda al caer)
//   Campeón:   Tajo del verdugo (ejecuta a los débiles), Contraataque perfecto (guardia que responde ×5), Desafío (duelo con un enemigo)
// Va antes de 26c porque MAGIAS mezcla CABALLERO al cargar. Se dibuja por código.
import { tr } from './00b-textos.js';
import { ctx } from './00-inicio.js';
import { TAU, angDiff, angTo, dist } from './01-utilidades.js';
import { noise, sfx } from './05-audio.js';
import { REF_DPS, STAR_MUL } from './03-datos-del-juego.js';
import { G } from './07-estado.js';
import { hitsWall } from './08-colisiones.js';
import { addText, burst, shake, showBanner } from './09-efectos.js';
import { hurtEnemy } from './14-enemigos.js';
import { bestDmg } from './26-clases.js';

const CABALLERO = {
  bastion: {
    Q: { n: tr('Embestida con escudo'), cd: 7, d: tr('Cargas hacia adelante arrastrando a los que atrapas; al terminar quedan aturdidos.') },
    E: { n: tr('Provocar'), cd: 14, d: tr('Unos segundos en los que recibes la mitad del daño y cada golpe que te dan lo devuelves a los que te rodean.') }
  },
  furia: {
    Q: { n: tr('Torbellino'), cd: 8, d: tr('Giras con el arma 2 s golpeando a todo lo que te rodea mientras te mueves.') },
    E: { n: tr('Salto devastador'), cd: 10, d: tr('Saltas hasta donde apuntas y al caer sueltas una onda que daña y lanza lejos a los enemigos.') }
  },
  campeon: {
    Q: { n: tr('Contraataque perfecto'), cd: 6, d: tr('Te pones en guardia 1 s: si te golpean, no recibes daño y respondes con un golpe que hace ×5.') },
    E: { n: tr('Desafío'), cd: 12, d: tr('Retas a duelo al enemigo más cerca de donde apuntas: le haces mucho más daño y recibes menos daño hasta que uno de los dos caiga.') }
  }
};
const CB_COL = { bastion: '#8fb7d9', furia: '#d4474b', campeon: '#ffd27a' };
const BASE_CABALLERO = REF_DPS.staff * .4 * STAR_MUL[3] * 1.15 * 1.3;   // como el Asesino y la Arquera
const dmgCaballero = p => Math.max(BASE_CABALLERO, bestDmg(p));
const cbLv = L => 1 + .2 * (L - 1);
const CB = () => G.caballero || (G.caballero = { carga: null, giro: null, salto: null, tajos: [], ondas: [] });

function castCaballero(p, k, L) {
  const m = p.spec, base = dmgCaballero(p), S = CB(), lv = cbLv(L);
  if (m === 'bastion') {
    if (k === 'F') {   // Muralla de escudos: invulnerable (y las balas rebotan) y al final empuja
      const t = 2 + .25 * L;
      p.bulwarkT = t; p.inv = Math.max(p.inv, t);
      S.muralla = { t, max: t, dmg: Math.round(base * (1.5 + .3 * L)), R: 110 + 5 * L };
      sfx(300, .4, 'triangle', .06, 300); burst(p.x, p.y, '#8fb7d9', 18, 160);
      return true;
    }
    if (k === 'Q') {   // Embestida con escudo
      S.carga = { t: .35, a: p.aim, presos: new Set(), dmg: Math.round(base * (1.5 + .3 * L)), stun: 1 + .2 * L };
      p.inv = Math.max(p.inv, .45); sfx(160, .3, 'sawtooth', .05, 120);
      return true;
    }
    const t = 4 + .5 * L;   // E: Provocar
    p.provocT = t; p.provocD = Math.round(base * (1 + .2 * L));
    for (const e of G.enemies) if (!e.dead && dist(e, p) < 240) addText(e.x, e.y - e.r - 14, '!', '#d4474b', 14);
    addText(p.x, p.y - 30, tr('¡Venid a mí!'), '#8fb7d9', 13); shake(4); sfx(120, .4, 'sawtooth', .05, 40);
    return true;
  }
  if (m === 'furia') {
    if (k === 'F') {   // Furia sangrienta (usa la furia de siempre: rageT / rageMul)
      p.rageT = 5 + .5 * L; p.rageMul = 1.5 + .1 * L; p.furiaK = 0;
      addText(p.x, p.y - 30, tr('¡Furia!'), '#d4474b', 15); shake(6);
      burst(p.x, p.y, '#d4474b', 24, 200); sfx(90, .5, 'sawtooth', .06, 60);
      return true;
    }
    if (k === 'Q') { S.giro = { t: 2, tick: 0, R: 62 + 3 * L, dmg: Math.round(base * (.6 + .12 * L)), ang: 0 }; sfx(400, .3, 'sawtooth', .04, 200); return true; }
    // E: Salto devastador
    const d = Math.min(260, p.aimD || 200);
    let tx = p.x + Math.cos(p.aim) * d, ty = p.y + Math.sin(p.aim) * d, back = 0;
    while (hitsWall(tx, ty, p.r) && back < d) { back += 10; tx = p.x + Math.cos(p.aim) * (d - back); ty = p.y + Math.sin(p.aim) * (d - back); }
    S.salto = { x0: p.x, y0: p.y, x1: tx, y1: ty, t: 0, dur: .45, R: 90 + 6 * L, dmg: Math.round(base * (2.5 + .4 * L) * lv) };
    p.inv = Math.max(p.inv, .55); sfx(200, .3, 'triangle', .05, 300);
    return true;
  }
  if (m === 'campeon') {
    if (k === 'F') {   // Tajo del verdugo: arco enorme delante; ejecuta a los que tienen menos del 25 %
      const R = 95 + 5 * L, dmg = Math.round(base * (4 + .6 * L) * 1.1);
      for (const e of G.enemies) {
        if (e.dead || e.air || dist(e, p) > R + e.r || Math.abs(angDiff(p.aim, angTo(p, e))) > 1.05) continue;
        if (!e.isBoss && !e.isSub && e.hp < e.max * .25) { hurtEnemy(e, e.hp + 9999, angTo(p, e), 400, { cls: true, tecnica: true }); addText(e.x, e.y - e.r - 22, tr('¡Ejecutado!'), '#ffd27a', 12); }
        else hurtEnemy(e, e.isBoss || e.isSub ? dmg * 3 : dmg, angTo(p, e), 400, { cls: true, tecnica: true, melee: true });
      }
      S.tajos.push({ x: p.x, y: p.y, a: p.aim, R, t: .3, max: .3 });
      shake(9); sfx(1000, .3, 'sawtooth', .06, -800); noise(.2, .05, 2500);
      return true;
    }
    if (k === 'Q') { p.contraT = 1 + .05 * L; p.contraD = Math.round(base * 5 * lv); sfx(800, .1, 'triangle', .04, 400); return true; }
    // E: Desafío
    const c = { x: p.x + Math.cos(p.aim) * Math.min(300, p.aimD || 200), y: p.y + Math.sin(p.aim) * Math.min(300, p.aimD || 200) };
    const e = G.enemies.filter(e => !e.dead && !e.air && dist(e, p) < 420).sort((a, b) => dist(a, c) - dist(b, c))[0];
    if (!e) { addText(p.x, p.y - 26, tr('No hay nadie cerca'), '#9d95ab', 12); return false; }
    p.duelo = e; p.dueloK = 1.6 + .1 * L; p.dueloT = 15;
    addText(e.x, e.y - e.r - 20, tr('¡Duelo!'), '#ffd27a', 14); sfx(600, .3, 'square', .04, -200);
    return true;
  }
  return false;
}

// lo llama hurtPlayer (13-armadura) con el daño que iba a recibir: devuelve el daño nuevo, o false si se anula
function defensaCaballero(p, d) {
  if (enRey(p) && G.time - p.reyIni < 1) return false;   // v0.80: invulnerable mientras se transforma
  if (p.contraT > 0) {   // contraataque perfecto
    p.contraT = 0; p.inv = .6;
    for (const e of G.enemies) if (!e.dead && !e.air && dist(e, p) < 120 + e.r) hurtEnemy(e, p.contraD, angTo(p, e), 500, { cls: true, tecnica: true, melee: true });
    const S = CB(); S.ondas.push({ x: p.x, y: p.y, R: 120, t: .3, max: .3, c: '#ffd27a' });
    addText(p.x, p.y - 30, tr('¡Contraataque!'), '#ffd27a', 14); shake(8); sfx(1200, .2, 'sawtooth', .06, -900);
    return false;
  }
  let k = 1;
  if (p.provocT > 0) {   // provocar: mitad de daño y lo devuelve a los que están cerca
    k *= .5;
    for (const e of G.enemies) if (!e.dead && !e.air && dist(e, p) < 70 + e.r) hurtEnemy(e, p.provocD, angTo(p, e), 260, { cls: true, tecnica: true });
    burst(p.x, p.y, '#8fb7d9', 10, 160, 3);
  }
  if (p.duelo && !p.duelo.dead) k *= .7;
  if (conExcalibur(p)) k *= 1 - EXCALIBUR_RES;   // v0.80: Excalibur
  if (enRey(p)) k *= 1 - REY_RES;   // v0.80: Rey de los Caballeros
  if (k === 1) return d;
  const v = d * k;
  return Math.floor(v) + (Math.random() < v % 1 ? 1 : 0);
}

// v0.80: Excalibur en manos del Caballero: +15 % de daño en todo (classHit), −20 % de daño recibido y la Vaina de Ávalon
const EXCALIBUR_DANO = 1.15, EXCALIBUR_RES = .2;
const conExcalibur = p => p.char === 'knight' && p.slots[p.cur]?.id === 'excalibur';
// v0.80: Rey de los Caballeros (diseño de Patrick): con Excalibur en la mano, la R lo convierte en rey durante 2 min
// (se recarga 3 min después de activarlo). Más daño, resistencia, velocidad y cadencia. Hojas rey*, dibujo en 38-armadura-visual.js.
// Si suelta Excalibur, vuelve a ser Caballero.
const REY_T = 120, REY_CD = 180, REY_DANO = 1.3, REY_RES = .3, REY_VEL = .2, REY_CAD = .8;
const enRey = p => p.char === 'knight' && p.reyT > G.time;
const reyVel = p => enRey(p) ? REY_VEL : 0;
const reyCad = p => enRey(p) ? REY_CAD : 1;
/** tecla R con Excalibur: true si la usó */
function reyR(p) {
  if (!conExcalibur(p)) return false;
  if (enRey(p)) return true;
  const falta = (p.reyCdT || 0) - G.time;
  if (falta > 0) { addText(p.x, p.y - 26, tr`Rey de los Caballeros: ${Math.ceil(falta)} s`, '#9d95ab', 11); return true; }
  p.reyT = G.time + REY_T; p.reyIni = G.time; p.reyCdT = G.time + REY_CD;
  showBanner(tr('Rey de los Caballeros'), '#ffd27a', tr('2 minutos: más daño, resistencia y velocidad'));
  burst(p.x, p.y, '#ffd27a', 40, 260, 4); shake(9); sfx(260, .9, 'triangle', .07, 500); noise(.5, .05, 600);
  CB().ondas.push({ x: p.x, y: p.y, R: 110, t: .6, max: .6, c: '#ffd27a' });
  return true;
}
/** Vaina de Ávalon: una vez por sala, un golpe que iba a matar deja al Caballero con 1 de vida y 3 s invulnerable */
function vainaDeAvalon(p, d) {
  if (!conExcalibur(p) || p.vainaUsada || p.hp - d > 0) return false;
  p.vainaUsada = true; p.hp = 1; p.inv = 3;
  showBanner(tr('Vaina de Ávalon'), '#ffd27a', tr('La vaina te salva: 3 s invulnerable'));
  burst(p.x, p.y, '#ffd27a', 26, 200, 4); shake(6); sfx(880, .4, 'triangle', .06, 400);
  const S = CB(); S.ondas.push({ x: p.x, y: p.y, R: 70, t: .5, max: .5, c: '#ffd27a' });
  return true;
}

// al matar: la Furia sangrienta cura (1 cada 2 bajas; cada baja en Nv5)
function bajaCaballero(p, e, L) {
  if (p.spec === 'furia' && p.rageT > 0 && p.hp < p.maxHp && (p.furiaK = (p.furiaK || 0) + 1) % (L >= 5 ? 1 : 2) === 0) { p.hp++; addText(p.x, p.y - 22, '+1', '#d4474b'); }
  if (p.duelo === e) { p.duelo = null; addText(p.x, p.y - 30, tr('¡Duelo ganado!'), '#ffd27a', 13); burst(e.x, e.y, '#ffd27a', 20, 200, 3); }
}

function updateCaballero(dt) {
  const p = G.player;
  if (!p) return;
  p.provocT = (p.provocT || 0) - dt; p.contraT = (p.contraT || 0) - dt; p.saltoH = 0;
  if (p.reyT && (p.reyT <= G.time || !conExcalibur(p))) { p.reyT = 0; p.reyFinT = G.time; burst(p.x, p.y, '#ffd27a', 20, 160, 3); }   // v0.80: termina el Rey
  if (p.duelo) { p.dueloT -= dt; if (p.duelo.dead || p.dueloT <= 0) p.duelo = null; }
  if (!G.caballero) return;
  const S = G.caballero;
  if (S.muralla) {
    S.muralla.t -= dt;
    if (S.muralla.t <= 0) {   // al bajar la muralla, empuja a todos
      const M = S.muralla; S.muralla = null;
      for (const e of G.enemies) if (!e.dead && !e.air && dist(e, p) < M.R + e.r) hurtEnemy(e, M.dmg, angTo(p, e), 600, { cls: true, tecnica: true });
      S.ondas.push({ x: p.x, y: p.y, R: M.R, t: .35, max: .35, c: '#8fb7d9' }); shake(7); sfx(200, .3, 'square', .05, -100);
    }
  }
  if (S.carga) {
    const C = S.carga, v = 720 * dt, nx = p.x + Math.cos(C.a) * v, ny = p.y + Math.sin(C.a) * v;
    C.t -= dt;
    const choca = hitsWall(nx, ny, p.r);
    if (!choca) { p.x = nx; p.y = ny; }
    for (const e of G.enemies) {
      if (e.dead || e.air || dist(e, p) > p.r + e.r + 12) continue;
      if (!C.presos.has(e)) { C.presos.add(e); burst(e.x, e.y, '#8fb7d9', 6, 120, 3); }
    }
    for (const e of C.presos) if (!e.dead && !e.isBoss && !e.isSub) { const f = p.r + e.r + 4, ex = p.x + Math.cos(C.a) * f, ey = p.y + Math.sin(C.a) * f; if (!hitsWall(ex, ey, e.r)) { e.x = ex; e.y = ey; } }
    if (C.t <= 0 || choca) {
      for (const e of C.presos) if (!e.dead) { hurtEnemy(e, C.dmg, C.a, 300, { cls: true, tecnica: true, melee: true }); if (!e.isBoss) { e.slowT = Math.max(e.slowT || 0, C.stun); e.slowK = .05; e.aturdT = Math.max(e.aturdT || 0, C.stun); } }
      shake(choca ? 10 : 6); sfx(90, .25, 'square', .06, -40); burst(p.x + Math.cos(C.a) * 20, p.y + Math.sin(C.a) * 20, '#d8d0b8', 14, 180, 4);
      S.carga = null;
    }
  }
  if (S.giro) {
    const T = S.giro; T.t -= dt; T.tick -= dt; T.ang += dt * 22;
    if (T.tick <= 0) { T.tick = .25; for (const e of G.enemies) if (!e.dead && !e.air && dist(e, p) < T.R + e.r) hurtEnemy(e, T.dmg, angTo(p, e), 200, { cls: true, tecnica: true, melee: true }); sfx(500, .06, 'sawtooth', .03, -200); }
    if (T.t <= 0) S.giro = null;
  }
  if (S.salto) {
    const J = S.salto; J.t += dt;
    const k = Math.min(1, J.t / J.dur);
    p.x = J.x0 + (J.x1 - J.x0) * k; p.y = J.y0 + (J.y1 - J.y0) * k; p.saltoH = Math.sin(k * Math.PI) * 46;
    if (k >= 1) {
      for (const e of G.enemies) if (!e.dead && !e.air && dist(e, p) < J.R + e.r) { hurtEnemy(e, J.dmg, angTo(p, e), 650, { cls: true, tecnica: true }); if (!e.isBoss) e.slowT = Math.max(e.slowT || 0, .6); }
      S.ondas.push({ x: p.x, y: p.y, R: J.R, t: .4, max: .4, c: '#d4474b' });
      burst(p.x, p.y, '#a89a8a', 24, 220, 5); shake(12); noise(.4, .1, 400); sfx(60, .4, 'square', .07, -20);
      S.salto = null;
    }
  }
  for (const T of S.tajos) T.t -= dt;
  S.tajos = S.tajos.filter(T => T.t > 0);
  for (const O of S.ondas) O.t -= dt;
  S.ondas = S.ondas.filter(O => O.t > 0);
}

function drawCaballeroSuelo() {
  const p = G.player;
  if (!p) return;
  if (p.provocT > 0) {   // aura de provocar
    const al = Math.min(1, p.provocT * 2);
    ctx.strokeStyle = `rgba(143,183,217,${(.4 + .2 * Math.sin(G.time * 10)) * al})`; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 4, 34, 21, 0, 0, TAU); ctx.stroke();
  }
  if (G.caballero && G.caballero.salto) {   // sombra en el suelo donde vas a caer
    const J = G.caballero.salto;
    ctx.strokeStyle = 'rgba(212,71,75,.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(J.x1, J.y1 + 4, J.R, J.R * .62, 0, 0, TAU); ctx.stroke();
  }
  if (!G.caballero) return;
  for (const O of G.caballero.ondas) {
    const k = 1 - O.t / O.max;
    ctx.globalAlpha = 1 - k; ctx.strokeStyle = O.c; ctx.lineWidth = 6 * (1 - k) + 1;
    ctx.beginPath(); ctx.ellipse(O.x, O.y + 4, O.R * (.3 + .7 * k), O.R * (.3 + .7 * k) * .62, 0, 0, TAU); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawCaballero() {
  const p = G.player;
  if (!p) return;
  // duelo: cadena dorada entre los dos y espadas cruzadas sobre el rival
  if (p.duelo && !p.duelo.dead) {
    const e = p.duelo, n = Math.max(2, Math.floor(dist(p, e) / 14));
    for (let i = 1; i < n; i++) { const k = i / n, x = p.x + (e.x - p.x) * k, y = p.y - 6 + (e.y - p.y) * k + Math.sin(k * Math.PI) * 6; ctx.fillStyle = i % 2 ? 'rgba(255,210,122,.55)' : 'rgba(200,150,60,.55)'; ctx.fillRect(x - 2, y - 2, 4, 4); }
    const y = e.y - e.r - 22 - Math.sin(G.time * 4) * 2;
    ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(e.x - 7, y - 7); ctx.lineTo(e.x + 7, y + 7); ctx.moveTo(e.x + 7, y - 7); ctx.lineTo(e.x - 7, y + 7); ctx.stroke();
  }
  if (p.contraT > 0) {   // en guardia: destello blanco que late
    ctx.strokeStyle = `rgba(255,248,224,${.5 + .4 * Math.sin(G.time * 30)})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y - 6, 24, p.aim - 1, p.aim + 1); ctx.stroke();
    ctx.beginPath(); ctx.arc(p.x, p.y - 6, 28, p.aim - .7, p.aim + .7); ctx.stroke();
  }
  if (!G.caballero) return;
  const S = G.caballero;
  if (S.muralla) {   // cúpula de escudos que gira
    const M = S.muralla, al = Math.min(1, (M.max - M.t) * 6, M.t * 4);
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8 + G.time * 1.5, x = p.x + Math.cos(a) * 30, y = p.y - 6 + Math.sin(a) * 20;
      ctx.globalAlpha = al * (Math.sin(a) > 0 ? 1 : .55);
      ctx.fillStyle = '#5a7090'; ctx.fillRect(x - 6, y - 8, 12, 15); ctx.fillStyle = '#8fb7d9'; ctx.fillRect(x - 4, y - 6, 8, 11); ctx.fillStyle = '#d8e8f8'; ctx.fillRect(x - 1, y - 5, 2, 9);
    }
    ctx.globalAlpha = 1;
  }
  if (S.carga) {   // estela de la embestida
    const C = S.carga;
    for (let i = 1; i <= 3; i++) { ctx.fillStyle = `rgba(143,183,217,${.35 / i})`; ctx.beginPath(); ctx.arc(p.x - Math.cos(C.a) * i * 12, p.y - 4 - Math.sin(C.a) * i * 12, 12 - i * 2, 0, TAU); ctx.fill(); }
    ctx.strokeStyle = '#d8e8f8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x, p.y - 4, 20, C.a - .8, C.a + .8); ctx.stroke();
  }
  if (S.giro) {   // torbellino: arcos que giran
    const T = S.giro, al = Math.min(1, T.t * 3);
    for (let i = 0; i < 3; i++) {
      const a = T.ang + i * TAU / 3;
      ctx.strokeStyle = `rgba(236,228,207,${.75 * al})`; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(p.x, p.y - 2, T.R * .85, T.R * .55, 0, a, a + 1.3); ctx.stroke();
      ctx.strokeStyle = `rgba(212,71,75,${.6 * al})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(p.x, p.y - 2, T.R * .95, T.R * .6, 0, a, a + 1); ctx.stroke();
    }
  }
  for (const T of S.tajos) {   // tajo del verdugo: media luna dorada enorme
    const k = 1 - T.t / T.max, R = T.R * (.6 + .4 * k);
    ctx.globalAlpha = 1 - k * .8;
    ctx.fillStyle = 'rgba(255,210,122,.35)'; ctx.beginPath(); ctx.moveTo(T.x, T.y - 4); ctx.arc(T.x, T.y - 4, R, T.a - 1.05, T.a + 1.05); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#fff8e0'; ctx.lineWidth = 6 * (1 - k) + 2; ctx.beginPath(); ctx.arc(T.x, T.y - 4, R, T.a - 1.05 + k * .3, T.a + 1.05 - k * .3); ctx.stroke();
    ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(T.x, T.y - 4, R - 8, T.a - .9, T.a + .9); ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

export { EXCALIBUR_DANO, REY_DANO, conExcalibur, enRey, reyCad, reyR, reyVel, vainaDeAvalon, CABALLERO, CB_COL, bajaCaballero, castCaballero, defensaCaballero, drawCaballero, drawCaballeroSuelo, updateCaballero };
