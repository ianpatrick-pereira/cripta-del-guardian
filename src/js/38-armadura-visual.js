// ================= Armadura: el personaje cambia de color y brilla según las estrellas =================
import { drawSilencio, veloCongelado } from './26f-silencio.js';
import { drawPluma, drawPlumaSuelo, enEscritura } from './26g-pluma.js';
import { drawGolond, enBandada } from './26d-golondrinas.js';
import { tr } from './00b-textos.js';
import { $, ctx, cv } from './00-inicio.js';
import { GRID, TAU, TILE, angTo, clamp, rand } from './01-utilidades.js';
import { BOSS_DEFS, BOSS_MOVES, ENEMIES, ROOM_OBJ, SUB_DEFS, SUB_MOVES } from './01a-registro.js';
import { ANIM, MAPS, SPR, SPR_DEFS, animKey, drawSpr, fxLuz, luzSuelo, mobKey, sombraSuelo, walkFrame, walkKey } from './02-pixel-art.js';
// efectos que están pegados al suelo: se dibujan con borde suave y aparecen extendiéndose
const SUELO = new Set(['a_charco', 'g_runas', 'v_vortice', 'g_impacto', 'os_circulo']);
// punto de luz redondo y difuso de un color (se guarda uno por color)
const PUNTOS = {};
function puntoLuz(col) {
  if (PUNTOS[col]) return PUNTOS[col];
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
  const r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, '#ffffff'); r.addColorStop(.25, col); r.addColorStop(1, col + '00');
  g.fillStyle = r; g.fillRect(0, 0, 32, 32);
  return (PUNTOS[col] = c);
}
// efecto de ataque con hoja (v0.64): «pre» segundos en bucle de reposo y luego el golpe una vez
// v0.65: Hilos de Muerte de la Reina: un hilo de seda fino que tiembla como aviso y, al cortar, brilla blanco y rojo
function drawHilo(b) {
  const ex = b.x + Math.cos(b.a) * b.largo, ey = b.y + Math.sin(b.a) * b.largo, nx = -Math.sin(b.a), ny = Math.cos(b.a);
  ctx.save();
  if (!b.on) {
    const tiembla = Math.sin(G.time * 40) * (1 - b.k) * 1.5;
    ctx.strokeStyle = `rgba(232,232,216,${.25 + .55 * b.k})`; ctx.lineWidth = 1 + b.k * 1.5;
    ctx.beginPath(); ctx.moveTo(b.x + nx * tiembla, b.y + ny * tiembla); ctx.lineTo(ex - nx * tiembla, ey - ny * tiembla); ctx.stroke();
    if (b.k > .6) { ctx.fillStyle = 'rgba(232,240,255,.8)'; for (let i = 1; i < 12; i++) { const q = i / 12 + (G.time * .05) % (1 / 12); ctx.fillRect(b.x + (ex - b.x) * q - 1, b.y + (ey - b.y) * q - 1, 2, 2); } }   // gotas de rocío
  } else {
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(255,60,70,.45)'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.strokeStyle = '#fff4f0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(ex, ey); ctx.stroke();
  }
  ctx.restore();
}
// v0.65: Mirada Ardiente del Devorador: el rayo es un trozo de la hoja d_rayo repetido a lo largo (cada trozo mide 96)
function drawRayo(b) {
  const L = 96, n = 10, c = Math.cos(b.a), s = Math.sin(b.a);
  let key, o = { rot: b.a };
  if (!b.on) { key = 'd_rayo~reposo~' + Math.min(3, Math.floor((b.k || 0) * 4)); o = { rot: b.a, alpha: .55 + .45 * Math.abs(Math.sin(G.time * 20)) }; }
  else key = 'd_rayo~muerte~' + ((b.fin ?? 1) < .15 ? 2 : Math.floor(G.time * 12) % 2);
  if (b.on) { o.luz = .35; luzSuelo(b.x + c * 200, b.y + s * 200, 220, '255,40,40', .18); }
  for (let i = 0; i < n; i++) drawSpr(key, b.x + c * (L * i + L / 2 + 10), b.y + s * (L * i + L / 2 + 10), 6, o);
}
function drawFxPart(pt) {
  const el = pt.max - pt.life, pre = pt.pre || 0;
  const L = fxLuz(pt.fx), a = Math.min(1, pt.life / .15), suelo = SUELO.has(pt.fx);
  if (L && L[2]) luzSuelo(pt.x, pt.y + (suelo || BAJO.has(pt.fx) ? 0 : 14), pt.s * 14, L[0], L[2] * .35 * a);
  // aparece creciendo un poco en vez de saltar a su tamaño
  const crece = Math.min(1, .7 + el * 3);
  drawSpr(el < pre ? animKey(pt.fx, 'reposo', el) : animKey(pt.fx, 'muerte', el - pre, true), pt.x, pt.y, pt.s * crece, { alpha: a, luz: L ? L[1] : 0, suave: suelo, rot: pt.rot || 0 });
}
// marcas que quedan en el suelo: se pintan antes que los personajes
const HUEVO = new Set(['toxic', 'mini']);
const BAJO = new Set(['g_onda', 'g_estela', 'g_crater', 'g_runas', 'g_impacto', 'a_charco', 't_grieta', 'v_vortice', 'l_salpicon', 'l_charco', 'r_impacto', 'r_anillo', 'd_ola', 'd_portal', 'm_mazazo']);
// colores de chispa que brillan (fuego, magia, rayos)
const CHISPA = new Set(['#ffd27a', '#ff8a3a', '#e8402a', '#ff6a2a', '#ffb347', '#c77dff', '#d6a6ff', '#9be0ff', '#e8f8ff', '#9bff7a']);
import { BOSSES, CHARS, FLOORS, RARITY, RELICS, SKINS, weaponStats } from './03-datos-del-juego.js';
import { SAVE } from './04-guardado.js';
import { musicTick } from './05-audio.js';
import { G, paused, rc, started } from './07-estado.js';
import { cssSize, touch } from './10-entrada.js';
import { maxEnergy } from './11-jugador.js';
import { drawStyles, elAbName } from './12-armas-con-estilo-propio.js';
import { ARMOR, armorDesc, armorSh, drawArmor } from './13-armadura.js';
import { SYNERGIES } from './18-sinergias.js';
import { drawGuide } from './21b-guia.js';
import { drawPet } from './19-companeros.js';
import { ELEMS, EL_ORDER, drawCrystal, drawElemental, drawFlamer, drawTotem } from './23-elementos.js';
import { drawBoulders, drawPillar, drawPuddles } from './23b-poderes-elementales.js';
import { auraJefe, cuadroJefe, hojaJefe, poseJefe } from './37b-poses-del-jefe.js';
import { drawCorte, drawCorteGiro, drawEmbestida, drawEmpujon, drawEspada, drawPua, espadaEnMano, espadaKey, golpeCuadro, guadEspejo } from './37c-espada-hd.js';
import { drawOlaHD, drawRocaHD, drawVientoHD } from './37d-poderes-hd.js';
import { arcoEnMano, arcoKey, drawArco, drawFlecha, tiroCuadro } from './37e-arco-hd.js';
import { drawHoz, kusaCuadro, kusaKey, kusaMano } from './37f-kusarigama-hd.js';
import { baculoKey, baculoMano, drawBaculo, drawBarreraHD, drawCorazonGris } from './37g-baculo-hd.js';
import { drawGolpeBestia, tamBestia } from './25c-bestia.js';
import { drawAgujeros } from './37h-vacio.js';
import { drawOndas, empuje, escalaTexto, estelaProy, pulidoJugador } from './37i-pulido.js';
import { drawMagiasSuelo, hudMagias } from './26c-magias.js';
import { drawZonasAire, drawZonasSuelo } from './16b-zonas-de-jefe.js';
import { SPECS, SUB_T, SUB_UNLOCK, classRes, subLv } from './26-clases.js';
import { PACTS, pact } from './27-pactos-de-piso.js';
import { dareText } from './28-desafios-dentro-del-piso.js';
import { drawCheatForm, drawCheatRoom, gamEase, gamTick } from './30-sala-de-apuestas.js';
import { dailyScore } from './31-reto-diario.js';
import { update } from './33-bucle.js';
import { iconCanvas } from './31b-iconos.js';
import { QL, dpr, drawElemRooms, gfxLevel, perfEma, resize, setPerfEma, setQL, setSlowT, setZoom, slowT,
  zoom } from './34-dibujo.js';
import { drawDecor, drawMotesFlat, drawMotesGlow, hexA, tickMotes } from './35-ambiente.js';
import { drawLavaSea, drawLavaSteam, drawLighting, drawShadow, drawTiles } from './36-mar-de-lava.js';
import { STAR_COL, WREACT, drawVfx, haloSpr, setWREACT, swingTrail, weaponDeco } from './37-armas-visual.js';
// colores de src/sprites/<clase>.png que se tiñen con el color de la armadura (si cambias esos colores en el PNG, cámbialos aquí).
// El caballero (v0.62, dibujo de la IA) tiene 5 tonos de acero, de oscuro a claro: se tiñen con una escala hecha con los 2 colores.
const ARMOR_PARTS = { knight: ['#4a4c58', '#5f6973', '#7d8a92', '#9aa7ab', '#c9ccca'], archer: ['#242623', '#2f2f2b', '#393833', '#41413c', '#4b4b45', '#5b594a', '#686755'], rogue: ['#1c161f', '#221b25', '#27202b', '#2c2431', '#312936', '#372d3b', '#3c3242', '#433950'], necro: ['#301a2a', '#391e2f', '#432236', '#4b263b', '#532940', '#5f2d45', '#69314b'], beast: ['#2d1b19', '#361f1d', '#3e2421', '#472825', '#4f2d29', '#57322d', '#5f3730', '#683c34', '#714138', '#7b463c', '#844d40', '#905646'] };
const ARMOR_COLS = [['#7e7c8a', '#a6a4b0'], ['#3f8a4a', '#6cc46a'], ['#2f6ab0', '#5aa4e8'], ['#7a42b8', '#bb7cf0'], ['#c08020', '#ffc850']];
// colores de detalle que cambia cada aspecto (penacho y hombreras, cinturón y botas, ojos y bufanda).
// Arquera (v0.68): la armadura tiñe la capa (7 tonos) y el aspecto, el cuero.
// Asesino (v0.69): la armadura tiñe el traje (8 tonos, las sombras más negras no) y el aspecto, la cinta roja (4 tonos).
// Caballero: penacho y capa; el 3.º y 4.º (sus sombras) se oscurecen solos a partir de los 2 colores del aspecto.
const SKIN_PARTS = { knight: ['#b8393e', '#36446a', '#7a262d', '#2a2a36'], archer: ['#633f35', '#774d3f', '#865d4a', '#956b53'], rogue: ['#b01e29', '#6d1020', '#8c1824', '#3c0e16'], necro: ['#2e094a', '#560d86', '#811ab9', '#af32df'], beast: ['#941008'] };
// Nigromante (v0.70): la armadura tiñe la túnica (7 tonos) y el aspecto, el brillo de los ojos (4 tonos).
// mezcla dos colores #rrggbb (t = 0 da a, t = 1 da b)
const mixHex = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.substr(i, 2), 16) * (1 - t) + parseInt(b.substr(i, 2), 16) * t).toString(16).padStart(2, '0')).join('');
// si el dibujo tiene más tonos que colores trae el aspecto o la armadura, se completan los que faltan
function fillCols(to, n, ramp) {
  if (to.length >= n) return to;
  if (!ramp) return [...to, ...to.map(c => mixHex(c, '#000000', .38))].slice(0, n);
  const stops = [mixHex(to[0], '#000000', .45), mixHex(to[0], '#000000', .2), to[0], to[1], mixHex(to[1], '#ffffff', .4)];
  return Array.from({ length: n }, (_, i) => stops[Math.round(i * (stops.length - 1) / (n - 1))]);
}
// por cada aspecto (y sin aspecto) se crean el dibujo base (clase_Saspecto) y uno por armadura (…_A1 a _A5);
// si la clase tiene hoja de animación, lo mismo para cada cuadro (knight~caminar~2_S…_A…)
function buildArmorSprites() {
  for (const ch of Object.keys(ARMOR_PARTS)) {
    // v0.68: las hojas de ataque de la Arquera y del Asesino usan los mismos colores que su dibujo, así que también se tiñe
    const atq = ['_atq', '_nova'].flatMap(suf => ANIM[ch + suf] && ch !== 'knight' ? Object.values(ANIM[ch + suf]).flatMap(a => a.cuadros) : []);
    const cuadros = [ch, ...Object.values(ANIM[ch] || {}).flatMap(a => a.cuadros), ...atq];
    for (const fk of cuadros) {
      const [mapName, pal] = SPR_DEFS[fk], rows = MAPS[mapName], h = rows.length, wd = rows[0].length, k = SPR[fk].k;
      const swap = (P, from, to, ramp) => { to = fillCols(to, from.length, ramp); for (const c in P) { const i = from.indexOf(P[c].toLowerCase()); if (i >= 0) P[c] = to[i]; } return P; };
      for (const sk of ['', ...Object.keys(SKINS)]) {
        const base = sk ? swap({ ...pal }, SKIN_PARTS[ch], SKINS[sk].cols, false) : pal, key = fk + (sk ? '_S' + sk : '');
        for (let s = 0; s <= 5; s++) {
          if (s === 0 && !sk) continue;   // el dibujo base sin aspecto ya existe
          const P = s ? swap({ ...base }, ARMOR_PARTS[ch], ARMOR_COLS[s - 1], true) : base;
          const mk = white => {
            const c = document.createElement('canvas'); c.width = wd; c.height = h; const g = c.getContext('2d');
            for (let y = 0; y < h; y++) for (let x = 0; x < wd; x++) { const q = rows[y][x]; if (q === '.' || !P[q]) continue; g.fillStyle = white ? '#fff' : P[q]; g.fillRect(x, y, 1, 1); }
            return c;
          };
          SPR[key + (s ? '_A' + s : '')] = { n: mk(false), w: mk(true), wd, ht: h, k };
        }
      }
    }
  }
}
buildArmorSprites();
function armorAura(p) {
  const s = p.armor; if (!s || s < 2) return;
  const c = ARMOR_COLS[s - 1][1], t = G.time;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = (.18 + .08 * s) * (.8 + .2 * Math.sin(t * 3));
  const R = 16 + s * 3; ctx.drawImage(haloSpr(c), p.x - R, p.y - R - 2, R * 2, R * 2);
  ctx.restore();
  if (s >= 4 && Math.random() < (s === 5 ? .25 : .1)) G.parts.push({ x: p.x + rand(-12, 12), y: p.y + rand(-4, 12), vx: rand(-8, 8), vy: rand(-55, -30), life: .7, max: .7, color: s === 5 ? '#ffe8a0' : c, size: 2 });
}

// habilidades: Baluarte (cúpula dorada hexagonal) y Sombra (humo y ecos)
function drawAbilityFx(p) {
  const t = G.time;
  if (p.bulwarkT > 0 && !drawBarreraHD(p, Math.min(1, p.bulwarkT / .3))) {   // v0.70: la barrera del Tomo tiene dibujo HD
    const k = Math.min(1, p.bulwarkT / .3), R = 26;
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.fillStyle = `rgba(255,200,90,${.12 * k})`; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    for (const [rr, sp, al] of [[R, .8, .85], [R - 6, -1.3, .5]]) {
      ctx.strokeStyle = `rgba(255,214,122,${al * k * (.75 + .25 * Math.sin(t * 10))})`; ctx.lineWidth = 2; ctx.beginPath();
      for (let j = 0; j <= 6; j++) { const a = t * sp + j * TAU / 6; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.stroke();
    }
    for (let j = 0; j < 6; j++) { const a = t * .8 + j * TAU / 6; ctx.fillStyle = `rgba(255,240,190,${k})`; ctx.fillRect(Math.cos(a) * R - 1.5, Math.sin(a) * R - 1.5, 3, 3); }
    ctx.restore();
  }
  if (p.shadowT > 0) {
    // ecos del personaje que quedan atrás y humo morado
    const H = p.ghosts || (p.ghosts = []);
    if (!H.length || t - H[H.length - 1].t > .06) { H.push({ x: p.x, y: p.y, t, f: p.flip }); if (H.length > 5) H.shift(); }
    for (const g of H) { const a = Math.max(0, .3 - (t - g.t) * .9); if (a > 0) drawSpr(p.spr, g.x, g.y - 2, 2, { flip: g.f, alpha: a, white: false }); }
    if (Math.random() < .5) G.parts.push({ x: p.x + rand(-10, 10), y: p.y + rand(-6, 12), vx: rand(-10, 10), vy: rand(-30, -10), life: .7, max: .7, color: Math.random() < .5 ? '#3a1a5a' : '#7a4ab0', size: 4 });
  } else if (p.ghosts && p.ghosts.length) p.ghosts.length = 0;
}

// v0.69: arma tirada en el suelo o en la tienda: todas del mismo tamaño a la vista, sin importar cómo se sostienen.
// Se mide lo que ocupa el dibujo de verdad (sin el borde vacío del cuadro) y se escala para que lo más largo mida «largo».
const CAJA = {};
function cajaDibujo(key) {
  if (CAJA[key]) return CAJA[key];
  const sp = SPR[key]; if (!sp) return null;
  const d = sp.n.getContext('2d').getImageData(0, 0, sp.wd, sp.ht).data;
  let x0 = sp.wd, y0 = sp.ht, x1 = -1, y1 = -1;
  for (let y = 0; y < sp.ht; y++) for (let x = 0; x < sp.wd; x++) if (d[(y * sp.wd + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < 0) return null;
  return (CAJA[key] = { cx: (x0 + x1 + 1) / 2 - sp.wd / 2, cy: (y0 + y1 + 1) / 2 - sp.ht / 2, w: x1 - x0 + 1, h: y1 - y0 + 1, k: sp.k });
}
/** dibuja el arma centrada en (x, y); las largas van inclinadas. largo: tamaño en el mundo de lo más largo del arma */
function drawWeaponSuelo(w, x, y, largo = 30) {
  const key = espadaKey(w) || arcoKey(w) || kusaKey(w) || baculoKey(w) || iconoBestia(w), c = key && cajaDibujo(key);
  if (!c) { drawWeapon(w, x - 10, y, -.6); return; }
  const larga = Math.max(c.w, c.h) > 1.6 * Math.min(c.w, c.h);
  const tam = larga ? largo : largo * .75, s = tam / (Math.max(c.w, c.h) * c.k), rot = larga ? (c.h > c.w ? .6 : -.6) : 0;
  const ox = c.cx * c.k * s, oy = c.cy * c.k * s;
  drawSpr(key, x - (ox * Math.cos(rot) - oy * Math.sin(rot)), y - (ox * Math.sin(rot) + oy * Math.cos(rot)), s, { rot });
}
function drawWeapon(w, x, y, a, scale = 1) {
  // v0.66: espadas con dibujo HD (37c-espada-hd.js): la estrella o el elemento ya vienen en el dibujo
  const ek = espadaKey(w); if (ek) { drawEspada(ek, x, y, a, scale); return; }
  const ak = arcoKey(w); if (ak) { drawArco(ak, x, y, a, scale); return; }   // v0.68: arco HD
  const kk = kusaKey(w); if (kk) { drawHoz(kk, x, y, .6 * scale, a); return; }   // v0.69: hoz del kusarigama HD
  const bk = baculoKey(w); if (bk) { drawBaculo(bk, x, y, a, scale); return; }   // v0.70: báculo HD del Nigromante
  const ib = iconoBestia(w); if (ib) { drawSpr(ib, x + 13 * scale, y, 1.7 * scale); return; }   // v0.79: armas de la Bestia (su cuerpo)
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(scale, scale);
  const c = w.tint || RARITY[w.rarity].c;
  const shape = w.shape || (w.type === 'bow' ? 'bow' : 'sword');
  const wood = '#6b4a2a';
  if (shape === 'sword' || shape === 'dagger' || shape === 'great') {
    const len = shape === 'great' ? 34 : shape === 'dagger' ? 18 : 26;
    ctx.fillStyle = '#5a3f2a'; ctx.fillRect(-2, -2, 9, 4);
    ctx.fillStyle = '#8c8a96'; ctx.fillRect(6, -5, 3, 10);
    ctx.fillStyle = c; ctx.fillRect(9, -2, len, 4); ctx.fillRect(9 + len, -1, 3, 2);
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(9, -2, len, 1);
  } else if (shape === 'spear') {
    ctx.fillStyle = wood; ctx.fillRect(-6, -1.5, 40, 3);
    ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(34, -4); ctx.lineTo(46, 0); ctx.lineTo(34, 4); ctx.fill();
  } else if (shape === 'hammer') {
    ctx.fillStyle = wood; ctx.fillRect(-2, -2, 24, 4);
    ctx.fillStyle = c; ctx.fillRect(20, -8, 10, 16);
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(20, 4, 10, 4);
  } else if (shape === 'scythe') {
    ctx.fillStyle = wood; ctx.fillRect(-4, -2, 36, 4);
    ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(30, -2); ctx.lineTo(24, -20); ctx.lineTo(44, -12); ctx.lineTo(34, -6); ctx.fill();
  } else if (shape === 'staff') {
    // bastón grande con gema elemental
    ctx.fillStyle = wood; ctx.fillRect(-10, -2, 46, 4);
    ctx.fillStyle = '#4a3624'; ctx.fillRect(30, -5, 4, 10);
    ctx.fillStyle = w.gem; ctx.beginPath(); ctx.moveTo(41, -9); ctx.lineTo(47, 0); ctx.lineTo(41, 9); ctx.lineTo(35, 0); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.65)'; ctx.fillRect(39, -5, 2, 4);
    ctx.strokeStyle = c; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(41, 0, 11, 0, TAU); ctx.stroke();
    if (w.el) { ctx.strokeStyle = ELEMS[w.el].c; ctx.globalAlpha = .5 + .3 * Math.sin(G ? G.time * 6 : 0); ctx.beginPath(); ctx.arc(41, 0, 14, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
  } else if (shape === 'boomer') {
    ctx.fillStyle = '#7a5434'; ctx.beginPath(); ctx.moveTo(2, -13); ctx.lineTo(16, 0); ctx.lineTo(2, 13); ctx.lineTo(7, 0); ctx.fill();
    ctx.fillStyle = c; ctx.fillRect(12, -2, 4, 4);
  } else if (shape === 'whip') {
    ctx.fillStyle = wood; ctx.fillRect(-2, -2, 12, 4);
    ctx.strokeStyle = c; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(16, 0, 4 + i * 2.5, -2.2 + i, 2.2 + i); ctx.stroke(); }
  } else if (shape === 'shield') {
    // escudo visto desde arriba: placa ovalada delante del personaje con tachón y púas hacia fuera
    ctx.fillStyle = '#d8e0ff';
    for (const [sy, bx] of [[-9, 12], [0, 14], [9, 12]]) { ctx.beginPath(); ctx.moveTo(bx, sy - 3); ctx.lineTo(bx + (sy ? 8 : 10), sy); ctx.lineTo(bx, sy + 3); ctx.fill(); }
    ctx.fillStyle = '#2e2a3c'; ctx.beginPath(); ctx.ellipse(8, 0, 7, 17, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(8.5, 0, 5, 14.5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(6.5, 0, 2.5, 12, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(8.5, 0, 5, 14.5, 0, -1.3, 1.3); ctx.stroke();
    ctx.fillStyle = '#c9c4d4'; ctx.beginPath(); ctx.arc(10, 0, 3, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(10, -1.5, 1.5, 1.5);
  } else if (shape === 'musket') {
    ctx.fillStyle = '#5a3f2a'; ctx.fillRect(-6, -3, 16, 6); ctx.fillRect(-8, -1, 4, 6);
    ctx.fillStyle = '#8c8a96'; ctx.fillRect(10, -2, 30, 3);
    ctx.fillStyle = c; ctx.fillRect(8, -3, 3, 6); ctx.fillRect(38, -3, 2, 2);
  } else if (shape === 'sickle') {
    ctx.fillStyle = wood; ctx.fillRect(-2, -2, 14, 4);
    ctx.strokeStyle = c; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(14, -6, 10, -1.6, 1.2); ctx.stroke();
  } else if (shape === 'book') {
    ctx.fillStyle = '#3a2a24'; ctx.fillRect(2, -9, 18, 18);
    ctx.fillStyle = c; ctx.fillRect(4, -7, 14, 14);
    ctx.fillStyle = '#ece4cf'; ctx.fillRect(9, -5, 4, 10); ctx.fillRect(7, -3, 8, 2); ctx.fillRect(7, 2, 8, 2);
  } else if (shape === 'rod') {
    ctx.fillStyle = '#5a5468'; ctx.fillRect(-6, -2, 34, 4);
    ctx.fillStyle = w.gem + '55'; ctx.beginPath(); ctx.arc(32, 0, 10, 0, TAU); ctx.fill();
    ctx.fillStyle = w.gem; ctx.beginPath(); ctx.arc(32, 0, 5, 0, TAU); ctx.fill();
    ctx.strokeStyle = c; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(32, 0, 8, 0, TAU); ctx.stroke();
  } else if (shape === 'kunai') {
    ctx.fillStyle = '#3a3348'; ctx.fillRect(-2, -1.5, 10, 3); ctx.strokeStyle = '#8c8a96'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(-4, 0, 2.5, 0, TAU); ctx.stroke();
    ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(8, -3.5); ctx.lineTo(20, 0); ctx.lineTo(8, 3.5); ctx.fill();
  } else if (shape === 'katar') {
    ctx.fillStyle = '#5a3f2a'; ctx.fillRect(-2, -6, 3, 12); ctx.fillStyle = '#8c8a96'; ctx.fillRect(-2, -6, 10, 2); ctx.fillRect(-2, 4, 10, 2);
    ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(8, -5); ctx.lineTo(26, 0); ctx.lineTo(8, 5); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(8, -1, 14, 1);
  } else if (shape === 'twin') {
    for (const oy of [-5, 5]) { ctx.fillStyle = '#5a3f2a'; ctx.fillRect(-2, oy - 1.5, 7, 3); ctx.fillStyle = c; ctx.fillRect(5, oy - 1.5, 15, 3); ctx.fillRect(20, oy - 1, 2, 2); }
  } else if (shape === 'claws') {
    ctx.fillStyle = '#3a3348'; ctx.fillRect(-2, -6, 8, 12);
    ctx.strokeStyle = c; ctx.lineWidth = 2; for (const oy of [-5, 0, 5]) { ctx.beginPath(); ctx.moveTo(6, oy); ctx.quadraticCurveTo(14, oy, 20, oy + 3); ctx.stroke(); }
  } else if (shape === 'fangs') {   // v0.77: Colmillos de la Bestia (en el suelo y en el inventario)
    ctx.fillStyle = '#5e4536'; ctx.beginPath(); ctx.ellipse(10, 0, 11, 7, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = c; for (const sg of [-1, 1]) for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(3 + i * 6, sg * 6); ctx.lineTo(5 + i * 6, sg * 1); ctx.lineTo(7 + i * 6, sg * 6); ctx.fill(); }
  } else if (shape === 'horns') {   // v0.77: Cuernos de la Bestia
    ctx.fillStyle = '#5e4536'; ctx.fillRect(-2, -4, 8, 8);
    ctx.fillStyle = c; for (const sg of [-1, 1]) { ctx.beginPath(); ctx.moveTo(4, sg * 3); ctx.quadraticCurveTo(18, sg * 14, 26, sg * 4); ctx.quadraticCurveTo(16, sg * 7, 4, sg * 0.5); ctx.fill(); }
  } else if (shape === 'tail') {   // v0.77: Cola de la Bestia
    ctx.strokeStyle = '#5e4536'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-2, 0); ctx.quadraticCurveTo(10, -10, 22, 0); ctx.stroke(); ctx.lineCap = 'butt';
    ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(20, -5); ctx.lineTo(32, 1); ctx.lineTo(20, 5); ctx.fill();
  } else if (shape === 'shuriken') {
    ctx.fillStyle = c; ctx.save(); ctx.translate(10, 0); ctx.rotate(G ? G.time * 3 : 0);
    for (let i = 0; i < 4; i++) { ctx.rotate(TAU / 4); ctx.beginPath(); ctx.moveTo(-2.5, 0); ctx.lineTo(0, -10); ctx.lineTo(2.5, 0); ctx.fill(); }
    ctx.fillStyle = '#2e2a3c'; ctx.beginPath(); ctx.arc(0, 0, 2, 0, TAU); ctx.fill(); ctx.restore();
  } else if (shape === 'blowgun') {
    ctx.fillStyle = '#7a6a3a'; ctx.fillRect(-4, -2, 34, 4); ctx.fillStyle = 'rgba(0,0,0,.3)'; for (let i = 0; i < 4; i++) ctx.fillRect(2 + i * 7, -2, 1.5, 4);
    ctx.fillStyle = c; ctx.fillRect(28, -2.5, 3, 5);
  } else if (shape === 'sling') {
    ctx.fillStyle = wood; ctx.fillRect(-2, -1.5, 12, 3); ctx.fillRect(9, -7, 3, 14);
    ctx.strokeStyle = c; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(11, -7); ctx.lineTo(5, 0); ctx.lineTo(11, 7); ctx.stroke();
  } else if (shape === 'xbow') {
    ctx.fillStyle = '#5a3f2a'; ctx.fillRect(-2, -3, 22, 6);
    ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(16, -13); ctx.quadraticCurveTo(22, 0, 16, 13); ctx.stroke();
    ctx.strokeStyle = '#ddd'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(16, -13); ctx.lineTo(8, 0); ctx.lineTo(16, 13); ctx.stroke();
  } else {
    ctx.strokeStyle = w.fx === 'slow' ? '#9bd8ff' : w.fx === 'explode' ? '#ff8a3a' : c; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(2, 0, 14, -1.15, 1.15); ctx.stroke();
    ctx.strokeStyle = 'rgba(236,228,207,.8)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(2 + Math.cos(-1.15) * 14, Math.sin(-1.15) * 14); ctx.lineTo(2 + Math.cos(1.15) * 14, Math.sin(1.15) * 14); ctx.stroke();
  }
  weaponDeco(w, x, y, a, scale, shape);
  ctx.restore();
}

// cuadro de la hoja de animación del personaje (si tiene): muerte > herido > caminar > reposo
// v0.64: el caballero y el esqueleto caminan con piernas por cuadros (8). Los demás dibujos HD con pies se mecen al caminar (de lado a lado y un saltito por paso) mientras no tengan hoja de caminata propia
const CON_PIES = new Set(['captain', 'elem_earth']);
const paso = (fase, anda) => anda ? { rot: Math.sin(fase) * .07, dy: -Math.abs(Math.sin(fase)) * 2.5 } : { rot: 0, dy: 0 };
function playerFrame(p) {
  const A = ANIM[p.spr]; if (!A) return p.spr;
  const rey = reyCuadro(p) || bandadaCuadro(p) || instanteCuadro(p) || escrituraCuadro(p); if (rey) return rey;   // v0.80: Rey de los Caballeros; v0.82: Bandada; v0.84: Instante eterno
  const g = !G.over && golpeCuadro(p); if (g) return g.key;   // v0.66: atacando con la espada HD
  const t = !G.over && tiroCuadro(p); if (t) return t.key;    // v0.68: la Arquera disparando con el arco HD
  const kc = !G.over && kusaCuadro(p); if (kc) return kc.key;  // v0.69: el Asesino lanzando el kusarigama
  const hc = !G.over && hechizoCuadro(p); if (hc) return hc;    // v0.70: el Nigromante lanzando hechizos
  const bc = !G.over && bestiaCuadro(p); if (bc) return bc;     // v0.79: la Bestia atacando con su cuerpo
  if (G.over && !G.won && A.muerte) return animKey(p.spr, 'muerte', 1.4 - G.endT, true);
  if (A.herido && p.sqT > -.08) return A.herido.cuadros[0];   // golpe recibido: ~0,26 s
  if (A.caminar && p.dashT <= 0 && Math.hypot(G.pv.x, G.pv.y) > 40) {
    const c = A.caminar.cuadros; return c[Math.floor(p.walk / TAU * c.length) % c.length];   // 1 vuelta de p.walk = 1 paso de cada pierna
  }
  return animKey(p.spr, 'reposo', G.time);
}
// v0.70: hechizos del Nigromante. Cada arma usa una fila de necro_atq (el rayo del Ojo canaliza mientras dispara,
// el cargado invoca) y la Nova alza los brazos (necro_nova). p.castAt / p.castFila los pone el ataque (11-jugador.js)
const HECHIZO = .32;
function hechizoCuadro(p) {
  if (p.spr !== 'necro' || !ANIM.necro_atq) return null;
  const e = G.time - (p.novaAt ?? -9);
  if (e >= 0 && e < .45) return 'necro_nova~reposo~' + (e < .12 ? 0 : 1);
  if (p.charge > 0) return 'necro_atq~herido~0';                       // concentrando el cargado
  const t = G.time - (p.castAt ?? -9), fila = p.castFila || 'reposo';
  if (fila === 'muerte') return t >= 0 && t < .25 ? 'necro_atq~muerte~' + (1 + Math.floor(G.time * 8) % 3) : null;   // canalizando el rayo
  if (t < 0 || t > HECHIZO) return null;
  return 'necro_atq~' + fila + '~' + (t < .07 ? 1 : t < .22 ? 2 : 3);   // prepara, lanza (se sostiene), vuelve
}
// v0.80: Rey de los Caballeros (25b-caballero.js): transformación el primer segundo, vuelta a Caballero el segundo
// después de terminar, y mientras dura su hoja (rey) y sus ataques (rey_atq), con Excalibur ya dibujada en la mano
// v0.82: la Arquera en «Bandada» (Arco de las Golondrinas, 26d-golondrinas.js): se transforma el primer segundo y
// vuelve a ser ella el segundo después de terminar (la misma hoja al revés); dispara y llama con la fila «herido»
// v0.85: el Nigromante en «Escritura prohibida» (hoja de Patrick, cuando llegue): transformación 1 s, flota, camina y lanza runas
function escrituraCuadro(p) {
  if (p.spr !== 'necro' || !ANIM.escritura || !p.escrituraT) return null;
  const conP = p.slots[p.cur]?.id === 'pluma';
  if (!enEscritura(p)) {
    const tf = G.time - p.escrituraT;
    return tf >= 0 && tf < 1 && ANIM.escritura_trans && !G.over && conP ? 'escritura_trans~reposo~' + Math.max(0, 7 - Math.floor(tf * 8)) : null;
  }
  if (G.over && !G.won) return null;
  const ti = G.time - (p.escrituraIni ?? -9);
  if (ti >= 0 && ti < 1 && ANIM.escritura_trans) return 'escritura_trans~reposo~' + Math.min(7, Math.floor(ti * 8));
  const tr2 = G.time - (p.runaAt ?? -9);
  if (tr2 >= 0 && tr2 < .3) return 'escritura~herido~' + (tr2 < .15 ? 2 : 3);
  if (p.trazo) return 'escritura~herido~' + (Math.floor(G.time * 6) % 2);
  if (p.dashT <= 0 && Math.hypot(G.pv.x, G.pv.y) > 40) { const c = ANIM.escritura.caminar.cuadros; return c[Math.floor(p.walk / TAU * c.length) % c.length]; }
  return animKey('escritura', 'reposo', G.time);
}
// v0.84: el Asesino en «Instante eterno» (hoja de Patrick): se transforma 1 s al empezar y al terminar, corta y envaina
function instanteCuadro(p) {
  if (p.spr !== 'rogue' || !ANIM.instante || !p.instanteT) return null;
  const conK = p.slots[p.cur]?.id === 'silencio';
  if (!(p.instanteT > G.time) || !conK) {
    const tf = G.time - p.instanteT;
    return tf >= 0 && tf < 1 && ANIM.instante_trans && !G.over && conK ? 'instante_trans~reposo~' + Math.max(0, 7 - Math.floor(tf * 8)) : null;
  }
  if (G.over && !G.won) return null;
  const ti = G.time - (p.instanteIni ?? -9);
  if (ti >= 0 && ti < 1 && ANIM.instante_trans) return 'instante_trans~reposo~' + Math.min(7, Math.floor(ti * 8));
  const te = G.time - (p.envainaAt ?? -9);
  if (te >= 0 && te < .4) return 'instante~herido~' + (te < .15 ? 2 : 3);
  if (p.swing) return 'instante~herido~' + ((p.swing.golpe || 0) % 2);
  if (p.dashT <= 0 && Math.hypot(G.pv.x, G.pv.y) > 40) { const c = ANIM.instante.caminar.cuadros; return c[Math.floor(p.walk / TAU * c.length) % c.length]; }
  return animKey('instante', 'reposo', G.time);
}
function bandadaCuadro(p) {
  if (p.spr !== 'archer' || !ANIM.bandada || !p.bandadaT) return null;
  if (!enBandada(p)) {
    const tf = G.time - p.bandadaT;
    return tf >= 0 && tf < 1 && ANIM.bandada_trans && !G.over && p.slots[p.cur].id === 'golondrinas' ? 'bandada_trans~reposo~' + Math.max(0, 7 - Math.floor(tf * 8)) : null;
  }
  if (G.over && !G.won) return null;
  const ti = G.time - (p.bandadaIni ?? -9);
  if (ti >= 0 && ti < 1 && ANIM.bandada_trans) return 'bandada_trans~reposo~' + Math.min(7, Math.floor(ti * 8));
  const tl = G.time - (p.llamadaAt ?? -9), tt = G.time - (p.tiroAt ?? -9);
  if (tl >= 0 && tl < .45) return 'bandada~herido~' + (tl < .3 ? 2 : 3);
  if (tt >= 0 && tt < .25) return 'bandada~herido~' + (tt < .1 ? 0 : 1);
  if (p.dashT <= 0 && Math.hypot(G.pv.x, G.pv.y) > 40) { const c = ANIM.bandada.caminar.cuadros; return c[Math.floor(p.walk / TAU * c.length) % c.length]; }
  return animKey('bandada', 'reposo', G.time);
}
function reyCuadro(p) {
  if (p.spr !== 'knight' || !ANIM.rey) return null;
  if (!(p.reyT > G.time)) {
    const tf = G.time - (p.reyFinT ?? -9);
    return tf >= 0 && tf < 1 && ANIM.rey_detrans && !G.over ? 'rey_detrans~reposo~' + Math.min(7, Math.floor(tf * 8)) : null;
  }
  if (G.over && !G.won) return animKey('rey', 'muerte', 1.4 - G.endT, true);
  const ti = G.time - (p.reyIni ?? -9);
  if (ti >= 0 && ti < 1 && ANIM.rey_trans) return 'rey_trans~reposo~' + Math.min(7, Math.floor(ti * 8));
  const s = p.swing;
  if (s && ANIM.rey_atq) return 'rey_atq~' + (s.spin ? 'muerte' : ['reposo', 'caminar', 'herido'][s.golpe || 0]) + '~' + Math.min(3, Math.floor(clamp(s.t / s.dur, 0, .999) * 4));
  if (p.sqT > -.08) return ANIM.rey.herido.cuadros[0];
  if (p.dashT <= 0 && Math.hypot(G.pv.x, G.pv.y) > 40) { const c = ANIM.rey.caminar.cuadros; return c[Math.floor(p.walk / TAU * c.length) % c.length]; }
  return animKey('rey', 'reposo', G.time);
}
const ARMA_BESTIA = new Set(['garras', 'colmillos', 'cuernos', 'cola']);
// v0.79: la Bestia atacando (hoja beast_atq): cada arma usa su fila (p.bAtqFila, la pone golpeBestia en 25c) durante ~0,3 s.
// En Forma Inmutable pelea a puñetazos con otro cuerpo, así que no usa estas poses
const BESTIA_ATQ = .3;
function bestiaCuadro(p) {
  if (p.spr !== 'beast' || !ANIM.beast_atq || p.inmutT > G.time) return null;
  const t = G.time - (p.bAtqAt ?? -9); if (t < 0 || t > BESTIA_ATQ) return null;
  return 'beast_atq~' + (p.bAtqFila || 'reposo') + '~' + Math.min(3, Math.floor(t / BESTIA_ATQ * 4));
}
// íconos de las armas de la Bestia (beast_armas): en la barra de armas y en el suelo
const ICONO_BESTIA = { garras: 0, colmillos: 1, cuernos: 2, cola: 3 };
const iconoBestia = w => ANIM.beast_armas && ICONO_BESTIA[w.style] != null ? ANIM.beast_armas.reposo.cuadros[ICONO_BESTIA[w.style]] : null;
function drawPlayer(p) {
  const dead = G.over && !G.won;
  drawShadow(p.x, p.y + 4, p.r);
  const blink = !dead && p.inv > 0 && p.dashT <= 0 && p.bulwarkT <= 0 && Math.floor(G.time * 20) % 2 === 0;
  const bob = dead || ANIM[p.spr] ? 0 : Math.abs(Math.sin(p.walk)) * -2;   // con hoja, el rebote ya viene en los cuadros
  const w = p.slots[p.cur];
  const back = Math.sin(p.aim) < -.3 && !(w.type === 'melee' && !w.style && espadaKey(w) && espadaEnMano(p))   // la espada HD en la mano va siempre delante
    && !(arcoKey(w) && arcoEnMano(p) && !tiroCuadro(p));   // y el arco colgando de la mano, también
  let esRey = false;   // v0.80: el Rey ya lleva Excalibur en su dibujo: solo se dibujan los cortes
  const drawW = () => {
    if (esRey) { if (p.swing) { const s = p.swing, pr = Math.min(1, s.t / s.dur); if (s.spin) drawCorteGiro(p, w, s, pr); else drawCorte(p, w, s, pr); } return; }
    // v0.77: las armas de la Bestia son su cuerpo: solo se dibuja el golpe
    if (ARMA_BESTIA.has(w.style) || (p.char === 'beast' && p.inmutT > G.time)) { if (p.swing) drawGolpeBestia(p, w, p.swing, Math.min(1, p.swing.t / p.swing.dur)); return; }
    if (w.style === 'shield') {
      const push = p.swing ? Math.sin(Math.min(1, p.swing.t / p.swing.dur) * Math.PI) * 12 : 0, a = p.swing ? p.swing.a : p.aim;
      if (p.swing && drawEmpujon(p, w, p.swing, Math.min(1, p.swing.t / p.swing.dur))) drawWeapon(w, p.x + Math.cos(a) * (9 + push), p.y + 2 + bob + Math.sin(a) * (7 + push), a);   // v0.67: escudo HD
      else if (espadaKey(w)) drawWeapon(w, p.x + Math.cos(a) * 9, p.y + 2 + bob + Math.sin(a) * 7, a);
      if (espadaKey(w)) return;
      if (p.swing) { ctx.strokeStyle = `rgba(216,208,184,${.5 * (1 - p.swing.t / p.swing.dur)})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x, p.y, p.swing.range * .9, a - .7, a + .7); ctx.stroke(); }
      drawWeapon(w, p.x + Math.cos(a) * (4 + push), p.y + 2 + bob + Math.sin(a) * (4 + push), a);
      return;
    }
    const gl = w.type === 'melee' && !p.swing && p.lunge && espadaKey(w) && golpeCuadro(p);
    if (gl) { drawEmbestida(p, w); drawWeapon(w, gl.hx, gl.hy, gl.ang); return; }   // v0.67: embestida de la lanza HD
    if (w.type === 'melee' && p.swing && espadaKey(w)) {
      // v0.66: espada HD: corte dibujado y la espada en la mano del Caballero (o en el centro si es otra clase)
      const s = p.swing, prog = Math.min(1, s.t / s.dur), g = golpeCuadro(p), hx = g ? g.hx : p.x, hy = g ? g.hy : p.y + bob;
      if (s.spin) { drawCorteGiro(p, w, s, prog); guadEspejo(g && g.espejo); drawWeapon(w, hx, hy, g ? g.ang : s.a + prog * TAU * 1.5); }
      else { drawCorte(p, w, s, prog); guadEspejo(g ? g.espejo : s.dir < 0); drawWeapon(w, hx, hy, g && g.fija ? g.ang : s.a - s.dir * s.arc / 2 + s.dir * s.arc * prog); }
    } else if (w.type === 'melee' && p.swing) {
      const s = p.swing, prog = s.t / s.dur;
      if (s.spin) {
        const sc = w.el ? ELEMS[w.el].c : STAR_COL[(w.stars || 1) - 1];
        ctx.strokeStyle = hexA(sc, .45 * (1 - prog)); ctx.lineWidth = 14;
        ctx.beginPath(); ctx.arc(p.x, p.y, s.range * .8, 0, TAU); ctx.stroke();
        ctx.strokeStyle = `rgba(255,255,255,${.6 * (1 - prog)})`; ctx.lineWidth = 2; ctx.stroke();
        // ecos del arma girando
        for (let j = 1; j <= 2; j++) { ctx.globalAlpha = .25 / j * (1 - prog); drawWeapon(w, p.x, p.y + bob, s.a + (prog - j * .06) * TAU * 1.5); }
        ctx.globalAlpha = 1;
        drawWeapon(w, p.x, p.y + bob, s.a + prog * TAU * 1.5);
      } else {
        const from = s.a - s.dir * s.arc / 2, ang = from + s.dir * s.arc * prog;
        swingTrail(p, w, s, prog);
        drawWeapon(w, p.x, p.y + bob, ang);
      }
    } else if (kusaKey(w) && (p.whip || kusaMano(p))) {
      // v0.69: kusarigama HD: atacando, la cadena ya lleva la hoz (12-armas-con-estilo-propio); si no, la hoz de pie en la mano
      const m = !p.whip && kusaMano(p); if (m) drawHoz(kusaKey(w), m.hx, m.hy, .75, null, m.flip);
    } else if (baculoKey(w) && baculoMano(p)) {
      const m = baculoMano(p); drawWeapon(w, m.hx, m.hy, m.ang);   // v0.70: el báculo HD de pie junto al Nigromante
    } else if (arcoKey(w) && (tiroCuadro(p) || arcoEnMano(p))) {
      const t = tiroCuadro(p), m = t || arcoEnMano(p);   // v0.68: el arco HD va en el puño de la Arquera
      if (!(t && t.oculta)) drawWeapon(w, m.hx, m.hy, m.ang, t ? 1 : m.s);   // v0.69: la estrella ya lanzada no está en la mano
    } else if (w.type === 'melee' && espadaKey(w) && espadaEnMano(p)) {
      const m = espadaEnMano(p); guadEspejo(m.espejo); drawWeapon(w, m.hx, m.hy, m.ang);   // v0.66: la espada HD va en la mano del Caballero
    } else drawWeapon(w, p.x + Math.cos(p.aim) * 6, p.y + 2 + bob + Math.sin(p.aim) * 6, w.type === 'melee' ? p.aim + (p.flip ? .5 : -.5) : p.aim);
  };
  setWREACT(1 + (p.swing ? 1.5 : 0) + (p.cd > 0 ? .5 : 0) + (p.charge > 0 ? 1 : 0));
  armorAura(p);
  const fk = playerFrame(p);
  const sb = p.skin && SPR[fk + '_S' + p.skin] ? fk + '_S' + p.skin : fk;
  const spr0 = p.armor && SPR[sb + '_A' + p.armor] ? sb + '_A' + p.armor : sb;
  const spr = p.dashT > 0 || ANIM[p.spr] ? spr0 : walkKey(spr0, walkFrame(p.walk, Math.hypot(G.pv.x, G.pv.y) > 40));
  esRey = spr.startsWith('rey') || spr.startsWith('bandada') || spr.startsWith('instante') || spr.startsWith('escritura');   // la Arquera en Bandada lleva el arco en su dibujo
  if (!dead) drawRocaHD(p);   // v0.66: Piel de roca, a los pies
  if (back && !dead) drawW();
  // se estira al esquivar y se aplasta al recibir daño
  let psx = 1, psy = 1;
  if (p.dashT > 0) { psx = 1.14; psy = .88; }
  if (p.sqT > 0) { const k = p.sqT / .18; psx *= 1 + .2 * k; psy *= 1 - .16 * k; }
  const anda = !dead && p.dashT <= 0 && Math.hypot(G.pv.x, G.pv.y) > 40;
  const pp = paso(p.walk, CON_PIES.has(p.spr) && anda);
  const opP = { flip: p.flip, rot: pp.rot, alpha: p.shadowT > 0 || p.veilT > 0 ? .35 : 1, sx: psx, sy: psy }, yP = p.y - 2 + bob + pp.dy * .4;
  if (!dead) opP.rot += pulidoJugador(p, spr, yP, opP, anda);   // v0.71: polvo al pisar, estela al esquivar, se inclina al correr
  const em = dead ? { dx: 0, dy: 0 } : empuje(p);   // v0.71: paso hacia el golpe / retroceso al disparar
  const tb = tamBestia(p);   // v0.77: Forma Inmutable: más grande y blanca
  if (tb > 1) { opP.sx *= tb; opP.sy *= tb; }
  if (!blink) drawSpr(spr, p.x + em.dx, yP + em.dy - (tb - 1) * 14 - (esRey ? 14 : 0), 2, opP);   // el cuadro del Rey es de 128 con los pies más abajo
  if (!blink && tb > 1) drawSpr(spr, p.x + em.dx, yP + em.dy - (tb - 1) * 14, 2, { ...opP, white: true, alpha: .55 + .1 * Math.sin(G.time * 4) });
  if (!back && !dead) drawW();
  setWREACT(1);
  if (dead) return;
  drawAbilityFx(p);
  drawVientoHD(p);   // v0.66: remolino de la Ráfaga
  if (p.rageT > 0) { ctx.strokeStyle = `rgba(212,71,75,${.45 + .3 * Math.sin(G.time * 16)})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x, p.y, 20, 0, TAU); ctx.stroke(); }
  if (p.charge > 0) {
    const k = Math.min(1, p.charge / .55);
    ctx.strokeStyle = k >= 1 ? '#ffd27a' : 'rgba(236,228,207,.6)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y, 26, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.stroke();
    // carga completa: chispas que se juntan hacia el personaje
    if (k >= 1 && Math.random() < .5) { const a = rand(0, TAU), w0 = p.slots[p.cur]; G.parts.push({ x: p.x + Math.cos(a) * 34, y: p.y + Math.sin(a) * 34, vx: -Math.cos(a) * 130, vy: -Math.sin(a) * 130, life: .25, max: .25, color: w0.el ? ELEMS[w0.el].c : '#ffd27a', size: 2 }); }
  }
}

const bossCv = document.createElement('canvas'); bossCv.width = bossCv.height = 64;
const bctx = bossCv.getContext('2d');
function drawBoss(e) {
  const ph2 = e.phase >= 2, white = e.flash > .05;
  const mv = BOSS_MOVES[e.st]; if (mv && mv.aviso) mv.aviso(e);
  let lift = 0;
  if (e.air && e.tgt) {
    const k = clamp(e.timer, 0, 1);
    lift = Math.sin(k * Math.PI) * 140;
    ctx.fillStyle = 'rgba(212,71,75,.25)'; ctx.beginPath(); ctx.arc(e.tgt.x, e.tgt.y, e.r * (.6 + k * .6), 0, TAU); ctx.fill();
    ctx.strokeStyle = '#d4474b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e.tgt.x, e.tgt.y, e.r * 1.2, 0, TAU); ctx.stroke();
  }
  drawShadow(e.x, e.y, e.r);
  // expuesto tras un ataque: anillo dorado que se cierra mientras dura la ventana
  if (e.exposeT > 0) {
    const k = Math.min(1, e.exposeT / .8);
    ctx.strokeStyle = `rgba(255,216,74,${.45 + .4 * Math.abs(Math.sin(G.time * 12))})`; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(e.x, e.y, e.r * (1.1 + .5 * k), 0, TAU); ctx.stroke();
  }
  // jefe con hoja HD propia (datos.spr + entrada en animaciones.jsonc); los que reutilizan su look siguen dibujados por código
  const BH = BOSSES[e.kind];
  if (!BH.look && BH.spr && ANIM[BH.spr]) {
    // pose según lo que está haciendo (37b-poses-del-jefe.js): anticipa cada ataque, se cansa al quedar expuesto...
    const P = poseJefe(e), anda = P.anda || e.st === 'charge';
    auraJefe(e.x + P.dx, e.y - lift - 10 + P.dy, e.r * 2.2 * P.auraR, P.aura, P.auraA);
    // cuadro: la pose dibujada de cada ataque; si no ataca, reposo / se desliza / herido (en fase 2, su versión furiosa)
    const hoja = hojaJefe(e), sk = cuadroJefe(e, hoja, { ...P, anda }, ph2, hojaJefe(e, e.phase - 1)) || hoja;
    const mira = e.st === 'embestida' ? Math.cos(e.ca) < 0 : G.player.x < e.x;   // al embestir mira hacia donde va
    drawSpr(sk, e.x + P.dx, e.y - lift - 10 + P.dy, BH.s || 4, { alpha: e.fade ?? 1, flip: mira, rot: P.rot, sx: P.sx, sy: P.sy, white: white || (e.invuln && e.st !== 'enrage' && Math.floor(G.time * 12) % 2 === 0) });
    return;
  }
  // se dibuja a media resolución y se escala para que se vea pixelado
  const g = bctx; g.clearRect(0, 0, 64, 64);
  g.save(); g.translate(32, 32); g.scale(.5, .5);
  const fill = c => white ? '#ffffff' : (e.invuln && Math.floor(G.time * 12) % 2 ? '#d4474b' : c);
  const BD = BOSSES[e.kind], look = BD.look || e.kind;
  BOSS_DEFS[look].aspecto(g, e, fill, ph2);
  g.restore();
  if (BD.tint && !white) { g.save(); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = .5; g.fillStyle = BD.tint; g.fillRect(0, 0, 64, 64); g.restore(); }
  const sz = 128 * (BD.scale || 1);
  ctx.save(); ctx.imageSmoothingEnabled = false;
  ctx.drawImage(bossCv, Math.round(e.x - sz / 2), Math.round(e.y - sz / 2 - lift), sz, sz);
  ctx.restore();
}

function drawSub(e) {
  const p = G.player, white = e.flash > .05;
  const mv = SUB_MOVES[e.st], sd = SUB_DEFS[e.sk] || /** @type {any} */ ({}); if (mv && mv.aviso) mv.aviso(e);
  drawShadow(e.x, e.y, e.r);
  const lift = e.lift || 0;
  ctx.globalAlpha = .16 + .08 * Math.sin(G.time * 5) + (e.phase === 2 ? .1 : 0); ctx.fillStyle = e.tint;
  ctx.beginPath(); ctx.arc(e.x, e.y - lift, e.r + 12, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  let sx = 1, sy = 1;
  if (sd.forma) { const f = { sx, sy }; sd.forma(e, f); sx = f.sx; sy = f.sy; }
  if (e.tele > 0 && Math.floor(G.time * 16) % 2 === 0) { sx *= 1.06; sy *= 1.06; }
  if (e.hitT > 0) { const k = e.hitT / .14; sx *= 1 + .14 * k; sy *= 1 - .12 * k; }
  const sk = (ANIM[e.spr] && sd.cuadro && !(e.hitT > -.06) && sd.cuadro(e)) || mobKey(e.spr, e.t || G.time, Math.hypot(e.vx || 0, e.vy || 0) > 20 || e.st === 'walk', e.hitT > -.06) || e.spr;
  const ps = paso((e.t || G.time) * 7, CON_PIES.has(e.spr) && (Math.hypot(e.vx || 0, e.vy || 0) > 20 || e.st === 'walk'));
  drawSpr(sk, e.x, e.y - lift + ps.dy, e.s, { flip: Math.cos(angTo(e, p)) < 0, rot: ps.rot, white, sx, sy });
  if (sd.encima) sd.encima(e, lift, p);
  if (e.cheat) drawCheatForm(e, lift);
  // corona: distingue al subjefe (las hojas HD ya traen la suya dibujada)
  if (ANIM[e.spr]) return;
  const cy = e.y - lift - e.r - 14;
  ctx.fillStyle = '#e3a24a'; ctx.fillRect(e.x - 9, cy, 18, 4);
  for (const dx of [-9, -2, 5]) ctx.fillRect(e.x + dx, cy - 5, 4, 5);
}
function drawEnemy(e) {
  if (e.isBoss) { drawBoss(e); return; }
  if (e.elem) { drawElemental(e); return; }
  if (e.isSub) { drawSub(e); return; }
  drawShadow(e.x, e.y, e.r);
  if (e.mirror) { ctx.fillStyle = `rgba(199,125,255,${.16 + .08 * Math.sin(G.time * 5)})`; ctx.beginPath(); ctx.arc(e.x, e.y - 6, e.r + 12, 0, TAU); ctx.fill(); }
  const p = G.player, la = angTo(e, p), white = e.flash > .05;
  // cada enemigo ajusta su forma y dibuja sus detalles en su archivo de 01b-enemigos/
  const ed = ENEMIES[e.type] || /** @type {any} */ ({}), f = { sx: 1, sy: 1, alpha: 1, oy: 0 };
  if (ed.forma) ed.forma(e, f);
  // respira en reposo y se aplasta al recibir un golpe (con hoja de animación respira el propio dibujo)
  const hoja = !!ANIM[e.spr];
  if (!hoja) f.sy *= 1 + .035 * Math.sin(e.t * 5);
  if (e.hitT > 0) { const k = e.hitT / .14; f.sx *= 1 + .22 * k; f.sy *= 1 - .18 * k; }
  if (ed.debajo) ed.debajo(e, la);
  if (e.shield > 0) { ctx.strokeStyle = `rgba(155,216,255,${.5 + .2 * Math.sin(G.time * 8)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 6, 0, TAU); ctx.stroke(); }
  if (e.elite) {
    ctx.fillStyle = `rgba(255,210,122,${.18 + .08 * Math.sin(G.time * 6)})`;
    ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 8, 0, TAU); ctx.fill();
  }
  if (e.elite) {   // corona de élite (y escudo si lo tiene) sobre la cabeza
    const hx = e.x, hy = e.y - e.r - (e.hp < e.max ? (e.shield > 0 ? 25 : 21) : 12) + Math.sin(G.time * 3) * 1.5;
    ctx.fillStyle = '#1b1208'; ctx.fillRect(hx - 7, hy - 3, 14, 7);
    ctx.fillStyle = '#ffd27a'; ctx.fillRect(hx - 6, hy, 12, 3); ctx.fillRect(hx - 6, hy - 3, 2, 3); ctx.fillRect(hx - 1, hy - 4, 2, 4); ctx.fillRect(hx + 4, hy - 3, 2, 3);
    if (e.shield > 0) { ctx.fillStyle = '#9bd8ff'; ctx.fillRect(hx + 9, hy - 3, 6, 5); ctx.fillRect(hx + 10, hy + 2, 4, 2); }
  }
  if (e.el) { ctx.fillStyle = ELEMS[e.el].c + '44'; ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 7, 0, TAU); ctx.fill(); }
  if (e.poison > 0) { ctx.fillStyle = 'rgba(155,224,90,.25)'; ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 3, 0, TAU); ctx.fill(); }
  const anda = e.st === 'walk' && e.speed > 0 && !(e.stagT > 0);
  const pasos = hoja && anda && !(e.hitT > -.06) && ANIM[e.spr].caminar?.cuadros.length >= 8 ? ANIM[e.spr].caminar.cuadros : null;   // caminata de 8 cuadros: sigue a lo que avanza
  const ek = (hoja && ed.cuadro && !(e.hitT > -.06) && ed.cuadro(e, anda)) || (pasos ? pasos[Math.floor((e.paso || 0) / TAU * pasos.length) % pasos.length]
    : hoja ? mobKey(e.spr, e.t + (e.wob || 0), anda, e.hitT > -.06)   // hoja: reposo, caminar o herido
    : walkKey(e.spr, walkFrame(e.t * 9 + e.wob, anda)));   // los que tienen piernas caminan
  const pe = paso(e.t * 9 + (e.wob || 0), hoja && anda && CON_PIES.has(e.spr));
  drawSpr(ek, e.x, e.y + f.oy + pe.dy, e.s, { flip: Math.cos(la) < 0, rot: pe.rot, white, sx: f.sx, sy: f.sy, alpha: f.alpha });
  if (ed.encima) ed.encima(e, la, white);
  if (e.hp < e.max) {
    ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(e.x - 14, e.y - e.r - 12, 28, 4);
    ctx.fillStyle = e.elite ? '#ffd27a' : '#d4474b'; ctx.fillRect(e.x - 14, e.y - e.r - 12, 28 * Math.max(0, e.hp / e.max), 4);
  }
  if (e.shield > 0) { ctx.fillStyle = '#9bd8ff'; ctx.fillRect(e.x - 14, e.y - e.r - 16, 28 * Math.min(1, e.shield / e.max), 3); }
}

function drawKey(x, y) {
  ctx.fillStyle = '#e3a24a';
  ctx.fillRect(x - 8, y - 4, 8, 8); ctx.fillStyle = '#1b1208'; ctx.fillRect(x - 6, y - 2, 4, 4);
  ctx.fillStyle = '#e3a24a'; ctx.fillRect(x, y - 1, 10, 3); ctx.fillRect(x + 6, y + 2, 2, 3); ctx.fillRect(x + 9, y + 2, 2, 4);
}
function drawGem(x, y, s = 1) {
  ctx.fillStyle = '#c77dff'; ctx.beginPath(); ctx.moveTo(x, y - 7 * s); ctx.lineTo(x + 5 * s, y); ctx.lineTo(x, y + 7 * s); ctx.lineTo(x - 5 * s, y); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillRect(x - 1 * s, y - 4 * s, 2 * s, 3 * s);
}
function drawRelicIcon(id, x, y, s = 1) {
  const R = RELICS[id]; if (!R) return;
  ctx.fillStyle = 'rgba(12,11,17,.85)'; ctx.fillRect(x - 9 * s, y - 9 * s, 18 * s, 18 * s);
  ctx.strokeStyle = R.c; ctx.lineWidth = 2; ctx.strokeRect(x - 9 * s, y - 9 * s, 18 * s, 18 * s);
  // el mismo dibujo pixelado de la carta (v0.61), no la inicial
  const ic = iconCanvas(id, R.c), k = Math.max(1, Math.floor(15 * s / Math.max(ic.width, ic.height) * 2) / 2), sm = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(ic, Math.round(x - ic.width * k / 2), Math.round(y - ic.height * k / 2), ic.width * k, ic.height * k);
  ctx.imageSmoothingEnabled = sm;
}
function drawPickup(it) {
  const b = Math.sin((it.bob || 0) * 3) * 3;
  if (ROOM_OBJ[it.kind]) { ROOM_OBJ[it.kind].dibujar(it, b); return; }   // salas de 01d-salas/
  switch (it.kind) {
    case 'coin': { const s = Math.abs(Math.cos(it.t * 5)); ctx.fillStyle = '#f0c040'; ctx.fillRect(it.x - 4 * s, it.y - 5, Math.max(1, 8 * s), 10); ctx.fillStyle = '#b08020'; ctx.fillRect(it.x - 1, it.y - 3, 2, 6); break; }
    case 'gem': drawGem(it.x, it.y + Math.sin(G.time * 4) * 2); break;
    case 'energy': ctx.fillStyle = '#5aa4e8'; ctx.beginPath(); ctx.arc(it.x, it.y, 5, 0, TAU); ctx.fill(); ctx.fillStyle = '#d8ecff'; ctx.fillRect(it.x - 1, it.y - 2, 2, 4); break;
    case 'potion': drawShadow(it.x, it.y, 7); drawSpr('potion', it.x, it.y, 2); break;
    case 'key': drawKey(it.x, it.y + Math.sin(G.time * 4) * 2); break;
    case 'armor': {
      const c = RARITY['s' + it.stars].c;
      const gr = ctx.createRadialGradient(it.x, it.y, 2, it.x, it.y, 26); gr.addColorStop(0, c + '66'); gr.addColorStop(1, c + '00');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(it.x, it.y, 26, 0, TAU); ctx.fill();
      drawArmor(it.x, it.y + b, it.stars);
      ctx.font = '600 10px "Chakra Petch", ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = c; ctx.fillText('★'.repeat(it.stars), it.x, it.y + 20);
      break;
    }
    case 'weapon': {
      const c = RARITY[it.weapon.rarity].c;
      const gr = ctx.createRadialGradient(it.x, it.y, 2, it.x, it.y, 26); gr.addColorStop(0, c + '66'); gr.addColorStop(1, c + '00');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(it.x, it.y, 26, 0, TAU); ctx.fill();
      drawWeaponSuelo(it.weapon, it.x, it.y - 2 + b, 30);
      ctx.font = '600 10px "Chakra Petch", ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = c; ctx.fillText('★'.repeat(it.weapon.stars || 1), it.x, it.y + 20);
      break;
    }
    case 'chest': {
      drawShadow(it.x, it.y, 16);
      drawSpr(it.gold ? 'gchest' : 'chest', it.x, it.y, 2.4);
      if (it.opened) { ctx.fillStyle = '#120a08'; ctx.fillRect(it.x - 14, it.y - 10, 28, 6); }
      else if (it.gold) { ctx.fillStyle = '#1b1208'; ctx.fillRect(it.x - 2, it.y - 1, 4, 5); }
      break;
    }
    case 'altar': case 'relic': case 'shop': {
      ctx.fillStyle = '#3a3448'; ctx.fillRect(it.x - 14, it.y + 6, 28, 12);
      ctx.fillStyle = '#4e4660'; ctx.fillRect(it.x - 16, it.y + 4, 32, 4);
      if (it.kind === 'altar') {
        if (!it.used) { const gr = ctx.createRadialGradient(it.x, it.y - 6, 2, it.x, it.y - 6, 30); gr.addColorStop(0, 'rgba(199,125,255,.6)'); gr.addColorStop(1, 'rgba(199,125,255,0)'); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(it.x, it.y - 6, 30, 0, TAU); ctx.fill(); drawGem(it.x, it.y - 8 + b, 1.6); }
      } else if (it.kind === 'relic') drawRelicIcon(it.relic, it.x, it.y - 10 + b);
      else {
        const s = it.item;
        if (s.t === 'potion') drawSpr('potion', it.x, it.y - 8 + b, 2);
        if (s.t === 'key') drawKey(it.x, it.y - 8 + b);
        if (s.t === 'relic') drawRelicIcon(s.relic, it.x, it.y - 10 + b);
        if (s.t === 'weapon') { drawWeaponSuelo(s.weapon, it.x, it.y - 6 + b, 28); ctx.font = '600 9px "Chakra Petch", ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.fillStyle = RARITY[s.weapon.rarity].c; ctx.fillText('★'.repeat(s.weapon.stars), it.x, it.y + 18); }
        ctx.font = '600 11px "Chakra Petch", ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = G.coins >= s.price ? '#f0c040' : '#9d95ab'; ctx.fillText(s.price + tr(' mon.'), it.x, it.y + 30);
      }
      break;
    }
    case 'totem': drawTotem(it); break;
    case 'crystal': { const c = ELEMS[it.el].c, g = ctx.createRadialGradient(it.x, it.y, 2, it.x, it.y, 18); g.addColorStop(0, c + '99'); g.addColorStop(1, c + '00'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(it.x, it.y, 18, 0, TAU); ctx.fill(); drawCrystal(it.x, it.y + b, c); break; }
    case 'note': {
      drawShadow(it.x, it.y + 4, 8);
      ctx.save(); ctx.translate(it.x, it.y + b); ctx.rotate(-.15);
      ctx.fillStyle = '#d8c8a8'; ctx.fillRect(-8, -10, 16, 20); ctx.fillStyle = '#8a7a5a';
      for (let i = 0; i < 4; i++) ctx.fillRect(-5, -6 + i * 4, 10 - (i === 3 ? 4 : 0), 1);
      ctx.restore();
      if (!SAVE.notes[it.id]) { ctx.fillStyle = `rgba(216,200,168,${.25 + .15 * Math.sin(G.time * 4)})`; ctx.beginPath(); ctx.arc(it.x, it.y, 18, 0, TAU); ctx.fill(); }
      break;
    }
    case 'exit': {
      const gr = ctx.createRadialGradient(it.x, it.y, 2, it.x, it.y, 40); gr.addColorStop(0, 'rgba(255,226,140,.65)'); gr.addColorStop(1, 'rgba(255,226,140,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(it.x, it.y, 40, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffe6a0'; ctx.fillRect(it.x - 12, it.y - 26, 24, 40); ctx.fillStyle = '#e3a24a'; ctx.fillRect(it.x - 14, it.y - 28, 28, 4);
      break;
    }
    case 'forge': {
      const gr = ctx.createRadialGradient(it.x, it.y, 2, it.x, it.y, 34); gr.addColorStop(0, `rgba(255,138,58,${.35 + .1 * Math.sin(G.time * 6)})`); gr.addColorStop(1, 'rgba(255,138,58,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(it.x, it.y, 34, 0, TAU); ctx.fill();
      drawShadow(it.x, it.y + 4, 16);
      ctx.fillStyle = '#4a4458'; ctx.fillRect(it.x - 8, it.y - 2, 16, 10); ctx.fillRect(it.x - 12, it.y + 8, 24, 5);
      ctx.fillStyle = '#6a6480'; ctx.fillRect(it.x - 18, it.y - 10, 32, 8); ctx.fillRect(it.x + 14, it.y - 8, 8, 4);
      ctx.fillStyle = '#ff8a3a'; if (Math.random() < .3) G.parts.push({ x: it.x + rand(-8, 8), y: it.y - 12, vx: rand(-40, 40), vy: rand(-90, -40), life: .4, max: .4, color: '#ffb03a', size: 2 });
      break;
    }
    case 'portal': {
      for (let i = 0; i < 4; i++) {
        ctx.strokeStyle = `rgba(199,125,255,${.7 - i * .15})`; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(it.x, it.y, 22 + i * 6 + Math.sin(G.time * 4 + i) * 2, 30 + i * 6, 0, 0, TAU); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(30,10,50,.85)'; ctx.beginPath(); ctx.ellipse(it.x, it.y, 20, 28, 0, 0, TAU); ctx.fill();
      break;
    }
  }
}
function drawProp(o) {
  if (o.kind === 'roca') { drawPillar(o); return; }
  if (o.kind === 'merchant') { drawShadow(o.x, o.y, 11); drawSpr('merchant', o.x, o.y - 2, 2, { flip: G.player.x < o.x }); return; }
  drawShadow(o.x, o.y + 2, 12);
  drawSpr(o.kind, o.x, o.y, o.kind === 'barrel' ? 2.2 : 2, { white: o.flash > 0 });
}

// un símbolo por tipo de sala: jefe, tienda, tesoro, evento, secreta
const roomIcon = r => r.ev ? ['!', '#ff8a3a'] : { boss: ['☠', '#ff5a5f'], treasure: ['◆', '#c77dff'], shop: ['$', '#f0c040'], secret: ['?', '#c77dff'] }[r.type];
function drawMinimap(w) {
  const cw = 15, ch = 11, gap = 5, pad = 10;
  const known = r => r.type === 'secret' ? r.visited : (r.visited || r.links.some(n => n.visited && n.type !== 'secret'));
  const size = GRID * (cw + gap);
  const ox = w - size - 12, oy = 12;
  ctx.fillStyle = 'rgba(12,11,17,.72)'; ctx.fillRect(ox - pad, oy - pad, GRID * (cw + gap) - gap + pad * 2, GRID * (ch + gap) - gap + pad * 2);
  const pos = r => [ox + r.gx * (cw + gap), oy + r.gy * (ch + gap)];
  ctx.strokeStyle = '#4a4458'; ctx.lineWidth = 2;
  for (const r of G.rooms) if (r.visited) for (const n of r.links) {
    if (n.type === 'secret' && !n.visited) continue;
    const [ax, ay] = pos(r), [bx, by] = pos(n);
    ctx.beginPath(); ctx.moveTo(ax + cw / 2, ay + ch / 2); ctx.lineTo(bx + cw / 2, by + ch / 2); ctx.stroke();
  }
  for (const r of G.rooms) {
    if (!known(r)) continue;
    const [x, y] = pos(r);
    ctx.fillStyle = r === G.cur ? '#e3a24a' : r.visited ? '#6b6480' : '#2a2638';
    ctx.fillRect(x, y, cw, ch);
    if (!r.visited) { ctx.strokeStyle = '#4a4458'; ctx.lineWidth = 1; ctx.strokeRect(x + .5, y + .5, cw - 1, ch - 1); }
    const ic = roomIcon(r);
    if (ic) { ctx.font = '700 10px "Chakra Petch", ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#0c0b11'; ctx.fillText(ic[0], x + cw / 2 + .5, y + ch / 2 + 1.5); ctx.fillStyle = ic[1]; ctx.fillText(ic[0], x + cw / 2, y + ch / 2 + 1); }
  }
  return oy + GRID * (ch + gap) + pad;
}

// v0.70: cada texto (con su sombra) se dibuja una vez en un lienzo pequeño y luego solo se copia: escribir letras
// es de lo más caro del dibujo, y el HUD y los números de daño repiten los mismos textos fotograma tras fotograma
const TXT = new Map();
if (document.fonts) document.fonts.addEventListener('loadingdone', () => TXT.clear());   // al llegar las fuentes, se rehacen
/** @param {CanvasTextAlign} [align] */
function hudText(txt, x, y, size = 13, color = '#ece4cf', align = 'left', weight = 600, font = 'Chakra Petch') {
  txt = String(txt);
  const f = `${weight} ${size}px "${font}", ui-monospace, monospace`;
  ctx.font = f; ctx.textAlign = align; ctx.textBaseline = 'middle';
  const m = ctx.getTransform(), s = Math.round(Math.hypot(m.a, m.b) * 4) / 4 || 1, key = txt + '|' + f + '|' + color + '|' + s;
  let c = TXT.get(key);
  if (!c) {
    if (TXT.size > 500) TXT.clear();
    const tw = ctx.measureText(txt).width, my = Math.ceil(size * .8) + 1;
    c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil((tw + 3) * s)); c.height = Math.max(1, Math.ceil((my * 2 + 2) * s));
    const g = c.getContext('2d'); g.scale(s, s); g.font = f; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(0,0,0,.7)'; g.fillText(txt, 1, my + 1);
    g.fillStyle = color; g.fillText(txt, 0, my);
    TXT.set(key, c = { c, tw, my, s });
  }
  const x0 = align === 'center' ? x - c.tw / 2 : align === 'right' ? x - c.tw : x;
  ctx.drawImage(c.c, x0, y - c.my, c.c.width / c.s, c.c.height / c.s);
}

// barra de armas y habilidad (abajo). En un celular en vertical va a lo ancho y en formato compacto.
function drawWeaponBar(p, w, h) {
  // en un celular (vertical u horizontal bajito) las cajas son compactas: dibujo del arma, daño y estrellas
  const vert = hudVertical(w, h) || (touch.on && window.innerHeight < 520), H = vert ? 46 : 54;
  const avail = hudVertical(w, h) || !touch.on ? w - 20 : w - touchPadW;   // en horizontal deja sitio a los botones táctiles
  const sw = hudVertical(w, h) ? (avail - 16) / 3 : vert ? clamp((avail - 16) / 3, 96, 132) : clamp((avail - 16) / 3, 96, 186), sy = h - H - 10;
  const small = sw < 140;
  for (let i = 0; i < 2; i++) {
    const wpn = p.slots[i], x = 10 + i * (sw + 8), act = i === p.cur;
    ctx.fillStyle = act ? 'rgba(42,36,56,.92)' : 'rgba(12,11,17,.72)'; ctx.fillRect(x, sy, sw, H);
    ctx.strokeStyle = act ? RARITY[wpn.rarity].c : '#2e2a3c'; ctx.lineWidth = act ? 2 : 1; ctx.strokeRect(x + .5, sy + .5, sw - 1, H - 1);
    const stars = '★'.repeat(wpn.stars || 1) + (wpn.up && (wpn.up.dmg + wpn.up.rate + wpn.up.chg + wpn.up.en) ? ' +' + (wpn.up.dmg + wpn.up.rate + wpn.up.chg + wpn.up.en) : '');
    const cost = tr`${wpn.dmg} daño · ${wpn.en ? wpn.en + tr(' en.') : tr('gratis')}`, costCol = p.en < (wpn.en || 0) ? '#d4474b' : '#9d95ab';
    if (vert) {
      // nombre arriba; abajo, daño y estrellas a la izquierda y el dibujo del arma a la derecha
      const elTag = wpn.el && wpn.elOn && act;
      fitText(wpn.name, x + 7, sy + 11, sw - (elTag ? 30 : 14), 11, RARITY[wpn.rarity].c);
      if (elTag) { const ready = p.elCd <= 0; hudText(ready ? '◆' : Math.ceil(p.elCd) + 's', x + sw - 6, sy + 11, 9, ready ? ELEMS[wpn.el].c : '#9d95ab', 'right', 600); }
      drawWeapon(wpn, x + sw - 20, sy + 31, -.5, .55);
      fitText(cost, x + 7, sy + 26, sw - 40, 9, costCol, 'left', 400);
      hudText(stars, x + 7, sy + 38, 8, RARITY[wpn.rarity].c, 'left', 600);
      continue;
    }
    drawWeapon(wpn, x + 12, sy + 27, -.5, .9);
    const right = touch.on ? 8 : 20;
    fitText(wpn.name, x + 46, sy + 18, sw - 46 - right, small ? 11 : 12, RARITY[wpn.rarity].c);
    fitText(cost + (sw >= 150 ? tr` · carga ${wpn.chgEn}` : ''), x + 46, sy + 36, sw - 54, 10, costCol, 'left', 400);
    if (!touch.on) hudText(String(i + 1), x + sw - 10, sy + 12, 10, '#6b6480', 'right');
    hudText(stars, x + 46, sy + 48, 9, RARITY[wpn.rarity].c, 'left', 600);
    if (wpn.el) {
      const E = ELEMS[wpn.el], ready = p.elCd <= 0;
      const txt = wpn.elOn ? `${touch.on || !act ? '' : 'R · '}${elAbName(wpn)} ${act && !ready ? Math.ceil(p.elCd) + ' s' : tr('Nv') + wpn.elLv}` : `${E.n} ${wpn.elC}/3`;
      hudText(txt, x + sw - 8, sy + 48, 9, wpn.elOn && act && ready ? E.c : '#9d95ab', 'right', 600);
    }
  }
  const ch = p.spec ? SPECS[p.spec] : CHARS[p.char], ax = 10 + 2 * (sw + 8);
  ctx.fillStyle = 'rgba(12,11,17,.72)'; ctx.fillRect(ax, sy, sw, H);
  const ready = p.abilCd <= 0;
  if (!ready) { ctx.fillStyle = 'rgba(199,125,255,.18)'; ctx.fillRect(ax, sy, sw * (1 - p.abilCd / ch.cd), H); }
  ctx.strokeStyle = ready ? '#c77dff' : '#2e2a3c'; ctx.lineWidth = ready ? 2 : 1; ctx.strokeRect(ax + .5, sy + .5, sw - 1, H - 1);
  const SL = subLv(p);
  const ty = vert ? [11, 26, 38] : [18, 36, 48], pad = vert ? 7 : 10;
  fitText(ch.abil + (SL ? tr` Nv${SL}` : ''), ax + pad, sy + ty[0], sw - pad * 2, vert ? 11 : small ? 11 : 12, ready ? '#c77dff' : '#9d95ab');
  const mg = touch.on ? '' : hudMagias(p);   // v0.72: recargas de Q y E de las magias
  hudText((ready ? (touch.on ? tr('Lista') : mg ? 'F ✓' : tr('F · Lista')) : `${mg ? 'F ' : ''}${Math.ceil(p.abilCd)} s`) + (mg ? ' · ' + mg : ''), ax + pad, sy + ty[1], vert ? 9 : 10, '#9d95ab', 'left', 400);
  const cr = classRes(p);
  if (cr) {
    if (cr.k !== undefined) { ctx.fillStyle = '#2e2a3c'; ctx.fillRect(ax + pad, sy + ty[2] - 4, sw - pad * 2, 4); ctx.fillStyle = cr.c; ctx.fillRect(ax + pad, sy + ty[2] - 4, (sw - pad * 2) * cr.k, 4); }
    else fitText(cr.t, ax + sw - pad + 2, sy + ty[2], sw - pad * 2, vert ? 8 : 9, cr.c, 'right', 600);
  }
  return sy;
}

// texto que no se sale de su caja: achica la letra (hasta 8 px) y, si aún no cabe, lo corta con «…»
/** @param {CanvasTextAlign} [align] */
function fitText(txt, x, y, maxW, size, color, align = 'left', weight = 600) {
  let s = size;
  const f = () => { ctx.font = `${weight} ${s}px "Chakra Petch", ui-monospace, monospace`; return ctx.measureText(txt).width; };
  while (s > 8 && f() > maxW) s--;
  if (f() > maxW) { while (txt.length > 1 && ctx.measureText(txt + '…').width > maxW) txt = txt.slice(0, -1); txt += '…'; }
  hudText(txt, x, y, s, color, align, weight);
}
// pantalla de celular en vertical: la barra de armas va abajo a lo ancho y los botones táctiles suben encima
const hudVertical = (w, h) => h > w && w < 600;

// corazón de píxeles (13×11) y placa de escudo (11×11) del HUD
const HEART = ['.##...##.', '#####.###', '#########', '.#######.', '..#####..', '...###...', '....#....'];
function drawHeart(x, y, c, hi) {
  ctx.fillStyle = c;
  for (let r = 0; r < HEART.length; r++) for (let k = 0; k < 9; k++) if (HEART[r][k] === '#') ctx.fillRect(x + k * 1.5, y - 1 + r * 1.75, 1.5, 1.75);
  ctx.fillStyle = hi; ctx.fillRect(x + 2, y + 1, 2, 2);
}
function drawShieldPip(x, y, c, hi) {
  ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 11, y); ctx.lineTo(x + 11, y + 5); ctx.lineTo(x + 5.5, y + 11); ctx.lineTo(x, y + 5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = hi; ctx.fillRect(x + 2, y + 2, 2, 3);
}
function drawHUD(w, h) {
  const p = G.player;
  ctx.fillStyle = 'rgba(12,11,17,.72)'; ctx.fillRect(10, 10, 200, 108);
  const bar = (y, val, max, col, label, seg) => {
    ctx.fillStyle = '#2a2638'; ctx.fillRect(52, y, 148, 11);
    ctx.fillStyle = col; ctx.fillRect(52, y, 148 * clamp(val / max, 0, 1), 11);
    if (seg && max <= 60) for (let i = 1; i < max; i++) { ctx.fillStyle = 'rgba(12,11,17,.8)'; ctx.fillRect(52 + 148 * i / max - 1, y, 2, 11); }
    hudText(label, 18, y + 6, 10, '#9d95ab');
    hudText(`${Math.floor(val)}/${max}`, 196, y + 6, 10, '#ece4cf', 'right');
  };
  // vida en corazones y escudo en placas: se cuentan de un vistazo (si no caben, vuelve a la barra)
  const pips = (y, val, max, kind, label, extra = 0) => {
    if (max > 12) { bar(y, val, max, kind === 'heart' ? '#d4474b' : '#8fb7d9', label, true); if (extra) hudText('+' + extra, 196, y - 4, 9, '#cfcfd8', 'right'); return; }
    const step = Math.min(16, 148 / Math.max(1, max + extra));
    for (let j = 0; j < extra; j++) { const x = Math.round(52 + (max + j) * step); if (!drawCorazonGris(x, y)) drawHeart(x, y, '#8a8a98', '#d8d8e2'); }   // v0.70: corazones grises
    hudText(label, 18, y + 6, 10, '#9d95ab');
    for (let i = 0; i < max; i++) {
      const x = Math.round(52 + i * step), full = i < Math.floor(val);
      if (kind === 'heart') drawHeart(x, y, full ? '#e0474f' : '#2a2638', full ? '#ff9aa0' : '#3a3448');
      else drawShieldPip(x, y, full ? '#8fb7d9' : '#2a2638', full ? '#d6ecff' : '#3a3448');
    }
  };
  pips(18, p.hp, p.maxHp, 'heart', tr('VIDA'), p.grisN || 0);
  pips(34, p.sh, p.maxSh + rc('escudo') + armorSh(p), 'shield', tr('ESC.'));
  bar(50, p.en, maxEnergy(p), '#5aa4e8', tr('ENER.'), false);
  {
    // barra de subclase: gris hasta desbloquearla, azul cuando crece con las bajas
    const SL = subLv(p), S = p.spec ? SPECS[p.spec] : null;
    let k, txt, col;
    if (!S) { k = Math.min(1, (p.preK || 0) / SUB_UNLOCK); txt = `${p.preK || 0}/${SUB_UNLOCK}`; col = '#6b6480'; }
    else if (SL >= 5) { k = 1; txt = tr('MÁX'); col = '#4a7dff'; }
    else { const lo = SL > 1 ? SUB_T[SL - 2] : 0, hi = SUB_T[SL - 1]; k = (p.subK - lo) / (hi - lo); txt = `${p.subK}/${hi}`; col = '#4a7dff'; }
    ctx.fillStyle = '#2a2638'; ctx.fillRect(52, 66, 148, 11);
    ctx.fillStyle = col; ctx.fillRect(52, 66, 148 * clamp(k, 0, 1), 11);
    if (S) { ctx.fillStyle = `rgba(160,190,255,${.25 + .15 * Math.sin(G.time * 4)})`; ctx.fillRect(52, 66, 148 * clamp(k, 0, 1), 3); }
    hudText(S ? tr`Nv${SL}` : tr('SUBC.'), 18, 72, 10, S ? '#8fb0ff' : '#9d95ab');
    hudText(txt, 196, 72, 10, '#ece4cf', 'right');
  }
  ctx.fillStyle = '#f0c040'; ctx.fillRect(18, 91, 8, 10); hudText(String(G.coins), 30, 96, 13);
  drawKey(80, 96); hudText(String(G.keys), 94, 96, 13);
  drawGem(132, 96); hudText(String(G.gems), 142, 96, 13, '#c77dff');
  hudText(tr`${G.kills} bajas`, 196, 96, 10, '#9d95ab', 'right');
  if (p.armor) { drawArmor(176, 114, p.armor, .5); hudText('★'.repeat(p.armor), 166, 114, 9, RARITY['s' + p.armor].c, 'right'); }
  { let cx = 18; for (const el of EL_ORDER) if (G.crystals[el]) { drawCrystal(cx + 4, 114, ELEMS[el].c, .8); hudText(String(G.crystals[el]), cx + 12, 114, 11, ELEMS[el].c); cx += 34; } }
  const rel = p.relics;
  for (let i = 0; i < rel.length; i++) drawRelicIcon(rel[i], 20 + (i % 9) * 21, 132 + Math.floor(i / 9) * 21, .95);
  // dónde termina el panel de la izquierda (lo usan el botón de pausa y la barra del jefe en vertical)
  let hudBottom = 118 + (rel.length ? Math.ceil(rel.length / 9) * 21 + 4 : 0);
  if (G.syn && G.syn.size) {
    let sy0 = 132 + Math.ceil(rel.length / 9) * 21 + 4;
    for (const S of SYNERGIES) if (G.syn.has(S.id)) { hudText('◆ ' + S.n, 12, sy0, 10, S.c, 'left', 600); sy0 += 14; }
    hudBottom = sy0 - 4;
  }
  G.hudBottom = hudBottom;
  // avisos de logro: en cola, de a uno, bajo la barra del jefe
  if (G.toasts && G.toasts.length) {
    const t = G.toasts[0], ty = G.enemies.some(e => e.isBoss || e.isSub) ? 66 : 22; ctx.globalAlpha = Math.max(0, Math.min(1, t.t * 2, (3.5 - t.t) * 5));
    ctx.font = '600 12px "Chakra Petch", ui-monospace, monospace'; const tw = ctx.measureText(t.txt).width + 24;
    ctx.fillStyle = 'rgba(12,11,17,.9)'; ctx.fillRect(w / 2 - tw / 2, ty - 11, tw, 22); ctx.strokeStyle = '#e3a24a'; ctx.lineWidth = 1; ctx.strokeRect(w / 2 - tw / 2 + .5, ty - 10.5, tw - 1, 21);
    hudText(t.txt, w / 2, ty, 12, '#ffd27a', 'center'); ctx.globalAlpha = 1;
  }

  drawWeaponBar(p, w, h);

  const mmBottom = drawMinimap(w);
  drawGuide(w, h);
  const r = G.cur;
  let status = tr`Piso ${G.floor} · ${FLOORS[G.fi].name} · enemigos Nv${G.floor}`, sc = '#9d95ab';
  if (G.elFight) { status = tr`Elemental de ${ELEMS[G.elFight.el].n.toLowerCase()}`; sc = ELEMS[G.elFight.el].c; }
  else if (G.chal) { status = tr`Desafío: ${Math.ceil(G.chal.t)} s`; sc = '#ff8a3a'; }
  else if (r && r.locked && r.type === 'combat' && r.sub) { status = tr('Subjefe'); sc = '#d4474b'; }
  else if (r && r.locked && r.type === 'combat') { status = tr`Oleada ${Math.max(1, r.wave)}/${r.waves}`; sc = '#e3a24a'; }
  else if (r && r.locked && r.type === 'boss') { status = tr('Sala del jefe'); sc = '#d4474b'; }
  hudText(status, w - 12, mmBottom + 8, 11, sc, 'right');
  let hy = mmBottom + 24;
  if (G.threat > .05) { hudText(tr`Amenaza +${Math.round(G.threat * 100)} %`, w - 12, hy, 10, '#d4474b', 'right', 600); hy += 16; }
  if (G.dare) { hudText(dareText(), w - 12, hy, 10, G.dare.fail ? '#6b6480' : '#ffd27a', 'right', 600); hy += 16; }
  if (G.pact) { hudText(tr('Pacto: ') + PACTS[G.pact].n, w - 12, hy, 10, PACTS[G.pact].c, 'right', 600); hy += 16; }
  if (G.daily) hudText(tr`Reto diario · ${dailyScore()} pts`, w - 12, hy, 10, '#9be0c8', 'right', 600);

  const B = G.enemies.find(e => e.isBoss) || G.enemies.find(e => e.isSub);
  if (B) {
    // arriba al centro; si no cabe entre el panel y el mapa (celular en vertical), a lo ancho bajo el panel
    let bw = Math.min(460, w - 440), by = 34;
    let bx = (w - bw) / 2;
    if (bw < 160) { bx = touch.on ? 64 : 12; bw = w - bx - 12; by = Math.max(G.hudBottom, hy + (G.daily ? 16 : 0)) + 26; }   // a la derecha del botón de pausa
    hudText(B.isSub ? B.name : BOSSES[B.kind].name, w / 2, by - 14, 18, B.phase >= 2 ? '#d4474b' : '#e3a24a', 'center', 800, 'Grenze Gotisch');
    ctx.fillStyle = 'rgba(12,11,17,.8)'; ctx.fillRect(bx - 2, by, bw + 4, 12);
    ctx.fillStyle = B.phase === 3 ? '#ff6a3a' : B.phase === 2 ? '#d4474b' : B.isSub ? '#e3a24a' : '#a77bd0'; ctx.fillRect(bx, by + 2, bw * Math.max(0, B.hp / B.max), 8);
    ctx.fillStyle = '#ece4cf'; ctx.fillRect(bx + bw / 2 - 1, by, 2, 12);
    if (B.isBoss) ctx.fillRect(bx + bw / 4 - 1, by, 2, 12);
  }

  if (G.banner) {
    // cartel corto en el tercio de arriba: no tapa a los enemigos que acaban de aparecer
    const T0 = G.banner.max || 1.8, k = T0 - G.banner.t, a = Math.min(1, G.banner.t * 2.5, k * 6);
    ctx.globalAlpha = Math.max(0, a);
    const vert = hudVertical(w, h), by = vert ? Math.max(h * .3, Math.min(h * .5, G.hudBottom + 100)) : Math.max(96, h * .2);
    const sz = Math.min(34, w / 16) * (1 + .12 * Math.max(0, 1 - k * 5));   // entra un poco más grande y se asienta
    if (G.banner.sub) fitText(G.banner.sub.toUpperCase(), w / 2, by - sz * .75, w - 24, 11, '#9d95ab', 'center');
    hudText(G.banner.txt, w / 2, by, sz, G.banner.color, 'center', 800, 'Grenze Gotisch');
    ctx.globalAlpha = 1;
  }

  // poca vida: un borde rojo que late
  const P0 = G.player;
  if (P0 && !G.over && P0.hp > 0 && P0.hp <= Math.min(2, P0.maxHp - 1)) {
    const k = .16 + .12 * Math.max(0, Math.sin(G.time * 6.5)) ** 4;
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .38, w / 2, h / 2, Math.max(w, h) * .72);
    g.addColorStop(0, 'rgba(160,20,30,0)'); g.addColorStop(1, `rgba(160,20,30,${k})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }
  if (G.hurtFlash > 0) {
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .3, w / 2, h / 2, Math.max(w, h) * .7);
    g.addColorStop(0, 'rgba(212,71,75,0)'); g.addColorStop(1, `rgba(212,71,75,${G.hurtFlash})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }
}

function render0() {
  const { w, h } = cssSize();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0c0b11'; ctx.fillRect(0, 0, cv.width, cv.height);
  if (!G) return;
  const sx = (Math.random() - .5) * G.shake, sy = (Math.random() - .5) * G.shake;
  const camX = G.cam.x, camY = G.cam.y;
  const worldT = () => ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * (w / 2 - camX * zoom + sx), dpr * (h / 2 - camY * zoom + sy));
  worldT();
  const vx0 = camX - w / 2 / zoom, vy0 = camY - h / 2 / zoom, vx1 = camX + w / 2 / zoom, vy1 = camY + h / 2 / zoom;
  drawTiles(vx0, vy0, vx1, vy1);
  drawLavaSea(vx0, vy0, vx1, vy1);
  drawElemRooms(vx0, vy0, vx1, vy1);
  drawDecor(vx0, vy0, vx1, vy1);
  drawLavaSteam(vx0, vy0, vx1, vy1);
  tickMotes(vx0, vy0, vx1, vy1);

  if (G.floor === 1) {
    const s = G.startRoom;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    // aparece cuando se va el cartel del piso, para no encimarse con él
    ctx.fillStyle = `rgba(236,228,207,${G.banner ? .22 * Math.max(0, 1 - G.banner.t / .4) : .22})`;
    ctx.font = '800 26px "Grenze Gotisch", Georgia, serif';
    ctx.fillText(tr('Cripta del Guardián'), s.cx, s.cy - 120);
    ctx.font = '600 12px "Chakra Petch", ui-monospace, monospace';
    ctx.fillText(touch.on ? tr('CARGA: mantén y suelta para un ataque potente') : tr('Clic derecho: mantén y suelta para un ataque cargado'), s.cx, s.cy - 92);
    ctx.fillText(tr('Los muros agrietados esconden salas secretas'), s.cx, s.cy - 74);
  }

  // v0.64: todo lo que está en el suelo va DEBAJO de personajes y enemigos (antes se pintaba encima y parecía pegado):
  // charcos, fuego del suelo, avisos de área y marcas de los ataques (grietas, zarpazos, cráteres, ondas)
  for (const pt of G.parts) if (pt.fx && BAJO.has(pt.fx)) drawFxPart(pt);
  // suelo en llamas del Señor de las Brasas
  drawPuddles(); drawBoulders(); drawZonasSuelo();
  for (const f of G.flames || []) {
    const a = Math.min(1, f.t / .6), g = ctx.createRadialGradient(f.x, f.y, 2, f.x, f.y, f.r);
    g.addColorStop(0, `rgba(255,170,60,${.55 * a})`); g.addColorStop(.7, `rgba(255,90,40,${.35 * a})`); g.addColorStop(1, 'rgba(255,60,30,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, TAU); ctx.fill();
    // v0.64: fuego infernal con cadenas (hoja f_linea); al apagarse quedan brasas
    if (f.fight && ANIM.f_linea) drawSpr(f.t < .7 ? 'f_linea~muerte~2' : 'f_linea~muerte~0', f.x, f.y - f.r * .45, f.r / 13, { alpha: Math.min(1, f.t / .4), flip: Math.floor(G.time * 7 + f.x * .1) % 2 === 0 });
  }
  // círculos de área: el relleno crece hasta el borde y entonces estalla
  for (const h of G.hazards) {
    const k = clamp(1 - h.t / h.max, 0, 1);
    if (!h.sinCirculo) {   // la grieta del Gólem ya es su propio aviso: sin círculo encima
      ctx.fillStyle = h.color;
      ctx.globalAlpha = .14; ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, TAU); ctx.fill();
      ctx.globalAlpha = .4; ctx.beginPath(); ctx.arc(h.x, h.y, h.r * k, 0, TAU); ctx.fill();
      ctx.globalAlpha = .9; ctx.strokeStyle = h.color; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // aviso con dibujo (v0.64): grieta que brilla o espada que cae
    if (h.fx) {
      const L = fxLuz(h.fx), cae = h.caida ? (1 - k) * h.caida : 0, suelo = SUELO.has(h.fx);
      if (h.caida) sombraSuelo(h.x, h.y, 6 + 10 * k, .15 + .2 * k);   // lo que cae: su sombra crece al acercarse
      if (L && L[2]) luzSuelo(h.x, h.y, (h.s || 3) * 12, L[0], L[2] * .3 * (.4 + .6 * k));
      drawSpr(animKey(h.fx, 'reposo', h.max - h.t), h.x - (1 - k) * (h.caidaX || 0), h.y - (h.fy || 0) - cae, (h.s || 3) * (suelo ? .75 + .25 * Math.min(1, k * 3) : 1),
        { alpha: h.caida ? .3 + .7 * k : .45 + .55 * k, luz: L ? L[1] * k : 0, suave: suelo, rot: h.rot || 0 });
    }
  }
  drawAgujeros();   // v0.70: agujeros negros del Orbe del vacío, en el suelo
  drawPlumaSuelo();   // v0.85: tinta ardiendo y prisiones de la Pluma de las Runas
  drawMagiasSuelo();   // v0.72: santuario, raíces, grietas y avisos de las magias del Nigromante
  drawGolond();   // v0.82: flechas clavadas y golondrinas que vuelven
  for (const it of G.pickups) if (it.kind !== 'coin') drawPickup(it);
  for (const it of G.pickups) if (it.kind === 'coin') drawPickup(it);
  const ents = [...G.props, ...G.enemies, G.player].sort((a, b) => a.y - b.y);
  for (const e of ents) {
    if (e === G.player) { if (!(G.over && !G.won) || (ANIM[e.spr] && ANIM[e.spr].muerte)) drawPlayer(e); }   // con animación de muerte se le ve caer
    else if (e.kind && !e.isBoss) drawProp(e);
    else drawEnemy(e);
  }
  drawPet();
  drawStyles();
  drawFlamer();
  for (const T of G.tornados) {
    ctx.strokeStyle = 'rgba(200,240,224,.6)'; ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(T.x, T.y - i * 10, 12 + i * 7, 5 + i * 2, 0, G.time * 9 + i, G.time * 9 + i + 4); ctx.stroke(); }
  }
  drawOndas();   // v0.71: ondas de las habilidades
  drawSilencio();   // v0.83: cortes suspendidos de la Hoja del Silencio
  drawPluma();   // v0.85: el trazo y los hechizos de la Pluma de las Runas
  for (const pt of G.parts) {
    // efecto de ataque con hoja (v0.64): «pre» segundos en bucle de reposo y luego el golpe una vez
    if (pt.fx) { if (!BAJO.has(pt.fx)) drawFxPart(pt); continue; }
    // copia fantasma de un jefe que embiste
    if (pt.ghost) { drawSpr(pt.ghost, pt.x, pt.y, pt.s, { alpha: .5 * pt.life / pt.max, tint: '#c77dff', flip: pt.flip }); continue; }
    if (pt.muerte) {   // enemigo con hoja de animación: cae con sus propios cuadros y se desvanece al final
      drawSpr(animKey(pt.spr, 'muerte', pt.max - pt.life, true), pt.x, pt.y, pt.s, { flip: pt.flip, alpha: Math.min(1, pt.life / .3), tint: pt.tint });
      continue;
    }
    if (pt.spr) {   // cuerpo de un enemigo que muere: blanco, se aplasta y se ensancha
      const k = 1 - pt.life / pt.max;
      drawSpr(pt.spr, pt.x, pt.y + k * 6, pt.s, { flip: pt.flip, white: true, sx: 1 + k * .6, sy: Math.max(.05, 1 - k), alpha: Math.max(0, 1 - k * .7) });
      continue;
    }
    // v0.64: las chispas se achican al apagarse, y las de fuego y magia brillan (se suman a la luz) en vez de tapar el suelo
    const vida = Math.max(0, pt.life / pt.max), sz = pt.size > 3 ? pt.size * (.45 + .55 * vida) : pt.size;
    const brilla = CHISPA.has(pt.color);
    if (brilla) ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = brilla ? vida * .85 : vida; ctx.fillStyle = pt.color;
    if (brilla && sz > 4) { const r = sz * 1.3; ctx.drawImage(puntoLuz(pt.color), pt.x - r, pt.y - r, r * 2, r * 2); }   // las grandes son llamaradas redondas, no cuadros
    else ctx.fillRect(pt.x - sz / 2, pt.y - sz / 2, sz, sz);
    if (brilla) ctx.globalCompositeOperation = 'source-over';
  }
  ctx.globalAlpha = 1;
  drawVfx();
  drawMotesFlat();
  ctx.fillStyle = '#0c0b11';
  for (const r of G.rooms) if (!r.visited) ctx.fillRect(r.x * TILE + TILE * .5, r.y * TILE + TILE * .5, (r.w - 1) * TILE, (r.h - 1) * TILE);

  // oscuridad alrededor del jugador
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  veloCongelado(w, h);   // v0.83: Instante eterno
  const px = (G.player.x - camX) * zoom + w / 2, py = (G.player.y - camY) * zoom + h / 2;
  let [r0, r1, al] = FLOORS[G.fi].light, lk = FLOORS[G.fi].horror ? .8 : 1;
  // en los pasillos solo ves cerca de ti y la lava apenas alumbra
  if (G.corK > .01) { const k = G.corK; r0 += (28 - r0) * k; r1 += (Math.min(r1, 150) - r1) * k; al += (.99 - al) * k; lk *= 1 - .85 * k; }
  if (G.darkT > 0) { r0 = 34; r1 = 150; al = .985; lk = .35; }
  else if (pact('dark')) { r0 = 40; r1 = 175; al = .98; lk = .45; }
  drawLighting(w, h, camX, camY, px, py, r0, r1, al, lk);
  drawCheatRoom(w, h, camX, camY, zoom);

  // por encima de la oscuridad: lo que el jugador necesita ver para esquivar
  worldT();
  drawMotesGlow();
  // las puertas anuncian su premio: el símbolo de la sala especial aún sin visitar, junto a la pared que da hacia ella
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '700 22px "Chakra Petch", ui-monospace, monospace';
  for (const r of G.rooms) {
    if (!r.visited) continue;
    for (const n of r.links) {
      if (n.visited || n.type === 'secret') continue;
      const ic = roomIcon(n); if (!ic) continue;
      const x = clamp(n.cx, r.x * TILE + TILE * 2, (r.x + r.w) * TILE - TILE * 2), y = clamp(n.cy, r.y * TILE + TILE * 2, (r.y + r.h) * TILE - TILE * 2);
      const a = .7 + .25 * Math.sin(G.time * 3);
      ctx.globalAlpha = a * .8; ctx.fillStyle = '#0c0b11'; ctx.beginPath(); ctx.arc(x, y, 16, 0, TAU); ctx.fill();
      ctx.globalAlpha = a; ctx.strokeStyle = ic[1]; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = ic[1]; ctx.fillText(ic[0], x, y + 1);
    }
  }
  ctx.globalAlpha = 1;
  if (FLOORS[G.fi].horror || G.darkT > 0 || pact('dark')) {
    for (const e of G.enemies) {
      if (e.isBoss) continue;
      ctx.fillStyle = `rgba(255,60,60,${.55 + .3 * Math.sin(G.time * 5 + e.wob)})`;
      ctx.fillRect(e.x - 5, e.y - 5, 3, 3); ctx.fillRect(e.x + 2, e.y - 5, 3, 3);
    }
    const B = G.enemies.find(e => e.isBoss);
    // v0.65: un jefe con hoja HD no lleva el punto rojo encima: brilla suave donde tiene el ojo (solo se nota en la oscuridad)
    if (B && BOSSES[B.kind].spr && !BOSSES[B.kind].look) luzSuelo(B.x, B.y - 12, 26, BOSSES[B.kind].ojo || '255,40,30', .35 + .1 * Math.sin(G.time * 4));
    else if (B) { ctx.fillStyle = '#ff3a2a'; ctx.beginPath(); ctx.arc(B.x, B.y, 6, 0, TAU); ctx.fill(); }
  }
  for (const it of G.pickups) if (it.kind === 'portal' && Math.random() < .3) G.parts.push({ x: it.x + rand(-20, 20), y: it.y + rand(-28, 28), vx: 0, vy: -40, life: .6, max: .6, color: '#c77dff', size: 3 });
  // «!»: este enemigo está a punto de atacar
  ctx.font = '800 18px "Chakra Petch", ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const e of G.enemies) {
    if (!(e.tele > 0) || e.dead) continue;
    const y = e.isBoss ? e.y - 72 : e.y - e.r - (e.isSub ? 34 : 18) - (e.lift || 0);
    ctx.fillStyle = Math.floor(G.time * 14) % 2 ? '#ffd27a' : '#d4474b';
    ctx.fillText('!', e.x, y);
  }
  drawZonasAire();   // v0.65: redes y sacos en vuelo, arañas colgando (16b-zonas-de-jefe.js)
  for (const m of G.markers) {
    // v0.65: los limos nacen de un huevo que late
    if (HUEVO.has(m.type)) { const q = 1 + .08 * Math.sin(G.time * 18); drawSpr('l_huevo~reposo~0', m.x, m.y - 6, (m.type === 'mini' ? 1.1 : 1.6) * Math.min(1, .5 + (.8 - m.t) * 2), { sx: q, sy: 2 - q }); continue; }
    const k = 1 - m.t % .4 / .4, big = m.type === 'boss' || m.type === 'sub' || m.type === 'elem';
    ctx.strokeStyle = big ? 'rgba(199,125,255,.8)' : m.elite ? 'rgba(255,210,122,.9)' : 'rgba(212,71,75,.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(m.x, m.y, (big ? 40 : 14) * (.5 + k * .6), 0, TAU); ctx.stroke();
  }
  for (const b of G.beams) {
    if (b.hilo) { drawHilo(b); continue; }
    if (b.rayo && ANIM.d_rayo) { drawRayo(b); continue; }
    const ex = b.x + Math.cos(b.a) * 900, ey = b.y + Math.sin(b.a) * 900;
    if (!b.on) { ctx.strokeStyle = 'rgba(255,60,40,.55)'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]); ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(ex, ey); ctx.stroke(); ctx.setLineDash([]); }
    else {
      ctx.strokeStyle = 'rgba(255,60,40,.45)'; ctx.lineWidth = 26; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.strokeStyle = '#ffe0c8'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(ex, ey); ctx.stroke();
    }
  }
  for (const pr of G.proj) {
    if (pr.owner === 'player') estelaProy(pr);   // v0.71: cola detrás de lo que disparas
    if (pr.kind === 'ball' && pr.owner === 'player' && drawFlecha(pr)) continue;   // v0.68: bala del mosquete HD
    // v0.64: flechas de enemigos con dibujo propio (diagonales en el PNG: +45°)
    // v0.64: lo que vuela lleva sombra en el suelo y, si es de energía, alumbra lo que tiene debajo
    if (pr.anim || pr.spr) {
      const key = pr.anim || pr.spr, L = fxLuz(key), ss = pr.ss || 2.3;
      sombraSuelo(pr.x, pr.y + 14, 3 + ss * 2, .22);
      if (L && L[2]) luzSuelo(pr.x, pr.y + 10, ss * 16, L[0], L[2] * .3);
      if (pr.anim) drawSpr(animKey(pr.anim, 'reposo', G.time + pr.x * .01), pr.x, pr.y, ss, { rot: pr.gira ? G.time * pr.gira : Math.atan2(pr.vy, pr.vx) + (pr.rotOff || 0), luz: L ? L[1] : 0 });
      else drawSpr(pr.spr, pr.x, pr.y, ss, { rot: Math.atan2(pr.vy, pr.vx) + Math.PI / 4 });
      continue;
    }
    // v0.64: balas de enemigos = orbe de energía teñido del color del ataque, que late
    if (pr.owner === 'enemy' && pr.kind === 'orb') {
      const f = 1 + 2 * (Math.floor((pr.life + pr.x * .01) * 8) % 2);   // alterna los dos cuadros medianos
      sombraSuelo(pr.x, pr.y + 12, 2 + pr.r * .6, .16);
      drawSpr('orbe~reposo~' + f, pr.x, pr.y, pr.r * .32, { tint: pr.color });
      continue;
    }
    if (pr.kind === 'boomer') {
      ctx.save(); ctx.translate(pr.x, pr.y); ctx.rotate(pr.spinA || 0);
      ctx.fillStyle = pr.color; ctx.beginPath(); ctx.moveTo(-10, -9); ctx.lineTo(4, 0); ctx.lineTo(-10, 9); ctx.lineTo(-5, 0); ctx.fill();
      ctx.restore(); continue;
    } else if (pr.kind === 'sickle') {
      ctx.save(); ctx.translate(pr.x, pr.y); ctx.rotate(pr.spinA || 0);
      ctx.strokeStyle = pr.color; ctx.lineWidth = pr.big ? 5 : 3.5; ctx.beginPath(); ctx.arc(0, 0, pr.r, 0, 2.6); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, pr.r, Math.PI, Math.PI + 2.6); ctx.stroke();
      ctx.restore(); continue;
    } else if (pr.kind === 'ball') {
      ctx.fillStyle = 'rgba(255,230,160,.25)'; ctx.beginPath(); ctx.arc(pr.x - pr.vx * .012, pr.y - pr.vy * .012, pr.r + 3, 0, TAU); ctx.fill();
      ctx.fillStyle = pr.color; ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r, 0, TAU); ctx.fill();
      continue;
    }
    if (pr.owner === 'player' && pr.src && pr.src.el && Math.random() < .3) {
      const el = pr.src.el, c = ELEMS[el].c;
      G.parts.push({ x: pr.x, y: pr.y, vx: el === 'air' ? rand(-50, 50) : rand(-10, 10), vy: el === 'fire' ? rand(-60, -30) : rand(-10, 10), g: el === 'water' ? 400 : el === 'earth' ? 300 : 0, life: .35, max: .35, color: c, size: 2.5 });
    }
    if (pr.kind === 'arrow' && drawPua(pr)) continue;   // v0.67: púas del escudo HD
    if ((pr.kind === 'arrow' || pr.kind === 'power') && drawFlecha(pr)) continue;   // v0.68: flechas HD
    if (pr.kind === 'arrow') {
      const a = Math.atan2(pr.vy, pr.vx);
      // estela de la flecha
      const tc = pr.src && pr.src.el ? ELEMS[pr.src.el].c : pr.color;
      ctx.strokeStyle = hexA(tc && tc[0] === '#' && tc.length === 7 ? tc : '#ece4cf', .45); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(pr.x - pr.vx * .045, pr.y - pr.vy * .045); ctx.lineTo(pr.x, pr.y); ctx.stroke();
      ctx.save(); ctx.translate(pr.x, pr.y); ctx.rotate(a);
      ctx.fillStyle = '#cdb894'; ctx.fillRect(-12, -1, 16, 2);
      ctx.fillStyle = pr.color; ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(2, -3.5); ctx.lineTo(2, 3.5); ctx.fill();
      ctx.restore();
    } else if (pr.kind === 'wave') {
      if (pr.fx === 'tsunami' && drawOlaHD(pr)) continue;   // v0.66: ola dibujada
      const a = Math.atan2(pr.vy, pr.vx);
      ctx.strokeStyle = `rgba(236,228,207,${clamp(pr.life * 2, 0, .9)})`; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(pr.x - Math.cos(a) * 8, pr.y - Math.sin(a) * 8, 14, a - 1.1, a + 1.1); ctx.stroke();
    } else if (pr.kind === 'magic') {
      // estela de orbes que se desvanecen
      for (let j = 3; j >= 1; j--) { ctx.fillStyle = pr.color + (j === 3 ? '22' : j === 2 ? '33' : '55'); ctx.beginPath(); ctx.arc(pr.x - pr.vx * .018 * j, pr.y - pr.vy * .018 * j, pr.r * (1 - j * .18), 0, TAU); ctx.fill(); }
      ctx.fillStyle = pr.color + '55'; ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r * 1.9, 0, TAU); ctx.fill();
      ctx.fillStyle = pr.color; ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(pr.x - 1.5, pr.y - 1.5, 3, 3);
    } else if (pr.kind === 'power') {
      ctx.fillStyle = 'rgba(255,230,160,.4)'; ctx.beginPath(); ctx.arc(pr.x, pr.y, 12, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(pr.x, pr.y, 6, 0, TAU); ctx.fill();
    } else if (pr.kind === 'web') {
      // v0.65: bola de telaraña dibujada (hilos hacia atrás); la de la Reina rompe escudos y lleva un halo blanco
      if (pr.shred) { ctx.strokeStyle = `rgba(255,255,255,${.5 + .3 * Math.sin(G.time * 14)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r + 4, 0, TAU); ctx.stroke(); }
      drawSpr(animKey('telarana', 'reposo', G.time + pr.r), pr.x, pr.y, pr.r * .34, { rot: Math.atan2(pr.vy, pr.vx) });
    } else {
      ctx.fillStyle = pr.color; ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r * .45, 0, TAU); ctx.fill();
    }
  }

  for (const b of G.bolts) {
    ctx.strokeStyle = `rgba(255,226,122,${b.life / .18})`; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(b.x1, b.y1);
    for (let i = 1; i < 6; i++) { const k = i / 6; ctx.lineTo(b.x1 + (b.x2 - b.x1) * k + rand(-8, 8), b.y1 + (b.y2 - b.y1) * k + rand(-8, 8)); }
    ctx.lineTo(b.x2, b.y2); ctx.stroke();
  }
  if (G.interact && !G.over && !G.gam) {
    const it = G.interact;
    const key = touch.on ? '' : 'E · ';
    let line1 = '', line2 = '', col = '#ece4cf';
    if (it.kind === 'chest') { line1 = key + tr('Abrir cofre'); if (it.gold) { line2 = G.keys > 0 ? tr('Cofre dorado: usa 1 llave') : tr('Cofre dorado: necesitas una llave'); col = '#e3a24a'; } }
    else if (it.kind === 'weapon') { line1 = key + tr('Tomar ') + it.weapon.name; line2 = RARITY[it.weapon.rarity].n + ' · ' + weaponStats(it.weapon); col = RARITY[it.weapon.rarity].c; }
    else if (it.kind === 'armor') { line1 = key + tr`Equipar ${ARMOR.n} ${'★'.repeat(it.stars)}`; line2 = armorDesc(it.stars) + (G.player.armor ? tr` · ahora llevas ${'★'.repeat(G.player.armor)}` : ''); col = RARITY['s' + it.stars].c; }
    else if (it.kind === 'relic') { line1 = key + tr('Tomar ') + RELICS[it.relic].n; line2 = RELICS[it.relic].d; col = RELICS[it.relic].c; }
    else if (it.kind === 'altar') { line1 = key + tr('Elegir una reliquia'); col = '#c77dff'; }
    else if (it.kind === 'totem') { const E = ELEMS[it.el]; line1 = key + tr`Tótem de ${E.n.toLowerCase()}: desafiar al Elemental`; line2 = tr`Muy difícil · ${E.hitd} · suelta 1 cristal`; col = E.c; }
    else if (it.kind === 'note') { line1 = key + tr('Leer nota'); line2 = SAVE.notes[it.id] ? tr('Ya está en tu diario') : tr('Una página del diario'); col = '#d8c8a8'; }
    else if (it.kind === 'exit') { line1 = key + tr('Salir victorioso'); line2 = tr`Terminar la partida en el piso ${G.floor}`; col = '#ffd27a'; }
    else if (it.kind === 'forge') { line1 = key + tr('Forja: mejorar armas'); line2 = tr('Daño, cadencia, carga y energía (armas de 1★ a 4★)'); col = '#ff8a3a'; }
    else if (ROOM_OBJ[it.kind]) [line1, line2, col] = ROOM_OBJ[it.kind].aviso(it, key);
    else if (it.kind === 'portal') { line1 = key + tr`Descender al piso ${G.floor + 1}`; col = '#c77dff'; }
    else if (it.kind === 'shop') {
      const s = it.item;
      const nm = s.t === 'potion' ? tr('Poción (+3 vida)') : s.t === 'key' ? tr('Llave') : s.t === 'relic' ? RELICS[s.relic].n : s.weapon.name;
      line1 = key + tr`Comprar ${nm} · ${s.price} monedas`;
      line2 = s.t === 'relic' ? RELICS[s.relic].d : s.t === 'weapon' ? RARITY[s.weapon.rarity].n + ' · ' + weaponStats(s.weapon) : '';
      col = G.coins >= s.price ? '#f0c040' : '#9d95ab';
    }
    ctx.font = '400 10px "Chakra Petch", ui-monospace, monospace';
    const w2 = ctx.measureText(line2).width;
    ctx.font = '600 12px "Chakra Petch", ui-monospace, monospace';
    const tw = Math.max(ctx.measureText(line1).width, w2) + 16;
    const by = it.y - 50;
    ctx.fillStyle = 'rgba(12,11,17,.88)'; ctx.fillRect(it.x - tw / 2, by - 12, tw, line2 ? 36 : 22);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = col; ctx.fillText(line1, it.x, by - 1);
    if (line2) { ctx.font = '400 10px "Chakra Petch", ui-monospace, monospace'; ctx.fillStyle = '#9d95ab'; ctx.fillText(line2, it.x, by + 14); }
  }
  for (const t of G.texts) {
    ctx.globalAlpha = Math.min(1, t.life * 2);
    hudText(t.txt, t.x, t.y, Math.round(t.size * escalaTexto(t)), t.color, 'center');   // v0.71: aparece grande y se asienta   // v0.70: texto guardado (los números de daño se repiten mucho)
  }
  ctx.globalAlpha = 1;

  // el panel se dibuja en un espacio «virtual» más grande y se encoge (uiScale) para que en un celular ocupe menos
  const k = uiScale(w, h);
  touchPadW = touch.on ? 270 * touchScale(w, h) / k + 14 : 0;
  ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0);
  drawHUD(w / k, h / k);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawStick();
  layoutTouch(w, h);
}
// tamaño del panel y de los botones según la pantalla: 1 en computador; en un celular, más chicos
const uiScale = (w, h) => Math.min(w, h) >= 500 ? 1 : clamp(Math.min(w, h) / 520, .68, 1);
const touchScale = (w, h) => Math.min(w, h) >= 500 ? 1 : Math.min(w, h) <= 420 && w > h ? .66 : .76;
let touchPadW = 0;   // ancho (en el espacio del panel) que ocupan los botones táctiles abajo a la derecha
// joystick táctil: en coordenadas de pantalla, sin escalar
function drawStick() {
  if (touch.stickId === null) return;
  ctx.strokeStyle = 'rgba(236,228,207,.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(touch.ox, touch.oy, 46, 0, TAU); ctx.stroke();
  const dx = touch.x - touch.ox, dy = touch.y - touch.oy, l = Math.min(46, Math.hypot(dx, dy)), a = Math.atan2(dy, dx);
  ctx.fillStyle = 'rgba(236,228,207,.3)'; ctx.beginPath(); ctx.arc(touch.ox + Math.cos(a) * l, touch.oy + Math.sin(a) * l, 20, 0, TAU); ctx.fill();
}
// botones táctiles: en vertical suben por encima de la barra de armas; la pausa va justo bajo el panel
let touchLay = '';
function layoutTouch(w, h) {
  if (!touch.on) return;
  const u = uiScale(w, h), s = touchScale(w, h);
  const key = [hudVertical(w / u, h / u) ? Math.round(60 * u) : 0, Math.round(G.hudBottom * u + 8), s].join(':');
  if (key === touchLay) return;
  touchLay = key; const [tb, top] = key.split(':');
  const T = $('touch'); T.style.setProperty('--tb', tb + 'px'); T.style.setProperty('--ts', s);
  $('bPause').style.top = top + 'px';
}

let last = performance.now();
function loop(now) {
  const raw = now - last, dt = Math.min(.033, raw / 1000); last = now;
  // v0.70: si el aparato va lento (menos de 30 fps), el juego hace 2 o 3 pasos cortos por fotograma para que
  // todo se mueva a la velocidad de siempre (antes, a 20 fps el juego entero iba a cámara lenta)
  const tReal = Math.min(.1, raw / 1000), pasos = Math.max(1, Math.ceil(tReal / .034));
  // (los fotogramas muy lentos también cuentan: antes, si pasaban de 200 ms, la calidad nunca bajaba)
  if (started && !paused && G && raw < 1000 && (SAVE.opt.gfx || 'auto') === 'auto' && QL > 0) {
    setPerfEma(perfEma * .94 + Math.min(raw, 100) * .06);
    setSlowT(perfEma > 21 ? slowT + raw / 1000 : 0);   // v0.70: baja la calidad antes (bajo ~48 fps durante 1,5 s)
    if (slowT > 1.5) { setQL(QL - 1); setSlowT(0); setPerfEma(16); resize(); }
  }
  if (started && !paused && G) for (let i = 0; i < pasos; i++) update(pasos > 1 ? tReal / pasos : dt);
  if (started && G && G.gam) gamTick(dt);
  try { musicTick(); } catch (_) {}
  render();
  if (SAVE.opt.fps) drawFps(raw);
  requestAnimationFrame(loop);
}
// contador de FPS (Opciones): sirve para medir el rendimiento real en tu aparato
let fpsEma = 16.7;
function drawFps(raw) {
  if (raw > 0 && raw < 500) fpsEma = fpsEma * .95 + raw * .05;
  const fps = Math.round(1000 / fpsEma);
  ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(4, 4, 96, 18);
  ctx.font = '600 12px ui-monospace, monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = fps >= 55 ? '#6cc46a' : fps >= 30 ? '#e3a24a' : '#d4474b';
  ctx.fillText(tr`${fps} FPS · Q${gfxLevel()}`, 9, 13);
  ctx.restore();
}
requestAnimationFrame(loop);

// envoltorio del dibujo: durante la apuesta la cámara se acerca a la mesa
function render() {
  if (!G || !G.gam) { render0(); return; }
  const e = gamEase(), it = G.gam.it, z0 = zoom, cx = G.cam.x, cy = G.cam.y;
  setZoom(z0 * (1 + 1.5 * e)); G.cam.x = cx + (it.x - cx) * e; G.cam.y = cy + (it.y - 18 - cy) * e;
  try { render0(); } finally { setZoom(z0); G.cam.x = cx; G.cam.y = cy; }
}

export { drawWeapon, render };
