// =====================================================================
// SeatSense - website settings. EDIT the first two values.
// The publishable key is meant to be public; security comes from RLS.
// =====================================================================
window.SEATSENSE = {
  SUPABASE_URL: "https://xezuqiioyvyntxejzpum.supabase.co",   // Project URL
  SUPABASE_KEY: "sb_publishable_SY6vaAaOWk6FwXWKS3X4Hg_Ms4cbRx-",              // publishable key

  STAFF_EMAIL_DOMAIN: "librarian1@seatsense.staff",  // staff type "librarian1" -> librarian1@seatsense.staff
  UTC_OFFSET: "+08:00",                   // Malaysia time (no daylight saving)
  TIME_ZONE: "Asia/Kuala_Lumpur",
  DEVICE_OFFLINE_AFTER_S: 20,             // a table that has not reported for 20 s is "offline"
  POLL_FAST_MS: 2000,                     // polling when the live stream is down
  POLL_SLOW_MS: 5000,                     // light polling when the live stream is up
  SLOT_STEP_MIN: 30                       // booking times in 30-minute steps
};
