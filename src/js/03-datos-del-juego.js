// ================= Datos del juego =================
import { tr } from './00b-textos.js';
import { DATOS } from '../datos/index.js';
import { BOSS_DEFS, ENEMIES, WEAPON_DEFS, bossList, enemyList, weaponList } from './01a-registro.js';
import { SAVE } from './04-guardado.js';
import { G, rc } from './07-estado.js';
import { STYLE, elAbName } from './12-armas-con-estilo-propio.js';
import { ELEMS } from './23-elementos.js';
const RARITY = {
  common:   { n: tr('Común'),      c: '#bdb6a8' },
  uncommon: { n: tr('Poco común'), c: '#6cc46a' },
  rare:     { n: tr('Rara'),       c: '#5aa4e8' },
  epic:     { n: tr('Épica'),      c: '#bb7cf0' },
  // nivel de estrellas de cada arma (1 = base, 5 = legendaria)
  s1: { n: '★☆☆☆☆', c: '#bdb6a8' },
  s2: { n: '★★☆☆☆', c: '#6cc46a' },
  s3: { n: '★★★☆☆', c: '#5aa4e8' },
  s4: { n: '★★★★☆', c: '#bb7cf0' },
  s5: { n: '★★★★★', c: '#ffb03a' },
};
const RORDER = ['common', 'uncommon', 'rare', 'epic'];
const RWEIGHT = DATOS.botin.rarezaArmas;   // se cambia en src/datos/botin.jsonc
// cada arma vive en su archivo de 01c-armas/; el orden importa para el sorteo de botín
const WEAPONS = weaponList().map(id => ({ id, ...WEAPON_DEFS[id].datos }));
// el ataque cargado evoluciona con las estrellas del arma
const CHG_LV = {
  spin:   [tr('Giro'), tr('Giro amplio'), tr('Doble giro'), tr('Giro de cuchillas'), tr('Tormenta de acero')],
  quake:  [tr('Terremoto'), tr('Gran terremoto'), tr('Réplica'), tr('Ondas sísmicas'), tr('Meteoro')],
  lunge:  [tr('Embestida'), tr('Embestida larga'), tr('Doble embestida'), tr('Embestida de cuchillas'), tr('Danza mortal')],
  power:  [tr('Disparo potente'), tr('Flecha perforante'), tr('Tridente'), tr('Flecha divisoria'), tr('Andanada')],
  volley: [tr('Abanico'), tr('Gran abanico'), tr('Doble abanico'), tr('Abanico rebotante'), tr('Tormenta de flechas')],
  nova:   [tr('Nova'), tr('Gran nova'), tr('Doble nova'), tr('Espiral arcana'), tr('Cataclismo')],
  boomer: [tr('Doble bumerán'), tr('Bumerán triple'), tr('Órbita'), tr('Órbita doble'), tr('Tormenta de bumeranes')],
  lash:   [tr('Latigazo circular'), tr('Doble latigazo'), tr('Cadena atrapante'), tr('Látigo de púas'), tr('Tormenta de cadenas')],
  bash:   [tr('Empujón'), tr('Gran empujón'), tr('Carga con escudo'), tr('Muro de púas'), tr('Baluarte de púas')],
  blast:  [tr('Perdigonada'), tr('Perdigonada amplia'), tr('Bala explosiva'), tr('Bala encadenada'), tr('Cañonazo')],
  reap:   [tr('Hoz gigante'), tr('Doble hoz'), tr('Remolino de hoces'), tr('Hoces errantes'), tr('Cosecha')],
  legion: [tr('Legión'), tr('Legión mayor'), tr('Caballero óseo'), tr('Ejército'), tr('Rey de huesos')],
  ray:    [tr('Rayo concentrado'), tr('Rayo doble'), tr('Prisma'), tr('Rayo giratorio'), tr('Aniquilación')],
  // armas del Nigromante (v0.69)
  almas:    [tr('Tres almas'), tr('Coro de almas'), tr('Cinco almas'), tr('Almas errantes'), tr('Éxodo de almas')],
  vacio:    [tr('Singularidad'), tr('Gran singularidad'), tr('Horizonte de sucesos'), tr('Colapso'), tr('Fin del vacío')],
  grimorio: [tr('Cosecha de almas'), tr('Cosecha voraz'), tr('Cosecha profunda'), tr('Cosecha del abismo'), tr('Juicio de almas')],
  linterna: [tr('Linterna'), tr('Linterna duradera'), tr('Linterna eterna'), tr('Linterna sagrada'), tr('Faro de almas')],
  tomo:     [tr('Barrera'), tr('Barrera firme'), tr('Barrera duradera'), tr('Barrera triple'), tr('Santuario')],
  pluma:    Array(5).fill(tr('Dibujar runas')),   // v0.85: Pluma de las Runas (el clic derecho dibuja, 26g-pluma.js)
  // armas de la Bestia (v0.77)
  garras:    [tr('Desgarro'), tr('Desgarro feroz'), tr('Tormenta de garras'), tr('Frenesí de garras'), tr('Carnicería')],
  colmillos: [tr('Mordida feroz'), tr('Mordida salvaje'), tr('Mordida sangrienta'), tr('Mordida voraz'), tr('Fauces del abismo')],
  cuernos:   [tr('Embestida'), tr('Embestida brutal'), tr('Doble embestida'), tr('Estampida'), tr('Avalancha')],
  cola:      [tr('Púas'), tr('Lluvia de púas'), tr('Abanico de púas'), tr('Anillo de púas'), tr('Tormenta de púas')],
};
const chgName = w => CHG_LV[w.chg][(w.stars || 1) - 1];
const FX_NAME = { stun: tr('aturde'), push: tr('empuja lejos'), slow: tr('ralentiza'), burn: tr('quema'), poison: tr('envenena'), explode: tr('explota'), chain: tr('rayo en cadena'), homing: tr('teledirigido') };
// cada arma es un tipo base + un nivel de estrellas + mejoras de la forja
function mkW(id, stars = 1) {
  const b = WEAPONS.find(w => w.id === id);
  return applyW({ ...b, tier: b.rarity, base: b, stars, up: { dmg: 0, rate: 0, chg: 0, en: 0, esp: 0, bones: 0 }, el: null, elC: 0, elLv: 0 });
}
// el poder lo marcan las estrellas: a igual nivel todas las armas rinden parecido (daño por segundo),
// y cada estrella sube el daño lo bastante para que se note el salto de color
const STAR_MUL = [1, 1.5, 2.2, 3.1, 4.3];
const REF_DPS = { melee: 9, bow: 8, staff: 8 };   // v0.48: arcos y bastones +14 %
// armas que golpean varias veces, atraviesan o dañan en área rinden menos por golpe
const PW = {};
for (const id in WEAPON_DEFS) if (WEAPON_DEFS[id].potencia) PW[id] = WEAPON_DEFS[id].potencia;
const baseDmg = b => REF_DPS[b.type] * b.cd / (b.shots || 1) * (PW[b.id] || 1);
// cada clase domina una familia de armas: +30 % con las suyas, −30 % con las de otra clase; los bastones son neutrales
let CUR_CHAR = 'knight';
const FAMILY = { knight: [], archer: [], rogue: [], necro: [], beast: [] };
for (const id of weaponList()) if (WEAPON_DEFS[id].familia) FAMILY[WEAPON_DEFS[id].familia].push(id);
function affinity(id, ch = CUR_CHAR) {
  if (FAMILY[ch] && FAMILY[ch].includes(id)) return 1;
  for (const k in FAMILY) if (k !== ch && FAMILY[k].includes(id)) return -1;
  return 0;
}
function applyW(w) {
  const b = w.base, s = w.stars, u = w.up;
  w.rarity = 's' + s;
  w.elMul = w.el ? 1.1 + .05 * ((w.elC || 0) + Math.max(0, (w.elLv || 0) - 1)) : 1;
  w.aff = affinity(b.id);
  w.dmg = Math.max(1, Math.round(baseDmg(b) * STAR_MUL[s - 1] * (1 + .08 * u.dmg) * w.elMul * (1 + .3 * w.aff)));
  w.cd = +(b.cd * Math.pow(.9, u.rate)).toFixed(3);
  w.en = Math.max(0, b.en + Math.floor((s - 1) / 2) - u.en);
  w.chgEn = Math.max(4, Math.round((b.chgEn + 5 * (s - 1)) * (1 - .12 * u.en)));
  w.chgMul = 1 + .2 * u.chg;
  w.elOn = !!w.el && w.elC >= 3;
  return w;
}
// poder real de un arma comparado con una 1★ normal: estrellas, forja, elemento y afinidad (v0.55, lo usan los enemigos que se adaptan)
const wPower = w => STAR_MUL[w.stars - 1] * (1 + .08 * w.up.dmg) * (w.elMul || 1) * (1 + .3 * (w.aff || 0)) / Math.pow(.9, w.up.rate);
const W = id => mkW(id, 1);
// arma inicial: siempre 1★; las que no son del personaje se compran con gemas
const START_COST = { common: 2, uncommon: 3, rare: 5, epic: 7 };
function starterW(id) { const w = mkW(id, 1); w.starter = true; return applyW(w); }
// probabilidad de cada nivel de estrellas según de dónde sale el arma
const STAR_W = (E => ({ enemy: E.enemigo, chest: E.cofre, gold: E.cofreDorado, shop: E.tienda }))(DATOS.botin.estrellas);   // src/datos/botin.jsonc
function rollStars(src) {
  const wts = STAR_W[src].slice();
  if (rc('trebol')) for (let i = 2; i < 5; i++) wts[i] *= 1.7;
  const cap = G && G.floor >= 3 ? 5 : 3;              // 4★ y 5★ solo desde el piso 3
  for (let i = cap; i < 5; i++) wts[i] = 0;
  let roll = Math.random() * wts.reduce((a, b) => a + b, 0);
  for (let i = 0; i < 5; i++) { roll -= wts[i]; if (roll <= 0) return i + 1; }
  return 1;
}
function rollWeapon(src = 'chest') {
  // v0.69: la mitad de las veces el arma es de tu clase; el cofre dorado ya no quita las comunes (da más estrellas)
  const normales = WEAPONS.filter(w => !WEAPON_DEFS[w.id].unica);   // v0.80: las únicas (Excalibur) no salen en el botín
  const mias = normales.filter(w => FAMILY[CUR_CHAR]?.includes(w.id));
  const pool = mias.length && Math.random() < DATOS.botin.armaDeTuClase ? mias : normales;
  let roll = Math.random() * pool.reduce((a, w) => a + RWEIGHT[w.rarity], 0), t = pool[0];
  for (const w of pool) { roll -= RWEIGHT[w.rarity]; if (roll <= 0) { t = w; break; } }
  return mkW(t.id, rollStars(src));
}
function weaponStats(w) {
  const parts = [tr`${w.dmg} daño${w.shots > 1 ? ' ×' + w.shots : ''}`, `${w.en ? w.en + tr(' energía') : tr('sin coste')}`, tr`carga: ${chgName(w)} (${w.chgEn})`];
  const nUp = w.up ? w.up.dmg + w.up.rate + w.up.chg + w.up.en + (w.up.esp || 0) + (w.up.bones || 0) : 0;
  if (w.style) parts.push(STYLE[w.style].d);
  if (nUp) parts.push(tr`forjada +${nUp}`);
  if (w.aff) parts.push(w.aff > 0 ? tr('afín a tu clase +30 %') : tr('de otra clase −30 %'));
  if (w.spd) parts.push(tr`+${Math.round(w.spd * 100)} % velocidad`);
  if (w.dodge) parts.push(tr`esquiva −${Math.round(w.dodge * 100)} % recarga`);
  if (w.veil) parts.push(tr`al matar ${String(w.veil).replace('.', ',')} s invisible`);
  if (w.back) parts.push(tr`+${Math.round(w.back * 100)} % por la espalda`);
  if (w.starter) parts.push(tr('inicial'));
  if (w.id === 'pluma') parts.push(tr('Clic derecho mantenido: dibuja una runa. Línea = Rayo, círculo = Prisión, zigzag = Tormenta, triángulo = Fuego, C = Muro, círculo a tu alrededor = Escudo, V = Salto de tinta, espiral = Vórtice, garabato = Borrón (10 de energía); toque = Descarga (25); T = Reloj parado (40, el tiempo se detiene 10 s). Nigromante: R: Escritura prohibida (20 s, runas gratis y dobles)'));
  if (w.id === 'silencio') parts.push(tr('Clic derecho mantenido: cortas sin parar y los cortes quedan suspendidos; al soltar envainas y estallan todos (+20 % por cada corte extra). Asesino: Silencio (3 muertes al envainar = invisible 2 s) y R: Instante eterno (tiempo congelado 8 s)'));
  if (w.id === 'golondrinas') parts.push(tr('Las flechas se clavan; clic derecho: vuelven atravesando todo (×1,5). Arquera: Vuelo perfecto (5 enemigos en una llamada = disparo triple) y R: Bandada (25 s)'));
  if (w.id === 'excalibur') parts.push(tr('Caballero: +15 % de daño, −20 % de daño recibido, Vaina de Ávalon (una vez por sala, sobrevives con 1 de vida) y R: Rey de los Caballeros (2 min)'));
  if (w.el) parts.push(tr`+${Math.round((w.elMul - 1) * 100)} % daño elemental`);
  if (w.el) parts.push(w.elOn ? tr`${ELEMS[w.el].n}: ${elAbName(w)} Nv${w.elLv}` : `${ELEMS[w.el].n} ${w.elC}/3`);
  if (w.fx) parts.push(FX_NAME[w.fx]);
  if (w.pierce && w.pierce < 99) parts.push(tr('atraviesa ') + w.pierce);
  if (w.pierce >= 99) parts.push(tr('atraviesa todo'));
  if (w.leech) parts.push(tr('roba vida'));
  return parts.join(' · ');
}

const RELICS = {
  corazon:  { n: tr('Corazón de piedra'),  d: tr('+2 de vida máxima y te cura 2.'), c: '#d4474b' },
  escudo:   { n: tr('Escudo rúnico'),      d: tr('+1 de escudo máximo.'), c: '#8fb7d9' },
  botas:    { n: tr('Botas de viento'),    d: tr('+15 % de velocidad.'), c: '#9be0c8' },
  rebote:   { n: tr('Flechas rebotantes'), d: tr('Tus flechas rebotan una vez en las paredes.'), c: '#e3a24a', u: 1, cls: ['archer', 'rogue'] },
  onda:     { n: tr('Onda cortante'),      d: tr('Los tajos de espada lanzan una onda.'), c: '#ece4cf', u: 1, cls: ['knight', 'rogue'] },
  veneno:   { n: tr('Colmillo venenoso'),  d: tr('Tus golpes envenenan: 1 de daño por segundo durante 3 s.'), c: '#9be05a', u: 1 },
  ojo:      { n: tr('Ojo del cazador'),    d: tr('+15 % de probabilidad de crítico.'), c: '#ffd27a' },
  vampiro:  { n: tr('Sangre de vampiro'),  d: tr('Cada 12 enemigos derrotados recuperas 1 de vida.'), c: '#b0303a', u: 1 },
  carcaj:   { n: tr('Carcaj extra'),       d: tr('Los arcos disparan 1 flecha más.'), c: '#c9a46a', cls: ['archer'] },
  piedra:   { n: tr('Piedra de afilar'),   d: tr('+20 % de daño.'), c: '#bdb6a8' },
  reloj:    { n: tr('Reloj de arena'),     d: tr('La esquiva recarga un 40 % más rápido.'), c: '#e8d08a', u: 1 },
  iman:     { n: tr('Imán de oro'),        d: tr('Atraes monedas desde lejos y los enemigos sueltan más.'), c: '#f0c040', u: 1 },
  bateria:  { n: tr('Batería arcana'),     d: tr('+40 de energía máxima y se recarga más rápido.'), c: '#5aa4e8' },
  espinas:  { n: tr('Coraza de espinas'),  d: tr('Al recibir daño disparas espinas alrededor.'), c: '#7a9a5a', u: 1 },
  trebol:   { n: tr('Trébol de cuatro'),   d: tr('Los cofres sueltan mejores armas y un objeto extra.'), c: '#6cc46a', u: 1 },
  polvora:  { n: tr('Pólvora negra'),      d: tr('Al esquivar dejas una bomba. Las explosiones no te dañan.'), c: '#8a84a0', u: 1 },
  // reliquias de clase (v0.60): solo salen a su clase y salen más seguido
  estandarte: { n: tr('Estandarte del baluarte'), d: tr('Baluarte dura 1 s más.'), c: '#e3a24a', cls: ['knight'] },
  guantelete: { n: tr('Guantelete de hierro'),    d: tr('Represalia hace +50 % de daño.'), c: '#d4474b', cls: ['knight'] },
  broquel:    { n: tr('Broquel pulido'),          d: tr('El Desvío recarga un 40 % más rápido.'), c: '#8fb7d9', u: 1, cls: ['knight'] },
  pluma:      { n: tr('Pluma de halcón'),         d: tr('La Concentración se llena un 35 % más rápido.'), c: '#9be07a', cls: ['archer'] },
  mira:       { n: tr('Mira de largo alcance'),   d: tr('+25 % de daño a enemigos lejanos.'), c: '#ffd27a', cls: ['archer'] },
  punta:      { n: tr('Punta dorada'),            d: tr('El disparo concentrado hace +50 % de daño.'), c: '#f0c040', cls: ['archer'] },
  capa:       { n: tr('Capa de sombras'),         d: tr('Sombra dura 1 s más.'), c: '#6b6480', cls: ['rogue'] },
  punal:      { n: tr('Puñal ritual'),            d: tr('Los golpes por la espalda hacen +50 % de daño.'), c: '#bb7cf0', cls: ['rogue'] },
  brazalete:  { n: tr('Brazalete del duelista'),  d: tr('El combo suma +2 % más por golpe y dura un 50 % más.'), c: '#e05ab0', cls: ['rogue'] },
  craneo:     { n: tr('Cráneo del liche'),        d: tr('El hechizo potenciado sale un hechizo antes.'), c: '#b98cff', u: 1, cls: ['necro'] },
  filacteria: { n: tr('Filacteria'),              d: tr('La Nova de almas recarga un 30 % más rápido.'), c: '#9be0a0', u: 1, cls: ['necro'] },
  cirio:      { n: tr('Cirio negro'),             d: tr('Cada enemigo que matas te devuelve 2 de energía.'), c: '#ffd27a', cls: ['necro'] },
};
// ¿puede salirle esta reliquia a esta clase? (las de clase solo a la suya)
const relicFor = (id, ch) => !RELICS[id].cls || RELICS[id].cls.includes(ch);

const CHARS = {
  knight: { name: tr('Caballero'), spr: 'knight', hp: 8, sh: 6, speed: 175, en: 100, start: ['rusty', 'club'], abil: tr('Baluarte'), abilDesc: tr('2,5 s invulnerable; las balas que te tocan rebotan.'), cd: 14, cost: 0,
            role: tr('Aguanta y castiga de cerca'), fam: tr('espadas, mazas, lanzas y escudo'),
            mech: tr('Desvío: si te golpean justo después de atacar, anulas el golpe y contraatacas. Represalia: tras recibir daño, tu siguiente golpe hace +50 %. Esquiva: carga con escudo que daña y empuja.') },
  archer: { name: tr('Tirador'),   spr: 'archer', hp: 6, sh: 3, speed: 190, en: 140, start: ['short', 'sling'], abil: tr('Lluvia de flechas'), abilDesc: tr('3 oleadas de flechas en todas direcciones.'), cd: 10, cost: 10,
            role: tr('Mantén la distancia y apunta'), fam: tr('arcos, honda, ballesta y mosquete'),
            mech: tr('Concentración: cada disparo la carga; llena, lanzas una flecha dorada ×3 que lo atraviesa todo. Recibir daño la vacía. Esquiva: voltereta larga.') },
  rogue:  { name: tr('Asesino'),   spr: 'rogue',  hp: 5, sh: 4, speed: 205, en: 100, start: ['night', 'shuriken'], abil: tr('Sombra'), abilDesc: tr('5 s invisible: ningún enemigo te ve, ni los jefes. Más rápido y todo golpe es crítico.'), cd: 12, cost: 20,
            role: tr('Entra, golpea por la espalda y sal'), fam: tr('katana, estrellas ninja, kusarigama y guadaña'),
            mech: tr('Crítico: 35 % de golpes críticos. Por la espalda: ×2 a quien no te mira. Combo: cada golpe seguido suma +5 % (hasta +50 %). Matar recarga una esquiva. Esquiva: 2 parpadeos seguidos que te vuelven invisible un instante. Reflejos: los enemigos, sus ataques y sus balas van un 20 % más lentos.') },
  // v0.69: el Nigromante (dibujo provisional: el del Asesino hasta que llegue su hoja HD)
  necro:  { name: tr('Nigromante'), spr: 'necro',  hp: 5, sh: 3, speed: 185, en: 180, start: ['almas', 'linterna'], abil: tr('Nova de almas'), abilDesc: tr('Una explosión de almas a tu alrededor que daña, empuja y congela a los enemigos un momento.'), cd: 11, cost: 25,
            role: tr('Hechizos a distancia y magia de soporte'), fam: tr('báculo, orbe, grimorio, ojo, linterna y tomo'),
            mech: tr('Hechizo potenciado: cada 4 hechizos, el siguiente sale gratis, más grande, con +50 % de daño y atravesando 3 enemigos. Mucha energía y poca vida. Armas de soporte: la Linterna te cura y el Tomo te protege.') },
  // v0.77: la Bestia (pelea con su cuerpo: garras, colmillos, cuernos y cola)
  beast:  { name: tr('Bestia'), spr: 'beast', hp: 10, sh: 3, speed: 195, en: 80, start: ['garras', 'colmillos'], abil: tr('Rugido'), abilDesc: tr('Un rugido que aturde a los enemigos cercanos y te da +25 % de daño durante 4 s.'), cd: 12, cost: 25,
            role: tr('Una criatura que pelea con su propio cuerpo'), fam: tr('garras, colmillos, cuernos y cola'),
            mech: tr('Instinto salvaje: con la mitad de la vida o menos haces +30 % de daño y corres más. Sed de sangre: cada 10 golpes que aciertas te curan 1. Esquiva: un salto que araña a todo lo que atraviesas. Fuerza bestial: +15 % de daño. Piel gruesa: recibes un 15 % menos de daño. Frenesí: cada baja te da +6 % de daño y velocidad durante 5 s (hasta 5 veces).') },
};
const UPG = {
  hp:   { name: tr('Vitalidad'),      desc: tr('+1 de vida máxima por nivel'), max: 5, cost: [2, 3, 4, 5, 6] },
  coin: { name: tr('Bolsa heredada'), desc: tr('+10 monedas al empezar por nivel'), max: 5, cost: [1, 2, 3, 4, 5] },
  en:   { name: tr('Reserva arcana'), desc: tr('+15 de energía máxima por nivel'), max: 5, cost: [2, 3, 4, 5, 6] },
  // mejoras propias de cada clase: el altar muestra solo las del personaje elegido
  k_parry: { cls: 'knight', name: tr('Temple'),          desc: tr('El Desvío se recarga 0,3 s antes por nivel'), max: 5, cost: [2, 3, 4, 5, 6] },
  k_bash:  { cls: 'knight', name: tr('Escudo pesado'),   desc: tr('+20 % de daño de la carga con escudo y +10 % de Represalia por nivel'), max: 5, cost: [2, 3, 4, 5, 6] },
  a_focus: { cls: 'archer', name: tr('Pulso sereno'),    desc: tr('La Concentración se llena un 10 % más rápido por nivel'), max: 5, cost: [2, 3, 4, 5, 6] },
  a_gold:  { cls: 'archer', name: tr('Flecha dorada'),   desc: tr('El disparo concentrado hace +0,4× de daño por nivel (×3 → ×5)'), max: 5, cost: [2, 3, 4, 5, 6] },
  r_back:  { cls: 'rogue',  name: tr('Instinto letal'),  desc: tr('+20 % de daño por la espalda por nivel'), max: 5, cost: [2, 3, 4, 5, 6] },
  r_veil:  { cls: 'rogue',  name: tr('Pasos ligeros'),   desc: tr('+0,1 s de invisibilidad al esquivar y +3 % de velocidad por nivel'), max: 5, cost: [2, 3, 4, 5, 6] },
  n_alma:  { cls: 'necro',  name: tr('Almas hambrientas'), desc: tr('El hechizo potenciado hace +15 % de daño por nivel'), max: 5, cost: [2, 3, 4, 5, 6] },
  b_ruge:  { cls: 'beast',  name: tr('Rugido atronador'), desc: tr('El Rugido llega 15 px más lejos y aturde 0,2 s más por nivel'), max: 5, cost: [2, 3, 4, 5, 6] },
  b_sed:   { cls: 'beast',  name: tr('Sed insaciable'), desc: tr('La Sed de sangre cura con 1 golpe menos por nivel (10 → 5)'), max: 5, cost: [2, 3, 4, 5, 6] },
  n_nova:  { cls: 'necro',  name: tr('Nova profunda'),   desc: tr('La Nova de almas llega 15 px más lejos y congela 0,2 s más por nivel'), max: 5, cost: [2, 3, 4, 5, 6] },
};
// nivel de una mejora de clase comprada para esta partida
const cu = id => (G && G.player && G.player.cu && G.player.cu[id]) || 0;

const DIFFS = {
  easy:   { name: tr('Aprendiz'),  desc: tr('Enemigos con menos vida, más lentos para atacar y peor puntería. Gemas ×0,75.'), hp: .75, rate: .8, count: -1, elite: -.05, lead: .25, dodge: .15, tokens: 2, gem: .75 },
  normal: { name: tr('Guardián'),  desc: tr('La experiencia pensada: los enemigos te rodean, anticipan y esquivan.'), hp: 1, rate: 1, count: 0, elite: 0, lead: .6, dodge: .4, tokens: 3, gem: 1 },
  hard:   { name: tr('Pesadilla'), desc: tr('Más vida, más enemigos y élites, ataques más rápidos y puntería casi perfecta. Gemas ×1,5.'), hp: 1.3, rate: 1.22, count: 1, elite: .08, lead: .9, dodge: .65, tokens: 5, gem: 1.5 },
};
// Aspectos (v0.51): cambian los colores de detalle del personaje; se compran una vez con gemas y son solo estéticos
const SKINS = {
  ceniza:    { n: tr('Ceniza'),    cost: 4, cols: ['#d8d4cc', '#6e6a78'] },
  sangre:    { n: tr('Sangre'),    cost: 6, cols: ['#ff4f5a', '#5a1020'] },
  espectral: { n: tr('Espectral'), cost: 8, cols: ['#7ff0e8', '#2a7a9a'] },
};
// el aspecto elegido para una clase, si está comprado
const skinOf = ch => { const k = SAVE.skin && SAVE.skin[ch]; return k && SKINS[k] && SAVE.skins && SAVE.skins[ch + ':' + k] ? k : ''; };
// Círculos del Abismo (v0.50): cada victoria abre uno más; las reglas se suman y dan más gemas
const CIRCLES = [
  null,
  { n: tr('Primer círculo'),  d: tr('Los enemigos atacan un 12 % más rápido.') },
  { n: tr('Segundo círculo'), d: tr('Caen la mitad de pociones.') },
  { n: tr('Tercer círculo'),  d: tr('Los enemigos tienen +20 % de vida.') },
  { n: tr('Cuarto círculo'),  d: tr('Más élites y un enemigo más por oleada.') },
  { n: tr('Quinto círculo'),  d: tr('Tu escudo tarda el doble en empezar a recargarse.') },
];
const CIRC_MAX = CIRCLES.length - 1;
const circ = n => ((G && G.circ) || 0) >= n;
// aplica las reglas de los círculos a una dificultad
const circMod = b => ({ ...b, rate: b.rate * (circ(1) ? 1.12 : 1), hp: b.hp * (circ(3) ? 1.2 : 1), elite: b.elite + (circ(4) ? .06 : 0), count: b.count + (circ(4) ? 1 : 0),
  gem: b.gem * (1 + .25 * ((G && G.circ) || 0)) });
const potMul = () => circ(2) ? .5 : 1;
function D() { return (G && G.dx) || circMod(DIFFS[(G && G.diff) || SAVE.diff] || DIFFS.normal); }

// las estadísticas de cada enemigo viven en su archivo de 01b-enemigos/
const ENEMY = {};
for (const id of enemyList()) ENEMY[id] = ENEMIES[id].stats;

// los pisos se diseñan en src/datos/pisos/ (un archivo por piso); aquí se traducen al formato del motor
const FLOORS = DATOS.pisos.map(d => {
  const C = d.colores, f = { name: d.nombre, pal: { fa: C.sueloA, fb: C.sueloB, crack: C.grietas, wt: C.muroArriba, wf: C.muroFrente, we: C.muroBorde, sp: C.manchas },
    pool1: d.enemigosCerca, pool2: d.enemigosLejos, boss: d.jefe, light: [d.luz.clara, d.luz.hastaNoche, d.luz.oscuridad], elite: d.elites,
    music: { root: d.musica.nota, tempo: d.musica.tempo }, mar: d.mar, baldosa: d.baldosa || 'losas' };
  if (d.terror) { f.music.horror = true; f.horror = true; }
  return f;
});
// oleadas y botín: src/datos/oleadas.jsonc y src/datos/botin.jsonc
const OLEADAS = DATOS.oleadas, BOTIN = DATOS.botin;
// cada jefe vive en su archivo de 01e-jefes/
const BOSSES = {};
for (const id of bossList()) BOSSES[id] = BOSS_DEFS[id].datos;

// Otros módulos no pueden reasignar estas variables directamente (un import es de solo lectura): usan estas funciones.
function setCUR_CHAR(v) { return (CUR_CHAR = v); }

export { REF_DPS, relicFor, wPower, applyW, BOSSES, BOTIN, CHARS, chgName, circ, CIRC_MAX, CIRCLES, circMod, cu, CUR_CHAR, D, DIFFS, ENEMY, FLOORS, mkW, OLEADAS, potMul, RARITY, RELICS, rollStars, rollWeapon, RORDER, setCUR_CHAR, skinOf, SKINS, STAR_MUL, START_COST, starterW, UPG, W, WEAPONS, weaponStats };
