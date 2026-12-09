// Cola (Bestia, v0.77): coletazo en círculo que golpea a todo lo que te rodea; el cargado dispara púas
import { tr } from '../00b-textos.js';
import { TAU } from '../01-utilidades.js';
import { defWeapon } from '../01a-registro.js';
import { sfx } from '../05-audio.js';
import { G } from '../07-estado.js';
import { golpeBestia } from '../25c-bestia.js';
defWeapon('cola', {
  orden: 59,
  datos: { name: tr('Cola'), type: 'melee', style: 'cola', shape: 'tail', rarity: 'uncommon', dmg: 5, cd: .46, range: 58, arc: 6.28, en: 2, chg: 'cola', chgEn: 22 },
  familia: 'beast',
  potencia: .8,
  estilo: {
    d: tr('golpea a todo lo que te rodea'),
    esp: { n: tr('Cola de púas'), d: tr('el coletazo llega más lejos') },
    el: { fire: tr('Cola ígnea'), water: tr('Cola de marea'), air: tr('Cola del vendaval'), earth: tr('Cola de roca') },
    ataque(p, w, { a, dmg }) {
      golpeBestia(p, w, { a, dmg, range: w.range + 8 * (w.up.esp || 0), kb: 300, spin: true, dur: .22 });
      sfx(300, .12, 'triangle', .04, -200);
    },
    // Lluvia de púas: dispara púas en abanico hacia donde apuntas (en anillo desde 4★) que atraviesan y frenan
    cargado(p, w, { a, S, dm }) {
      const n = 3 + 2 * S, ring = S >= 4, spread = ring ? TAU / n : .2;
      p.bAtqAt = G.time; p.bAtqFila = 'extra';   // v0.79: lanza las púas con la cola (beast_atq)
      for (let i = 0; i < n; i++) {
        const an = a + (ring ? i * spread : (i - (n - 1) / 2) * spread);
        G.proj.push({ x: p.x + Math.cos(an) * 14, y: p.y + Math.sin(an) * 14, vx: Math.cos(an) * 520, vy: Math.sin(an) * 520, r: 5, dmg: dm(.9), owner: 'player', kind: 'arrow', pierce: 1, hit: new Set(), life: .6, color: '#e0d6bc', src: w, fx: 'slow' });
      }
      golpeBestia(p, w, { a, dmg: dm(.8), range: w.range, kb: 260, spin: true, dur: .22 });
      sfx(700, .1, 'triangle', .04, -400);
    }
  }
});
