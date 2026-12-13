# Film de présentation FILFOS

- `index.html` : animation (fonction `render(t)` déterministe, 1920×1080).
- `music.py` : musique générée (numpy) → `music.wav`.
- `render.js` : capture image par image (Playwright) et encodage ffmpeg → `out.mp4`.

Régénérer : `python3 music.py && node render.js` dans ce dossier.
