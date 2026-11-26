# Piyush Pandey: portfolio

One continuous zoom from a single transistor out to the planet, with a stop for each part of my work on the way: logic gates, a CPU core, the processor die, a motherboard, a laptop, a datacenter, a city and the Earth.

Built with [Three.js](https://threejs.org/) and [Vite](https://vitejs.dev/). No framework, no build-time assets: every scene is generated in code, and every texture is painted on a canvas at load time.

The idea and layout follow Sudhanshu Shukla's portfolio, <https://sudhss.vercel.app/>. The code here is a separate implementation with my own content.

## Run it

```sh
npm install
npm run dev        # http://localhost:5173
npm run build      # static site in dist/
npm run preview    # serve dist/ locally
```

Keys: ↓ / ↑ (or space, page up/down) move between stops. Scrolling and swiping work too. Drag the scene to look around.

## Change the content

Everything the site says is in [`src/content.js`](src/content.js):

- `profile`: name, email, resume and social links. Empty links are hidden.
- `sections`: the text blocks (about, skills, projects, work, education, research, contact).
- `tour`: the order of the stops, and which 3D scene (`layer`) and close-up (`focus`) each one uses.
- `boardChips`: the project names printed on the motherboard chips.

Still to fill in before publishing:

- [ ] `profile.resume`: a public link to the resume PDF
- [ ] `profile.links.linkedin`
- [ ] `profile.formEndpoint` (optional): a [Formspree](https://formspree.io/) endpoint. Without it, the contact form opens the visitor's mail app.
- [ ] Repo links for TrackWrite and Flash Sale Checkout once they are public
- [ ] Check that the provenance-gated-rag, dissertation-management-system and pinned-ref-gate repos are public, or remove their links
- [ ] The research paper's real title and where it is published

## How it works

```
src/
  content.js            all text and links
  main.js               panels, input (keys, wheel, touch), HUD, fallback page
  swap.js               the text "decode" animation between stops
  style.css             panel, header, prompt, HUD; phone layout under 820px
  world/
    engine.js           renderer, camera path, nested zoom
    kit.js              shared helpers: materials, instanced boxes, pulses, labels
    layers/*.js         the nine scenes, smallest first
```

Each scene is built at a size of a few dozen units. A scene's `slot` says where the next-smaller scene sits inside it and how much smaller it is (usually 1/16). The engine keeps a single number, `z`, the current layer as a fraction, eases it towards the selected stop, and from it decides which four scenes to draw, at what scale, and where the camera goes. Camera distance is interpolated in log space, so every level of zoom takes the same time.

Without WebGL2, or if the 3D fails to start, the site shows every stop as an ordinary scrolling page instead, and never downloads Three.js.

## Deploy

On [Vercel](https://vercel.com/): import the repository; it detects Vite and needs no settings (build `npm run build`, output `dist`). Any static host works the same way with the contents of `dist/`.
