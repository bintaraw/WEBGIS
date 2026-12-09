/** scene3d.js — peralihan 2D/3D (SceneView), orbit, matahari, kemiringan, tur terbang */
require(["esri/views/SceneView", "esri/views/MapView", "esri/widgets/Compass", "esri/widgets/ScaleBar",
  "esri/widgets/DirectLineMeasurement3D", "esri/widgets/DistanceMeasurement2D"],
function (SceneView, MapView, Compass, ScaleBar, DLM3D, DM2D) {
  const $ = (id) => document.getElementById(id);
  let mode = "2d", orbit = null, touring = false, measure = null;
  const popup = { dockEnabled: true, dockOptions: { buttonEnabled: false, breakpoint: false } };
  const sunDate = (h) => { const d = new Date(); d.setHours(Math.floor(h), (h % 1) * 60, 0, 0); return d; };

  function stopOrbit() { if (orbit) { cancelAnimationFrame(orbit); orbit = null; $("tool-orbit").classList.remove("active"); } }

  async function switchMode() {
    const c = window.WebGISCore; if (!c) return;
    stopOrbit();
    const old = c.getView(), vp = old.viewpoint.clone(), next = mode === "2d" ? "3d" : "2d";
    old.container = null;
    let nv;
    if (next === "3d") {
      c.webmap.ground = "world-elevation";
      nv = new SceneView({
        container: "viewDiv", map: c.webmap, viewpoint: vp, popup,
        qualityProfile: "low",
        environment: { atmosphere: { quality: "low" }, lighting: { type: "sun", date: sunDate(+$("sun-range").value), directShadowsEnabled: false } }
      });
    } else {
      nv = new MapView({ container: "viewDiv", map: c.webmap, viewpoint: vp, popup });
    }
    c.setView(nv);
    nv.ui.move("zoom", "bottom-left");
    nv.ui.add(next === "3d" ? new Compass({ view: nv }) : new ScaleBar({ view: nv, unit: "metric" }), "bottom-left");
    Object.values(c.widgets).forEach((w) => (w.view = nv));
    c.bindPointer(nv);
    (measure || c.getMeasure()).destroy();
    measure = next === "3d" ? new DLM3D({ view: nv, container: "measure-widget" }) : new DM2D({ view: nv, container: "measure-widget" });
    const k = c.getKopdes();
    if (k) k.elevationInfo = next === "3d" ? { mode: "relative-to-ground", offset: 35 } : null;
    mode = next;
    const on = next === "3d";
    $("tool-3d").classList.toggle("active", on);
    $("tool-3d").textContent = on ? "2D" : "3D";
    $("tool-orbit").disabled = !on; $("sun-range").disabled = !on; $("tilt-range").disabled = !on;
    $("mode-badge").textContent = on ? "3D" : "2D"; $("mode-badge").classList.toggle("accent", on);
    document.body.classList.toggle("mode-3d", on);
    document.body.classList.add("busy3d");
    let failed = false;
    try { await nv.when(); } catch (e) { failed = true; console.error("Gagal memuat 3D:", e); }
    if (!failed && location.protocol === "file:") { /* file:// sering memblokir worker 3D */ }
    if (failed) {
      const t = document.createElement("div"); t.className = "toast3d";
      t.textContent = "3D gagal dimuat" + (location.protocol === "file:" ? " karena halaman dibuka lewat file://. Jalankan JALANKAN.bat atau Live Server." : ". Aktifkan akselerasi hardware browser.") + " Kembali ke 2D.";
      document.body.appendChild(t); setTimeout(() => t.remove(), 7000);
      document.body.classList.remove("busy3d");
      return switchMode();
    }
    document.body.classList.remove("busy3d");
    if (on) nv.goTo({ tilt: +$("tilt-range").value, heading: 20 }, { duration: 1600 });
  }

  $("tool-3d").addEventListener("click", switchMode);
  $("tool-orbit").addEventListener("click", () => {
    if (orbit) return stopOrbit();
    $("tool-orbit").classList.add("active");
    const v = window.WebGISCore.getView();
    (function spin() { const cam = v.camera.clone(); cam.heading += 0.18; v.camera = cam; orbit = requestAnimationFrame(spin); })();
  });
  $("sun-range").addEventListener("input", (e) => {
    const h = +e.target.value; $("sun-readout").textContent = `${String(Math.floor(h)).padStart(2, "0")}:${h % 1 ? "30" : "00"}`;
    const v = window.WebGISCore.getView(); if (mode === "3d") v.environment.lighting.date = sunDate(h);
  });
  $("tilt-range").addEventListener("input", (e) => {
    $("tilt-readout").textContent = e.target.value + "°";
    const v = window.WebGISCore.getView(); if (mode === "3d") v.goTo({ tilt: +e.target.value }, { animate: false });
  });

  $("tool-tour").addEventListener("click", async () => {
    const c = window.WebGISCore, k = c && c.getKopdes();
    if (!k) return;
    if (touring) { touring = false; $("tool-tour").classList.remove("active"); return; }
    touring = true; $("tool-tour").classList.add("active");
    const q = k.createQuery(); q.where = k.definitionExpression || "1=1"; q.returnGeometry = true; q.num = 15;
    const feats = (await k.queryFeatures(q)).features;
    for (const f of feats) {
      if (!touring) break;
      const v = c.getView();
      try { await v.goTo({ target: f.geometry, scale: 9000, tilt: mode === "3d" ? 60 : 0, heading: Math.random() * 90 }, { duration: 2500 }); } catch (e) {}
      v.openPopup && v.openPopup({ features: [f], location: f.geometry });
      await new Promise((r) => setTimeout(r, 2200));
    }
    touring = false; $("tool-tour").classList.remove("active");
  });
});
