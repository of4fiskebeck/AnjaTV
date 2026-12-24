# AnjaTV

Norske nyheter og vær som gammeldags tekst-TV: 40 x 25 tegn, sidetall og fargeknapper.

**Adresse:** https://of4fiskebeck.github.io/AnjaTV/

## Sette i gang

1. **Settings → Pages → Build and deployment → Source: GitHub Actions**
2. **Actions → Oppdater AnjaTV → Run workflow**

Deretter henter GitHub nyheter omtrent hvert kvarter (GitHub kan være noe forsinket).

## Bruk

- Trykk en overskrift, eller tast tre sifre. Sveip eller bruk piltastene for å bla.
- 100 forside, 101 siste nytt, 110 innenriks, 140 utenriks, 160 økonomi, 180 kultur, 200 sport, 230 viten, 300 vær, 400 kilder, 500 dagens Anja
- Side 400 viser hvilke kilder som svarte sist.
- Mobil: **Del → Legg til på Hjem-skjerm**.

## Dagens Anja

Sitatene ligger i `public/anja.js`: ett per dag, med egne for faste dager.

## Endre kilder

Rediger `feeds.json`. Test: `node --test`

Overskrifter og ingresser tilhører kildene, og hver sak lenker dit. Værdata fra MET Norway (CC BY 4.0). Skrift: VT323 (OFL).
