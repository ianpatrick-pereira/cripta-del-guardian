// Excalibur (v0.80, diseño de Patrick): la espada legendaria del Caballero. Única: no sale en el botín normal
// y siempre es de 5★. Pega 1,3 veces lo que una espada de 5★. En manos del Caballero le da +15 % de daño
// en todo, −20 % de daño recibido y la Vaina de Ávalon (25b-caballero.js). Dibujo: excalibur.png (37c-espada-hd.js).
import { tr } from '../00b-textos.js';
import { defWeapon } from '../01a-registro.js';
defWeapon('excalibur', {
  orden: 99,
  datos: { name: tr('Excalibur'), type: 'melee', shape: 'sword', rarity: 'epic', dmg: 6, cd: .34, range: 60, arc: 2.1, en: 1, chg: 'spin', chgEn: 12 },
  familia: 'knight',
  potencia: 1.3,
  unica: true
});
