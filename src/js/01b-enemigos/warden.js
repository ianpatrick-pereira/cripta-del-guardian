import { tr } from '../00b-textos.js';
import { ctx } from '../00-inicio.js';
import { angDiff, angTo, clamp, rand } from '../01-utilidades.js';
import { ANIM, drawSpr } from '../02-pixel-art.js';
import { defEnemy } from '../01a-registro.js';
import { sfx } from '../05-audio.js';
import { G } from '../07-estado.js';
import { addText } from '../09-efectos.js';
import { enemyShoot, flankPoint, takeToken, telegraph } from '../14-enemigos.js';
// v0.71: efectos HD del Escudero (hoja wd_*, piso 4)
const fxWd = (fx, x, y, s, rot = 0, life = .3) => { if (ANIM[fx]) G.parts.push({ x, y, vx: 0, vy: 0, life, max: life, fx, s, rot, color: '', size: 0 }); };
defEnemy('warden', {
  orden: 11,
  stats: { hp: 22, r: 15, speed: 55, dmg: 1, spr: 'warden', s: 2.3 },
  bestiario: { n: tr('Escudero'), d: tr('Su escudo frena casi todo el daño de frente: flanquéalo. Empuja con el escudo.') },
  // Escudero: escudo al frente (los golpes de frente casi no le hacen nada); de cerca empuja con el escudo
  ia(e, c) {
    const { dt, cdt, p, hidden, tgt, d, a, go, done } = c;
    // gira despacio: rodéalo o pásale por al lado para golpearlo por la espalda
    e.cd -= cdt; e.face = e.face ?? a; e.face += clamp(angDiff(e.face, a), -2.2 * dt, 2.2 * dt);
    if (e.st === 'walk') {
      go(angTo(e, flankPoint(e, tgt, d)), e.speed * (d < 60 ? .3 : 1));
      if (!hidden && d < 90 && e.cd <= 0 && takeToken(e)) { telegraph(e, .45); e.ca = a; }
    } else if (e.st === 'tele') {
      e.st_t -= dt; e.ca = a;
      if (e.st_t <= 0) { e.st = 'act'; e.st_t = .22; sfx(140, .1, 'square', .04, -60); }
    } else if (e.st === 'act') {
      e.st_t -= dt; go(e.ca, 330);
      e.estela = (e.estela || 0) - dt; if (e.estela <= 0) { e.estela = .07; fxWd('wd_embiste', e.x - Math.cos(e.ca) * 10, e.y - 6 - Math.sin(e.ca) * 10, 1.8, e.ca, .25); }   // v0.71: estela de escarcha
      if (e.st_t <= 0) {
        if (G.floor >= 6 || e.elite) {
          const n = 6;
          for (let i = 0; i < n; i++) {
            const pr = enemyShoot(e, e.ca + (i - (n - 1) / 2) * .22, 170, 5, '#9bd8ff');
            if (ANIM.wd_hielo) { pr.anim = 'wd_hielo'; pr.ss = 1.3; pr.alMorir = q => fxWd('wd_rompe', q.x, q.y, 1.1, Math.atan2(q.vy, q.vx), .25); }   // v0.71: esquirla de hielo HD
          }
        }
        done(.45, rand(1.6, 2.2));
      }
    }
  },
  // v0.71: con la hoja HD, el empujón usa su propio cuadro (herido~1)
  cuadro(e) { return ANIM[e.spr] && (e.st === 'tele' || e.st === 'act') ? ANIM[e.spr].herido.cuadros[1] : null; },
  encima(e, la, white) {
      const fa = e.face ?? la;
      // v0.71: el escudo HD, girado hacia donde mira (así se ve por dónde hay que rodearlo)
      if (ANIM.wd_escudo && !white) { drawSpr('wd_escudo', e.x + Math.cos(fa) * (e.r + 3), e.y - 6 + Math.sin(fa) * (e.r + 3), 1.9, { rot: fa, alpha: .9 }); return; }
      ctx.save(); ctx.translate(e.x + Math.cos(fa) * (e.r + 2), e.y + Math.sin(fa) * (e.r + 2)); ctx.rotate(fa);
      ctx.fillStyle = white ? '#fff' : '#5a6a80'; ctx.fillRect(-4, -15, 8, 30); ctx.fillStyle = '#9bd8ff'; ctx.fillRect(-1, -12, 3, 24); ctx.restore();
  },
  // casi no recibe daño de frente: hay que flanquearlo
  alRecibir(e, dmg, ang, o) {
    if (!o.explosion && Math.abs(angDiff(ang, (e.face ?? angTo(e, G.player)) + Math.PI)) < 1.1) {
      dmg = Math.max(1, Math.round(dmg * .2));
      const fa = e.face ?? angTo(e, G.player); fxWd('wd_bloqueo', e.x + Math.cos(fa) * (e.r + 4), e.y - 6 + Math.sin(fa) * (e.r + 4), 1.1, 0, .18);   // v0.71: chispa de hielo
      if (Math.random() < .3) addText(e.x, e.y - e.r - 8, tr('Bloqueado'), '#9bd8ff', 10); sfx(1300, .03, 'square', .015);
    }
    return dmg;
  }
});
