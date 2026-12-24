// Henter RSS og vær og skriver public/data/news.json. Ingen avhengigheter (Node 20+).
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const REPO = process.env.GITHUB_REPOSITORY || 'of4fiskebeck/AnjaTV';
const UA = `AnjaTV/1.0 (+https://github.com/${REPO})`;
const KATS = ['innenriks', 'utenriks', 'okonomi', 'kultur', 'sport', 'viten'];
const TIMER = 3600e3;

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', laquo: '«', raquo: '»', ndash: '–', mdash: '–', hellip: '…', aring: 'å', Aring: 'Å', oslash: 'ø', Oslash: 'Ø', aelig: 'æ', AElig: 'Æ', eacute: 'é', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', shy: '' };
const kode = n => (n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '');
const dekod = s => s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, e) =>
  e[0] !== '#' ? (ENT[e] ?? m) : kode(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1)));

export function rens(s = '') {
  const cdata = /<!\[CDATA\[/.test(s);
  s = s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  if (!cdata) s = dekod(s);
  s = s.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<\/?[a-z][^>]*>/gi, ' ');
  return dekod(s).replace(/[\u00ad\u200b-\u200f\ufeff]/g, '').replace(/\s+/g, ' ').trim();
}
const kutt = (s, n) => (s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, '') + ' …');
const felt = (x, navn) => x.match(new RegExp(`<${navn}(?:\\s[^>]*)?>([\\s\\S]*?)</${navn}>`, 'i'))?.[1];

export function gjettKat(lenke, kategorier, standard) {
  if (standard !== 'innenriks') return standard;
  let sti = ''; try { const u = new URL(lenke); sti = u.hostname + u.pathname; } catch {}
  const h = (sti + ' ' + kategorier).toLowerCase();
  if (/sport|fotball|langrenn|skiskyting|handball/.test(h)) return 'sport';
  if (/urix|utenriks|\/verden|ukraina/.test(h)) return 'utenriks';
  if (/okonomi|økonomi|naringsliv|næringsliv|e24\.no|\/bors|\/penger/.test(h)) return 'okonomi';
  if (/kultur|kjendis|rampelys|underholdning|musikk|\/film/.test(h)) return 'kultur';
  if (/viten|forskning|teknologi/.test(h)) return 'viten';
  return standard;
}

export function lesFeed(xml, kilde, kat) {
  const ut = [];
  for (const [, x] of xml.matchAll(/<(?:item|entry)(?:\s[^>]*)?>([\s\S]*?)<\/(?:item|entry)>/gi)) {
    const tittel = rens(felt(x, 'title'));
    let lenke = rens(felt(x, 'link'));
    if (!lenke) lenke = dekod(x.match(/<link[^>]*href=["']([^"']+)/i)?.[1] || '');
    if (!/^https?:\/\//.test(lenke)) lenke = rens(felt(x, 'guid'));
    if (!tittel || !/^https?:\/\//.test(lenke)) continue;
    const t = Date.parse(rens(felt(x, 'pubDate') || felt(x, 'published') || felt(x, 'dc:date') || felt(x, 'updated')));
    const kategorier = [...x.matchAll(/<category[^>]*>([\s\S]*?)<\/category>/gi)].map(m => rens(m[1])).join(' ');
    let ingress = rens(felt(x, 'description') || felt(x, 'summary'));
    if (ingress === tittel) ingress = '';
    ut.push({ kilde, tittel: kutt(tittel, 180), ingress: kutt(ingress, 480), lenke, tid: Number.isFinite(t) ? Math.min(t, Date.now()) : null, kat: gjettKat(lenke, kategorier, kat) });
  }
  return ut;
}

async function hent(url) {
  const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/rss+xml, application/xml, application/json, */*' }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const buf = Buffer.from(await r.arrayBuffer());
  const hode = (r.headers.get('content-type') || '') + buf.subarray(0, 200).toString('latin1');
  return new TextDecoder(/iso-8859-1|windows-1252/i.test(hode) ? 'windows-1252' : 'utf-8').decode(buf);
}

async function hentKilde(k) {
  const saker = [], feil = [];
  for (const f of k.feeds) {
    let siste = '';
    for (const url of f.url) {
      try {
        const s = lesFeed(await hent(url), k.id, f.kat);
        if (!s.length) throw new Error('ingen saker i svaret');
        saker.push(...s); siste = ''; break;
      } catch (e) { siste = e.name === 'TimeoutError' ? 'tidsavbrudd' : e.cause?.code || e.message; }
    }
    if (siste) { feil.push(siste); console.log(`  ! ${k.navn}: ${f.url[0]} – ${siste}`); }
  }
  console.log(`${saker.length ? 'OK ' : 'FEIL'} ${k.navn}: ${saker.length} saker`);
  return { saker, feil: feil[0] || '' };
}

const nokkel = s => s.toLowerCase().replace(/[^\p{L}\d]+/gu, '');
export function rydd(saker, na = Date.now()) {
  const sett = new Set(), antall = {};
  return saker.filter(s => na - (s.tid ?? na) < 72 * TIMER)
    .sort((a, b) => (b.tid ?? 0) - (a.tid ?? 0))
    .filter(s => {
      const a = s.lenke.split(/[?#]/)[0], b = nokkel(s.tittel);
      if (sett.has(a) || sett.has(b)) return false;
      const n = s.kilde + s.kat;            // hindrer at én avis fyller hele kategorien
      if ((antall[n] = (antall[n] || 0) + 1) > 12) return false;
      sett.add(a).add(b); return true;
    });
}

async function hentVaer(steder) {
  const res = await Promise.all(steder.map(async ([navn, lat, lon]) => {
    try {
      const j = JSON.parse(await hent(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${lat}&lon=${lon}`));
      const ts = j.properties.timeseries;
      const punkt = p => ({ temp: p.data.instant.details.air_temperature, vind: p.data.instant.details.wind_speed,
        symbol: (p.data.next_1_hours || p.data.next_6_hours || p.data.next_12_hours)?.summary.symbol_code || '' });
      const naa = [...ts].reverse().find(p => Date.parse(p.time) <= Date.now()) || ts[0];
      const d = new Date(Date.now() + 24 * TIMER); d.setUTCHours(12, 0, 0, 0);
      const imorgen = ts.find(p => Date.parse(p.time) >= +d);
      return { navn, naa: punkt(naa), imorgen: imorgen ? punkt(imorgen) : null };
    } catch (e) { console.log(`  ! Vær ${navn}: ${e.message}`); return null; }
  }));
  return res.filter(Boolean);
}

async function main() {
  const oppsett = JSON.parse(await readFile(process.env.FEEDS || 'feeds.json', 'utf8'));
  let forrige = null;
  const [eier, repo] = REPO.split('/');
  try { forrige = JSON.parse(await hent(process.env.FORRIGE || `https://${eier}.github.io/${repo}/data/news.json`)); } catch {}
  const [res, vaer] = await Promise.all([Promise.all(oppsett.kilder.map(hentKilde)), hentVaer(oppsett.steder)]);
  let saker = [];
  const kilder = oppsett.kilder.map((k, i) => {
    const { saker: s, feil } = res[i];
    // Svarer ikke kilden, beholdes sakene fra sist (de faller ut etter 72 timer)
    saker.push(...(s.length ? s : (forrige?.saker || []).filter(x => x.kilde === k.id)));
    return { id: k.id, navn: k.navn, ok: s.length > 0, antall: s.length, feil };
  });
  saker = rydd(saker);
  const ut = { oppdatert: Date.now(), kilder, saker, vaer: vaer.length ? vaer : forrige?.vaer || [] };
  await mkdir('public/data', { recursive: true });
  await writeFile('public/data/news.json', JSON.stringify(ut));
  console.log(`Skrev ${saker.length} saker, ${ut.vaer.length} værsteder. ${KATS.map(k => k + ':' + saker.filter(s => s.kat === k).length).join(' ')}`);
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
