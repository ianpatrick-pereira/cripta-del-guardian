// Subjefe del piso 4: Centinela Escarchado
import { tr } from '../00b-textos.js';
import { ANIM } from '../02-pixel-art.js';
import { defSub } from '../01a-registro.js';
defSub('sentinel', {
  piso: 4,
  // v0.72: cuerpo y ataques en HD (hojas sentinel y se_*): lanzas de hielo, estela de escarcha, círculo de runas,
  // carámbanos que caen del techo y una cresta de picos de hielo que avanza
  datos: { name: tr('Centinela Escarchado'), spr: 'sentinel', s: 3.6, r: 24, hp: 600, speed: 72, tint: '#9bd8ff', pc: '#9bd8ff', minion: 'warden', want: 150,
           efectos: { proy: 'se_lanza', estela: 'se_estela', circulo: 'se_circulo', sCirculo: 4.5, cae: 'se_carambano', estalla: 'se_impacto', ola: 'se_ola' },
           p1: ['volley', 'charge3', 'rain'], p2: ['volley', 'charge3', 'rain', 'summon', 'wave'] },
  // adelanta el escudo antes de embestir
  cuadro(e) {
    if (e.st === 'charge3' && e.k >= 1 && ANIM[e.spr]) return ANIM[e.spr].herido.cuadros[1];
    return null;
  }
});
