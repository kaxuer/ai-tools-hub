(function () {
  if (document.querySelector(".linux-fab")) return;
  const link = document.createElement("a");
  link.className = "linux-fab";
  link.href = "/linux";
  link.target = "_blank";
  link.rel = "noopener";
  link.title = "网页 Linux";
  link.setAttribute("aria-label", "打开网页 Linux");
  link.innerHTML = `
    <span class="linux-fab-shadow" aria-hidden="true"></span>
    <span class="linux-fab-cube" aria-hidden="true">
      <span class="linux-fab-face linux-fab-front">Lx</span>
      <span class="linux-fab-face linux-fab-top"></span>
      <span class="linux-fab-face linux-fab-side"></span>
    </span>
    <span class="linux-fab-label">网页 Linux</span>
  `;
  document.body.appendChild(link);

  const sync = () => {
    const panel = document.querySelector(".chat-panel");
    link.hidden = !!(panel && !panel.hidden);
  };
  sync();
  const panel = document.querySelector(".chat-panel");
  if (panel) new MutationObserver(sync).observe(panel, { attributes: true, attributeFilter: ["hidden"] });
})();
