// Colmillos (Bestia, v0.77): mordida corta y fuerte; cada 6 mordidas que aciertan, 1 de vida
import { tr } from '../00b-textos.js';
import { defWeapon } from '../01a-registro.js';
import { sfx } from '../05-audio.js';
import { G } from '../07-estado.js';
import { addText, later } from '../09-efectos.js';
import { golpeBestia } from '../25c-bestia.js';
// cura de la mordida (no pasa de la vida máxima)
function muerdeCura(p, n) {
  if (!n || (p.mordN = (p.mordN || 0) + 1) % 6 || p.hp >= p.maxHp) return;
  p.hp++; addText(p.x, p.y - 24, tr('+1 vida'), '#d4474b', 12);
}
defWeapon('colmillos', {
  orden: 57,
  datos: { name: tr('Colmillos'), type: 'melee', style: 'colmillos', shape: 'fangs', rarity: 'uncommon', dmg: 7, cd: .4, range: 42, arc: 1.3, en: 2, chg: 'colmillos', chgEn: 22 },
  familia: 'beast',
  estilo: {
    d: tr('cada 6 mordidas que aciertan te curan 1'),
    esp: { n: tr('Mandíbula de hierro'), d: tr('la mordida desangra') },
    el: { fire: tr('Mordida ígnea'), water: tr('Mordida helada'), air: tr('Mordida veloz'), earth: tr('Mordida pétrea') },
    ataque(p, w, { a, dmg }) {
      const n = golpeBestia(p, w, { a, dmg, kb: 160, sangre: w.up.esp ? 1 : 0, dur: .16 });
      muerdeCura(p, n); sfx(220, .07, 'square', .04, -120);
    },
    // Mordida feroz: salta hacia donde apuntas mordiendo lo que cruza y al caer da una mordida enorme que desangra
    cargado(p, w, { a, S, dm }) {
      p.dvx = Math.cos(a); p.dvy = Math.sin(a); p.dashT = .18 + .02 * S; p.inv = Math.max(p.inv, .3);
      p.lunge = { dmg: dm(1.2), hit: new Set(), w, reps: 1, knives: 0, len: p.dashT };
      later(p.dashT + .02, () => {
        if (G.over) return;
        const n = golpeBestia(p, w, { a: p.aim, dmg: dm(1.6 + .3 * S), range: w.range * 1.4, arc: 1.8, kb: 300, sangre: S >= 3 ? 2 : 1, dur: .2 });
        if (n && S >= 4 && p.hp < p.maxHp) { p.hp++; addText(p.x, p.y - 24, tr('+1 vida'), '#d4474b', 12); }
        sfx(160, .12, 'square', .05, -80);
      });
    }
  }
});
