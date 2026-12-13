// =====================================================================
// Bookings page (public): list of upcoming bookings
// =====================================================================
const TOKEN_KEY = "seatsense_booking_tokens";
function loadTokens() { try { return JSON.parse(localStorage.getItem(TOKEN_KEY)) || {}; } catch { return {}; } }
function saveTokens(t) { localStorage.setItem(TOKEN_KEY, JSON.stringify(t)); }

(async function () {
  await buildNav("bookings");
  const body = $("#bookingsBody"), msg = $("#bookingsMsg");

  async function load() {
    const { data, error } = await sb.rpc("list_public_bookings");
    if (error) { showMessage(msg, "Could not load bookings: " + error.message, "error"); return; }

    const tokens = loadTokens();
    // forget tokens for bookings that no longer exist
    const ids = new Set(data.map(b => String(b.id)));
    Object.keys(tokens).forEach(id => { if (!ids.has(id)) delete tokens[id]; });
    saveTokens(tokens);

    if (data.length === 0) {
      body.innerHTML = `<tr><td colspan="7" class="empty">There are no bookings yet.</td></tr>`;
      return;
    }
    body.innerHTML = data.map(b => {
      const statusBtn = {
        PENDING:  `<button class="status status-pending" disabled>Pending request</button>`,
        APPROVED: `<button class="status status-approved" disabled>Approved</button>`,
        REJECTED: `<button class="status status-rejected" disabled>Rejected</button>`
      }[b.status];
      const cancelBtn = tokens[b.id]
        ? `<button class="btn btn-danger btn-sm" data-cancel="${b.id}">Cancel booking</button>` : "";
      return `<tr>
        <td>${escapeHtml(b.room_code)}</td>
        <td>${fmtDate(b.start_at)}</td>
        <td>${fmtTime(b.start_at)} – ${fmtTime(b.end_at)}</td>
        <td>${escapeHtml(b.display_name)}<br><small>${escapeHtml(b.masked_no)}</small></td>
        <td>${b.pax}</td>
        <td>${statusBtn}</td>
        <td>${cancelBtn}</td>
      </tr>`;
    }).join("");
  }

  body.addEventListener("click", async e => {
    const id = e.target.dataset.cancel;
    if (!id) return;
    if (!confirm("Cancel this booking request?")) return;
    const tokens = loadTokens();
    const { data, error } = await sb.rpc("cancel_booking", { p_id: Number(id), p_token: tokens[id] });
    if (error || !data) { showMessage(msg, "Could not cancel this booking.", "error"); return; }
    delete tokens[id];
    saveTokens(tokens);
    showMessage(msg, "Booking cancelled.", "success");
    load();
  });

  load();
  setInterval(load, 5000);   // picks up Approved / Rejected changes
})();
