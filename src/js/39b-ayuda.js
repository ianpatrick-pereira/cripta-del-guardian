// v0.86 (idea de Patrick): tecla J = «Tu héroe». Pausa el juego y explica, en orden, lo que tienes ahora:
// el personaje (nivel, vida, daño), sus habilidades F/Q/E/R y esquiva, y las dos armas (daño, cadencia, clic derecho,
// lo especial de cada una). Con la Pluma de las Runas añade el libro de runas con el dibujo de cada forma.
// Al coger por primera vez un arma legendaria en la partida, un aviso recuerda que la J explica cómo se usa.
import { tr } from './00b-textos.js';
import { $ } from './00-inicio.js';
import { esc } from './01-utilidades.js';
import { WEAPON_DEFS } from './01a-registro.js';
import { CHARS, RARITY, chgName, weaponStats } from './03-datos-del-juego.js';
import { maesInfo } from './04b-maestria.js';
import { G, paused, setPaused, started } from './07-estado.js';
import { showBanner } from './09-efectos.js';
import { keys, mouse, touch } from './10-entrada.js';
import { critChance, dmgMul, maxEnergy } from './11-jugador.js';
import { ELEMS } from './23-elementos.js';
import { SPECS, TALENTS, subLv } from './26-clases.js';
import { MAGIAS } from './26c-magias.js';
import { RUNA_NOMBRE } from './26g-pluma.js';

/** R de las armas legendarias: solo con su clase */
const R_LEYENDA = {
  excalibur: { cls: 'knight', n: tr('Rey de los Caballeros'), d: tr('2 min: +30 % de daño, −30 % de daño recibido, +20 % de velocidad y atacas más rápido. Recarga 3 min.') },
  silencio: { cls: 'rogue', n: tr('Instante eterno'), d: tr('El tiempo se congela 8 s: todos tus cortes quedan en espera y al final estallan solos. Recarga 90 s.') },
  golondrinas: { cls: 'archer', n: tr('Bandada'), d: tr('25 s: cada flecha vuela de ida y vuelta y pega tres veces.') },
  pluma: { cls: 'necro', n: tr('Escritura prohibida'), d: tr('20 s: las runas no gastan energía, salen dobles y la tinta quema. Recarga 90 s.') },
};
/** clic derecho de las armas que no cargan */
const CLIC_DER = {
  pluma: tr('Mantén y dibuja una forma: cada forma es un hechizo distinto (mira el libro de runas).'),
  silencio: tr('Mantén: cortas sin parar y los cortes quedan en espera. Suelta: envainas y estallan todos juntos.'),
  golondrinas: tr('Llama a las flechas clavadas: vuelven hacia ti atravesando todo (×1,5).'),
};
/** libro de runas: forma (dibujo SVG de 40×40), efecto y coste */
const RUNAS = [
  ['linea', '<path d="M5 32 L35 8"/>', tr('Una línea recta. Un rayo en esa dirección que atraviesa a todos.'), 10],
  ['circulo', '<circle cx="20" cy="20" r="14"/>', tr('Un círculo alrededor de enemigos. Los encierra en una prisión.'), 10],
  ['escudo', '<circle cx="20" cy="20" r="14"/><circle cx="20" cy="20" r="3" class="lleno"/>', tr('Un círculo a tu alrededor. Un escudo que aguanta 3 golpes y rebota balas 5 s.'), 10],
  ['zigzag', '<path d="M4 30 L12 10 L20 30 L28 10 L36 30"/>', tr('Un zigzag. Rayos caen sobre los enemigos cercanos.'), 10],
  ['triangulo', '<path d="M20 5 L36 34 L4 34 Z"/>', tr('Un triángulo. Una explosión de fuego que deja quemaduras.'), 10],
  ['arco', '<path d="M30 8 A14 14 0 1 0 30 32"/>', tr('Una C. Levanta un muro mágico 6 s que para las balas.'), 10],
  ['salto', '<path d="M6 8 L20 34 L34 8"/>', tr('Una V. Te teletransporta a la punta de la V (hasta unos 360 px).'), 10],
  ['espiral', '<path d="M22.0 20.0 L22.2 20.7 L22.1 21.6 L21.7 22.5 L20.9 23.2 L19.8 23.6 L18.5 23.7 L17.2 23.2 L16.0 22.3 L15.1 21.0 L14.7 19.3 L15.0 17.5 L15.8 15.8 L17.2 14.4 L19.1 13.4 L21.4 13.2 L23.6 13.7 L25.7 15.0 L27.3 17.0 L28.3 19.5 L28.3 22.2 L27.4 25.0 L25.6 27.3 L23.1 29.1 L20.0 29.9 L16.7 29.7 L13.6 28.4 L10.9 26.1 L9.1 22.9 L8.5 19.2 L9.0 15.4 L10.8 11.9 L13.7 9.1 L17.5 7.4 L21.7 6.9 L26.0 7.8 L29.8 10.2 L32.7 13.7 L34.4 18.1 L34.6 22.9 L33.2 27.6 L30.2 31.7 L26.1 34.7 L21.1 36.2 L15.7 36.0 L10.6 34.0 L6.4 30.5 L3.4 25.6 L2.2 20.0"/>', tr('Una espiral. Un vórtice 3 s que atrae a los enemigos y los daña.'), 10],
  ['garabato', '<path d="M8 14 L32 18 L9 22 L31 26 L10 30 L30 12 L12 18"/>', tr('Un garabato: raya rápido de ida y vuelta. Borra las balas enemigas de alrededor.'), 10],
  ['punto', '<circle cx="20" cy="20" r="4" class="lleno"/>', tr('Un toque sin mover el ratón. Tras un aviso, cae del cielo una descarga enorme. Espera 6 s.'), 25],
  ['te', '<path d="M6 8 L34 8 M20 8 L20 36"/>', tr('Una T. El tiempo se detiene 10 s. Espera 60 s.'), 40],
];

const fila = (tecla, nombre, desc, color = '') =>
  `<div class="ay-fila"><kbd>${esc(tecla)}</kbd><div><b${color ? ` style="color:${color}"` : ''}>${esc(nombre)}</b><span>${esc(desc)}</span></div></div>`;
const dato = (n, v) => `<div class="ay-dato"><span>${esc(n)}</span><b>${esc(String(v))}</b></div>`;
const pct = k => (k >= 1 ? '+' : '−') + Math.round(Math.abs(k - 1) * 100) + ' %';

function htmlPersonaje(p) {
  const ch = CHARS[p.char], M = maesInfo(p.char), S = p.spec ? SPECS[p.spec] : null, L = subLv(p), k = dmgMul();
  let h = `<section><h3>${esc(ch.name)}</h3><p class="hint">${esc(ch.role || '')}</p><div class="ay-datos">`;
  h += dato(tr('Maestría'), tr`Nivel ${M.lv}`);
  h += dato(tr('Senda'), S ? tr`${S.n} · Nv ${L}/5` : tr('aún sin elegir'));
  h += dato(tr('Vida'), `${Math.ceil(p.hp)} / ${p.maxHp}`);
  h += dato(tr('Escudo'), `${Math.ceil(p.sh)} / ${p.maxSh}`);
  h += dato(tr('Energía'), `${Math.floor(p.en)} / ${maxEnergy(p)}`);
  h += dato(tr('Daño'), k === 1 ? tr('normal') : pct(k));
  h += dato(tr('Crítico'), Math.round(critChance() * 100) + ' %');
  h += `</div><h4>${esc(tr('Habilidades'))}</h4>`;
  h += S ? fila('F', S.abil, S.abilDesc, S.c) : fila('F', ch.abil, ch.abilDesc);
  const MG = p.spec && MAGIAS[p.spec];
  if (MG && MG.Q) h += fila('Q', MG.Q.n, MG.Q.d, S && S.c);
  if (MG && MG.E) h += fila('E', MG.E.n, MG.E.d, S && S.c);
  h += filaR(p);
  h += fila(tr('Espacio'), tr('Esquiva'), tr('Espacio o Shift: un salto rápido para salir del peligro.'));
  if (ch.mech) h += fila(tr('Pasiva'), tr('Tu clase'), ch.mech);
  if (S && S.grow) h += `<p class="hint">${esc(tr('Al subir de nivel la senda:'))} ${esc(S.grow)}</p>`;
  if (p.talents && p.talents.length) h += `<h4>${esc(tr('Talentos'))}</h4>` + p.talents.filter(t => TALENTS[t]).map(t => fila('·', TALENTS[t].n, TALENTS[t].d, TALENTS[t].c)).join('');
  return h + '</section>';
}
/** qué hace la R ahora mismo: la del arma legendaria (con su clase), la del elemento del arma o nada */
function filaR(p) {
  const w = p.slots[p.cur], L = w && R_LEYENDA[w.id];
  if (L && L.cls === p.char) return fila('R', L.n, L.d, '#ffd27a');
  if (w && w.id === 'grimorio') return fila('R', tr('Alma gigante'), tr('Lanza todas las almas guardadas en un alma enorme que atraviesa a todos.'));
  if (w && w.el && w.elOn) return fila('R', ELEMS[w.el].ab, ELEMS[w.el].abd, ELEMS[w.el].c);
  return fila('R', tr('Poder del arma'), tr('Sin poder todavía: junta 3 cristales del mismo elemento en un arma de 3★ o más para despertarlo.'));
}

function htmlArma(p, i) {
  const w = p.slots[i]; if (!w) return '';
  const R = RARITY[w.tier || w.rarity] || RARITY.common, golpes = w.cd ? 1 / w.cd : 0;
  const dps = Math.round(w.dmg * (w.shots || 1) * golpes * dmgMul());
  let h = `<div class="ay-arma${i === p.cur ? ' activa' : ''}"><div class="ay-titulo"><b style="color:${R.c}">${esc(w.name)}</b>`;
  h += `<span class="estrellas">${'★'.repeat(w.stars || 1)}</span>${i === p.cur ? `<em>${esc(tr('en la mano'))}</em>` : ''}</div><div class="ay-datos">`;
  h += dato(tr('Daño por golpe'), w.dmg + (w.shots > 1 ? ' ×' + w.shots : ''));
  h += dato(tr('Golpes por segundo'), golpes.toFixed(1).replace('.', ','));
  h += dato(tr('Daño por segundo'), '≈ ' + dps);
  h += dato(tr('Energía'), w.en ? tr`${w.en} por golpe` : tr('sin coste'));
  h += `</div>`;
  h += fila(tr('Clic izq.'), tr('Ataque'), tr('Mantén pulsado para atacar sin parar.'));
  h += fila(tr('Clic der.'), chgName(w), CLIC_DER[w.id] || tr`Mantén y suelta para cargar un ataque especial (${w.chgEn} de energía).`);
  const L = R_LEYENDA[w.id];
  if (L) h += fila('R', L.n, (L.cls === p.char ? '' : tr('Solo con su clase. ')) + L.d);
  h += `<p class="hint">${esc(weaponStats(w))}</p>`;
  if (WEAPON_DEFS[w.id] && WEAPON_DEFS[w.id].unica) h += `<p class="hint ay-leyenda">${esc(tr('Arma legendaria: no sale en los cofres, se gana venciendo a su guardián.'))}</p>`;
  return h + '</div>';
}

function htmlRunas() {
  let h = `<section><h3>${esc(tr('Libro de runas'))}</h3><p class="hint">${esc(tr('Con la Pluma, mantén el clic derecho y dibuja una forma de un solo trazo; al soltar se lanza.'))}</p><div class="ay-runas">`;
  for (const [id, svg, d, coste] of RUNAS)
    h += `<div class="ay-runa"><svg viewBox="0 0 40 40">${svg}</svg><div><b>${esc(RUNA_NOMBRE[id] || id)}</b><span>${esc(d)}</span><em>${esc(tr`${coste} de energía`)}</em></div></div>`;
  return h + '</div></section>';
}

function renderAyuda() {
  const p = G.player;
  let h = htmlPersonaje(p);
  h += `<section><h3>${esc(tr('Armas'))}</h3><p class="hint">${esc(tr('Tab, Q o la rueda cambian de arma; 1 y 2 eligen una.'))}</p>${p.slots.map((_, i) => htmlArma(p, i)).join('')}</section>`;
  if (p.slots.some(w => w && w.id === 'pluma')) h += htmlRunas();
  $('ayudaCuerpo').innerHTML = h;
}

let abierta = false;
function setAyuda(v) {
  if (v && (!started || !G || G.over || G.choice || (paused && !abierta))) return;
  abierta = v; setPaused(v); $('ovAyuda').hidden = !v;
  keys.clear(); mouse.down = mouse.right = false; touch.atk = touch.chg = false;
  if (v) { renderAyuda(); $('btnAyudaCerrar').focus({ preventScroll: true }); $('ovAyuda').scrollTop = 0; }
}
const ayudaAbierta = () => abierta;
function toggleAyuda() { setAyuda(!abierta); }
$('btnAyudaCerrar').addEventListener('click', () => setAyuda(false));

/** la primera vez en la partida que llevas un arma legendaria, un aviso dice que la J la explica */
function avisoLegendaria(p) {
  for (const w of p.slots) {
    if (!w || !WEAPON_DEFS[w.id] || !WEAPON_DEFS[w.id].unica) continue;
    const vistas = G.legVistas || (G.legVistas = []);
    if (vistas.includes(w.id)) continue;
    vistas.push(w.id);
    showBanner(w.name, '#ffd27a', tr('Arma legendaria: pulsa J para ver cómo se usa'));
  }
}

export { avisoLegendaria, ayudaAbierta, setAyuda, toggleAyuda };
