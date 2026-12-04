/*
 * Efeitos de gamificação: confete, texto flutuante (+120 kcal), avisos (toast).
 * Tudo leve e sem dependências.
 */
(function () {
  "use strict";

  const reduceMotion = () =>
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const COLORS = ["#7c5cff", "#22c55e", "#f59e0b", "#38bdf8", "#f472b6", "#facc15"];

  /* ---------- Confete ---------- */
  function confetti(opts) {
    if (reduceMotion()) return;
    const o = Object.assign({ count: 120, x: 0.5, y: 0.35, spread: 1 }, opts);
    const root = document.getElementById("fx-root");
    const canvas = document.createElement("canvas");
    canvas.className = "confetti";
    const dpr = window.devicePixelRatio || 1;
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    root.appendChild(canvas);
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);

    const parts = [];
    for (let i = 0; i < o.count; i++) {
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.1 * o.spread;
      const speed = 6 + Math.random() * 9;
      parts.push({
        x: w * o.x, y: h * o.y,
        vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
        size: 5 + Math.random() * 6,
        rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
        color: COLORS[i % COLORS.length],
        shape: Math.random() < 0.3 ? "circle" : "rect",
      });
    }
    const start = performance.now();
    function frame(t) {
      const elapsed = t - start;
      ctx.clearRect(0, 0, w, h);
      parts.forEach((p) => {
        p.vy += 0.28; p.vx *= 0.985; p.vy *= 0.985;
        p.x += p.vx; p.y += p.vy; p.rot += p.vr;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - elapsed / 2200);
        ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.shape === "circle") {
          ctx.beginPath(); ctx.arc(0, 0, p.size / 2.4, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        }
        ctx.restore();
      });
      if (elapsed < 2200) requestAnimationFrame(frame);
      else canvas.remove();
    }
    requestAnimationFrame(frame);
  }

  /* ---------- Texto que sobe e some (+120 kcal) ---------- */
  function floatText(text, anchorEl, cls) {
    if (reduceMotion()) return;
    const root = document.getElementById("fx-root");
    const el = document.createElement("div");
    el.className = "float-text " + (cls || "");
    el.textContent = text;
    let x = window.innerWidth / 2;
    let y = window.innerHeight / 3;
    if (anchorEl) {
      const r = anchorEl.getBoundingClientRect();
      x = r.left + r.width / 2;
      y = r.top + r.height / 2;
    }
    el.style.left = x + "px";
    el.style.top = y + "px";
    root.appendChild(el);
    el.addEventListener("animationend", () => el.remove());
  }

  /* ---------- Aviso rápido ---------- */
  function toast(text, emoji) {
    const root = document.getElementById("toast-root");
    const el = document.createElement("div");
    el.className = "toast";
    el.innerHTML = (emoji ? `<span class="toast-emoji">${emoji}</span>` : "") +
      `<span>${UI.esc(text)}</span>`;
    root.appendChild(el);
    setTimeout(() => el.classList.add("out"), 2400);
    setTimeout(() => el.remove(), 2800);
  }

  /* ---------- Faz um elemento "pular" ---------- */
  function pop(el, cls) {
    if (!el) return;
    const c = cls || "pop";
    el.classList.remove(c);
    void el.offsetWidth; // reinicia a animação
    el.classList.add(c);
  }

  function buzz() {
    if (navigator.vibrate) navigator.vibrate(12);
  }

  window.FX = { confetti, floatText, toast, pop, buzz };
})();
