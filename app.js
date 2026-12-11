const $ = (id) => document.getElementById(id);
const EMO = { con: ["🧀", "🫓", "😋", "🔥"], sin: ["🌮", "🌶️", "😤", "💪"] };
const FRASES = {
  par: ["¡Empate técnico! Jale, jale", "Más parejo que tortilla de comal", "Nadie suelta la quesadilla", "Empate: ni el queso se decide"],
  con: ["¡Van ganando los queseros!", "El queso está mandando 🧀", "¿Quesadilla sin queso? Ni lo mande Dios"],
  sin: ["¡Los puristas jalan duro!", "Sin queso es tortilla doblada… y va ganando", "Chilangos, ¡reaccionen!"],
  "paliza-con": ["Paliza quesera: esto ya es fondue 🫕", "Los SIN QUESO están derretidos", "Oaxaca entera jala con ustedes"],
  "paliza-sin": ["Paliza chilanga: ni una hebra de queso 🌮", "Los CON QUESO se quedaron sin quesillo", "La CDMX está defendiendo su honor"],
  "remonta-con": ["¡REMONTADA quesera! Se voltea la tortilla", "El queso regresó del más allá 🧀"],
  "remonta-sin": ["¡REMONTADA sin queso! Nadie lo vio venir", "Los puristas le dieron la vuelta 🌮"],
};
const cfg = window.LQ_CONFIG || {};
const conectado = !!(cfg.url && cfg.anonKey);
const st = { con: 0, sin: 0, lado: localStorage.getItem("lq_lado"), pend: 0 };

function fmt(n) { return Number(n).toLocaleString("es-MX"); }
function pinta() {
  const c = Number(st.con), s = Number(st.sin), t = c + s;
  $("n-con").textContent = fmt(c); $("n-sin").textContent = fmt(s);
  const pc = t ? Math.round((c / t) * 100) : 50;
  $("p-con").textContent = pc + "%"; $("p-sin").textContent = 100 - pc + "%";
  // con jala a la izquierda: posición de 10% a 90%
  const pos = Math.min(90, Math.max(10, 50 - (t ? ((c - s) / t) * 40 : 0)));
  $("quesa").style.left = pos + "%";
  const d = Math.abs(c - s) / (t || 1), lider = d < 0.03 ? "par" : c > s ? "con" : "sin";
  // remontada: el líder cambió de bando (sin pasar sólo por empate) en los últimos segundos
  if (lider !== "par" && pinta.ultimo && pinta.ultimo !== lider) pinta.remonta = { lado: lider, hasta: Date.now() + 6000 };
  if (lider !== "par") pinta.ultimo = lider;
  const remonta = pinta.remonta && pinta.remonta.lado === lider && Date.now() < pinta.remonta.hasta;
  const k = lider === "par" ? "par" : remonta ? "remonta-" + lider : d > 0.3 ? "paliza-" + lider : lider;
  if (pinta.k !== k) { pinta.k = k; $("estado").textContent = FRASES[k][Math.floor(Math.random() * FRASES[k].length)]; }
}
function flota(lado, n = 1) {
  for (let i = 0; i < Math.min(n, 6); i++) {
    const e = document.createElement("span");
    e.className = "flota";
    e.textContent = EMO[lado][Math.floor(Math.random() * EMO[lado].length)];
    e.style.left = (lado === "con" ? 5 + Math.random() * 35 : 60 + Math.random() * 35) + "%";
    e.style.animationDelay = i * 80 + "ms";
    $("flotan").appendChild(e);
    setTimeout(() => e.remove(), 1900 + i * 80);
  }
  vibra();
  const box = document.querySelector(".lado." + lado);
  box.classList.add("bump"); setTimeout(() => box.classList.remove("bump"), 150);
}
function vibra() {
  const c = $("cuerda"); c.classList.remove("vibra"); void c.offsetWidth; c.classList.add("vibra");
  clearTimeout(vibra.t); vibra.t = setTimeout(() => c.classList.remove("vibra"), 260);
}
function gente(n) {
  $("gente").textContent = n;
  $("gente-txt").textContent = n === 1 ? "persona jalando ahora" : "personas jalando ahora";
}
function ponLado(l) {
  st.lado = l;
  document.body.classList.remove("con", "sin");
  if (l) { localStorage.setItem("lq_lado", l); document.body.classList.add(l); } else localStorage.removeItem("lq_lado");
  $("jala").disabled = !l;
  $("jala").textContent = l ? "¡JALA! " + (l === "con" ? "🧀" : "🌮") : "Elige bando primero";
  $("cambiar").hidden = !l;
  if (api.track) api.track(l);
}

// ---------- capa de datos ----------
const api = {};
async function arrancaSupabase() {
  const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2");
  const sb = createClient(cfg.url, cfg.anonKey, { auth: { persistSession: false } });
  const yo = crypto.randomUUID();
  const { data, error } = await sb.from("equipos").select("lado,jalones");
  if (error) throw error;
  data.forEach((r) => (st[r.lado] = Number(r.jalones)));
  pinta();
  const ch = sb.channel("sala", { config: { presence: { key: yo }, broadcast: { self: false } } });
  ch.on("postgres_changes", { event: "UPDATE", schema: "public", table: "equipos" }, ({ new: r }) => {
    const antes = st[r.lado]; st[r.lado] = Number(r.jalones);
    if (st[r.lado] < antes) st[r.lado] = antes; // no retroceder por eventos fuera de orden
    pinta();
  })
    .on("broadcast", { event: "jalon" }, ({ payload }) => flota(payload.lado, payload.n))
    .on("presence", { event: "sync" }, () => gente(Math.max(1, Object.keys(ch.presenceState()).length)))
    .subscribe((s) => { if (s === "SUBSCRIBED") ch.track({ lado: st.lado || null }); });
  api.track = (l) => ch.track({ lado: l || null });
  api.manda = async (lado, n) => {
    ch.send({ type: "broadcast", event: "jalon", payload: { lado, n } });
    const { data, error } = await sb.rpc("jalar", { p_lado: lado, p_n: n });
    if (error) throw error;
    (data || []).forEach((r) => { st[r.lado] = Math.max(st[r.lado], Number(r.jalones)); });
    pinta();
  };
}
function arrancaLocal() {
  // Sin llaves de Supabase: modo local (solo pestañas de este navegador). No inventa cifras.
  const bc = new BroadcastChannel("lq");
  const guardado = JSON.parse(localStorage.getItem("lq_local") || '{"con":0,"sin":0}');
  st.con = guardado.con; st.sin = guardado.sin; pinta();
  const aviso = $("aviso"); aviso.hidden = false;
  aviso.textContent = "Modo local: falta conectar la base de Supabase, los jalones solo se ven en este navegador.";
  bc.onmessage = ({ data }) => { st.con = data.con; st.sin = data.sin; pinta(); flota(data.lado, data.n); };
  api.manda = async (lado, n) => {
    localStorage.setItem("lq_local", JSON.stringify({ con: st.con, sin: st.sin }));
    bc.postMessage({ con: st.con, sin: st.sin, lado, n });
  };
}

// ---------- toques ----------
$("bandos").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) ponLado(b.dataset.lado); });
$("cambiar").addEventListener("click", () => ponLado(null));
$("jala").addEventListener("pointerdown", (e) => {
  e.preventDefault();
  if (!st.lado) return;
  st.pend++; st[st.lado]++; pinta(); flota(st.lado, 1);
  if (navigator.vibrate) navigator.vibrate(15);
  combo();
  mios++; localStorage.setItem("lq_mios", String(mios)); pintaMios();
});
let mios = Number(localStorage.getItem("lq_mios")) || 0, nCombo = 0;
function pintaMios() {
  $("mio").hidden = !mios;
  $("mio").textContent = "Tú llevas " + fmt(mios) + (mios === 1 ? " jalón" : " jalones");
}
function combo() {
  nCombo++;
  const c = $("combo");
  clearTimeout(combo.t);
  combo.t = setTimeout(() => { nCombo = 0; c.classList.remove("on"); }, 900);
  if (nCombo < 2) return;
  c.textContent = "x" + nCombo;
  c.style.fontSize = Math.min(1.2 + nCombo * 0.06, 3.4) + "rem";
  c.classList.add("on"); c.classList.remove("pop"); void c.offsetWidth; c.classList.add("pop");
}
pintaMios();
document.addEventListener("keydown", (e) => { if (e.code === "Space" && st.lado) { e.preventDefault(); $("jala").dispatchEvent(new Event("pointerdown")); } });
setInterval(async () => {
  if (!st.pend || !api.manda) return;
  const n = Math.min(st.pend, 30); st.pend -= n;
  try { await api.manda(st.lado, n); } catch (err) { console.warn(err); st.pend += n; }
}, 400);

ponLado(st.lado);
pinta();
(conectado ? arrancaSupabase() : Promise.reject(new Error("sin config"))).catch((e) => {
  if (conectado) console.warn("Supabase falló, paso a modo local", e);
  arrancaLocal();
});

// ---------- reta a la sala ----------
const LIGA = "https://victorgalloo.github.io/lleva-queso/";
$("reta").addEventListener("click", async () => {
  const txt = "¿La quesadilla lleva queso? Elige bando y jala en vivo:";
  if (navigator.share) { try { await navigator.share({ title: document.title, text: txt, url: LIGA }); } catch (_) {} return; }
  try { await navigator.clipboard.writeText(LIGA); $("reta").textContent = "✅ Liga copiada, pégala donde quieras"; }
  catch (_) { $("reta").textContent = LIGA; }
  setTimeout(() => ($("reta").textContent = "📣 Reta a un amigo"), 2500);
});
if (matchMedia("(min-width:1000px)").matches) {
  const sc = document.createElement("script");
  sc.src = "https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js";
  sc.onload = () => {
    try {
      const q = window.qrcode(0, "M"); q.addData(LIGA); q.make();
      $("qr-img").innerHTML = q.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
      $("qr").hidden = false;
    } catch (e) { console.warn("QR no disponible", e); }
  };
  sc.onerror = () => console.warn("QR no cargó");
  document.head.appendChild(sc);
}
