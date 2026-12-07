// v0.85: Pluma de las Runas (diseño con Patrick: «dibujar hechizos»). Única: no sale en el botín, se gana en la
// biblioteca del piso 1 venciendo a El Escriba Ciego. El clic izquierdo lanza tinta; el derecho dibuja runas
// (mecánica en src/js/26g-pluma.js).
import { tr } from '../00b-textos.js';
import { defWeapon } from '../01a-registro.js';
import { sfx } from '../05-audio.js';
import { shootPlayer } from '../11-jugador.js';
import { almaVuela } from '../37g-baculo-hd.js';
defWeapon('pluma', {
  orden: 99,
  datos: { name: tr('Pluma de las Runas'), type: 'staff', style: 'pluma', shape: 'staff', gem: '#b070ff', rarity: 'epic', dmg: 4, cd: .34, speed: 520, pierce: 0, shots: 1, en: 1, chg: 'pluma', chgEn: 10 },
  familia: 'necro',
  potencia: 1.3,
  unica: true,
  estilo: {
    d: tr('clic derecho: dibuja runas'),
    esp: { n: tr('Tinta espesa'), d: tr('+10 % de daño de la tinta por nivel') },
    el: { fire: tr('Pluma de las Runas ardientes'), water: tr('Pluma de las Runas ahogadas'), air: tr('Pluma de las Runas del viento'), earth: tr('Pluma de las Runas de piedra') },
    ataque(p, w, { a, dmg }) {
      shootPlayer(p, w, a, Math.round(dmg * (1 + .1 * ((w.up && w.up.esp) || 0))), { color: '#b070ff', ...almaVuela(w) });
      sfx(780, .05, 'sine', .02, -300);
    },
    // el clic derecho dibuja (26g-pluma.js); esto solo se usa si algo pide el cargado de todas formas
    cargado(p, w, { a, dm }) {
      for (let i = 0; i < 5; i++) shootPlayer(p, w, a + (i - 2) * .18, dm(1.4), { color: '#b070ff' });
      sfx(520, .2, 'sine', .04, 300);
    }
  }
});
