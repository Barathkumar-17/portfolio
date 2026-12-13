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
v3/css/v3.css       tokens, cards, layout, the intro and reveals
v3/js/v3.js         the live contour map, card maps, motion, menu and pause button
v3/assets/          favicon
```

- The look is a live contour map on graphite: warm white lines, one signal orange, rounded cards.
- Type: Familjen Grotesk from Google Fonts, under the SIL Open Font License.
- The map is drawn in the browser from noise. It bends around the pointer, ripples on a tap and drifts as you scroll.
- Every animation stops with Pause motion, and the page shows still frames when the system asks for reduced motion.
- Serve the folder and open `/v3/` to see it.

## v4

v4 stays as it was.

```
v4/index.html       the page
v4/css/v4.css       tokens, cards, layout, the intro and reveals
v4/js/v4.js         the tile fields, the widening name, motion, menu and pause button
v4/assets/          favicon
```

- The look is a two-ink risograph print: cool paper, green and fluorescent pink that overprint into dark teal.
- Everything is square: the tiles, the cards and the buttons.
- Type: Anybody for display (its width axis reacts to the pointer) and Commissioner for text, both from Google Fonts under the SIL Open Font License.
- Every animation stops with Pause motion, and the page shows still frames when the system asks for reduced motion.
- Serve the folder and open `/v4/` to see it.

## v5

`v5/` is kept as it was.

```
v5/index.html       the page
v5/css/v5.css       tokens, layout, cards, reveals and the motion states
v5/js/v5.js         the flip-panel wall, the name's letter flip, nav pill, card tilt, ticker, menu and pause button
v5/assets/          favicon
```

- Warm stone ground with near-black ink, one bright accent (Klein blue) and one soft one (apricot).
- The background is a wall of rectangular panels that flip toward the pointer and ripple on a tap. No lines or curves.
- Type: Hubot Sans for display and Mona Sans for text, GitHub's open typefaces, from Google Fonts under the SIL Open Font License.
- "M P" sits on the same line as the name, at under half its size.
- Every animation stops with Pause motion, and the page shows still frames when the system asks for reduced motion.
- Serve the folder and open `/v5/` to see it.

## v6

`v6/` is the sixth version.

```
v6/index.html       the page
v6/css/v6.css       tokens, layout, reveals and the motion states
v6/js/v6.js         warm smoke, the scattered-letter field, name rise, header, nav pill, ticker, menu and pause button
v6/assets/          favicon
```

- Petrol night and sea mist, with one lime signal. Sections keep their own colours, and a tall soft band fades one into the next, so the page never flips colour.
- The hero and contact sections have a field of code characters that drift, breathe and change on their own slow clock. Nothing follows the pointer.
- Each project's name is drawn in characters that decode once as it scrolls into view.
- Type: Funnel Display and Funnel Sans, with JetBrains Mono for the characters, from Google Fonts under the SIL Open Font License.
- Project text describes each project, with no team names.
- Every animation stops with Pause motion, and the page shows still frames when the system asks for reduced motion.
- Serve the folder and open `/v6/` to see it.

## v7

`v7/` stays as it was when v8 was made.

```
v7/index.html       the page
v7/css/v7.css       tokens, layout, interface states and reveals
v7/js/v7.js         the moving character background, the six project scenes, intro, nav, menu, accordions, toolkit lookup and pause button
v7/assets/          favicon
```

- Graphite with one soft violet, the same colours from top to bottom.
- A background of code characters in three layers that is always moving: drifting, changing, violet runs travelling in straight lines and streaks when you scroll. A tap makes the characters around it scramble and settle while four short violet runs leave along its row and column. It thins out behind text so the words stay easy to read. Nothing follows the pointer.
- Each project is drawn live in characters: a game arena for CrownZero, linked answers for Recall, a payment gate for PayGate, a rotating four-dimensional cube for Tesseract, envelopes and a traced leak for PQWM, and endpoint probes for Sentri. Drag a scene to scrub it; tap it to jump to the project.
- Pointing at a tool in the toolkit lists the projects on the page that use it.
- Type: Bricolage Grotesque for headings, Onest for text and Martian Mono for labels and characters, from Google Fonts under the SIL Open Font License.
- Every animation stops with Pause motion, and the page shows still frames when the system asks for reduced motion.
- Serve the folder and open `/v7/` to see it.

## v8

`v8/` is the newest version. The root page (v2) and v3 to v7 stay as they were.

```
v8/index.html       the page
v8/css/v8.css       colours, layout and interface states
v8/js/v8.js         the wave background, the heading fill, the pause button, the menu and the nav marker
v8/assets/          favicon
```

- A night sea in navy and gold. Headings and project names are set in Doto, everything else in Host Grotesk, both from Google Fonts under the SIL Open Font License.
- The top of the page names both wins with the event, the track and what each project does.
- Wins get a wide layout with the figures beside the text; other projects sit in a two-column list with the name on the left.
- The background is five layers of simple waves. Far layers are small, light and slow, near ones large and dark, and each is two trochoid waves added together so the crests are a little sharper than the troughs. Scrolling speeds the sea up a little, and a tap sends a swell out across it. Nothing follows the pointer.
- The dot-matrix headings fill in dot by dot as they rise up the screen, and thin out again when you scroll back. Project names fill the rest of the way and turn gold when you point at them, focus them or tap them. A gold marker slides under the current section in the nav.
- Pause motion stops all of it, and the page stays still and fully drawn when the system asks for reduced motion.
- Serve the folder and open `/v8/` to see it.

## License

MIT, see [LICENSE](LICENSE).
