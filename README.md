# Portfolio

My personal site: my hackathon wins, the projects I've built, the tools I use and where to find my code.

It is one static page with no framework and no build step: plain HTML, two stylesheets and two small scripts.

## Run it locally

Open `index.html` in a browser, or serve the folder so the links behave like they will online:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## What's in here

```
index.html          the page
css/style.css       tokens, layout, reveals and the motion states
css/panels.css      the layer that holds each project card's 3D model
js/main.js          the contour map background, header, menu, cursor ring and pause button
js/panels.js        one wireframe model per project card
assets/             favicon
```

## Design notes

- Warm near-black with off-white text and one orange accent, over a moving contour map that slides at half the scroll speed.
- Each project card has its own wireframe model tied to the project, turning slowly on its own: a mountain ridge for CrownZero, a phone with a quiz for Recall, a coin for PayGate, a 4D tesseract for Tesseract, an envelope with a padlock for PQWM, a browser window with a target for Sentri and a scored resume page for ResumeMatch.
- The CrownZero ridge sits as a wide strip on top of its card, and the mouse steers its flight left or right.
- Type: Familjen Grotesk from Google Fonts, under the SIL Open Font License.
- Every animation stops with Pause motion, and the page shows still frames when the system asks for reduced motion.

## License

MIT, see [LICENSE](LICENSE).
