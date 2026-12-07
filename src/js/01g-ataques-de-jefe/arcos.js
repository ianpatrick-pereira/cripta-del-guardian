// Ataque del Protector (v0.81, pedido de Patrick: «que dispare más arcos de energía»): lluvia de arcos.
// Agita la espada varias veces seguidas y cada golpe suelta un abanico de medias lunas, alternando el ángulo
// para que queden huecos distintos: 4 abanicos de 3 en fase 1, 5 de 4 en fase 2, 6 de 5 en fase 3.
import { defBossMove } from '../01a-registro.js';
import { sfx } from '../05-audio.js';
import { leadAng } from '../14-enemigos.js';
import { bossIdle } from '../16-jefes.js';
import { arcoLuz } from './ondaluz.js';
defBossMove('arcos', {
  hacer(e, dt, c) {
    const { ph2, ph3 } = c;
    e.timer += dt;
    const veces = ph3 ? 6 : ph2 ? 5 : 4, n = ph3 ? 5 : ph2 ? 4 : 3, cada = ph2 ? .26 : .32;
    if (e.k < veces && e.timer >= .35 + e.k * cada) {
      const a0 = leadAng(e, 320, .3) + (e.k % 2 ? .15 : -.15);
      for (let i = 0; i < n; i++) arcoLuz(e, a0 + (i - (n - 1) / 2) * .34, 320);
      sfx(900 + 60 * e.k, .12, 'triangle', .04, -400);
      e.k++;
    }
    if (e.timer >= .35 + veces * cada + .3) bossIdle(e);
  },
  // fila «caminar» de protector_atq: alza la espada y la baja en cada abanico
  pose(e, A) { const c = A.caminar.cuadros; return e.st === 'prep' ? c[0] : e.k === 0 ? c[1] : c[1 + (Math.floor(e.timer * 7) % 2)]; }
});
