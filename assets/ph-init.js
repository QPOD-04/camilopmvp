/* Starts PostHog with tracking off. It only switches on after the visitor accepts cookies on the banner. */
(function () {
  var ph = window.posthog;
  if (!ph || !ph.init) return;
  ph.init("phc_B4stNk65bPx9gaLtumYtHHyVKYr8n3WU2v3WvzgNbbcH", {
    api_host: "https://us.i.posthog.com",
    defaults: "2025-05-24",
    person_profiles: "identified_only",
    opt_out_capturing_by_default: true
  });
  try {
    if (localStorage.getItem("consent") === "granted" && !ph.has_opted_in_capturing()) ph.opt_in_capturing();
  } catch (e) {}
})();
