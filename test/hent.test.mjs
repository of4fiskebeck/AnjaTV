import test from 'node:test';
import assert from 'node:assert/strict';
import { lesFeed, rens, gjettKat, rydd } from '../scripts/hent.mjs';
test('RSS med CDATA, entiteter og HTML', () => {
  const [s] = lesFeed(`<rss><channel><title>x</title><item><title><![CDATA[Blåbær & «fløte»]]></title><link>https://a.no/sport/1</link><description>&lt;p&gt;Hei &amp;amp; h&#229;&lt;/p&gt;</description><pubDate>Wed, 23 Dec 2026 12:00:00 +0100</pubDate></item></channel></rss>`, 'a', 'innenriks');
  assert.equal(s.tittel, 'Blåbær & «fløte»'); assert.equal(s.ingress, 'Hei & hå'); assert.equal(s.kat, 'sport'); assert.equal(s.tid, Date.UTC(2026, 11, 23, 11));
});
test('Atom og farlige lenker', () => {
  assert.equal(lesFeed('<entry><title>T</title><link rel="alternate" href="https://b.no/?a=1&amp;b=2"/><updated>2026-12-23T10:00:00Z</updated></entry>', 'b', 'viten')[0].lenke, 'https://b.no/?a=1&b=2');
  assert.equal(lesFeed('<item><title>T</title><link>javascript:alert(1)</link></item>', 'b', 'viten').length, 0);
});
test('rydd fjerner duplikater og gamle saker', () => {
  const na = Date.now(), s = (tittel, lenke, tid) => ({ kilde: 'a', kat: 'sport', tittel, lenke, tid });
  assert.equal(rydd([s('A', 'https://a/1', na), s('A!', 'https://a/2', na), s('B', 'https://a/1?x', na), s('C', 'https://a/3', na - 80 * 36e5)], na).length, 1);
});
test('småting', () => { assert.equal(rens(undefined), ''); assert.equal(gjettKat('https://www.nrk.no/urix/x', '', 'innenriks'), 'utenriks'); });
