'use strict';
(() => {
const W = '#fff', Y = '#ff0', C = '#0ff', G = '#0f0', M = '#f0f', R = '#f00', B = '#00f', K = '#000';
const BR = 40, RADH = 34;
const $ = s => document.querySelector(s);
const skjerm = $('#skjerm'), tv = $('#tv');
const KAT = [ // id, navn, oversiktsside, siste mulige artikkelside
  ['innenriks', 'Innenriks', 110, 139], ['utenriks', 'Utenriks', 140, 159], ['okonomi', 'Økonomi', 160, 179],
  ['kultur', 'Kultur', 180, 199], ['sport', 'Sport', 200, 229], ['viten', 'Viten', 230, 249]];
const HURTIG = [['Nyheter', 101, R], ['Sport', 200, G], ['Kilder', 400, Y], ['Vær', 300, C]];
let data = null, feil = false, sider = {}, side = 100, under = 0, inntasting = '', rull = 0, teller = null;

/* ---------- tekst ---------- */
const TEGN = { '–': '-', '—': '-', '−': '-', '’': "'", '‘': "'", '“': '"', '”': '"', '„': '"', '…': '...', '•': '*' };
// Tekst-TV har et lite tegnsett: bytt ut typografi og fjern emojier
const enkel = s => String(s).replace(/[–—−’‘“”„…•]/g, m => TEGN[m]).normalize('NFC').replace(/[^\x20-\x7e\u00a1-\u00ff]/g, m => {
  const d = m.normalize('NFD')[0]; return /[\x20-\x7e]/.test(d) ? d : ''; });
function bryt(tekst, n) {
  const ut = []; let l = '';
  for (let o of enkel(tekst).split(/\s+/).filter(Boolean)) {
    while (o.length > n) { if (l) { ut.push(l); l = ''; } ut.push(o.slice(0, n - 1) + '-'); o = o.slice(n - 1); }
    if (!l) l = o; else if (l.length + 1 + o.length <= n) l += ' ' + o; else { ut.push(l); l = o; }
  }
  if (l) ut.push(l); return ut;
}
const kutt = (linjer, n) => { if (linjer.length <= n) return linjer; const a = linjer.slice(0, n); a[n - 1] = a[n - 1].slice(0, 30).replace(/[\s.,]+$/, '') + '...'; return a; };
const oslo = o => new Intl.DateTimeFormat('nb-NO', { timeZone: 'Europe/Oslo', ...o });
const fKl = oslo({ hour: '2-digit', minute: '2-digit' }), fDag = oslo({ weekday: 'short' }), fD = oslo({ day: 'numeric' }), fMnd = oslo({ month: 'short' }), fUr = oslo({ hour: '2-digit', minute: '2-digit', second: '2-digit' });
const dato = t => `${fDag.format(t).slice(0, 2)} ${fD.format(t).replace('.', '')} ${fMnd.format(t).slice(0, 3)}`;
const kl = t => fKl.format(t);

/* ---------- byggeklosser: en rad = {r, deler:[{t,c,b,til,url}], dobbel} ---------- */
const d = (t, c = W, x = {}) => ({ t, c, ...x });
const tittelrad = (r, t, c, b) => ({ r, dobbel: true, deler: [d((' ' + t).padEnd(BR), c, { b })] });
const kildenavn = id => data.kilder.find(k => k.id === id)?.navn || id;
const melding = (r, t, c = W) => bryt(t, 38).map((l, i) => ({ r: r + i, deler: [d(' ' + l, c)] }));

function liste(saker, tittel, farge, bak) {
  const PR = 6, n = Math.max(1, Math.ceil(saker.length / PR)), ut = [];
  for (let u = 0; u < n; u++) {
    const rader = [tittelrad(1, tittel, farge, bak)]; let r = 4;
    for (const s of saker.slice(u * PR, u * PR + PR)) {
      const l = kutt(bryt(s.tittel, 34), 2), c = (r - 4) % 6 ? C : W;
      l.forEach((t, i) => rader.push({ r: r + i, deler: [d((' ' + t).padEnd(36), c, { til: s.side }), d(i === l.length - 1 ? String(s.side) : '   ', Y, { til: s.side }), d(' ')] }));
      r += 3;
    }
    if (!saker.length) rader.push(...melding(5, 'Ingen saker akkurat nå. Prøv igjen om en liten stund.'));
    ut.push(rader);
  }
  return ut;
}

function artikkel(s, kat) {
  const navn = kildenavn(s.kilde), t = bryt(s.tittel, 38), rader = [tittelradLiten(kat)];
  let r = 3;
  kutt(t, 4).forEach(l => { rader.push({ r, dobbel: true, deler: [d(' ' + l, Y)] }); r += 2; });
  r++;
  const plass = 20 - r;
  const ing = bryt(s.ingress || 'Kilden har ikke lagt ved noen ingress til denne saken.', 38);
  kutt(ing, plass).forEach(l => rader.push({ r: r++, deler: [d(' ' + l)] }));
  rader.push({ r: 21, deler: [d(' ' + enkel(navn), G), d(s.tid ? `  ${dato(s.tid)} kl ${kl(s.tid)}` : '', C)] });
  rader.push({ r: 22, deler: [d(` Les hele saken hos ${enkel(navn)} >`.padEnd(BR), K, { b: C, url: s.lenke })] });
  return [rader];
}
const tittelradLiten = kat => ({ r: 1, deler: [d((' ' + kat[1].toUpperCase()).padEnd(BR), W, { b: kat[0] === 'sport' ? '#007a00' : B })] });

/* ---------- forside ---------- */
const BOKST = { A: '01110 11011 11011 11111 11011 11011', N: '11001 11101 11111 11111 10111 10011', J: '00111 00011 00011 11011 11011 01110', T: '11111 11111 01110 01110 01110 01110', V: '11011 11011 11011 11011 01110 00100' };
function logo() { // blokkgrafikk, slik tekst-TV tegnet store bokstaver
  let x = 2.3, r = `<rect width="640" height="110" fill="${B}"/>`;
  [...'ANJATV'].forEach((b, i) => {
    if (i === 4) x += 3;
    BOKST[b].split(' ').forEach((l, y) => [...l].forEach((p, k) => { if (p === '1') r += `<rect x="${(x + k) * 15}" y="${10 + y * 15}" width="14" height="14" fill="${i < 4 ? Y : C}"/>`; }));
    x += 6;
  });
  return `<svg width="640" height="110" viewBox="0 0 640 110" style="top:34px" role="img" aria-label="ANJA TV">${r}</svg>`;
}
function forside(saker) {
  const rader = [{ r: 1, svg: logo() }, { r: 5, deler: [d(' DAGENS ANJA'.padEnd(36), W, { b: '#c0008a', til: 500 }), d('500 ', Y, { b: '#c0008a', til: 500 })] }];
  bryt(dagensSitat(Date.now()), 38).slice(0, 3).forEach((l, i) => rader.push({ r: 6 + i, deler: [d((' ' + l).padEnd(BR), '#ff8ad8', { til: 500 })] }));
  let r = 10;
  for (const s of topp(saker, 3)) {
    const l = kutt(bryt(s.tittel, 34), 2);
    l.forEach((t, i) => rader.push({ r: r + i, deler: [d((' ' + t).padEnd(36), r % 4 === 2 ? W : C, { til: s.side }), d(i === l.length - 1 ? String(s.side) : '   ', Y, { til: s.side })] }));
    r += 2;
  }
  const inn = [['Siste nytt', 101], ['Sport', 200], ['Innenriks', 110], ['Viten', 230], ['Utenriks', 140], ['Været nå', 300], ['Økonomi', 160], ['I morgen', 301], ['Kultur', 180], ['Kilder', 400]];
  for (let i = 0; i < inn.length; i += 2) rader.push({ r: 17 + i / 2, deler: [0, 1].flatMap(j => { const [n, p] = inn[i + j]; return [d((' ' + n).padEnd(14), G, { til: p }), d(String(p), Y, { til: p }), d('   ')]; }) });
  rader.push({ r: 16, deler: [d(' INNHOLD'.padEnd(BR), W, { b: B })] });
  rader.push({ r: 23, deler: [d(` Oppdatert ${dato(data.oppdatert)} kl ${kl(data.oppdatert)}`, M)] });
  return [rader];
}
// Forsiden: nyeste sak fra ulike kilder, og samme hendelse bare én gang
const stikkord = s => new Set((enkel(s.tittel).toLowerCase().match(/[a-zæøåé]{5,}/g) || []).map(o => o.slice(0, 6)));
function topp(saker, n) {
  const ut = [], kilder = new Set();
  const ny = s => { const o = stikkord(s); return !ut.some(u => [...stikkord(u)].filter(x => o.has(x)).length >= 2); };
  const aktuelle = saker.filter(s => s.kat !== 'viten');
  for (const s of aktuelle) if (ut.length < n && !kilder.has(s.kilde) && ny(s)) { kilder.add(s.kilde); ut.push(s); }
  for (const s of aktuelle) if (ut.length < n && !ut.includes(s) && ny(s)) ut.push(s);
  return ut;
}

/* ---------- dagens Anja ---------- */
const fDel = oslo({ year: 'numeric', month: 'numeric', day: 'numeric' });
function dagensSitat(t) { // samme sitat hele døgnet, nytt ved midnatt norsk tid
  const p = Object.fromEntries(fDel.formatToParts(t).map(x => [x.type, +x.value]));
  const a = window.ANJA || { dager: {}, sitater: ['Anja er best.'] }, nr = Math.floor(Date.UTC(p.year, p.month - 1, p.day) / 864e5);
  return a.dager[`${p.month}-${p.day}`] || a.sitater[nr % a.sitater.length];
}
const HJERTE = ['01100110', '11111111', '11111111', '11111111', '01111110', '00111100', '00011000'];
function anja() { // i dag og de seks siste dagene
  const h = 34 * 6, b = 26, x0 = (640 - 8 * b * 1.15) / 2; let g = '';
  HJERTE.forEach((l, y) => [...l].forEach((p, x) => { if (p === '1') g += `<rect x="${x0 + x * b * 1.15}" y="${y * 29}" width="${b * 1.15 - 1}" height="28" fill="${R}"/>`; }));
  const svg = `<svg width="640" height="${h}" viewBox="0 0 640 ${h}" style="top:${34 * 4}px" role="img" aria-label="Hjerte">${g}</svg>`;
  return [0, 1, 2, 3, 4, 5, 6].map(i => {
    const t = Date.now() - i * 864e5, rader = [tittelrad(1, 'DAGENS ANJA', W, '#c0008a'), { r: 4, svg }]; let r = 12;
    bryt(dagensSitat(t), 32).forEach(l => { rader.push({ r, dobbel: true, deler: [d(' '.repeat(Math.floor((BR - l.length) / 2)) + l, Y)] }); r += 2; });
    const dag = i === 0 ? 'I dag' : i === 1 ? 'I går' : dato(t);
    rader.push({ r: 21, deler: [d(' '.repeat(Math.floor((BR - dag.length) / 2)) + dag, C)] });
    return rader;
  });
}

/* ---------- vær ---------- */
function symbol(s) {
  s = s.replace(/_(day|night|polartwilight)$/, '');
  const fast = { clearsky: 'Klart', fair: 'Lettskyet', partlycloudy: 'Delvis skyet', cloudy: 'Skyet', fog: 'Tåke' };
  if (fast[s]) return fast[s];
  const styrke = /thunder/.test(s) ? '' : /^light/.test(s) ? 'Lett ' : /^heavy/.test(s) ? 'Mye ' : '';
  const n = (/sleet/.test(s) ? 'sludd' : /snow/.test(s) ? 'snø' : /rain/.test(s) ? 'regn' : '') + (/showers/.test(s) && n0(s) ? 'byger' : '') + (/thunder/.test(s) ? '/torden' : '');
  const t = styrke + n; return t ? t[0].toUpperCase() + t.slice(1) : '-';
}
const n0 = s => /sleet|snow|rain/.test(s);
function vaer(felt, tittel, linje) {
  const rader = [tittelrad(1, tittel, Y, B), { r: 4, deler: [d(' ' + linje, C)] }, { r: 6, deler: [d(' Sted'.padEnd(14) + '  °C  ' + 'Vær'.padEnd(16) + 'm/s ', G)] }];
  const v = (data.vaer || []).filter(x => x[felt]); let r = 7;
  v.forEach((x, i) => { const p = x[felt], t = Math.round(p.temp) || 0;
    rader.push({ r: r++, deler: [d((' ' + enkel(x.navn)).padEnd(14).slice(0, 14), i % 2 ? C : W), d(String(t).padStart(4) + '  ', t < 0 ? C : '#f55'), d(symbol(p.symbol).slice(0, 16).padEnd(16), i % 2 ? C : W), d(String(Math.round(p.vind)).padStart(3) + ' ', Y)] }); });
  if (!v.length) rader.push(...melding(8, 'Ingen værdata akkurat nå.'));
  rader.push({ r: 21, deler: [d(' Data: Meteorologisk institutt (MET)', M)] });
  rader.push({ r: 22, deler: [d((felt === 'naa' ? ' Været i morgen' : ' Været nå').padEnd(36), W, { til: felt === 'naa' ? 301 : 300 }), d(felt === 'naa' ? '301' : '300', Y, { til: felt === 'naa' ? 301 : 300 })] });
  return [rader];
}

/* ---------- bygg alle sider ---------- */
function bygg() {
  sider = {};
  const alle = [];
  for (const k of KAT) {
    const s = data.saker.filter(x => x.kat === k[0]).slice(0, k[3] - k[2]);
    s.forEach((x, i) => { x.side = k[2] + 1 + i; sider[x.side] = { lag: () => artikkel(x, k), id: x.lenke }; });
    sider[k[2]] = { lag: () => liste(s, k[1].toUpperCase(), k[0] === 'sport' ? W : Y, k[0] === 'sport' ? '#007a00' : B) };
    alle.push(...s);
  }
  alle.sort((a, b) => (b.tid || 0) - (a.tid || 0));
  sider[100] = { lag: () => forside(alle) };
  sider[101] = { lag: () => liste(alle.slice(0, 48), 'SISTE NYTT', W, '#c00000') };
  sider[500] = { lag: anja };
  sider[300] = { lag: () => vaer('naa', 'VÆRET NÅ', 'Temperatur og vind') };
  sider[301] = { lag: () => vaer('imorgen', 'VÆRET I MORGEN', 'Varsel for midt på dagen') };
  data.kilder.forEach((k, i) => { sider[401 + i] = { lag: () => liste(alle.filter(s => s.kilde === k.id), k.navn.toUpperCase(), K, C) }; });
  sider[400] = { lag: () => {
    const rader = [tittelrad(1, 'KILDER', K, C)]; let r = 4;
    data.kilder.forEach((k, i) => rader.push({ r: r++, deler: [d((' ' + enkel(k.navn)).padEnd(20), W, { til: 401 + i }), d((k.ok ? k.antall + ' saker' : 'svarer ikke').padEnd(16), k.ok ? G : '#f55'), d(String(401 + i), Y, { til: 401 + i })] }));
    rader.push(...melding(18, 'Overskrifter og ingresser tilhører kildene. Hele saken leser du hos dem. AnjaTV er en privat hobbyside.', C));
    return [rader]; } };
}

/* ---------- tegning ---------- */
function tegnRad(rad) {
  const el = document.createElement('div');
  el.className = 'rad' + (rad.dobbel ? ' dobbel' : ''); el.style.top = rad.r * RADH + 'px';
  for (const x of rad.deler) {
    const s = document.createElement(x.til || x.url ? 'a' : 'span');
    s.textContent = x.t; s.style.color = x.c; if (x.b) s.style.background = x.b; if (x.id) s.id = x.id;
    if (x.til) s.href = '#' + x.til;
    if (x.url && /^https?:\/\//.test(x.url)) { s.href = x.url; s.target = '_blank'; s.rel = 'noopener noreferrer'; }
    el.append(s);
  }
  return el;
}
function tegn() {
  const p = sider[side]; let deler;
  if (!data) deler = [melding(6, feil ? 'Får ikke kontakt med senderen. Sjekk nettet, så prøver AnjaTV igjen av seg selv.' : 'Søker ...', Y)];
  else deler = p ? p.lag() : [[...melding(8, `Side ${side} er ikke i bruk.`, Y), { r: 11, deler: [d(' Til forsiden  '.padEnd(16), W, { til: 100 }), d('100', Y, { til: 100 })] }]];
  under = Math.max(0, Math.min(under, deler.length - 1));
  const rader = deler[under], ut = [tegnRad({ r: 0, deler: [d(' ', W), d('', W, { id: 'nr' }), d(' AnjaTV ', G, { til: 100 }), d('', W, { id: 'ur' })] })];
  for (const r of rader) if (r.svg) { const t = document.createElement('template'); t.innerHTML = r.svg; ut.push(t.content.firstChild); } else ut.push(tegnRad(r));
  if (deler.length > 1) ut.push(tegnRad({ r: 23, deler: [d(' < Forrige'.padEnd(14), under ? C : '#555', { del: 1 }), d(`${under + 1}/${deler.length}`.padStart(6).padEnd(11), W), d('Neste > '.padStart(15), under < deler.length - 1 ? C : '#555')] }));
  ut.push(tegnRad({ r: 24, deler: HURTIG.map(([n, s, c]) => d((' ' + n).padEnd(10), K, { b: c, til: s })) }));
  skjerm.replaceChildren(...ut);
  if (deler.length > 1) { const s = skjerm.children[ut.length - 2].children; s[0].onclick = () => bla(-1); s[2].onclick = () => bla(1); s[0].style.cursor = s[2].style.cursor = 'pointer'; }
  hode(); document.title = `${side} – AnjaTV`;
}
let dagNaa = '';
function hode() {
  const idag = fDel.format(Date.now());
  if (dagNaa && dagNaa !== idag) { dagNaa = idag; return tegn(); }
  dagNaa = idag;
  const nr = $('#nr'), ur = $('#ur'); if (!nr) return;
  nr.textContent = 'P' + (inntasting ? inntasting.padEnd(3, '-') : side) + ' ' + String(rull || side).padStart(4);
  nr.style.color = inntasting ? Y : W;
  const t = Date.now(); ur.textContent = `${dato(t)} `.padStart(12) + fUr.format(t); ur.style.color = Y;
}

/* ---------- styring ---------- */
function gaTil(n, u = 0) { inntasting = ''; if (location.hash === '#' + n) { side = n; under = u; tegn(); } else location.hash = n; }
function bla(r) { const f = under; under += r; tegn(); if (under === f && sider[side]?.id) nabo(r); }
function nabo(r) { const a = Object.keys(sider).map(Number).sort((x, y) => x - y); if (!a.length) return;
  gaTil(r > 0 ? a.find(x => x > side) ?? a[0] : a.filter(x => x < side).pop() ?? a[a.length - 1]); }
function siffer(n) {
  if (!inntasting && n === '0') return;
  inntasting += n; clearTimeout(teller);
  if (inntasting.length === 3) sok(+inntasting); else teller = setTimeout(() => { inntasting = ''; hode(); }, 4000);
  hode();
}
// Den klassiske ventingen: sidetallet ruller før siden dukker opp
function sok(mal) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return gaTil(mal);
  let i = 0; clearInterval(sok.t);
  sok.t = setInterval(() => { rull = Math.max(100, mal - 8 + i); hode(); if (++i > 8) { clearInterval(sok.t); rull = 0; gaTil(mal); } }, 55);
}
function fraHash() { const n = +location.hash.slice(1); side = n >= 100 && n <= 899 ? n : 100; under = 0; inntasting = ''; clearInterval(sok.t); rull = 0; tegn(); }
addEventListener('hashchange', fraHash);
document.querySelectorAll('[data-f]').forEach(b => { const [n, s] = HURTIG[b.dataset.f]; b.setAttribute('aria-label', `${n}, side ${s}`); b.onclick = () => gaTil(s); });
document.querySelectorAll('[data-n]').forEach(b => b.onclick = () => siffer(b.dataset.n));
document.querySelectorAll('[data-d]').forEach(b => b.onclick = () => nabo(+b.dataset.d));
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (/^\d$/.test(e.key)) siffer(e.key);
  else if (e.key === 'ArrowLeft') bla(-1); else if (e.key === 'ArrowRight') bla(1);
  else if (e.key === 'ArrowUp') { e.preventDefault(); nabo(-1); } else if (e.key === 'ArrowDown') { e.preventDefault(); nabo(1); }
  else if (e.key === 'Escape' || e.key === 'Home') gaTil(100);
});
let sx = null, sy = 0;
tv.addEventListener('touchstart', e => { sx = e.touches.length === 1 ? e.touches[0].clientX : null; sy = e.touches[0].clientY; }, { passive: true });
tv.addEventListener('touchend', e => { if (sx === null) return; const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null; if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) bla(dx < 0 ? 1 : -1); }, { passive: true });

/* ---------- skalering: fyller mobilen, 4:3 på stor skjerm ---------- */
function skaler() {
  const b = tv.clientWidth, h = tv.clientHeight; let w = b, hh = Math.min(h, b * 1.45);
  if (b > h * 4 / 3) { hh = h; w = h * 4 / 3; }
  skjerm.style.transform = `translate(${(b - w) / 2}px,${Math.max(0, (h - hh) / 2)}px) scale(${w / 640},${hh / 850})`;
}
addEventListener('resize', skaler); new ResizeObserver(skaler).observe(tv);

/* ---------- data ---------- */
async function last() {
  try {
    const ny = window.ANJATV_DATA || await (await fetch('data/news.json?t=' + Math.floor(Date.now() / 60000), { cache: 'no-store' })).json();
    if (data && ny.oppdatert === data.oppdatert) return;
    const id = sider[side]?.id; data = ny; feil = false; bygg();
    // Leser du en artikkel som har fått nytt sidetall, følger skjermen med saken
    if (id) { const n = Object.keys(sider).find(k => sider[k].id === id); if (n && +n !== side) { side = +n; history.replaceState(null, '', '#' + n); } }
    tegn();
  } catch { feil = true; if (!data) tegn(); }
}
skaler(); fraHash(); last();
setInterval(hode, 1000); setInterval(last, 120000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) last(); });
})();
