(() => {
  const drops = [...document.querySelectorAll("[data-nav-drop]")];
  if (!drops.length) return;

  const mobileQuery = window.matchMedia("(max-width: 760px)");
  const isMobile = () => mobileQuery.matches;

  const setOpen = (drop, open) => {
    drop.classList.toggle("is-open", open);
    const btn = drop.querySelector(".nav-drop-btn");
    if (btn) btn.setAttribute("aria-expanded", open ? "true" : "false");
  };

  const closeAll = except => {
    drops.forEach(drop => {
      if (drop !== except) setOpen(drop, false);
    });
  };

  const dismissAll = () => {
    drops.forEach(drop => {
      setOpen(drop, false);
      drop.classList.add("is-suppressed");
    });
    const active = document.activeElement;
    if (active && active.closest && active.closest("#site-nav") && typeof active.blur === "function") {
      active.blur();
    }
  };

  drops.forEach(drop => {
    const btn = drop.querySelector(".nav-drop-btn");
    if (!btn) return;
    btn.addEventListener("click", event => {
      if (isMobile()) return;
      event.preventDefault();
      drop.classList.remove("is-suppressed");
      const open = !drop.classList.contains("is-open");
      closeAll(drop);
      setOpen(drop, open);
    });
    drop.addEventListener("mouseenter", () => {
      if (isMobile()) return;
      drop.classList.remove("is-suppressed");
      closeAll(drop);
      setOpen(drop, true);
    });
    drop.addEventListener("mouseleave", () => {
      if (isMobile()) return;
      drop.classList.remove("is-suppressed");
      if (!drop.contains(document.activeElement)) setOpen(drop, false);
    });
  });

  document.addEventListener("click", event => {
    if (isMobile()) return;
    if (!event.target.closest("[data-nav-drop]")) closeAll();
  });

  document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    dismissAll();
  });

  document.querySelectorAll("#site-nav a").forEach(link => {
    link.addEventListener("click", () => {
      dismissAll();
      const toggle = document.getElementById("nav-open");
      if (toggle) toggle.checked = false;
    });
  });

  window.addEventListener("hashchange", dismissAll);
})();
