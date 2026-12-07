// Ataque de La Cazadora Errante (v0.82): tiro espectral. Apunta y suelta flechas de niebla muy rápidas, apuntadas
// adonde vas: 3 seguidas en fase 1, 4 en fase 2 y 5 (de a dos) en fase 3.
import { ctx } from '../00-inicio.js';
import { defBossMove } from '../01a-registro.js';
import { ANIM } from '../02-pixel-art.js';
import { sfx } from '../05-audio.js';
import { enemyShoot, leadAng } from '../14-enemigos.js';
import { bossIdle } from '../16-jefes.js';
/** flecha espectral de la Cazadora */
function flechaEspectral(e, a, sp = 520, dmg = 2) {
  const pr = enemyShoot(e, a, sp, 7, '#9ff0ff', dmg);
  pr.life = 3;
  if (ANIM.cz_flecha) { pr.anim = 'cz_flecha'; pr.ss = 1.3; pr.rotOff = 0; }
  return pr;
}
defBossMove('tiroespectral', {
  hacer(e, dt, c) {
    const { ph2, ph3 } = c;
    e.timer += dt;
    const n = ph3 ? 5 : ph2 ? 4 : 3, cada = ph2 ? .22 : .28;
    if (e.k < n && e.timer >= .45 + e.k * cada) {
      const a = leadAng(e, 520, .8);
      flechaEspectral(e, a); if (ph3) { flechaEspectral(e, a - .14); flechaEspectral(e, a + .14); }
      sfx(1100, .08, 'triangle', .03, -500);
      e.k++;
    }
    if (e.timer >= .45 + n * cada + .3) bossIdle(e);
  },
  aviso(e) {
    if (e.st !== 'tiroespectral' || e.k > 0) return;
    ctx.globalAlpha = .25; ctx.strokeStyle = '#9ff0ff'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x + Math.cos(e.ca) * 260, e.y + Math.sin(e.ca) * 260); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
  },
  // fila «reposo» de cazadora_atq: tensa, apunta, suelta, se recupera
  pose(e, A) { const c = A.reposo.cuadros; return e.st === 'prep' ? c[0] : e.timer < .45 ? c[1] : c[2 + (Math.floor(e.timer * 8) % 2)]; }
});
export { flechaEspectral };
