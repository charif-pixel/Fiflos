# Film de présentation FILFOS

- `index.html` : animation (fonction `render(t)` déterministe, 1920×1080).
- `music.py` : musique générée (numpy) → `music.wav`.
- `render.js` : capture image par image (Playwright) et encodage ffmpeg → `out.mp4`.

Régénérer : `python3 music.py && node render.js` dans ce dossier.

## Publicité verticale (9:16, 38 s)

- `pub.html` : animation verticale 1080×1920 ; expose `HITS` (instants des bandeaux, tampons, pastilles) et `CUTS`.
- `music2.py` : musique 120 BPM et bruitages synchronisés, lit `hits.json` (extrait de `pub.html`) → `music2.wav`.
- `render2.js` : capture et encodage → `pub.mp4`.
