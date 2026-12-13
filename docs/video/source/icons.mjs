import fs from "node:fs";
const out = {};
for (let n of process.argv.slice(2)) {
  let f = `/home/user/Fiflos/node_modules/lucide-react/dist/esm/icons/${n}.mjs`;
  let src = fs.readFileSync(f, "utf8");
  const ex = src.match(/export \{ default \} from '\.\/([a-z0-9-]+)\.mjs'/) || src.match(/from '\.\/([a-z0-9-]+)\.mjs'/);
  if (ex) src = fs.readFileSync(`/home/user/Fiflos/node_modules/lucide-react/dist/esm/icons/${ex[1]}.mjs`, "utf8");
  const m = src.match(/const __iconData = (\{[\s\S]*?\n\});/);
  if (!m) { console.error("miss", n, src.slice(0, 200)); continue; }
  const node = eval("(" + m[1] + ")").node;
  out[n] = node.map(([tag, a]) => `<${tag} ${Object.entries(a).filter(([k]) => k !== "key").map(([k, v]) => `${k}="${v}"`).join(" ")}/>`).join("");
}
fs.writeFileSync("icons.js", "const ICONS=" + JSON.stringify(out) + ";");
console.log(Object.keys(out).length);
