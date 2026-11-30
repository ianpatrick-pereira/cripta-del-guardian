// ================= Maestría (v0.76) =================
// Progresión permanente que crece aunque pierdas: cada partida da experiencia a la clase que jugaste.
// Cada nivel da 1 punto para el Árbol de la Cripta (4 ramas, cada nodo pide el anterior al máximo).
// Los niveles no tienen tope: con el árbol lleno, cada punto sobrante es Leyenda (+1 % de daño).
// Todo vive en SAVE.maes = { clase: { xp, pts: { nodo: rango } } }; sin maestría los bonos son 0,
// así que las partidas de prueba (guardado vacío) no cambian.
import { tr } from './00b-textos.js';
import { SAVE, writeSave } from './04-guardado.js';

// rama → nodos en orden; cada nodo: rangos máximos y lo que da por rango
const MAES_RAMAS = [
  { id: 'fuerza', n: tr('Fuerza'), c: '#d4474b', nodos: [
    { id: 'filo', n: tr('Filo'), max: 5, d: tr('+3 % de daño por rango') },
    { id: 'precision', n: tr('Precisión'), max: 5, d: tr('+2 % de crítico por rango') },
    { id: 'verdugo', n: tr('Verdugo'), max: 5, d: tr('+8 % de daño a jefes y subjefes por rango') }] },
  { id: 'aguante', n: tr('Aguante'), c: '#4fae6a', nodos: [
    { id: 'vigor', n: tr('Vigor'), max: 3, d: tr('+1 de vida máxima por rango') },
    { id: 'coraza', n: tr('Coraza'), max: 2, d: tr('+1 de escudo por rango') },
    { id: 'reflejos', n: tr('Reflejos'), max: 4, d: tr('La esquiva se recarga un 5 % antes por rango') }] },
  { id: 'fortuna', n: tr('Fortuna'), c: '#e3a24a', nodos: [
    { id: 'bolsa', n: tr('Bolsa'), max: 5, d: tr('+8 monedas al empezar por rango') },
    { id: 'reserva', n: tr('Reserva'), max: 3, d: tr('+10 de energía máxima por rango') },
    { id: 'botin', n: tr('Botín'), max: 5, d: tr('+6 % de gemas al terminar por rango') }] },
  { id: 'senda', n: tr('Senda'), c: '#4a7dff', nodos: [
    { id: 'despertar', n: tr('Despertar'), max: 3, d: tr('La subclase se abre 5 bajas antes por rango') },
    { id: 'presteza', n: tr('Presteza'), max: 5, d: tr('Habilidades F, Q y E: −4 % de recarga por rango') },
    { id: 'dominio', n: tr('Dominio'), max: 5, d: tr('+5 % de daño con la subclase elegida por rango') }] },
];
const MAES_NODO = Object.fromEntries(MAES_RAMAS.flatMap(R => R.nodos.map((N, i) => [N.id, { ...N, rama: R, prev: i ? R.nodos[i - 1] : null }])));
const MAES_TOTAL = Object.values(MAES_NODO).reduce((a, N) => a + N.max, 0);
// hitos: premios que llegan solos al alcanzar el nivel
const MAES_HITOS = [
  { lv: 10, d: tr('La primera arma empieza con 2★') },
  { lv: 25, d: tr('La primera arma empieza con 3★') },
  { lv: 50, d: tr('Título «Leyenda de la Cripta»') },
];

/** experiencia que pide el nivel n para pasar al siguiente */
const xpNivel = n => 100 + 40 * n;
function maesDe(cls) {
  if (!SAVE.maes || typeof SAVE.maes !== 'object') SAVE.maes = {};
  const M = SAVE.maes[cls] || (SAVE.maes[cls] = { xp: 0, pts: {} });
  if (!M.pts) M.pts = {};
  return M;
}
/** nivel, experiencia dentro del nivel y puntos de una clase */
function maesInfo(cls) {
  const M = (SAVE.maes && SAVE.maes[cls]) || { xp: 0, pts: {} };
  let lv = 0, xp = M.xp || 0;
  while (xp >= xpNivel(lv)) { xp -= xpNivel(lv); lv++; }
  const gastados = Object.entries(M.pts || {}).reduce((a, [k, r]) => a + (MAES_NODO[k] ? Math.min(r, MAES_NODO[k].max) : 0), 0);
  const leyenda = Math.max(0, lv - MAES_TOTAL);   // puntos que ya no caben en el árbol
  return { lv, xp, sig: xpNivel(lv), libres: Math.max(0, Math.min(lv, MAES_TOTAL) - gastados), gastados, leyenda, pts: M.pts || {} };
}
const rango = (I, id) => Math.min(I.pts[id] || 0, MAES_NODO[id].max);
function maesPuede(cls, id) {
  const I = maesInfo(cls), N = MAES_NODO[id];
  return !!N && I.libres > 0 && rango(I, id) < N.max && (!N.prev || rango(I, N.prev.id) >= N.prev.max);
}
function maesComprar(cls, id) {
  if (!maesPuede(cls, id)) return false;
  const M = maesDe(cls); M.pts[id] = (M.pts[id] || 0) + 1; writeSave(); return true;
}
// devolver todos los puntos es gratis: se puede probar otra combinación cuando quieras
function maesReiniciar(cls) { maesDe(cls).pts = {}; writeSave(); }

/** bonos que lleva el jugador durante la partida (p.ms) */
function maesBonos(cls) {
  const I = maesInfo(cls), r = id => rango(I, id);
  return {
    lv: I.lv,
    dmg: .03 * r('filo') + .01 * I.leyenda, crit: .02 * r('precision'), boss: .08 * r('verdugo'),
    hp: r('vigor'), sh: r('coraza'), dash: .05 * r('reflejos'),
    coin: 8 * r('bolsa'), en: 10 * r('reserva'), gem: .06 * r('botin'),
    preK: 5 * r('despertar'), cd: .04 * r('presteza'), senda: .05 * r('dominio'),
    estrellas: I.lv >= 25 ? 3 : I.lv >= 10 ? 2 : 1,
  };
}
const MS0 = maesBonos('');   // bonos vacíos (reto diario, guardado nuevo)

// experiencia de una partida: bajas, pisos superados y victoria, por la dificultad y los círculos
function maesGanar(cls, kills, floor, won, mult) {
  const ant = maesInfo(cls).lv;
  const xp = Math.round((kills + 140 * Math.max(0, floor - 1) + (won ? 300 : 0)) * Math.max(.5, mult || 1));
  maesDe(cls).xp += xp;
  const I = maesInfo(cls);
  return { xp, lv: I.lv, sube: I.lv - ant };
}

export { MAES_HITOS, MAES_NODO, MAES_RAMAS, MAES_TOTAL, MS0, maesBonos, maesComprar, maesGanar, maesInfo, maesPuede, maesReiniciar };
