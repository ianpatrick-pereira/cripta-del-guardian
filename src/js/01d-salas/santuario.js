// Santuario del Protector (v0.80, idea de Patrick): solo en el piso 1 y en todas las partidas, con cualquier clase.
// Excalibur está clavada en una piedra; al tocarla despierta El Protector (01e-jefes/protector.js). Al vencerlo
// se puede sacar la espada. Excalibur la usa cualquiera, pero solo el Caballero tiene sus ventajas y el Rey.
// Es «especial»: no entra en el sorteo de salas de evento; la coloca buildFloor0 (07-estado.js).
import { tr } from '../00b-textos.js';
import { defRoom } from '../01a-registro.js';
import { ANIM, drawSpr } from '../02-pixel-art.js';
import { mkW } from '../03-datos-del-juego.js';
import { sfx } from '../05-audio.js';
import { G } from '../07-estado.js';
import { burst, shake, showBanner } from '../09-efectos.js';
defRoom('santuario', {
  orden: 99,
  especial: true,
  piso: 1,
  trasVencer: tr('Excalibur te espera en la piedra'),
  objeto: 'santuario',
  colocar(r) {
    r.type = 'event'; r.cleared = true;
    G.pickups.push({ kind: 'santuario', x: r.cx, y: r.cy - 30, room: r });
  },
  usable(it) { return !it.tomada && !it.peleando; },
  usar(p, it) {
    if (it.tomada || it.peleando) return;
    if (!it.vencido) {
      it.peleando = true; it.room.locked = true;
      G.markers.push({ x: it.x, y: it.y + 90, t: 1.6, type: 'boss', depth: 5, kind: 'protector', room: it.room });
      showBanner(tr('El Protector'), '#ffe08a', tr('Guardián de Excalibur'));
      shake(8); sfx(220, .8, 'triangle', .06, 300);
      return;
    }
    it.tomada = true;
    G.pickups.push({ kind: 'weapon', x: it.x, y: it.y + 40, weapon: mkW('excalibur', 5), bob: 0 });
    showBanner(tr('¡Excalibur!'), '#ffd27a', p.char === 'knight' ? tr('El elegido saca la espada de la piedra') : tr('La espada sale, pero no te reconoce como su rey'));
    burst(it.x, it.y - 20, '#ffd27a', 40, 240, 4); shake(6); sfx(660, .6, 'triangle', .06, 600);
  },
  dibujar(it, b) {
    if (ANIM.piedra_excalibur) drawSpr('piedra_excalibur~reposo~0', it.x, it.y, 1.5);
    if (!it.tomada && ANIM.excalibur) drawSpr('excalibur~reposo~' + Math.floor(G.time * 10) % 8, it.x, it.y - 10, 1.1, { rot: Math.PI });   // clavada de punta en la ranura
  },
  aviso(it, key) {
    if (it.vencido) return [key + tr('Sacar Excalibur'), tr('La espada ya no tiene quien la proteja'), '#ffd27a'];
    return [key + tr('Tocar Excalibur'), tr('Despierta El Protector: véncelo para llevarte la espada'), '#ffe08a'];
  }
});
