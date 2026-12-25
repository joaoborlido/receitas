"use strict";
const R = window.RECIPES, BY = Object.fromEntries(R.map(r => [r.id, r]));
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
const norm = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/* ---------- what is kept on this phone ---------- */
const load = (k, d) => { try { return JSON.parse(localStorage.getItem("rec." + k)) ?? d } catch { return d } };
const save = (k, v) => { try { localStorage.setItem("rec." + k, JSON.stringify(v)) } catch { } };
let fav = load("fav", []), cooked = load("cooked", {}), shop = load("shop", []), ticks = load("ticks", {}), timers = load("timers", []);

/* ---------- filters ---------- */
const TYPES = [["chicken", "Chicken"], ["beef", "Beef"], ["pork", "Pork"], ["fish", "Fish"], ["duck", "Duck & turkey"], ["pasta", "Pasta"], ["rice", "Rice"],
["sandwich", "Burgers & sandwiches"], ["potato", "Potatoes"], ["starter", "Starters & sides"], ["bread", "Bread"], ["breakfast", "Breakfast"], ["dessert", "Dessert"], ["technique", "Techniques"], ["ideas", "Meal ideas"]];
const ORDER = TYPES.map(t => t[0]);
const has = (r, g) => r.g.includes(g);
const F = {
  airfryer: ["Air fryer", r => has(r, "airfryer")],
  oven: ["Oven", r => has(r, "oven")],
  noheat: ["No oven or air fryer", r => r.st && !r.g.length],
  slowcooker: ["Slow cooker", r => has(r, "slowcooker")],
  few: ["Up to 8 ingredients", r => r.n > 0 && r.n <= 8],
  nowait: ["No long waits", r => r.st && r.w < 45],
  slow: ["Slow cook or chill", r => r.w >= 45],
  protein: ["High protein", r => r.p],
  tuga: ["Portuguese classics", r => r.c === "cozinha portuguesa"],
  full: ["Has written steps", r => !!r.st],
  fresh: ["Not cooked yet", r => !cooked[r.id]],
};
const GROUPS = [["How you want to cook it", ["airfryer", "oven", "noheat", "slowcooker"], "or"], ["Effort", ["few", "nowait", "slow"], "and"], ["More", ["protein", "tuga", "full", "fresh"], "and"]];
const QUICK = ["nowait", "few", "airfryer", "protein", "tuga"];
let S = { q: "", type: [], f: [], vid: false, ...load("filters", {}) };
S.q = "";
const written = r => r.n > 0 || r.st;

/* The recipes mix Portuguese and English, so searching either word finds both. */
const SYN = `chicken frango pollo poulet|beef vaca bife novilho carne steak|pork porco pernil entrecosto|bacon panceta pancetta|fish peixe|cod bacalhau|salmon salmao|tuna atum|sardines sardinhas sardinha|squid calamari lulas|octopus polvo polpo|turkey peru|duck pato|rice arroz|pasta massa noodles esparguete spaghetti|potato potatoes batata batatas papas patatas|cheese queijo queso|cream natas nata|milk leite leche|egg eggs ovo ovos huevo huevos|butter manteiga mantequilla|onion onions cebola cebolas cebolla|garlic alho ajo|tomato tomatoes tomate tomates|mushroom mushrooms cogumelo cogumelos champignon|pepper pimenta pimento pimentos|bread pao pan broa|apple apples maca macas manzana|lemon limao limon|honey mel miel|sugar acucar azucar|flour farinha harina|chocolate cacau cocoa|cake bolo tarte|cookies cookie bolachas biscoitos|strawberry strawberries morango morangos|yogurt iogurte yoghurt|sausage chourico chorizo linguica salsicha enchidos|ham presunto fiambre|soup sopa|salad salada|spinach espinafres|coffee cafe|cinnamon canela|carrot carrots cenoura cenouras|chickpeas grao garbanzo|oven forno horno|dessert sobremesa`.split("|").map(l => l.split(" "));
const TXT = Object.fromEntries(R.map(r => [r.id, " " + norm([r.t, ...(r.ing || []).flat(2), r.a, r.c, ...r.k.map(k => TYPES.find(t => t[0] === k)?.[1] || "")].join(" ")).replace(/[^a-z0-9]+/g, " ")]));
const terms = q => norm(q).split(/[^a-z0-9]+/).filter(w => w.length > 1 && !["and", "with", "com", "the", "de", "e"].includes(w))
  .map(w => { const g = SYN.filter(l => l.some(x => x === w || (w.length > 3 && x.startsWith(w)))).flat(); return [w, ...g] });
const hit = (r, t) => t.every(alts => alts.some(a => TXT[r.id].includes(" " + a)));
const inTitle = (r, t) => { const n = " " + norm(r.t); return t.filter(alts => alts.some(a => n.includes(" " + a))).length };

function match(s, skipVid) {
  const t = terms(s.q);
  return R.filter(r => (skipVid || s.vid || written(r)) && (!s.type.length || s.type.some(k => r.k.includes(k)))
    && GROUPS.every(([, keys, mode]) => { const on = keys.filter(k => s.f.includes(k)); return !on.length || on[mode === "or" ? "some" : "every"](k => F[k][1](r)) })
    && hit(r, t));
}
/* Mixed order that changes daily, so the same dishes aren't always on top; recipes with full steps come first. */
const day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
const mix = id => { let h = day; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; return (h >>> 0) / 4294967296 };
const MIX = Object.fromEntries(R.map(r => [r.id, mix(r.id)]));
function sorted(l, q) {
  const t = terms(q || "");
  const rank = r => (r.st ? 0 : r.n ? 1 : 2) + (r.i ? 0 : .5) + (/technique|ideas/.test(r.k[0]) ? .7 : 0);
  return l.slice().sort((a, b) => (t.length ? inTitle(b, t) - inTitle(a, t) : 0) || rank(a) - rank(b) || MIX[a.id] - MIX[b.id]);
}

/* ---------- pieces ---------- */
const ICON = {
  heart: '<svg viewBox="0 0 24 24"><path d="M12 20s-7.5-4.7-7.5-10.2A4.3 4.3 0 0 1 12 7.200a4.3 4.3 0 0 1 7.5 2.600C19.500 15.300 12 20 12 20z"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="m14.500 5-7 7 7 7"/></svg>',
  share: '<svg viewBox="0 0 24 24"><path d="M12 15V4M8 7.500 12 4l4 3.500M6 11v8h12v-8"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M8 5.500v13l10.500-6.500z"/></svg>',
  bag: '<svg viewBox="0 0 24 24"><path d="M5 8h14l-1.200 12H6.200zM9 8V6.500a3 3 0 0 1 6 0V8"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="7.500"/><path d="M12 9v4l2.500 2M9.500 2.500h5"/></svg>',
  list: '<svg viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11M4.500 6h.01M4.500 12h.01M4.500 18h.01"/></svg>'
};
const pic = (r, eager) => r.i ? `<img src="img/${r.id}.jpg" alt="" ${eager ? "" : 'loading="lazy" decoding="async"'}>` : `<span class="none">${esc(r.t)}</span>`;
const dur = m => m >= 720 ? "overnight" : m >= 60 ? (m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`) : `${m} min`;
const gear = r => r.g.map(g => F[g][0]);
const meta = r => [r.n ? `${r.n} ingredient${r.n > 1 ? "s" : ""}` : "", r.w >= 45 ? `needs ${dur(r.w)}` : gear(r)[0] || ""].filter(Boolean).join(" · ") || "Watch the video";
const isFav = id => fav.includes(id);
const heart = (id, cls) => `<button class="${cls}${isFav(id) ? " on" : ""}" data-fav="${id}" aria-pressed="${isFav(id)}" aria-label="Save recipe">${ICON.heart}</button>`;
const card = r => `<div class="card"><a href="#r=${r.id}" style="color:inherit;text-decoration:none"><span class="pic">${pic(r)}${!r.st ? `<span class="flag">${r.n ? "Steps in video" : "Video only"}</span>` : ""}${cooked[r.id] ? `<span class="done">Cooked${cooked[r.id].n > 1 ? " ×" + cooked[r.id].n : ""}</span>` : ""}</span><h3>${esc(r.t)}</h3><p>${meta(r)}</p></a>${heart(r.id, "heart")}</div>`;
let toastT; const toast = m => { $("#toast").textContent = m; clearTimeout(toastT); toastT = setTimeout(() => $("#toast").textContent = "", 2600) };

/* ---------- home ---------- */
let shown = 40;
const chip = (k, cls = "") => `<button class="chip ${cls}" data-f="${k}" aria-pressed="${S.f.includes(k)}">${F[k][0]}</button>`;
const COVER = {};
for (const k of ORDER) { const l = R.filter(r => r.k.includes(k) && r.i); COVER[k] = (l.find(r => r.best === k) || l.filter(r => r.st && r.k[0] === k).sort((a, b) => MIX[a.id] - MIX[b.id])[0] || l[0]) }
function drawTypes() {
  $("#types").innerHTML = TYPES.map(([k, n]) => `<button class="type" data-type="${k}" aria-pressed="${S.type.includes(k)}">${COVER[k] ? `<img src="img/${COVER[k].id}.jpg" alt="">` : ""}<span>${n}</span></button>`).join("");
}
function drawHome(keep) {
  if (!keep) shown = 40;
  save("filters", { type: S.type, f: S.f, vid: S.vid });
  document.querySelectorAll("#types .type").forEach(b => b.setAttribute("aria-pressed", S.type.includes(b.dataset.type)));
  $("#quick").innerHTML = QUICK.map(k => chip(k)).join("");
  const n = S.f.length + (S.vid ? 1 : 0); $("#fn").hidden = !n; $("#fn").textContent = n;
  const l = sorted(match(S), S.q), hid = S.vid ? 0 : match(S, true).length - l.length;
  $("#count").textContent = `${l.length} recipe${l.length === 1 ? "" : "s"}`;
  $("#reset").hidden = !(n || S.type.length || S.q); $("#qx").hidden = !S.q;
  $("#grid").innerHTML = (l.length ? l.slice(0, shown).map(card).join("") + (l.length > shown ? `<button class="alt more" id="more">Show ${Math.min(40, l.length - shown)} more</button>` : "")
    : `<div class="empty"><h2>Nothing matches all of that</h2><p>Try fewer ingredients or drop a filter.</p><button class="go" id="reset2">Clear all</button></div>`)
    + (hid && l.length <= shown ? `<div class="empty"><p>${hid} more ${hid === 1 ? "has" : "have"} only a video, with nothing written down.</p><button class="alt" id="vids" style="margin-top:10px">Show ${hid === 1 ? "it" : "them"} too</button></div>` : "");
}
const clearAll = () => { S = { q: "", type: [], f: [], vid: false }; $("#q").value = ""; drawHome() };
function drawSheet() {
  const c = match(S).length;
  $("#sheet").innerHTML = `<div class="fs"><h2>Filters</h2>${GROUPS.map(([h, ks]) => `<h3>${h}</h3><div class="set">${ks.map(k => chip(k)).join("")}</div>`).join("")}
  <h3>Kind of food</h3><div class="set">${TYPES.map(([k, n]) => `<button class="chip" data-type="${k}" aria-pressed="${S.type.includes(k)}">${n}</button>`).join("")}</div>
  <h3>Recipes that are only a video</h3><div class="set"><button class="chip" id="vid" aria-pressed="${S.vid}">Include them</button></div></div>
  <div class="foot"><button class="alt" id="reset3">Clear</button><button class="go" id="see">Show ${c} recipe${c === 1 ? "" : "s"}</button></div>`;
}

/* ---------- amounts: halve, double, triple ---------- */
let scale = 1;
const NUM = "(?:\\d+\\s+\\d+/\\d+|\\d+/\\d+|\\d+(?:[.,]\\d+)?)", UNIT = "(?:kg|g|mg|ml|cl|dl|l|lbs?|oz)";
const val = s => s.trim().split(/\s+/).reduce((a, p) => a + (p.includes("/") ? p.split("/")[0] / p.split("/")[1] : +p.replace(",", ".")), 0);
const FR = [[.25, "1/4"], [1 / 3, "1/3"], [.5, "1/2"], [2 / 3, "2/3"], [.75, "3/4"]];
const show = (v, metric, comma) => { const w = Math.floor(v + .02), f = v - w; if (metric || v >= 20) return String(+v.toFixed(v < 10 ? 2 : v < 100 ? 1 : 0)).replace(".", comma ? "," : "."); if (f < .04) return "" + w; const c = FR.find(x => Math.abs(x[0] - f) < .045); return c ? (w ? w + " " : "") + c[1] : String(+v.toFixed(2)).replace(".", comma ? "," : ".") };
const SPOON = "(?:cups?|tbsp|tsp|c\\.|colher(?:es)?)", MULTI = new RegExp(`(,\\s+|\\s+(?:and|plus|e|mais|\\+)\\s+)(?=${NUM}\\s*(?:${UNIT}\\b|${SPOON}))`, "i");
const amount = (s, k) => k === 1 ? s : s.split(MULTI).map((x, i) => i % 2 ? x : amount1(x, k)).join("");
function amount1(s, k) {
  const m = s.match(new RegExp(`^((?:cerca de|about|approx\\.?|~)\\s*)?(${NUM})(\\s*(?:-|–|a|to)\\s*(${NUM}))?(\\s*${UNIT}\\b)?`, "i"));
  if (!m) return s;
  const metric = !!m[5] && !/lb|oz/i.test(m[5]), comma = /\d,\d/.test(m[0]), sc = x => show(val(x) * k, metric, comma);
  let rest = s.slice(m[0].length);
  if (m[5] || new RegExp("^\\s*" + SPOON, "i").test(rest)) rest = rest.replace(new RegExp(`\\((~?)(${NUM})(?:(-|–)(${NUM}))?(\\s*(?:${UNIT}\\b|${SPOON}))(?! (?:inside|each|cada))`, "i"), (_, a, x, d, y, u) => { const f = z => show(val(z) * k, /^\s*(kg|g|mg|ml|cl|dl|l)$/i.test(u), comma); return `(${a}${f(x)}${d ? d + f(y) : ""}${u}` });
  return (m[1] || "") + sc(m[2]) + (m[4] ? m[3].replace(m[4], "") + sc(m[4]) : "") + (m[5] || "") + rest;
}
const ingHTML = (r, key) => (scale === 1 ? "" : `<p class="hint">Showing ${scale === .5 ? "half" : "×" + scale}. Amounts in brackets, after “or”, and in the steps can still be for one batch.</p>`) + (r.ing || []).map(([h, l], g) => `<div class="ing">${r.ing.length > 1 ? `<h3>${esc(h)}</h3>` : ""}${l.map((x, i) => `<label class="tick"><input type="checkbox" data-tick="${r.id}" data-i="${g}.${i}" id="${key}${g}-${i}" ${(ticks[r.id] || []).includes(g + "." + i) ? "checked" : ""}><span>${esc(amount(x, scale))}</span></label>`).join("")}</div>`).join("");
const scaleHTML = () => `<div class="scale" role="group" aria-label="Amounts">${[[.5, "½"], [1, "×1"], [2, "×2"], [3, "×3"]].map(([k, n]) => `<button data-scale="${k}" aria-pressed="${k === scale}">${n}</button>`).join("")}</div>`;

/* ---------- recipe page ---------- */
function drawRecipe(r) {
  const facts = [r.s && "Makes " + r.s.replace(/^(\d)/, "$1"), ...gear(r), r.w >= 45 && `Longest wait ${dur(r.w)}`, r.m && r.m !== "see each section" && r.m].filter(Boolean);
  const like = sorted(R.filter(x => x.id !== r.id && x.st && x.i && x.k[0] === r.k[0])).slice(0, 4);
  $("#page").innerHTML = `<div class="wrap"><div class="hero">${pic(r, 1)}<div class="row"><button class="round" data-back aria-label="Back">${ICON.back}</button><button class="round" id="share" aria-label="Share">${ICON.share}</button>${heart(r.id, "round")}</div></div>
  <div class="body"><h1>${esc(r.t)}</h1><p class="by">By @${esc(r.a)} on TikTok${cooked[r.id] ? ` · You cooked it on ${new Date(cooked[r.id].d).toLocaleDateString()}` : ""}</p>
  ${facts.length ? `<ul class="facts">${facts.map(f => `<li>${esc(f)}</li>`).join("")}</ul>` : ""}
  <div class="acts">${r.st ? `<a class="go" href="#c=${r.id}">Start cooking</a>` : `<a class="go" href="${r.u}" target="_blank" rel="noopener">${ICON.play}Watch the video</a>`}
  ${r.st ? `<a class="alt" href="${r.u}" target="_blank" rel="noopener">${ICON.play}Video</a>` : ""}${r.n ? `<button class="alt" id="addshop">${ICON.bag}${shop.some(s => s.id === r.id) ? "On your list" : "Shopping list"}</button>` : ""}</div>
  ${!r.n && !r.st ? `<p class="info">Nothing is written down for this one. The recipe is only in the video.</p>` : !r.st ? `<p class="info">The steps are only in the video. The ingredients are below.</p>` : ""}
  ${r.v === 3 ? `<p class="info">Written down by watching the video, which has no spoken or written recipe. Check it for anything that looks unclear.</p>` : r.v === 1 ? `<p class="info">Written down from what's said in the video, so an amount is missing where the creator doesn't say it.</p>` : r.v === 2 ? `<p class="info">Ingredients are from the creator's caption. Steps are written down from the video.</p>` : ""}
  ${r.n ? `<div class="h"><h2>Ingredients</h2>${scaleHTML()}</div><div id="ings">${ingHTML(r, "i")}</div>` : ""}
  ${r.st ? `<div class="h"><h2>Steps</h2></div><ol class="steps">${r.st.map(s => `<li><span>${esc(s)}</span></li>`).join("")}</ol>` : ""}
  ${r.no ? `<div class="h"><h2>Notes</h2></div><ul class="notes">${r.no.map(n => `<li>${esc(n)}</li>`).join("")}</ul>` : ""}
  ${like.length ? `<div class="h"><h2>Something similar</h2></div><div class="cards sub">${like.map(card).join("")}</div>` : ""}</div></div>`;
}

/* ---------- cook mode ---------- */
let step = 0, wake = null;
const keepOn = async () => { try { if (document.body.classList.contains("cooking") && !wake) { wake = await navigator.wakeLock.request("screen"); wake.addEventListener("release", () => wake = null) } } catch { } };
document.addEventListener("visibilitychange", () => { if (!document.hidden) keepOn() });
/* Ingredients a step mentions, with their amounts. Matches the ingredient's own words, so it can miss some; the full list is one tap away. */
const SKIP = new Set("and com the for per may por uma dos das que all one two few well until cups cup tbsp tsp large small medium fresh finely chopped sliced minced grated diced dried ground extra virgin about each pack more your with into half taste optional serve garnish colher colheres cerca fresca fresco picada picado picados ralado ralada fatias grande grandes media medio pouco para gosto sopa cha dentes dente folha folhas raspas sumo inteiro inteira moido moida cubos tiras fino fina finos doce seco seca branco branca preta preto white black brown light dark sweet boneless skinless trimmed unsalted salted plus room temperature juice zest cooked cold warm water agua pinch bunch cloves clove whole thinly roughly peeled quality kosher coarse sheet slices piece pieces inch powder baking greek total equal parts lata pacote unidades vermelho vermelha roxa roxo verde green yellow spring creme molho sauce mistura topping filling recheio massa dough".split(" "));
const words = s => norm(s.replace(/\(.*?\)/g, " ")).split(/[^a-z]+/).filter(w => w.length > 2 && !SKIP.has(w));
const stem = w => w.length > 6 ? w.slice(0, -2) : w.length > 4 ? w.slice(0, -1) : w;
function uses(r, s) {
  const t = " " + norm(s).replace(/[^a-z]+/g, " ") + " ";
  return (r.ing || []).flatMap(([, l]) => l).filter(x => { const w = words(x.split(/,| or | ou /)[0]); return w.some(y => t.includes(" " + (y.length < 5 ? y + " " : stem(y)))) }).slice(0, 8);
}
/* Times written in a step become one-tap timers. A range gives both ends. */
function times(s) {
  const out = [], re = /(\d+(?:[.,]\d+)?)(?:\s*(?:-|–|a|to)\s*(\d+(?:[.,]\d+)?))?\s*(horas?|hours?|hrs?|h|minutos?|minutes?|mins?|segundos?|seconds?|secs?)\b(?:\s*(\d{1,2})(?:\s*min\w*)?(?=\W|$))?/gi;
  let m; while (m = re.exec(s)) { const u = m[3][0].toLowerCase(), k = u === "h" ? 3600 : u === "m" ? 60 : 1; for (const x of [m[1], m[2]]) if (x) out.push(Math.round(+x.replace(",", ".") * k + (u === "h" && m[4] ? m[4] * 60 : 0))) }
  return [...new Set(out)].filter(x => x >= 20 && x <= 6 * 3600).slice(0, 4);
}
const lab = s => s < 60 ? s + " s" : s < 3600 ? (s % 60 ? (s / 60).toFixed(1) : s / 60) + " min" : dur(Math.round(s / 60));
function drawCook(r) {
  const n = r.st.length, end = step >= n;
  $("#page").innerHTML = `<div id="cook"><div class="in"><header><button class="round" data-back aria-label="Close">${ICON.back}</button><p>${esc(r.t)}</p>${r.n ? `<button class="chip" id="lay">${ICON.list}Ingredients</button>` : ""}</header>
  <div class="prog">${r.st.map((_, i) => `<i class="${i <= step ? "p" : ""}"></i>`).join("")}</div>
  <div class="step">${r.i ? `<img class="band" src="img/${r.id}.jpg" alt="">` : ""}<div>${end ? `<h2>That's it</h2><p class="txt">Enjoy your ${esc(r.t)}.</p>` : `<h2>Step ${step + 1} of ${n}</h2><p class="txt${r.st[step].length > 190 ? " long" : ""}">${esc(r.st[step])}</p><div class="tm">${times(r.st[step]).map(t => `<button data-timer="${t}">${ICON.clock}${lab(t)}</button>`).join("")}</div>${(u => u.length ? `<ul class="uses">${u.map(x => `<li>${esc(amount(x, scale))}</li>`).join("")}</ul>` : "")(uses(r, r.st[step]))}`}</div></div>
  <div class="pn"><button id="prev" ${step ? "" : "disabled"}>Back</button>${end ? `<button class="go" id="cookd">Mark as cooked</button>` : `<button class="go" id="next">${step === n - 1 ? "Finish" : "Next"}</button>`}</div></div></div>`;
}
const setStep = (r, s) => { step = Math.max(0, Math.min(r.st.length, s)); save("step", { id: r.id, s: step, d: Date.now() }); drawCook(r) };

/* ---------- timers ---------- */
let AC; const beep = () => { try { AC ||= new AudioContext(); for (let i = 0; i < 3; i++) { const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + i * .35; o.frequency.value = 880; o.connect(g).connect(AC.destination); g.gain.setValueAtTime(.35, t); g.gain.exponentialRampToValueAtTime(.001, t + .28); o.start(t); o.stop(t + .3) } } catch { } navigator.vibrate?.([300, 150, 300]) };
const mmss = s => (s >= 3600 ? Math.floor(s / 3600) + ":" + String(Math.floor(s % 3600 / 60)).padStart(2, "0") : Math.floor(s / 60)) + ":" + String(s % 60).padStart(2, "0");
function tick() {
  let html = "";
  timers.forEach((t, i) => { const left = Math.ceil((t.end - Date.now()) / 1000); if (left <= 0 && (!t.b || Date.now() - t.b > 8000) && left > -60) { t.b = Date.now(); beep() } html += `<div class="timer${left <= 0 ? " up" : ""}"><b>${left > 0 ? mmss(left) : "Time's up"}</b><span>${esc(t.t)}</span><button data-stop="${i}" aria-label="Stop timer">×</button></div>` });
  const el = $("#timers"); if (el.innerHTML !== html && !el.matches(":active")) el.innerHTML = html;
}
setInterval(tick, 500);

/* ---------- pick for me ---------- */
let deck = [], di = 0;
function drawPick(fresh) {
  if (fresh || !deck.length) { deck = match({ ...S, vid: false }).filter(r => r.st && r.i && !/technique|ideas/.test(r.k[0])).map(r => [Math.random(), r]).sort((a, b) => a[0] - b[0]).map(x => x[1]); di = 0 }
  const r = deck[di % (deck.length || 1)], on = [...S.type.map(k => TYPES.find(t => t[0] === k)[1]), ...S.f.map(k => F[k][0]), S.q && `“${S.q}”`].filter(Boolean);
  $("#page").innerHTML = `<div class="deck"><div class="ctx"><h1>${r ? "How about this?" : "Nothing to pick from"}</h1><button class="chip" id="fbtn2">${on.length ? "Filters: " + on.length : "Filters"}</button></div>
  ${r ? `<a class="big" href="#r=${r.id}">${pic(r, 1)}<div><h2>${esc(r.t)}</h2><p>${meta(r)}</p></div></a><div class="two"><button class="alt" id="nah">Next one</button><a class="go" href="#r=${r.id}">Cook this</a></div>` : `<div class="empty"><p>No recipe with written steps matches your filters.</p><button class="go" id="reset2">Clear all</button></div>`}</div>`;
  const nx = deck[(di + 1) % (deck.length || 1)]; if (nx?.i) new Image().src = `img/${nx.id}.jpg`;
}

/* ---------- saved and shopping ---------- */
function drawSaved() {
  const f = fav.map(i => BY[i]).filter(Boolean).reverse(), c = Object.entries(cooked).sort((a, b) => b[1].d - a[1].d).map(([i]) => BY[i]).filter(Boolean);
  $("#page").innerHTML = `<div class="plain"><h1>Saved</h1>${f.length ? `<div class="cards">${f.map(card).join("")}</div>` : `<div class="empty"><h2>Nothing saved yet</h2><p>Tap the heart on a recipe to keep it here.</p></div>`}${c.length ? `<h1 style="margin-top:24px">Cooked</h1><div class="cards">${c.map(card).join("")}</div>` : ""}</div>`;
}
function drawShop() {
  const l = shop.filter(s => BY[s.id]);
  $("#page").innerHTML = `<div class="plain shopg"><h1>Shopping list</h1>${l.length ? `<div class="set"><button class="alt" id="sendlist">${ICON.share}Send list</button><button class="alt" id="wipe">Remove ticked</button></div>${l.map(s => `<div class="h"><a href="#r=${s.id}"><h2>${esc(BY[s.id].t)}</h2></a><button class="chip" data-drop="${s.id}">Remove</button></div>${s.l.map((x, i) => `<label class="tick"><input type="checkbox" data-shop="${s.id}" data-i="${i}" id="s${s.id}-${i}" ${x.d ? "checked" : ""}><span>${esc(x.t)}</span></label>`).join("")}`).join("")}`
    : `<div class="empty"><h2>Your list is empty</h2><p>Open a recipe and tap Shopping list. Ingredients you've already ticked are left out.</p></div>`}</div>`;
}
const badge = () => { const n = shop.reduce((a, s) => a + s.l.filter(x => !x.d).length, 0); $("#sn").hidden = !n; $("#sn").textContent = n };
const share = async (title, text, url) => { try { if (navigator.share) return await navigator.share({ title, text, url }); await navigator.clipboard.writeText([text, url].filter(Boolean).join("\n")); toast("Copied") } catch (e) { if (e.name !== "AbortError") toast("Couldn't share that") } };

/* ---------- moving around (the phone's back button works) ---------- */
let homeY = 0, cur = "home", idx = 0;
function route() {
  const [, k, id] = location.hash.match(/^#(r|c|pick|saved|shop)(?:=(\d+))?$/) || [], r = BY[id];
  const v = (k === "r" || k === "c") ? (r ? (k === "c" && !r.st ? "r" : k) : "home") : k || "home";
  if (cur === "home" && v !== "home") homeY = scrollY;
  document.body.classList.toggle("cooking", v === "c");
  $("#home").hidden = v !== "home"; $("#page").hidden = v === "home";
  if ($("#sheet").open) $("#sheet").close();
  if (v === "home") { $("#page").innerHTML = ""; drawHome(true); scrollTo(0, homeY) }
  else {
    if (v === "r") { if (cur !== "c") scale = 1; drawRecipe(r) }
    if (v === "c") { const s = load("step"); step = s && s.id === id && s.s < r.st.length && Date.now() - s.d < 6 * 36e5 ? s.s : 0; drawCook(r); keepOn() }
    if (v === "pick") drawPick(cur !== "r");
    if (v === "saved") drawSaved();
    if (v === "shop") drawShop();
    scrollTo(0, 0);
  }
  if (v !== "c") wake?.release().catch(() => { });
  document.title = r && (v === "r" || v === "c") ? r.t : "Recipe picker";
  document.querySelectorAll("#tabs button").forEach(b => b.dataset.go === (v === "r" ? "" : v) ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
  cur = v;
}
/* Each page remembers its place in the history, so Back never leaves the app by surprise. */
const mark = () => { if (history.state?.i == null) history.replaceState({ i: idx + 1 }, ""); idx = history.state.i };
if (history.state?.i == null) history.replaceState({ i: 0 }, ""); idx = history.state.i;
addEventListener("hashchange", () => { mark(); route() });
const back = up => { if (idx > 0) history.back(); else location.hash = up };

const now = () => BY[(location.hash.match(/=(\d+)/) || [])[1]];
const flip = (a, x) => a.includes(x) ? a.filter(y => y !== x) : [...a, x];
const refilter = () => { if ($("#sheet").open) { const y = $("#sheet").scrollTop; drawSheet(); $("#sheet").scrollTop = y } cur === "pick" ? drawPick(true) : drawHome() };
document.addEventListener("click", e => {
  const b = e.target.closest("button,a"); if (!b) { if (e.target === $("#sheet")) $("#sheet").close(); return }
  const d = b.dataset, r = now();
  if (d.go) { if (d.go === "home" && cur === "home") scrollTo({ top: 0, behavior: "smooth" }); else location.hash = d.go === "home" ? "" : d.go }
  else if (d.fav) { fav = flip(fav, d.fav); save("fav", fav); const on = isFav(d.fav); document.querySelectorAll(`[data-fav="${d.fav}"]`).forEach(x => { x.classList.toggle("on", on); x.setAttribute("aria-pressed", on) }); toast(on ? "Saved" : "Removed from saved") }
  else if (d.type) { S.type = flip(S.type, d.type); refilter() }
  else if (d.f) { S.f = flip(S.f, d.f); refilter() }
  else if (d.scale) { scale = +d.scale; const box = b.closest(".h").nextElementSibling; box.innerHTML = ingHTML(r, box.id === "ings" ? "i" : "c"); b.parentNode.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)) }
  else if (d.timer) { timers.push({ end: Date.now() + d.timer * 1000, t: r ? r.t : "" }); save("timers", timers); try { AC ||= new AudioContext(); AC.resume() } catch { } tick() }
  else if (d.stop) { timers.splice(+d.stop, 1); save("timers", timers); $("#timers").innerHTML = ""; tick() }
  else if (d.drop) { shop = shop.filter(s => s.id !== d.drop); save("shop", shop); badge(); drawShop() }
  else if ("back" in d) back(cur === "c" ? "r=" + r.id : "");
  else switch (b.id) {
    case "fbtn": case "fbtn2": drawSheet(); $("#sheet").showModal(); break;
    case "see": $("#sheet").close(); if (cur === "home") scrollTo({ top: $("#tools").offsetTop, behavior: "smooth" }); break;
    case "vid": case "vids": S.vid = !S.vid; b.id === "vids" ? drawHome(true) : refilter(); break;
    case "reset": case "reset2": clearAll(); if (cur === "pick") drawPick(true); break;
    case "reset3": clearAll(); refilter(); break;
    case "qx": S.q = ""; $("#q").value = ""; drawHome(); $("#q").focus(); break;
    case "more": shown += 40; drawHome(true); break;
    case "nah": di++; drawPick(); break;
    case "next": setStep(r, step + 1); break;
    case "prev": setStep(r, step - 1); break;
    case "cookd": cooked[r.id] = { n: (cooked[r.id]?.n || 0) + 1, d: Date.now() }; save("cooked", cooked); delete ticks[r.id]; save("ticks", ticks); save("step", null); toast("Marked as cooked"); back("r=" + r.id); break;
    case "lay": $("#cook").insertAdjacentHTML("beforeend", `<div class="lay"><div class="h"><h2>Ingredients</h2>${scaleHTML()}</div><div>${ingHTML(r, "c")}</div><button class="go" id="laid" style="width:100%;margin-top:16px">Back to step ${Math.min(step + 1, r.st.length)}</button></div>`); break;
    case "laid": drawCook(r); break;
    case "share": share(r.t, r.t, location.href.split("#")[0] + "#r=" + r.id); break;
    case "addshop": {
      const left = (r.ing || []).flatMap(([, l], g) => l.filter((_, i) => !(ticks[r.id] || []).includes(g + "." + i))).map(x => ({ t: amount(x, scale), d: 0 }));
      if (!left.length) { toast("You've ticked everything already"); break }
      shop = [...shop.filter(s => s.id !== r.id), { id: r.id, l: left }]; save("shop", shop); badge(); b.lastChild.textContent = "On your list"; toast(`${left.length} item${left.length > 1 ? "s" : ""} on your shopping list`); break
    }
    case "wipe": shop = shop.map(s => ({ ...s, l: s.l.filter(x => !x.d) })).filter(s => s.l.length); save("shop", shop); badge(); drawShop(); break;
    case "sendlist": share("Shopping list", shop.map(s => BY[s.id].t + "\n" + s.l.filter(x => !x.d).map(x => "- " + x.t).join("\n")).join("\n\n")); break;
  }
});
document.addEventListener("change", e => {
  const d = e.target.dataset;
  if (d.tick) { ticks[d.tick] = flip(ticks[d.tick] || [], d.i); save("ticks", ticks) }
  if (d.shop) { shop.find(s => s.id === d.shop).l[+d.i].d = e.target.checked ? 1 : 0; save("shop", shop); badge() }
});
let qt; $("#q").addEventListener("input", e => { S.q = e.target.value; clearTimeout(qt); qt = setTimeout(() => drawHome(), 120) });
$("#q").addEventListener("keydown", e => { if (e.key === "Enter") e.target.blur() });
/* swipe: next/back in cook mode, next one in the picker */
let sx = 0, sy = 0;
document.addEventListener("touchstart", e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY }, { passive: true });
document.addEventListener("touchend", e => { const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; if (Math.abs(dx) < 70 || Math.abs(dy) > 50 || $(".lay") || $("#sheet").open) return; if (cur === "c") setStep(now(), step + (dx < 0 ? 1 : -1)); if (cur === "pick" && deck.length) { di = Math.max(0, di + (dx < 0 ? 1 : -1)); drawPick() } }, { passive: true });
document.addEventListener("keydown", e => { if (cur === "c" && !$(".lay")) { if (e.key === "ArrowRight") setStep(now(), step + 1); if (e.key === "ArrowLeft") setStep(now(), step - 1) } });

drawTypes(); badge(); route(); tick();
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => { });
