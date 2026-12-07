// v0.73: las tres sendas del Asesino (subclases viento, umbra y llama), como las magias del Nigromante:
//   F la técnica principal (la de la subclase), Q y E dos extra. Todas suben con el nivel de la subclase (Nv1 a Nv5).
//   Viento (idea de Patrick): Corte divino (onda de katana que cruza la sala y crece), Corredor fantasma (corres y cortas
//           a quien pasa a tu lado; sangran 3 s), Los mil cortes (saltas entre todos los enemigos de la sala).
//   Umbra:  Clones de sombra (atacan contigo), Bomba de humo (invisible y golpes por la espalda), Marca de muerte (devuelve daño).
//   Llama:  Dragón de fuego (llamarada en cono), Kunai explosivo (se clava y explota), Anillo de llamas (te rodea).
// Se dibujan por código (sin hoja HD todavía). castMagia (26c) llama a castNinja; updateMagias / drawMagias* llaman a estas.
import { tr } from './00b-textos.js';
import { ctx } from './00-inicio.js';
import { TAU, TILE, angDiff, angTo, clamp, dist, rand } from './01-utilidades.js';
import { ANIM, animKey, drawSpr } from './02-pixel-art.js';
import { noise, sfx } from './05-audio.js';
import { REF_DPS, STAR_MUL } from './03-datos-del-juego.js';
import { G } from './07-estado.js';
import { hitsWall, roomAt, solidAt } from './08-colisiones.js';
import { addText, burst, explode, shake } from './09-efectos.js';
import { hurtEnemy } from './14-enemigos.js';
import { bestDmg } from './26-clases.js';

// nombre, recarga y descripción de las técnicas extra (Q y E); la principal (F) está en SPECS (26-clases.js)
const NINJA = {
  viento: {
    Q: { n: tr('Corredor fantasma'), cd: 12, d: tr('Corres mucho más rápido unos segundos; cada enemigo junto al que pasas recibe un corte y sangra 3 s (pierde un porcentaje de su vida). Los cortes se acumulan.') },
    E: { n: tr('Los mil cortes'), cd: 14, d: tr('Saltas entre todos los enemigos de la sala y a cada uno le haces el doble del daño de tu katana; terminas junto al último.') }
  },
  umbra: {
    Q: { n: tr('Bomba de humo'), cd: 10, d: tr('Una nube de humo: dentro eres invisible, los enemigos te pierden y tus golpes cuentan como por la espalda.') },
    E: { n: tr('Marca de muerte'), cd: 9, d: tr('Marcas a un enemigo; a los 3 s estalla y le devuelve parte de todo el daño que le hiciste.') }
  },
  llama: {
    Q: { n: tr('Kunai explosivo'), cd: 6, d: tr('Lanzas un kunai que se clava en un enemigo o en la pared y explota al momento.') },
    E: { n: tr('Anillo de llamas'), cd: 13, d: tr('Un anillo de fuego te rodea unos segundos: quema y empuja a quien lo cruza.') }
  }
};
const NJ_COL = { viento: '#d8f0ff', umbra: '#8a6ab8', llama: '#ff8a3a' };
// daño base de las técnicas (Patrick: «un poco más» que las magias): magia ×1,3, o el arma si pega más
const BASE_NINJA = REF_DPS.staff * .4 * STAR_MUL[3] * 1.15 * 1.3;
const dmgNinja = p => Math.max(BASE_NINJA, bestDmg(p));
// daño de la katana que llevas (o la mejor arma cuerpo a cuerpo que tengas)
const dmgKatana = p => { const w = p.slots[p.cur]; return w.type === 'melee' ? w.dmg : Math.max(w.dmg, ...p.slots.filter(s => s && s.type === 'melee').map(s => s.dmg)); };
const NJ = () => G.ninja || (G.ninja = { cortes: [], rastros: [], clones: [], humo: null, kunais: [], fuegos: [], llamas: [], anillo: null, mil: null });
const enemigosVivos = () => G.enemies.filter(e => !e.dead && !e.air);
const njLv = L => 1 + .2 * (L - 1);   // multiplicador de daño por nivel: ×1 (Nv1) a ×1,8 (Nv5)

// lanza la técnica k de la senda; devuelve false si no se pudo (sin coste)
function castNinja(p, k, L) {
  const m = p.spec, base = dmgNinja(p), S = NJ(), lv = njLv(L);
  if (m === 'viento') {
    if (k === 'F') {   // Corte divino: una onda sale de la katana, crece y cruza la sala atravesando a todos
      const n = L >= 5 ? 2 : 1;
      for (let i = 0; i < n; i++) S.cortes.push({ x: p.x, y: p.y - 4, a: p.aim, d: 14, v: 640, t: -i * .22, hit: new Set(), dmg: Math.round(base * 4 * lv), fin: false });
      shake(6); sfx(1600, .3, 'sawtooth', .05, -1400); noise(.25, .05, 3000);
      return true;
    }
    if (k === 'Q') {   // Corredor fantasma
      p.njVelT = 3.5 + .5 * L; p.njVelK = .45 + .05 * L;
      S.corredor = { dmg: Math.round(base * (.8 + .15 * L) * 1.1), N: 5 + L };
      burst(p.x, p.y, '#d8f0ff', 16, 180, 3); sfx(500, .3, 'sine', .05, 600);
      return true;
    }
    // E: Los mil cortes, saltando entre todos los enemigos de la sala; acaba junto al último
    const sala = roomAt(p.x, p.y), lista = [];
    let resto = enemigosVivos().filter(e => roomAt(e.x, e.y) === sala || dist(e, p) < 420), cur = p;
    while (resto.length && lista.length < 24) { resto.sort((a, b) => dist(a, cur) - dist(b, cur)); cur = resto.shift(); lista.push(cur); }
    if (!lista.length) { addText(p.x, p.y - 26, tr('No hay nadie cerca'), '#9d95ab', 12); return false; }
    S.mil = { lista, i: 0, t: 0, dmg: Math.round(Math.max(base * 1.5, 2 * dmgKatana(p)) * lv * 1.1), x0: p.x, y0: p.y };
    p.inv = Math.max(p.inv, lista.length * .08 + .4);
    sfx(900, .15, 'sawtooth', .05, -600);
    return true;
  }
  if (m === 'umbra') {
    if (k === 'F') {   // Clones de sombra: 2 (3 en Nv5) que buscan enemigos y cortan
      const n = L >= 5 ? 3 : 2, t = 6 + .5 * L;
      S.clones = S.clones.filter(c => c.t > 0).slice(-1);
      for (let i = 0; i < n; i++) { const a = p.aim + Math.PI + (i - (n - 1) / 2) * 1.1; S.clones.push({ x: p.x + Math.cos(a) * 24, y: p.y + Math.sin(a) * 24, t, max: t, cd: .3 + i * .12, flip: p.flip, dmg: Math.round(base * (.6 + .12 * L)), golpe: 0 }); }
      burst(p.x, p.y, '#3a2a50', 26, 160, 5); sfx(180, .4, 'sine', .05, -80);
      return true;
    }
    if (k === 'Q') {   // Bomba de humo en tus pies
      const t = 4 + .5 * L;
      S.humo = { x: p.x, y: p.y, R: 85 + 6 * L, t, max: t };
      burst(p.x, p.y, '#6b6480', 30, 200, 6); noise(.4, .06, 500); sfx(120, .3, 'sine', .05, -40);
      return true;
    }
    // E: Marca de muerte al enemigo más cerca de donde apuntas
    const c = { x: p.x + Math.cos(p.aim) * Math.min(260, p.aimD || 200), y: p.y + Math.sin(p.aim) * Math.min(260, p.aimD || 200) };
    const e = enemigosVivos().filter(e => dist(e, p) < 380).sort((a, b) => dist(a, c) - dist(b, c))[0];
    if (!e) { addText(p.x, p.y - 26, tr('No hay nadie cerca'), '#9d95ab', 12); return false; }
    e.mmT = 3; e.mmAcc = 0; e.mmK = .5 + .1 * L; e.mmBase = Math.round(base * 2 * lv);
    addText(e.x, e.y - e.r - 18, tr('Marcado'), '#d4474b', 12); sfx(300, .3, 'square', .04, -200);
    return true;
  }
  if (m === 'llama') {
    if (k === 'F') {   // Dragón de fuego: llamarada en cono, 4 golpes de fuego seguidos
      S.dragon = { t: 0, a: p.aim, len: 150 + 10 * L, tick: 0, n: 0, dmg: Math.round(base * (.9 + .15 * L) * 1.1), quema: Math.max(1, Math.round(base * .2 * lv)) };
      sfx(110, .8, 'sawtooth', .06, 60); noise(.8, .07, 900); shake(5);
      return true;
    }
    if (k === 'Q') {   // Kunai explosivo
      const v = 640;
      S.kunais.push({ x: p.x, y: p.y - 4, vx: Math.cos(p.aim) * v, vy: Math.sin(p.aim) * v, t: 0, pegado: null, mecha: -1, R: 70 + 5 * L, dmg: Math.round(base * (2.5 + .4 * L) * 1.1), dx: 0, dy: 0 });
      sfx(1200, .08, 'square', .03, -500);
      return true;
    }
    const t = 4 + .5 * L;   // E: Anillo de llamas
    S.anillo = { t, max: t, R: 70 + 5 * L, dmg: Math.round(base * (.6 + .1 * L) * 1.1), quema: Math.max(1, Math.round(base * .2 * lv)) };
    burst(p.x, p.y, '#ff8a3a', 30, 220, 4); sfx(160, .5, 'sawtooth', .05, 200);
    return true;
  }
  return false;
}

// quemadura y sangrado: daño cada 0,5 s
function quemar(e, t, d) { e.quemaT = Math.max(e.quemaT || 0, t); e.quemaD = Math.max(e.quemaD || 0, d); }
function updateEstados(e, dt) {
  if (e.quemaT > 0) {
    e.quemaT -= dt; e.quemaTick = (e.quemaTick || 0) - dt;
    if (e.quemaTick <= 0) { e.quemaTick = .5; hurtEnemy(e, e.quemaD, 0, 0, { explosion: true }); }
  }
  if (e.sangreT > 0) {
    e.sangreT -= dt; e.sangreTick = (e.sangreTick || 0) - dt;
    if (e.sangreTick <= 0) {   // cada corte acumulado quita 1,2 % de su vida por segundo (jefes y subjefes, la cuarta parte)
      e.sangreTick = .5;
      const d = Math.max(1, Math.round(e.max * .006 * e.sangreN * (e.isBoss || e.isSub ? .25 : 1)));
      hurtEnemy(e, d, 0, 0, { explosion: true });
    }
    if (e.sangreT <= 0) e.sangreN = 0;
  }
  if (e.mmT > 0) {
    e.mmT -= dt;
    if (e.mmT <= 0) {   // la marca estalla
      const d = Math.round(e.mmBase + (e.mmAcc || 0) * e.mmK);
      hurtEnemy(e, d, 0, 120, { cls: true, explosion: true });
      burst(e.x, e.y, '#d4474b', 24, 220, 4); shake(6); sfx(220, .35, 'sawtooth', .05, -120);
      addText(e.x, e.y - e.r - 26, tr('¡Ejecutado!'), '#d4474b', 13);
    }
  }
}

function updateNinja(dt) {
  const p = G.player;
  if (p) { p.njVelT = (p.njVelT || 0) - dt; if (p.njVelT <= 0) p.njVelK = 0; }
  for (const e of G.enemies) if (!e.dead && (e.quemaT > 0 || e.sangreT > 0 || e.mmT > 0)) updateEstados(e, dt);
  if (!G.ninja || !p) return;
  const S = G.ninja;
  // Corte divino: avanza, crece y corta lo que alcanza su frente
  for (const C of S.cortes) {
    C.t += dt; if (C.t < 0 || C.fin) continue;
    const paso = C.v * dt, dx = Math.cos(C.a), dy = Math.sin(C.a);
    C.d += paso;
    const fx = C.x + dx * C.d, fy = C.y + dy * C.d;
    if (solidAt(Math.floor(fx / TILE), Math.floor(fy / TILE)) || C.d > 900) { C.fin = true; C.finT = .25; burst(fx, fy, '#ffffff', 14, 200, 3); continue; }
    const ancho = anchoCorte(C);
    for (const e of G.enemies) {
      if (e.dead || e.air || C.hit.has(e)) continue;
      const ex = e.x - C.x, ey = e.y - C.y, a = ex * dx + ey * dy, q = Math.abs(-ex * dy + ey * dx);
      if (a > C.d - paso - e.r - 10 && a < C.d + e.r + 6 && q < ancho / 2 + e.r) {
        C.hit.add(e); hurtEnemy(e, C.dmg, C.a, 260, { cls: true, melee: true, tecnica: true });
        burst(e.x, e.y, '#ffffff', 8, 180, 3);
      }
    }
  }
  for (const C of S.cortes) if (C.fin) C.finT -= dt;
  S.cortes = S.cortes.filter(C => !C.fin || C.finT > 0);
  // Corredor fantasma: cortas a quien pasa a tu lado (cada enemigo, como mucho cada 0,45 s)
  if (S.corredor && p.njVelT > 0) {
    if (Math.random() < .5) S.rastros.push({ x: p.x, y: p.y, t: .25, max: .25, flip: p.flip, spr: p.spr });
    for (const e of G.enemies) {
      if (e.dead || e.air || dist(e, p) > e.r + p.r + 22 || (e.njCorteT || 0) > G.time) continue;
      e.njCorteT = G.time + .45;
      hurtEnemy(e, S.corredor.dmg, angTo(p, e), 120, { cls: true, melee: true, tecnica: true });
      e.sangreN = Math.min(S.corredor.N, (e.sangreN || 0) + 1); e.sangreT = 3;
      S.rastros.push({ x: e.x, y: e.y - 6, t: .3, max: .3, tajo: angTo(p, e) + Math.PI / 2 });
      sfx(1300, .05, 'sawtooth', .03, -900);
    }
  } else if (S.corredor && p.njVelT <= 0) S.corredor = null;
  for (const R of S.rastros) R.t -= dt;
  S.rastros = S.rastros.filter(R => R.t > 0);
  // Los mil cortes: un salto cada 0,08 s
  if (S.mil) {
    const M = S.mil; M.t -= dt;
    while (M && M.t <= 0 && S.mil) {
      M.t += .08;
      let e = M.lista[M.i];
      while (e && e.dead) e = M.lista[++M.i];
      if (!e) { S.mil = null; p.inv = Math.max(p.inv, .3); break; }
      const desde = { x: p.x, y: p.y }, a = angTo(desde, e), bx = e.x + Math.cos(a) * (e.r + 12), by = e.y + Math.sin(a) * (e.r + 12);
      const ok = !hitsWall(bx, by, p.r);
      if (ok) { p.x = bx; p.y = by; } else { p.x = e.x - Math.cos(a) * (e.r + 12); p.y = e.y - Math.sin(a) * (e.r + 12); }
      p.aim = a + Math.PI; p.flip = Math.cos(p.aim) < 0;
      S.rastros.push({ x: desde.x, y: desde.y, x2: p.x, y2: p.y, t: .35, max: .35, linea: true });
      hurtEnemy(e, M.dmg, a, 160, { cls: true, melee: true, tecnica: true });
      burst(e.x, e.y, '#ffffff', 6, 160, 3); sfx(1500 - M.i * 30, .05, 'sawtooth', .04, -800);
      M.i++;
      if (M.i >= M.lista.length) { S.mil = null; shake(8); p.inv = Math.max(p.inv, .4); }
    }
  }
  // clones de sombra
  for (const c of S.clones) {
    c.t -= dt; c.cd -= dt; c.golpe -= dt;
    let tgt = null, bd = 380;
    for (const e of G.enemies) if (!e.dead && !e.air) { const d = dist(c, e); if (d < bd) { bd = d; tgt = e; } }
    if (!tgt) { const a = angTo(c, p); if (dist(c, p) > 40) { c.x += Math.cos(a) * 200 * dt; c.y += Math.sin(a) * 200 * dt; } continue; }
    c.flip = tgt.x < c.x;
    if (bd > tgt.r + 18) { const a = angTo(c, tgt), nx = c.x + Math.cos(a) * 280 * dt, ny = c.y + Math.sin(a) * 280 * dt; if (!hitsWall(nx, ny, 8)) { c.x = nx; c.y = ny; } }
    else if (c.cd <= 0) {
      c.cd = .45; c.golpe = .15; c.ga = angTo(c, tgt);
      hurtEnemy(tgt, c.dmg, c.ga, 90, { cls: true, melee: true, back: true });
      sfx(900, .04, 'sawtooth', .02, -600);
    }
  }
  S.clones = S.clones.filter(c => c.t > 0);
  // humo: dentro eres invisible
  p.humoIn = false;
  if (S.humo) {
    S.humo.t -= dt;
    if (S.humo.t <= 0) S.humo = null;
    else if (dist(p, S.humo) < S.humo.R) { p.humoIn = true; p.veilT = Math.max(p.veilT || 0, .15); }
  }
  // Dragón de fuego: 4 llamaradas en cono desde donde estás
  if (S.dragon) {
    const D = S.dragon; D.t += dt; D.tick -= dt;
    if (D.tick <= 0 && D.n < 4) {
      D.tick = .2; D.n++;
      for (const e of G.enemies) {
        if (e.dead || e.air) continue;
        const d = dist(p, e);
        if (d < D.len + e.r && Math.abs(angDiff(D.a, angTo(p, e))) < .5) { hurtEnemy(e, D.dmg, D.a, 90, { cls: true, tecnica: true }); quemar(e, 2, D.quema); }
      }
      const f = rand(.4, .9) * D.len, af = D.a + rand(-.35, .35);
      S.fuegos.push({ x: p.x + Math.cos(af) * f, y: p.y + Math.sin(af) * f, t: 2.5, max: 2.5, R: 24, tick: 0, dmg: D.quema });
    }
    for (let i = 0; i < 2; i++) { const af = D.a + rand(-.45, .45), v = rand(260, 420); S.llamas.push({ x: p.x + Math.cos(D.a) * 14, y: p.y - 4 + Math.sin(D.a) * 14, vx: Math.cos(af) * v, vy: Math.sin(af) * v, t: D.len / v, max: D.len / v }); }
    if (D.t > .85) S.dragon = null;
  }
  for (const L of S.llamas) { L.t -= dt; L.x += L.vx * dt; L.y += L.vy * dt; }
  S.llamas = S.llamas.filter(L => L.t > 0);
  for (const F of S.fuegos) {
    F.t -= dt; F.tick -= dt;
    if (F.tick <= 0) { F.tick = .5; for (const e of G.enemies) if (!e.dead && !e.air && dist(e, F) < F.R + e.r) quemar(e, 1.5, F.dmg); }
  }
  S.fuegos = S.fuegos.filter(F => F.t > 0);
  // kunais: vuelan, se clavan y explotan a los 0,6 s
  for (const K of S.kunais) {
    if (K.mecha < 0) {
      K.x += K.vx * dt; K.y += K.vy * dt; K.t += dt;
      const e = G.enemies.find(e => !e.dead && !e.air && dist(e, K) < e.r + 5);
      if (e) { K.pegado = e; K.dx = K.x - e.x; K.dy = K.y - e.y; K.mecha = .6; sfx(500, .05, 'square', .03); }
      else if (hitsWall(K.x, K.y, 3) || K.t > .9) { K.mecha = .6; sfx(400, .05, 'square', .03); }
    } else {
      if (K.pegado && !K.pegado.dead) { K.x = K.pegado.x + K.dx; K.y = K.pegado.y + K.dy; }
      K.mecha -= dt;
      if (K.mecha <= 0) { K.fin = true; explode(K.x, K.y, K.R, K.dmg, true); for (const e of G.enemies) if (!e.dead && dist(e, K) < K.R + e.r) quemar(e, 2, Math.max(1, Math.round(K.dmg * .08))); }
    }
  }
  S.kunais = S.kunais.filter(K => !K.fin);
  // anillo de llamas: sigue al jugador; quien cruza el borde se quema y sale empujado
  if (S.anillo) {
    const A = S.anillo; A.t -= dt;
    if (A.t <= 0) S.anillo = null;
    else for (const e of G.enemies) {
      if (e.dead || e.air || (e.anilloT || 0) > G.time) continue;
      if (Math.abs(dist(e, p) - A.R) < e.r + 12) { e.anilloT = G.time + .4; hurtEnemy(e, A.dmg, angTo(p, e), 320, { cls: true, tecnica: true }); quemar(e, 2, A.quema); }
    }
  }
}
const anchoCorte = C => 24 + 156 * Math.min(1, C.d / 280);   // la onda crece hasta 180 px de ancho

// lo que va en el suelo (debajo de los personajes)
function drawNinjaSuelo() {
  if (!G.ninja) return;
  const S = G.ninja;
  if (S.humo) {
    const H = S.humo, al = Math.min(1, (H.max - H.t) * 4, H.t * 1.5);
    for (let i = 0; i < 9; i++) {
      const a = i * TAU / 9 + G.time * .3, r = H.R * (.45 + .1 * Math.sin(G.time * 2 + i)), R = H.R * .55;
      ctx.fillStyle = `rgba(${i % 2 ? '70,64,90' : '96,88,118'},${.26 * al})`;
      ctx.beginPath(); ctx.arc(H.x + Math.cos(a) * r, H.y + Math.sin(a) * r * .7, R, 0, TAU); ctx.fill();
    }
  }
  for (const F of S.fuegos) {
    const al = Math.min(1, F.t * 2, (F.max - F.t) * 5);
    ctx.fillStyle = `rgba(255,110,40,${.25 * al})`; ctx.beginPath(); ctx.ellipse(F.x, F.y, F.R, F.R * .6, 0, 0, TAU); ctx.fill();
    for (let i = 0; i < 3; i++) {
      const fx = F.x + Math.sin(G.time * 5 + i * 2.1 + F.x) * F.R * .5, h = 8 + 5 * Math.sin(G.time * 9 + i);
      ctx.fillStyle = `rgba(255,${150 + i * 30},60,${.8 * al})`; ctx.fillRect(fx - 2, F.y - h, 4, h);
    }
  }
  if (S.anillo) {
    const A = S.anillo, p = G.player, al = Math.min(1, (A.max - A.t) * 5, A.t * 2);
    ctx.strokeStyle = `rgba(255,120,40,${.5 * al})`; ctx.lineWidth = 10; ctx.beginPath(); ctx.ellipse(p.x, p.y + 4, A.R, A.R * .62, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = `rgba(255,220,120,${.8 * al})`; ctx.lineWidth = 2; ctx.stroke();
    for (let i = 0; i < 16; i++) {
      const a = i * TAU / 16 + G.time * 1.5, x = p.x + Math.cos(a) * A.R, y = p.y + 4 + Math.sin(a) * A.R * .62, h = 10 + 6 * Math.sin(G.time * 12 + i * 1.7);
      ctx.fillStyle = `rgba(255,${140 + (i % 3) * 40},50,${.85 * al})`; ctx.fillRect(x - 2.5, y - h, 5, h);
    }
  }
}

// lo que va por encima
function drawNinja() {
  const p = G.player;
  // marcas de muerte y sangrado sobre los enemigos
  for (const e of G.enemies) {
    if (e.dead) continue;
    if (e.mmT > 0) {
      const k = 1 - e.mmT / 3, y = e.y - e.r - 20 - Math.sin(G.time * 6) * 2, r = 8 + 2 * Math.sin(G.time * (6 + 10 * k));
      ctx.strokeStyle = `rgba(212,71,75,${.6 + .4 * k})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(e.x, y, r, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(e.x - r * .6, y - r * .6); ctx.lineTo(e.x + r * .6, y + r * .6); ctx.moveTo(e.x + r * .6, y - r * .6); ctx.lineTo(e.x - r * .6, y + r * .6); ctx.stroke();
      ctx.strokeStyle = 'rgba(212,71,75,.35)'; ctx.beginPath(); ctx.arc(e.x, y, r + 6 * (1 - k), 0, TAU * (1 - k)); ctx.stroke();
    }
    if (e.sangreT > 0 && Math.floor(G.time * 10 + e.x) % 3 === 0) {
      ctx.fillStyle = '#b0303a'; ctx.fillRect(e.x + Math.sin(G.time * 7 + e.y) * e.r * .6, e.y - 4 + (G.time * 40 + e.x) % 12, 2, 3);
    }
    if (e.quemaT > 0) {
      for (let i = 0; i < 2; i++) { const fx = e.x + Math.sin(G.time * 8 + i * 3 + e.x) * e.r * .5, h = 6 + 4 * Math.sin(G.time * 13 + i); ctx.fillStyle = i ? 'rgba(255,200,80,.85)' : 'rgba(255,110,40,.85)'; ctx.fillRect(fx - 2, e.y - e.r * .5 - h, 4, h); }
    }
  }
  if (!G.ninja || !p) return;
  const S = G.ninja;
  // rastros: sombras del corredor, tajos y las líneas de los mil cortes
  for (const R of S.rastros) {
    const k = R.t / R.max;
    if (R.linea) {
      ctx.strokeStyle = `rgba(255,255,255,${.9 * k})`; ctx.lineWidth = 3 * k + 1; ctx.beginPath(); ctx.moveTo(R.x, R.y - 6); ctx.lineTo(R.x2, R.y2 - 6); ctx.stroke();
      ctx.strokeStyle = `rgba(212,71,75,${.7 * k})`; ctx.lineWidth = 1; ctx.stroke();
    } else if (R.tajo !== undefined) {
      const L = 16 * (1.3 - k);
      ctx.strokeStyle = `rgba(255,240,240,${k})`; ctx.lineWidth = 3 * k + .5;
      ctx.beginPath(); ctx.moveTo(R.x - Math.cos(R.tajo) * L, R.y - Math.sin(R.tajo) * L); ctx.lineTo(R.x + Math.cos(R.tajo) * L, R.y + Math.sin(R.tajo) * L); ctx.stroke();
    } else if (ANIM[R.spr]) drawSpr(animKey(R.spr, 'reposo', 0), R.x, R.y - 2, 2, { flip: R.flip, tint: '#bfe4ff', alpha: .3 * k });
  }
  // clones
  for (const c of S.clones) {
    const al = Math.min(1, (c.max - c.t) * 4, c.t * 2) * .8;
    if (ANIM[p.spr]) drawSpr(animKey(p.spr, c.golpe > 0 ? 'herido' : 'reposo', G.time + c.x * .01), c.x, c.y - 2, 2, { flip: c.flip, tint: '#2a1a3c', alpha: al });
    else { ctx.fillStyle = `rgba(42,26,60,${al})`; ctx.fillRect(c.x - 6, c.y - 14, 12, 18); }
    ctx.fillStyle = `rgba(190,140,255,${al})`; ctx.fillRect(c.x + (c.flip ? -4 : 1), c.y - 10, 3, 2);
    if (c.golpe > 0) {
      const k = c.golpe / .15;
      ctx.strokeStyle = `rgba(190,140,255,${k})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(c.x, c.y - 4, 22, c.ga - 1.1 + (1 - k) * 1.2, c.ga - .1 + (1 - k) * 1.2); ctx.stroke();
    }
  }
  // Corte divino: media luna blanca con borde rojo que crece
  for (const C of S.cortes) {
    if (C.t < 0) continue;
    const dx = Math.cos(C.a), dy = Math.sin(C.a), fx = C.x + dx * C.d, fy = C.y + dy * C.d, w = anchoCorte(C), al = C.fin ? Math.max(0, C.finT / .25) : 1;
    ctx.save(); ctx.translate(fx, fy); ctx.rotate(C.a);
    for (let j = 3; j >= 0; j--) {   // estela: copias más tenues detrás
      const off = -j * 12, a2 = al * (j ? .18 * (4 - j) / 3 : 1);
      ctx.globalAlpha = a2;
      ctx.fillStyle = '#d4474b'; ctx.beginPath(); ctx.ellipse(off, 0, w * .16, w / 2, 0, -Math.PI / 2, Math.PI / 2); ctx.ellipse(off - w * .06, 0, w * .08, w / 2 * .92, 0, Math.PI / 2, -Math.PI / 2, true); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(off - 2, 0, w * .12, w / 2 * .9, 0, -Math.PI / 2, Math.PI / 2); ctx.ellipse(off - w * .07, 0, w * .05, w / 2 * .8, 0, Math.PI / 2, -Math.PI / 2, true); ctx.fill();
    }
    ctx.restore(); ctx.globalAlpha = 1;
  }
  // Dragón de fuego: lenguas de fuego
  for (const L of S.llamas) {
    const k = L.t / L.max, r = 2 + 5 * (1 - k);   // nace blanca y pequeña, crece naranja y se apaga en humo rojo
    ctx.fillStyle = k > .65 ? `rgba(255,244,190,${.9 * k})` : k > .3 ? `rgba(255,140,50,${.4 + k})` : `rgba(150,50,40,${k * 1.6})`;
    ctx.beginPath(); ctx.arc(L.x, L.y, r, 0, TAU); ctx.fill();
  }
  // kunais
  for (const K of S.kunais) {
    const a = K.mecha < 0 ? Math.atan2(K.vy, K.vx) : Math.atan2(K.dy || K.vy, K.dx || K.vx) + Math.PI;
    ctx.save(); ctx.translate(K.x, K.y); ctx.rotate(a);
    ctx.fillStyle = '#c8ccd8'; ctx.fillRect(-2, -2, 10, 4); ctx.fillStyle = '#3a3348'; ctx.fillRect(-9, -1.5, 7, 3); ctx.fillStyle = '#b0303a'; ctx.fillRect(-12, -2, 3, 4);
    ctx.restore();
    if (K.mecha >= 0) {   // mecha encendida que parpadea cada vez más rápido
      const f = Math.floor(G.time * (8 + (.6 - K.mecha) * 30)) % 2;
      ctx.fillStyle = f ? '#ffe08a' : '#ff6a2a'; ctx.beginPath(); ctx.arc(K.x, K.y - 4, 3 + f, 0, TAU); ctx.fill();
      ctx.strokeStyle = `rgba(255,120,40,${.4 * (1 - K.mecha / .6)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(K.x, K.y, K.R * (1 - K.mecha / .6), 0, TAU); ctx.stroke();
    }
  }
}

export { NINJA, NJ_COL, castNinja, drawNinja, drawNinjaSuelo, quemar, updateNinja };
