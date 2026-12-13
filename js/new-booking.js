// =====================================================================
// New booking page: form + available time ranges
// Only APPROVED bookings make a slot "taken" (pending requests do not).
// =====================================================================
(async function () {
  await buildNav("bookings");

  const roomSel = $("#room"), dateInp = $("#date"), startSel = $("#start"), endSel = $("#end");
  const availBox = $("#availability"), msg = $("#formMsg"), form = $("#bookingForm");
  let rooms = [];
  let hours = {};       // dow -> {open, close} in minutes
  let freeRanges = [];  // [[startMin, endMin], ...] for the chosen room + date

  const toMin = t => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
  const minToHHMM = m => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  const minToLabel = m => {
    const h = Math.floor(m / 60), mm = String(m % 60).padStart(2, "0");
    return `${((h + 11) % 12) + 1}:${mm} ${h < 12 ? "am" : "pm"}`;
  };
  // Malaysia is UTC+8 all year, so converting is simple
  const malaysiaMinutes = iso => {
    const d = new Date(new Date(iso).getTime() + 8 * 3600 * 1000);
    return d.getUTCHours() * 60 + d.getUTCMinutes();
  };
  const todayMalaysia = () => new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
  const dowOf = dateStr => new Date(dateStr + "T12:00:00Z").getUTCDay();

  // ----- load rooms and opening hours -----
  const [{ data: roomData, error: e1 }, { data: hourData, error: e2 }] = await Promise.all([
    sb.from("rooms").select("code, name, capacity").order("code"),
    sb.from("opening_hours").select("dow, open_time, close_time")
  ]);
  if (e1 || e2) { showMessage(msg, "Could not load rooms or opening hours.", "error"); return; }
  rooms = roomData;
  hourData.forEach(h => hours[h.dow] = { open: toMin(h.open_time.slice(0, 5)), close: toMin(h.close_time.slice(0, 5)) });
  roomSel.innerHTML = `<option value="">-- choose a room --</option>` +
    rooms.map(r => `<option value="${escapeHtml(r.code)}">${escapeHtml(r.code)} – ${escapeHtml(r.name)} (max ${r.capacity})</option>`).join("");
  dateInp.min = todayMalaysia();
  dateInp.value = todayMalaysia();

  // ----- work out free ranges for room + date -----
  async function refreshAvailability() {
    startSel.innerHTML = endSel.innerHTML = "";
    freeRanges = [];
    const room = roomSel.value, date = dateInp.value;
    if (!room || !date) { availBox.hidden = true; return; }
    availBox.hidden = false;

    const h = hours[dowOf(date)];
    if (!h) { availBox.innerHTML = `<strong>The library is closed on this day.</strong>`; return; }

    const { data, error } = await sb.rpc("approved_slots", { p_room: room, p_day: date });
    if (error) { availBox.textContent = "Could not load availability."; return; }

    let cursor = h.open;
    // if the date is today, nothing before the next step from now
    if (date === todayMalaysia()) {
      const nowMin = malaysiaMinutes(new Date().toISOString());
      const next = Math.ceil(nowMin / CFG.SLOT_STEP_MIN) * CFG.SLOT_STEP_MIN;
      cursor = Math.max(cursor, next);
    }
    const taken = data.map(b => [Math.max(h.open, malaysiaMinutes(b.start_at)),
                                 Math.min(h.close, malaysiaMinutes(b.end_at))])
                      .sort((a, b) => a[0] - b[0]);
    for (const [ts, te] of taken) {
      if (ts > cursor) freeRanges.push([cursor, ts]);
      cursor = Math.max(cursor, te);
    }
    if (cursor < h.close) freeRanges.push([cursor, h.close]);

    availBox.innerHTML = freeRanges.length === 0
      ? `<strong>No free time left for this room on this day.</strong>`
      : `<strong>Available:</strong> ` + freeRanges.map(([a, b]) =>
          `<span class="slot">(${minToLabel(a)} – ${minToLabel(b)})</span>`).join(" ");

    // fill the Start list with every step inside a free range
    const starts = [];
    freeRanges.forEach(([a, b]) => { for (let m = a; m + CFG.SLOT_STEP_MIN <= b; m += CFG.SLOT_STEP_MIN) starts.push(m); });
    startSel.innerHTML = starts.map(m => `<option value="${m}">${minToLabel(m)}</option>`).join("");
    refreshEnds();
  }

  // End list: only times inside the same free range as the chosen start
  function refreshEnds() {
    const s = Number(startSel.value);
    const range = freeRanges.find(([a, b]) => s >= a && s < b);
    if (!range) { endSel.innerHTML = ""; return; }
    const ends = [];
    for (let m = s + CFG.SLOT_STEP_MIN; m <= range[1]; m += CFG.SLOT_STEP_MIN) ends.push(m);
    endSel.innerHTML = ends.map(m => `<option value="${m}">${minToLabel(m)}</option>`).join("");
  }

  roomSel.addEventListener("change", () => {
    const r = rooms.find(x => x.code === roomSel.value);
    $("#pax").max = r ? r.capacity : "";
    refreshAvailability();
  });
  dateInp.addEventListener("change", refreshAvailability);
  startSel.addEventListener("change", refreshEnds);

  // ----- submit -----
  form.addEventListener("submit", async e => {
    e.preventDefault();
    showMessage(msg, "");
    if (!startSel.value || !endSel.value) { showMessage(msg, "Please choose a start and end time.", "error"); return; }

    const date = dateInp.value;
    const startIso = `${date}T${minToHHMM(Number(startSel.value))}:00${CFG.UTC_OFFSET}`;
    const endIso   = `${date}T${minToHHMM(Number(endSel.value))}:00${CFG.UTC_OFFSET}`;

    const btn = $("#submitBtn");
    btn.disabled = true;
    const { data, error } = await sb.rpc("create_booking", {
      p_room: roomSel.value,
      p_requester_no: $("#requesterNo").value,
      p_full_name: $("#fullName").value,
      p_pax: Number($("#pax").value),
      p_start: startIso,
      p_end: endIso,
      p_reason: $("#reason").value
    });
    if (error) {
      showMessage(msg, error.message, "error");
      btn.disabled = false;
      return;
    }
    // keep the secret cancel token in this browser only
    const row = Array.isArray(data) ? data[0] : data;
    const tokens = JSON.parse(localStorage.getItem("seatsense_booking_tokens") || "{}");
    tokens[row.out_id] = row.out_token;
    localStorage.setItem("seatsense_booking_tokens", JSON.stringify(tokens));
    window.location.href = "bookings.html";
  });

  refreshAvailability();
})();
