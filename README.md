# TravelWise — original Figma prototype

The active interface has been rebuilt from the supplied `travelroam.fig` archive. It uses the file's original image assets, decoded vector geometry, text, layout measurements, component overrides, screen states, and prototype actions. The earlier reinterpretation is no longer the active interface.

## Preview

```sh
yarn install
yarn dev
```

- Application: http://localhost:3000
- Original screen index: http://localhost:3000/prototype/screens
- Specific frame: `/prototype?screen=61%3A111175&review=1`

The screen index uses **review mode**, which pauses automatic Figma timers so protected and transitional frames remain visible for inspection. The application routes run the original timers and conditional navigation, including signed-out redirects.

## Scope and fidelity

The archive contains 470,843 nodes. The importer exposes 10,824 screen frames, including repeated prototype variants, and 797 deduplicated image/vector assets. These are frame counts, not unique product pages. Original components are resolved with their per-instance overrides, including initially hidden variable-bound layers.

This is an **interactive design prototype**, not a completed production application. Its controls follow the saved Figma actions and example values. It does not provide live authentication, payments, bookings, eSIM activation, or unrestricted editable business forms. Prototype variables are held in memory and reset on refresh.

At 1440px the prototype uses the authored desktop measurements. Smaller windows proportionally scale that desktop canvas; a separate mobile layout has not been invented. A comprehensive pixel-difference comparison of every state has not been performed. The generated renderer is the fidelity baseline for subsequent semantic, responsive application implementation.

## Structure

- `src/features/design/`: typed scene components, expression evaluator, prototype state hook, dialogs, transitions, and review index.
- `public/design/`: original local assets, compressed per-screen data, source frame index, and runtime variable/target index.
- `tests/figma-prototype.spec.ts`: browser tests against the source designs.
- `docs/figma-prototype-rebuild.md`: implementation evidence and remaining work.

SCSS styles the prototype runtime; Tailwind styles the separate review index. Individual screens are loaded on demand. No screen screenshots are used as application UI assets; text and layout are rendered as DOM elements.

The previous feature components and unit tests remain in the repository as inactive implementation history. They are not used to define the new visual design. Superseded browser tests were moved to the ignored local source cache because they asserted the rejected redesign.

## Verification

```sh
yarn lint
yarn typecheck
yarn test
yarn build
yarn test:e2e
```

The original import was checked for missing assets, unresolved navigation destinations, and unsupported binding fields. Browser tests verify representative interactions and all primary/account entry routes in desktop and mobile-sized viewports. Mobile tests verify scaling and navigation, not a separately designed mobile interface.

## Design source

Runtime assets and compressed screen data are included in the project. The one-time archive import and inspection scripts have been removed; they are not required to run, build, or test the application. Reimporting an updated `.fig` archive requires restoring that tooling. The large local decoded source cache remains ignored by Git.
