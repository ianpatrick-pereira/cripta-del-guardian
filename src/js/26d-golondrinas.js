// v0.82: Arco de las Golondrinas (diseño con Patrick). Arma única de la Arquera, se gana en el altar del piso 2
// venciendo a La Cazadora Errante (01e-jefes/cazadora.js, sala 01d-salas/altar.js).
// - Las flechas no desaparecen: se clavan en paredes, en el suelo o en enemigos (hasta GOL_MAX). En un enemigo le
//   hacen un sangrado pequeño; si muere, la flecha cae al suelo.
// - Clic derecho «Llamada»: todas vuelven volando hacia ti como golondrinas de luz, atraviesan todo (×GOL_VUELTA de
//   daño) y cada una que recoges te da energía. Esto funciona con cualquier clase.
// - Solo la Arquera: pasiva «Vuelo perfecto» (una llamada que atraviesa GOL_PERFECTO enemigos distintos → el próximo
//   disparo sale triple) y R «Bandada» (BANDADA_T s: lo que vuelve pasa por ti y sale otra vez hacia donde apuntas,
//   ida y vuelta hasta 3 veces).
// Dibujo provisional por código; si existen las hojas «golondrinas» y «go_fx» (prompts de Patrick) se usan.
import { tr } from './00b-textos.js';
import { ctx } from './00-inicio.js';
import { TAU, TILE, angTo, dist } from './01-utilidades.js';
import { ANIM, drawSpr } from './02-pixel-art.js';
import { sfx } from './05-audio.js';
import { G } from './07-estado.js';
import { solidAt } from './08-colisiones.js';
import { addText, burst, shake, showBanner } from './09-efectos.js';
import { hurtEnemy } from './14-enemigos.js';
import { maxEnergy } from './11-jugador.js';

const GOL_MAX = 12, GOL_VUELTA = 1.5, GOL_PERFECTO = 5, GOL_VEL = 760;
const BANDADA_T = 25, BANDADA_CD = 90, BANDADA_IDAS = 3, BANDADA_IDA = .42;
const CELESTE = '#8fdcff';

const conGolond = p => { const w = p.slots[p.cur]; return !!(w && w.id === 'golondrinas'); };
const esArqueraGolond = p => p.char === 'archer' && conGolond(p);
const enBandada = p => (p.bandadaT || 0) > G.time && esArqueraGolond(p);
const clavadas = () => G.golond || (G.golond = []);

/** la flecha de las golondrinas se queda clavada (e = enemigo, o nada: pared o suelo). true si se clavó */
function clavarGolond(pr, e, x = pr.x, y = pr.y) {
  if (pr.owner !== 'player' || !pr.src || pr.src.id !== 'golondrinas' || pr.vuelta || pr.ida || pr.cayo) return false;
  pr.cayo = true;
  const L = clavadas(), a = Math.atan2(pr.vy, pr.vx);
  L.push({ x, y, a, e: e || null, ox: e ? x - e.x : 0, oy: e ? y - e.y : 0, dmg: pr.dmg, src: pr.src, t: 0, tick: 1 });
  while (L.length > GOL_MAX) { const v = L.shift(); burst(v.x, v.y, CELESTE, 4, 60, 2, .3); }
  return true;
}

/** clic derecho con el arco: todas las flechas clavadas vuelven. true si había arco (aunque no hubiera flechas) */
function llamadaGolond(p) {
  if (!conGolond(p)) return false;
  const L = clavadas();
  if (!L.length) { addText(p.x, p.y - 26, tr('No hay flechas clavadas'), '#9d95ab', 11); return true; }
  const llamada = { vistos: new Set(), perfecto: false };
  for (const c of L) { lanzarVuelta(p, c.x, c.y, c.dmg, c.src, llamada, 0); estallido(c.x, c.y, .7); }
  p.llamadaAt = G.time;
  G.golond = [];
  burst(p.x, p.y, CELESTE, 14, 160, 3); sfx(1300, .25, 'triangle', .04, -700); sfx(900, .3, 'sine', .03, 500);
  return true;
}
function lanzarVuelta(p, x, y, dmg, src, llamada, idas) {
  const a = Math.atan2(p.y - y, p.x - x);
  G.proj.push({ x, y, vx: Math.cos(a) * GOL_VEL, vy: Math.sin(a) * GOL_VEL, r: 7, dmg: Math.round(dmg * GOL_VUELTA), owner: 'player', kind: 'arrow',
    pierce: 999, hit: new Set(), life: 3, color: CELESTE, src, ghost: true, vuelta: true, llamada, idas, bounce: 0 });
}

/** plumas de luz (hoja go_estallido) o chispas si no hay dibujo */
function estallido(x, y, s) {
  if (ANIM.go_estallido) G.parts.push({ x, y, vx: 0, vy: 0, life: .4, max: .4, fx: 'go_estallido', s: s * 2.2, rot: 0, color: '', size: 0 });
  else burst(x, y, CELESTE, 5, 90, 2, .3);
}
/** cada fotograma, para las flechas que vuelven o salen de ida (Bandada); true si la flecha ya terminó */
function guiarGolond(pr, dt) {
  const p = G.player;
  if (pr.ida) {   // Bandada: sale hacia donde apuntas y vuelve sola
    pr.ida -= dt;
    if (pr.ida <= 0) { pr.ida = 0; pr.vuelta = true; pr.hit = new Set(); }
    return false;
  }
  if (!pr.vuelta) return false;
  const a = angTo(pr, p);
  pr.vx = Math.cos(a) * GOL_VEL; pr.vy = Math.sin(a) * GOL_VEL;
  if (dist(pr, p) < p.r + 12) {
    pr.life = 0;
    p.en = Math.min(maxEnergy(p), p.en + 1);
    if (enBandada(p) && pr.idas < BANDADA_IDAS) {   // pasa por ti y sale otra vez
      const an = p.aim + (Math.random() - .5) * .3;
      G.proj.push({ ...pr, x: p.x, y: p.y, vx: Math.cos(an) * GOL_VEL, vy: Math.sin(an) * GOL_VEL, life: 3, hit: new Set(), vuelta: false, ida: BANDADA_IDA, idas: pr.idas + 1 });
    } else estallido(p.x, p.y - 6, .45);
    return true;
  }
  return false;
}

/** al pegar una flecha que vuelve: cuenta enemigos distintos para «Vuelo perfecto» */
function pegoGolond(pr, e) {
  if (!pr.llamada || pr.llamada.perfecto) return;
  pr.llamada.vistos.add(e);
  const p = G.player;
  if (p.char === 'archer' && pr.llamada.vistos.size >= GOL_PERFECTO) {
    pr.llamada.perfecto = true; p.golTriple = true;
    addText(p.x, p.y - 34, tr('¡Vuelo perfecto! Próximo disparo triple'), CELESTE, 13);
    sfx(1500, .3, 'triangle', .05, 600);
  }
}
/** número de flechas del disparo normal: el triple de «Vuelo perfecto» se gasta aquí */
function disparosGolond(p, n) {
  if (!p.golTriple || !conGolond(p)) return n;
  p.golTriple = false;
  return n * 3;
}

/** R con el arco y la Arquera: Bandada. true si la tecla era para esto */
function bandadaR(p) {
  if (!esArqueraGolond(p)) return false;
  if (enBandada(p)) return true;
  const falta = (p.bandadaCdT || 0) - G.time;
  if (falta > 0) { addText(p.x, p.y - 26, tr`Bandada: ${Math.ceil(falta)} s`, '#9d95ab', 11); return true; }
  p.bandadaT = G.time + BANDADA_T; p.bandadaIni = G.time; p.bandadaCdT = G.time + BANDADA_CD;
  showBanner(tr('Bandada'), CELESTE, tr('25 s: tus flechas van y vuelven hasta 3 veces'));
  burst(p.x, p.y, CELESTE, 40, 260, 4); shake(6); sfx(900, .8, 'triangle', .06, 700);
  return true;
}

function updateGolond(dt) {
  const L = G.golond; if (!L || !L.length) return;
  if (G.golondPiso !== G.fi) { G.golondPiso = G.fi; G.golond = []; return; }
  for (const c of L) {
    c.t += dt;
    if (c.e) {
      if (c.e.dead) { c.e = null; c.x += c.ox * .3; c.y += c.oy * .3; continue; }   // el enemigo murió: la flecha cae
      c.x = c.e.x + c.ox; c.y = c.e.y + c.oy;
      if ((c.tick -= dt) <= 0) { c.tick = 1; hurtEnemy(c.e, Math.max(1, Math.round(c.dmg * .2)), c.a, 0, { src: c.src, sangra: true }); }
    }
  }
}

/** flechas clavadas (debajo de los personajes) y estela de las que vuelven */
function drawGolond() {
  const p = G.player;
  if (G.golond) for (const c of G.golond) {
    if (ANIM.go_fx) { drawSpr('go_fx~reposo~' + Math.floor(G.time * 6 + c.x) % 4, c.x - Math.cos(c.a) * 8, c.y - Math.sin(c.a) * 8, .9, { rot: c.a, luz: .4 }); continue; }   // la punta queda en (x, y)
    const brillo = .55 + .35 * Math.sin(G.time * 5 + c.x);
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.a);
    ctx.globalAlpha = .35 * brillo; ctx.fillStyle = CELESTE; ctx.beginPath(); ctx.arc(0, 0, 7, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1; ctx.strokeStyle = '#e8e4f0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(2, 0); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(-21, -4); ctx.lineTo(-19, 0); ctx.lineTo(-21, 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = CELESTE; ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(0, -3); ctx.lineTo(0, 3); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  for (const pr of G.proj) {
    if (!pr.vuelta && !pr.ida) continue;
    const a = Math.atan2(pr.vy, pr.vx);
    if (ANIM.go_fx) { const izq = Math.cos(a) < 0; drawSpr('go_fx~caminar~' + Math.floor(G.time * 14) % 4, pr.x, pr.y, 1.05, { rot: izq ? a - Math.PI : a, flip: izq, luz: .5 }); continue; }   // de cabeza nunca
    ctx.save(); ctx.globalAlpha = .5; ctx.strokeStyle = CELESTE; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(pr.x, pr.y); ctx.lineTo(pr.x - Math.cos(a) * 28, pr.y - Math.sin(a) * 28); ctx.stroke();
    // alas de golondrina batiendo
    const ala = Math.sin(G.time * 30 + pr.x) * 6;
    ctx.globalAlpha = .9; ctx.fillStyle = '#d8f4ff'; ctx.translate(pr.x, pr.y); ctx.rotate(a);
    ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(-10, -8 - ala); ctx.lineTo(-6, 0); ctx.lineTo(-10, 8 + ala); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // Bandada: golondrinas que dan vueltas alrededor de la Arquera
  if (enBandada(p) && !ANIM.bandada) {
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const an = G.time * 3 + i * TAU / 4, x = p.x + Math.cos(an) * 26, y = p.y - 8 + Math.sin(an) * 12;
      ctx.globalAlpha = .8; ctx.fillStyle = CELESTE; ctx.beginPath(); ctx.arc(x, y, 3, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
}

/** la flecha que se apaga en el aire (sin chocar) también se queda: cae al suelo */
function caeGolond(pr) {
  if (pr.owner !== 'player' || !pr.src || pr.src.id !== 'golondrinas' || pr.vuelta || pr.ida || pr.cayo) return;
  const tx = Math.floor(pr.x / TILE), ty = Math.floor(pr.y / TILE);
  if (solidAt(tx, ty)) return;
  clavarGolond(pr, null);
}

export { BANDADA_T, bandadaR, caeGolond, clavarGolond, conGolond, disparosGolond, drawGolond, enBandada, guiarGolond, llamadaGolond, pegoGolond, updateGolond };
