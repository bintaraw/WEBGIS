/**
 * JS 2: ui.js
 * Pengendali Interaksi Antarmuka: Drawer, Popover, Modal, & Tema Dark/Light
 */
window.WebGISUI = (function () {
  function initUI() {
    const htmlEl = document.documentElement;
    const leftDrawer = document.getElementById("left-drawer");
    const rightDrawer = document.getElementById("right-drawer");
    const themeBtn = document.getElementById("btn-theme-toggle");
    const themeIcon = document.getElementById("theme-icon");
    const themeLabel = document.getElementById("theme-label");
    const arcgisCss = document.getElementById("arcgis-theme-css");

    // Toggle Drawer Kiri
    document.getElementById("btn-toggle-left").addEventListener("click", () => {
      leftDrawer.classList.toggle("closed");
    });
    document.getElementById("btn-close-left").addEventListener("click", () => {
      leftDrawer.classList.add("closed");
    });

    // Toggle Drawer Kanan
    document.getElementById("btn-toggle-right").addEventListener("click", () => {
      rightDrawer.classList.toggle("closed");
      document.body.classList.toggle("right-collapsed", rightDrawer.classList.contains("closed"));
    });
    document.getElementById("btn-close-right").addEventListener("click", () => {
      rightDrawer.classList.add("closed");
      document.body.classList.add("right-collapsed");
    });

    // Switch Tema Gelap / Terang
    themeBtn.addEventListener("click", () => {
      const current = htmlEl.getAttribute("data-theme") || "dark";
      const next = current === "dark" ? "light" : "dark";
      htmlEl.setAttribute("data-theme", next);

      if (next === "light") {
        themeIcon.textContent = "🌙";
        themeLabel.textContent = "Mode Gelap";
        arcgisCss.href = window.WEBGIS_CONFIG.arcgisThemes.light;
      } else {
        themeIcon.textContent = "☀️";
        themeLabel.textContent = "Mode Terang";
        arcgisCss.href = window.WEBGIS_CONFIG.arcgisThemes.dark;
      }
    });

    // Modal Info
    const infoModal = document.getElementById("info-modal");
    document.getElementById("btn-about").addEventListener("click", () => {
      infoModal.classList.remove("hidden");
    });
    document.getElementById("btn-close-modal").addEventListener("click", () => {
      infoModal.classList.add("hidden");
    });
    infoModal.addEventListener("click", (e) => {
      if (e.target === infoModal) infoModal.classList.add("hidden");
    });

    // Popover Toolbar
    const toolMap = {
      "tool-search": "popover-search",
      "tool-basemap": "popover-basemap",
      "tool-measure": "popover-measure"
    };

    Object.entries(toolMap).forEach(([btnId, popoverId]) => {
      const btn = document.getElementById(btnId);
      const pop = document.getElementById(popoverId);

      btn.addEventListener("click", () => {
        const isCurrentlyHidden = pop.classList.contains("hidden");

        // Tutup semua popover lain
        Object.values(toolMap).forEach((id) => {
          document.getElementById(id).classList.add("hidden");
        });
        Object.keys(toolMap).forEach((id) => {
          document.getElementById(id).classList.remove("active");
        });

        if (isCurrentlyHidden) {
          pop.classList.remove("hidden");
          btn.classList.add("active");
        }
      });
    });

    document.querySelectorAll(".close-popover").forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetId = btn.getAttribute("data-target");
        document.getElementById(targetId).classList.add("hidden");
        document.querySelectorAll(".map-tool-btn").forEach((b) => b.classList.remove("active"));
      });
    });
  }

  function hideLoader() {
    const loader = document.getElementById("app-loader");
    if (loader) loader.classList.add("hidden");
  }

  return { initUI, hideLoader };
})();
