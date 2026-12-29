(() => {
  const drops = [...document.querySelectorAll("[data-nav-drop]")];
  if (!drops.length) return;

  document.documentElement.classList.add("nav-js");

  const mobileQuery = window.matchMedia("(max-width: 760px)");
  const isMobile = () => mobileQuery.matches;
  const toggle = document.getElementById("nav-open");
  const nav = document.getElementById("site-nav");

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

  const closeDrawer = () => {
    if (toggle) toggle.checked = false;
    document.body.classList.remove("nav-drawer-open");
  };

  const syncDrawer = () => {
    const open = !!(toggle && toggle.checked && isMobile());
    document.body.classList.toggle("nav-drawer-open", open);
    document.documentElement.classList.toggle("nav-drawer-open", open);
    const menuBtn = document.querySelector(".nav-toggle");
    if (menuBtn) menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) {
      const current = drops.find(drop => drop.classList.contains("is-current") || drop.querySelector(".l.on")) || drops[0];
      drops.forEach(drop => {
        drop.classList.remove("is-suppressed");
        setOpen(drop, drop === current);
      });
      requestAnimationFrame(updateIndicator);
    }
  };

  const dismissAll = () => {
    drops.forEach(drop => {
      if (!isMobile()) setOpen(drop, false);
      drop.classList.add("is-suppressed");
    });
    const active = document.activeElement;
    if (active && active.closest && active.closest("#site-nav") && typeof active.blur === "function") {
      active.blur();
    }
  };

  const updateIndicator = () => {
    drops.forEach(drop => {
      const menu = drop.querySelector(".nav-drop-menu");
      if (!menu) return;
      let bar = menu.querySelector(".nav-slide-indicator");
      if (!bar) {
        bar = document.createElement("span");
        bar.className = "nav-slide-indicator";
        bar.setAttribute("aria-hidden", "true");
        menu.appendChild(bar);
      }
      const current = menu.querySelector(".l.on");
      if (!current || !isMobile() || !drop.classList.contains("is-open")) {
        bar.style.opacity = "0";
        return;
      }
      bar.style.opacity = "1";
      bar.style.height = `${current.offsetHeight}px`;
      bar.style.transform = `translateY(${current.offsetTop}px)`;
    });
  };

  drops.forEach(drop => {
    const btn = drop.querySelector(".nav-drop-btn");
    if (!btn) return;
    btn.addEventListener("click", event => {
      event.preventDefault();
      drop.classList.remove("is-suppressed");
      const open = !drop.classList.contains("is-open");
      closeAll(drop);
      setOpen(drop, open);
      if (isMobile()) requestAnimationFrame(updateIndicator);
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
    closeDrawer();
  });

  document.querySelectorAll("#site-nav a").forEach(link => {
    link.addEventListener("click", () => {
      dismissAll();
      closeDrawer();
    });
  });

  if (toggle) toggle.addEventListener("change", syncDrawer);
  window.addEventListener("hashchange", () => {
    dismissAll();
    requestAnimationFrame(updateIndicator);
  });
  window.addEventListener("resize", () => {
    if (!isMobile()) closeDrawer();
    updateIndicator();
  });

  if (nav) {
    const observer = new MutationObserver(() => requestAnimationFrame(updateIndicator));
    observer.observe(nav, { subtree: true, attributes: true, attributeFilter: ["class"] });
  }

  drops.forEach(drop => {
    if (drop.classList.contains("is-current") || drop.querySelector(".l.on")) {
      drop.classList.add("is-current");
    }
  });
  syncDrawer();
})();
