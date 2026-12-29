# Portfolio

My open source contributions, projects, hackathon wins and toolkit.

Open `index.html` in a browser to preview the site. All assets are local and there is no build step.

**Live site:** https://barathkumar-17.github.io/portfolio/

## What's in here

```
index.html          portfolio content, project details and pull request links
css/style.css       typography, responsive layout and motion
js/main.js          navigation, project dialogs and deep links
js/activity.js      GitHub contribution calendar and daily counts
js/motion.js        interactive contour map and pointer interaction
assets/             screenshots, fonts, licenses, brand icons and favicon
```

The original contour map shifts with the pointer, scrolls with the page and ripples on click or tap. The motion button pauses the animations and remembers the setting. The page respects the device’s reduced motion preference on first visit.

## Automatic GitHub activity

The [activity workflow](https://github.com/Barathkumar-17/portfolio/actions/workflows/activity.yml) checks GitHub at minutes 07, 22, 37 and 52 of each hour UTC. It also supports a manual run. GitHub may delay scheduled jobs. No personal access token is required.

The workflow publishes only changed public data to `activity.json` on the `activity-data` branch. GitHub Pages continues to serve the site from `main`. The site checks the feed on load, when the tab becomes visible and every 15 minutes while open. A bundled snapshot keeps the page usable offline. The calendar covers the latest 182 days and counts all profile contributions separately from merged PRs.

The PR total includes merged PRs by Barathkumar-17 in external public repositories. Personal repos and the existing team projects CrownZero, Recall and MythX are excluded in `scripts/activity.mjs`. New repositories appear automatically. Original descriptions and icons come from `index.html`, and new entries use the PR title and link.

Run `node --test scripts/activity.test.mjs` to check the filter and pagination. With GitHub CLI authenticated, `node scripts/activity.mjs snapshot.json` generates a local preview of the data.

Recall shows the [Flutter teacher dashboard and class analytics](https://github.com/Hexraei/recall-agentathon/tree/main/frontend_flutter) rendered with the built-in sample data. CrownZero shows the [Proof of learning dashboard](https://github.com/Hexraei/CrownZero/tree/main/ui/dashboard) with bundled training metrics. The 21 wins in 24 games come from a separate simulator evaluation.

## License

MIT, see [LICENSE](LICENSE).

Geist and Geist Mono are distributed under the SIL Open Font License. The GitHub, OWASP, Apache and Jenkins logos come from [Simple Icons](https://simpleicons.org/).
