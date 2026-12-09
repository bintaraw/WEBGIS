/**
 * JS 3: map.js
 * Inisialisasi ArcGIS WebMap, Layer Controls, Query Statistik & Filter Spasial
 */
document.addEventListener("DOMContentLoaded", () => {
  window.WebGISUI.initUI();

  require([
    "esri/config",
    "esri/WebMap",
    "esri/views/MapView",
    "esri/widgets/Legend",
    "esri/widgets/BasemapGallery",
    "esri/widgets/Search",
    "esri/widgets/DistanceMeasurement2D",
    "esri/widgets/ScaleBar"
  ], function (
    esriConfig,
    WebMap,
    MapView,
    Legend,
    BasemapGallery,
    Search,
    DistanceMeasurement2D,
    ScaleBar
  ) {
    const cfg = window.WEBGIS_CONFIG;
    esriConfig.portalUrl = cfg.portalUrl;

    const webmap = new WebMap({
      portalItem: { id: cfg.webmapId }
    });

    let view = new MapView({
      container: "viewDiv",
      map: webmap,
      popup: {
        dockEnabled: true,
        dockOptions: { buttonEnabled: false, breakpoint: false }
      }
    });

    // Pindahkan tombol zoom bawaan ke kiri bawah agar tidak bertabrakan dengan drawer kanan
    view.ui.move("zoom", "bottom-left");
    view.ui.add(new ScaleBar({ view, unit: "metric" }), "bottom-left");

    // Inisialisasi Widgets
    const legendW = new Legend({ view, container: "legend-widget" });
    const galleryW = new BasemapGallery({ view, container: "basemap-widget" });
    const searchW = new Search({ view, container: "search-widget" });
    const measureW = new DistanceMeasurement2D({ view, container: "measure-widget" });

    // Live Koordinat Kursor
    const coordsEl = document.getElementById("live-coords");
    function bindPointer(v) { v.on("pointer-move", (event) => {
      const pt = v.toMap({ x: event.x, y: event.y });
      if (pt && pt.latitude && pt.longitude) {
        coordsEl.innerHTML = `<span>Lat: ${pt.latitude.toFixed(4)}°</span><span>Lon: ${pt.longitude.toFixed(4)}°</span>`;
      }
    }); }
    bindPointer(view);

    let initialExtent = null;
    let kopdesLayer = null;
    let statusFieldName = null;

    webmap.when(() => {
      initialExtent = view.extent ? view.extent.clone() : null;
      window.WebGISUI.hideLoader();

      const layers = webmap.layers.toArray().reverse();
      const layerListEl = document.getElementById("layer-list");
      const layerSelectEl = document.getElementById("layer-select");
      const layerCountBadge = document.getElementById("layer-count-badge");

      layerListEl.innerHTML = "";
      layerSelectEl.innerHTML = "";
      layerCountBadge.textContent = `${layers.length} Layer`;

      layers.forEach((layer, idx) => {
        // 1. Item Checkbox Layer di Drawer Kiri
        const row = document.createElement("label");
        row.className = "layer-row";

        const leftWrap = document.createElement("div");
        leftWrap.className = "layer-row-left";

        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.checked = layer.visible;
        cb.addEventListener("change", () => {
          layer.visible = cb.checked;
        });

        const nameSpan = document.createElement("span");
        nameSpan.className = "layer-name";
        nameSpan.title = layer.title;
        nameSpan.textContent = layer.title || `Layer ${idx + 1}`;

        leftWrap.appendChild(cb);
        leftWrap.appendChild(nameSpan);
        row.appendChild(leftWrap);
        layerListEl.appendChild(row);

        // 2. Opsi Dropdown Properti di Drawer Kanan
        const opt = document.createElement("option");
        opt.value = layer.id;
        opt.textContent = layer.title || `Layer ${idx + 1}`;
        layerSelectEl.appendChild(opt);

        // Deteksi Layer Titik Kopdes
        const kws = [cfg.targetPointLayerKeyword, "KOPDES", "KESESUAIAN"];
        if (!kopdesLayer && layer.type === "feature" && layer.title &&
            kws.some((k) => layer.title.toUpperCase().includes(String(k).toUpperCase()))) {
          kopdesLayer = layer;
        }
      });

      if (layers.length > 0) {
        syncLayerProperties(layers[0]);
      }

      // Cari layer status: utamakan yang cocok judulnya, lalu cek semua layer fitur lain
      // sampai ditemukan kolom berisi "Tidak Sesuai" / "Verifikasi" (tahan terhadap perubahan nama layer).
      (async () => {
        const feats = layers.filter((l) => l.type === "feature");
        const ordered = kopdesLayer ? [kopdesLayer, ...feats.filter((l) => l !== kopdesLayer)] : feats;
        for (const l of ordered) {
          if (await analyzeKopdesStatistics(l)) { kopdesLayer = l; return; }
        }
        console.warn("Layer status (Tidak Sesuai / Perlu Verifikasi) tidak ditemukan di WebMap.");
        ["count-tidak-sesuai", "count-verifikasi"].forEach((id) => (document.getElementById(id).textContent = "0"));
      })();
    }).catch((err) => {
      console.error("Error memuat WebMap:", err);
      window.WebGISUI.hideLoader();
      document.getElementById("layer-list").innerHTML = `
        <p style="font-size:12px; color:#ef4444; line-height:1.5;">
          Gagal memuat WebMap. Pastikan item WebMap &amp; layer sudah disetel ke <strong>Public</strong> di ArcGIS Online.
        </p>
      `;
    });

    // Hitung Statistik Otomatis ("Tidak Sesuai" vs "Perlu Verifikasi")
    async function analyzeKopdesStatistics(layer) {
      try {
        await layer.load();

        // 1. Cek jika layer memakai UniqueValueRenderer (simbologi kategori)
        let rendererField = layer.renderer && layer.renderer.field ? layer.renderer.field : null;
        const isStatusVal = (v) => { v = String(v || "").toLowerCase(); return v.includes("tidak sesuai") || v.includes("verifikasi"); };

        const query = layer.createQuery();
        query.where = "1=1";
        query.outFields = ["*"];
        query.returnGeometry = false;

        const res = await layer.queryFeatures(query);
        let tidakSesuai = 0;
        let perluVerifikasi = 0;

        // 2. Deteksi otomatis kolom yang isinya mengandung "Tidak Sesuai" atau "Verifikasi"
        if (res.features.length > 0) {
          const sampleAttrs = res.features[0].attributes;
          const allKeys = Object.keys(sampleAttrs);

          // Cari kolom yang nilainya cocok
          const detectedKey =
            (rendererField && res.features.some((f) => isStatusVal(f.attributes[rendererField])) ? rendererField : null) ||
            allKeys.find((key) => res.features.some((f) => isStatusVal(f.attributes[key])));

          if (detectedKey) {
            statusFieldName = detectedKey;
            console.log("Kolom status terdeteksi:", statusFieldName);

            res.features.forEach((feat) => {
              const val = String(feat.attributes[statusFieldName] || "").toLowerCase();
              if (val.includes("tidak sesuai")) tidakSesuai++;
              else if (val.includes("verifikasi")) perluVerifikasi++;
            });
          } else {
            console.warn("Kolom tidak ditemukan. Daftar kolom tersedia:", allKeys);
          }
        }

        document.getElementById("count-tidak-sesuai").textContent = tidakSesuai; window.animateNumber(document.getElementById("count-tidak-sesuai"), tidakSesuai);
        document.getElementById("count-verifikasi").textContent = perluVerifikasi; window.animateNumber(document.getElementById("count-verifikasi"), perluVerifikasi); window.updateDonut(tidakSesuai, perluVerifikasi);
        return tidakSesuai + perluVerifikasi > 0;
      } catch (e) {
        console.warn("Statistik layer tidak dapat dihitung otomatis:", e);
        return false;
      }
    }
    // Filter Klik Chip Status
    document.querySelectorAll(".filter-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        document.querySelectorAll(".filter-chip").forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");

        if (!kopdesLayer || !statusFieldName) return;
        const filterVal = chip.getAttribute("data-filter");

        if (filterVal === "ALL") {
          kopdesLayer.definitionExpression = null;
        } else {
          kopdesLayer.definitionExpression = `${statusFieldName} LIKE '%${filterVal}%'`;
        }
      });
    });

    // Sinkronisasi Panel Properti Layer
    const layerSelectEl = document.getElementById("layer-select");
    const legendToggleEl = document.getElementById("toggle-legend-visibility");
    const opacityRangeEl = document.getElementById("opacity-range");
    const opacityReadoutEl = document.getElementById("opacity-readout");
    const layerMetaBoxEl = document.getElementById("layer-meta-box");

    function syncLayerProperties(layer) {
      if (!layer) return;
      legendToggleEl.checked = layer.legendEnabled !== false;
      const pct = Math.round((layer.opacity ?? 1) * 100);
      opacityRangeEl.value = pct;
      opacityReadoutEl.textContent = `${pct}%`;
      layerMetaBoxEl.innerHTML = `
        <strong>Judul:</strong> ${layer.title}<br/>
        <strong>Tipe Layer:</strong> ${layer.type.toUpperCase()}<br/>
        <strong>Visibilitas:</strong> ${layer.visible ? "Ditampilkan" : "Disembunyikan"}
      `;
    }

    layerSelectEl.addEventListener("change", (e) => {
      const selected = webmap.findLayerById(e.target.value);
      syncLayerProperties(selected);
    });

    legendToggleEl.addEventListener("change", (e) => {
      const selected = webmap.findLayerById(layerSelectEl.value);
      if (selected) selected.legendEnabled = e.target.checked;
    });

    opacityRangeEl.addEventListener("input", (e) => {
      const val = Number(e.target.value);
      opacityReadoutEl.textContent = `${val}%`;
      const selected = webmap.findLayerById(layerSelectEl.value);
      if (selected) selected.opacity = val / 100;
    });

    // Tombol Reset Extent (Home)
    document.getElementById("tool-home").addEventListener("click", () => {
      if (initialExtent) view.goTo(initialExtent, { duration: 700 });
    });
    window.WebGISCore = {
      webmap, getView: () => view, setView: (v) => { view = v; },
      widgets: { legendW, galleryW, searchW }, getMeasure: () => measureW, bindPointer,
      getKopdes: () => kopdesLayer, getExtent: () => initialExtent
    };
  });
});
