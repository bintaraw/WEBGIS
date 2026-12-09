/** enhance.js — efek UI: counter animasi, donut chart, tilt 3D kartu, spotlight kursor */
window.animateNumber = function (el, to) {
  const t0 = performance.now(), dur = 900;
  (function tick(t) {
    const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
    el.textContent = Math.round(to * e);
    if (k < 1) requestAnimationFrame(tick);
  })(t0);
};
window.updateDonut = function (a, b) {
  const tot = a + b, C = 2 * Math.PI * 46;
  const set = (id, len, off) => {
    const c = document.getElementById(id);
    c.style.strokeDasharray = `${len} ${C}`; c.style.strokeDashoffset = -off;
  };
  const la = tot ? (a / tot) * C : 0, lb = tot ? (b / tot) * C : 0;
  set("d-red", la, 0); set("d-amber", lb, la);
  window.animateNumber(document.getElementById("d-total"), tot);
  document.getElementById("pct-red").textContent = tot ? Math.round((a / tot) * 100) + "%" : "0%";
  document.getElementById("pct-amber").textContent = tot ? Math.round((b / tot) * 100) + "%" : "0%";
};
document.addEventListener("DOMContentLoaded", () => {
  const bind = (el) => {
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      el.style.transform = `perspective(600px) rotateY(${x * 14}deg) rotateX(${-y * 14}deg) translateZ(6px)`;
    });
    el.addEventListener("pointerleave", () => (el.style.transform = ""));
  };
  document.querySelectorAll(".tilt, .kpi-card, .loader-card").forEach(bind);
  document.addEventListener("pointermove", (e) => {
    document.documentElement.style.setProperty("--mx", e.clientX + "px");
    document.documentElement.style.setProperty("--my", e.clientY + "px");
  });
  document.getElementById("tool-full").addEventListener("click", () => {
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  });
});

document.addEventListener("DOMContentLoaded", () => {
  const au = document.getElementById("bgm"), btn = document.getElementById("btn-music"), pill = document.getElementById("music-pill"), vol = document.getElementById("music-vol");
  au.volume = 0.6;
  const sync = () => { const on = !au.paused; btn.textContent = on ? "❚❚" : "▶"; pill.classList.toggle("playing", on); };
  const play = () => au.play().then(sync).catch(sync);
  btn.addEventListener("click", (e) => { e.stopPropagation(); au.paused ? play() : (au.pause(), sync()); au.dataset.user = "1"; });
  vol.addEventListener("input", () => (au.volume = vol.value / 100));
  play(); // dicoba otomatis; jika diblokir browser, mulai pada klik pertama
  document.addEventListener("pointerdown", () => { if (au.paused && !au.dataset.user) { au.dataset.user = "1"; play(); } }, { once: true });
});
