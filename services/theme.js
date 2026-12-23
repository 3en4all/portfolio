(() => {
  const root = document.documentElement;
  try {
    const saved = localStorage.getItem('motyw');
    if (saved === 'light' || saved === 'dark') root.dataset.theme = saved;
  } catch {}
  window.addEventListener('DOMContentLoaded', () => {
    const button = document.querySelector('.theme-button');
    if (!button) return;
    const polish = root.lang === 'pl';
    function refresh() {
      const light = root.dataset.theme === 'light';
      const label = polish ? (light ? 'Włącz ciemny motyw' : 'Włącz jasny motyw') : (light ? 'Switch to dark theme' : 'Switch to light theme');
      button.textContent = light ? '☾' : '☀';
      button.setAttribute('aria-label', label);
      button.title = label;
    }
    refresh();
    button.addEventListener('click', () => {
      const mode = root.dataset.theme === 'light' ? 'dark' : 'light';
      root.dataset.theme = mode;
      try { localStorage.setItem('motyw', mode); } catch {}
      refresh();
    });
  });
})();
