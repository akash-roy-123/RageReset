# RageReset V2

A private, mobile-first cartoon boxing playground inspired by the approved cinematic design. No accounts, analytics, backend, or names sent to a server. Entertainment only, not therapy.

## Run

Serve the repository root with a static web server (for example, `python -m http.server 8080`) and open http://localhost:8080. GitHub Pages serves the same files directly; use main and / (root).

V2 uses Three.js 0.160.1 from jsDelivr at runtime. An internet connection and WebGL are needed for the 3D experience. The original self-contained V1 is retained at classic/index.html as a lightweight fallback. V2 uses original procedural geometry, materials and dynamic canvas text; it does not embed the concept artwork or require a licensed character asset.

## Interactions

Tap or swipe the cartoon dummy; drag gestures change the direction of its spring-based movement. Quick successive interactions blend together. Motion is non-graphic and deliberately exaggerated. Sound, vibration, and impact effects can be toggled. Keyboard users can use Space or Enter on the arena. Reset & breathe opens an optional timed breathing visual; end session clears the name.

## Limitations

The boxer is a procedural 3D model, not an exact recreation of the concept illustration. Motion is an articulated spring simulation, not a full rigid-body ragdoll or anatomical simulation. Browser/device WebGL performance, mobile Safari audio and vibration support vary. Test on physical devices before sharing widely.
