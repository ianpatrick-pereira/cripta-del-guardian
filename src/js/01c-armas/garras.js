// Garras (Bestia, v0.77): zarpazos rápidos que alternan de lado; cada tercer zarpazo desangra
import { tr } from '../00b-textos.js';
import { defWeapon } from '../01a-registro.js';
import { sfx } from '../05-audio.js';
import { later } from '../09-efectos.js';
import { golpeBestia } from '../25c-bestia.js';
defWeapon('garras', {
  orden: 56,
  datos: { name: tr('Garras'), type: 'melee', style: 'garras', shape: 'claws', rarity: 'common', dmg: 4, cd: .22, range: 46, arc: 2.2, en: 1, chg: 'garras', chgEn: 20 },
  familia: 'beast',
  estilo: {
    d: tr('cada tercer zarpazo deja sangrando'),
    esp: { n: tr('Uñas afiladas'), d: tr('cada zarpazo desangra un poco más') },
    el: { fire: tr('Garras ígneas'), water: tr('Garras de marea'), air: tr('Garras del viento'), earth: tr('Garras de roca') },
    ataque(p, w, { a, dmg }) {
      p.garraN = (p.garraN || 0) + 1;
      golpeBestia(p, w, { a, dmg, kb: 120, sangre: p.garraN % 3 === 0 ? 1 + (w.up.esp ? 1 : 0) : 0 });
      sfx(520 + (p.garraN % 2) * 120, .05, 'sawtooth', .025, -300);
    },
    // Desgarro: una ráfaga de zarpazos seguidos (más con más estrellas); a 5★ termina con un zarpazo en círculo
    cargado(p, w, { S, dm }) {
      const n = 2 + S;
      for (let i = 0; i < n; i++) later(i * .07, () => { golpeBestia(p, w, { a: p.aim, dmg: dm(.75), range: w.range * 1.15, kb: 90, sangre: 1, dur: .1 }); sfx(600 + i * 40, .04, 'sawtooth', .025, -300); });
      if (S >= 5) later(n * .07 + .05, () => golpeBestia(p, w, { a: p.aim, dmg: dm(1.6), range: w.range * 1.6, kb: 320, sangre: 2, spin: true, dur: .2 }));
    }
  }
});
