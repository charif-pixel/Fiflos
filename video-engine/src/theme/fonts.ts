import "@fontsource/lexend/300.css";
import "@fontsource/lexend/400.css";
import "@fontsource/lexend/500.css";
import "@fontsource/lexend/600.css";
import "@fontsource/lexend/700.css";
import "@fontsource/lexend/800.css";
import { continueRender, delayRender } from "remotion";

/** Attend que les polices soient prêtes avant de rendre la première image. */
let started = false;
export function waitForFonts() {
  if (started || typeof document === "undefined") return;
  started = true;
  const handle = delayRender("Chargement des polices");
  const weights = [300, 400, 500, 600, 700, 800];
  Promise.all(weights.map((w) => document.fonts.load(`${w} 40px Lexend`, "Éé àç Œ→")))
    .then(() => continueRender(handle))
    .catch(() => continueRender(handle));
}
