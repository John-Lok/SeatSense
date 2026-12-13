// =====================================================================
// Home page: live free-seat count + latest sensor readings
// =====================================================================
(async function () {
  await buildNav("home");

  const seats = new Map();   // device_id -> seat_state row
  let readings = [];         // newest first
  let liveOk = false;

  function renderSeats() {
    const cutoff = Date.now() - CFG.DEVICE_OFFLINE_AFTER_S * 1000;
    let free = 0, online = 0;
    for (const s of seats.values()) {
      if (new Date(s.last_seen).getTime() >= cutoff) {
        online++;
        if (s.mode === "FREE") free++;
      }
    }
    $("#freeCount").textContent = free;
    $("#seatSummary").textContent =
      `${online} of ${seats.size} table sensor${seats.size === 1 ? "" : "s"} online`;
    $("#fullBanner").hidden = !(online > 0 && free === 0);
  }

  function renderReadings() {
    const latest = readings[0];
    if (latest) {
      $("#latestFsr").textContent = latest.fsr_value;
      $("#latestPir").textContent = latest.pir_value;
      $("#latestMode").textContent = latest.mode;
      $("#latestDevice").textContent = latest.device_id;
      $("#lastUpdated").textContent = fmtDateTime(latest.created_at);
    }
    $("#readingsBody").innerHTML = readings.length === 0
      ? `<tr><td colspan="5" class="empty">No readings yet.</td></tr>`
      : readings.map(r => `<tr>
          <td>${fmtDateTime(r.created_at)}</td>
          <td>${escapeHtml(r.device_id)}</td>
          <td>${r.fsr_value}</td>
          <td>${r.pir_value}</td>
          <td><span class="mode mode-${r.mode.toLowerCase()}">${r.mode}</span></td>
        </tr>`).join("");
  }

  async function loadSeats() {
    const { data, error } = await sb.from("seat_state").select("device_id, table_no, mode, last_seen");
    if (error) { console.error(error); return; }
    seats.clear();
    data.forEach(r => seats.set(r.device_id, r));
    renderSeats();
  }

  async function loadReadings() {
    const { data, error } = await sb.from("readings")
      .select("id, device_id, fsr_value, pir_value, mode, created_at")
      .order("created_at", { ascending: false }).limit(15);
    if (error) { console.error(error); return; }
    readings = data;
    renderReadings();
  }

  // Realtime: push updates the moment the database changes
  sb.channel("home-live")
    .on("postgres_changes", { event: "*", schema: "public", table: "seat_state" }, payload => {
      if (payload.eventType === "DELETE") seats.delete(payload.old.device_id);
      else seats.set(payload.new.device_id, payload.new);
      renderSeats();
    })
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "readings" }, payload => {
      readings.unshift(payload.new);
      readings = readings.slice(0, 15);
      renderReadings();
    })
    .subscribe(status => {
      liveOk = status === "SUBSCRIBED";
      $("#liveBadge").textContent = liveOk ? "LIVE" : "Polling";
      $("#liveBadge").className = "badge " + (liveOk ? "badge-live" : "badge-poll");
    });

  // Polling fallback: every 2 s if realtime is down, every 5 s if it is up
  async function poll() {
    await Promise.all([loadSeats(), loadReadings()]);
    setTimeout(poll, liveOk ? CFG.POLL_SLOW_MS : CFG.POLL_FAST_MS);
  }
  poll();
  setInterval(renderSeats, 1000);   // re-check "offline" sensors every second
})();
