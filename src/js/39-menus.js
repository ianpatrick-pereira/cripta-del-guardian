// ================= Menús =================
import { IDIOMA, IDIOMAS, setIdioma, tr } from './00b-textos.js';
import { $ } from './00-inicio.js';
import { esc, fmtNum } from './01-utilidades.js';
import { WEAPON_DEFS, roomList } from './01a-registro.js';
import { SPR } from './02-pixel-art.js';
import { BOSSES, CHARS, CIRC_MAX, CIRCLES, SKINS, skinOf, CUR_CHAR, D, DIFFS, ENEMY, FLOORS, RARITY, START_COST, UPG, W, WEAPONS, mkW, rollWeapon,
  setCUR_CHAR, starterW, weaponStats } from './03-datos-del-juego.js';
import { SAVE, selChar, setSelChar, writeSave } from './04-guardado.js';
import { MAES_HITOS, MAES_RAMAS, MAES_TOTAL, maesComprar, maesInfo, maesPuede, maesReiniciar } from './04b-maestria.js';
import { AC, setAC, sfx } from './05-audio.js';
import { G, newRun, paused, setPaused, setStarted, started } from './07-estado.js';
import { keys, mouse, setWantAbil, setWantDash, setWantElem, touch, wantAbil, wantDash,
  wantElem } from './10-entrada.js';
import { maxBones } from './12-armas-con-estilo-propio.js';
import { gainRelic, hurtPlayer, interact } from './13-armadura.js';
import { hurtEnemy, killEnemy, mkEnemy } from './14-enemigos.js';
import { SUBS } from './15-subjefes.js';
import { SYNERGIES } from './18-sinergias.js';
import { PETS } from './19-companeros.js';
import { NOTES, closeEpilogue, closeNote } from './20-historia.js';
import { ACH, BEAST, ach } from './21-logros-y-bestiario.js';
import { resumeRun } from './22-guardar-partida.js';
import { EL_ORDER } from './23-elementos.js';
import { closeForge, forgeBuy, openForge } from './24-forja.js';
import { SPECS, SUB_UNLOCK, gainTalent, offerTalent, setSpec, subLv } from './26-clases.js';
import { setPact } from './27-pactos-de-piso.js';
import { GAM_SVG, gamBetVal, gamLeave, gamPick, gamPlace, gamStep, gamTick } from './30-sala-de-apuestas.js';
import { DAILY, buildFloor, dailyInfo, setDAILY, startDaily } from './31-reto-diario.js';
import { openChoice, pickChoice } from './32-eleccion-de-reliquia.js';
import { relicChips, update } from './33-bucle.js';
import { GFX_NAME, QL, QL0, resize, setQL, setSlowT, slowT } from './34-dibujo.js';
import { render } from './38-armadura-visual.js';
import { setAyuda } from './39b-ayuda.js';
import { renderHistory } from './38b-historial.js';
import { CLS_COLOR, iconImg } from './31b-iconos.js';
// color del icono de las mejoras generales del altar
const UPG_COLOR = { hp: '#d4474b', coin: '#f0c040', en: '#5aa4e8' };
// dibujo de un sprite como imagen (para el menú): se escala sin suavizar y se guarda
const SPR_URL = {};
function sprURL(key, scale = 4) {
  const k = key + '@' + scale; if (SPR_URL[k]) return SPR_URL[k];
  const sp = SPR[key]; if (!sp) return '';
  scale = Math.max(1, Math.round(scale * sp.k));   // un dibujo con más detalle (hoja de animación) se agranda menos
  const c = document.createElement('canvas'); c.width = sp.wd * scale; c.height = sp.ht * scale;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(sp.n, 0, 0, c.width, c.height);
  try { return SPR_URL[k] = c.toDataURL(); } catch (_) { return ''; }
}
// barra corta de una estadística (vida, escudo, energía, velocidad) con su valor
const statBar = (nombre, v, k) => `<span class="sbar"><em>${nombre}</em><i><u style="width:${Math.round(Math.max(.08, Math.min(1, k)) * 100)}%"></u></i><b>${v}</b></span>`;
let lobbyTab = 'pj';
function setLobbyTab(t) {
  lobbyTab = t;
  document.querySelectorAll('#ovStart [data-tab]').forEach(b => b.setAttribute('aria-selected', String(/** @type {HTMLElement} */ (b).dataset.tab === t)));
  document.querySelectorAll('#ovStart [data-pane]').forEach(x => { /** @type {HTMLElement} */ (x).hidden = /** @type {HTMLElement} */ (x).dataset.pane !== t; });
}
document.querySelectorAll('#ovStart [data-tab]').forEach(b => b.addEventListener('click', () => setLobbyTab(/** @type {HTMLElement} */ (b).dataset.tab)));
// v0.76: Maestría de la clase elegida: nivel sin tope, experiencia y el Árbol de la Cripta
function renderMaestria() {
  const cls = selChar, c = CHARS[cls], I = maesInfo(cls), box = $('maesBox');
  if (!SAVE.chars[cls]) { box.innerHTML = tr`<p class="hint">Desbloquea a ${esc(c.name)} para empezar su maestría.</p>`; return; }
  const titulo = I.lv >= 50 ? tr(' · Leyenda de la Cripta') : '';
  box.innerHTML = `<div class="mhead"><div class="mlv">${tr`Nv ${I.lv}`}</div><div class="mtx"><b style="color:${CLS_COLOR[cls]}">${esc(c.name)}</b>${titulo}` +
    `<div class="mbar"><u style="width:${Math.round(100 * I.xp / I.sig)}%"></u></div>${tr`${I.xp} / ${I.sig} de experiencia para el nivel ${I.lv + 1}`}` +
    ` · <span class="mpts">${I.libres === 1 ? tr('1 punto libre') : tr`${I.libres} puntos libres`}</span>` + (I.leyenda ? tr` · Leyenda: +${I.leyenda} % de daño` : '') + `</div>` +
    (I.gastados ? `<button class="small ghost" type="button" id="maesReset">${tr('Devolver puntos')}</button>` : '') + `</div>` +
    `<p class="hint">${tr`Cada partida da experiencia a la clase que jugaste, aunque pierdas: bajas, pisos superados y la victoria, más con dificultad alta y círculos. Cada nivel da un punto. Cada nodo se abre al llenar el anterior de su rama. Con el árbol lleno (${MAES_TOTAL} puntos), cada nivel extra suma +1 % de daño. Devolver los puntos es gratis.`}</p>` +
    `<div class="mramas">${MAES_RAMAS.map(R => `<div class="mrama" style="--rc:${R.c}"><h4>${esc(R.n)}</h4>` + R.nodos.map((N, i) => {
      const r = Math.min(I.pts[N.id] || 0, N.max), prev = i ? R.nodos[i - 1] : null, abierto = !prev || (I.pts[prev.id] || 0) >= prev.max, puede = maesPuede(cls, N.id);
      return (i ? '<i class="mflecha">▼</i>' : '') + `<button class="mnodo${puede ? ' puede' : ''}${abierto ? '' : ' bloq'}" type="button" data-n="${N.id}" ${puede ? '' : 'disabled'}><b>${esc(N.n)} ${r}/${N.max}</b><span>${esc(N.d)}</span><div class="dots">${Array.from({ length: N.max }, (_, k) => `<i class="${k < r ? 'on' : ''}"></i>`).join('')}</div></button>`;
    }).join('') + '</div>').join('')}</div>` +
    `<h3>${tr('Hitos')}</h3><div class="mhitos">${MAES_HITOS.map(H => `<div class="${I.lv >= H.lv ? 'on' : ''}">${I.lv >= H.lv ? '✓ ' : ''}<b>${tr`Nivel ${H.lv}`}</b> · ${esc(H.d)}</div>`).join('')}</div>`;
  box.querySelectorAll('[data-n]').forEach(b => b.addEventListener('click', () => { if (maesComprar(cls, /** @type {HTMLElement} */ (b).dataset.n)) { sfx(660, .12, 'triangle', .05, 300); renderMaestria(); } }));
  const rs = $('maesReset'); if (rs) rs.addEventListener('click', () => { maesReiniciar(cls); renderMaestria(); });
}
function renderMenu() {
  setCUR_CHAR(selChar);
  $('charCards').innerHTML = Object.entries(CHARS).map(([id, c]) => {
    const own = SAVE.chars[id];
    return `<button class="card ch${selChar === id ? ' sel' : ''}${own ? '' : ' locked'}" type="button" data-c="${id}">
      <span class="por"><img src="${sprURL(c.spr + (skinOf(id) ? '_S' + skinOf(id) : ''), 6)}" alt=""></span>
      <span class="ci"><b>${esc(c.name)}</b><span class="abil">${esc(c.role)}</span>
      <span class="sbars">${statBar(tr('Vida'), c.hp + SAVE.upg.hp, (c.hp + SAVE.upg.hp) / 10)}${statBar(tr('Escudo'), c.sh, c.sh / 6)}${statBar(tr('Energía'), c.en + SAVE.upg.en * 15, (c.en + SAVE.upg.en * 15) / 180)}${statBar(tr('Velocidad'), c.speed, (c.speed - 140) / 80)}</span>
      ${own ? `<span class="meta">${iconImg('abil:' + id, CLS_COLOR[id], 'rico')}F · ${esc(c.abil)}${maesInfo(id).lv ? tr` · Maestría ${maesInfo(id).lv}` : ''}</span>` : tr`<span class="gems">🔒 Desbloquear · ${c.cost} gemas</span>`}</span>
    </button>`;
  }).join('');
  { const c = CHARS[selChar];
    $('charDetail').innerHTML = tr`<h3>${esc(c.name)}</h3>
      <p class="irow">${iconImg('abil:' + selChar, CLS_COLOR[selChar])}<span><b class="abil">F · ${esc(c.abil)}:</b> ${esc(c.abilDesc)}</span></p>
      <p>${esc(c.mech)}</p>
      <p class="meta">Empieza con ${c.start.map(s => W(s).name).join(tr(' y '))}. Armas afines (+30 %): ${esc(c.fam)}. Las de otra clase −30 %.</p>
      <p class="meta" style="margin-top:10px"><b>Subclases</b> · se elige una tras ${SUB_UNLOCK} bajas y luego crece con cada enemigo que matas</p>` +
      `<div class="specs">${Object.entries(SPECS).filter(([, S]) => S.cls === selChar).map(([k, S]) => `<div class="irow">${iconImg('spec:' + k, S.c)}<span><b style="color:${S.c}">${esc(S.n)}</b> · ${esc(S.d)}<br><span class="meta">F · ${esc(S.abil)}</span></span></div>`).join('')}</div>`;
    // aspectos: se compran una vez con gemas y se eligen aquí (solo cambian colores)
    if (SAVE.chars[selChar]) {
      const cur = skinOf(selChar), own = k => !!(SAVE.skins && SAVE.skins[selChar + ':' + k]);
      $('charDetail').innerHTML += tr`<p class="meta" style="margin-top:10px"><b>Aspecto</b> · solo cambia los colores; se compra una vez</p>` + `<div class="chips skins">` +
        [['', tr('Clásico'), 0], ...Object.entries(SKINS).map(([k, S]) => [k, S.n, S.cost])].map(([k, n, cost]) =>
          `<button class="small${cur === k ? ' sel' : ''}" type="button" data-skin="${k}" ${!k || own(k) || SAVE.gems >= cost ? '' : 'disabled'}><img src="${sprURL(c.spr + (k ? '_S' + k : ''), 3)}" alt=""> ${esc(n)}${!k || own(k) ? '' : tr` · ${cost} gemas`}</button>`).join('') + '</div>';
      $('charDetail').querySelectorAll('[data-skin]').forEach(b => b.addEventListener('click', () => {
        const k = /** @type {HTMLElement} */ (b).dataset.skin || '';
        if (k && !own(k)) { const cost = SKINS[k].cost; if (SAVE.gems < cost) return; SAVE.gems -= cost; SAVE.skins = { ...(SAVE.skins || {}), [selChar + ':' + k]: true }; sfx(660, .15, 'triangle', .05, 300); }
        SAVE.skin = { ...(SAVE.skin || {}), [selChar]: k }; writeSave(); renderMenu();
      }));
    } }
  $('charCards').querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
    const id = b.dataset.c, c = CHARS[id];
    if (!SAVE.chars[id]) {
      if (SAVE.gems < c.cost) { b.querySelector('.gems').textContent = tr`Te faltan ${c.cost - SAVE.gems} gemas`; return; }
      SAVE.gems -= c.cost; SAVE.chars[id] = true; writeSave();
    }
    // las mejoras de clase de otro personaje se devuelven al cambiar
    for (const [k, u] of Object.entries(UPG)) if (u.cls && u.cls !== id && SAVE.upg[k]) { SAVE.gems += u.cost.slice(0, SAVE.upg[k]).reduce((a, b) => a + b, 0); SAVE.upg[k] = 0; }
    writeSave();
    setSelChar(id); renderMenu();
  }));
  // compañeros
  $('petCards').innerHTML = /** @type {[string, any][]} */ ([['', { n: tr('Ninguno'), d: tr('Vas solo.'), c: '#9d95ab', cost: 0 }], ...Object.entries(PETS)]).map(([id, P]) => {
    const own = !id || SAVE.pets[id];
    return `<button class="card pet${SAVE.pet === id ? ' sel' : ''}${own ? '' : ' locked'}" type="button" data-p="${id}">${id ? iconImg('pet:' + id, P.c) : ''}<b style="color:${P.c}">${esc(P.n)}</b><span class="meta">${esc(P.d)}</span>${own ? (id ? tr('<span class="gems">Listo para la próxima partida</span>') : '') : tr`<span class="gems">Llevar · ${P.cost} gemas</span>`}</button>`;
  }).join('');
  $('petCards').querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
    const id = b.dataset.p;
    if (id && !SAVE.pets[id]) {
      const refund = SAVE.pet && SAVE.pets[SAVE.pet] ? PETS[SAVE.pet].cost : 0;
      if (SAVE.gems + refund < PETS[id].cost) { b.querySelector('.gems').textContent = tr`Te faltan ${PETS[id].cost - SAVE.gems - refund} gemas`; return; }
      SAVE.gems += refund - PETS[id].cost; SAVE.pets = { [id]: true }; ach('pet');
    }
    if (!id && SAVE.pet && SAVE.pets[SAVE.pet]) { SAVE.gems += PETS[SAVE.pet].cost; SAVE.pets = {}; }
    SAVE.pet = id; writeSave(); renderMenu();
  }));
  // arma inicial
  const found = WEAPONS.filter(w => w.rarity === 'common');
  $('swCount').textContent = tr`· ${found.length} armas grises`;
  $('swList').innerHTML = tr`<button class="small${!SAVE.startW ? ' sel' : ''}" type="button" data-w="">La del personaje · gratis</button>` +
    found.map(w => `<button class="small${SAVE.startW === w.id ? ' sel' : ''}" type="button" data-w="${w.id}" style="color:${RARITY[w.rarity].c}">${esc(w.name)} · ${SAVE.startW === w.id ? tr('comprada') : START_COST[w.rarity] + tr(' gemas')}</button>`).join('');
  $('swList').querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
    const id = b.dataset.w; if (id === SAVE.startW) return;
    const refund = SAVE.startW ? START_COST[WEAPONS.find(w => w.id === SAVE.startW).rarity] : 0;
    const cost = id ? START_COST[WEAPONS.find(w => w.id === id).rarity] : 0;
    if (SAVE.gems + refund < cost) { b.textContent = tr`Te faltan ${cost - SAVE.gems - refund} gemas`; return; }
    SAVE.gems += refund - cost; SAVE.startW = id; writeSave(); renderMenu();
  }));
  // logros, bestiario, diario, sinergias
  const nAch = Object.keys(ACH).filter(k => SAVE.ach[k]).length;
  $('achCount').textContent = `· ${nAch}/${Object.keys(ACH).length}`;
  $('achList').innerHTML = Object.entries(ACH).map(([k, A]) => `<div class="${SAVE.ach[k] ? '' : 'off'}"><b>${SAVE.ach[k] ? '✓ ' : ''}${esc(A.n)}</b>${esc(A.d)} · +${A.g} ${A.g === 1 ? tr('gema') : tr('gemas')}</div>`).join('');
  const beasts = [...Object.entries(BEAST).map(([k, B]) => [k, B.n, B.d]), ...Object.values(SUBS).map(S => ['sub:' + S.sk, S.name, tr('Subjefe.')]), ...Object.entries(BOSSES).map(([k, B]) => ['boss:' + k, B.name, tr('Jefe de piso.')])];
  $('beastCount').textContent = `· ${beasts.filter(b => SAVE.kills[b[0]]).length}/${beasts.length}`;
  // cada enemigo con su dibujo; los que aún no derrotaste, en silueta
  const beastSpr = k => k.startsWith('boss:') ? '' : k.startsWith('sub:') ? (Object.values(SUBS).find(S => 'sub:' + S.sk === k) || {}).spr : ENEMY[k] && ENEMY[k].spr;
  $('beastList').innerHTML = beasts.map(([k, n, d]) => {
    const sp = beastSpr(k), img = sp ? `<img src="${sprURL(sp, 3)}" alt="">` : '<i>★</i>';
    return SAVE.kills[k] ? tr`<div title="${esc(d)}">${img}<b>${esc(n)}</b><span>Derrotados: ${SAVE.kills[k]}</span></div>` : `<div class="off">${img}<b>???</b></div>`;
  }).join('');
  $('noteCount').textContent = `· ${Object.keys(SAVE.notes).length}/${NOTES.length}`;
  $('noteList').innerHTML = NOTES.map((N, i) => SAVE.notes[i] ? `<div><b>${esc(N.t)}</b>${esc(N.b)}</div>` : tr`<div class="off"><b>Página perdida</b>Sigue explorando la cripta.</div>`).join('');
  $('synCount').textContent = `· ${SYNERGIES.filter(S => SAVE.syn[S.id]).length}/${SYNERGIES.length}`;
  $('synList').innerHTML = SYNERGIES.map(S => `<div class="${SAVE.syn[S.id] ? '' : 'off'}"><b style="color:${SAVE.syn[S.id] ? S.c : 'inherit'}">${esc(S.n)}</b>${esc(S.r)}: ${esc(S.d)}</div>`).join('');
  renderHistory();
  renderOpts('menuOpts');
  $('btnContinue').hidden = !SAVE.run;
  if (SAVE.run) $('btnContinue').textContent = tr`Continuar · piso ${SAVE.run.floor} (${CHARS[SAVE.run.char].name})`;
  $('btnStart').textContent = SAVE.run ? tr('Nueva partida') : tr('Entrar a la cripta');
  { const I = dailyInfo(), rec = SAVE.daily && SAVE.daily.date === I.date ? SAVE.daily.best : 0;
    $('btnDaily').textContent = tr`Reto diario · ${CHARS[I.char].name}${rec ? tr` · récord ${rec}` : ''}`;
    $('btnDaily').title = tr('La misma mazmorra para todos hoy, con clase fija, sin mejoras del altar y en dificultad Guardián'); }
  $('diffCards').innerHTML = Object.entries(DIFFS).map(([id, d]) =>
    `<button class="${SAVE.diff === id ? 'sel' : ''}" type="button" data-d="${id}" aria-pressed="${SAVE.diff === id}">${esc(d.name)}</button>`).join('');
  $('diffDesc').textContent = (DIFFS[SAVE.diff] || DIFFS.normal).desc;
  $('diffCards').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { SAVE.diff = b.dataset.d; writeSave(); renderMenu(); }));
  // Círculos del Abismo: cada victoria abre uno; las reglas se suman
  { const top = SAVE.circ || 0, sel = Math.min(SAVE.circSel || 0, top);
    $('circCards').hidden = !top;
    $('circCards').innerHTML = Array.from({ length: top + 1 }, (_, i) =>
      `<button class="${sel === i ? 'sel' : ''}" type="button" data-c="${i}" aria-pressed="${sel === i}">${i ? tr`Círculo ${i}` : tr('Sin círculo')}</button>`).join('');
    $('circDesc').innerHTML = !top ? tr('Gana una partida para abrir el primer Círculo del Abismo: reglas más duras y más gemas.')
      : !sel ? tr`Círculos abiertos: ${top} de ${CIRC_MAX}. Cada uno suma una regla y +25 % de gemas.`
      : CIRCLES.slice(1, sel + 1).map((c, i) => `<b>${i + 1}.</b> ${esc(c.d)}`).join(' ') + tr` · Gemas ×${fmtNum(1 + .25 * sel)}`;
    $('circCards').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { SAVE.circSel = +b.dataset.c; writeSave(); renderMenu(); })); }
  $('upgList').innerHTML = Object.entries(UPG).filter(([, u]) => !u.cls || u.cls === selChar).map(([id, u]) => {
    const lv = SAVE.upg[id] || 0, maxed = lv >= u.max, cost = u.cost[lv];
    return `<div class="upg${u.cls ? ' cls' : ''}">${iconImg('upg:' + id, u.cls ? CLS_COLOR[u.cls] : UPG_COLOR[id] || '#ece4cf')}<div class="nm">${u.cls ? `<em>${esc(CHARS[u.cls].name)}</em> ` : ''}${esc(u.name)}<span>${esc(u.desc)}</span></div>
      <div class="dots">${Array.from({ length: u.max }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</div>
      <button class="small" type="button" data-u="${id}" ${maxed || SAVE.gems < cost ? 'disabled' : ''}>${maxed ? tr('Máximo') : (cost === 1 ? tr`Mejorar · ${cost} gema` : tr`Mejorar · ${cost} gemas`)}</button></div>`;
  }).join('');
  $('upgList').insertAdjacentHTML('afterbegin', tr('<p class="hint">Las mejoras, el compañero y el arma inicial que compres valen solo para la próxima partida. Las gemas se guardan siempre. Las mejoras con el nombre de la clase cambian según el personaje que elijas; si cambias de personaje se te devuelven.</p>'));
  $('upgList').querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
    const id = b.dataset.u, u = UPG[id], lv = SAVE.upg[id] || 0;
    if (lv >= u.max || SAVE.gems < u.cost[lv]) return;
    SAVE.gems -= u.cost[lv]; SAVE.upg[id] = lv + 1; writeSave(); renderMenu();
  }));
  const extra = SAVE.best ? tr` · récord: piso ${SAVE.best}${SAVE.wins ? tr` · ${SAVE.wins} victorias` : ''}` : '';
  $('gemCount').textContent = (SAVE.gems === 1 ? tr('1 gema') : tr`${SAVE.gems} gemas`) + extra;
  // resumen de lo elegido, siempre visible junto al botón de entrar
  const nUpg = Object.entries(UPG).filter(([, u]) => !u.cls || u.cls === selChar).reduce((a, [k]) => a + (SAVE.upg[k] || 0), 0);
  const sw = SAVE.startW && WEAPONS.find(w => w.id === SAVE.startW);
  $('lobbySum').innerHTML = [`<b>${esc(CHARS[selChar].name)}</b>`, esc((DIFFS[SAVE.diff] || DIFFS.normal).name) + (Math.min(SAVE.circSel || 0, SAVE.circ || 0) ? tr` · círculo ${Math.min(SAVE.circSel || 0, SAVE.circ || 0)}` : ''), SAVE.pet ? esc(PETS[SAVE.pet].n) : tr('sin compañero'),
    sw ? esc(sw.name) : '', nUpg ? (nUpg === 1 ? tr('1 mejora del altar') : tr`${nUpg} mejoras del altar`) : ''].filter(Boolean).join(' · ');
  renderMaestria();
  setLobbyTab(lobbyTab);
}
function renderOpts(id) {
  const o = SAVE.opt;
  $(id).innerHTML = tr`<label>Música <input type="range" min="0" max="1" step=".05" value="${o.music}" data-o="music"></label>
    <label>Efectos <input type="range" min="0" max="1" step=".05" value="${o.sfx}" data-o="sfx"></label>
    <label><input type="checkbox" data-o="shake" ${o.shake < 1 ? 'checked' : ''}> Reducir la sacudida de pantalla</label>
    <label><input type="checkbox" data-o="fps" ${o.fps ? 'checked' : ''}> Mostrar fotogramas por segundo (FPS)</label>
    <label>Calidad gráfica <select data-o="gfx">${['auto', '2', '1', '0'].map(k => `<option value="${k}" ${String(o.gfx || 'auto') === k ? 'selected' : ''}>${GFX_NAME[k]}</option>`).join('')}</select></label>`
    // el idioma no se traduce: se ve igual en todos para poder encontrarlo
    + `<label>Idioma · Language <select data-o="idioma">${Object.entries(IDIOMAS).map(([k, n]) => `<option value="${k}" ${k === IDIOMA ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
  $(id).querySelectorAll('input, select').forEach(inp => inp.addEventListener('input', () => {
    if (inp.dataset.o === 'idioma') { setIdioma(inp.value); return; }
    if (inp.tagName === 'SELECT') { o.gfx = inp.value; setQL(QL0); setSlowT(0); resize(); }
    else if (inp.dataset.o === 'fps') o.fps = inp.checked; else if (inp.type === 'checkbox') o.shake = inp.checked ? .3 : 1; else o[inp.dataset.o] = +inp.value;
    writeSave();
  }));
}
function setPause(v) {
  if (!started || !G || G.over || G.choice) return;
  setPaused(v); $('ovPause').hidden = !v;
  keys.clear(); mouse.down = mouse.right = false; touch.atk = touch.chg = false;
  if (v) {
    renderOpts('pauseOpts');
    $('pauseSyn').innerHTML = G.syn && G.syn.size ? SYNERGIES.filter(S => G.syn.has(S.id)).map(S => `<span class="hint" style="color:${S.c}">◆ ${esc(S.n)}: ${esc(S.d)}</span>`).join('<br>') : '';
    $('pauseInfo').textContent = tr`Piso ${G.floor} · ${FLOORS[G.fi].name} · ${CHARS[G.player.char].name} · ${D().name}`;
    $('pauseRelics').innerHTML = relicChips(G.player.relics);
    $('btnResume').focus();
  }
}
function togglePause() { setPause(!paused); }
function toMenu() {
  if (G && started && !G.keepRun) SAVE.run = null;
  if (G && started && !G.gemsBanked) { SAVE.gems += Math.round(G.gems * D().gem); SAVE.best = Math.max(SAVE.best, G.floor); writeSave(); }
  $('ovEnd').hidden = true; $('ovEpi').hidden = true; $('ovPause').hidden = true; $('ovChoice').hidden = true; $('ovGamble').hidden = true; $('ovForge').hidden = true; $('ovNote').hidden = true; setPaused(false); setStarted(false);
  $('touch').hidden = true;
  newRun(selChar);
  renderMenu(); $('ovStart').hidden = false; $('ovStart').scrollTop = 0;
}
$('btnStart').addEventListener('click', () => {
  try { setAC(AC || new (window.AudioContext || window.webkitAudioContext)()); AC.resume && AC.resume(); } catch (_) { setAC(null); }
  $('ovStart').hidden = true; setStarted(true); setPaused(false);
  if (touch.on) $('touch').hidden = false;
  setDAILY(null); newRun(selChar);
  SAVE.upg = { hp: 0, coin: 0, en: 0 }; SAVE.pet = ''; SAVE.pets = {}; SAVE.startW = ''; writeSave();
});
$('btnDaily').addEventListener('click', () => {
  try { setAC(AC || new (window.AudioContext || window.webkitAudioContext)()); AC.resume && AC.resume(); } catch (_) { setAC(null); }
  $('ovStart').hidden = true; setStarted(true); setPaused(false);
  if (touch.on) $('touch').hidden = false;
  startDaily();
  SAVE.run = G.snap; writeSave();
});
$('btnResume').addEventListener('click', () => setPause(false));
$('btnAyuda').addEventListener('click', () => { setPause(false); setAyuda(true); });   // v0.86
$('btnMenu').addEventListener('click', toMenu);
$('btnSaveQuit').addEventListener('click', () => { if (!G || !G.snap) return; SAVE.run = G.snap; G.keepRun = true; G.gemsBanked = true; writeSave(); toMenu(); });
$('btnContinue').addEventListener('click', () => {
  if (!SAVE.run) return;
  try { setAC(AC || new (window.AudioContext || window.webkitAudioContext)()); AC.resume && AC.resume(); } catch (_) { setAC(null); }
  $('ovStart').hidden = true; setStarted(true); setPaused(false);
  if (touch.on) $('touch').hidden = false;
  setDAILY(SAVE.run.daily ? dailyInfo(SAVE.run.daily) : null);
  // si la partida guardada no se puede reanudar, se descarta sin tocar las gemas ni el progreso
  try { resumeRun(SAVE.run); } catch (err) { console.warn(tr('Partida guardada incompatible, se descarta'), err); SAVE.run = null; writeSave(); if (G) { G.keepRun = true; G.gemsBanked = true; } toMenu(); }
});
$('btnNoteClose').addEventListener('click', closeNote);
$('btnEpiClose').addEventListener('click', closeEpilogue);
$('gamCards').querySelectorAll('.gcard').forEach(c => { c.querySelector('.gback').innerHTML = GAM_SVG.back; c.addEventListener('click', () => gamPick(+c.dataset.i)); });
$('gamMinus').addEventListener('click', () => gamStep(-10));
$('gamPlus').addEventListener('click', () => gamStep(10));
$('gamBet').addEventListener('change', () => { $('gamBet').value = gamBetVal(); });
$('gamGo').addEventListener('click', gamPlace);
$('gamLeave').addEventListener('click', gamLeave);
$('btnAgain').addEventListener('click', toMenu);

renderMenu();
newRun('knight');

// ayuda para pruebas desde la consola
window.__cripta = {
  state: () => G,
  toBoss() { const r = G.bossRoom; for (const x of G.rooms) { x.cleared = true; x.visited = true; } r.cleared = false; G.player.x = r.cx; G.player.y = r.cy + 150; G.cam.x = G.player.x; G.cam.y = G.player.y; },
  floor(n) { buildFloor(n); },
  relic(id) { gainRelic(id); },
  relicChoice(ids) { openChoice('Altar', 'Elige una reliquia', ids, () => {}); },
  armor(st) { G.pickups.push({ kind: 'armor', stars: st, x: G.player.x + 30, y: G.player.y }); },
  weapon(id, st = 1) { G.player.slots[G.player.cur] = mkW(id, st); },
  weapons: () => WEAPONS.map(w => w.id),
  weaponInfo: () => WEAPONS.map(w => ({ id: w.id, n: w.name, r: w.rarity, t: w.type, fam: (WEAPON_DEFS[w.id] || {}).familia || null })),
  roll: src => rollWeapon(src),
  spawn(t, x, y) { G.enemies.push(mkEnemy(t, x, y, 1, false)); },
  toEvent(k) { const r = G.rooms.find(r => r.ev === k); if (!r) return false; G.player.x = r.cx; G.player.y = r.cy + 60; G.cam.x = r.cx; G.cam.y = r.cy; return true; },
  kill(e) { killEnemy(e); },
  totemRooms: () => G.rooms.filter(r => r.totemEl).map(r => r.totemEl),
  starter: id => starterW(id),
  totem(el) { const p = G.player; G.pickups.push({ kind: 'totem', el, x: p.x, y: p.y + 40, rise: 1 }); },
  crystals(n) { for (const el of EL_ORDER) G.crystals[el] = n; },
  run(id) { setDAILY(null); setSelChar(id); newRun(id); },
  hit(e, d, a) { hurtEnemy(e, d, a, 0, { src: G.player.slots[G.player.cur], melee: true }); },
  hurt(d) { return hurtPlayer(d); },
  stats: w => weaponStats(w),
  killW(e) { killEnemy(e, G.player.slots[G.player.cur]); },
  maxBones: w => maxBones(w),
  forgeBuy: (i, k) => forgeBuy(i, k),
  openForge: () => openForge(),
  subLv: () => subLv(),
  daily: () => { startDaily(); return dailyInfo(); },
  pact(id) { setPact(id); },
  useIt(it) { interact(G.player, it); },
  gam: () => G.gam,
  gamPick: i => gamPick(i),
  gamPlace: () => gamPlace(),
  use(kind) { const it = G.pickups.find(x => x.kind === kind && !x.gone); if (it) interact(G.player, it); return it || null; },
  toRoomEv(k) { const r = G.rooms.find(r => r.ev === k); if (!r) return null; G.player.x = r.cx; G.player.y = r.cy + 60; G.cam.x = r.cx; G.cam.y = r.cy; return r.ev; },
  talent(id) { gainTalent(id); },
  spec(id) { setSpec(id); },
  offerTalent: () => offerTalent(),
  toSub() { const r = G.rooms.find(r => r.sub); G.player.x = r.cx; G.player.y = r.cy + 120; G.cam.x = G.player.x; G.cam.y = G.player.y; },
  // control para las pruebas automáticas (juego/pruebas/): el bot juega con los mandos táctiles, que apuntan solos
  bot(o) {
    touch.on = true; touch.atk = !!o.atk; touch.chg = !!o.chg;
    if (o.mv) { touch.stickId = 1; touch.ox = touch.oy = 0; touch.x = o.mv[0] * 46; touch.y = o.mv[1] * 46; } else touch.stickId = null;
    if (o.dash) setWantDash(true);
    if (o.abil) setWantAbil(true);
    if (o.elem) setWantElem(true);
  },
  // cierra cualquier elección abierta tomando la primera opción, para que el bot siga jugando
  resolve() {
    const c = G.choice; if (!c) return false;
    if (c.note) closeNote(); else if (c.forge) closeForge(); else if (c.gamble) { gamLeave(); if (G.choice === c) G.choice = null; } else pickChoice(0);
    return true;
  },
  // avanza la simulación sin dibujar (n fotogramas de 1/60 s); render() dibuja uno
  sim(n) { for (let i = 0; i < n; i++) { if (started && !paused && G) update(1 / 60); if (started && G && G.gam) gamTick(1 / 60); } },
  render: () => render(),
  roomIds: () => roomList(),
  flags: () => ({ paused, started }),
};

export { setPause, togglePause };
