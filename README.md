# kartikesharan.github.io

Source for my portfolio site: <https://kartikesharan.github.io>. The design files and code it links to are in [engineering-projects](https://github.com/KartikeSharan/engineering-projects).

The home page is a circuit board in 3D. Scrolling plugs it in and moves the camera from part to part. The flight controller and the drone kit on it are drawn from my KiCad files, and the pattern on the processor is my course CPU after place and route. If the visitor's device asks for less motion, or can't draw 3D, the page uses still pictures instead.

## Where things are

| Path | What it is |
|---|---|
| `tools/content.py` | The words on the project pages, the timeline, the grades and the skills |
| `tools/build.py` | The page templates and the home page. It writes `index.html`, `reports.html`, `404.html`, `sitemap.xml` and `projects/*.html`, so edit this and not those |
| `src/home.js`, `src/scene.js`, `src/parts.js` | The home page: scrolling, the camera, and the 3D board and its parts |
| `src/xray.js` | The viewer that pulls a board apart into its layers |
| `src/labs/` | The interactive panels. Each `-core.js` file holds the equations and has no page code in it |
| `src/lib/` | The charts, sliders and buttons the panels share |
| `tools/board/` | Turns the KiCad files into the small geometry files in `assets/board/`, and draws the line art in `assets/art/` |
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

To see it on your own computer, run `python3 -m http.server` in this folder and open <http://localhost:8000>.

`tools/board/export_home.py` and `tools/board/art.py` only need running when a board changes. They expect `engineering-projects` to be cloned next to this repo, and need gcc and the Python packages numpy, shapely, mapbox-earcut, fonttools, brotli and opencv-python.

## Other people's work used here

* [three.js](https://threejs.org) draws the 3D board (MIT licence).
* [Routed Gothic](https://webonastick.com/fonts/routed-gothic/) and [Atkinson Hyperlegible Next and Mono](https://www.brailleinstitute.org/freefont/) are the typefaces (SIL Open Font License, in `assets/fonts/`).
* The lettering on the boards is KiCad's Newstroke font (GPL-2.0-or-later).
* The processor was laid out with [Yosys](https://github.com/YosysHQ/yosys) and [nextpnr](https://github.com/YosysHQ/nextpnr).
