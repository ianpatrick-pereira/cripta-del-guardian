// Cuernos (Bestia, v0.77): cornada lenta y pesada que empuja lejos y aturde un instante
import { tr } from '../00b-textos.js';
import { dist } from '../01-utilidades.js';
import { defWeapon } from '../01a-registro.js';
import { sfx } from '../05-audio.js';
import { G } from '../07-estado.js';
import { burst, later, shake } from '../09-efectos.js';
import { golpeBestia } from '../25c-bestia.js';
const aturdir = (e, t) => { t = e.isBoss ? t / 3 : e.isSub ? t / 2 : t; e.aturdT = Math.max(e.aturdT || 0, t); e.slowT = Math.max(e.slowT || 0, t); e.slowK = e.isBoss ? .5 : .05; };
defWeapon('cuernos', {
  orden: 58,
  datos: { name: tr('Cuernos'), type: 'melee', style: 'cuernos', shape: 'horns', rarity: 'rare', dmg: 9, cd: .55, range: 46, arc: 1.4, en: 2, chg: 'cuernos', chgEn: 25 },
  familia: 'beast',
  estilo: {
    d: tr('empuja lejos y aturde un instante'),
    esp: { n: tr('Cuernos de hueso'), d: tr('aturde más tiempo') },
    el: { fire: tr('Cuernos ígneos'), water: tr('Cuernos de coral'), air: tr('Cuernos del trueno'), earth: tr('Cuernos de roca') },
    ataque(p, w, { a, dmg }) {
      golpeBestia(p, w, { a, dmg, kb: 520, dur: .18, alPegar: e => aturdir(e, .35 + .15 * (w.up.esp || 0)) });
      sfx(130, .1, 'square', .05, -40);
    },
    // Embestida: carga en línea recta arrollando a todos (2 cargas desde 3★) y al frenar aturde a los de alrededor
    cargado(p, w, { a, S, dm }) {
      p.dvx = Math.cos(a); p.dvy = Math.sin(a); p.dashT = .3; p.inv = Math.max(p.inv, .4);
      p.lunge = { dmg: dm(1.8), hit: new Set(), w, reps: S >= 3 ? 2 : 1, knives: 0, len: .3 };
      const fin = .3 * (S >= 3 ? 2 : 1) + .03;
      later(fin, () => {
        if (G.over) return;
        const R = 70 + 8 * S;
        for (const e of G.enemies) if (!e.dead && !e.air && dist(e, p) < R + e.r) aturdir(e, .6 + .2 * S);
        burst(p.x, p.y, '#c8b89a', 14, 160, 5); shake(6); sfx(90, .2, 'square', .06, -30);
      });
    }
  }
});
