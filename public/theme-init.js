// Applies the saved theme before first paint to avoid a flash of the wrong theme.
(function () {
  try {
    var s = JSON.parse(localStorage.getItem('samosa-settings-v2') || '{}');
    var t = s.theme || (localStorage.getItem('samosa-office-theme') === 'dark' ? 'dark' : 'system');
    if (t === 'dark' || (t === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)) document.documentElement.classList.add('dark');
  } catch (e) { /* ignore */ }
})();
