/* Génère les données du moteur d'éphémérides de la Tétrabible, sans licence payante.
   Sources (MIT) : paquet npm « astronomia » (VSOP87D de Bretagnon & Francou ; Lune, nœuds et Pluton de Jean Meeus).
   Usage : ASTRO=/chemin/vers/node_modules ESBUILD=/chemin/esbuild node server/build-ephem.mjs */
import fs from "fs";
import { execFileSync } from "child_process";
const root = process.env.ASTRO || "node_modules";
const out = "js/data";
fs.mkdirSync(out, { recursive: true });
const names = ["mercury", "venus", "earth", "mars", "jupiter", "saturn", "uranus", "neptune"];
const TH = 2e-7; // amplitude minimale gardée (rad ou UA) : ~0,04″ en longitude
const data = {};
let kept = 0;
for (const nm of names) {
  const src = fs.readFileSync(`${root}/astronomia/data/vsop87D${nm}.js`, "utf8");
  const m = new Function(src.replace(/export default m;?/, "").replace("const m", "var m") + "; return m;")();
  data[nm] = {};
  for (const k of "LBR") {
    data[nm][k] = Object.keys(m[k]).sort().map(p =>
      m[k][p].filter(t => Math.abs(t[0]) >= TH).map(t => [+t[0].toPrecision(9), +t[1].toFixed(7), +t[2].toFixed(7)]));
    kept += data[nm][k].reduce((a, s) => a + s.length, 0);
  }
}
fs.writeFileSync(`${out}/vsop87.json`, JSON.stringify(data));
fs.writeFileSync("server/.ephem-entry.js",
  `export { position as moonPosition, node as meanNode, trueNode, perigee as meanPerigee } from "${root}/astronomia/src/moonposition.js";\n` +
  `export { heliocentric as plutoHelio } from "${root}/astronomia/src/pluto.js";\n`);
execFileSync(process.env.ESBUILD || "esbuild", ["server/.ephem-entry.js", "--bundle", "--format=esm", "--minify", `--outfile=${out}/meeus.js`], { stdio: "inherit" });
fs.unlinkSync("server/.ephem-entry.js");
console.log("termes VSOP87 gardés :", kept);
