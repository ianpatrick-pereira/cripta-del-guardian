// v0.85: Pluma de las Runas (diseño con Patrick: «dibujar hechizos»). Arma única del Nigromante; se gana en la
// biblioteca del piso 1 venciendo a El Escriba Ciego (01e-jefes/escriba.js, sala 01d-salas/biblioteca.js).
// - Clic izquierdo: tinta mágica (un proyectil normal, 01c-armas/pluma.js).
// - Clic derecho mantenido: dibujas con el ratón; al soltar, la figura decide el hechizo (RUNA_COSTE de energía):
//     línea     → Rayo: atraviesa todo en la dirección del trazo (×RAYO_K)
//     círculo   → Prisión: encierra lo que quede dentro (no se mueven ni te ven; jefes solo frenados) y daña (×PRISION_K)
//     zigzag    → Tormenta: TORMENTA_N rayos del cielo sobre los enemigos cerca del trazo (×TORMENTA_K cada uno)
//     triángulo → Fuego: explosión del tamaño del triángulo que deja quemaduras (×FUEGO_K)
//     C (arco)  → Muro: un muro de tinta con la forma del trazo que para las balas enemigas y frena y daña a quien lo toca
//     círculo a tu alrededor → Escudo: barrera de ESCUDO_N golpes, ESCUDO_T s (como la del Tomo: las balas rebotan)
//     V         → Salto de tinta: te teletransportas a la punta de la V (hasta SALTO_MAX px de ti)
//     espiral   → Vórtice: atrae a los enemigos al centro VORTICE_T s y los daña poco a poco
//     garabato  → Borrón: rayar fuerte en un sitio borra las balas enemigas de alrededor
//     punto     → Descarga: un toque sin mover el ratón; al rato cae del cielo una descarga enorme (PUNTO_COSTE de energía,
//                 recarga PUNTO_CD s)
//     T         → Reloj parado: el tiempo se detiene TIEMPO_T s (TIEMPO_COSTE de energía, recarga TIEMPO_CD s; idea de Patrick)
//   (C, Escudo, V, espiral, garabato y punto: ideas de Patrick, v0.85)
//   Funciona con cualquier clase.
// - Solo el Nigromante: R «Escritura prohibida» (ESCRITURA_T s, recarga ESCRITURA_CD): las runas no gastan energía,
//   salen dobles y la tinta del trazo queda ardiendo en el suelo TINTA_T s.
// Hojas de Patrick (v0.85): pluma, pl_tinta, pl_salpica, pl_runa, pl_hechizos, escritura_trans (y escritura); sin ellas, por código.
import { tr } from './00b-textos.js';
import { ctx } from './00-inicio.js';
import { TAU, rand } from './01-utilidades.js';
import { ANIM, drawSpr } from './02-pixel-art.js';
import { noise, sfx } from './05-audio.js';
import { G } from './07-estado.js';
import { addText, burst, shake, showBanner } from './09-efectos.js';
import { dmgMul } from './11-jugador.js';
import { hurtEnemy } from './14-enemigos.js';
import { quemar } from './26b-ninja.js';
import { hitsWall } from './08-colisiones.js';

const RUNA_COSTE = 10, RUNA_CD = .5, TRAZO_MIN = 50, TRAZO_MAX = 80;
const RAYO_K = 4, RAYO_LARGO = 560, RAYO_ANCHO = 22;
const PRISION_K = 2, PRISION_T = 3.5, PRISION_RMIN = 50, PRISION_RMAX = 170;
const TORMENTA_K = 2.5, TORMENTA_N = 6, TORMENTA_R = 220, TORMENTA_AREA = 42;
const FUEGO_K = 4, FUEGO_RMIN = 50, FUEGO_RMAX = 150;
const TIEMPO_T = 10, TIEMPO_COSTE = 40, TIEMPO_CD = 60;
const PUNTO_MAX = 14, PUNTO_COSTE = 25, PUNTO_CD = 6, DESCARGA_R = 170, DESCARGA_K = 7, DESCARGA_AVISO = .7;
const VORTICE_T = 3, VORTICE_R = 180, VORTICE_K = .3, VORTICE_TIRA = 150, BORRON_R = 130, GARABATO_DENSO = 5, SALTO_MAX = 360;
const MURO_T = 6, MURO_K = .5, MURO_ANCHO = 14, ESCUDO_T = 5, ESCUDO_N = 3;
const ESCRITURA_T = 20, ESCRITURA_CD = 90, TINTA_T = 3, TINTA_K = .6;
const PL_VIOLETA = '#b070ff', PL_TINTA = '#7a3cff';
const RUNA_NOMBRE = { linea: tr('Rayo'), circulo: tr('Prisión'), zigzag: tr('Tormenta'), triangulo: tr('Fuego'), arco: tr('Muro'), escudo: tr('Escudo'),
  salto: tr('Salto de tinta'), espiral: tr('Vórtice'), garabato: tr('Borrón'), punto: tr('Descarga'), te: tr('Reloj parado') };

const conPluma = p => { const w = p.slots[p.cur]; return !!(w && w.id === 'pluma'); };
const enEscritura = p => (p.escrituraT || 0) > G.time && p.char === 'necro' && conPluma(p);
const efectos = () => G.runas || (G.runas = []);
const danoRuna = (p, k) => { const w = p.slots[p.cur]; return Math.max(1, Math.round(w.dmg * k * dmgMul())); };

/** cada fotograma con la pluma en la mano: on = clic derecho apretado. Mientras dura, guarda el trazo; al soltar, lanza */
function trazarPluma(p, on) {
  if (on) {
    const x = p.x + Math.cos(p.aim) * p.aimD, y = p.y + Math.sin(p.aim) * p.aimD;
    const T = p.trazo || (p.trazo = []), u = T[T.length - 1];
    if (!u || Math.hypot(x - u.x, y - u.y) > 5) {
      T.push({ x, y });
      if (T.length > 400) T.shift();
      if (T.length % 6 === 0) sfx(900 + T.length * 3, .03, 'sine', .012, 200);
    }
    return;
  }
  if (!p.trazo) return;
  const T = p.trazo; p.trazo = null;
  if (!T.length) return;
  lanzarRuna(p, T);
}

// ---------- reconocer la figura ----------
/** reparte n puntos a la misma distancia a lo largo del trazo */
function remuestrear(T, n) {
  let L = 0; for (let i = 1; i < T.length; i++) L += Math.hypot(T[i].x - T[i - 1].x, T[i].y - T[i - 1].y);
  const paso = L / (n - 1), out = [{ ...T[0] }]; let acum = 0;
  for (let i = 1; i < T.length && out.length < n; i++) {
    let a = T[i - 1]; const b = T[i]; let d = Math.hypot(b.x - a.x, b.y - a.y);
    while (acum + d >= paso && out.length < n) {
      const k = (paso - acum) / d, q = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
      out.push(q); a = q; d = Math.hypot(b.x - a.x, b.y - a.y); acum = 0;
    }
    acum += d;
  }
  while (out.length < n) out.push({ ...T[T.length - 1] });
  return { pts: out, L };
}
const difAng = (a, b) => { let d = b - a; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; };
/** 'linea' | 'circulo' | 'zigzag' | 'triangulo' | null, con el centro, el tamaño y la dirección del trazo */
function reconocer(T) {
  let L0 = 0; for (let i = 1; i < T.length; i++) L0 += Math.hypot(T[i].x - T[i - 1].x, T[i].y - T[i - 1].y);
  const u = T[T.length - 1];
  if (L0 < PUNTO_MAX) return { tipo: 'punto', cx: u.x, cy: u.y, R: 0, a: 0, x0: u.x, y0: u.y, L: L0 };   // un toque sin mover el ratón
  const { pts, L } = remuestrear(T, 32);
  if (L < TRAZO_MIN) return null;
  const a0 = pts[0], a1 = pts[pts.length - 1], D = Math.hypot(a1.x - a0.x, a1.y - a0.y);
  const cx = pts.reduce((s, q) => s + q.x, 0) / pts.length, cy = pts.reduce((s, q) => s + q.y, 0) / pts.length;
  const R = pts.reduce((s, q) => s + Math.hypot(q.x - cx, q.y - cy), 0) / pts.length;
  const base = { cx, cy, R, a: Math.atan2(a1.y - a0.y, a1.x - a0.x), x0: a0.x, y0: a0.y, L };
  if (D / L > .82) return { tipo: 'linea', ...base };
  // giros: cambio de dirección entre tramos de 2 puntos. «esquinas» = tramos con giro fuerte (una curva suave no tiene);
  // «vueltas» = picos (giro fuerte medido sobre dos tramos, los seguidos cuentan como uno)
  const dir = []; for (let i = 0; i + 2 < pts.length; i += 2) dir.push(Math.atan2(pts[i + 2].y - pts[i].y, pts[i + 2].x - pts[i].x));
  let esquinas = 0, vueltas = 0, total = 0, pico = -1, enPico = false, mayor = 0;
  for (let i = 1; i < dir.length; i++) {
    const g = difAng(dir[i - 1], dir[i]); total += g;
    if (Math.abs(g) > .85) esquinas++;
    const g2 = i + 1 < dir.length ? Math.abs(difAng(dir[i - 1], dir[i + 1])) : Math.abs(g);
    if (g2 > 1.6) { if (!enPico) vueltas++; enPico = true; if (g2 > mayor) { mayor = g2; pico = i; } } else enPico = false;
  }
  const giro = Math.abs(total);
  if (esGarabato(T, L)) return { tipo: 'garabato', ...base };   // rayar fuerte en un punto
  if (giro > 8.5 && D / L > .05) return { tipo: 'espiral', ...base };
  // cerrada o casi una vuelta entera: círculo (o Escudo si te rodea) o triángulo (picos); una C gira menos y queda abierta
  if (esTe(pts, L)) return { tipo: 'te', ...base };
  if (D / L < .18 || giro > 5.2) return circuloOTri(vueltas >= 2 ? 'triangulo' : 'circulo', base);
  if (vueltas >= 2 && giro < 3.5) return { tipo: 'zigzag', ...base };
  if (vueltas === 0 && giro > 1.8) return { tipo: 'arco', ...base, pts };   // una C
  if (vueltas === 1 && pico >= 0) { const q = pts[Math.min(pts.length - 1, (pico + 1) * 2)]; return { tipo: 'salto', ...base, px: q.x, py: q.y }; }   // una V: su punta
  if (vueltas >= 1 && esquinas >= 2) return { tipo: 'zigzag', ...base };
  return null;
}

/** rayar de ida y vuelta en un sitio: mucho trazo para lo poco que ocupa y muchos cambios de sentido
 *  (con más puntos que reconocer, porque 32 no alcanzan para ver cada raya) */
function esGarabato(T, L) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const q of T) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
  if (L / Math.max(Math.hypot(x1 - x0, y1 - y0), 1) < GARABATO_DENSO) return false;
  const pts = remuestrear(T, 96).pts; let vueltas = 0;
  for (let i = 2; i < pts.length; i++) {
    const g = Math.abs(difAng(Math.atan2(pts[i - 1].y - pts[i - 2].y, pts[i - 1].x - pts[i - 2].x), Math.atan2(pts[i].y - pts[i - 1].y, pts[i].x - pts[i - 1].x)));
    if (g > 2) vueltas++;
  }
  return vueltas >= 4;
}

/** tramos rectos de un trazo (Ramer-Douglas-Peucker): los puntos donde dobla */
function tramosRectos(pts, tol) {
  const sale = [pts[0]];
  (function corta(i, j) {
    const a = pts[i], b = pts[j], d = Math.hypot(b.x - a.x, b.y - a.y) || 1; let k = -1, mx = tol;
    for (let m = i + 1; m < j; m++) { const h = Math.abs((b.x - a.x) * (a.y - pts[m].y) - (a.x - pts[m].x) * (b.y - a.y)) / d; if (h > mx) { mx = h; k = m; } }
    if (k < 0) { sale.push(b); return; }
    corta(i, k); corta(k, j);
  })(0, pts.length - 1);
  return sale;
}
/** una T de un solo trazo: tres tramos rectos, dos de ellos de ida y vuelta (la barra) y el otro en ángulo recto (el palo) */
function esTe(pts, L) {
  const q = tramosRectos(pts, L * .07);
  if (q.length !== 4) return false;
  const d = [0, 1, 2].map(i => Math.atan2(q[i + 1].y - q[i].y, q[i + 1].x - q[i].x));
  const l = [0, 1, 2].map(i => Math.hypot(q[i + 1].x - q[i].x, q[i + 1].y - q[i].y));
  if (Math.min(...l) < L * .15) return false;
  const g1 = Math.abs(difAng(d[0], d[1])), g2 = Math.abs(difAng(d[1], d[2]));
  const recto = g => g > 1.05 && g < 2.1, vuelta = g => g > 2.6;
  return (vuelta(g1) && recto(g2)) || (recto(g1) && vuelta(g2));
}

/** un círculo que te rodea (estás dentro) es un Escudo, no una Prisión */
function circuloOTri(tipo, base) {
  const p = G.player;
  if (tipo === 'circulo' && p && Math.hypot(p.x - base.cx, p.y - base.cy) < base.R * .85) return { tipo: 'escudo', ...base };
  return { tipo, ...base };
}

// ---------- los hechizos ----------
function lanzarRuna(p, T) {
  const f = reconocer(T);
  if (!f) { addText(p.x, p.y - 26, tr('Runa fallida'), '#9d95ab', 11); sfx(200, .15, 'sawtooth', .02, -80); return; }
  if ((p.runaCd || 0) > G.time) return;
  if (f.tipo === 'te' && (p.teCdT || 0) > G.time) { addText(p.x, p.y - 26, tr`Reloj parado: ${Math.ceil(p.teCdT - G.time)} s`, '#9d95ab', 11); return; }
  if (f.tipo === 'punto' && (p.puntoCdT || 0) > G.time) { addText(p.x, p.y - 26, tr`Descarga: ${Math.ceil(p.puntoCdT - G.time)} s`, '#9d95ab', 11); return; }
  if (f.tipo === 'salto' && Math.hypot(f.px - p.x, f.py - p.y) > SALTO_MAX) { addText(p.x, p.y - 26, tr('Demasiado lejos'), '#9d95ab', 11); return; }
  const gratis = enEscritura(p), coste = f.tipo === 'punto' ? PUNTO_COSTE : f.tipo === 'te' ? TIEMPO_COSTE : RUNA_COSTE;
  if (!gratis && p.en < coste) { addText(p.x, p.y - 26, tr`Runa: necesitas ${coste} de energía`, '#5aa4e8', 12); return; }
  if (!gratis) p.en -= coste;
  if (f.tipo === 'punto') p.puntoCdT = G.time + PUNTO_CD;
  if (f.tipo === 'te') p.teCdT = G.time + TIEMPO_CD;
  p.runaCd = G.time + RUNA_CD; p.runaAt = G.time;
  addText(p.x, p.y - 30, RUNA_NOMBRE[f.tipo], PL_VIOLETA, 13);
  const veces = gratis ? 2 : 1;
  for (let v = 0; v < veces; v++) RUNA_HECHIZO[f.tipo](p, f, v);
  if (gratis) efectos().push({ tipo: 'tinta', pts: remuestrear(T, 24).pts, t: 0, max: TINTA_T, tick: 0 });
  efectos().push({ tipo: 'trazo', pts: T.slice(), t: 0, max: .45 });
  if (ANIM.pl_runa) G.parts.push({ x: f.cx, y: f.cy, vx: 0, vy: 0, life: .4, max: .4, fx: 'pl_runa', s: 2.4, rot: 0, color: '', size: 0 });
}
const golpe = (e, dmg, a, kb = 120) => hurtEnemy(e, dmg, a, kb, { src: G.player.slots[G.player.cur], tecnica: true });
const RUNA_HECHIZO = {
  // rayo: del inicio del trazo hacia donde lo trazaste (en la segunda copia, en la dirección contraria)
  linea(p, f, v) {
    const a = f.a + (v ? Math.PI : 0), x0 = v ? f.x0 + Math.cos(f.a) * f.L : f.x0, y0 = v ? f.y0 + Math.sin(f.a) * f.L : f.y0;
    const x1 = x0 + Math.cos(a) * RAYO_LARGO, y1 = y0 + Math.sin(a) * RAYO_LARGO, dmg = danoRuna(p, RAYO_K);
    for (const e of G.enemies) {
      if (e.dead) continue;
      const t = Math.max(0, Math.min(1, ((e.x - x0) * (x1 - x0) + (e.y - y0) * (y1 - y0)) / (RAYO_LARGO * RAYO_LARGO)));
      if (Math.hypot(e.x - (x0 + (x1 - x0) * t), e.y - (y0 + (y1 - y0) * t)) < RAYO_ANCHO + e.r) golpe(e, dmg, a, 160);
    }
    efectos().push({ tipo: 'rayo', x0, y0, x1, y1, a, t: 0, max: .35 });
    shake(5); sfx(1800, .2, 'sawtooth', .04, -1400); noise(.1, .04, 3000);
  },
  // prisión: un círculo de runas donde dibujaste; lo que quede dentro no se mueve ni te ve
  circulo(p, f, v) {
    const R = Math.max(PRISION_RMIN, Math.min(PRISION_RMAX, f.R * 1.1)) * (v ? 1.25 : 1), dmg = danoRuna(p, PRISION_K);
    for (const e of G.enemies) {
      if (e.dead || Math.hypot(e.x - f.cx, e.y - f.cy) > R + e.r) continue;
      if (!v) golpe(e, dmg, Math.atan2(f.cy - e.y, f.cx - e.x), -60);
      e.slowT = Math.max(e.slowT || 0, PRISION_T); e.slowK = e.isBoss ? .5 : .02;
      if (!e.isBoss) e.aturdT = Math.max(e.aturdT || 0, PRISION_T);
    }
    efectos().push({ tipo: 'prision', x: f.cx, y: f.cy, R, t: 0, max: PRISION_T });
    sfx(500, .4, 'sine', .04, -200); sfx(1200, .3, 'triangle', .02, 300);
  },
  // tormenta: rayos del cielo, uno tras otro, sobre los enemigos más cerca del trazo
  zigzag(p, f, v) {
    const dmg = danoRuna(p, TORMENTA_K), cerca = G.enemies.filter(e => !e.dead && Math.hypot(e.x - f.cx, e.y - f.cy) < TORMENTA_R + f.R);
    for (let i = 0; i < TORMENTA_N; i++) {
      const e = cerca.length ? cerca[(i + v) % cerca.length] : null;
      const x = e ? e.x : f.cx + rand(-f.R, f.R), y = e ? e.y : f.cy + rand(-f.R, f.R);
      efectos().push({ tipo: 'tormenta', x, y, t: -(i * .12 + v * .06), max: .35, dmg, hecho: false });
    }
  },
  // muro: la tinta del trazo se queda de pie (la segunda copia dura más)
  arco(p, f, v) {
    if (v) { const M = efectos().filter(r => r.tipo === 'muro').pop(); if (M) M.max += MURO_T * .5; return; }
    efectos().push({ tipo: 'muro', pts: f.pts, t: 0, max: MURO_T, tick: 0 });
    sfx(260, .4, 'sine', .05, 200); noise(.15, .03, 700);
  },
  // escudo: una barrera de runas a tu alrededor (la segunda copia suma golpes)
  escudo(p, f, v) {
    p.bulwarkT = Math.max(p.bulwarkT || 0, ESCUDO_T); p.barreraN = (v ? p.barreraN || 0 : 0) + ESCUDO_N; p.escudoRunaT = G.time + ESCUDO_T;
    if (!v) { burst(p.x, p.y, PL_VIOLETA, 20, 160, 3); sfx(700, .4, 'triangle', .04, 300); }
  },
  // salto: a la punta de la V (si hay pared, no); la segunda copia no hace nada más
  salto(p, f, v) {
    if (v) return;
    if (hitsWall(f.px, f.py, p.r)) { addText(p.x, p.y - 26, tr('No hay sitio'), '#9d95ab', 11); return; }
    burst(p.x, p.y, PL_TINTA, 16, 160, 4); p.x = f.px; p.y = f.py; p.inv = Math.max(p.inv || 0, .3);
    burst(p.x, p.y, PL_VIOLETA, 16, 160, 4); sfx(1400, .15, 'sine', .04, -900);
    if (ANIM.pl_salpica) G.parts.push({ x: p.x, y: p.y, vx: 0, vy: 0, life: .35, max: .35, fx: 'pl_salpica', s: 2.2, rot: 0, color: '', size: 0 });
  },
  // vórtice: atrae al centro de la espiral (la segunda copia dura más)
  espiral(p, f, v) {
    if (v) { const M = efectos().filter(r => r.tipo === 'vortice').pop(); if (M) M.max += VORTICE_T * .5; return; }
    efectos().push({ tipo: 'vortice', x: f.cx, y: f.cy, t: 0, max: VORTICE_T, tick: 0 });
    sfx(200, .8, 'sine', .04, 400); noise(.5, .03, 500);
  },
  // borrón: borra las balas enemigas alrededor del garabato
  garabato(p, f, v) {
    const R = BORRON_R * (v ? 1.5 : 1);
    for (const pr of G.proj) if (pr.owner === 'enemy' && pr.life > 0 && Math.hypot(pr.x - f.cx, pr.y - f.cy) < R) { pr.life = 0; burst(pr.x, pr.y, PL_TINTA, 3, 60, 3); }
    efectos().push({ tipo: 'borron', x: f.cx, y: f.cy, R, t: 0, max: .4 });
    sfx(300, .2, 'sawtooth', .03, -200);
  },
  // reloj parado: el mundo se detiene (enemigos y sus balas quietos, como el Instante eterno de 26f); la copia doble no alarga
  te(p, f, v) {
    if (v) return;
    G.congeladoT = Math.max(G.congeladoT || 0, G.time + TIEMPO_T);
    showBanner(tr('Reloj parado'), PL_VIOLETA, tr('El tiempo se detiene'));
    burst(f.cx, f.cy, PL_VIOLETA, 40, 260, 4); shake(6); sfx(120, 1, 'sine', .06, 900); noise(.4, .04, 300);
  },
  // descarga: aviso en el suelo y luego cae del cielo (la segunda copia, un poco después y al lado)
  punto(p, f, v) {
    const a = rand(0, TAU), d = v ? 90 : 0;
    efectos().push({ tipo: 'descarga', x: f.cx + Math.cos(a) * d, y: f.cy + Math.sin(a) * d, t: -v * .3, max: DESCARGA_AVISO + .45, dmg: danoRuna(p, DESCARGA_K), hecho: false });
    sfx(80, DESCARGA_AVISO, 'sine', .05, 600);
  },
  // fuego: explosión del tamaño del triángulo que deja quemaduras
  triangulo(p, f, v) {
    const R = Math.max(FUEGO_RMIN, Math.min(FUEGO_RMAX, f.R * 1.3)) * (v ? 1.2 : 1), dmg = danoRuna(p, FUEGO_K * (v ? .5 : 1));
    for (const e of G.enemies) {
      if (e.dead || Math.hypot(e.x - f.cx, e.y - f.cy) > R + e.r) continue;
      golpe(e, dmg, Math.atan2(e.y - f.cy, e.x - f.cx), 220);
      quemar(e, 3, Math.max(1, Math.round(dmg * .15)));
    }
    efectos().push({ tipo: 'fuego', x: f.cx, y: f.cy, R, t: 0, max: .5 });
    burst(f.cx, f.cy, '#ff8a3a', 24, 260, 5, .5); burst(f.cx, f.cy, PL_VIOLETA, 12, 200, 4, .5);
    shake(8); noise(.25, .07, 600); sfx(120, .4, 'sawtooth', .05, -40);
  }
};

/** R con la pluma y el Nigromante: Escritura prohibida. true si la tecla era para esto */
function escrituraR(p) {
  if (!(p.char === 'necro' && conPluma(p))) return false;
  if (enEscritura(p)) return true;
  const falta = (p.escrituraCdT || 0) - G.time;
  if (falta > 0) { addText(p.x, p.y - 26, tr`Escritura prohibida: ${Math.ceil(falta)} s`, '#9d95ab', 11); return true; }
  p.escrituraT = G.time + ESCRITURA_T; p.escrituraIni = G.time; p.escrituraCdT = G.time + ESCRITURA_CD;
  showBanner(tr('Escritura prohibida'), PL_VIOLETA, tr('Runas gratis y dobles; la tinta arde en el suelo'));
  burst(p.x, p.y, PL_VIOLETA, 40, 240, 4); shake(6); sfx(300, .8, 'sine', .05, 600); noise(.3, .03, 800);
  return true;
}

function updatePluma(dt) {
  const L = G.runas; if (!L || !L.length) return;
  for (const r of L) {
    r.t += dt;
    if (r.tipo === 'tormenta' && !r.hecho && r.t >= 0) {
      r.hecho = true;
      for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - r.x, e.y - r.y) < TORMENTA_AREA + e.r) golpe(e, r.dmg, -Math.PI / 2, 60);
      shake(3); sfx(2200, .12, 'square', .03, -2000); noise(.08, .04, 4000);
    }
    if (r.tipo === 'descarga' && !r.hecho && r.t >= DESCARGA_AVISO) {
      r.hecho = true;
      for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - r.x, e.y - r.y) < DESCARGA_R + e.r) golpe(e, r.dmg, Math.atan2(e.y - r.y, e.x - r.x), 260);
      shake(14); noise(.4, .1, 600); sfx(60, .6, 'sawtooth', .07, -20); burst(r.x, r.y, PL_VIOLETA, 40, 360, 6, .6); burst(r.x, r.y, '#f0e6ff', 20, 240, 4, .4);
      continue;
    }
    if (r.tipo === 'vortice' && r.t > 0) {   // atrae y daña poco a poco
      r.tick -= dt; const pega = r.tick <= 0; if (pega) r.tick = .5;
      for (const e of G.enemies) {
        const d = Math.hypot(e.x - r.x, e.y - r.y);
        if (e.dead || d > VORTICE_R + e.r || d < 4) continue;
        const k = VORTICE_TIRA * (e.isBoss ? .25 : 1) * dt / d, nx = e.x - (e.x - r.x) * k, ny = e.y - (e.y - r.y) * k;
        if (!hitsWall(nx, ny, e.r)) { e.x = nx; e.y = ny; }
        if (pega) golpe(e, danoRuna(G.player, VORTICE_K), 0, 0);
      }
      continue;
    }
    if (r.tipo === 'muro') {   // para las balas enemigas; frena y daña a quien lo toca
      for (const pr of G.proj) if (pr.owner === 'enemy' && pr.life > 0 && r.pts.some(q => Math.hypot(pr.x - q.x, pr.y - q.y) < MURO_ANCHO + (pr.r || 4))) { pr.life = 0; burst(pr.x, pr.y, PL_VIOLETA, 4, 80, 3); }
      r.tick -= dt; const pega = r.tick <= 0; if (pega) r.tick = .5;
      for (const e of G.enemies) {
        if (e.dead || !r.pts.some(q => Math.hypot(e.x - q.x, e.y - q.y) < MURO_ANCHO + e.r)) continue;
        e.slowT = Math.max(e.slowT || 0, .3); e.slowK = e.isBoss ? .6 : .1;
        if (pega) golpe(e, danoRuna(G.player, MURO_K), 0, 90);
      }
      continue;
    }
    if (r.tipo === 'tinta' && r.t > 0) {   // tinta ardiendo del trazo (Escritura prohibida)
      r.tick -= dt; if (r.tick > 0) continue; r.tick = .4;
      const dmg = danoRuna(G.player, TINTA_K);
      for (const e of G.enemies) if (!e.dead && r.pts.some(q => Math.hypot(e.x - q.x, e.y - q.y) < 16 + e.r)) golpe(e, dmg, 0, 0);
    }
  }
  G.runas = L.filter(r => r.t < r.max);
}

// ---------- dibujo ----------
function linea(pts, ancho, color, alpha) {
  if (pts.length < 2) return;
  ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.lineWidth = ancho; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (const q of pts) ctx.lineTo(q.x, q.y); ctx.stroke();
  ctx.globalAlpha = 1; ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
}
/** en el suelo: tinta ardiendo y prisiones */
function drawPlumaSuelo() {
  for (const r of G.runas || []) {
    const k = 1 - r.t / r.max;
    if (r.tipo === 'tinta') { linea(r.pts, 10, PL_TINTA, .35 * k); linea(r.pts, 4, '#ff9a5a', .5 * k * (.6 + .4 * Math.sin(G.time * 12))); }
    if (r.tipo === 'descarga' && !r.hecho && r.t >= 0) {
      const k2 = Math.min(1, r.t / DESCARGA_AVISO);
      if (ANIM.es_runa) { drawSpr('es_runa~reposo~' + Math.min(3, Math.floor(k2 * 4)), r.x, r.y, DESCARGA_R / 11, { alpha: .85 }); continue; }
      ctx.globalAlpha = .1 + .25 * k2; ctx.fillStyle = PL_VIOLETA; ctx.beginPath(); ctx.arc(r.x, r.y, DESCARGA_R, 0, TAU); ctx.fill();
      ctx.globalAlpha = .9; ctx.strokeStyle = PL_VIOLETA; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(r.x, r.y, DESCARGA_R * k2, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
      continue;
    }
    if (r.tipo === 'vortice') {
      const al = Math.min(1, r.t * 4, (r.max - r.t) * 3);
      for (let i = 0; i < 3; i++) { ctx.globalAlpha = .5 * al; ctx.strokeStyle = i % 2 ? PL_VIOLETA : PL_TINTA; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(r.x, r.y, VORTICE_R * (.3 + .3 * i), G.time * (4 - i) + i, G.time * (4 - i) + i + 4); ctx.stroke(); }
      ctx.globalAlpha = 1; continue;
    }
    if (r.tipo === 'muro') {
      const al = Math.min(1, r.t * 6, (r.max - r.t) * 2);
      linea(r.pts, MURO_ANCHO * 2, PL_TINTA, .45 * al); linea(r.pts, 6, '#e8d8ff', .8 * al);
      if (ANIM.pl_trazo) for (let i = 1; i < r.pts.length; i += 2) { const a = r.pts[i - 1], b = r.pts[i]; drawSpr('pl_trazo~reposo~' + (Math.floor(G.time * 10) + i) % 4, (a.x + b.x) / 2, (a.y + b.y) / 2, 1.2, { rot: Math.atan2(b.y - a.y, b.x - a.x), alpha: al }); }
      continue;
    }
    if (r.tipo === 'prision') {
      const ap = Math.min(1, r.t / .15);
      if (ANIM.pl_hechizos) { drawSpr('pl_hechizos~caminar~' + (r.t < .15 ? 0 : k < .15 ? 3 : 1 + Math.floor(G.time * 6) % 2), r.x, r.y, r.R / 9, { alpha: .9 }); continue; }
      ctx.globalAlpha = .18 * ap; ctx.fillStyle = PL_VIOLETA; ctx.beginPath(); ctx.arc(r.x, r.y, r.R, 0, TAU); ctx.fill();
      ctx.globalAlpha = .8 * ap; ctx.strokeStyle = PL_VIOLETA; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(r.x, r.y, r.R, 0, TAU); ctx.stroke();
      ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(r.x, r.y, r.R - 8, 0, TAU); ctx.stroke();
      for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + G.time * .8; ctx.fillStyle = '#e8d8ff'; ctx.fillRect(r.x + Math.cos(a) * (r.R - 4) - 2, r.y + Math.sin(a) * (r.R - 4) - 3, 4, 6); }
      ctx.globalAlpha = 1;
    }
  }
}
/** encima: el trazo que dibujas, el rayo, la tormenta y el fuego */
function drawPluma() {
  const p = G.player;
  if (p && p.trazo && p.trazo.length > 1) {
    linea(p.trazo, 9, PL_TINTA, .35); linea(p.trazo, 3.5, '#e8d8ff', .9);
    const f = p.trazo.length > 6 ? reconocer(p.trazo) : null;
    if (f) { const u = p.trazo[p.trazo.length - 1]; ctx.globalAlpha = .8; ctx.fillStyle = PL_VIOLETA; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(RUNA_NOMBRE[f.tipo], u.x, u.y - 12); ctx.globalAlpha = 1; }
  }
  if (p && (p.escudoRunaT || 0) > G.time && p.bulwarkT > 0 && p.barreraN > 0) {   // runas que giran alrededor mientras dura el Escudo
    ctx.globalAlpha = .8; ctx.fillStyle = '#e8d8ff';
    for (let i = 0; i < 4 + p.barreraN * 2; i++) { const a = G.time * 2 + i * TAU / (4 + p.barreraN * 2); ctx.fillRect(p.x + Math.cos(a) * 30 - 2, p.y - 4 + Math.sin(a) * 30 - 3, 4, 6); }
    ctx.globalAlpha = 1;
  }
  for (const r of G.runas || []) {
    const k = Math.max(0, 1 - r.t / r.max);
    if (r.tipo === 'trazo') { linea(r.pts, 6, '#e8d8ff', .7 * k); continue; }
    if (r.tipo === 'rayo') {
      const len = Math.hypot(r.x1 - r.x0, r.y1 - r.y0);
      if (ANIM.pl_hechizos) { drawSpr('pl_hechizos~reposo~' + Math.min(3, Math.floor(r.t / r.max * 4)), (r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2, len / 22, { rot: r.a, sy: Math.min(1, 60 / len), alpha: .5 + .5 * k }); continue; }
      ctx.globalAlpha = .4 * k; ctx.strokeStyle = PL_VIOLETA; ctx.lineWidth = RAYO_ANCHO * 2; ctx.beginPath(); ctx.moveTo(r.x0, r.y0); ctx.lineTo(r.x1, r.y1); ctx.stroke();
      ctx.globalAlpha = k; ctx.strokeStyle = '#f0e6ff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(r.x0, r.y0);
      for (let i = 1; i <= 12; i++) { const t = i / 12, j = i < 12 ? rand(-8, 8) : 0; ctx.lineTo(r.x0 + (r.x1 - r.x0) * t - Math.sin(r.a) * j, r.y0 + (r.y1 - r.y0) * t + Math.cos(r.a) * j); }
      ctx.stroke(); ctx.globalAlpha = 1; continue;
    }
    if (r.tipo === 'tormenta' && r.t >= 0) {
      if (ANIM.pl_hechizos) { drawSpr('pl_hechizos~herido~' + Math.min(3, Math.floor(r.t / r.max * 4)), r.x, r.y - 30, 2.6); continue; }
      ctx.globalAlpha = k; ctx.strokeStyle = '#f0e6ff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(r.x + rand(-10, 10), r.y - 260);
      for (let i = 1; i <= 8; i++) ctx.lineTo(r.x + (i < 8 ? rand(-14, 14) : 0), r.y - 260 + i * 32.5);
      ctx.stroke(); ctx.fillStyle = PL_VIOLETA; ctx.globalAlpha = .35 * k; ctx.beginPath(); ctx.arc(r.x, r.y, TORMENTA_AREA, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; continue;
    }
    if (r.tipo === 'borron') { ctx.globalAlpha = .4 * k; ctx.fillStyle = PL_TINTA; ctx.beginPath(); ctx.arc(r.x, r.y, r.R * (1.2 - .4 * k), 0, TAU); ctx.fill(); ctx.globalAlpha = 1; continue; }
    if (r.tipo === 'descarga' && r.hecho) {
      const k3 = Math.max(0, 1 - (r.t - DESCARGA_AVISO) / .45);
      if (ANIM.pl_hechizos) { drawSpr('pl_hechizos~herido~' + Math.min(3, Math.floor((1 - k3) * 4)), r.x, r.y - 70, 7, { alpha: .5 + .5 * k3 }); }
      if (ANIM.es_estalla) drawSpr('es_estalla~reposo~' + Math.min(3, Math.floor((1 - k3) * 4)), r.x, r.y, DESCARGA_R / 11, { alpha: k3 });
      else { ctx.globalAlpha = .6 * k3; ctx.fillStyle = '#f0e6ff'; ctx.beginPath(); ctx.arc(r.x, r.y, DESCARGA_R, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
      continue;
    }
    if (r.tipo === 'fuego') {
      if (ANIM.pl_hechizos) { drawSpr('pl_hechizos~muerte~' + Math.min(3, Math.floor(r.t / r.max * 4)), r.x, r.y, r.R / 13); continue; }
      ctx.globalAlpha = .5 * k; ctx.fillStyle = '#ff8a3a'; ctx.beginPath(); ctx.arc(r.x, r.y, r.R * (1.1 - .3 * k), 0, TAU); ctx.fill();
      ctx.globalAlpha = k; ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 3; ctx.beginPath();
      for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * TAU / 3; ctx[i ? 'lineTo' : 'moveTo'](r.x + Math.cos(a) * r.R * .8, r.y + Math.sin(a) * r.R * .8); }
      ctx.closePath(); ctx.stroke(); ctx.globalAlpha = 1;
    }
  }
}

export { RUNA_NOMBRE, conPluma, drawPluma, drawPlumaSuelo, enEscritura, escrituraR, reconocer, trazarPluma, updatePluma };
