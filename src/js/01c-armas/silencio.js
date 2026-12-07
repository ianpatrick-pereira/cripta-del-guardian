// v0.83: Hoja del Silencio (diseño con Patrick). Katana única del Asesino: no sale en el botín, se gana en el santuario
// del piso 3 venciendo a El Rōnin sin Rostro. Mecánica en src/js/26f-silencio.js (cortes suspendidos y envainar).
import { tr } from '../00b-textos.js';
import { defWeapon } from '../01a-registro.js';
defWeapon('silencio', { orden: 97,
  datos: { name: tr('Hoja del Silencio'), type: 'melee', shape: 'sword', rarity: 'epic', dmg: 6, cd: .22, range: 60, arc: 2.1, en: 1, chg: 'lunge', chgEn: 25, tint: '#c9a0ff', spd: .12, veil: 1, back: 1 },
  familia: 'rogue', potencia: 1.3, unica: true });
