// =====================================================================
// Staff login (Supabase Auth, e-mail + password)
// =====================================================================
(async function () {
  await buildNav("login");
  const form = $("#loginForm"), msg = $("#loginMsg"), btn = $("#loginBtn");

  form.addEventListener("submit", async e => {
    e.preventDefault();
    showMessage(msg, "");
    btn.disabled = true;

    const username = $("#username").value.trim().toLowerCase();
    const email = username.includes("@") ? username : `${username}@${CFG.STAFF_EMAIL_DOMAIN}`;
    const password = $("#password").value;

    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) {
      showMessage(msg, "Wrong username or password.", "error");
      btn.disabled = false;
      return;
    }
    if (!(await isStaff())) {
      await sb.auth.signOut();
      showMessage(msg, "This account is not a library staff account.", "error");
      btn.disabled = false;
      return;
    }
    window.location.href = "index.html";
  });
})();
