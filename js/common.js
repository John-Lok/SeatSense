// =====================================================================
// SeatSense - shared code used by every page
// =====================================================================
const CFG = window.SEATSENSE;
const sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_KEY);

// ---------- small helpers ----------
function $(sel) { return document.querySelector(sel); }

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

function fmtDate(iso) {
  return new Date(iso).toLocaleDateString("en-MY",
    { timeZone: CFG.TIME_ZONE, weekday: "short", day: "numeric", month: "short", year: "numeric" });
}
function fmtTime(iso) {
  return new Date(iso).toLocaleTimeString("en-MY",
    { timeZone: CFG.TIME_ZONE, hour: "numeric", minute: "2-digit", hour12: true });
}
function fmtDateTime(iso) {
  return new Date(iso).toLocaleString("en-MY",
    { timeZone: CFG.TIME_ZONE, day: "numeric", month: "short", hour: "numeric",
      minute: "2-digit", second: "2-digit", hour12: true });
}
function fmtDuration(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
  return [h, m, s].map(n => String(n).padStart(2, "0")).join(":");
}
function showMessage(el, text, kind = "info") {
  el.textContent = text;
  el.className = "message " + kind;
  el.hidden = !text;
}

// ---------- auth ----------
async function getSession() {
  const { data } = await sb.auth.getSession();
  return data.session;
}
async function isStaff() {
  const session = await getSession();
  if (!session) return false;
  const { data, error } = await sb.from("staff").select("user_id")
    .eq("user_id", session.user.id).maybeSingle();
  return !error && !!data;
}
// Use on staff-only pages: sends non-staff to the login page.
async function requireStaff() {
  if (await isStaff()) return true;
  window.location.replace("login.html");
  return false;
}

// ---------- navigation drawer (hamburger menu) ----------
async function buildNav(active) {
  const staff = await isStaff();
  const links = [
    ["index.html", "Home", "home"],
    ["bookings.html", "Bookings", "bookings"]
  ];
  if (staff) {
    links.push(["phantom.html", "Phantom Monitoring", "phantom"]);
    links.push(["review.html", "Review Bookings", "review"]);
  }
  $("#navLinks").innerHTML = links.map(([href, label, key]) =>
    `<li><a href="${href}" class="${key === active ? "active" : ""}">${label}</a></li>`).join("");

  const authArea = $("#authArea");
  if (staff) {
    authArea.innerHTML = `<p class="who">Signed in as staff</p>
      <button id="logoutBtn" class="btn btn-outline full">Log out</button>`;
    $("#logoutBtn").addEventListener("click", async () => {
      await sb.auth.signOut();
      window.location.href = "index.html";
    });
  } else {
    authArea.innerHTML = `<a href="login.html" class="btn btn-primary full">Login</a>`;
  }

  const drawer = $("#drawer"), overlay = $("#overlay"), menuBtn = $("#menuBtn");
  const open = () => { drawer.classList.add("open"); overlay.hidden = false;
                       menuBtn.setAttribute("aria-expanded", "true"); };
  const close = () => { drawer.classList.remove("open"); overlay.hidden = true;
                        menuBtn.setAttribute("aria-expanded", "false"); };
  menuBtn.addEventListener("click", () => drawer.classList.contains("open") ? close() : open());
  overlay.addEventListener("click", close);
  document.addEventListener("keydown", e => { if (e.key === "Escape") close(); });
  return staff;
}
