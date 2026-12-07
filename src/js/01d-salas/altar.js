// Altar de las Golondrinas (v0.82): en el piso 1 (v0.84; antes el 2) y en todas las partidas, con cualquier clase. El Arco de las
// Golondrinas descansa en un altar; al tocarlo aparece La Cazadora Errante (01e-jefes/cazadora.js). Al vencerla se
// puede tomar el arco. Lo usa cualquiera, pero la pasiva y la Bandada solo funcionan con la Arquera.
// Es «especial» con piso 1: la coloca buildFloor0 (07-estado.js).
import { tr } from '../00b-textos.js';
import { TAU } from '../01-utilidades.js';
import { ctx } from '../00-inicio.js';
import { defRoom } from '../01a-registro.js';
import { ANIM, drawSpr } from '../02-pixel-art.js';
import { mkW } from '../03-datos-del-juego.js';
import { sfx } from '../05-audio.js';
import { G } from '../07-estado.js';
import { burst, shake, showBanner } from '../09-efectos.js';
defRoom('altar', {
  orden: 100,
  especial: true,
  piso: 1,   // v0.84 (Patrick): por ahora todas las salas especiales en el piso 1
  objeto: 'altar_golond',
  trasVencer: tr('El arco te espera en el altar'),
  colocar(r) {
    r.type = 'event'; r.cleared = true;
    G.pickups.push({ kind: 'altar_golond', x: r.cx, y: r.cy - 30, room: r });
  },
  usable(it) { return !it.tomada && !it.peleando; },
  usar(p, it) {
    if (it.tomada || it.peleando) return;
    if (!it.vencido) {
      it.peleando = true; it.room.locked = true;
      G.markers.push({ x: it.x, y: it.y + 110, t: 1.6, type: 'boss', depth: 5, kind: 'cazadora', room: it.room });
      showBanner(tr('La Cazadora Errante'), '#9ff0ff', tr('Guardiana del Arco de las Golondrinas'));
      shake(8); sfx(700, .8, 'sine', .05, -300);
      return;
    }
    it.tomada = true;
    G.pickups.push({ kind: 'weapon', x: it.x, y: it.y + 40, weapon: mkW('golondrinas', 5), bob: 0 });
    showBanner(tr('¡Arco de las Golondrinas!'), '#8fdcff', p.char === 'archer' ? tr('Las golondrinas te reconocen') : tr('El arco dispara, pero las golondrinas no te siguen'));
    burst(it.x, it.y - 20, '#8fdcff', 40, 240, 4); shake(6); sfx(1100, .6, 'triangle', .05, 600);
  },
  dibujar(it) {
    if (ANIM.altar_golond) { drawSpr('altar_golond~reposo~' + (it.tomada ? 0 : Math.floor(G.time * 2) % 2), it.x, it.y, 1.3); return; }
    // altar de piedra con musgo y el arco encima (provisional)
    ctx.fillStyle = '#4a4458'; ctx.fillRect(it.x - 30, it.y - 14, 60, 26);
    ctx.fillStyle = '#5e7a4a'; ctx.fillRect(it.x - 30, it.y - 16, 60, 5);
    if (it.tomada) return;
    const b = Math.sin(G.time * 3) * 2;
    ctx.globalAlpha = .3 + .15 * Math.sin(G.time * 4); ctx.fillStyle = '#8fdcff'; ctx.beginPath(); ctx.arc(it.x, it.y - 30 + b, 22, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    ctx.strokeStyle = '#e8e4f0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(it.x - 10, it.y - 30 + b, 20, -1.1, 1.1); ctx.stroke();
    ctx.strokeStyle = '#8fdcff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(it.x - 10 + Math.cos(-1.1) * 20, it.y - 30 + b + Math.sin(-1.1) * 20); ctx.lineTo(it.x - 10 + Math.cos(1.1) * 20, it.y - 30 + b + Math.sin(1.1) * 20); ctx.stroke();
    for (let i = 0; i < 3; i++) { const a = G.time * 2.5 + i * TAU / 3; ctx.fillStyle = '#d8f4ff'; ctx.beginPath(); ctx.arc(it.x + Math.cos(a) * 28, it.y - 30 + Math.sin(a) * 12, 2.5, 0, TAU); ctx.fill(); }
  },
  aviso(it, key) {
    if (it.vencido) return [key + tr('Tomar el arco'), tr('La Cazadora ya descansa'), '#8fdcff'];
    return [key + tr('Tocar el arco'), tr('Despierta La Cazadora Errante: véncela para llevarte el arco'), '#9ff0ff'];
  }
});
