# RageReset

A private, mobile-first cartoon rage room. Enter a name or frustration, interact with an elastic cartoon practice dummy, and optionally take a guided breathing break. This is entertainment, not therapy or an anger-treatment tool.

## Run locally

Open `index.html` directly in a modern browser, or serve this directory:

```bash
python -m http.server 8080
```

Open http://localhost:8080. No installation, build, account, backend, CDN or API key is required.

## Publish on GitHub Pages

1. Copy `index.html`, `style.css`, `game.js`, `README.md`, and `.nojekyll` to the root of your existing repository (review any existing files before overwriting).
2. Commit and push from your local clone:

```bash
git status
git add index.html style.css game.js README.md .nojekyll
git commit -m "Add RageReset mobile web game"
git push origin HEAD
```

3. On GitHub, open **Settings → Pages**. Under **Build and deployment**, select **Deploy from a branch**, choose the branch you pushed (usually `main`) and `/ (root)`, then **Save**.
4. Open the published URL shown in Pages. For a project repository it usually looks like `https://USERNAME.github.io/REPOSITORY/`. A user-site repository uses `https://USERNAME.github.io/`.

## Controls

- Tap the dummy: short elastic reaction.
- Swipe or drag from the dummy: blended directional motion.
- Repeated taps: momentum and exaggerated tumbling/recovery.
- Keyboard: focus the arena and press Space or Enter.
- Speaker button: sound on/off.
- Lightning button: impact effects and vibration on/off; respects reduced-motion preference initially.
- Back arrow: change name; Take a breather: optional slow breathing visual.

## Implementation

Canvas 2D rendering with a dimensional cartoon style, constrained articulated points, damped Verlet-style motion, pose recovery, floor boundaries, procedural impact sounds and limited particles. Device pixel ratio is capped to reduce mobile rendering cost. Pointer Events handle touch and mouse. Browser audio requires user interaction. Browser vibration support varies (typically absent in iOS Safari). The breathing view uses a 4-second inhale and 6-second exhale visual; follow only if comfortable.

No name is transmitted, saved to local storage or written into the URL. No analytics or third-party resources are included. GitHub Pages itself may collect ordinary hosting/access logs. There is no true 3D mesh, rigged GLB, service worker, or full physics collision simulation in this prototype. No assets from Talking Tom are used. Physical-device testing is recommended before sharing.
