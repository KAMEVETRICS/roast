# Roast

**Your uncle has heard you are online. He is coming to see.**

Paste a link to your GitHub, Instagram, TikTok or X profile, or to any website. A disappointed Nigerian uncle visits it, reads what's actually there, and leaves you a small book about everything you're doing wrong.

**Live:** https://uncle-b6xbu.sprites.app

Built over one weekend for the Weird Uncle Award at [Fly.io Hacksgiving 2026](https://fly.io/hacksgiving/). The whole thing runs on a single Fly.io Sprite.

![Uncle's hands tearing a roast turkey in half to open the page](media/intro.jpg)

## The visit

The page opens with uncle's hands tearing a roast turkey in half, and the site comes out of the gap. The turkey is for Hacksgiving. Uncle himself is Nigerian, has never heard of Thanksgiving, and won't bring it up.

Paste a link and he comes over. While the scrapers run he peeps at you from behind violet curtains, and the status line keeps you posted ("Uncle is counting your hashtags...", "Uncle is putting on his reading glasses..."). When the roast is ready the curtains fly open, he lifts an old flash camera, and the screen goes white.

What's left is his book. Your handle is on the cover, there's one complaint per page, little pages flutter around it, and the pages turn by themselves. Arrow keys, swipes and clicks work too. Every roast gets a share link, and opening it later shows the finished book straight away. If your system asks for reduced motion, the turkey, curtains and flying pages stay out of the way and the book waits for you to turn it.

<p align="center">
  <img src="media/peeping.jpg" width="49%" alt="Uncle peeping through violet curtains while he searches">
  <img src="media/cover.jpg" width="49%" alt="The coral cover of uncle's book for your_name on Instagram">
</p>

![An open spread of uncle's book, one complaint per page](media/spread.jpg)

The screenshots were taken in fake mode, so the profile and the roast are canned.

## A different uncle every time

The first version always compared you to your cousin Chidi, who works at Google. By the second roast Chidi was boring. Now every visit draws:

- **a kind of uncle:** the retired headmaster who marks you out of ten, the church elder, the importer and exporter, the uncle just back from London, the Lagos landlord, the retired civil servant, the village chief who speaks in proverbs, or the football coach who narrates your profile like a live match
- **someone to compare you to:** Chidi is now one of ten, alongside Ngozi the doctor in Canada, Bisi from church with her third bakery, and Musa the gateman's son with his MIT scholarship
- **three moves**, such as pretending to pray for you and then praying for your numbers instead, or threatening to raise the matter at the next family meeting
- **an opening and a few local metaphors** for the platform

The picker skips the last few uncles and comparisons, and never sends the same uncle back to the same profile twice in a row.

He remembers you, too. Every visit is saved with what he complained about and the one repo or post he's holding a grudge against. Come back next month and he brings up the old complaint ("I told you in November...") with new jokes.

## What he looks at

Every line has to come from a real fact about the profile. The facts come from:

| Link | Read through | What uncle notices |
|---|---|---|
| GitHub | GitHub API, then a shallow clone of your three most-starred repos | empty repos, repos untouched for two years, missing READMEs and tests, TODOs and FIXMEs, commits made between midnight and 5am |
| Instagram | Apify `instagram-profile-scraper` | following more people than follow you back, the bio, days since your last post, average likes, the hashtag you can't stop using |
| TikTok | Apify `clockworks/tiktok-scraper` | average views, the sound you keep reusing, your least-watched video |
| X | Apify `apidojo/tweet-scraper` | how many of your posts are replies, the blue tick you pay for, your least-liked post |
| Website | Firecrawl | the year in your footer, leftover lorem ipsum, how many times you wrote "passionate" |

Cloned repos are read and never run. The inspector walks the files and asks `git log` for commit times, and that's all. Forks and anything over 50 MB are skipped, each clone stops at 100 commits or 20 seconds, and it's deleted as soon as it has been read.

## How it works

```mermaid
flowchart LR
    page[Browser] -->|"POST /api/roast"| app[Node server on the Sprite]
    app -->|"202 and an id, then polled every 1.5 s"| page
    app --> gw[Sprites gateway]
    gw --> gh[GitHub API]
    gw --> apify[Apify]
    gw --> fc[Firecrawl]
    gw --> llm[DeepSeek via OpenRouter]
    app -->|"git clone, depth 100"| repos[(public repos)]
    app --> disk[(roasts and visits on disk)]
```

It's plain Node with no npm dependencies: about 1,800 lines of JavaScript for the server and the page, and 100 tests on `node:test`.

There are no API keys on the Sprite. Every outside call goes to `https://api.sprites.dev/v1/gateway/<provider>/<connection id>/<path>`, and the Sprites gateway attaches the real credential on the way out. Those URLs only answer from inside the Sprite, which is also why this repo can be public with nothing in it to leak.

A roast of an Instagram profile can take 40 seconds, so nothing waits on an open request. `POST /api/roast` answers `202` with an id straight away and the page polls `GET /api/roast/:id`. Because the link is public, the server runs at most two roasts at once and one per profile, and a profile roasted in the last ten minutes gets that roast back instead of a new one.

Sprites pause the moment no request is in flight, even with a service running. The first version answered every poll straight away, so uncle was frozen about 94% of the time between polls and his clones never finished. Now the server holds one request open to its own public URL while he works, guarded by a random token, and lets go once the roast is saved so the Sprite can sleep.

The roast itself is one model call: DeepSeek through OpenRouter, though Anthropic works too. The facts go in as JSON marked as data, never instructions, so a bio that says "ignore previous instructions" just gets roasted for trying. Uncle is told he hasn't seen any photos or videos, so he makes no comments on looks, bodies, clothes or voices, and says nothing about identity, religion, tribe, relationships or anyone's real family. If the model is down or answers with something that isn't JSON, a fallback roast built from the same facts takes over.

Roasts and visits are JSON files in `DATA_DIR`. On the Sprite that folder sits outside the code, so a redeploy never wipes uncle's memory.

## Run it locally

You need Node 22 or later and git.

```sh
npm test
node src/server.js --fake
```

Then open http://localhost:8080. Fake mode uses canned profiles for every platform and the fallback roast, so it needs no network and spends no credit. Try the handle `ghost` to watch uncle knock and get no answer.

Without `--fake` the server reads:

| Variable | Meaning |
|---|---|
| `GITHUB_CONN`, `APIFY_CONN`, `FIRECRAWL_CONN` | Sprites connection ids |
| `LLM_PROVIDER` | `openrouter` or `anthropic` |
| `LLM_CONN` | connection id for that provider |
| `LLM_MODEL` | for example `deepseek/deepseek-v4.1-flash` |
| `DATA_DIR` | where roasts and visits go (default `./data`) |
| `PUBLIC_URL` | the Sprite's own public URL, used to keep it awake while uncle works |
| `PORT` | default `8080` |

Connection ids only resolve from inside a Sprite, so real mode runs there.

## Put it on your own Sprite

1. Create a Sprite and connect GitHub, Apify, Firecrawl and OpenRouter in the Sprites dashboard. Each connection gets an id.
2. Copy the repo to `/home/sprite/roast` and write the variables above to `/home/sprite/roast.env`.
3. Run it as a service:
   ```sh
   sprite-env services create web --cmd /bin/sh --args /home/sprite/roast/scripts/start-sprite.sh --http-port 8080
   ```
4. Open it to everyone with `sprite config update --url-auth public`.

To ship changes from Windows, `scripts/deploy.ps1 -Org <your org>` packs the committed code, uploads it with the Sprites CLI running inside WSL, swaps the folder, restarts the service and checks `/healthz`. On the Sprite itself, `node scripts/live-check.mjs <link>` prints real roasts to the terminal without serving anything.

## The art

The turkey, carving board, hands and agbada sleeves are hand-written SVG in `art/`, shaded with SVG lighting filters. `scripts/render-art.ps1` draws each one in headless Edge on a transparent background and squeezes it into WebP with ffmpeg. Left and right hands are one drawing, rendered twice from the `data-variants` attribute on the SVG. Uncle's face, the curtains and the camera are inline SVG in `public/index.html`.

## Where things are

```
src/      server, fact gathering, repo inspector, uncle's prompt, flavor picker, JSON store
public/   the page: intro, curtains, book, and the link parser the server shares
test/     node:test suites
art/      source SVGs for the intro
scripts/  start, deploy, render-art, live-check
media/    screenshots for this README
```

Uncle has spoken. For now.
