<p align="center">
  <img src="wallpapers/optimized/sunset-bg.webp" alt="Firewatch Dashboard at sunset" />
</p>

<h1 align="center">Firewatch Dashboard</h1>

<p align="center">
  A quiet, fan-made focus dashboard inspired by Firewatch.<br />
  Clock, Pomodoro, stopwatch, Ranger Log, and the original soundtrack in one calm screen.
</p>

<p align="center">
  <a href="https://firewatch-outpost.vercel.app/"><strong>Live Link</strong></a>
  ·
  <a href="https://github.com/Cosmosynth/Firewatch-Clock-Trials/issues">Report an issue</a>
  ·
  <a href="https://github.com/Cosmosynth/Firewatch-Clock-Trials">Source code</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/HTML-CSS-JavaScript-E8734A?style=flat-square" alt="HTML, CSS, and JavaScript" />
  <img src="https://img.shields.io/badge/dependencies-none-2f6f4e?style=flat-square" alt="No runtime dependencies" />
  <img src="https://img.shields.io/badge/license-MIT-f2c14e?style=flat-square" alt="MIT license for source code" />
</p>

---

## About

Firewatch Dashboard is a single-page workspace built for deep work. It stays out of the way: a large clock, a small set of tools, and a background that changes with your mood. Everything runs in the browser with no build step and no framework.

This is an unofficial tribute. It is not affiliated with Campo Santo or Valve, and it is not a commercial product.

## Features

| Area | What it does |
| --- | --- |
| **Clock** | Live time, optional seconds, full date, 12/24-hour format, a matching browser-tab title, three presets (center, top, bottom-left), and free dragging with double-click reset. |
| **Pomodoro** | Timestamp-based focus and break sessions that stay accurate in background tabs. Custom lengths, four-session cycle, long breaks, and an optional chime. |
| **Stopwatch** | Millisecond precision with lap history. |
| **Home status** | Running Pomodoro and stopwatch times stay visible above the toolbar. |
| **Ranger Log** | A persistent checklist for the day. Add, complete, delete, and clear finished tasks. Nothing resets automatically. |
| **Music** | The Firewatch OST with track list, shuffle, repeat, seek, and volume. A separate Lofi Radio mode streams third-party stations over HTTPS. |
| **Backgrounds** | Choose a still wallpaper, the live 96-frame lake, or an auto theme that follows dawn, day, dusk, and night. |
| **Settings** | One native dialog for background, theme, dimmer, fireflies, clock format, position, music mode, and data export or import. |
| **Themes** | Fifteen Firewatch-inspired backgrounds, from sunset to pencil sketch. |
| **Persistence** | Theme, background mode, scene time, clock position, format, volume, timer state, music mode, and the Ranger Log survive a reload. |
| **Responsive** | The clock and corner controls reflow for phones, tablets, and short landscape screens without covering the toolbar. |
| **Accessibility** | Keyboard shortcuts, visible focus rings, native dialog focus management, inert hidden panels, labelled controls, and reduced-motion support. |

The title card is deliberately brief. It fades out on any click, any key press, or
after a few seconds, and stays dismissed for the rest of the browser session.

## Screenshots

<p align="center">
  <img src="screenshots/desktop-wide.webp" alt="Firewatch Dashboard on a desktop screen" width="72%" />
  <img src="screenshots/mobile-narrow.webp" alt="Firewatch Dashboard on a narrow screen" width="24%" />
</p>

## Content pages

The repository also includes lightweight static pages for people who want more detail before opening the dashboard:

- `about/` — project notes, privacy, attribution, and FAQ
- `firewatch-dashboard/` — feature tour
- `study-dashboard/` — study setup and session flow
- `pomodoro-timer/` — timer details and focus lengths
- `study-clock/` — clock formats, positions, and time awareness
- `guides/` — practical guides for the Pomodoro Technique, daily routines, and focus environments

These pages share `css/pages.css` and use relative links, so they work when opened from disk as well as on Vercel.

## Themes

<p align="center">
  <img src="wallpapers/optimized/sunset-bg.webp" alt="Sunset theme" width="32%" />
  <img src="wallpapers/optimized/night-bg.webp" alt="Night theme" width="32%" />
  <img src="wallpapers/optimized/Firewatch-forest-green.webp" alt="Forest green theme" width="32%" />
</p>

The **Live scene** mode uses 96 lake frames (`scene/lake/HHMM.webp`), one for each
quarter hour. It follows the clock, crossfades between frames, and snaps to the
correct frame after a tab wakes up or the clock jumps. **Auto theme** uses the
same time buckets to pick a wallpaper for dawn, day, dusk, and night.

## Getting started

There is nothing to install and nothing to build.

```bash
git clone https://github.com/Cosmosynth/Firewatch-Clock-Trials.git
cd Firewatch-Clock-Trials
```

Open `index.html` directly, or run a small local server so audio and metadata behave consistently:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

Any static host works. The live site is deployed on Vercel. Opening
`index.html` directly from disk still works because every runtime file is a
classic script, not an ES module.

## Tests

The time-of-day, settings, and formatting logic has no DOM dependencies and
runs on Node's built-in test runner. There is still no install step and no test
framework.

```bash
node --test
```

## Performance

The first load fetches one optimized background, not all fifteen. Wallpapers
are stored as 2560×1440 WebP files in `wallpapers/optimized/`, theme thumbnails
live in `wallpapers/thumbs/`, and the scene frames load one at a time. The
original wallpapers remain in `wallpapers/` for anyone who wants the full-size
files.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `G` | Open Settings |
| `T` | Cycle the theme (switches to wallpaper mode) |
| `M` | Cycle the clock position |
| `P` | Open or close the Pomodoro |
| `S` | Open or close the stopwatch |
| `O` | Open or close the music player |
| `R` | Open or close the Ranger Log |
| `I` | Open the About dialog |
| `F` | Toggle fullscreen |
| `Space` | Play or pause the current audio |
| `Escape` | Close a panel, Settings, or the About dialog |

Shortcuts are ignored while typing in a field, while a modal dialog is open, and
while a modifier key is held.

## Privacy and local data

There are no accounts and no server-side storage. Progress is saved in your browser with `localStorage`:

| Key | Contents |
| --- | --- |
| `fw.settings.v2` | Theme, background mode, scene time, scrim, particles, clock, volume, Pomodoro settings, and music mode |
| `fw.pomodoro.v1` | Timer phase, session count, and the timestamp of the active session |
| `fw.rangerlog.v1` | Ranger Log tasks |

The dashboard reads the old `fw.settings.v1` key once and writes the migrated
values to `fw.settings.v2`. Settings → Data can export a JSON backup, import one,
reset settings, or clear everything. Clearing site data resets the dashboard. The
title card uses `sessionStorage` only to avoid showing itself twice in one
session. The hosted deployment also uses Vercel's aggregate page-view analytics;
it does not create accounts or store your checklist, timer, or audio settings.

## Project structure

```text
.
├── index.html          Markup, metadata, Settings and About dialogs
├── about/              Project notes, privacy, attribution, and FAQ
├── firewatch-dashboard/ Feature tour
├── study-dashboard/    Study setup and session flow
├── pomodoro-timer/     Timer details and focus lengths
├── study-clock/        Clock formats, positions, and time awareness
├── guides/             Pomodoro, study routine, and focus environment guides
├── css/
│   ├── style.css       Themes, layout, panels, background stack, responsive styles
│   └── pages.css       Standalone styles for the content pages
├── js/
│   ├── app.js          Clock, background, timers, Ranger Log, audio, Settings
│   ├── boot.js         Pre-paint theme and background preferences
│   ├── settings.js     Settings schema, migration, theme metadata
│   ├── scene.js        96-frame scene selection, shared with the tests
│   └── format.js       Clock, timer, and track-time formatting helpers
├── tests/              Node test runner coverage for settings, scene, and format logic
├── screenshots/        Desktop and narrow PWA screenshots
├── manifest.json       PWA metadata, screenshots, and shortcuts
├── sitemap.xml         Homepage and content-page URLs
├── robots.txt          Crawl rules and sitemap reference
├── vercel.json         Cache and security headers
├── icon/               App icons, including a maskable variant
├── scene/lake/         96 optimized lake frames (HHMM.webp)
├── wallpapers/
│   ├── optimized/      Optimized 2560×1440 WebP wallpapers
│   ├── thumbs/         Settings theme thumbnails
│   └── *.jpg|png       Original wallpaper files
└── ost/                Firewatch soundtrack files
```

## Browser support

Recent versions of Chrome, Edge, Firefox, and Safari. The dashboard uses modern JavaScript, Pointer Events, and the Web Audio API. If a radio stream is unavailable, the player reports it and can move to the next station; the OST is served locally.

## Attribution

- **Firewatch** and its artwork are the property of Campo Santo and Valve.
- **Firewatch Original Soundtrack** was composed and produced by **Chris Remo**. All rights remain with the composer and the rights holders.
- **"I'd Rather Go Blind"** is performed by **Etta James**, written by **Ellington Jordan** and **Billy Foster**. Rights remain with their respective holders.
- **Lofi and radio streams** belong to their providers, artists, and licensors. This project does not host those streams.

This project is a non-commercial fan tribute. It has no ads, no subscriptions, and generates no revenue. If you are a rights holder and would like something removed, please open an issue and it will be handled promptly.

## License

The source code in this repository is available under the [MIT License](LICENSE).

The license does not cover the Firewatch name, artwork, soundtrack, or any third-party audio streams. Those remain the property of their respective rights holders and are included here as part of a fan tribute.

## Credits

Built and maintained by [Hasya (u/Wizard_1512)](https://github.com/Cosmosynth).

Inspired by the visual design and atmosphere of Firewatch.
