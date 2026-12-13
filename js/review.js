// =====================================================================
// Review Bookings (staff only): approve / reject requests
// =====================================================================
(async function () {
  if (!(await requireStaff())) return;
  await buildNav("review");

  const body = $("#reviewBody"), msg = $("#reviewMsg");

  async function load() {
    const { data, error } = await sb.from("bookings")
      .select("id, room_code, requester_no, full_name, pax, start_at, end_at, reason, status, created_at")
      .order("start_at", { ascending: true })      // earliest booking time first
      .order("created_at", { ascending: true });
    if (error) { showMessage(msg, "Could not load bookings: " + error.message, "error"); return; }

    if (data.length === 0) {
      body.innerHTML = `<tr><td colspan="6" class="empty">There are no booking requests.</td></tr>`;
      return;
    }
    body.innerHTML = data.map((b, i) => `<tr class="booking-row" tabindex="0">
        <td>${i + 1}
          <div class="details" role="tooltip">
            <p><b>Room:</b> ${escapeHtml(b.room_code)}</p>
            <p><b>Name:</b> ${escapeHtml(b.full_name)}</p>
            <p><b>Matric/Staff no.:</b> ${escapeHtml(b.requester_no)}</p>
            <p><b>People:</b> ${b.pax}</p>
            <p><b>Time:</b> ${fmtDate(b.start_at)}, ${fmtTime(b.start_at)} – ${fmtTime(b.end_at)}</p>
            <p><b>Reason:</b> ${escapeHtml(b.reason)}</p>
            <p><b>Requested:</b> ${fmtDateTime(b.created_at)}</p>
          </div>
        </td>
        <td>${escapeHtml(b.room_code)}</td>
        <td>${fmtDate(b.start_at)}<br>${fmtTime(b.start_at)} – ${fmtTime(b.end_at)}</td>
        <td>${escapeHtml(b.full_name)}</td>
        <td><span class="status-text st-${b.status.toLowerCase()}">${b.status}</span></td>
        <td class="actions">
          <button class="btn btn-success btn-sm" data-id="${b.id}" data-set="APPROVED"
            ${b.status === "APPROVED" ? "disabled" : ""}>Approve</button>
          <button class="btn btn-danger btn-sm" data-id="${b.id}" data-set="REJECTED"
            ${b.status === "REJECTED" ? "disabled" : ""}>Reject</button>
        </td>
      </tr>`).join("");
  }

  body.addEventListener("click", async e => {
    const btn = e.target.closest("button[data-set]");
    if (btn) {
      const { data, error } = await sb.from("bookings")
        .update({ status: btn.dataset.set }).eq("id", Number(btn.dataset.id)).select("id");
      if (error) {
        const text = error.code === "23P01"
          ? "Cannot approve: it overlaps another approved booking for this room."
          : "Update failed: " + error.message;
        showMessage(msg, text, "error");
      } else if (!data || data.length === 0) {
        showMessage(msg, "Update was not allowed. Are you still logged in as staff?", "error");
      } else {
        showMessage(msg, `Booking ${btn.dataset.set.toLowerCase()}.`, "success");
      }
      load();
      return;
    }
    // On phones there is no hover: tapping a row shows/hides its details
    const row = e.target.closest(".booking-row");
    if (row) row.classList.toggle("open");
  });

  sb.channel("review-live")
    .on("postgres_changes", { event: "*", schema: "public", table: "bookings" }, () => load())
    .subscribe();

  load();
  setInterval(load, 10000);
})();
