<div align="center">

# 🐱 YourTomo

**A pixel or Mochi-style vector cat that lives on your GitHub profile and reacts to what you actually do.**

No JavaScript. No hosting. No dependencies at runtime — a deterministic
TypeScript/Bun state machine, rendered to animated SVG by a GitHub Action
that lives in *your* repo.

[![GitHub Marketplace](https://img.shields.io/badge/Marketplace-YourTomo-blue?logo=github)](https://github.com/marketplace/actions/yourtomo)
[![MIT license](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![Stars](https://img.shields.io/github/stars/knowprasad/YourTomo?style=flat)](https://github.com/knowprasad/YourTomo/stargazers)

<img alt="YourTomo banner — the cat living its life" src="https://raw.githubusercontent.com/knowprasad/YourTomo/main/dist/pet.svg" width="100%">

</div>

---

## Quick start (5 minutes)

**Try it first** — see the cat on *your own* profile before installing
anything → **[prsdx.yourtomo.workers.dev](https://prsdx.yourtomo.workers.dev)**
(read-only, nothing is stored).

**1.** Add this workflow to your profile repo (`your-username/your-username`)
as `.github/workflows/pet.yml`:

```yaml
name: My YourTomo cat
on:
  schedule:
    - cron: '23 */6 * * *'   # every 6h - pick your own minute
  workflow_dispatch:

permissions:
  contents: write

jobs:
  pet:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: knowprasad/YourTomo@main
        with:
          username: your-username        # change me
          timezone-offset-minutes: "330" # your UTC offset in minutes
```

If you installed from an older guide, replace `uses: prsdx/github-pet@v1`
with `uses: knowprasad/YourTomo@main` (or the latest tagged release). GitHub
Actions does not follow repository redirects for action references.

**2.** Embed the cat in your `README.md`:

```html
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/your-username/your-username/main/dist/pet.svg">
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/your-username/your-username/main/dist/pet-light.svg">
  <img alt="my github pet" src="https://raw.githubusercontent.com/your-username/your-username/main/dist/pet.svg" width="100%">
</picture>
```

**3.** Run it once manually (Actions → *My YourTomo cat* → Run workflow), or
wait for the schedule. That's it — it keeps itself alive forever.

## Mochi-Neko Hero Mode (Editorial Paper Craft)

Want a warm, painterly vector hero card instead of (or alongside) the classic
pixel banner? Set `style: mochi` (or `style: both`) and `theme: mochi`:

```yaml
      - uses: knowprasad/YourTomo@main
        with:
          username: your-username
          style: mochi
          theme: mochi
          hero-name: "Your Name"
          hero-role: "AI & Full-Stack Engineer"
          hero-fields: "LLM systems · developer tools · open-source"
          timezone-offset-minutes: "330"
```

This emits **`neko-hero.svg`** (dark soft charcoal `#131315`) and
**`neko-hero-light.svg`** (warm paper `#f5f2ec`) with embedded **Hanken
Grotesk** typography, watercolor washes, paper grain, swaying tail, and
5 self-relative moods computed from your own 365-day contribution baseline:

| Mood | Self-Relative Trigger | Entrance & Vibe |
|---|---|---|
| **Napping** | No commits for `>= 4` days | Curled tail, nightcap, floating `z`s |
| **Daydreaming** | No commits for `2–3` days | Gentle drift, violet gouache wash, `"quiet. nice."` |
| **Curious** | Light day (`< median`) | `1.5×` optical magnifying glass sweeps across your name |
| **Focused** | Normal day (`>= median`) | Zigzag pen-writes your name with ink-stroke `<tspan>`s |
| **Thrilled** | Big day (top `10%` of your year) | 4-hop squash-and-stretch bounce + pops, `"wow wow."` |

Contextual accessories react automatically to your calendar & PRs (pencil,
reading glasses on PR reviews, party hat on new repos, winter scarf, cool-month
return beanie, Halloween witch hat) and optionally to a visitor playground JSON
via `interaction-file` (crowns, headphones, steaming matcha, yarn ball, purr
hearts). Setting `theme: mochi` also restyles **`isocat.svg`** and
**`langs.svg`** into the matching warm paper / soft charcoal gouache palette.

Live preview worker also supports `?type=hero` (or `?style=mochi`) and
`?palette=mochi` for `isocat` and `langs`.

## What you get

| | |
|---|---|
| **`pet.svg`** — Classic pixel banner scene | <img src="https://raw.githubusercontent.com/knowprasad/YourTomo/main/dist/pet.svg" width="360"> |
| **`neko-hero.svg`** — Mochi-Neko editorial hero card (`style: mochi` or `both`) | Warm paper / soft charcoal animated vector card (`830×260`) |
| **`isocat.svg`** — Isometric contribution city | <img src="https://raw.githubusercontent.com/knowprasad/YourTomo/main/dist/isocat.svg" width="360"> |
| **`graph.svg`** — Flat contribution graph | <img src="https://raw.githubusercontent.com/knowprasad/YourTomo/main/dist/graph.svg" width="360"> |
| **`langs.svg`** — Language share chart | <img src="https://raw.githubusercontent.com/knowprasad/YourTomo/main/dist/langs.svg" width="360"> |
| **`pet-badge.svg`** — Mini status badge | <img src="https://raw.githubusercontent.com/knowprasad/YourTomo/main/dist/pet-badge.svg" width="200"> |

The classic banner cat eats, bats its yarn, sleeps in its box — greets visitors
by time of day, points them around your profile, shows what you're currently
hacking on, keeps a streak campfire burning, celebrates your GitHub-iversary,
and lives under a day/night sky. Every SVG also ships a `-light` variant for
light-mode profiles.

Badge embed: `![pet](https://raw.githubusercontent.com/your-username/your-username/main/dist/pet-badge.svg)`

## The cat is honest

Every pixel-mode state maps to real data (first match wins):

| State | Rule | Visual |
|---|---|---|
| 🔥 overheat | a watched repo's latest CI run failed (24h window) | cat turns red, steams |
| zoomies | PR merged ≤24h, or ≥3 pushes today | sprints with motion lines |
| sleeping | 00:00–06:00 your local time, nothing pushed ≤6h | curled up, floating Zzz |
| content | pushed ≤24h | daily routine + hearts |
| hungry | no pushes for 24–96h | camps at the empty bowl |
| grumpy | no pushes for >96h | sulks in the cardboard box |
| 🏆 release | you shipped a release ≤24h ago | trophy next to the cat |
| 😷 sick | ≥10 open issues across watched repos | camps at home, thermometer |
| 🛌 hibernating | you set `hibernate-until` | sleeps with a back-soon caption |

If the API is unreachable the cat plays it cool instead of erroring your
profile: flat slabs, an honest caption, everything still renders.

Also real, just quieter: the **day/night sky** follows your local hour, the
**campfire** burns while your contribution streak is ≥3 days (label shows the
count), a **birthday cake** appears on your GitHub-iversary, the rotating
bubbles mention **what you last pushed to**, the label carries a **weekly
digest** and your **year total**, **weekends** bring shades and lemonade, a
**pumpkin** shows up in October and **fireworks** on New Year's, streaks ≥21
days earn a gentle **"touch grass" sign**, and crossing **star/follower
milestones** rains confetti (via a tiny committed `state.json` memory).

## Configuration

| Input | Default | What it does |
|---|---|---|
| `username` | repo owner | Whose activity to watch |
| `token` | `GITHUB_TOKEN` | Used for the contribution calendar (GraphQL). The default token is enough |
| `timezone-offset-minutes` | `0` | Your UTC offset in minutes - drives sleeping + greeting |
| `watched-repos` | *(empty)* | Comma-separated repos for the overheat state, e.g. `"api,web"` |
| `display-name` | *(auto)* | First name in the greeting (auto-detected from your profile if empty) |
| `pet-name` | *(empty)* | Give the cat a name - "mochi is sleeping" instead of "sleeping" |
| `hibernate-until` | *(empty)* | `YYYY-MM-DD` planned absence - cat hibernates instead of going hungry/grumpy |
| `accent-color` | *(empty)* | `#rrggbb` brand color for the cat's accents |
| `contact-line` | *(empty)* | Third guide bubble, e.g. your email. Empty skips it |
| `output-dir` | `dist` | Where the SVGs are written |
| `attribution` | `true` | Appends YourTomo attribution to the caption strip |
| `force-state` | *(empty)* | Preview only: force one of the 9 pixel states (`overheat`, `release`, `zoomies`, `sleeping`, `hibernating`, `sick`, `content`, `hungry`, `grumpy`) |
| `style` | `pixel` | `pixel`, `mochi` (also emits `neko-hero.svg` & `neko-hero-light.svg`), or `both` |
| `theme` | `primer` | `primer` (default) or `mochi` (warm paper / soft charcoal gouache palette for `isocat` & `langs`) |
| `hero-name` | *(auto)* | Display name on `neko-hero.svg` (falls back to `display-name`, profile name, or `username`) |
| `hero-role` | *(empty)* | Optional subtitle/role line on `neko-hero.svg` |
| `hero-fields` | *(empty)* | Optional muted third line on `neko-hero.svg` |
| `south` | `false` | Set `"true"` for Southern Hemisphere seasons on the Mochi-Neko wardrobe |
| `interaction-file` | *(empty)* | Optional JSON file path for reflecting recent visitor playground care on `neko-hero.svg` |
| `commit` | `true` | Set `"false"` to skip automatic git commit/push (useful when pushing to a separate `output` branch) |

## FAQ

- **Why a token for the calendar?** GitHub's contribution calendar is only
  exposed via GraphQL, which requires auth. Everything else works tokenless.
- **The image on my profile is stale.** GitHub proxies README images through
  its Camo cache - give it a few minutes, or hard-refresh (`Ctrl+F5`).
- **Scheduled run didn't fire on time?** GitHub cron can lag under load. Use
  *Run workflow* for instant regeneration. (Repos never go inactive here -
  the workflow commits every 6h, so GitHub never pauses the schedule.)
- **Can I self-host instead of using the Action?** Yes: fork/clone and run
  `node generate.ts` (Node 24+) or `bun generate.ts` - see
  [CONTRIBUTING.md](CONTRIBUTING.md) for the env-var knobs.

## Feedback

- 🐱 **Show & tell / ideas:** [Discussions](../../discussions) - post your pet
- 🐛 **Bugs:** [Issues](../../issues) - templates included, logs appreciated
- If the cat made you smile, a ⭐ tells other people it exists.

## Local development

This repository pins Node in `.nvmrc` and Bun in `.bun-version`. The generator
has no runtime dependencies; the preview worker has its own lockfile under
`preview/`.

```bash
nvm install
nvm use
npm test
```

To render the SVGs locally, provide a username and an output directory. The
GitHub API calls are read-only; leave `GITHUB_TOKEN` unset to use the public
rate limit.

```bash
PET_USER=knowprasad PET_STYLE=mochi PET_THEME=mochi PET_OUTPUT_DIR=dist node generate.ts
```

To run the preview worker:

```bash
cd preview
npm ci
npm run dev
```

For a production preview deployment, authenticate Wrangler and run:

```bash
cd preview
npx wrangler login
npm run deploy
```

The same generator can be built and run in Docker with `docker build -t yourtomo .`
and `docker run --rm -e PET_USER=knowprasad yourtomo`.

## Credits & Licenses

- **Mochi visual design system & watercolor/paper-craft inspiration:** adapted
  from [sohamd22/mochi-github](https://github.com/sohamd22/mochi-github)
  (MIT License, Copyright (c) 2026 Soham Daga).
- **Typography:** [Hanken Grotesk](assets/OFL.txt) licensed under the SIL Open
  Font License 1.1 (`assets/OFL.txt`).

---

Zero runtime dependencies, TypeScript + Bun, built by hand — pixel grids,
Mochi-Neko vector rig, state machine and all.
[Live on the author's profile](https://github.com/knowprasad) · MIT licensed.
