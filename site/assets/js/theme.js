/* КЛИКАЙ AI — persistent theme switcher + shared full redesign layer */
(() => {
  const key = "clickai-theme";
  const root = document.documentElement;
  let saved = null;
  try { saved = localStorage.getItem(key); } catch (_) {}
  const theme = saved === "light" || saved === "dark" ? saved : "dark";
  const apply = value => {
    root.dataset.theme = value;
    root.style.colorScheme = value;
    const button = document.querySelector(".clickai-theme-toggle");
    if (button) {
      const light = value === "light";
      button.setAttribute("aria-label", light ? "Переключить на тёмную тему" : "Переключить на светлую тему");
      button.setAttribute("aria-pressed", String(light));
      button.innerHTML = light
        ? '<span class="theme-icon" aria-hidden="true">◐</span><span>Тёмная тема</span>'
        : '<span class="theme-icon" aria-hidden="true">☼</span><span>Светлая тема</span>';
    }
  };
  apply(theme);
  const mount = () => {
    if (!document.querySelector('link[data-clickai-redesign]')) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = "/CLICKAI/assets/css/full-redesign.css";
      link.dataset.clickaiRedesign = "true";
      document.head.appendChild(link);
    }
    if (document.querySelector(".clickai-theme-toggle")) return;
    const host = document.querySelector(".header .nav") || document.querySelector(".catalog-nav") || document.querySelector(".top-actions") || document.querySelector(".header") || document.querySelector(".top");
    if (!host) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "clickai-theme-toggle";
    button.addEventListener("click", () => {
      const next = root.dataset.theme === "dark" ? "light" : "dark";
      apply(next);
      try { localStorage.setItem(key, next); } catch (_) {}
    });
    host.appendChild(button);
    apply(root.dataset.theme || theme);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount, { once:true });
  else mount();
})();