// =====================================================================
// Phantom Monitoring (staff only)
// =====================================================================
(async function () {
  if (!(await requireStaff())) return;
  await buildNav("phantom");

  let rows = [];
  let liveOk = false;

  function render() {
    const body = $("#phantomBody");
    if (rows.length === 0) {
      body.innerHTML = `<tr><td colspan="4" class="empty">No tables are in PHANTOM mode.</td></tr>`;
      return;
    }
    const now = Date.now();
    body.innerHTML = rows.map((r, i) => `<tr>
        <td>${i + 1}</td>
        <td>Table ${r.table_no}</td>
        <td class="timer">${fmtDuration(now - new Date(r.phantom_since).getTime())}</td>
        <td>${fmtDateTime(r.phantom_since)}</td>
      </tr>`).join("");
  }

  async function load() {
    const { data, error } = await sb.from("phantom_log")
      .select("device_id, table_no, phantom_since")
      .order("phantom_since", { ascending: true });   // longest-waiting first
    if (error) { console.error(error); return; }
    rows = data;
    render();
  }

  sb.channel("phantom-live")
    .on("postgres_changes", { event: "*", schema: "public", table: "phantom_log" }, () => load())
    .subscribe(status => { liveOk = status === "SUBSCRIBED"; });

  async function poll() { await load(); setTimeout(poll, liveOk ? CFG.POLL_SLOW_MS : CFG.POLL_FAST_MS); }
  poll();
  setInterval(render, 1000);   // tick the timers every second
})();
