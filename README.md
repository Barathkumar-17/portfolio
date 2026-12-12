# Portfolio

My personal site: the projects I've built, my hackathon results, the tools I use and how I work.

It is one static page with no framework and no build step: plain HTML, one stylesheet and one small script.

## Run it locally

Open `index.html` in a browser, or serve the folder so the links behave like they will online:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## What's in here

```
index.html        the page
css/style.css     design tokens, layout and every section's styles
js/main.js        the sea chart, the mobile menu and the current-section marker
assets/           favicon
```

## Design notes

- The look is an old sea chart and a ship's log: warm paper, navy ink and one vermilion accent.
- The chart near the top is drawn in the browser as SVG. Each island is a project and links to it. There is a wide layout for desktop and a tall one for phones.
- Motion is kept to the chart: the sea drifts, the route draws itself once, and a small ship sails it. All of it stops when the system asks for reduced motion, or when you press Pause motion above the chart.
- Type: Young Serif for headings, Source Serif 4 for text and Barlow Condensed for labels, all from Google Fonts under the SIL Open Font License.
- Spacing comes from one scale (4, 8, 16, 24, 32, 48, 72 and 112 px) set as CSS variables at the top of `css/style.css`.

## v3

`v3/` is a separate, newer version of the site, built from scratch. The page at the root is left as it was.

```
v3/index.html       the page
v3/css/v3.css       tokens, panels, layout, the cover intro and reveals
v3/js/v3.js         the halftone background, speed lines, sea panel, menu and pause button
v3/assets/          favicon
```

- The look is a printed manga page: paper, ink, screentone dots and one print blue, with slanted gutters between panels.
- Type: Dela Gothic One for display and Zen Kaku Gothic New for text, both from Google Fonts under the SIL Open Font License.
- The cover plays a short intro once per visit. Every animation stops with Pause motion, and the page shows still frames when the system asks for reduced motion.
- Serve the folder and open `/v3/` to see it.

## License

MIT, see [LICENSE](LICENSE).
