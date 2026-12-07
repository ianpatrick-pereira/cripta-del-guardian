// Biblioteca del Escriba (v0.85): en el piso 1 y en todas las partidas, con cualquier clase. La Pluma de las Runas
// está clavada en un libro sobre un atril; al tocarla aparece El Escriba Ciego (01e-jefes/escriba.js). Al vencerlo se
// puede tomar la pluma. La usa cualquiera, pero la Escritura prohibida (R) solo funciona con el Nigromante.
// Es «especial» con piso 1: la coloca buildFloor0 (07-estado.js).
import { tr } from '../00b-textos.js';
import { ctx } from '../00-inicio.js';
import { TAU } from '../01-utilidades.js';
import { defRoom } from '../01a-registro.js';
import { ANIM, drawSpr } from '../02-pixel-art.js';
import { mkW } from '../03-datos-del-juego.js';
import { sfx } from '../05-audio.js';
import { G } from '../07-estado.js';
import { burst, shake, showBanner } from '../09-efectos.js';
defRoom('biblioteca', {
  orden: 102,
  especial: true,
  piso: 1,
  objeto: 'atril_pluma',
  trasVencer: tr('La pluma te espera en el atril'),
  colocar(r) {
    r.type = 'event'; r.cleared = true;
    G.pickups.push({ kind: 'atril_pluma', x: r.cx, y: r.cy - 30, room: r });
  },
  usable(it) { return !it.tomada && !it.peleando; },
  usar(p, it) {
    if (it.tomada || it.peleando) return;
    if (!it.vencido) {
      it.peleando = true; it.room.locked = true;
      G.markers.push({ x: it.x, y: it.y + 110, t: 1.6, type: 'boss', depth: 5, kind: 'escriba', room: it.room });
      showBanner(tr('El Escriba Ciego'), '#b070ff', tr('Guardián de la Pluma de las Runas'));
      shake(8); sfx(300, .9, 'sine', .05, -150);
      return;
    }
    it.tomada = true;
    G.pickups.push({ kind: 'weapon', x: it.x, y: it.y + 40, weapon: mkW('pluma', 5), bob: 0 });
    showBanner(tr('¡Pluma de las Runas!'), '#b070ff', p.char === 'necro' ? tr('Las runas se escriben solas en tu mente') : tr('La pluma escribe, pero no te cuenta todos sus secretos'));
    burst(it.x, it.y - 20, '#b070ff', 40, 240, 4); shake(6); sfx(900, .5, 'triangle', .04, 400);
  },
  dibujar(it) {
    if (ANIM.atril_pluma) { drawSpr('atril_pluma~reposo~' + (it.tomada ? 0 : Math.floor(G.time * 2) % 2), it.x, it.y, 1.3); return; }
    // atril de piedra con un libro abierto y la pluma clavada (provisional)
    ctx.fillStyle = '#4a4458'; ctx.fillRect(it.x - 8, it.y - 8, 16, 22); ctx.fillRect(it.x - 20, it.y + 10, 40, 6);
    ctx.fillStyle = '#6a4a2a'; ctx.fillRect(it.x - 24, it.y - 18, 48, 12);
    ctx.fillStyle = '#e8e0c8'; ctx.fillRect(it.x - 22, it.y - 20, 21, 10); ctx.fillRect(it.x + 1, it.y - 20, 21, 10);
    if (it.tomada) return;
    const b = Math.sin(G.time * 3) * 2;
    ctx.globalAlpha = .3 + .15 * Math.sin(G.time * 4); ctx.fillStyle = '#b070ff'; ctx.beginPath(); ctx.arc(it.x, it.y - 30 + b, 18, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    ctx.strokeStyle = '#1a1420'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(it.x + 2, it.y - 16); ctx.lineTo(it.x + 10, it.y - 44 + b); ctx.stroke();
    ctx.strokeStyle = '#c9a0ff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(it.x + 2, it.y - 16); ctx.lineTo(it.x + 10, it.y - 44 + b); ctx.stroke();
    for (let i = 0; i < 4; i++) { const a = G.time * 1.8 + i * TAU / 4; ctx.fillStyle = '#e8d8ff'; ctx.fillRect(it.x + Math.cos(a) * 30 - 2, it.y - 26 + Math.sin(a) * 12 - 3, 4, 6); }
  },
  aviso(it, key) {
    if (it.vencido) return [key + tr('Tomar la pluma'), tr('El Escriba ya no escribe'), '#b070ff'];
    return [key + tr('Tocar la pluma'), tr('Despierta El Escriba Ciego: véncelo para llevarte la pluma'), '#b070ff'];
  }
});
