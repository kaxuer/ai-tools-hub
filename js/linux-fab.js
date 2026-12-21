(function () {
  if (document.querySelector(".linux-fab")) return;
  const link = document.createElement("a");
  link.className = "linux-fab";
  link.href = "/linux";
  link.target = "_blank";
  link.rel = "noopener";
  link.title = "云电脑";
  link.setAttribute("aria-label", "云电脑");
  const columns = ["010110", "101001", "011010", "100101", "010011"];
  link.innerHTML = `
    <span class="linux-fab-rain" aria-hidden="true">
      ${columns.map((bits, index) => `<span style="--i:${index}">${bits.split("").join("<br>")}<br>${bits.split("").join("<br>")}</span>`).join("")}
    </span>
    <span class="linux-fab-mark" aria-hidden="true">VDI</span>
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
