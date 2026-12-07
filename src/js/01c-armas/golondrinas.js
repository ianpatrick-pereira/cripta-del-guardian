// v0.82: Arco de las Golondrinas (diseño con Patrick). Único: no sale en el botín, se gana en el altar del piso 2
// venciendo a La Cazadora Errante. Mecánica en src/js/26d-golondrinas.js (flechas que se clavan y vuelven).
import { tr } from '../00b-textos.js';
import { defWeapon } from '../01a-registro.js';
defWeapon('golondrinas', { orden: 98,
  datos: { name: tr('Arco de las Golondrinas'), type: 'bow', shape: 'bow', rarity: 'epic', dmg: 3, cd: .3, speed: 620, pierce: 0, shots: 1, en: 1, chg: 'power', chgEn: 8 },
  familia: 'archer', potencia: 1.3, unica: true });
