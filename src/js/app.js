/* Koicha — matcha trade observatory. Plain JavaScript, no dependencies.
   Loads data/koicha.json (built by scripts/build_data.py) and renders four hash-routed views. */
(() => {
"use strict";

// ------------------------------------------------------------------ utilities
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const nf0 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const f0 = (v) => nf0.format(v);
const f1 = (v) => nf1.format(v);
const usd = (v, d = 1) => v == null ? "–" : "$" + (d === 2 ? nf2 : d === 0 ? nf0 : nf1).format(v);
const yen = (v) => v == null ? "–" : "¥" + nf0.format(v);
const tons = (kg) => kg == null ? "–" : f0(kg / 1000) + " t";
const sign = (v) => (v > 0 ? "+" : v < 0 ? "−" : "");
const pct = (v, d = 0) => v == null || !isFinite(v) ? "–" : sign(v) + (d ? f1(Math.abs(v)) : f0(Math.abs(v))) + "%";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const mLabel = (p) => MONTHS[+p.slice(5, 7) - 1] + " " + p.slice(0, 4);
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem("koicha:" + k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem("koicha:" + k, JSON.stringify(v)); } catch (e) {} },
};
const lin = (d0, d1, r0, r1) => (v) => r0 + ((v - d0) / (d1 - d0 || 1)) * (r1 - r0);
function niceMax(v, n = 3) {
  const raw = v / n, mag = Math.pow(10, Math.floor(Math.log10(raw))), r = raw / mag;
  const step = (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * mag;
  return { max: step * Math.ceil(v / step), step };
}
const short = (v) => v >= 1000 ? (v % 1000 === 0 ? v / 1000 : f1(v / 1000)) + "k" : String(v);
const MULT = { 2: "doubled", 3: "tripled", 4: "grew fourfold", 5: "grew fivefold", 6: "grew sixfold", 7: "grew sevenfold", 8: "grew eightfold", 9: "grew ninefold", 10: "grew tenfold" };

// tooltip
const tip = $("#tip");
function showTip(html, ev) {
  tip.innerHTML = html; tip.hidden = false;
  const b = tip.getBoundingClientRect(), pad = 14;
  let x = ev.clientX + pad, y = ev.clientY + pad;
  if (x + b.width > innerWidth - 8) x = ev.clientX - b.width - pad;
  if (y + b.height > innerHeight - 8) y = ev.clientY - b.height - pad;
  tip.style.left = Math.max(8, x) + "px"; tip.style.top = Math.max(8, y) + "px";
}
const hideTip = () => { tip.hidden = true; };
function bindTips(root) {
  root.querySelectorAll("[data-tip]").forEach((n) => {
    n.addEventListener("pointermove", (e) => showTip(n.getAttribute("data-tip"), e));
    n.addEventListener("pointerleave", hideTip);
  });
}

let D; // the dataset
let YEARS, LAST_Y, PARTIAL;
const NAME = (iso) => (D.names && D.names[iso]) || iso;

// ------------------------------------------------------------------ TIMELINE (年)
function renderTimeline() {
  const Y = D.yearly, y0 = YEARS[0];
  const full = YEARS.filter((y) => !(PARTIAL && y === LAST_Y));
  const yF = full[full.length - 1];            // last complete year (2025)
  const yB = full[full.length - 2];            // the year before (2024)
  const k = (y) => Y[y];
  const mult = Math.round(k(yF).kg / k(y0).kg);
  const harvestDrop = 1 - k(yF).tencha_t / k(yB).tencha_t;
  const priceRatio = k(LAST_Y).price / k(yB).price;

  $("#tl-eyebrow").textContent = `年 · THE SHORTAGE · ${mLabel(D.meta.first).toUpperCase()} – ${mLabel(D.meta.last).toUpperCase()}`;
  $("#tl-h1").textContent = `Exports ${MULT[mult] || "grew " + mult + "×"}. ${harvestDrop > 0.05 ? "Then the harvest fell short." : "Then prices took off."}`;
  const dropWords = harvestDrop > 0.22 && harvestDrop < 0.29 ? "by a quarter" : `by ${f0(harvestDrop * 100)}%`;
  $("#tl-lede").textContent = `Japan shipped ${tons(k(y0).kg).replace(" t", " tonnes")} of powdered tea in ${y0} and ${tons(k(yF).kg).replace(" t", " tonnes")} in ${yF}. ` +
    (harvestDrop > 0.05 ? `In ${yF} the tencha harvest dropped ${dropWords}, and ` : "Since then ") +
    `the price buyers pay has ${priceRatio >= 2 ? "more than doubled" : "risen " + f0((priceRatio - 1) * 100) + "%"} since ${yB}.`;

  const aucLast = k(LAST_Y).auction, aucB = k(yB).auction;
  const kpis = [
    [`Powdered exports, ${yF}`, tons(k(yF).kg), `${pct((k(yF).kg / k(yB).kg - 1) * 100)} on ${yB}`, "var(--accent)"],
    [`Avg export price, ${LAST_Y}${PARTIAL ? " YTD" : ""}`, usd(k(LAST_Y).price) + "/kg", `${pct((priceRatio - 1) * 100)} on ${yB} (${usd(k(yB).price)})`, "var(--amber)"],
    [`Tencha auction, ${LAST_Y} avg`, yen(aucLast) + "/kg", `${f1(aucLast / aucB)}× the ${yB} average`, "var(--amber)"],
    [`Tencha production, ${yF}`, f0(k(yF).tencha_t) + " t", `${pct(-harvestDrop * 100)} on ${yB}`, harvestDrop > 0 ? "var(--sakura)" : "var(--accent)"],
  ];
  $("#tl-kpis").innerHTML = kpis.map(([a, b, c, col]) => `<div class="kpi"><span class="k">${a}</span><span class="v">${b}</span><span class="d" style="color:${col}">${c}</span></div>`).join("");
  $("#tl-chart-h").textContent = `Volume kept rising. Price waited until ${YEARS.find((y) => y > y0 && k(y).price / k(y - 1).price > 1.3) || yF}.`;

  comboChart($("#tl-combo"));
  auctionChart($("#tl-auction"));
  productionChart($("#tl-prod"));

  // How it unfolded
  const fx = (y) => k(y).fx;
  const cut1 = Math.min(2019, yB - 1), cut2 = Math.min(2023, yB - 1);
  const p1 = (k(cut1).price / k(y0).price - 1) * 100;
  const prevT = k(yB - 1) ? k(yB - 1).tencha_t : null;
  const steps = [
    [`${y0}–${String(cut1).slice(2)}`, "Steady climb", `Exports rise ${f0((k(cut1).kg / k(y0).kg - 1) * 100)}% in ${cut1 - y0} years. ${Math.abs(p1) < 25 ? "Price per kilo barely moves." : "Price per kilo moves " + pct(p1) + "."}`, "var(--accent)"],
    [`${cut1 + 1}–${String(cut2).slice(2)}`, "Latte boom", `Volume ${k(cut2).kg / k(cut1).kg >= 2 ? "more than doubles" : "grows " + f0((k(cut2).kg / k(cut1).kg - 1) * 100) + "%"}, to ${tons(k(cut2).kg)}. The yen weakens from ¥${f0(fx(cut1 + 1))} to ¥${f0(fx(cut2))} per dollar.`, "var(--accent)"],
    [`${yB}`, "Record year", `${tons(k(yB).kg)} shipped${prevT && k(yB).tencha_t > prevT ? ` and record leaf output of ${f0(k(yB).tencha_t)} t` : ""}. Auction prices start to lift.`, "var(--accent)"],
    [`${yF}`, "Short harvest", `Tencha output falls ${f0(harvestDrop * 100)}%. Auction price rises ${f1(k(yF).auction / aucB)}×. Small buyers get rationed volumes.`, "var(--sakura)"],
  ];
  if (PARTIAL) steps.push([`${LAST_Y}`, "Still climbing", `Leaf supply ${k(LAST_Y).tencha_t > k(yF).tencha_t ? "recovers" : "stays short"}, yet auctions average ${yen(aucLast)}/kg, ${pct((aucLast / k(yF).auction - 1) * 100)} on ${yF}.`, "var(--amber)"]);
  $("#tl-story").innerHTML = steps.map(([w, h, p, c]) => `<div><span class="when" style="color:${c}">${w}</span><h4>${h}</h4><p>${p}</p></div>`).join("");
  $("#foot-right").textContent = `Updated through ${mLabel(D.meta.last)}`;
}

function comboChart(el) {
  const Y = D.yearly, W = 1100, H = 330, L = 40, R = 1060, T = 30, B = 290;
  const n = YEARS.length, bw = Math.min(40, ((R - L) / n) * 0.42);
  const cx = (i) => L + 30 + i * ((R - L - 60) / (n - 1));
  const kgMax = niceMax(Math.max(...YEARS.map((y) => Y[y].kg / 1000)), 3);
  const pMax = niceMax(Math.max(...YEARS.map((y) => Y[y].price)), 4);
  const yk = lin(0, kgMax.max, B, T), yp = lin(0, pMax.max, B, T);
  let s = `<svg viewBox="0 0 ${W} ${H + 36}" role="img" aria-label="Yearly powdered tea exports in tonnes with average price per kilo">`;
  for (let v = 0; v <= kgMax.max + 1e-9; v += kgMax.step) {
    const y = yk(v);
    s += `<line x1="${L}" x2="${R}" y1="${y}" y2="${y}" stroke="${v === 0 ? "var(--line-2)" : "var(--grid)"}"/>`;
    s += `<text class="ax" x="${L - 6}" y="${y + 4}" text-anchor="end">${v === 0 ? 0 : short(v) + " t"}</text>`;
  }
  for (let v = pMax.step; v <= pMax.max + 1e-9; v += pMax.step) s += `<text class="ax-amber" x="${R + 6}" y="${yp(v) + 4}">$${f0(v)}</text>`;
  // shortage band: from the first year whose price jumped
  const jumpI = YEARS.findIndex((y, i) => i > 0 && Y[y].price / Y[YEARS[i - 1]].price > 1.3);
  if (jumpI > 0) {
    const x0 = cx(jumpI) - bw / 2 - 12;
    s += `<rect x="${x0}" y="${T - 10}" width="${R + 14 - x0}" height="${B - T + 10}" fill="var(--sakura)" fill-opacity="0.06"/>`;
    s += `<text x="${x0 + 6}" y="${T - 14}" font-family="var(--f-body)" font-size="12" fill="var(--sakura)">Heatwave · short harvest</text>`;
  }
  YEARS.forEach((y, i) => {
    const v = Y[y].kg / 1000, x = cx(i) - bw / 2, top = yk(v);
    const partial = PARTIAL && y === LAST_Y;
    const fill = i >= jumpI && jumpI > 0 ? "var(--g4)" : i === jumpI - 1 ? "var(--g3)" : "var(--g2)";
    s += partial
      ? `<rect x="${x}" y="${top}" width="${bw}" height="${B - top}" fill="var(--g4)" fill-opacity="0.45" stroke="var(--g4)" stroke-dasharray="4 3"/>`
      : `<rect x="${x}" y="${top}" width="${bw}" height="${B - top}" fill="${fill}"/>`;
  });
  const pts = YEARS.map((y, i) => `${cx(i)},${yp(Y[y].price)}`).join(" ");
  s += `<polyline points="${pts}" fill="none" stroke="var(--amber)" stroke-width="2.5" stroke-linejoin="round"/>`;
  YEARS.forEach((y, i) => { if (i >= jumpI - 1 && i < n - 1) s += `<circle cx="${cx(i)}" cy="${yp(Y[y].price)}" r="3.5" fill="var(--bg)" stroke="var(--amber)" stroke-width="2"/>`; });
  const li = n - 1;
  s += `<circle cx="${cx(li)}" cy="${yp(Y[LAST_Y].price)}" r="6" fill="var(--amber)"/>`;
  s += `<text x="${cx(li) - 10}" y="${yp(Y[LAST_Y].price) - 12}" text-anchor="end" font-family="var(--f-mono)" font-size="13" font-weight="500" fill="var(--amber)">$${f1(Y[LAST_Y].price)}</text>`;
  const peak = YEARS.reduce((a, y) => (y !== LAST_Y || !PARTIAL) && Y[y].kg > Y[a].kg ? y : a, YEARS[0]);
  const pi = YEARS.indexOf(peak);
  s += `<text x="${cx(pi)}" y="${yk(Y[peak].kg / 1000) - 10}" text-anchor="middle" font-family="var(--f-mono)" font-size="12" fill="var(--g5)">${f0(Y[peak].kg / 1000)} t</text>`;
  YEARS.forEach((y, i) => {
    s += `<text class="yr" x="${cx(i)}" y="${B + 22}" text-anchor="middle"${y === peak ? ' style="fill:var(--ink)"' : ""}>${y}</text>`;
    if (PARTIAL && y === LAST_Y) s += `<text class="ax" x="${cx(i)}" y="${B + 36}" text-anchor="middle" font-size="10">${MONTHS[0]}–${MONTHS[+D.meta.last.slice(5, 7) - 1]}</text>`;
    const prev = Y[y - 1];
    const t = `<b>${y}${PARTIAL && y === LAST_Y ? " (to " + MONTHS[+D.meta.last.slice(5, 7) - 1] + ")" : ""}</b><br><span class="mono">${tons(Y[y].kg)}</span> exported<br><span class="mono">${usd(Y[y].price)}/kg</span> average${prev ? `<br>${pct((Y[y].price / prev.price - 1) * 100)} price on ${y - 1}` : ""}`;
    s += `<rect class="hit" x="${cx(i) - (R - L) / n / 2}" y="${T - 10}" width="${(R - L) / n}" height="${B - T + 10}" data-tip="${esc(t)}"/>`;
  });
  el.innerHTML = s + "</svg>";
  bindTips(el);
}

function smallAxes(W, H, L, R, T, B, max, step, years, x, labelFmt) {
  let s = "";
  for (let v = 0; v <= max + 1e-9; v += step) {
    const y = lin(0, max, B, T)(v);
    s += `<line x1="${L}" x2="${R}" y1="${y}" y2="${y}" stroke="${v === 0 ? "var(--line-2)" : "var(--grid)"}"/>`;
    s += `<text class="ax" x="${L - 6}" y="${y + 4}" text-anchor="end">${labelFmt(v)}</text>`;
  }
  years.forEach((y, i) => { if (i % 5 === 0 || i === years.length - 1) s += `<text class="ax" x="${x(i)}" y="${B + 20}" text-anchor="middle">${y}</text>`; });
  return s;
}

function auctionChart(el) {
  const Y = D.yearly, W = 540, H = 200, L = 44, R = 510, T = 24, B = 170;
  const vals = YEARS.map((y) => Y[y].auction);
  const m = niceMax(Math.max(...vals), 3), yv = lin(0, m.max, B, T);
  const x = (i) => L + 4 + i * ((R - L - 8) / (YEARS.length - 1));
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Yearly average tencha auction price in yen per kilo">`;
  s += smallAxes(W, H, L, R, T, B, m.max, m.step, YEARS, x, (v) => (v === 0 ? "0" : short(v)));
  const pts = vals.map((v, i) => `${x(i)},${yv(v)}`);
  s += `<path d="M${x(0)},${B} L${pts.join(" L")} L${x(vals.length - 1)},${B} Z" fill="var(--amber)" fill-opacity="0.14"/>`;
  s += `<polyline points="${pts.join(" ")}" fill="none" stroke="var(--amber)" stroke-width="2.5" stroke-linejoin="round"/>`;
  const li = vals.length - 1;
  s += `<circle cx="${x(li)}" cy="${yv(vals[li])}" r="5" fill="var(--amber)"/>`;
  s += `<text x="${x(li) - 10}" y="${yv(vals[li]) - 8}" text-anchor="end" font-family="var(--f-mono)" font-size="12" fill="var(--amber)">${yen(vals[li])}</text>`;
  YEARS.forEach((y, i) => { s += `<rect class="hit" x="${x(i) - 18}" y="${T}" width="36" height="${B - T}" data-tip="${esc(`<b>${y}</b><br><span class="mono">${yen(vals[i])}/kg</span>`)}"/>`; });
  el.innerHTML = s + "</svg>";
  bindTips(el);
}

function productionChart(el) {
  const Y = D.yearly, W = 540, H = 200, L = 44, R = 520, T = 20, B = 170;
  const vals = YEARS.map((y) => Y[y].tencha_t);
  const m = niceMax(Math.max(...vals), 2), yv = lin(0, m.max, B, T);
  const x = (i) => L + 14 + i * ((R - L - 28) / (YEARS.length - 1));
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Yearly tencha production in tonnes">`;
  s += smallAxes(W, H, L, R, T, B, m.max, m.step, YEARS, x, (v) => (v === 0 ? "0" : short(v)));
  vals.forEach((v, i) => {
    const y = YEARS[i], partial = PARTIAL && y === LAST_Y, drop = i > 0 && v / vals[i - 1] - 1;
    const isDrop = !partial && drop !== false && drop <= -0.1;
    const top = yv(v);
    s += partial
      ? `<rect x="${x(i) - 12}" y="${top}" width="24" height="${B - top}" fill="var(--g3)" fill-opacity="0.45" stroke="var(--g4)" stroke-dasharray="4 3"/>`
      : `<rect x="${x(i) - 12}" y="${top}" width="24" height="${B - top}" fill="${isDrop ? "var(--sakura)" : "var(--g2)"}"/>`;
    if (isDrop) s += `<text x="${x(i)}" y="${top - 8}" text-anchor="middle" font-family="var(--f-mono)" font-size="11" fill="var(--sakura)">${pct(drop * 100)}</text>`;
    s += `<rect class="hit" x="${x(i) - 18}" y="${T}" width="36" height="${B - T}" data-tip="${esc(`<b>${y}${partial ? " (auctions to " + MONTHS[+D.meta.last.slice(5, 7) - 1] + ")" : ""}</b><br><span class="mono">${f0(v)} t</span> sold at auction`)}"/>`;
  });
  el.innerHTML = s + "</svg>";
  bindTips(el);
}

// ------------------------------------------------------------------ PRICE ATLAS (価)
// [iso, column, row] on a 19 x 11 grid, roughly where each country sits on the map
const POS = [["CAN",1,1],["USA",1,2],["MEX",1,3],["CRI",2,4],["PAN",3,4],["COL",3,5],["PER",3,6],["BRA",4,6],["CHL",3,7],["ARG",4,7],["URY",5,7],
  ["ISL",5,0],["NOR",7,0],["SWE",8,0],["FIN",10,0],["IRL",6,1],["GBR",7,1],["DNK",8,1],["EST",10,1],["NLD",7,2],["DEU",8,2],["POL",9,2],["LTU",10,2],
  ["BEL",6,3],["LUX",7,3],["CZE",8,3],["SVK",9,3],["FRA",6,4],["CHE",7,4],["AUT",8,4],["HUN",9,4],["ROU",10,4],["PRT",5,5],["ESP",6,5],["ITA",7,5],["SVN",8,5],["HRV",9,5],["BGR",10,5],["TUR",11,5],["GRC",9,6],
  ["MAR",5,7],["NGA",7,8],["EGY",9,7],["KEN",9,8],["ZAF",8,9],["ISR",10,6],["JOR",11,6],["KWT",12,6],["SAU",11,7],["BHR",12,7],["QAT",13,7],["ARE",13,8],["OMN",12,8],
  ["PAK",14,5],["IND",14,6],["BGD",15,6],["LKA",14,7],["MNG",16,1],["CHN",16,2],["KOR",17,2],["HKG",16,3],["TWN",17,3],["MMR",15,4],["THA",16,4],["VNM",17,4],["KHM",16,5],["PHL",18,5],["MYS",16,6],["SGP",16,7],["IDN",17,7],["AUS",17,9],["NZL",18,10],
  ["JPN",18,2]];
const PERIOD_KEYS = ["2015–19", "2020–24", "2025–26"];
const BINS = [0.86, 0.96, 1.065, 1.18];       // price relative to the world median
const FILLS = ["var(--g1)", "var(--g2)", "var(--g3)", "var(--g4)", "var(--g5)"];
const atlas = Object.assign({ key: "2025–26", sel: "KOR" }, store.get("atlas") || {});
const keyYears = (key) => PERIOD_KEYS.includes(key) ? YEARS.filter((y) => y >= +key.slice(0, 4) && y <= 2000 + +key.slice(5, 7)) : [+key];
const prevKey = (key) => PERIOD_KEYS.includes(key) ? PERIOD_KEYS[PERIOD_KEYS.indexOf(key) - 1] || null : (D.atlas[String(+key - 1)] ? String(+key - 1) : null);
const keyLabel = (key) => PERIOD_KEYS.includes(key) ? key : (PARTIAL && +key === LAST_Y ? key + " (to " + MONTHS[+D.meta.last.slice(5, 7) - 1] + ")" : key);
const binOf = (ratio) => BINS.filter((b) => ratio >= b).length;

function renderAtlas() {
  if (!D.atlas[atlas.key]) atlas.key = "2025–26";
  const key = atlas.key, A = D.atlas[key], wm = D.world[key];
  if (!A[atlas.sel]) atlas.sel = Object.keys(A).sort((a, b) => A[b][0] - A[a][0])[0];

  // period picker
  const years = YEARS.map(String);
  $("#at-periods").innerHTML = PERIOD_KEYS.map((k) => `<button type="button" class="chip" data-k="${k}" aria-pressed="${k === key}">${k}</button>`).join("") +
    `<select class="chip${years.includes(key) ? " on" : ""}" id="at-year" aria-label="Single year"><option value="">Single year…</option>${years.map((y) => `<option value="${y}"${y === key ? " selected" : ""}>${keyLabel(y)}</option>`).join("")}</select>`;

  // tile map
  let html = "";
  POS.forEach(([iso, c, r]) => {
    const pos = `grid-column:${c + 1};grid-row:${r + 1}`;
    if (iso === "JPN") { html += `<div class="tile origin" style="${pos}" title="Japan, origin of every shipment"><span class="iso">JPN</span><span class="val">origin</span></div>`; return; }
    const d = A[iso];
    if (!d) { html += `<div class="tile none" style="${pos}" title="${esc(NAME(iso))}: no shipments in ${esc(keyLabel(key))}"><span class="iso">${iso}</span><span class="val">–</span></div>`; return; }
    const ratio = d[0] / wm, b = binOf(ratio);
    const cls = ["tile", b >= 3 ? "dark" : "", ratio >= 1.25 ? "ring" : "", iso === atlas.sel ? "sel" : ""].join(" ");
    const t = `<b>${esc(NAME(iso))}</b><br><span class="mono">${usd(d[0])}/kg</span> median · ${pct((ratio - 1) * 100)} vs world<br><span class="mono">${tons(d[1])}</span> shipped`;
    html += `<button type="button" class="${cls}" style="${pos};background:${FILLS[b]}" data-iso="${iso}" data-tip="${esc(t)}" aria-label="${esc(NAME(iso))}, ${usd(d[0])} per kilo"><span class="iso">${iso}</span><span class="val">${f0(d[0])}</span></button>`;
  });
  html += `<div class="map-note"><span class="t">World median</span><span class="v">${usd(wm)}/kg</span><span>${esc(keyLabel(key))}</span></div>`;
  const map = $("#at-map");
  map.innerHTML = html;
  bindTips(map);

  const edges = [0, ...BINS.map((b) => b * wm)];
  const lbl = (i) => i === 0 ? `under ${f0(edges[1])}` : i === 4 ? `${f0(edges[4])}+` : `${f0(edges[i])}–${f0(edges[i + 1])}`;
  $("#at-legend").innerHTML = `<span class="mono">USD/kg</span>` + FILLS.map((f, i) => `<span><i class="sq" style="background:${f}"></i>${lbl(i)}</span>`).join("") +
    `<span><i class="sq" style="background:var(--panel);box-shadow:inset 0 0 0 2px var(--sakura)"></i>≥ 25% above median</span><span><i class="sq" style="background:var(--bg);box-shadow:inset 0 0 0 2px var(--ink)"></i>Japan (origin)</span>`;

  renderAtlasSide();

  // rankings
  const rows = Object.entries(A).map(([iso, d]) => ({ iso, p: d[0] })).sort((a, b) => b.p - a.p);
  const scale = niceMax(rows[0].p, 4).max;
  const row = (r, hot) => {
    const over = r.p / wm >= 1.25;
    return `<div class="brow"><button type="button" class="nm" data-iso="${r.iso}">${esc(NAME(r.iso))}</button><div class="track"><div class="fill" style="width:${(r.p / scale) * 100}%;background:${hot ? (over ? "var(--sakura)" : "var(--g5)") : "var(--g2)"}"></div><div class="tick" style="left:${(wm / scale) * 100}%"></div></div><span class="val">${usd(r.p)}</span></div>`;
  };
  $("#at-top").innerHTML = rows.slice(0, 8).map((r) => row(r, true)).join("");
  $("#at-bottom").innerHTML = rows.slice(-8).reverse().map((r) => row(r, false)).join("");
  $("#at-rank-note").textContent = `Grey tick = world median (${usd(wm)}). Bars run from $0 to $${f0(scale)}.`;
  $("#foot-right").textContent = "Export rows · is_powdered · median unit_price_usd_per_kg";
}

function renderAtlasSide() {
  const key = atlas.key, iso = atlas.sel, d = D.atlas[key][iso], wm = D.world[key];
  const pk = prevKey(key), pd = pk && D.atlas[pk][iso];
  const ratio = d[0] / wm;
  const ys = keyYears(key);
  const flagged = anomsAll.filter((a) => a.country === iso && ys.includes(a.y) && !a.mw);
  const byFlag = {}; flagged.forEach((a) => { byFlag[a.flag] = (byFlag[a.flag] || 0) + 1; });
  const top = Object.entries(byFlag).sort((a, b) => b[1] - a[1])[0];
  // sparkline: yearly medians, country vs world
  const W = 360, H = 124, L = 10, R = 350, T = 10, B = 104;
  const cs = YEARS.map((y) => D.atlas[y] && D.atlas[y][iso] ? D.atlas[y][iso][0] : null);
  const ws = YEARS.map((y) => D.world[y]);
  const mx = niceMax(Math.max(...cs.filter((v) => v != null), ...ws), 2).max;
  const x = (i) => L + (i * (R - L)) / (YEARS.length - 1), yv = lin(0, mx, B, T);
  const line = (arr) => arr.map((v, i) => v == null ? null : `${x(i)},${yv(v)}`).filter(Boolean).join(" ");
  const hot = ratio >= 1.25, col = hot ? "var(--sakura)" : "var(--g5)";
  const li = cs.length - 1 - [...cs].reverse().findIndex((v) => v != null);
  const ksel = keyYears(key).map((y) => YEARS.indexOf(y));
  const band = `<rect x="${x(ksel[0]) - 6}" y="${T - 6}" width="${x(ksel[ksel.length - 1]) - x(ksel[0]) + 12}" height="${B - T + 6}" fill="var(--ink)" fill-opacity="0.04"/>`;
  const spark = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(NAME(iso))} median price by year against the world median">${band}
    <line x1="${L}" x2="${R}" y1="${B}" y2="${B}" stroke="var(--line-2)"/>
    <polyline points="${line(ws)}" fill="none" stroke="var(--ink-5)" stroke-width="1.5" stroke-dasharray="4 3"/>
    <polyline points="${line(cs)}" fill="none" stroke="${col}" stroke-width="2.5" stroke-linejoin="round"/>
    ${li >= 0 ? `<circle cx="${x(li)}" cy="${yv(cs[li])}" r="4.5" fill="${col}"/>` : ""}
    <text x="${L}" y="${H - 4}" class="ax" font-size="10">${YEARS[0]}</text><text x="${R}" y="${H - 4}" class="ax" font-size="10" text-anchor="end">${LAST_Y}</text>
    <text x="${R}" y="${yv(ws[ws.length - 1]) + 16}" text-anchor="end" class="ax" font-size="10">world</text></svg>`;
  const prevRatio = pd ? pd[0] / D.world[pk] : null;
  let note;
  if (prevRatio == null) note = `${NAME(iso)} paid ${ratio >= 1 ? f0((ratio - 1) * 100) + "% more" : f0((1 - ratio) * 100) + "% less"} than the world median in ${keyLabel(key)}.`;
  else if ((prevRatio < 1) !== (ratio < 1)) note = `${NAME(iso)} paid ${prevRatio < 1 ? "less" : "more"} than the world median in ${keyLabel(pk)}, then moved ${ratio >= 1 ? "above" : "below"} it in ${keyLabel(key)}.`;
  else note = `${NAME(iso)} has stayed ${ratio >= 1 ? "above" : "below"} the world median: ${pct((prevRatio - 1) * 100)} in ${keyLabel(pk)}, ${pct((ratio - 1) * 100)} in ${keyLabel(key)}.`;
  $("#at-side").innerHTML = `
    <div class="side-top"><span class="label">SELECTED · ${esc((D.region[iso] || "").toUpperCase())}</span>${top ? `<span class="mono small sakura">${FLAG_LABEL[D.meta.flags[top[0]]]} × ${top[1]}</span>` : ""}</div>
    <h2>${esc(NAME(iso))}</h2>
    <div class="facts">
      <div><span class="k">Median, ${esc(keyLabel(key))}</span><span class="v">${usd(d[0])}</span></div>
      <div><span class="k">vs world</span><span class="v" style="color:${hot ? "var(--sakura)" : ratio >= 1 ? "var(--g5)" : "var(--ink)"}">${pct((ratio - 1) * 100)}</span></div>
      <div><span class="k">Median, ${pk ? esc(keyLabel(pk)) : "earlier"}</span><span class="v s">${pd ? usd(pd[0]) : "–"}</span></div>
      <div><span class="k">Shipped, ${esc(keyLabel(key))}</span><span class="v s">${tons(d[1])}</span></div>
    </div>
    ${spark}
    <p>${esc(note)}</p>
    ${flagged.length ? `<button type="button" class="link" id="at-to-anoms">View ${esc(NAME(iso))}'s ${flagged.length} flagged shipment${flagged.length > 1 ? "s" : ""} →</button>` : `<span class="muted small">No flagged shipments in ${esc(keyLabel(key))}.</span>`}`;
  const b = $("#at-to-anoms");
  if (b) b.onclick = () => { an.country = iso; an.year = ys.length === 1 ? String(ys[0]) : "all"; an.type = "all"; an.page = 0; an.sel = 0; go("anomalies"); };
}

function bindAtlas() {
  $("#at-periods").addEventListener("click", (e) => { const b = e.target.closest("button[data-k]"); if (!b) return; atlas.key = b.dataset.k; store.set("atlas", atlas); renderAtlas(); });
  $("#at-periods").addEventListener("change", (e) => { if (e.target.id === "at-year" && e.target.value) { atlas.key = e.target.value; store.set("atlas", atlas); renderAtlas(); } });
  const pick = (e) => { const b = e.target.closest("[data-iso]"); if (!b) return; atlas.sel = b.dataset.iso; store.set("atlas", atlas); renderAtlas(); };
  $("#at-map").addEventListener("click", pick);
  $("#at-top").addEventListener("click", (e) => { pick(e); $("#at-side").scrollIntoView({ block: "nearest", behavior: "smooth" }); });
  $("#at-bottom").addEventListener("click", (e) => { pick(e); $("#at-side").scrollIntoView({ block: "nearest", behavior: "smooth" }); });
}

// ------------------------------------------------------------------ ANOMALIES (異)
const FLAG_LABEL = { price_high: "Price high", price_low: "Price low", price_spike: "Price spike", mirror_gap: "Mirror gap" };
const PRODUCT = ["Packed powder", "Bulk powder", "Packed leaf", "Bulk leaf", "Tencha leaf"];
const PAGE = 12;
const an = { type: "all", adjust: true, year: "all", country: "all", page: 0, sel: 0 };
let anomsAll = [];

function prepAnoms() {
  anomsAll = D.anoms.map((r) => {
    const a = { period: r[0], rep: r[1], par: r[2], flow: r[3], hs: r[4], kg: r[5], usd: r[6], price: r[7], peer: r[8], yoy: r[9], myoy: r[10], z: r[11], gap: r[12], mirror: r[13], flag: r[14], sev: r[15], mw: !!r[16], pref: r[17] };
    a.y = +a.period.slice(0, 4);
    a.country = a.flow === 2 ? null : a.rep === "JPN" ? a.par : a.rep;
    a.f = D.meta.flags[a.flag];
    return a;
  });
}
function routeOf(a) {
  if (a.flow === 2) return `${a.pref} auction`;
  if (a.flow === 0) return `JPN → ${a.par}`;
  return `${a.rep} ← ${a.par}`;
}
function titleOf(a) {
  const p = PRODUCT[a.hs].toLowerCase();
  if (a.flow === 2) return `${a.pref}, tencha auction`;
  if (a.flow === 0) return `Japan → ${NAME(a.par)}, ${p}`;
  return `${NAME(a.par)} → ${NAME(a.rep)}, ${p}`;
}
function reasonOf(a) {
  const prod = PRODUCT[a.hs].toLowerCase();
  if (a.f === "mirror_gap") {
    const who = NAME(a.country);
    return a.gap >= 0 ? `${who} customs recorded ${f1(1 + a.gap / 100)}× what Japan says it shipped.` : `${who} recorded ${f0(-a.gap)}% less than Japan says it shipped.`;
  }
  if (a.f === "price_spike") return `${a.yoy >= 0 ? "Up" : "Down"} ${f0(Math.abs(a.yoy))}% on ${MONTHS[+a.period.slice(5, 7) - 1]} ${a.y - 1}, while comparable shipments moved ${pct(a.myoy || 0)}.`;
  const r = a.price / a.peer;
  if (a.f === "price_high") return `${f1(r)}× the peer median for ${prod} that month.`;
  return `About 1/${f0(1 / r)} of the peer median for ${prod} that month.`;
}
function noteOf(a) {
  const who = a.country ? NAME(a.country) : a.pref;
  if (a.f === "mirror_gap") {
    if (a.gap < 0) return `${who} recorded less than Japan shipped. Hubs that re-export tea onward often show this pattern.`;
    const months = anomsAll.filter((b) => b.f === "mirror_gap" && b.country === a.country).length;
    return `A gap of ${pct(a.gap, 1)} is far past the normal +5 to +10% from shipping costs.` + (months >= 6 ? ` ${who} has been flagged in ${months} months, which points to re-labelled or re-routed product.` : "");
  }
  if (a.f === "price_spike") {
    if (a.kg < 500) return "A small shipment. One premium order can move the monthly average a long way.";
    if (a.gap != null && Math.abs(a.gap) < 20) return `Both sides report a similar value (mirror gap ${pct(a.gap, 1)}), so this looks like a real premium order, not a keying error.`;
    return "Check the same month a year earlier too: an unusually low base makes the jump look larger.";
  }
  const r = a.price / a.peer;
  if (a.f === "price_high") {
    if (r >= 8) return `At ${f0(r)}× the peer median, a weight keyed in too low is the likeliest explanation.`;
    if (a.kg < 100) return `Only ${f0(a.kg)} kg. Tiny shipments of premium grades often look extreme on a per-kilo basis.`;
    return "Well beyond the usual range for this product and month.";
  }
  if (r <= 0.15) return "A weight keyed in too high would produce a price this low.";
  if (a.flow === 1 && a.par !== "JPN") return "Cheap imported powder can be blended and resold. Worth tracing against Japan's own export prices.";
  return "A declared value this low can mean under-invoicing, or a lower grade recorded under the matcha code.";
}
function barsOf(a) {
  if (a.f === "mirror_gap") {
    const jp = a.flow === 0 ? a.usd : a.mirror, them = a.flow === 0 ? a.mirror : a.usd;
    if (jp == null || them == null) return [];
    const m = Math.max(jp, them);
    return [["Japan export (FOB)", usd(jp, 0), jp / m], [`${NAME(a.country)} import (CIF)`, usd(them, 0), them / m]];
  }
  if (a.f === "price_spike") {
    const m = Math.max(Math.abs(a.yoy), Math.abs(a.myoy || 0)) || 1;
    return [["Market median, year on year", pct(a.myoy || 0), Math.abs(a.myoy || 0) / m], ["This route, year on year", pct(a.yoy), Math.abs(a.yoy) / m]];
  }
  const m = Math.max(a.price, a.peer);
  const pair = [["Peer median", usd(a.peer), a.peer / m], ["This shipment", usd(a.price), a.price / m]];
  return a.f === "price_low" ? pair.reverse() : pair;
}
const FLAG_COLOR = { mirror_gap: "var(--sakura)", price_spike: "var(--amber)", price_high: "var(--g5)", price_low: "var(--slate-bar)" };

function filteredAnoms(ignoreType) {
  return anomsAll.filter((a) => (!an.adjust || !a.mw) && (an.year === "all" || a.y === +an.year) &&
    (an.country === "all" || a.country === an.country) && (ignoreType || an.type === "all" || a.f === an.type));
}
function renderAnomalies() {
  const base = anomsAll.filter((a) => !an.adjust || !a.mw);
  $("#an-h1").textContent = `${f0(base.length)} shipments look out of place`;
  const pool = filteredAnoms(true);
  const counts = { all: pool.length }; pool.forEach((a) => { counts[a.f] = (counts[a.f] || 0) + 1; });
  $("#an-types").innerHTML = [["all", "All flags"], ["price_spike", "Price spike"], ["price_high", "Price high"], ["mirror_gap", "Mirror gap"], ["price_low", "Price low"]]
    .map(([k, l]) => `<button type="button" class="chip light" data-t="${k}" aria-pressed="${an.type === k}">${l}<span class="n">${f0(counts[k] || 0)}</span></button>`).join("");
  $("#an-adjust").setAttribute("aria-pressed", an.adjust);
  $("#an-year").value = an.year; $("#an-country").value = an.country;

  const rows = filteredAnoms(false);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  an.page = Math.min(an.page, pages - 1);
  const start = an.page * PAGE, slice = rows.slice(start, start + PAGE);
  if (an.sel >= slice.length) an.sel = 0;
  $("#an-rows").innerHTML = slice.length ? slice.map((a, i) => `
    <tr class="${i === an.sel ? "on" : ""}" data-i="${i}" tabindex="0" style="${i === an.sel ? `box-shadow:inset 3px 0 0 ${FLAG_COLOR[a.f]}` : ""}">
      <td><span class="flag ${a.f}">${FLAG_LABEL[a.f]}</span></td>
      <td class="m">${a.period}</td>
      <td class="rt">${esc(routeOf(a))}</td>
      <td class="pr">${PRODUCT[a.hs]}</td>
      <td class="r num">${usd(a.price, 2)}</td>
      <td class="why">${esc(reasonOf(a))}</td>
    </tr>`).join("") : `<tr class="empty"><td colspan="6">No flagged shipments match these filters. Try another year or country.</td></tr>`;
  $("#an-range").textContent = rows.length ? `Strongest first · ${f0(start + 1)}–${f0(start + slice.length)} of ${f0(rows.length)}` : "0 shipments";
  $("#an-prev").disabled = an.page === 0; $("#an-next").disabled = an.page >= pages - 1;

  const a = slice[an.sel];
  const side = $("#an-side");
  if (!a) { side.innerHTML = `<span class="label">SELECTED ROW</span><p>Pick a row to see why it was flagged.</p>`; }
  else {
    const facts = [["mirror_gap_pct", a.gap == null ? null : pct(a.gap, 1)], ["price_robust_z", a.z == null ? null : (a.z < 0 ? "−" : "") + Math.abs(a.z).toFixed(2)], ["unit_price_yoy_pct", a.yoy == null ? null : pct(a.yoy, 1)], ["severity", a.sev.toFixed(2)]].filter((f) => f[1] != null);
    side.innerHTML = `
      <span class="label">SELECTED ROW</span>
      <h2 style="font-size:26px;line-height:1.25">${esc(titleOf(a))}</h2>
      <span class="mono small" style="color:var(--ink-2)">${mLabel(a.period)} · ${D.meta.hs[a.hs]}${a.kg != null ? " · " + f0(a.kg) + " kg" : ""}</span>
      <div class="detail-bars">${barsOf(a).map(([l, v, w], i, arr) => `<div><div class="row"><span>${esc(l)}</span><span>${v}</span></div><div class="track"><div class="fill" style="width:${Math.max(1.5, w * 100)}%;background:${i === arr.length - 1 ? FLAG_COLOR[a.f] : "var(--g3)"}"></div></div></div>`).join("")}</div>
      <p style="color:var(--ink-soft)">${esc(noteOf(a))}</p>
      <div class="factlist">${facts.map(([k, v]) => `<div><span>${k}</span><span>${v}</span></div>`).join("")}</div>`;
  }

  // mismatch panel
  const gaps = Object.entries(D.gaps).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).slice(0, 9).sort((x, y) => y[1] - x[1]);
  const gmin = Math.min(0, ...gaps.map((g) => g[1])), gmax = Math.max(0, ...gaps.map((g) => g[1]));
  const span = gmax - gmin || 1, z = (-gmin / span) * 100;
  $("#an-gaps").innerHTML = gaps.map(([c, v]) => {
    const w = (Math.abs(v) / span) * 100;
    return `<div class="brow"><button type="button" class="nm" data-c="${c}">${esc(NAME(c))}</button><div class="track open"><div class="zero" style="left:${z}%"></div><div class="fill" style="left:${v >= 0 ? z : z - w}%;width:${w}%;background:${v >= 0 ? "var(--sakura)" : "var(--slate-bar)"}"></div></div><span class="val">${pct(v)}</span></div>`;
  }).join("");
  // origin panel
  const org = Object.entries(D.origins).sort((x, y) => y[1] - x[1]);
  const om = niceMax(org[0][1], 2).max;
  $("#an-origins").innerHTML = org.map(([o, v]) => `<div class="brow"><span class="nm">${esc(NAME(o))}</span><div class="track"><div class="fill" style="width:${(v / om) * 100}%;background:${o === "JPN" ? "var(--g5)" : "var(--g2)"}"></div></div><span class="val">${usd(v)}</span></div>`).join("");
  if (D.origins.JPN && D.origins.CHN) $("#an-origins-note").textContent = `Japanese powder sells for about ${f0(D.origins.JPN / D.origins.CHN)} times the price of Chinese powder. Labels alone can't tell them apart.`;
  $("#foot-right").textContent = "Thresholds: |z| ≥ 3 · |YoY| ≥ 100% · |gap| ≥ 40%";
}

function bindAnomalies() {
  $("#an-year").innerHTML = `<option value="all">All years</option>` + YEARS.map((y) => `<option value="${y}">${y}</option>`).join("");
  const cs = [...new Set(anomsAll.map((a) => a.country).filter((c) => c && c !== "JPN"))].sort((a, b) => NAME(a).localeCompare(NAME(b)));
  $("#an-country").innerHTML = `<option value="all">All countries</option>` + cs.map((c) => `<option value="${c}">${esc(NAME(c))}</option>`).join("");
  const reset = () => { an.page = 0; an.sel = 0; renderAnomalies(); };
  $("#an-types").addEventListener("click", (e) => { const b = e.target.closest("button[data-t]"); if (!b) return; an.type = b.dataset.t; reset(); });
  $("#an-adjust").addEventListener("click", () => { an.adjust = !an.adjust; reset(); });
  $("#an-year").addEventListener("change", (e) => { an.year = e.target.value; reset(); });
  $("#an-country").addEventListener("change", (e) => { an.country = e.target.value; reset(); });
  $("#an-prev").addEventListener("click", () => { an.page--; an.sel = 0; renderAnomalies(); });
  $("#an-next").addEventListener("click", () => { an.page++; an.sel = 0; renderAnomalies(); });
  const pickRow = (tr) => { if (!tr || tr.dataset.i == null) return; an.sel = +tr.dataset.i; renderAnomalies(); if (innerWidth < 980) $("#an-side").scrollIntoView({ block: "nearest", behavior: "smooth" }); };
  $("#an-rows").addEventListener("click", (e) => pickRow(e.target.closest("tr")));
  $("#an-rows").addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pickRow(e.target.closest("tr")); } });
  $("#an-gaps").addEventListener("click", (e) => { const b = e.target.closest("[data-c]"); if (!b) return; an.country = b.dataset.c; an.type = "mirror_gap"; an.year = "all"; reset(); window.scrollTo({ top: $("#an-types").getBoundingClientRect().top + scrollY - 90, behavior: "smooth" }); });
}

// ------------------------------------------------------------------ PREFECTURES (産)
// [name, column, row] on a 9 x 4 grid, from Kyushu in the south-west to Saitama in the east
const PREF_POS = [["Kagoshima",1,3],["Kyoto",4,0],["Aichi",6,1],["Shizuoka",7,1],["Fukuoka",1,1],["Mie",5,1],["Nara",4,1],["Miyazaki",2,3],["Shiga",5,0],
  ["Kumamoto",1,2],["Gifu",6,0],["Oita",2,2],["Saitama",8,0],["Kochi",4,2],["Nagasaki",0,2]];
const PREF_FILLS = [[100, "var(--tab-on)"], [300, "var(--g2)"], [800, "var(--g3)"], [1200, "var(--g4)"], [Infinity, "var(--g5)"]];
const pf = { year: null };

function renderPrefectures() {
  const P = D.prefs, names = Object.keys(P);
  const full = YEARS.filter((y) => !(PARTIAL && y === LAST_Y));
  const yF = full[full.length - 1], yB = full[full.length - 2];
  if (pf.year == null) pf.year = yF;
  const Y = pf.year;
  const t = (n, y) => (P[n] && P[n][y] ? P[n][y][0] : null);
  const pr = (n, y) => (P[n] && P[n][y] ? P[n][y][1] : null);

  // headline (always about the latest full harvest)
  const kg = t("Kagoshima", yF), ky = t("Kyoto", yF);
  const kyDrop = 1 - ky / t("Kyoto", yB), kgDrop = 1 - kg / t("Kagoshima", yB);
  const topPrice = names.slice().sort((a, b) => pr(b, yF) - pr(a, yF))[0];
  $("#pf-h1").textContent = kg > ky ? `In ${yF}, Kagoshima grew more tencha than Kyoto.` : `Kyoto still leads, but Kagoshima is closing in.`;
  $("#pf-lede").textContent = `Kyoto's harvest ${kyDrop > 0 ? "fell by " + (kyDrop > 0.45 && kyDrop < 0.55 ? "half" : f0(kyDrop * 100) + "%") : "grew " + f0(-kyDrop * 100) + "%"} in ${yF}, while Kagoshima ${kgDrop > 0 ? "lost " + f0(kgDrop * 100) + "%" : "grew " + f0(-kgDrop * 100) + "%"}. ${topPrice} ${topPrice === "Kyoto" ? "still earns" : "earns"} the highest auction price, at ${yen(pr(topPrice, yF))} per kilo.`;
  $("#pf-stats").innerHTML = [[f0(kg) + " t", `Kagoshima, ${yF}`, ""], [f0(ky) + " t", `Kyoto, ${yF}`, ""], [pct(-kyDrop * 100), `Kyoto vs ${yB}`, kyDrop >= 0.2 ? "var(--sakura)" : ""]]
    .map(([v, k, c]) => `<div><span class="v"${c ? ` style="color:${c}"` : ""}>${v}</span><span class="k">${k}</span></div>`).join("");

  // year picker
  const main = [yB, yF].concat(PARTIAL ? [LAST_Y] : []);
  const yl = (y) => PARTIAL && y === LAST_Y ? `${y} (to ${MONTHS[+D.meta.last.slice(5, 7) - 1]})` : String(y);
  const earlier = YEARS.filter((y) => !main.includes(y));
  $("#pf-years").innerHTML = main.map((y) => `<button type="button" class="chip" data-y="${y}" aria-pressed="${y === Y}">${yl(y)}</button>`).join("") +
    `<select class="chip${earlier.includes(Y) ? " on" : ""}" id="pf-earlier" aria-label="Earlier harvests"><option value="">Earlier…</option>${earlier.map((y) => `<option value="${y}"${y === Y ? " selected" : ""}>${y}</option>`).join("")}</select>`;

  // tile map; ring a new leader
  const rank = names.filter((n) => t(n, Y) != null).sort((a, b) => t(b, Y) - t(a, Y));
  const prevRank = names.filter((n) => t(n, Y - 1) != null).sort((a, b) => t(b, Y - 1) - t(a, Y - 1));
  const newLeader = prevRank.length && rank[0] !== prevRank[0] ? rank[0] : null;
  let html = "";
  PREF_POS.forEach(([n, c, r]) => {
    const v = t(n, Y);
    const fill = v == null ? "var(--panel)" : PREF_FILLS.find(([lim]) => v < lim)[1];
    const dark = v != null && v >= 800;
    const tipT = v == null ? `<b>${n}</b><br>No auction sales` : `<b>${n}</b><br><span class="mono">${f0(v)} t</span> · <span class="mono">${yen(pr(n, Y))}/kg</span>${t(n, Y - 1) ? `<br>${pct((v / t(n, Y - 1) - 1) * 100)} on ${Y - 1}` : ""}`;
    html += `<div class="tile${dark ? " dark" : ""}${n === newLeader ? " ring" : ""}" style="grid-column:${c + 1};grid-row:${r + 1};background:${fill}" data-tip="${esc(tipT)}"><span class="nm">${n}</span><span class="t">${v == null ? "–" : f0(v) + " t"}</span></div>`;
  });
  html += `<div class="map-note">Tiles sit roughly where each prefecture is, from Kyushu in the south-west to Saitama in the east.${newLeader ? ` Pink ring: ${newLeader} took the lead from ${prevRank[0]}.` : ""}</div>`;
  const map = $("#pf-map"); map.innerHTML = html; bindTips(map);
  $("#pf-legend").innerHTML = `<span class="mono">tonnes</span>` + PREF_FILLS.map(([lim, f], i) => {
    const lo = i ? PREF_FILLS[i - 1][0] : 0;
    return `<span><i class="sq" style="background:${f};${i === 0 ? "box-shadow:inset 0 0 0 1px var(--line-2)" : ""}"></i>${i === 0 ? "under 100" : lim === Infinity ? f0(lo) + "+" : f0(lo) + "–" + f0(lim)}</span>`;
  }).join("");

  // ranking
  const maxT = niceMax(Math.max(...names.flatMap((n) => YEARS.map((y) => t(n, y) || 0))), 2).max;
  $("#pf-rank").innerHTML = `<div class="side-top"><h3 class="h-m" style="font-size:20px">Ranking, ${yl(Y)}</h3><span class="muted small">vs ${Y - 1}</span></div>` +
    rank.map((n) => {
      const v = t(n, Y), p = t(n, Y - 1), ch = p ? Math.round((v / p - 1) * 100) : null;
      const col = ch == null ? "var(--ink-5)" : ch <= -20 ? "var(--sakura)" : ch >= 0 ? "var(--accent)" : "var(--ink-2)";
      return `<div class="rrow"><span>${n}</span><div class="track"><div class="fill" style="width:${(v / maxT) * 100}%;background:${n === newLeader ? "var(--sakura)" : "var(--g3)"}"></div></div><span class="t">${f0(v)}</span><span class="d" style="color:${col}">${ch == null ? "—" : pct(ch)}</span></div>`;
    }).join("") +
    `<span class="muted small">${PARTIAL && Y === LAST_Y ? `${LAST_Y} covers the April–${MONTHS[+D.meta.last.slice(5, 7) - 1]} auctions. October is still to come.` : `Pink change = a drop of 20% or more on ${Y - 1}.`}</span>`;

  // auction prices
  $("#pf-auc-h").textContent = `Auction price by prefecture, ${yl(Y)}`;
  const byPrice = rank.slice().sort((a, b) => pr(b, Y) - pr(a, Y));
  const pm = niceMax(pr(byPrice[0], Y), 3).max;
  $("#pf-auction").innerHTML = byPrice.map((n) => `<div class="arow"><span>${n}</span><div class="track"><div class="fill" style="width:${(pr(n, Y) / pm) * 100}%;background:var(--amber)"></div></div><span class="t">${yen(pr(n, Y))}</span></div>`).join("");
  $("#foot-right").textContent = "Production rows · auctions Apr–Oct";
}
function bindPrefectures() {
  $("#pf-years").addEventListener("click", (e) => { const b = e.target.closest("button[data-y]"); if (!b) return; pf.year = +b.dataset.y; renderPrefectures(); });
  $("#pf-years").addEventListener("change", (e) => { if (e.target.id === "pf-earlier" && e.target.value) { pf.year = +e.target.value; renderPrefectures(); } });
}

// ------------------------------------------------------------------ routing
const VIEWS = { timeline: renderTimeline, atlas: renderAtlas, anomalies: renderAnomalies, prefectures: renderPrefectures };
let current = null;
function go(v, fromHash) {
  if (!VIEWS[v]) v = "timeline";
  Object.keys(VIEWS).forEach((k) => { $("#v-" + k).hidden = k !== v; });
  $$(".nav a").forEach((a) => a.setAttribute("aria-current", a.dataset.view === v ? "page" : "false"));
  const changed = v !== current; current = v;
  if (!fromHash && location.hash !== "#" + v) { try { history.pushState(null, "", "#" + v); } catch (e) {} }
  hideTip();
  VIEWS[v]();
  if (changed) window.scrollTo({ top: 0 });
}
document.addEventListener("click", (e) => {
  const a = e.target.closest("a[data-view]");
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault(); go(a.dataset.view);
});
window.addEventListener("hashchange", () => go(location.hash.slice(1), true));
window.addEventListener("popstate", () => go(location.hash.slice(1), true));

// ------------------------------------------------------------------ boot
fetch("data/koicha.json")
  .then((r) => { if (!r.ok) throw new Error(r.status + " " + r.statusText); return r.json(); })
  .then((data) => {
    D = data;
    YEARS = D.meta.years; LAST_Y = YEARS[YEARS.length - 1];
    PARTIAL = !D.meta.last.endsWith("-12");
    prepAnoms();
    bindAtlas(); bindAnomalies(); bindPrefectures();
    $("#loading").remove();
    go(location.hash.slice(1), true);
  })
  .catch((err) => {
    $("#loading").innerHTML = `Couldn't load <code>data/koicha.json</code> (${esc(err.message)}). Run <code>python scripts/build.py</code>, then serve the <code>dist</code> folder with <code>python -m http.server -d dist</code>. Opening the file directly from disk blocks the data request.`;
  });
})();
