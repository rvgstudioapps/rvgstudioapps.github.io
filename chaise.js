/* Tire une chaise — version web.
 * Même base de données et mêmes règles que l'app iPhone : c'est la base
 * (Supabase) qui décide qui a le droit de voir ou de faire quoi.
 * Tout texte venant d'un joueur passe par h(), qui l'affiche comme du simple texte. */
"use strict";
(() => {

// ───────────────────────── Réglages ─────────────────────────
const API = "https://kpqysbysfljefdnushok.supabase.co";
const KEY = "sb_publishable_pGlW4tsFt7CffA5ZV2wM5A_D3tAH5US"; // clé publique, faite pour être visible
const TERMS_VERSION = "2026-12-21";   // identique à LegalDocument.swift
const CONTACT = "contact.rvgstudio@gmail.com";
const GEO = "https://data.geopf.fr";
const PUBLIC_URL = "https://rvgstudioapps.github.io/chaise";
const PARIS = { lat: 48.8566, lon: 2.3522 };
const isLocal = ["localhost", "127.0.0.1"].includes(location.hostname);
const APP_URL = isLocal ? location.origin + location.pathname : PUBLIC_URL;

const sb = supabase.createClient(API, KEY, { auth: { flowType: "pkce", detectSessionInUrl: true, storageKey: "chaise-session" } });
if (isLocal) window.chaiseTest = sb;

const S = {
  ready: false, user: null, status: null, profile: null, profileFailed: false,
  events: null, eventsFailed: false, mine: [], extra: new Map(), activities: [], unread: {},
  pos: null, geoError: false, search: "", when: "all", venue: "all", segment: null,
};
const store = {
  get: (k) => { try { return JSON.parse(localStorage.getItem("chaise-" + k)); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem("chaise-" + k, JSON.stringify(v)); } catch { /* navigation privée */ } },
};
let area = store.get("area");          // { mode:"geo" } ou { mode:"city", name, lat, lon }
let sort = store.get("sort") || "distance";

// ───────────────────────── Fabrique d'éléments ─────────────────────────
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "class") el.className = v;
    else if (k in el && !["list", "form", "style", "role", "href"].includes(k)) el[k] = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  add(el, kids);
  return el;
}
/** Espaces insécables à la française : pas de « ou de ? seul en bout de ligne. */
const typo = (k) => typeof k === "string" ? k.replace(/« /g, "«\u00a0").replace(/ ([»?!:;])/g, "\u00a0$1") : k;
const add = (el, kids) => { for (const k of kids.flat(Infinity)) if (k != null && k !== false && k !== "") el.append(typo(k)); return el; };
const fill = (el, ...kids) => { el.replaceChildren(); return add(el, kids); };

const ICONS = {
  list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  map: "M9 4 3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14",
  cal: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
  users: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2 20a7 7 0 0 1 14 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14a7 7 0 0 1 4 6",
  plus: "M12 5v14M5 12h14", x: "M6 6l12 12M18 6 6 18", ok: "M5 13l4 4L19 7", back: "M15 5l-7 7 7 7", next: "M9 5l7 7-7 7", down: "M6 9l6 6 6-6",
  filter: "M4 7h16M7 12h10M10 17h4", search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l5 5",
  loc: "M12 21s7-6.5 7-11.5a7 7 0 0 0-14 0C5 14.500 12 21 12 21zM12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z",
  home: "M4 11l8-7 8 7v9h-5v-6H9v6H4z", place: "M5 21V4h9v17M14 9h5v12M8 8h3M8 12h3M8 16h3M3 21h18",
  bell: "M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4", star: "M12 3l2.700 5.700 6.300.800-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.800z",
  lock: "M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3", wait: "M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9",
  chat: "M4 5h16v11H10l-5 4v-4H4z", more: "M5 11.500v1M12 11.500v1M19 11.500v1", share: "M12 15V4M8 7l4-4 4 4M6 11H5v9h14v-9h-1",
  shield: "M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z", hand: "M5 5l14 14M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z", flag: "M5 21V4h13l-3 4 3 4H5",
  books: "M4 4h4v16H4zM10 4h4v16h-4zM16 5l4-1 2 15-4 1z", edit: "M4 20l1-5L16 4l4 4L9 19z", eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  doc: "M6 3h8l4 4v14H6zM9 12h6M9 16h6", send: "M4 12l16-8-6 16-3-7z", repeat: "M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5",
  mail: "M3 6h18v13H3zM3 7l9 7 9-7", chair: "M7 3v18M17 13v8M7 13h10M7 4h2.500v9", trash: "M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14", out: "M10 4H5v16h5M14 8l4 4-4 4M18 12H9",
};
const SVG = "http://www.w3.org/2000/svg";
function svgEl(tag, attrs, ...kids) { const e = document.createElementNS(SVG, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); e.append(...kids); return e; }
const icon = (n) => svgEl("svg", { viewBox: "0 0 24 24", class: "i", "aria-hidden": "true" }, svgEl("path", { d: ICONS[n] }));

function logo(size) {
  const s = svgEl("svg", { viewBox: "0 0 100 100", width: size, height: size, class: "logo", "aria-hidden": "true" });
  s.append(svgEl("circle", { class: "t", cx: 50, cy: 50, r: 25, fill: "var(--ink)" }));
  const colors = ["primary", "beige", "ink", "primary", "beige", null];
  colors.forEach((c, i) => {
    const a = (i * 60 - 90) * Math.PI / 180;
    const o = { class: "s", cx: 50 + 38 * Math.cos(a), cy: 50 + 38 * Math.sin(a), r: c ? 7.5 : 6.7, style: `animation-delay:${.15 + i * .08}s` };
    s.append(svgEl("circle", c ? { ...o, fill: `var(--${c})` } : { ...o, fill: "none", stroke: "var(--primary)", "stroke-width": 1.7, "stroke-dasharray": "3 2.500" }));
  });
  const die = svgEl("g", { class: "d" }), g = svgEl("g", { transform: "rotate(-12 50 50)" });
  g.append(svgEl("rect", { x: 40, y: 40, width: 20, height: 20, rx: 4.4, fill: "var(--primary)" }));
  for (const d of [-4.8, 0, 4.8]) g.append(svgEl("circle", { cx: 50 + d, cy: 50 + d, r: 1.7, fill: "var(--bg)" }));
  die.append(g); s.append(die);
  return s;
}
const word = () => h("span", { class: "word" }, "Tire une chaise", h("span", null, "."));
const spinner = () => h("div", { class: "spin", role: "status", "aria-label": "Chargement" });
const btn = (label, onclick, cls = "", ic) => h("button", { type: "button", class: "btn " + cls, onclick }, ic && icon(ic), label);
const link = (label, onclick, ic) => h("button", { type: "button", class: "link", onclick }, ic && icon(ic), label);
const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;

// ───────────────────────── Dates, distances, textes ─────────────────────────
const fmt = (o) => new Intl.DateTimeFormat("fr-FR", o);
const F = { time: fmt({ hour: "2-digit", minute: "2-digit" }), long: fmt({ weekday: "long", day: "numeric", month: "long" }), short: fmt({ weekday: "short", day: "numeric", month: "short" }), month: fmt({ month: "long", year: "numeric" }), dm: fmt({ day: "numeric", month: "short" }), wd: fmt({ weekday: "long" }) };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const sameDay = (a, b) => a.toDateString() === b.toDateString();
const plusDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const time = (d) => F.time.format(d);
function day(d, short) {
  const now = new Date();
  if (sameDay(d, now)) return "Aujourd'hui";
  if (sameDay(d, plusDays(now, 1))) return "Demain";
  return cap((short ? F.short : F.long).format(d));
}
function ago(d) {
  const m = Math.round((Date.now() - d) / 60000);
  if (m < 1) return "à l'instant";
  if (m < 60) return `il y a ${m} min`;
  if (m < 1440) return `il y a ${Math.round(m / 60)} h`;
  return `le ${F.dm.format(d)} à ${time(d)}`;
}
const durationText = (m) => m % 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : `${m / 60} h`;
function km(a, b) {
  const r = Math.PI / 180, x = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
}
/** Rien tant qu'on ne sait pas d'où partir : une distance depuis Paris « par défaut » tromperait. */
function distanceText(e) {
  if (!area || (area.mode === "geo" && !S.pos)) return null;
  const d = km(here(), e), p = e.home ? "≈ " : "";
  if (d < 1) return `${p}${Math.max(50, Math.round(d * 20) * 50)} m`;
  return p + (d < 10 ? d.toFixed(1).replace(".", ",") : Math.round(d)) + " km";
}
const LEVELS = { beginners: "Débutants bienvenus", all_levels: "Tous niveaux", experienced: "Joueurs confirmés" };
const STYLES = { strategy: "Stratégie", party: "Ambiance", cooperative: "Coopératif", family: "Familial", deduction: "Enquête / déduction", roleplay: "Jeu de rôle", cards: "Jeux de cartes", expert: "Jeux experts" };
const STATUS = { host: ["Organisateur", "star", "primary"], pending: ["En attente", "wait", "warning"], accepted: ["Accepté", "ok", "success"], declined: ["Non retenu", "x", "muted"], invited: ["Invitation", "mail", "primary"] };
const REASONS = { harassment: "Harcèlement ou drague insistante", inappropriate: "Propos ou contenu inappropriés", spam: "Spam, publicité ou arnaque", fake_event: "Fausse soirée ou soirée trompeuse", inappropriate_photo: "Photo de profil inappropriée", fake_profile: "Faux profil ou usurpation d'identité", other: "Autre raison" };
const BLOCK_TEXT = "Vous ne verrez plus vos messages respectifs ni vos soirées, et chacun sera retiré des soirées de l'autre. Il ne sera pas prévenu. Tu pourras le débloquer depuis ton profil.";
const NETWORK = "Vérifie ta connexion Internet et réessaie.";
/** Les refus de la base (« Limite : … », « Condition : … ») sont déjà en français. */
function errorText(err, fallback = NETWORK) {
  const t = String(err && err.message || "");
  const m = t.match(/(?:Limite|Condition) : (.+)/s);
  if (m) return cap(m[1].trim());
  if (t.includes("Profil incomplet")) return "Complète d'abord ton profil (photo comprise).";
  if (/complet/i.test(t)) return "La soirée est complète.";
  if (t.includes("Places insuffisantes")) return "Tu as déjà accepté plus de joueurs que ce nombre de places. Retire d'abord un joueur, ou garde plus de places.";
  if (t.includes("déjà commencé")) return "La soirée a déjà commencé : elle ne peut plus être modifiée.";
  if (t.includes("date doit être à venir")) return "Choisis une date à venir.";
  if (t.includes("Trop tard")) return "Les présences ne peuvent plus être modifiées 7 jours après la soirée.";
  if (t.includes("18 ans")) return "Il faut avoir au moins 18 ans pour utiliser Tire une chaise.";
  if (t.includes("Date de naissance")) return "Cette date de naissance n'est pas valide.";
  return fallback;
}
function recurrenceText(r, d) {
  if (!r) return null;
  const w = F.wd.format(d);
  if (r === "weekly") return `Chaque ${w}`;
  if (r === "biweekly") return `Un ${w} sur deux`;
  const n = r.split(":")[1];
  return `Le ${n === "-1" ? "dernier" : n === "1" ? "1er" : n + "e"} ${w} du mois`;
}

// ───────────────────────── Accès à la base ─────────────────────────
async function q(promise) { const { data, error } = await promise; if (error) throw error; return data; }
const rpc = (name, params) => q(sb.rpc(name, params));

function toEvent(r) {
  const start = new Date(r.starts_at), home = r.venue_kind === "home";
  return {
    id: r.id, title: r.title, details: r.details || "", games: r.games || [], start, end: r.duration_minutes ? new Date(+start + r.duration_minutes * 6e4) : null,
    duration: r.duration_minutes, home, venue: r.venue_name, city: r.city, address: home ? r.exact_address : r.public_address, lat: r.latitude, lon: r.longitude,
    max: r.max_players, taken: r.participant_count, left: Math.max(0, r.max_players - r.participant_count), full: r.participant_count >= r.max_players,
    level: r.level, hostId: r.host_id, host: r.host_name, status: r.my_status, blocker: r.join_blocker,
    req: { age: !!r.req_account_age, reliable: !!r.req_reliable, exp: !!r.req_experienced }, series: r.series_id, recurrence: r.recurrence,
    get started() { return this.start <= new Date(); }, get member() { return this.status === "host" || this.status === "accepted"; },
  };
}
const here = () => area?.mode === "city" ? area : (area?.mode === "geo" && S.pos) || PARIS;
const nearby = async (p, r) => (await rpc("nearby_events", { p_latitude: p.lat, p_longitude: p.lon, p_radius_km: r })).map(toEvent);

async function loadEvents() {
  try { S.events = await nearby(here(), 50); S.eventsFailed = false; } catch { S.eventsFailed = true; }
}
async function loadMine() { try { S.mine = (await rpc("my_events")).map(toEvent); } catch { /* on garde la liste précédente */ } }
async function loadActivity() {
  try {
    const [a, u] = await Promise.all([q(sb.from("activities").select().order("created_at", { ascending: false }).limit(50)), rpc("my_unread_counts")]);
    S.activities = a; S.unread = Object.fromEntries(u.map((x) => [x.event_id, x.unread]));
  } catch { /* pas bloquant */ }
}
async function refresh() { S.extra.clear(); await Promise.all([loadEvents(), loadMine(), loadActivity()]); }
const cachedEvent = (id) => S.mine.find((e) => e.id === id) || S.events?.find((e) => e.id === id) || S.extra.get(id);
/** Une soirée ouverte par un lien partagé peut être loin d'ici : on la cherche alors partout. */
async function findEvent(id) {
  if (cachedEvent(id)) return cachedEvent(id);
  const e = (await nearby(PARIS, 20000)).find((x) => x.id === id) || (await rpc("my_events")).map(toEvent).find((x) => x.id === id);
  if (e) S.extra.set(id, e);
  return e;
}
async function cards(ids) {
  if (!ids.length) return {};
  return Object.fromEntries((await rpc("profile_cards", { p_user_ids: ids })).map((c) => [c.user_id, c]));
}
const nameAge = (c) => c.age ? `${c.display_name}, ${c.age} ans` : c.display_name;
const poor = (c) => c && c.no_show_count >= 2 && c.no_show_count * 4 > c.attended_count + c.no_show_count;
const reliability = (c) => c && c.attended_count + c.no_show_count > 0 ? `Présent ${c.attended_count} fois sur ${c.attended_count + c.no_show_count}` : null;

const photos = new Map();
function photoURL(path) {
  if (!photos.has(path)) {
    const p = q(sb.storage.from("avatars").download(path)).then((b) => URL.createObjectURL(b));
    p.catch(() => photos.delete(path));
    photos.set(path, p);
  }
  return photos.get(path);
}
function avatar(name, path, size) {
  const style = `width:${size}px;height:${size}px;font-size:${size * .42}px`;
  const el = h("span", { class: "avatar", style, "aria-hidden": "true" }, (name || "?").charAt(0).toUpperCase());
  if (path) photoURL(path).then((u) => el.replaceWith(h("img", { class: "avatar", style, src: u, alt: "" }))).catch(() => {});
  return el;
}

// ───────────────────────── Fenêtres ─────────────────────────
function sheet(title, body, { onclose, dismiss = true } = {}) {
  const d = h("dialog", { "aria-label": title });
  let open = true;
  const finish = () => { if (!open) return; open = false; d.remove(); onclose?.(); };
  const close = () => { d.close(); finish(); };
  const inner = h("div", { class: "in stack" });
  d.append(h("div", { class: "head" }, h("h2", { class: "grow" }, title), dismiss && h("button", { type: "button", class: "round", "aria-label": "Fermer", onclick: close }, icon("x"))), inner);
  add(inner, [typeof body === "function" ? body(close, inner) : body]);
  d.addEventListener("close", finish); // touche Échap, ou changement d'écran
  d.addEventListener("click", (e) => { if (e.target === d && dismiss) close(); });
  document.body.append(d);
  d.showModal();
  return { close, inner };
}
const alertBox = (text, title = "Action impossible") => sheet(title, (close) => [h("p", null, text), btn("OK", close, "main wide")]);
function confirmBox(title, text, actions) {
  return new Promise((done) => {
    let answer = null;
    sheet(title, (close) => [text && h("p", null, text), ...actions.map(([label, value, cls = "red"]) => btn(label, () => { answer = value; close(); }, "wide " + cls)), btn("Retour", close, "wide")], { onclose: () => done(answer) });
  });
}
/** Lance une action en bloquant le bouton ; affiche une explication si elle échoue. */
async function run(button, action, fallback) {
  if (button) { if (button.disabled) return false; button.disabled = true; }
  try { await action(); return true; } catch (e) { if (isLocal) console.warn(e); alertBox(errorText(e, fallback)); return false; } finally { if (button) button.disabled = false; }
}
let toastTimer;
function toast(content, onclick) {
  const b = document.getElementById("banner");
  fill(b, h(onclick ? "button" : "div", onclick && { type: "button", onclick: () => { b.replaceChildren(); onclick(); } }, content));
  clearTimeout(toastTimer); toastTimer = setTimeout(() => b.replaceChildren(), 5000);
}

// ───────────────────────── Navigation ─────────────────────────
const app = document.getElementById("app");
let leave = [];                        // à arrêter en quittant l'écran (cartes, temps réel…)
let drawn = 0;                         // numéro de l'écran affiché, pour ignorer les réponses en retard
const go = (path) => { if (location.hash === "#" + path) render(); else location.hash = path; };
const parts = () => location.hash.replace(/^#\/?/, "").split("/");

function screen(...kids) {
  window.scrollTo(0, 0);
  fill(app, kids);
}
function topBar(title, { left, right } = {}) {
  return h("header", { class: "bar" }, h("div", null, left || h("span"), h("div", { class: "title" }, title), right || h("span")));
}
const backTo = (path) => h("button", { type: "button", class: "round", "aria-label": "Retour", onclick: () => { if (history.state?.inside || cameFromInside) history.back(); else go(path); } }, icon("back"));
let cameFromInside = false;
const createButton = () => h("a", { class: "round", href: "#/creer", "aria-label": "Créer une soirée" }, icon("plus"));
const badgeCount = () => S.activities.filter((a) => !a.read_at).length + Object.values(S.unread).reduce((a, b) => a + b, 0);
function tabs(current) {
  const n = badgeCount();
  document.title = (n ? `(${n}) ` : "") + "Tire une chaise";
  const tab = (id, href, ic, label, c) => h("a", { href, "aria-current": current === id && "page" }, icon(ic), label, c ? h("span", { class: "count", "aria-label": `${c} nouveautés` }, c > 99 ? "99+" : c) : null);
  return h("nav", { class: "tabs", "aria-label": "Menu" }, h("div", null,
    tab("list", "#/", "list", "Autour de moi"), tab("map", "#/carte", "map", "Carte"), tab("mine", "#/mes", "cal", "Mes soirées", n), tab("me", "#/profil", "user", "Profil")));
}

function render() {
  const id = ++drawn;
  leave.splice(0).forEach((f) => { try { f(); } catch { /* déjà arrêté */ } });
  document.querySelectorAll("dialog").forEach((d) => d.close());
  if (!S.ready) return screen(h("div", { class: "page full" }, spinner()));
  if (!S.user) return loginScreen();
  if (S.profileFailed) return screen(h("div", { class: "page full stack center" }, logo(90), h("h2", null, "Pas de connexion"), h("p", { class: "muted" }, "Impossible de charger ton profil."), btn("Réessayer", async () => { await loadAccount(); resume(); }, "main")));
  if (!S.status) return screen(h("div", { class: "page full" }, spinner()));
  if (S.status.suspended_reason) return suspendedScreen();
  if (S.status.terms_version !== TERMS_VERSION) return termsScreen();
  if (!S.profile?.photo_path) return profileForm(true);
  const [a, b] = parts();
  switch (a) {
    case "carte": return mapScreen();
    case "mes": return mineScreen();
    case "profil": return b === "modifier" ? profileForm(false) : profileScreen();
    case "ludotheque": return libraryScreen(id);
    case "bloques": return blockedScreen(id);
    case "activite": return activityScreen();
    case "moderation": return S.status.is_admin ? moderationScreen(id) : go("/profil");
    case "creer": return eventForm(null);
    case "modifier": return withEvent(b, id, (e) => e.status === "host" ? eventForm(e) : go("/soiree/" + b));
    case "soiree": return withEvent(b, id, (e) => detailScreen(e, id));
    case "chat": return withEvent(b, id, (e) => e.member ? chatScreen(e, id) : go("/soiree/" + b));
    default: return listScreen();
  }
}
async function withEvent(eventId, id, show) {
  let e = cachedEvent(eventId);
  if (!e) {
    screen(topBar("", { left: backTo("/") }), h("main", { class: "page" }, spinner()));
    try { e = await findEvent(eventId); } catch { e = undefined; if (id === drawn) return missing("Chargement impossible", NETWORK); }
  }
  if (id !== drawn) return;
  if (!e) return missing("Soirée introuvable", "Elle a peut-être été annulée par l'organisateur, ou elle est déjà passée.");
  show(e);
}
const missing = (title, text) => screen(topBar("", { left: backTo("/") }), h("main", { class: "page stack center" }, logo(90), h("h2", null, title), h("p", { class: "muted" }, text), h("a", { class: "btn main", href: "#/" }, "Voir les soirées")));
const empty = (title, text, action) => h("div", { class: "stack center", style: "padding:36px 12px" }, logo(90), h("h2", null, title), text && h("p", { class: "muted" }, text), action && h("div", null, action));

// ───────────────────────── Connexion ─────────────────────────
function loginScreen() {
  const inApp = /FBAN|FBAV|Instagram|Line\/|LinkedInApp|Snapchat|TikTok/i.test(navigator.userAgent);
  const shared = parts()[0] === "soiree";
  const b = btn("Continuer avec Google", async () => {
    store.set("next", location.hash);
    await run(b, () => q(sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: APP_URL, queryParams: { prompt: "select_account" } } })), "La connexion avec Google n'a pas démarré. " + NETWORK);
  }, "main wide big");
  screen(h("main", { class: "page full stack l center" },
    h("div", { class: "stack" }, logo(190), h("h1", null, word()), h("p", { class: "muted" }, "Des soirées jeux près de chez toi.", h("br"), "Il reste toujours une place à table.")),
    shared && h("p", { class: "card" }, "Quelqu'un t'a partagé une soirée ! Connecte-toi pour la voir."),
    inApp && h("p", { class: "card small" }, "Google refuse la connexion depuis cette application. Ouvre ce lien dans Safari ou Chrome (menu « … », puis « Ouvrir dans le navigateur »)."),
    h("div", { class: "stack" }, S.authError && h("p", { class: "danger small" }, S.authError), b,
      h("p", { class: "muted small" }, "Première visite ? Ton compte se crée tout seul. Réservé aux 18 ans et plus."),
      h("p", { class: "small" }, h("strong", null, "Gratuit pendant la période de test."))),
    h("p", { class: "tiny muted" }, h("a", { href: "tireunechaise-conditions.html" }, "Conditions"), " · ", h("a", { href: "tireunechaise-confidentialite.html" }, "Confidentialité"), " · ", h("a", { href: "tireunechaise.html" }, "Aide"))));
}
const signOut = async () => { await sb.auth.signOut({ scope: "local" }).catch(() => {}); };
const legalLinks = () => h("div", { class: "stack s" },
  h("a", { class: "link", href: "tireunechaise-conditions.html", target: "_blank", rel: "noopener" }, icon("doc"), "Lire les conditions d'utilisation"),
  h("a", { class: "link", href: "tireunechaise-confidentialite.html", target: "_blank", rel: "noopener" }, icon("lock"), "Lire la politique de confidentialité"));
function termsScreen() {
  const ok = btn("Continuer", () => run(ok, async () => { await rpc("accept_terms", { p_version: TERMS_VERSION }); await loadAccount(); resume(); }), "main wide big");
  ok.disabled = true;
  const rule = (ic, t) => h("div", { class: "info" }, icon(ic), h("span", null, t));
  screen(h("main", { class: "page stack l", style: "padding-top:32px" }, logo(90),
    h("h1", null, S.status.terms_version ? "Nos conditions ont changé" : "Avant de passer à table"),
    h("p", { class: "muted" }, "Quelques règles pour que chacun se sente bien, en ligne comme autour de la table :"),
    h("div", { class: "card stack" }, rule("users", "Ici, on vient pour jouer : ce n'est pas un site de rencontre."), rule("hand", "Pas de harcèlement, de drague insistante ni de propos blessants."),
      rule("ok", "Un vrai profil : ton prénom, ta photo, 18 ans ou plus."), rule("flag", "Tout signalement est examiné ; un compte peut être suspendu.")),
    legalLinks(),
    h("label", { class: "check" }, h("input", { type: "checkbox", onchange: (e) => { ok.disabled = !e.target.checked; } }), h("span", null, "J'ai 18 ans ou plus et j'accepte les conditions d'utilisation et la politique de confidentialité.")),
    ok, h("div", { class: "center" }, link("Se déconnecter", signOut))));
}
const suspendedScreen = () => screen(h("main", { class: "page full stack center" }, logo(90), h("h1", null, "Compte suspendu"), h("p", null, S.status.suspended_reason),
  h("p", { class: "muted" }, "Pour en parler : ", h("a", { href: "mailto:" + CONTACT }, CONTACT)), btn("Se déconnecter", signOut)));

// ───────────────────────── Cartes de soirée ─────────────────────────
function spots(e) {
  if (e.full) return h("span", { class: "badge muted" }, "Complet");
  return e.left === 1 ? h("span", { class: "badge primary" }, "Il manque 1 joueur") : h("span", { class: "badge success" }, `${e.left} places`);
}
const waitlisted = (e) => e.status === "pending" && e.full;
function statusBadge(e) { const [t, i, c] = STATUS[e.status]; return h("span", { class: "badge " + c }, icon(i), waitlisted(e) ? "Liste d'attente" : t); }
function seats(e) {
  const box = h("span", { class: "seats", role: "img", "aria-label": `${plural(e.taken, "joueur", "joueurs")} sur ${e.max}` });
  for (let i = 0; i < Math.min(8, e.max); i++) box.append(h("i", { class: i < e.taken ? ["", "b", "c"][i % 3] : "free" }));
  if (e.max > 8) box.append(h("span", { class: "tiny muted" }, `+${e.max - 8}`));
  return box;
}
const venueIcon = (e) => h("span", { class: "venue" + (e.home ? " home" : ""), role: "img", "aria-label": e.home ? "Chez un particulier" : "Lieu public" }, icon(e.home ? "home" : "place"));
function eventCard(e, showStatus) {
  const unread = S.unread[e.id] || 0;
  return h("a", { class: "card event", href: "#/soiree/" + e.id },
    h("div", { class: "row" }, showStatus && e.status ? statusBadge(e) : spots(e), h("span", { class: "grow" }), venueIcon(e)),
    h("h2", null, e.title), e.games.length > 0 && h("div", null, e.games.join(" · ")),
    h("div", { class: "small muted" }, icon("user"), ` Organisé par ${e.host}`),
    h("div", { class: "small muted row wrap", style: "gap:2px 14px" }, h("span", null, icon("cal"), ` ${day(e.start, true)} · ${time(e.start)}${e.end ? " – " + time(e.end) : ""}`), h("span", null, icon("loc"), ` ${[distanceText(e), e.city].filter(Boolean).join(" · ")}`)),
    e.recurrence && h("div", { class: "small primary" }, icon("repeat"), " ", recurrenceText(e.recurrence, e.start)),
    h("div", { class: "row" }, seats(e), h("span", { class: "grow" }), unread > 0 && h("span", { class: "count", "aria-label": `${unread} messages non lus` }, unread)));
}

// ───────────────────────── Autour de moi ─────────────────────────
function inWeekend(d) {
  const now = new Date(), wd = now.getDay();
  const sat = plusDays(now, wd === 0 ? -1 : 6 - wd);
  return sameDay(d, sat) || sameDay(d, plusDays(sat, 1));
}
const fold = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
function filtered(when) {
  const words = fold(S.search).trim();
  return (S.events || []).filter((e) => !e.started
    && (S.venue === "all" || (S.venue === "home") === e.home)
    && (when === "all" || (when === "tonight" ? sameDay(e.start, new Date()) : inWeekend(e.start)))
    && (!words || fold([e.title, e.city, e.venue || "", ...e.games].join(" ")).includes(words)))
    .sort((a, b) => sort === "date" ? a.start - b.start : km(here(), a) - km(here(), b));
}
const areaName = () => area?.mode === "city" ? area.name : area?.mode === "geo" && S.pos ? "Autour de ma position" : "Paris (par défaut)";
const areaPlace = () => area?.mode === "city" ? `autour de ${area.name}` : area?.mode === "geo" && S.pos ? "près de toi" : "autour de Paris";

function listScreen() {
  const body = h("div", { class: "stack" });
  const head = h("p", { style: "font-size:1.2rem" });
  const chips = h("div", { class: "chips" });
  const draw = () => {
    const tonight = filtered("tonight").length;
    head.textContent = tonight ? `${plural(tonight, "soirée", "soirées")} ${areaPlace()} ce soir.` : "Trouve ta prochaine partie.";
    fill(chips, [["all", "Tout"], ["tonight", "Ce soir"], ["weekend", "Ce week-end"]].map(([v, t]) => h("button", { type: "button", class: "chip", "aria-pressed": String(S.when === v), onclick: () => { S.when = v; draw(); } }, t)));
    if (!S.events) return fill(body, S.eventsFailed ? empty("Impossible de charger", NETWORK, btn("Réessayer", async () => { fill(body, spinner()); await loadEvents(); draw(); }, "main")) : spinner());
    const list = filtered(S.when);
    fill(body, list.length ? list.map((e) => eventCard(e)) : empty(S.search || S.venue !== "all" ? "Aucune soirée ne correspond à ta recherche." : `Pas encore de soirée ${areaPlace()}${S.when === "all" ? "" : S.when === "tonight" ? " ce soir" : " ce week-end"}. Et si tu lançais la première ?`, null, h("a", { class: "btn main", href: "#/creer" }, "Lancer ma soirée")));
  };
  screen(topBar(h("span", null, "Tire une chaise", h("span", { class: "primary" }, ".")), { left: h("button", { type: "button", class: "round" + (S.venue !== "all" ? " dot" : ""), "aria-label": "Trier et filtrer", onclick: () => filterSheet(render) }, icon("filter")), right: createButton() }),
    h("main", { class: "page stack" },
      h("div", { class: "search" }, icon("search"), h("input", { type: "search", placeholder: "Jeu, lieu, ville…", "aria-label": "Rechercher", value: S.search, oninput: (e) => { S.search = e.target.value; draw(); } })),
      head, h("div", null, h("button", { type: "button", class: "link", onclick: citySheet }, icon("loc"), areaName(), icon("down"))),
      !area && h("div", { class: "card stack" }, h("p", null, "Où cherches-tu une table ?"), h("div", { class: "row wrap" }, btn("Autour de moi", useMyPosition, "main", "loc"), btn("Choisir ma ville", citySheet))),
      area?.mode === "geo" && S.geoError && h("div", { class: "card stack small" }, "Ta position n'est pas disponible. En attendant, voici les soirées autour de Paris.", h("div", null, btn("Choisir ma ville", citySheet))),
      chips, body), tabs("list"));
  draw();
}
function filterSheet(done) {
  sheet("Trier et filtrer", (close) => {
    const choice = (name, cur, set, options) => h("div", { class: "card list" }, options.map(([v, t]) => h("label", { class: "check item" }, h("input", { type: "radio", name, checked: cur === v, onchange: () => set(v) }), t)));
    return [h("h3", null, "Trier"), choice("sort", sort, (v) => { sort = v; store.set("sort", v); }, [["distance", "Les plus proches"], ["date", "Les plus tôt"]]),
      h("h3", null, "Type de lieu"), choice("venue", S.venue, (v) => { S.venue = v; }, [["all", "Tous les lieux"], ["public", "Lieu public"], ["home", "Chez un particulier"]]), btn("Voir les soirées", () => { close(); done(); }, "main wide")];
  });
}
async function changeArea(a) { area = a; store.set("area", a); S.events = null; render(); await loadEvents(); redrawLists(); }
const redrawLists = () => { if (["", "carte", "mes"].includes(parts()[0]) && !document.querySelector("dialog") && document.activeElement?.type !== "search") render(); };
function locate() {
  return new Promise((done) => {
    if (!navigator.geolocation) { S.geoError = true; return done(false); }
    navigator.geolocation.getCurrentPosition((p) => { S.pos = { lat: p.coords.latitude, lon: p.coords.longitude }; S.geoError = false; done(true); }, () => { S.geoError = true; done(false); }, { timeout: 10000, maximumAge: 600000 });
  });
}
async function useMyPosition() { toast("Recherche de ta position…"); await locate(); document.getElementById("banner").replaceChildren(); changeArea({ mode: "geo" }); }

// Villes et adresses : service public de l'IGN (Géoplateforme), sans compte ni pistage.
async function geocode(text, cities, signal) {
  const u = new URL(GEO + "/geocodage/search");
  u.search = new URLSearchParams({ q: text, limit: "6", autocomplete: "1", ...(cities ? { type: "municipality" } : {}) });
  const r = await fetch(u, { signal });
  if (!r.ok) throw new Error("geocode");
  return (await r.json()).features.map(({ geometry: g, properties: p }) => {
    const arr = (p.district || "").match(/^(Paris|Lyon|Marseille) (\d+er?)/);
    return { label: p.label, detail: p.context, type: p.type, city: arr ? `${arr[1]} ${arr[2]}` : p.city || p.name, lon: g.coordinates[0], lat: g.coordinates[1] };
  });
}
function searchBox(placeholder, cities, pick) {
  const out = h("div", { class: "card list", hidden: true }), note = h("p", { class: "small muted" });
  let timer, ctl;
  const input = h("input", { type: "search", placeholder, "aria-label": placeholder, autocomplete: "off", oninput: () => {
    clearTimeout(timer); ctl?.abort(); const t = input.value.trim(); note.textContent = "";
    if (t.length < 3) { out.hidden = true; return; }
    timer = setTimeout(async () => {
      ctl = new AbortController();
      try {
        const found = (await geocode(t, cities, ctl.signal)).filter((x) => cities || x.type !== "municipality");
        fill(out, found.map((x) => h("button", { type: "button", class: "item", onclick: () => pick(x) }, icon("loc"), h("span", null, x.label, h("br"), h("span", { class: "small muted" }, x.detail)))));
        out.hidden = !found.length;
        note.textContent = found.length ? "" : cities ? "Aucune ville trouvée (en France)." : "Aucune adresse trouvée. Écris le numéro, la rue et la ville.";
      } catch (e) { if (e.name !== "AbortError") note.textContent = "La recherche n'a pas fonctionné. " + NETWORK; }
    }, 300);
  } });
  return [h("div", { class: "search" }, icon("search"), input), note, out];
}
const citySheet = () => sheet("Chercher autour de…", (close) => [btn("Autour de ma position", () => { close(); useMyPosition(); }, "wide", "loc"), ...searchBox("Ville ou code postal", true, (x) => { close(); changeArea({ mode: "city", name: x.city, lat: x.lat, lon: x.lon }); })]);

// ───────────────────────── Carte ─────────────────────────
function makeMap(el, options) {
  const m = L.map(el, { attributionControl: true, ...options });
  m.attributionControl.setPrefix(false);
  L.tileLayer(GEO + "/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&TILEMATRIXSET=PM&FORMAT=image/png&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}", { maxZoom: 18, minZoom: 3, attribution: "© IGN Géoplateforme" }).addTo(m);
  leave.push(() => m.remove());
  return m;
}
const pin = (e) => L.divIcon({ html: h("div", { class: "pin" + (e.home ? " home" : "") }, icon(e.home ? "home" : "place")), className: "", iconSize: [34, 34], iconAnchor: [17, 17] });
function mapScreen() {
  const el = h("div", { class: "map big" }), under = h("div", { class: "small muted" }, "Touche une épingle. Chez un particulier, la position est approximative.");
  screen(topBar("Carte", { right: createButton() }), h("main", { class: "page stack" }, el, under, h("div", null, link(areaName(), citySheet, "loc"))), tabs("map"));
  const list = filtered("all"), c = here();
  const m = makeMap(el, {}).setView([c.lat, c.lon], 11);
  if (list.length) {
    // On cadre sur les soirées les plus proches, pour ne pas tout écraser si l'une d'elles est loin.
    const close = [...list].sort((a, b) => km(c, a) - km(c, b)).slice(0, 12);
    m.fitBounds(L.latLngBounds(close.map((e) => [e.lat, e.lon])).pad(.2), { maxZoom: 14 });
  }
  const groups = new Map();
  for (const e of list) { const k = e.lat.toFixed(4) + e.lon.toFixed(4); groups.set(k, [...(groups.get(k) || []), e]); }
  for (const g of groups.values()) L.marker([g[0].lat, g[0].lon], { icon: pin(g[0]), title: g[0].title, alt: g[0].title }).addTo(m).on("click", () => sheet(g.length > 1 ? "Soirées à cet endroit" : "Soirée", g.map((e) => eventCard(e))));
}

// ───────────────────────── Fiche d'une soirée ─────────────────────────
const section = (title, ...kids) => h("section", { class: "stack" }, h("h2", null, title), kids);
const infoRow = (ic, title, sub) => h("div", { class: "info" }, icon(ic), h("div", null, h("strong", null, title), sub && h("div", { class: "small muted pre" }, sub)));
const hours = (e) => e.end ? `de ${time(e.start)} à ${time(e.end)} environ` : `à ${time(e.start)}`;
const reqLabels = (r) => [r.age && "Compte de plus de 7 jours", r.reliable && "Pas d'absences répétées", r.exp && "Au moins 1 soirée honorée"].filter(Boolean);
const eventURL = (e) => APP_URL + "#/soiree/" + e.id;

function shareSheet(title, url, text) {
  const code = qrcode(0, "M"); code.addData(url); code.make();
  const box = h("div", { class: "qr", role: "img", "aria-label": "QR code à scanner" });
  box.innerHTML = code.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); // dessin produit ici, sans texte de joueur
  const full = text + "\n" + url;
  sheet(title, () => [h("p", { class: "center muted" }, "Fais scanner ce code, ou envoie le lien."), box,
    navigator.share && btn("Envoyer le lien", () => navigator.share({ text: full }).catch(() => {}), "main wide", "share"),
    btn("Copier le message", async (e) => { try { await navigator.clipboard.writeText(full); e.target.textContent = "Copié !"; } catch { alertBox(full, "Copie ce message"); } }, "wide", "doc")]);
}
const shareApp = () => shareSheet("Inviter un ami", APP_URL, "Des soirées jeux de société près de chez toi : viens t'asseoir à table avec Tire une chaise !");
function shareEvent(e) {
  // À domicile : jamais l'adresse, seulement la ville.
  const where = e.home ? `${e.city}, chez un particulier` : [e.venue, e.address].filter(Boolean).join(", ");
  shareSheet("Partager cette soirée", eventURL(e), [`Ça te dit, une soirée jeux ? « ${e.title} »`, `📅 ${day(e.start) === "Demain" || day(e.start) === "Aujourd'hui" ? cap(F.long.format(e.start)) : day(e.start)}, ${hours(e)}`, e.games.length && `🎲 ${e.games.join(", ")}`, `📍 ${where}`, "Demande ta place ici :"].filter(Boolean).join("\n"));
}
async function warnSomeone(e) {
  const text = [`Je vais à une soirée jeux de société : « ${e.title} »`, `📅 ${cap(F.long.format(e.start))} à ${time(e.start)}`, `📍 ${[e.venue, e.address || e.city].filter(Boolean).join(", ")}`,
    e.status === "host" ? `C'est moi qui organise, ${plural(e.taken, "joueur prévu", "joueurs prévus")}.` : `Organisée par ${e.host}.`].join("\n");
  if (navigator.share) return navigator.share({ text }).catch(() => {});
  try { await navigator.clipboard.writeText(text); toast("Message copié : colle-le dans un SMS ou un e-mail."); } catch { alertBox(text, "Copie ce message"); }
}
function calendarSheet(e) {
  const z = (d) => d.toISOString().replace(/[-:]|\.\d{3}/g, ""), end = e.end || new Date(+e.start + 3 * 36e5);
  const place = [e.venue, e.address || e.city].filter(Boolean).join(", ");
  const g = "https://calendar.google.com/calendar/render?" + new URLSearchParams({ action: "TEMPLATE", text: e.title, dates: `${z(e.start)}/${z(end)}`, location: place, details: eventURL(e) });
  const esc = (s) => s.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//RVG Studio//Tire une chaise//FR", "BEGIN:VEVENT", `UID:${e.id}@tireunechaise`, `DTSTAMP:${z(new Date())}`, `DTSTART:${z(e.start)}`, `DTEND:${z(end)}`, `SUMMARY:${esc(e.title)}`, `LOCATION:${esc(place)}`, `DESCRIPTION:${esc(eventURL(e))}`, "END:VEVENT", "END:VCALENDAR", ""].join("\r\n");
  sheet("Ajouter au calendrier", (close) => {
    const u = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
    return [h("a", { class: "btn wide main", href: u, download: "soiree-jeux.ics", onclick: () => setTimeout(close, 500) }, icon("cal"), "Calendrier du téléphone (Apple, Outlook…)"), h("a", { class: "btn wide", href: g, target: "_blank", rel: "noopener noreferrer" }, "Google Agenda")];
  });
}

function detailScreen(e, id) {
  const hostPhoto = h("span", null, avatar(e.host, null, 36));
  cards([e.hostId]).then((c) => { if (c[e.hostId]?.photo_path) fill(hostPhoto, avatar(e.host, c[e.hostId].photo_path, 36)); }).catch(() => {});
  const mapEl = h("div", { class: "map" });
  const people = h("div", { class: "stack" }, spinner());
  const directions = e.address && (/iPhone|iPad|Macintosh/.test(navigator.userAgent) ? "https://maps.apple.com/?daddr=" : "https://www.google.com/maps/dir/?api=1&destination=") + encodeURIComponent(e.address);
  const unread = S.unread[e.id] || 0;
  screen(topBar("", { left: backTo("/"), right: h("button", { type: "button", class: "round", "aria-label": "Plus d'options", onclick: () => eventMenu(e) }, icon("more")) }),
    h("main", { class: "page stack l", style: e.status === "host" ? "" : "padding-bottom:190px" },
      h("div", { class: "stack s" }, h("div", { class: "row small " + (e.home ? "" : "primary") }, icon(e.home ? "home" : "place"), h("strong", null, e.home ? "Chez un particulier" : "Lieu public")), h("h1", null, e.title),
        h("button", { type: "button", class: "row muted", style: "min-height:44px", onclick: () => playerSheet(e.hostId, e.host) }, hostPhoto, `Organisé par ${e.host}`, icon("next"))),
      h("div", { class: "card stack" }, infoRow("cal", day(e.start), hours(e)), e.recurrence && infoRow("repeat", recurrenceText(e.recurrence, e.start), "Soirée régulière : la date suivante paraît quand celle-ci commence."),
        infoRow("users", `${e.taken} / ${e.max} joueurs`, e.full ? "Complet" : plural(e.left, "place restante", "places restantes")), infoRow("star", LEVELS[e.level] || LEVELS.all_levels),
        reqLabels(e.req).length > 0 && infoRow("lock", "Conditions pour demander", reqLabels(e.req).join("\n")), infoRow("loc", distanceText(e) || e.city, distanceText(e) && e.city)),
      !e.started && h("div", { class: "row wrap" }, btn("Partager cette soirée", () => shareEvent(e), "", "share"), e.member && btn("Au calendrier", () => calendarSheet(e), "", "cal")),
      e.games.length > 0 && section("Jeux prévus", h("div", { class: "chips" }, e.games.map((g) => h("span", { class: "tag" }, g)))),
      e.details && section("Description", h("p", { class: "pre" }, e.details)),
      section("Lieu", mapEl, h("strong", null, e.home ? `Chez ${e.host} · ${e.city}` : e.venue || e.city),
        e.address ? [e.home && h("p", { class: "small success" }, icon("ok"), " Adresse exacte visible car tu fais partie de la soirée."), h("p", { class: "muted" }, e.address), h("a", { class: "link", href: directions, target: "_blank", rel: "noopener noreferrer" }, icon("loc"), "Itinéraire")]
          : h("p", { class: "small muted" }, icon("lock"), " Lieu approximatif (zone de 500 m). L'adresse exacte est communiquée uniquement aux participants acceptés.")),
      e.member && !e.started && h("div", { class: "card stack" }, h("h3", null, icon("shield"), " Ta sécurité"), h("p", { class: "small muted" }, "Envoie à un proche le lieu, l'heure et le nom de l'organisateur."), h("div", { class: "row wrap" }, btn("Prévenir un proche", () => warnSomeone(e), "main", "send"), btn("Conseils", () => tipsSheet()))),
      e.status === "host" && section(e.started ? "Après la soirée" : "Participants", people),
      e.status === "accepted" && section(e.started ? "Qui était là" : "Qui vient ?", people),
      section("Discussion", e.member ? h("a", { class: "card item", href: "#/chat/" + e.id }, h("span", { class: "primary" }, icon("chat")), h("span", { class: "grow" }, h("strong", null, "Ouvrir le chat de groupe"), h("br"), h("span", { class: "small " + (unread ? "primary" : "muted") }, unread ? plural(unread, "nouveau message", "nouveaux messages") : "Avec l'organisateur et les joueurs acceptés")), icon("next"))
        : h("p", { class: "small muted" }, icon("lock"), " Le chat de groupe s'ouvre une fois ta participation acceptée par l'organisateur."))),
    e.status === "host" ? tabs("mine") : joinBar(e));
  const m = makeMap(mapEl, { zoomControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false, boxZoom: false, keyboard: false }).setView([e.lat, e.lon], 14);
  if (e.home) L.circle([e.lat, e.lon], { radius: 500, color: getComputedStyle(document.body).getPropertyValue("--primary"), weight: 1.5, interactive: false }).addTo(m);
  else L.marker([e.lat, e.lon], { icon: pin(e), interactive: false }).addTo(m);
  if (e.status === "host") hostPanel(e, people, id); else if (e.status === "accepted") membersPanel(e, people, id);
}
/** Après une action : on recharge tout, puis on réaffiche l'écran où l'on est. */
async function changed(path) { await refresh(); if (path) return go(path); const y = scrollY; render(); scrollTo(0, y); setTimeout(() => scrollTo(0, y), 600); }

function joinBar(e) {
  const foot = (...k) => h("div", { class: "foot" }, h("div", { class: "stack s" }, k));
  if (e.started) return foot(h("p", { class: "center muted" }, e.status === "accepted" ? "Soirée passée · merci d'être venu !" : "Cette soirée a déjà commencé"));
  if (e.status === "invited") {
    const answer = (accept, b) => run(b, async () => { await rpc("answer_invitation", { p_event_id: e.id, p_accept: accept }); await changed(accept ? null : "/mes"); });
    const no = btn("Décliner", async () => {
      if (!e.series) return answer(false, no);
      const a = await confirmBox("Décliner l'invitation ?", `${e.host} ne sera pas prévenu.`, [["Décliner cette date", "one", ""], ["Ne plus m'inviter à cette série", "all"]]);
      if (a === "one") answer(false, no); if (a === "all") run(no, async () => { await rpc("leave_series", { p_series_id: e.series }); await changed("/mes"); });
    }, "grow");
    const yes = btn("Rejoindre", () => withTips(() => answer(true, yes)), "main grow", "ok"); yes.disabled = e.full;
    return foot(h("strong", { class: "primary" }, icon("mail"), ` ${e.host} t'invite à sa soirée`), h("div", { class: "row" }, no, yes), e.full && h("p", { class: "small muted" }, "La soirée est complète pour l'instant."));
  }
  if (e.status === "pending" || e.status === "accepted") {
    const mine = e.status === "accepted";
    const b = btn(mine ? "Quitter la soirée" : "Annuler ma demande", async () => {
      if (await confirmBox(mine ? "Quitter la soirée ?" : "Annuler ta demande ?", mine ? "Ta place sera libérée et l'organisateur sera prévenu." : null, [[mine ? "Quitter" : "Annuler la demande", true]])) run(b, async () => { await q(sb.from("event_participants").delete().eq("event_id", e.id).eq("user_id", S.user.id)); await changed(); });
    }, "red wide");
    return foot(h("strong", { class: "center " + (mine ? "success" : "warning") }, icon(STATUS[e.status][1]), waitlisted(e) ? " Tu es sur la liste d'attente" : mine ? " Tu participes à cette soirée" : " Demande envoyée, en attente de l'organisateur"), b);
  }
  if (e.status === "declined") return foot(h("p", { class: "center muted" }, "Demande non retenue. D'autres tables t'attendent !"));
  if (e.blocker) return foot(h("p", { class: "small muted" }, icon("lock"), " ", e.blocker));
  return foot(btn(e.full ? "Rejoindre la liste d'attente" : "Demander à participer", () => withTips(() => joinSheet(e)), "main wide big", e.full ? "wait" : "chair"));
}
function joinSheet(e) {
  sheet(e.full ? "Liste d'attente" : "Demander une place", (close) => {
    const count = h("span", null, "0/200"), text = h("textarea", { maxLength: 200, placeholder: "Ex. : Salut, je débute, c'est possible de venir ?", oninput: () => { count.textContent = text.value.length + "/200"; } });
    const b = btn("Envoyer ma demande", async () => {
      if (await run(b, () => q(sb.from("event_participants").insert({ event_id: e.id, user_id: S.user.id, message: text.value.trim() || null })))) { close(); await changed(); toast("Demande envoyée ! Reviens ici voir la réponse : le site n'envoie pas de notification."); }
    }, "main wide big", "chair");
    return [h("label", { class: "f" }, "Un petit mot (facultatif)", text), h("p", { class: "small muted" }, `Seul ${e.host} le lira. `, count), e.full && h("p", { class: "small muted" }, icon("wait"), ` La soirée est complète. Si une place se libère, ${e.host} pourra accepter ta demande.`), b];
  });
}
async function eventMenu(e) {
  const host = e.status === "host";
  sheet("Options", (close) => {
    const it = (ic, t, f, cls = "") => h("button", { type: "button", class: "item " + cls, onclick: () => { close(); f(); } }, icon(ic), t);
    return h("div", { class: "card list" }, !e.started && it("share", "Partager cette soirée", () => shareEvent(e)), e.member && it("send", "Prévenir un proche", () => warnSomeone(e)),
      host && !e.started && [it("edit", "Modifier la soirée", () => go("/modifier/" + e.id)),
        e.series && it("repeat", "Arrêter la série", async () => { if (await confirmBox("Arrêter la série ?", "Cette date reste prévue, mais aucune nouvelle date ne sera publiée ensuite.", [["Arrêter la série", true]])) run(null, async () => { await rpc("stop_series", { p_series_id: e.series }); await changed(); }); }),
        it("trash", e.series ? "Annuler cette date" : "Annuler la soirée", async () => {
          const a = await confirmBox(e.series ? "Annuler cette date ?" : "Annuler la soirée ?", e.series ? "Cette date sera supprimée pour tous les participants. Si la série continue, la date suivante sera publiée dans quelques minutes." : "La soirée sera supprimée pour tous les participants. Cette action est définitive.",
            e.series ? [["Annuler cette date seulement", "one"], ["Annuler et arrêter la série", "all"]] : [["Annuler la soirée", "one"]]);
          if (a) run(null, async () => { if (a === "all") await rpc("stop_series", { p_series_id: e.series }); await q(sb.from("events").delete().eq("id", e.id)); await changed("/mes"); }, "La soirée n'a pas pu être annulée. Réessaie.");
        }, "danger")],
      !host && [it("flag", "Signaler la soirée", () => reportSheet({ event_id: e.id }, "Signaler la soirée", ["fake_event", "inappropriate", "spam", "harassment", "other"])), it("hand", `Bloquer ${e.host}`, () => block(e.hostId, e.host, "/"), "danger")]);
  });
}
async function block(userId, name, path) {
  if (!await confirmBox(`Bloquer ${name} ?`, BLOCK_TEXT, [["Bloquer", true]])) return;
  await run(null, async () => { await q(sb.from("user_blocks").insert({ blocked_id: userId })); await changed(path); }, "Le blocage n'a pas fonctionné. Réessaie.");
}

// Qui vient ? (joueurs acceptés)
async function membersPanel(e, box, id) {
  try {
    const list = await rpc("event_members", { p_event_id: e.id }), c = await cards(list.map((m) => m.user_id));
    if (id !== drawn) return;
    fill(box, h("div", { class: "card list" }, list.map((m) => h("button", { type: "button", class: "item", onclick: () => playerSheet(m.user_id, m.display_name) }, avatar(m.display_name, c[m.user_id]?.photo_path, 40),
      h("span", { class: "grow" }, h("strong", null, m.user_id === S.user.id ? "Toi" : nameAge(c[m.user_id] || m)), m.blocked_by_me ? h("div", { class: "small warning" }, "Joueur que tu as bloqué") : m.is_host && h("div", { class: "small primary" }, "Organise la soirée")), icon("next")))));
  } catch { if (id === drawn) fill(box, h("p", { class: "small muted" }, "La liste n'a pas pu être chargée. " + NETWORK)); }
}
// Demandes et joueurs (organisateur)
async function hostPanel(e, box, id) {
  let list, c, marks = {}, invited = [];
  try {
    list = await q(sb.from("event_participants").select("user_id, status, created_at, message, profiles(display_name)").eq("event_id", e.id).order("created_at"));
    [c, marks, invited] = await Promise.all([cards(list.filter((p) => p.status !== "declined").map((p) => p.user_id)),
      e.started ? q(sb.from("event_attendance").select("user_id, attended").eq("event_id", e.id)).then((r) => Object.fromEntries(r.map((x) => [x.user_id, x.attended]))) : {},
      e.started ? [] : q(sb.from("event_invitations").select("user_id, profiles(display_name)").eq("event_id", e.id))]);
  } catch { if (id === drawn) fill(box, h("p", { class: "small muted" }, "La liste n'a pas pu être chargée. " + NETWORK)); return; }
  if (id !== drawn) return;
  const pending = list.filter((p) => p.status === "pending"), accepted = list.filter((p) => p.status === "accepted");
  const name = (p) => p.profiles?.display_name || "Joueur";
  const setStatus = (p, status, b) => run(b, async () => { await q(sb.from("event_participants").update({ status }).eq("event_id", e.id).eq("user_id", p.user_id)); await changed(); });
  const menu = (p) => h("button", { type: "button", class: "btn icon", "aria-label": `Options pour ${name(p)}`, onclick: () => sheet(name(p), (close) => {
    const it = (ic, t, f, cls) => h("button", { type: "button", class: "item " + (cls || ""), onclick: () => { close(); f(); } }, icon(ic), t);
    return h("div", { class: "card list" }, p.status === "accepted" && !e.started && it("x", "Retirer de la soirée", async () => { if (await confirmBox(`Retirer ${name(p)} ?`, "Il n'aura plus accès à l'adresse ni à la discussion.", [["Retirer", true]])) run(null, async () => { await q(sb.from("event_participants").delete().eq("event_id", e.id).eq("user_id", p.user_id)); await changed(); }); }, "danger"),
      it("flag", "Signaler", () => reportUser(p.user_id, name(p))), it("hand", "Bloquer", () => block(p.user_id, name(p)), "danger"));
  }) }, icon("more"));
  const row = (p, ...actions) => {
    const k = c[p.user_id];
    return h("div", { class: "card stack s" }, h("div", { class: "row" }, h("button", { type: "button", class: "row grow", onclick: () => playerSheet(p.user_id, name(p)) }, avatar(name(p), k?.photo_path, 44),
      h("span", { class: "grow" }, h("strong", null, k ? nameAge(k) : name(p)), h("div", { class: "tiny " + (poor(k) ? "warning" : "muted") }, reliability(k) || "Voir la fiche"))), actions),
      p.status === "pending" && p.message && h("p", { class: "pre" }, h("em", null, `« ${p.message} »`)));
  };
  if (e.started) {
    const mark = (p, v, ic, label, cls) => { const b = h("button", { type: "button", class: "btn icon " + (marks[p.user_id] === v ? cls : ""), "aria-label": `${label} : ${name(p)}`, "aria-pressed": String(marks[p.user_id] === v), onclick: () => run(b, async () => { await rpc("set_attendance", { p_event_id: e.id, p_user_id: p.user_id, p_attended: v }); await hostPanel(e, box, id); }) }, icon(ic)); return b; };
    return fill(box, h("h3", null, `Qui est venu ? (${accepted.length})`), h("p", { class: "small muted" }, "Indique qui était présent. Ça construit la fiabilité de chacun, visible des autres organisateurs. Tu as 7 jours, et tu peux corriger."),
      accepted.length ? accepted.map((p) => row(p, mark(p, false, "x", "Absent", "red"), mark(p, true, "ok", "Présent", "ok"), menu(p))) : h("p", { class: "small muted" }, "Aucun joueur accepté pour cette soirée."));
  }
  fill(box, h("h3", null, `${e.full && pending.length ? "Liste d'attente" : "Demandes en attente"} (${pending.length})`),
    pending.length ? pending.map((p) => {
      const no = h("button", { type: "button", class: "btn icon", "aria-label": `Refuser ${name(p)}`, onclick: () => setStatus(p, "declined", no) }, icon("x"));
      const yes = h("button", { type: "button", class: "btn icon ok", "aria-label": `Accepter ${name(p)}`, disabled: e.full, onclick: () => setStatus(p, "accepted", yes) }, icon("ok"));
      return row(p, no, yes, menu(p));
    }) : h("p", { class: "small muted" }, "Aucune demande pour l'instant."),
    e.full && pending.length > 0 && h("p", { class: "small muted" }, "Ta soirée est complète : augmente le nombre de places ou retire un joueur pour en accepter d'autres."),
    h("h3", null, `Joueurs acceptés (${accepted.length})`), accepted.length ? accepted.map((p) => row(p, menu(p))) : h("p", { class: "small muted" }, "Personne pour l'instant."),
    invited.length > 0 && [h("h3", null, `Invitations envoyées (${invited.length})`), h("p", { class: "small muted" }, invited.map(name).join(", ") + " · en attente de leur réponse.")]);
}

// ───────────────────────── Fiche joueur, signalement, conseils ─────────────────────────
function playerSheet(userId, name) {
  sheet("Fiche joueur", (close, inner) => {
    Promise.all([cards([userId]), q(sb.from("user_games").select("name").eq("user_id", userId)).catch(() => [])]).then(([all, games]) => {
      const c = all[userId]; if (!c) throw new Error("vide");
      const chips = (title, list) => list?.length > 0 && h("div", { class: "stack s" }, h("h3", null, title), h("div", { class: "chips" }, list.map((x) => h("span", { class: "tag" }, x))));
      const stat = (n, a, b) => h("div", { class: "card center grow" }, h("strong", null, n || 0), h("div", { class: "tiny muted" }, n > 1 ? b : a));
      fill(inner, h("div", { class: "stack s center" }, h("div", null, avatar(c.display_name, c.photo_path, 110)), h("h2", null, nameAge(c)), h("p", { class: "small muted" }, "Membre depuis ", F.month.format(new Date(c.member_since)))),
        c.is_visible ? [h("div", { class: "row" }, stat(c.hosted_count, "soirée organisée", "soirées organisées"), stat(c.joined_count, "participation", "participations")),
          h("p", { class: "center " + (poor(c) ? "warning" : reliability(c) ? "success" : "muted") }, reliability(c) || "Pas encore de présence notée"),
          c.bio && h("div", { class: "stack s" }, h("h3", null, "Présentation"), h("p", { class: "pre" }, c.bio)), chips("Styles de jeu", (c.play_styles || []).map((s) => STYLES[s]).filter(Boolean)), chips("Jeux préférés", c.favorite_games)]
          : h("p", { class: "small muted center" }, "Tu verras la fiche complète de ce joueur quand vous participerez à la même soirée."),
        chips(`Sa ludothèque (${plural(games.length, "jeu", "jeux")})`, games.map((g) => g.name).sort((a, b) => a.localeCompare(b, "fr"))),
        userId !== S.user.id && h("div", { class: "row wrap" }, btn("Signaler", () => { close(); reportUser(userId, c.display_name); }, "", "flag"), btn("Bloquer", () => { close(); block(userId, c.display_name, "/"); }, "red", "hand")));
    }).catch(() => fill(inner, h("p", null, "Fiche indisponible. " + NETWORK)));
    return spinner();
  });
}
const reportUser = (id, name) => reportSheet({ reported_user_id: id }, `Signaler ${name}`, ["harassment", "inappropriate_photo", "fake_profile", "inappropriate", "spam", "other"]);
function reportSheet(target, title, reasons, quote) {
  sheet(title, (close, inner) => {
    let reason = null;
    const details = h("textarea", { maxLength: 1000, placeholder: "Ce qui s'est passé (facultatif)", "aria-label": "Détails" });
    const b = btn("Envoyer", async () => {
      if (await run(b, () => q(sb.from("reports").insert({ ...target, reason, details: details.value.trim() })))) fill(inner, h("p", null, "Merci pour ton signalement. Nous allons l'examiner. Si tu ne veux plus avoir affaire à cette personne, tu peux aussi la bloquer."), btn("Fermer", close, "main wide"));
    }, "main wide");
    b.disabled = true;
    return [quote && h("p", { class: "card pre" }, quote), h("h3", null, "Pourquoi ?"), h("div", { class: "card list" }, reasons.map((r) => h("label", { class: "check item" }, h("input", { type: "radio", name: "reason", onchange: () => { reason = r; b.disabled = false; } }), REASONS[r]))), details, h("p", { class: "small muted" }, "La personne signalée ne saura pas que c'est toi."), b];
  });
}
const TIPS = [["user", "Regarde la fiche des joueurs", "Photo, âge, ancienneté, fiabilité : prends le temps de la lire avant d'accepter quelqu'un ou d'aller chez lui."], ["place", "Pour une première fois, préfère un lieu public", "Bar à jeux, café, ludothèque : c'est plus simple pour faire connaissance."],
  ["send", "Préviens un proche", "Utilise « Prévenir un proche » dans la fiche de la soirée : il saura où tu es, quand, et avec qui."], ["loc", "Garde ton autonomie", "Prévois ton trajet aller et retour, et sens-toi libre de partir à tout moment."],
  ["chat", "Reste dans la discussion de la soirée", "Pas besoin de donner ton numéro ou tes réseaux sociaux. Méfie-toi de qui insiste pour discuter ailleurs."], ["hand", "Bloque et signale sans hésiter", "Un comportement gênant, insistant ou déplacé ? Bloque la personne et signale-la : nous examinons chaque signalement."],
  ["bell", "En cas de danger", "Appelle le 17 (police) ou le 112. Par SMS, le 114 si tu ne peux pas parler."]];
const tipsSheet = (then) => sheet("Conseils de sécurité", (close) => [h("p", { class: "muted" }, "Les soirées jeux sont faites pour s'amuser. Quelques réflexes simples pour que tout se passe bien :"), TIPS.map((t) => infoRow(...t)), then && btn("J'ai compris, continuer", () => { store.set("tips", true); close(); then(); }, "main wide big")]);
const withTips = (then) => store.get("tips") ? then() : tipsSheet(then);

// ───────────────────────── Chat ─────────────────────────
function chatScreen(e, id) {
  const box = h("div", { class: "chat" }, spinner());
  let last = null;
  const load = async () => {
    let rows;
    try { rows = (await q(sb.from("event_messages").select("id, sender_id, body, created_at, profiles(display_name)").eq("event_id", e.id).order("created_at", { ascending: false }).limit(300))).reverse(); }
    catch { if (id === drawn && last === null) fill(box, empty("Discussion indisponible", NETWORK, btn("Réessayer", load, "main"))); return; }
    if (id !== drawn) return;
    const key = rows.map((r) => r.id).join();
    if (key !== last) {
      const grew = last === null || rows.at(-1) && !last.includes(rows.at(-1).id);
      last = key;
      let prev;
      fill(box, rows.length ? rows.map((m) => {
        const d = new Date(m.created_at), me = m.sender_id === S.user.id, who = m.profiles?.display_name || "Joueur";
        const newDay = !prev || !sameDay(new Date(prev.created_at), d), showName = !me && (newDay || prev.sender_id !== m.sender_id);
        prev = m;
        return [newDay && h("p", { class: "center tiny muted", style: "margin-top:10px" }, day(d)), h("div", { class: "msg" + (me ? " me" : "") }, showName && h("div", { class: "tiny muted" }, who, m.sender_id === e.hostId && " · organise"),
          h("button", { type: "button", class: "bubble", "aria-label": `${me ? "Toi" : who} à ${time(d)} : ${m.body}. Options`, onclick: () => messageMenu(m, me, who) }, m.body), h("div", { class: "tiny muted" + (me ? " right" : "") }, time(d)))];
      }) : empty("Aucun message", "Lance la conversation : qui apporte quoi, à quelle heure on commence…"));
      if (grew) window.scrollTo(0, document.body.scrollHeight);
    }
    if (!document.hidden) { S.unread[e.id] = 0; rpc("mark_event_read", { p_event_id: e.id }).catch(() => {}); }
  };
  const messageMenu = (m, me, who) => sheet("Message", (close) => {
    const it = (ic, t, f, cls) => h("button", { type: "button", class: "item " + (cls || ""), onclick: () => { close(); f(); } }, icon(ic), t);
    return h("div", { class: "card list" }, it("doc", "Copier", () => navigator.clipboard?.writeText(m.body).catch(() => {})),
      me ? it("trash", "Supprimer", () => run(null, async () => { await q(sb.from("event_messages").delete().eq("id", m.id)); await load(); }, "Le message n'a pas pu être supprimé. Réessaie."), "danger")
        : [it("flag", "Signaler ce message", () => reportSheet({ message_id: m.id }, "Signaler ce message", ["harassment", "inappropriate", "spam", "other"], `${who} : ${m.body}`)), it("hand", `Bloquer ${who}`, () => block(m.sender_id, who, m.sender_id === e.hostId ? "/" : null), "danger")]);
  });
  const input = h("textarea", { rows: 1, maxLength: 1000, placeholder: "Message", "aria-label": "Message", style: "min-height:46px;max-height:130px;border-radius:22px;resize:none", oninput: () => { input.style.height = "auto"; input.style.height = input.scrollHeight + 2 + "px"; } });
  const send = h("button", { type: "button", class: "btn main icon", "aria-label": "Envoyer", onclick: async () => {
    const body = input.value.trim(); if (!body) return;
    if (await run(send, () => q(sb.from("event_messages").insert({ event_id: e.id, body })), "Ton message n'a pas pu être envoyé. " + NETWORK)) { input.value = ""; input.style.height = "auto"; await load(); }
    input.focus();
  } }, icon("send"));
  screen(topBar("Chat de groupe", { left: backTo("/soiree/" + e.id) }), h("main", { class: "page stack" }, h("p", { class: "card tiny muted" }, icon("lock"), " Seuls l'organisateur et les joueurs acceptés voient cette discussion. Touche un message pour le signaler."), box), h("div", { class: "foot" }, h("div", { class: "row", style: "align-items:flex-end" }, input, send)));
  load();
  const ch = sb.channel("event-chat-" + e.id).on("postgres_changes", { event: "INSERT", schema: "public", table: "event_messages", filter: `event_id=eq.${e.id}` }, load).subscribe();
  const timer = setInterval(() => { if (!document.hidden) load(); }, 20000); // filet de sécurité si le temps réel coupe
  leave.push(() => { sb.removeChannel(ch); clearInterval(timer); });
}

// ───────────────────────── Mes soirées et activité ─────────────────────────
function mineScreen() {
  const seg = S.segment || (S.mine.some((e) => e.status === "host" && !e.started) ? "host" : "join");
  const list = S.mine.filter((e) => (e.status === "host") === (seg === "host"));
  const next = list.filter((e) => !e.started).sort((a, b) => a.start - b.start), past = list.filter((e) => e.started).sort((a, b) => b.start - a.start);
  const news = S.activities.some((a) => !a.read_at);
  const b = (v, t) => h("button", { type: "button", "aria-pressed": String(seg === v), onclick: () => { S.segment = v; render(); } }, t);
  screen(topBar("Mes soirées", { left: h("a", { class: "round" + (news ? " dot" : ""), href: "#/activite", "aria-label": news ? "Activité, nouveautés" : "Activité" }, icon("bell")), right: createButton() }),
    h("main", { class: "page stack" }, h("div", { class: "seg" }, b("host", "J'organise"), b("join", "Je participe")), next.map((e) => eventCard(e, seg === "join")),
      past.length > 0 && [h("h3", { class: "muted", style: "margin-top:10px" }, seg === "host" ? "Terminées · note qui est venu" : "Terminées"), past.map((e) => eventCard(e, seg === "join"))],
      !list.length && (seg === "host" ? empty("Tu n'organises rien pour l'instant", "Lance ta propre soirée jeux : chez toi ou dans un lieu public.", h("a", { class: "btn main", href: "#/creer" }, "Créer une soirée"))
        : empty("Une place t'attend quelque part", "Les soirées que tu demandes à rejoindre apparaîtront ici.", h("a", { class: "btn main", href: "#/" }, "Trouver une soirée")))), tabs("mine"));
}
const ACT = { join_request: ["users", "primary"], request_accepted: ["ok", "success"], event_cancelled: ["x", "danger"], event_updated: ["cal", "warning"], invitation: ["mail", "primary"], invitation_accepted: ["ok", "success"], series_stopped: ["repeat", "muted"], request_declined: ["x", "muted"], player_removed: ["x", "danger"], player_left: ["out", "warning"] };
function activityText(a) {
  const who = a.actor_name || "Un joueur", t = `« ${a.event_title} »`, ch = a.changes || "";
  switch (a.kind) {
    case "join_request": return `${who} demande à rejoindre ${t}.`;
    case "request_accepted": return `Ta demande pour ${t} a été acceptée ! L'adresse et la discussion sont maintenant accessibles.`;
    case "event_cancelled": return `La soirée ${t} a été annulée par l'organisateur.`;
    case "event_updated": return `${who} a changé ${ch.includes("place") ? (ch.includes("date") ? "la date et le lieu" : "le lieu") : "la date"} de ${t}. Vérifie que tu es toujours disponible.`;
    case "invitation": return `${who} t'invite à ${t}. Touche pour répondre.`;
    case "invitation_accepted": return `${who} a accepté ton invitation pour ${t}.`;
    case "series_stopped": return `Ta série ${t} s'est arrêtée : personne ne s'est inscrit aux 3 dernières dates.`;
    case "request_declined": return `Ta demande pour ${t} n'a pas été retenue. D'autres tables t'attendent !`;
    case "player_removed": return `L'organisateur t'a retiré de ${t}. Tu n'as plus accès à l'adresse ni au chat.`;
    case "player_left": { const n = parseInt(ch.split(":")[1]) || 0; return `${who} ne vient plus à ${t}.` + (n ? ` ${plural(n, "joueur attend", "joueurs attendent")} ta réponse.` : ""); }
  }
}
const opens = (a) => a.kind !== "event_cancelled" && a.event_id;
function activityScreen() {
  const list = S.activities.filter((a) => ACT[a.kind]);
  screen(topBar("Activité", { left: backTo("/mes"), right: list.length > 0 && h("button", { type: "button", class: "round", "aria-label": "Tout effacer", onclick: async () => { if (await confirmBox("Effacer toute l'activité ?", null, [["Tout effacer", true]])) run(null, async () => { await q(sb.from("activities").delete().eq("recipient_id", S.user.id)); await loadActivity(); render(); }); } }, icon("trash")) }),
    h("main", { class: "page" }, list.length ? h("div", { class: "card list" }, list.map((a) => h(opens(a) ? "a" : "div", { class: "item", href: opens(a) ? "#/soiree/" + a.event_id : null }, h("span", { class: ACT[a.kind][1] }, icon(ACT[a.kind][0])), h("span", { class: "grow" }, a.read_at ? activityText(a) : h("strong", null, activityText(a)), h("div", { class: "tiny muted" }, ago(new Date(a.created_at))))))) : empty("Rien de nouveau", "Tu verras ici les demandes reçues, les réponses à tes demandes et les soirées annulées.")), tabs("mine"));
  if (list.some((a) => !a.read_at)) {
    const now = new Date().toISOString();
    q(sb.from("activities").update({ read_at: now }).is("read_at", null)).then(() => { S.activities = S.activities.map((a) => ({ ...a, read_at: a.read_at || now })); }).catch(() => {});
  }
}

// ───────────────────────── Créer / modifier une soirée ─────────────────────────
let draft = null;                      // la soirée en cours de saisie, gardée si on change d'écran
const localInput = (d) => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
function newDraft() { const d = plusDays(new Date(), 1); d.setHours(20, 0, 0, 0); return { title: "", games: "", details: "", start: localInput(d), duration: "", home: true, venue: "", place: null, max: 4, level: "all_levels", req: { age: false, reliable: true, exp: false }, reqTouched: false }; }
function eventForm(e) {
  const d = e ? { title: e.title, games: e.games.join(", "), details: e.details, start: localInput(e.start), duration: e.duration || "", home: e.home, venue: e.venue || "", place: { label: e.address || e.city, city: e.city }, placeEdited: false, max: e.max, level: e.level, req: { ...e.req }, reqTouched: true } : (draft ||= newDraft());
  const min = e ? Math.max(2, e.taken) : 2;
  const games = () => d.games.split(",").map((s) => s.trim()).filter(Boolean);
  const missingText = h("p", { class: "small muted" });
  const save = btn(e ? "Enregistrer" : "Publier la soirée", publish, "main wide big");
  const check = () => {
    const m = [d.title.trim().length < 3 && "un titre (3 caractères minimum)", !games().length && "au moins un jeu", !(new Date(d.start) > new Date()) && "une date à venir", !d.place && "une adresse", !d.home && !d.venue.trim() && "le nom du lieu"].filter(Boolean);
    missingText.textContent = m.length ? `Il manque : ${m.join(", ")}.` : ""; save.disabled = m.length > 0;
  };
  const text = (label, key, props = {}, tag = "input") => h("label", { class: "f" }, label, h(tag, { ...props, value: d[key], oninput: (ev) => { d[key] = ev.target.value; check(); } }));
  const select = (label, key, options) => h("label", { class: "f" }, label, h("select", { onchange: (ev) => { d[key] = ev.target.value; } }, options.map(([v, t]) => h("option", { value: v, selected: String(d[key]) === String(v) }, t))));
  const placeBox = h("div", { class: "stack" }), reqBox = h("div", { class: "card list" });
  const drawReq = () => fill(reqBox, [["age", "Compte de plus de 7 jours"], ["reliable", "Pas d'absences répétées"], ["exp", "Au moins 1 soirée honorée"]].map(([k, t]) => h("label", { class: "check item" }, h("input", { type: "checkbox", checked: d.req[k], onchange: (ev) => { d.req[k] = ev.target.checked; d.reqTouched = true; } }), t)));
  const setHome = (v) => { d.home = v; if (!d.reqTouched) { d.req = { age: false, reliable: v, exp: false }; drawReq(); } drawPlace(); check(); };
  const drawPlace = () => fill(placeBox, h("div", { class: "seg" }, h("button", { type: "button", "aria-pressed": String(d.home), onclick: () => setHome(true) }, "Chez moi"), h("button", { type: "button", "aria-pressed": String(!d.home), onclick: () => setHome(false) }, "Lieu public")),
    !d.home && text("Nom du lieu", "venue", { placeholder: "Bar à jeux, association…", maxLength: 80 }),
    btn(d.place ? d.place.label : "Choisir l'adresse", () => sheet("Adresse de la soirée", (close) => [h("p", { class: "small muted" }, "Écris le numéro, la rue et la ville, puis choisis l'adresse dans la liste."), ...searchBox("Ex. : 12 rue des Lilas, Lyon", false, (x) => { d.place = x; d.placeEdited = true; close(); drawPlace(); check(); })]), "wide", "loc"),
    h("p", { class: "small muted" }, d.home ? [icon("lock"), " Ton adresse reste privée : les autres joueurs voient seulement une zone d'environ 500 m. Elle n'est communiquée qu'aux joueurs que tu acceptes."] : "L'adresse d'un lieu public est visible par tous."));
  const gamesField = text("Jeux prévus, séparés par des virgules", "games", { placeholder: "Catan, Dixit…" });
  const fromLibrary = link("Choisir dans ma ludothèque", async () => {
    let mine; try { mine = await library(); } catch { return alertBox(NETWORK); }
    if (!mine.length) return alertBox("Ajoute d'abord tes jeux dans Profil, puis « Ma ludothèque ».", "Ta ludothèque est vide");
    const chosen = new Set(games());
    sheet("Mes jeux", (close) => [h("div", { class: "card list" }, mine.map((g) => h("label", { class: "check item" }, h("input", { type: "checkbox", checked: chosen.has(g), onchange: (ev) => { ev.target.checked ? chosen.add(g) : chosen.delete(g); } }), g))), btn("Valider", () => { d.games = [...chosen].join(", "); gamesField.querySelector("input").value = d.games; check(); close(); }, "main wide")]);
  }, "books");
  const durations = [60, 90, 120, 180, 240, 300, 360, 480]; if (d.duration && !durations.includes(+d.duration)) durations.push(+d.duration);
  async function publish() {
    const p = { p_title: d.title.trim(), p_details: d.details.trim(), p_games: games(), p_starts_at: new Date(d.start).toISOString(), p_venue_kind: d.home ? "home" : "public_place", p_venue_name: d.home ? null : d.venue.trim(), p_max_players: +d.max, p_level: d.level, p_req_account_age: d.req.age, p_req_reliable: d.req.reliable, p_req_experienced: d.req.exp, p_duration_minutes: d.duration ? +d.duration : null };
    const place = !e || d.placeEdited ? { p_city: d.place.city, p_address: d.place.label, p_latitude: d.place.lat, p_longitude: d.place.lon } : { p_city: null, p_address: null, p_latitude: null, p_longitude: null };
    const ok = await run(save, () => e ? rpc("update_event", { p_event_id: e.id, ...p, ...place }) : rpc("create_event", { ...p, ...place, p_frequency: null, p_timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Paris" }),
      e ? "Les modifications n'ont pas pu être enregistrées. " + NETWORK : "La soirée n'a pas pu être publiée. " + NETWORK);
    if (!ok) return;
    draft = null; S.segment = "host";
    await refresh();
    location.replace("#" + (e ? "/soiree/" + e.id : "/mes"));
    toast(e ? "Modifications enregistrées." : "Ta soirée est publiée ! Ouvre-la pour la partager.");
  }
  screen(topBar(e ? "Modifier la soirée" : "Nouvelle soirée", { left: backTo(e ? "/soiree/" + e.id : "/mes") }), h("main", { class: "page stack l" },
    h("section", { class: "stack" }, h("h2", null, "La soirée"), text("Titre", "title", { placeholder: "Ex. : Soirée jeux coopératifs", maxLength: 80 }), gamesField, h("div", null, fromLibrary), text("Description (facultatif)", "details", { placeholder: "Ambiance, à apporter…", maxLength: 1000 }, "textarea")),
    section("Quand ?", text("Date et heure", "start", { type: "datetime-local", min: localInput(new Date()) }), select("Durée prévue", "duration", [["", "Non précisée"], ...durations.sort((a, b) => a - b).map((m) => [m, durationText(m)])]), e?.recurrence && h("p", { class: "small muted" }, "Cette soirée fait partie d'une série : tes changements s'appliqueront aussi aux dates suivantes.")),
    section("Où ?", placeBox),
    section("Joueurs", select("Nombre de places (toi compris)", "max", Array.from({ length: 31 - min }, (_, i) => [min + i, min + i])), min > 2 && h("p", { class: "small muted" }, `Pas moins de ${min} places : ${plural(min - 1, "joueur déjà accepté", "joueurs déjà acceptés")}.`), select("Niveau", "level", Object.entries(LEVELS))),
    section("Qui peut demander ?", reqBox, h("p", { class: "small muted" }, "Les joueurs voient ces conditions avant de demander. « Soirée honorée » : un organisateur a confirmé qu'ils étaient venus, donc les nouveaux joueurs ne pourront pas demander.")),
    e && h("p", { class: "small muted" }, icon("bell"), " Si tu changes la date ou le lieu, les joueurs inscrits et ceux en attente seront prévenus."),
    missingText, save), tabs("mine"));
  drawPlace(); drawReq(); check();
}

// ───────────────────────── Profil ─────────────────────────
const publicName = (p) => `${p.first_name} ${p.last_name.charAt(0).toUpperCase()}.`;
function age(birth) { const [y, m, d] = birth.split("-").map(Number), n = new Date(); return n.getFullYear() - y - (n.getMonth() + 1 < m || (n.getMonth() + 1 === m && n.getDate() < d) ? 1 : 0); }
function profileScreen() {
  const p = S.profile;
  const it = (ic, t, f, cls = "") => h(typeof f === "string" ? "a" : "button", { type: typeof f === "string" ? null : "button", class: "item " + cls, href: typeof f === "string" ? f : null, onclick: typeof f === "string" ? null : f, ...(typeof f === "string" && !f.startsWith("#") ? { target: "_blank", rel: "noopener" } : {}) }, icon(ic), h("span", { class: "grow" }, t), icon("next"));
  const del = async () => {
    if (!await confirmBox("Supprimer ton compte ?", "Ton profil, ta photo, tes soirées (les participants seront prévenus de leur annulation), tes messages et tes participations seront effacés, sur le site comme dans l'app. C'est irréversible.", [["Supprimer définitivement", true]])) return;
    run(null, async () => { if (p.photo_path) await sb.storage.from("avatars").remove([p.photo_path]).catch(() => {}); await rpc("delete_my_account"); await signOut(); });
  };
  // Réservé aux administrateurs ; la base refuse de toute façon ces demandes aux autres comptes.
  const waiting = h("span", { class: "count", hidden: true });
  if (S.status.is_admin) rpc("admin_reports", { p_open: true }).then((l) => { waiting.textContent = l.length; waiting.hidden = !l.length; }).catch(() => {});
  screen(topBar("Profil"), h("main", { class: "page stack l" },
    h("div", { class: "row" }, avatar(p.first_name, p.photo_path, 68), h("div", { class: "grow" }, h("h2", null, `${publicName(p)}, ${age(p.birth_date)} ans`), h("div", { class: "small muted", style: "overflow-wrap:anywhere" }, S.user.email))),
    h("p", { class: "small muted" }, "Ton e-mail, ton nom de famille et ta date de naissance ne sont jamais montrés aux autres joueurs."),
    h("div", { class: "card list" }, it("share", "Inviter un ami (lien et QR code)", shareApp)),
    h("div", { class: "card list" }, it("edit", "Modifier mon profil", "#/profil/modifier"), it("eye", "Voir ma fiche comme les autres", () => playerSheet(S.user.id, publicName(p))), it("books", "Ma ludothèque", "#/ludotheque")),
    section("Sécurité", h("div", { class: "card list" }, it("hand", "Joueurs bloqués", "#/bloques"), it("shield", "Conseils de sécurité", () => tipsSheet()))),
    S.status.is_admin && section("Administration", h("div", { class: "card list" }, it("flag", ["Modération ", waiting], "#/moderation")), h("p", { class: "small muted" }, "Visible seulement par les administrateurs. Traite les signalements en moins de 24 heures.")),
    section("À propos", h("div", { class: "card list" }, it("doc", "Conditions d'utilisation", "tireunechaise-conditions.html"), it("lock", "Confidentialité", "tireunechaise-confidentialite.html"), it("doc", "Aide", "tireunechaise.html")),
      h("p", { class: "small muted" }, "Gratuit pendant la période de test. Une idée, un défaut ? ", h("a", { href: "mailto:" + CONTACT }, CONTACT))),
    h("div", { class: "card list" }, it("out", "Se déconnecter", async () => { if (await confirmBox("Se déconnecter ?", null, [["Se déconnecter", true]])) signOut(); }), it("trash", "Supprimer mon compte", del, "danger"))), tabs("me"));
}
/** Recadre en carré de 600 px et refabrique l'image : la position GPS disparaît. */
async function preparePhoto(file) {
  const u = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = u; await img.decode();
    const s = Math.min(img.naturalWidth, img.naturalHeight), c = h("canvas", { width: 600, height: 600 });
    c.getContext("2d").drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, 600, 600);
    return await new Promise((ok, ko) => c.toBlob((b) => b ? ok(b) : ko(new Error("photo")), "image/jpeg", .8));
  } finally { URL.revokeObjectURL(u); }
}
function profileForm(setup) {
  const p = S.profile, isNew = !p, meta = S.user.user_metadata || {}, full = (meta.full_name || meta.name || "").split(" ");
  const v = p ? { ...p, favorite_games: [...p.favorite_games], play_styles: [...p.play_styles] } : { first_name: meta.given_name || full[0] || "", last_name: meta.family_name || full.slice(1).join(" "), birth_date: "", photo_path: null, bio: "", favorite_games: [], play_styles: [] };
  let photo = null;
  const pic = h("div", { class: "center" }, avatar(v.first_name, v.photo_path, 110)), note = h("p", { class: "small muted" }), seen = h("p", { class: "small muted" });
  const save = btn(setup ? "C'est parti !" : "Enregistrer", submit, "main wide big");
  const limit = plusDays(new Date(), 0); limit.setFullYear(limit.getFullYear() - 18);
  const check = () => {
    const m = [!photo && !v.photo_path && "une photo", !v.first_name.trim() && "ton prénom", !v.last_name.trim() && "ton nom", !v.birth_date && "ta date de naissance"].filter(Boolean);
    note.textContent = m.length ? `Il manque ${m.join(", ")}.` : ""; save.disabled = m.length > 0;
    fill(seen, v.first_name.trim() && ["Les autres joueurs verront : ", h("strong", null, `${v.first_name.trim()} ${v.last_name.trim().charAt(0).toUpperCase()}${v.last_name.trim() ? "." : ""}${v.birth_date ? `, ${age(v.birth_date)} ans` : ""}`), "."]);
  };
  const file = h("input", { type: "file", accept: "image/*", hidden: true, onchange: async () => {
    if (!file.files[0]) return;
    try { photo = await preparePhoto(file.files[0]); fill(pic, h("img", { class: "avatar", style: "width:110px;height:110px", src: URL.createObjectURL(photo), alt: "Ta photo" })); check(); } catch { alertBox("Impossible d'utiliser cette photo. Essaie-en une autre, au format JPEG ou PNG."); }
  } });
  const text = (label, key, props, tag = "input") => h("label", { class: "f" }, label, h(tag, { ...props, value: v[key], oninput: (e) => { v[key] = e.target.value; check(); } }));
  const chips = h("div", { class: "chips" });
  const drawGames = () => fill(chips, v.favorite_games.map((g) => h("button", { type: "button", class: "tag", "aria-label": `Retirer ${g}`, onclick: () => { v.favorite_games = v.favorite_games.filter((x) => x !== g); drawGames(); } }, g, icon("x"))));
  const game = h("input", { placeholder: "Ex. : Azul, Catan…", maxLength: 40, "aria-label": "Ajouter un jeu préféré", onkeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); addGame(); } } });
  const addGame = () => { const g = game.value.trim(); if (g && v.favorite_games.length < 15 && !v.favorite_games.some((x) => fold(x) === fold(g))) v.favorite_games.push(g); game.value = ""; drawGames(); };
  async function submit() {
    addGame();
    const ok = await run(save, async () => {
      if (photo) {
        const path = `${S.user.id}/photo-${crypto.randomUUID()}.jpg`;
        await q(sb.storage.from("avatars").upload(path, photo, { contentType: "image/jpeg" }));
        if (v.photo_path) sb.storage.from("avatars").remove([v.photo_path]).catch(() => {});
        v.photo_path = path; photo = null;
      }
      const row = { first_name: v.first_name.trim(), last_name: v.last_name.trim(), photo_path: v.photo_path, bio: v.bio.trim(), favorite_games: v.favorite_games, play_styles: [...v.play_styles].sort() };
      if (isNew) await q(sb.from("profile_details").insert({ user_id: S.user.id, birth_date: v.birth_date, ...row })); else await q(sb.from("profile_details").update(row).eq("user_id", S.user.id));
      await loadAccount();
    }, "L'enregistrement n'a pas fonctionné. " + NETWORK);
    if (ok) setup ? enter() : history.back();
  }
  screen(topBar(setup ? "Ton profil" : "Modifier mon profil", { left: setup ? null : backTo("/profil") }), h("main", { class: "page stack l" },
    h("div", { class: "stack center" }, pic, h("div", null, btn(v.photo_path ? "Changer la photo" : "Choisir une photo", () => file.click())), file, h("p", { class: "small muted" }, "Obligatoire. Visible seulement par l'organisateur et les participants des soirées que tu rejoins. On retire la position GPS que contiennent souvent les photos.")),
    section("Identité", text("Prénom", "first_name", { maxLength: 30, autocomplete: "given-name" }), text("Nom", "last_name", { maxLength: 40, autocomplete: "family-name" }), isNew ? text("Date de naissance", "birth_date", { type: "date", max: localInput(limit).slice(0, 10), min: "1920-01-01", autocomplete: "bday" }) : h("p", null, `Âge : ${age(v.birth_date)} ans`), seen,
      h("p", { class: "small muted" }, isNew ? "Ton nom de famille et ta date de naissance restent privés : seuls l'initiale et l'âge sont affichés. Il faut avoir au moins 18 ans, et la date ne pourra plus être modifiée." : "Ton nom de famille et ta date de naissance restent privés.")),
    section("Présentation (facultatif)", text("150 caractères maximum", "bio", { maxLength: 150, placeholder: "Ex. : Fan de jeux coopératifs, je découvre les jeux experts !" }, "textarea")),
    section("Styles de jeu (facultatif)", h("div", { class: "chips" }, Object.entries(STYLES).map(([k, t]) => { const b = h("button", { type: "button", class: "chip", "aria-pressed": String(v.play_styles.includes(k)), onclick: () => { v.play_styles = v.play_styles.includes(k) ? v.play_styles.filter((x) => x !== k) : [...v.play_styles, k]; b.setAttribute("aria-pressed", String(v.play_styles.includes(k))); } }, t); return b; }))),
    section("Jeux préférés (facultatif)", chips, h("div", { class: "row" }, game, btn("Ajouter", addGame)), h("p", { class: "small muted" }, "Jusqu'à 15 jeux.")),
    note, save, setup && h("div", { class: "center" }, link("Se déconnecter", signOut))), !setup && tabs("me"));
  drawGames(); check();
}

// Ludothèque et joueurs bloqués
const library = async () => (await q(sb.from("user_games").select("name").eq("user_id", S.user.id))).map((g) => g.name).sort((a, b) => a.localeCompare(b, "fr"));
async function libraryScreen(id) {
  const box = h("div", { class: "stack" }, spinner()), hints = h("div", { class: "chips" });
  let games = [], timer;
  const owns = (n) => games.some((g) => g.toLowerCase() === n.trim().toLowerCase());
  const addOne = async (n, b) => { n = n.trim(); if (!n || owns(n)) { input.value = ""; return; } if (await run(b, () => q(sb.from("user_games").insert({ name: n })), "Le jeu n'a pas pu être ajouté. " + NETWORK)) { games = [...games, n].sort((a, b2) => a.localeCompare(b2, "fr")); input.value = ""; hints.replaceChildren(); draw(); } };
  const plus = btn("Ajouter", () => addOne(input.value, plus));
  const input = h("input", { placeholder: "Nom du jeu (ex. Catan)", "aria-label": "Nom du jeu", maxLength: 60, onkeydown: (e) => { if (e.key === "Enter") addOne(input.value, plus); }, oninput: () => {
    clearTimeout(timer); const t = input.value.trim(); if (t.length < 2) return hints.replaceChildren();
    timer = setTimeout(async () => { try { const r = await rpc("game_suggestions", { p_query: t }); if (input.value.trim() === t) fill(hints, r.filter((g) => !owns(g.name)).map((g) => h("button", { type: "button", class: "chip", onclick: (e) => addOne(g.name, e.currentTarget) }, "+ " + g.name))); } catch { /* pas bloquant */ } }, 250);
  } });
  const draw = () => fill(box, games.length ? [h("h3", null, `Mes jeux (${games.length})`), h("div", { class: "card list" }, games.map((g) => h("div", { class: "item" }, h("span", { class: "grow" }, g), h("button", { type: "button", class: "btn icon", "aria-label": `Retirer ${g}`, onclick: (e) => run(e.currentTarget, async () => { await q(sb.from("user_games").delete().eq("user_id", S.user.id).eq("name_key", g.trim().toLowerCase())); games = games.filter((x) => x !== g); draw(); }, "Le jeu n'a pas pu être retiré. " + NETWORK) }, icon("x"))))), h("p", { class: "small muted" }, "Visible par tous les joueurs sur ta fiche.")]
    : h("p", { class: "muted" }, "Ta ludothèque est vide. Ajoute les jeux que tu possèdes : ils apparaîtront sur ta fiche, et tu pourras les choisir en créant une soirée."));
  screen(topBar("Ma ludothèque", { left: backTo("/profil") }), h("main", { class: "page stack" }, h("div", { class: "row" }, input, plus), hints, box), tabs("me"));
  try { games = await library(); if (id === drawn) draw(); } catch { fill(box, h("p", null, "Ta ludothèque n'a pas pu être chargée. " + NETWORK)); }
}
async function blockedScreen(id) {
  const box = h("div", null, spinner());
  screen(topBar("Joueurs bloqués", { left: backTo("/profil") }), h("main", { class: "page" }, box), tabs("me"));
  try {
    const list = await q(sb.from("user_blocks").select("blocked_id, created_at, blocked:profiles!user_blocks_blocked_id_fkey(display_name)").order("created_at", { ascending: false }));
    if (id !== drawn) return;
    fill(box, list.length ? h("div", { class: "card list" }, list.map((b) => h("div", { class: "item" }, h("span", { class: "grow" }, b.blocked?.display_name || "Joueur"), btn("Débloquer", (e) => run(e.currentTarget, async () => { await q(sb.from("user_blocks").delete().eq("blocker_id", S.user.id).eq("blocked_id", b.blocked_id)); await changed(); }))))) : empty("Personne", "Un joueur bloqué ne voit plus tes soirées ni tes messages, et tu ne vois plus les siens."));
  } catch { fill(box, h("p", null, NETWORK)); }
}

// ───────────────────────── Modération (administrateurs) ─────────────────────────
function moderationScreen(id) {
  let tab = "open", asked = 0;
  const seg = h("div", { class: "seg" }), box = h("div", { class: "stack" });
  const when = (t) => { const d = new Date(t); return `${F.dm.format(d)} à ${time(d)}`; };
  const act = (b, action) => run(b, async () => { await action(); await load(); }, "L'action n'a pas abouti. " + NETWORK);
  const suspend = (x) => sheet(`Suspendre ${x.reported_name || "ce compte"} ?`, (close) => {
    const reason = h("input", { maxLength: 300, value: REASONS[x.reason] || "" });
    const b = btn("Suspendre le compte", async () => { if (await run(b, () => rpc("admin_suspend", { p_user_id: x.reported_user_id, p_reason: reason.value.trim() }), "L'action n'a pas abouti. " + NETWORK)) { close(); await load(); refresh(); } }, "red wide", "hand");
    return [h("p", null, "La personne ne pourra plus se connecter. Ses soirées à venir seront annulées et leurs joueurs prévenus."), h("label", { class: "f" }, "Motif (montré à la personne)", reason), b, btn("Retour", close, "wide")];
  });
  const report = (x) => h("article", { class: "card stack s" },
    h("div", null, h("h3", null, REASONS[x.reason] || REASONS.other), h("div", { class: "tiny muted" }, `${when(x.created_at)} · par ${x.reporter_name || "Compte supprimé"}`)),
    x.reported_name && h("div", { class: "row wrap", style: "gap:6px" }, h("strong", null, `Visé : ${x.reported_name}`), x.reports_against > 1 && h("span", { class: "badge warning" }, `${x.reports_against} signalements`), x.reported_suspended && h("span", { class: "badge muted" }, "Suspendu")),
    x.event_title && h("p", { class: "small" }, icon("cal"), " ", x.event_title), x.message_body && h("p", { class: "pre" }, h("em", null, `« ${x.message_body} »`)), x.details && h("p", { class: "small pre" }, x.details),
    h("div", { class: "row wrap" }, x.reported_user_id && btn("Fiche", () => playerSheet(x.reported_user_id, x.reported_name || "Joueur")),
      tab === "open" ? [btn("Classer", (e) => act(e.currentTarget, () => rpc("admin_set_report_status", { p_report_id: x.id, p_status: "closed" }))), x.reported_user_id && !x.reported_suspended && btn("Suspendre", () => suspend(x), "red")]
        : btn("Rouvrir", (e) => act(e.currentTarget, () => rpc("admin_set_report_status", { p_report_id: x.id, p_status: "open" })))));
  const suspended = (x) => h("article", { class: "card stack s" }, h("h3", null, x.display_name), h("p", { class: "small" }, x.reason), h("p", { class: "tiny muted" }, `Depuis le ${when(x.suspended_at)}`),
    h("div", null, btn("Rétablir le compte", async (e) => { const b = e.currentTarget; if (await confirmBox(`Rétablir ${x.display_name} ?`, "La personne pourra de nouveau se connecter. Ses soirées annulées ne reviennent pas.", [["Rétablir", true, "main"]])) act(b, () => rpc("admin_unsuspend", { p_user_id: x.user_id })); })));
  async function load() {
    const n = ++asked;
    fill(seg, [["open", "À traiter"], ["done", "Traités"], ["off", "Suspendus"]].map(([v, t]) => h("button", { type: "button", "aria-pressed": String(tab === v), onclick: () => { tab = v; fill(box, spinner()); load(); } }, t)));
    try {
      const list = await (tab === "off" ? rpc("admin_suspensions") : rpc("admin_reports", { p_open: tab === "open" }));
      if (id !== drawn || n !== asked) return;
      fill(box, list.length ? list.map(tab === "off" ? suspended : report) : empty(...{ open: ["Aucun signalement à traiter", "Tout est calme autour des tables."], done: ["Aucun signalement traité"], off: ["Aucun compte suspendu"] }[tab]));
    } catch { if (id === drawn && n === asked) fill(box, h("p", { class: "muted" }, "Impossible de charger. " + NETWORK), h("div", null, btn("Réessayer", load, "main"))); }
  }
  screen(topBar("Modération", { left: backTo("/profil") }), h("main", { class: "page stack" }, seg, box), tabs("me"));
  fill(box, spinner()); load();
}

// ───────────────────────── Démarrage ─────────────────────────
async function loadAccount() {
  try {
    const [st, pr] = await Promise.all([rpc("my_account_status"), q(sb.from("profile_details").select().eq("user_id", S.user.id))]);
    S.status = st[0] || {}; S.profile = pr[0] || null; S.profileFailed = false;
  } catch (e) { if (isLocal) console.warn(e); S.profileFailed = true; }
}
let live = [];
function listen() {
  live.forEach((c) => sb.removeChannel(c));
  live = [
    sb.channel("activity-" + S.user.id).on("postgres_changes", { event: "INSERT", schema: "public", table: "activities", filter: `recipient_id=eq.${S.user.id}` }, async ({ new: a }) => {
      await refresh();
      if (ACT[a.kind]) toast([h("span", { class: ACT[a.kind][1] }, icon(ACT[a.kind][0])), h("span", null, activityText(a))], () => go(opens(a) ? "/soiree/" + a.event_id : "/activite"));
      if (parts()[0] === "soiree" && !document.querySelector("dialog")) { const y = scrollY; render(); scrollTo(0, y); } else redrawLists();
    }).subscribe(),
    sb.channel("unread-" + S.user.id).on("postgres_changes", { event: "INSERT", schema: "public", table: "event_messages" }, async ({ new: m }) => { if (m.sender_id === S.user.id || (parts()[0] === "chat" && parts()[1] === m.event_id)) return; await loadActivity(); redrawLists(); }).subscribe(),
  ];
}
/** Compte prêt : on charge les soirées, puis on revient au lien partagé s'il y en avait un. */
async function enter() {
  const next = store.get("next"); store.set("next", null);
  if (next && next.startsWith("#/") && parts()[0] === "") history.replaceState(null, "", next);
  render(); listen();
  if (area?.mode === "geo" && !S.pos) await locate();
  await refresh();
  if (parts()[0] !== "creer" && parts()[0] !== "modifier" && !(parts()[0] === "profil" && parts()[1]) && !document.querySelector("dialog")) render();
}
const isMember = () => S.user && S.status && !S.status.suspended_reason && S.status.terms_version === TERMS_VERSION && S.profile?.photo_path;

const resume = () => isMember() ? enter() : render();

async function onSession(session) {
  const user = session?.user || null;
  if (S.ready && user?.id === S.user?.id) { S.user = user; return; }
  photos.clear(); draft = null; live.forEach((c) => sb.removeChannel(c)); live = [];
  Object.assign(S, { ready: true, user, status: null, profile: null, profileFailed: false, events: null, mine: [], activities: [], unread: {}, segment: null });
  S.extra.clear();
  if (!user) { if (parts()[0] !== "soiree") history.replaceState(null, "", location.pathname + "#/"); return render(); }
  render();
  await loadAccount();
  if (S.user?.id !== user.id) return;
  resume();
}

let lastRefresh = Date.now();
document.addEventListener("visibilitychange", async () => {   // de retour sur la page : on remet tout à jour
  if (document.hidden || !isMember() || Date.now() - lastRefresh < 15000) return;
  lastRefresh = Date.now(); await refresh();
  if (parts()[0] === "soiree" && !document.querySelector("dialog")) { const y = scrollY; render(); scrollTo(0, y); } else redrawLists();
});
window.addEventListener("hashchange", () => { cameFromInside = true; render(); });

function start() {
  if (!sessionStorage.getItem("chaise-opened")) {
    sessionStorage.setItem("chaise-opened", "1");
    const o = h("div", { id: "opening", "aria-hidden": "true" }, logo(190), h("div", { class: "w" }, word()));
    document.body.append(o); setTimeout(() => o.remove(), 2000);
  }
  const back = new URLSearchParams(location.search);
  if (back.get("error")) { S.authError = /banned|suspend/i.test(back.get("error_description") || "") ? `Ce compte est suspendu. Pour en parler : ${CONTACT}` : "La connexion n'a pas abouti. Réessaie."; history.replaceState(null, "", location.pathname + "#/"); }
  render();
  // Hors du rappel de Supabase : sinon la bibliothèque s'attend elle-même.
  sb.auth.onAuthStateChange((_, session) => setTimeout(() => onSession(session), 0));
}
start();
})();
