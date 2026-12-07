// Santuario del Rōnin (v0.83): en el piso 1 (v0.84; antes el 3) y en todas las partidas, con cualquier clase. La Hoja del Silencio
// descansa en un pequeño santuario de madera; al tocarla aparece El Rōnin sin Rostro (01e-jefes/ronin.js). Al vencerlo
// se puede tomar la katana. La usa cualquiera, pero la pasiva y el Instante eterno solo funcionan con el Asesino.
// Es «especial» con piso 1: la coloca buildFloor0 (07-estado.js).
import { tr } from '../00b-textos.js';
import { ctx } from '../00-inicio.js';
import { defRoom } from '../01a-registro.js';
import { ANIM, drawSpr } from '../02-pixel-art.js';
import { mkW } from '../03-datos-del-juego.js';
import { sfx } from '../05-audio.js';
import { G } from '../07-estado.js';
import { burst, shake, showBanner } from '../09-efectos.js';
defRoom('dojo', {
  orden: 101,
  especial: true,
  piso: 1,   // v0.84 (Patrick): por ahora todas las salas especiales en el piso 1
  objeto: 'dojo_silencio',
  trasVencer: tr('La katana te espera en el santuario'),
  colocar(r) {
    r.type = 'event'; r.cleared = true;
    G.pickups.push({ kind: 'dojo_silencio', x: r.cx, y: r.cy - 30, room: r });
  },
  usable(it) { return !it.tomada && !it.peleando; },
  usar(p, it) {
    if (it.tomada || it.peleando) return;
    if (!it.vencido) {
      it.peleando = true; it.room.locked = true;
      G.markers.push({ x: it.x, y: it.y + 110, t: 1.6, type: 'boss', depth: 5, kind: 'ronin', room: it.room });
      showBanner(tr('El Rōnin sin Rostro'), '#c9a0ff', tr('Guardián de la Hoja del Silencio'));
      shake(8); sfx(160, .9, 'sawtooth', .04, 60);
      return;
    }
    it.tomada = true;
    G.pickups.push({ kind: 'weapon', x: it.x, y: it.y + 40, weapon: mkW('silencio', 5), bob: 0 });
    showBanner(tr('¡Hoja del Silencio!'), '#c9a0ff', p.char === 'rogue' ? tr('La katana guarda silencio en tu mano') : tr('La katana corta, pero no te obedece del todo'));
    burst(it.x, it.y - 20, '#c9a0ff', 40, 240, 4); shake(6); sfx(2000, .4, 'square', .03, -1500);
  },
  dibujar(it) {
    if (ANIM.dojo_silencio) { drawSpr('dojo_silencio~reposo~' + (it.tomada ? 0 : Math.floor(G.time * 2) % 2), it.x, it.y, 1.3); return; }
    // santuario de madera con un torii y la katana encima (provisional)
    ctx.fillStyle = '#5a3a2a'; ctx.fillRect(it.x - 26, it.y - 20, 52, 30);
    ctx.fillStyle = '#a03030'; ctx.fillRect(it.x - 34, it.y - 34, 68, 6); ctx.fillRect(it.x - 26, it.y - 34, 5, 16); ctx.fillRect(it.x + 21, it.y - 34, 5, 16);
    if (it.tomada) return;
    ctx.globalAlpha = .25 + .15 * Math.sin(G.time * 4); ctx.fillStyle = '#c9a0ff'; ctx.fillRect(it.x - 30, it.y - 16, 60, 10); ctx.globalAlpha = 1;
    ctx.strokeStyle = '#e8e4f0'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(it.x - 24, it.y - 10); ctx.quadraticCurveTo(it.x, it.y - 16, it.x + 24, it.y - 12); ctx.stroke();
    ctx.fillStyle = '#1a1420'; ctx.fillRect(it.x - 28, it.y - 13, 9, 5);
  },
  aviso(it, key) {
    if (it.vencido) return [key + tr('Tomar la katana'), tr('El Rōnin descansa en paz'), '#c9a0ff'];
    return [key + tr('Tocar la katana'), tr('Despierta El Rōnin sin Rostro: véncelo para llevarte la katana'), '#c9a0ff'];
  }
});
