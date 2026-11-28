// Orbe del vacío (Nigromante, v0.70; reemplaza al Cetro de escarcha). Idea elegida por Patrick:
// - Ataque: esferas de vacío; donde chocan (o se apagan) se abre un mini agujero negro un instante
//   que atrae a los enemigos cercanos hacia el centro y les hace daño.
// - Cargado (especial), «Singularidad»: un agujero negro grande donde apuntas que traga a los de alrededor
//   unos segundos y al final explota. Más grande, más largo y más fuerte con las estrellas.
import { tr } from '../00b-textos.js';
import { defWeapon } from '../01a-registro.js';
import { sfx } from '../05-audio.js';
import { shake } from '../09-efectos.js';
import { shootPlayer } from '../11-jugador.js';
import { beamLen, espLv } from '../12-armas-con-estilo-propio.js';
import { almaVuela } from '../37g-baculo-hd.js';
import { abrirAgujero } from '../37h-vacio.js';

defWeapon('vacio', {
  orden: 51,
  datos: { name: tr('Orbe del vacío'), type: 'staff', style: 'vacio', shape: 'rod', gem: '#a070ff', rarity: 'uncommon', dmg: 3, cd: .55, speed: 380, pierce: 0, shots: 1, en: 3, chg: 'vacio', chgEn: 22 },
  familia: 'necro',
  potencia: .5,
  estilo: {
    d: tr('esferas de vacío: donde chocan abren un mini agujero negro que atrae y daña'),
    esp: { n: tr('Gravedad'), d: tr('agujeros un 15 % más grandes por nivel') },
    el: { fire: tr('Orbe del sol muerto'), water: tr('Orbe abisal'), air: tr('Orbe del torbellino'), earth: tr('Orbe de obsidiana') },
    ataque(p, w, { a, dmg }) {
      const R = 55 * (1 + .15 * espLv(w)), dh = Math.max(1, Math.round(dmg * .35));
      shootPlayer(p, w, a, dmg, { r: 7, life: 1.1, color: '#a070ff', ...almaVuela(w),
        alMorir: pr => abrirAgujero(pr.x, pr.y, { R, t: .9, tira: 150, dmg: dh, tick: .3, w }) });
      sfx(180, .12, 'sine', .04, -60); sfx(700, .06, 'triangle', .015, -500);
    },
    // especial: Singularidad donde apuntas (sin atravesar paredes)
    cargado(p, w, { a, S, dm }) {
      const lejos = Math.max(40, beamLen(p, a, Math.min(p.aimD || 220, 340)) - 12);
      abrirAgujero(p.x + Math.cos(a) * lejos, p.y + Math.sin(a) * lejos,
        { R: 95 + 10 * S, t: 2.2 + .3 * S, tira: 260, dmg: dm(.45), tick: .25, w, grande: true, fin: dm(2 + .4 * S) });
      shake(3); sfx(60, 1.2, 'sawtooth', .05, 30); sfx(300, .8, 'sine', .03, -250);
    }
  }
});
