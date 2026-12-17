/* Table de Chiron (2060) : positions héliocentriques écliptiques J2000 tirées de JPL Horizons (domaine public),
   tous les 20 jours de 1900 à 2100, pour une interpolation locale. Usage : node server/build-chiron.mjs */
import fs from "fs";
const STEP = 20, START = Date.UTC(1900, 0, 1), END = Date.UTC(2100, 11, 31);
const rows = [];
let cur = START;
while (cur < END) {
  const chunkEnd = Math.min(cur + 365.25 * 20 * 86400000, END);
  const iso = t => new Date(t).toISOString().slice(0, 10);
  const url = `https://ssd.jpl.nasa.gov/api/horizons.api?format=text&COMMAND='2060%3B'&OBJ_DATA='NO'&MAKE_EPHEM='YES'&EPHEM_TYPE='VECTORS'&CENTER='500@10'&REF_PLANE='ECLIPTIC'&START_TIME='${iso(cur)}'&STOP_TIME='${iso(chunkEnd)}'&STEP_SIZE='${STEP}d'&VEC_TABLE='1'&OUT_UNITS='AU-D'&CSV_FORMAT='YES'`;
  const txt = await (await fetch(url)).text();
  const body = txt.split("$$SOE")[1]?.split("$$EOE")[0];
  if (!body) throw new Error("Horizons : " + txt.slice(0, 400));
  for (const line of body.trim().split("\n")) {
    const c = line.split(",").map(s => s.trim());
    rows.push([+c[0], +c[2], +c[3], +c[4]]); // JD(TDB), x, y, z
  }
  cur = Math.round((rows[rows.length - 1][0] - 2440587.5) * 86400000) + STEP * 86400000; // le pas reste régulier d'un lot à l'autre
}
const jd0 = rows[0][0];
fs.writeFileSync("js/data/chiron.json", JSON.stringify({ jd0, step: STEP, v: rows.flatMap(r => r.slice(1).map(x => +x.toFixed(6))) }));
console.log(rows.length, "points", "jd0", jd0);
