// v0.83: Hoja del Silencio (diseño con Patrick: «cortes que esperan»). Katana única del Asesino, se gana en el
// santuario del piso 3 venciendo a El Rōnin sin Rostro (01e-jefes/ronin.js, sala 01d-salas/dojo.js).
// - Clic izquierdo: cortes normales, con daño al momento.
// - Clic derecho mantenido (v0.86, Patrick): corta sin parar y cada corte queda suspendido en el enemigo (e.cortes);
//   al soltar «Envainar»: todos los cortes estallan a la vez; cada corte extra en el mismo enemigo suma CORTE_EXTRA.
//   Funciona con cualquier clase.
// - Solo el Asesino: pasiva «Silencio» (un envainado que mata a 3 o más → invisible 2 s, como la Sombra) y R «Instante
//   eterno» (INSTANTE_T s con otra forma: el tiempo se congela INSTANTE_CONGELA s al empezar, al descongelarse envaina
//   solo, y mientras dura los cortes pegan ×INSTANTE_DANO).
// Hojas HD de Patrick (v0.84): si_fx, si_estallido, si_destello, instante e instante_trans (forma en 38); sin ellas, por código.
import { tr } from './00b-textos.js';
import { ctx } from './00-inicio.js';
import { ANIM, drawSpr } from './02-pixel-art.js';
import { noise, sfx } from './05-audio.js';
import { G } from './07-estado.js';
import { addText, burst, shake, showBanner } from './09-efectos.js';
import { hurtEnemy, quien } from './14-enemigos.js';
import { hurtPlayer } from './13-armadura.js';

const CORTE_EXTRA = .2, CORTES_MAX = 12, CORTE_VIDA = 8;
const INSTANTE_T = 20, INSTANTE_CD = 90, INSTANTE_CONGELA = 8, INSTANTE_DANO = 1.3, SILENCIO_T = 2;
const VIOLETA = '#c9a0ff';

const conSilencio = p => { const w = p.slots[p.cur]; return !!(w && w.id === 'silencio'); };
const enInstante = p => (p.instanteT || 0) > G.time && p.char === 'rogue' && conSilencio(p);
/** true mientras el tiempo está congelado (los enemigos y sus balas no se mueven) */
const tiempoCongelado = () => (G.congeladoT || 0) > G.time;

/** el golpe de la Hoja del Silencio queda suspendido en vez de pegar; true si lo guardó */
function cortarSilencio(e, dmg, w, a) {
  const p = G.player;
  if (!w || w.id !== 'silencio' || e.dead || !(p.silAcum || enInstante(p))) return false;   // clic izquierdo: daño al momento
  const L = e.cortes || (e.cortes = []);
  if (L.length < CORTES_MAX) L.push({ dmg, a: a + Math.PI / 2 + (Math.random() - .5) * 1.2, t: G.time, w });
  sfx(1500 + 80 * L.length, .05, 'triangle', .02, -600);
  return true;
}

/** clic derecho con la katana: estallan todos los cortes. true si había katana */
function envainar(p) {
  if (!conSilencio(p)) return false;
  let n = 0, muertes = 0;
  for (const e of [...G.enemies]) {
    if (e.dead || !e.cortes || !e.cortes.length) continue;
    const L = e.cortes; e.cortes = null;
    const base = L.reduce((s, c) => s + c.dmg, 0);
    const k = (1 + CORTE_EXTRA * (L.length - 1)) * (enInstante(p) ? INSTANTE_DANO : 1);
    hurtEnemy(e, Math.max(1, Math.round(base * k)), Math.atan2(e.y - p.y, e.x - p.x), 160, { src: L[0].w, melee: true });
    estalla(e.x, e.y - 8, L.length);
    n++; if (e.dead || e.hp <= 0) muertes++;
  }
  p.envainaAt = G.time;
  if (ANIM.si_fx) G.parts.push({ x: p.x, y: p.y - 6, vx: 0, vy: 0, life: .35, max: .35, fx: 'si_destello', s: 2.6, rot: 0, color: '', size: 0 });
  sfx(2400, .08, 'square', .03, -1800); noise(.06, .03, 5000);
  if (!n) return true;
  shake(4 + Math.min(10, n * 2)); sfx(180, .3, 'sawtooth', .05, -60);
  if (p.char === 'rogue' && muertes >= 3) {   // pasiva «Silencio»
    p.shadowT = Math.max(p.shadowT || 0, SILENCIO_T);
    addText(p.x, p.y - 34, tr('Silencio: invisible'), VIOLETA, 13);
  }
  return true;
}
function estalla(x, y, n) {
  if (ANIM.si_estallido) G.parts.push({ x, y, vx: 0, vy: 0, life: .4, max: .4, fx: 'si_estallido', s: 1.6 + Math.min(1.6, n * .2), rot: 0, color: '', size: 0 });
  else burst(x, y, VIOLETA, 6 + n * 2, 160, 3, .35);
}

/** R con la katana y el Asesino: Instante eterno. true si la tecla era para esto */
function instanteR(p) {
  if (!(p.char === 'rogue' && conSilencio(p))) return false;
  if (enInstante(p)) return true;
  const falta = (p.instanteCdT || 0) - G.time;
  if (falta > 0) { addText(p.x, p.y - 26, tr`Instante eterno: ${Math.ceil(falta)} s`, '#9d95ab', 11); return true; }
  p.instanteT = G.time + INSTANTE_T; p.instanteIni = G.time; p.instanteCdT = G.time + INSTANTE_CD;
  G.congeladoT = G.time + INSTANTE_CONGELA; p.envainaSola = true;
  showBanner(tr('Instante eterno'), VIOLETA, tr('El tiempo se detiene: corta todo y envaina'));
  burst(p.x, p.y, VIOLETA, 40, 260, 4); shake(6); sfx(120, 1, 'sine', .06, 900); noise(.4, .04, 300);
  return true;
}

// --- cortes en diferido de El Rōnin sin Rostro (01g-ataques-de-jefe/iaido, cruzado, caida): una línea en el suelo que
// se ilumina y, al rato, estalla; pega si estás encima. Viven aquí para seguir aunque el jefe ya haga otra cosa ---
const ANCHO_LINEA = 14;
/** marca un corte en diferido de (x1, y1) a (x2, y2) que estalla en t segundos */
function lineaDiferida(e, x1, y1, x2, y2, t, dmg = 2) {
  (G.lineasRonin || (G.lineasRonin = [])).push({ x1, y1, x2, y2, t, max: t, dmg, por: quien(e), dueno: e });
}
function distSeg(px, py, L) {
  const dx = L.x2 - L.x1, dy = L.y2 - L.y1, l2 = dx * dx + dy * dy || 1;
  const k = Math.max(0, Math.min(1, ((px - L.x1) * dx + (py - L.y1) * dy) / l2));
  return Math.hypot(px - L.x1 - dx * k, py - L.y1 - dy * k);
}
function updateLineas(dt) {
  const L = G.lineasRonin; if (!L || !L.length) return;
  const p = G.player;
  for (const l of L) {
    if (l.dueno && l.dueno.dead) { l.fin = true; continue; }
    if (tiempoCongelado()) continue;
    l.t -= dt;
    if (l.t <= 0 && !l.fin) {
      l.fin = true;
      if (!G.over && distSeg(p.x, p.y, l) < ANCHO_LINEA + p.r) hurtPlayer(l.dmg, l.por);
      const a = Math.atan2(l.y2 - l.y1, l.x2 - l.x1), len = Math.hypot(l.x2 - l.x1, l.y2 - l.y1);
      if (ANIM.rn_corte) G.parts.push({ x: (l.x1 + l.x2) / 2, y: (l.y1 + l.y2) / 2, vx: 0, vy: 0, life: .35, max: .35, fx: 'rn_corte', s: len / 22, sy: Math.min(.8, 70 / len), rot: a, color: '', size: 0 });
      else for (let i = 0; i <= 6; i++) burst(l.x1 + (l.x2 - l.x1) * i / 6, l.y1 + (l.y2 - l.y1) * i / 6, VIOLETA, 2, 120, 2, .3);
      sfx(900, .1, 'sawtooth', .03, -700);
    }
  }
  G.lineasRonin = L.filter(l => !l.fin);
}
/** las líneas de aviso, en el suelo */
function drawLineas() {
  const L = G.lineasRonin; if (!L || !L.length) return;
  for (const l of L) {
    const k = 1 - Math.max(0, l.t / l.max), a = Math.atan2(l.y2 - l.y1, l.x2 - l.x1), len = Math.hypot(l.x2 - l.x1, l.y2 - l.y1);
    if (ANIM.rn_aviso) { drawSpr('rn_aviso~reposo~' + Math.min(3, Math.floor(k * 4)), (l.x1 + l.x2) / 2, (l.y1 + l.y2) / 2, len / 22, { rot: a, sy: Math.min(.7, 30 / len), alpha: .6 + .4 * k }); continue; }
    ctx.save(); ctx.lineCap = 'round';
    ctx.globalAlpha = .15 + .3 * k; ctx.strokeStyle = '#5a2a8a'; ctx.lineWidth = ANCHO_LINEA * 2; ctx.beginPath(); ctx.moveTo(l.x1, l.y1); ctx.lineTo(l.x2, l.y2); ctx.stroke();
    ctx.globalAlpha = .4 + .6 * k; ctx.strokeStyle = k > .8 ? '#ffffff' : VIOLETA; ctx.lineWidth = 1 + 2 * k; ctx.beginPath(); ctx.moveTo(l.x1, l.y1); ctx.lineTo(l.x2, l.y2); ctx.stroke();
    ctx.restore();
  }
}

function updateSilencio(dt) {
  updateLineas(dt);
  const p = G.player;
  // al descongelarse el tiempo del Instante eterno, envaina solo
  if (p.envainaSola && !tiempoCongelado()) { p.envainaSola = false; envainar(p); }
  // los cortes muy viejos se pierden (si cambias de arma y te olvidas)
  if (Math.floor(G.time * 2) !== Math.floor((G.time - dt) * 2))
    for (const e of G.enemies) if (e.cortes && e.cortes.length && G.time - e.cortes[e.cortes.length - 1].t > CORTE_VIDA) e.cortes = null;
}

/** líneas de los cortes suspendidos sobre cada enemigo y el velo del tiempo congelado */
function drawSilencio() {
  drawLineas();
  for (const e of G.enemies) {
    if (!e.cortes || !e.cortes.length || e.dead) continue;
    const R = e.r * 1.3, tiembla = Math.min(3, e.cortes.length * .4);
    for (const c of e.cortes) {
      const x = e.x + (Math.random() - .5) * tiembla, y = e.y - 8 + (Math.random() - .5) * tiembla;
      if (ANIM.si_fx) { drawSpr('si_fx~reposo~' + Math.floor(G.time * 8 + c.t * 10) % 4, x, y, R / 14, { rot: c.a - Math.PI / 4, luz: .5 }); continue; }
      ctx.save(); ctx.translate(x, y); ctx.rotate(c.a);
      ctx.globalAlpha = .45; ctx.strokeStyle = VIOLETA; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-R, 0); ctx.lineTo(R, 0); ctx.stroke();
      ctx.globalAlpha = .95; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-R, 0); ctx.lineTo(R, 0); ctx.stroke();
      ctx.restore();
    }
    if (e.cortes.length > 1) addNum(e);
  }
}
function addNum(e) {
  ctx.save(); ctx.font = '700 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = VIOLETA; ctx.globalAlpha = .9;
  ctx.fillText('×' + e.cortes.length, e.x, e.y - e.r - 18); ctx.restore();
}
/** velo violeta sobre la pantalla mientras el tiempo está congelado (en coordenadas de pantalla) */
function veloCongelado(W, H) {
  if (!tiempoCongelado()) return;
  const k = Math.min(1, (G.congeladoT - G.time) / .3);
  ctx.save(); ctx.globalAlpha = .18 * k; ctx.fillStyle = '#3a1a5a'; ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = .35 * k; ctx.strokeStyle = VIOLETA; ctx.lineWidth = 6; ctx.strokeRect(3, 3, W - 6, H - 6); ctx.restore();
}

export { conSilencio, cortarSilencio, lineaDiferida, drawSilencio, enInstante, envainar, instanteR, tiempoCongelado, updateSilencio, veloCongelado };
