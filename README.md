[![make.fun · news-image-20261127](https://make.fun/badge/news-image-20261127.svg)](https://make.fun/bounty/news-image-20261127?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261127)
[![rank](https://make.fun/badge/news-image-20261127/cnboy999/makefun-news-image-20261127/rank.svg)](https://make.fun/bounty/news-image-20261127/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261127)
[![reward](https://make.fun/badge/news-image-20261127/cnboy999/makefun-news-image-20261127/reward.svg)](https://make.fun/bounty/news-image-20261127?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261127)

Bounty: https://make.fun/bounty/news-image-20261127

# The World in One Day — Friday 27 November 2026

A one-page newspaper front page, drawn entirely in code, summing up six
stories from Friday 27 November 2026:

1. **Kuwait** — two Italian technicians killed as drones hit an
   air-defence site; Kuwait and Italy blame Iran, Tehran denies any role.
2. **Ukraine** — Kyiv warns of a new Russian mass strike; Trump says he
   pressed Putin to pull back.
3. **Niger** — 13 National Guard soldiers killed in an attack on their
   post at Sanam, near the Mali border; 20 wounded.
4. **New Zealand** — final results leave the ruling coalition one seat
   short of a majority.
5. **Britain** — 100,000 strategic reservists contacted in the first
   such readiness check since the Cold War; no call-up ordered.
6. **Black Friday** — the sales open worldwide, with shoppers hunting
   record deals.

## How it works

`main.ts` (Node 22, standard library only) paints the whole picture pixel
by pixel — a masthead naming the day, a lead panel, four story panels and
a sale band, each with a small drawn picture — using its own 5x7 pixel
font and a hand-rolled PNG encoder. Nothing is loaded from disk and
nothing is fetched, so two runs always write the same bytes.

Run it with:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

It writes `entry.png` (1024x1024) to the output directory.
