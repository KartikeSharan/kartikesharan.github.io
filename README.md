# kartikesharan.github.io

Source for my portfolio site: <https://kartikesharan.github.io>. The design files and code it links to are in [engineering-projects](https://github.com/KartikeSharan/engineering-projects).

The home page is a circuit board. On a wide screen it's in 3D: scrolling plugs it in and moves the camera from part to part. On a phone or an upright tablet the page is plain, with a picture of the board beside each section. The flight controller and the drone kit on it are drawn from my KiCad files, and the pattern on the processor is my course CPU after place and route. Visitors who ask for less motion, or whose computer can't draw 3D, get still pictures.

Two projects run in the browser: the Quine-McCluskey minimiser and the 64-QAM radio link.

## Where things are

| Path | What it is |
|---|---|
| `tools/content.py` | The words on the project pages, the timeline, the grades and the skills |
| `tools/build.py` | The page templates and the home page. It writes `index.html`, `reports.html`, `404.html`, `sitemap.xml` and `projects/*.html`, so edit this and not those |
| `src/home.js` | The home page: the map, the menu, and the choice between the plain page and the 3D board |
| `src/journey.js` | The 3D journey: where the camera goes as the page scrolls, and when each part powers up |
| `src/scene.js`, `src/parts.js` | The board itself and the parts on it |
| `src/labs/` | The two interactive panels. Each `-core.js` file holds the method and has no page code in it |
| `src/lib/` | The chart, sliders and buttons the panels share |
| `assets/css/` | `site.css` is for every page and `home.css` for the home page |
| `tools/board/` | Turns the KiCad files into the geometry in `assets/board/`, and draws the copper layers and the line art |
| `tools/stills.py` | Photographs the 3D board for the phone pages, the map and the still-picture version |
| `assets/reports/` | My lab reports, with my student number, email address and lecturers' names taken out |

## Building it

GitHub Pages serves the files as they are. After changing words, run:

```
python3 tools/build.py
```

After changing anything in `src/`, run:

```
npm install
npm run build
```

To see it on your own computer, run `python3 -m http.server` in this folder and open <http://localhost:8000>. When publishing a change to the CSS or the scripts, change `VER` in `tools/build.py` as well, so that browsers fetch the new ones.

The scripts in `tools/board/` and `tools/stills.py` only need running when a board changes. They expect `engineering-projects` to be cloned next to this repo. The board scripts need gcc and the Python packages numpy, shapely, mapbox-earcut, fonttools, brotli, opencv-python, cairocffi and Pillow. `stills.py` needs Playwright.

## Other people's work used here

* [three.js](https://threejs.org) draws the 3D board (MIT licence).
* [Routed Gothic](https://webonastick.com/fonts/routed-gothic/) and [Atkinson Hyperlegible Next and Mono](https://www.brailleinstitute.org/freefont/) are the typefaces (SIL Open Font License, in `assets/fonts/`).
* The lettering on the boards is KiCad's Newstroke font (GPL-2.0-or-later).
* The processor was laid out with [Yosys](https://github.com/YosysHQ/yosys) and [nextpnr](https://github.com/YosysHQ/nextpnr).
