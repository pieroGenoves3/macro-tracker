/*
 * Peso: registro diário e gráfico de evolução (SVG próprio, sem biblioteca).
 */
(function () {
  "use strict";

  const { esc, fmt, parseNum } = UI;
  const kgFmt = (n) => Number(n).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  const RANGES = [
    { id: "30", label: "30 dias", days: 30 },
    { id: "90", label: "90 dias", days: 90 },
    { id: "all", label: "Tudo", days: 0 },
  ];
  let currentRange = "30";

  function niceTicks(min, max, count) {
    const span = max - min || 1;
    const raw = span / count;
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= count) || raw;
    const lo = Math.floor(min / step) * step;
    const hi = Math.ceil(max / step) * step;
    const ticks = [];
    for (let v = lo; v <= hi + step / 2; v += step) ticks.push(+v.toFixed(2));
    return ticks;
  }

  function drawChart(container, weights) {
    const range = RANGES.find((r) => r.id === currentRange);
    let data = weights;
    if (range.days) {
      const from = UI.addDays(UI.today(), -range.days + 1);
      data = weights.filter((w) => w.data >= from);
    }
    if (data.length < 2) {
      container.innerHTML = `<div class="chart-empty">
        <div class="empty-emoji">📈</div>
        <p>${weights.length < 2
          ? "Registre o peso por pelo menos dois dias para ver o gráfico."
          : "Poucos registros neste período. Tente \"Tudo\"."}</p></div>`;
      return;
    }

    const W = Math.max(280, container.clientWidth);
    const H = 220;
    const pad = { t: 16, r: 16, b: 26, l: 40 };
    const iw = W - pad.l - pad.r;
    const ih = H - pad.t - pad.b;

    const t0 = UI.fromISO(data[0].data).getTime();
    const t1 = UI.fromISO(data[data.length - 1].data).getTime();
    const kgs = data.map((d) => d.kg);
    const ticks = niceTicks(Math.min(...kgs) - 0.3, Math.max(...kgs) + 0.3, 4);
    const yMin = ticks[0];
    const yMax = ticks[ticks.length - 1];

    const x = (iso) => pad.l + ((UI.fromISO(iso).getTime() - t0) / (t1 - t0 || 1)) * iw;
    const y = (kg) => pad.t + (1 - (kg - yMin) / (yMax - yMin || 1)) * ih;

    const pts = data.map((d) => [x(d.data), y(d.kg)]);
    const line = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ");
    const area = line + ` L${pts[pts.length - 1][0].toFixed(1)},${pad.t + ih} L${pts[0][0].toFixed(1)},${pad.t + ih} Z`;
    const showDots = data.length <= 45;
    const mid = data[Math.floor(data.length / 2)];
    const xLabels = [data[0], mid, data[data.length - 1]].filter((d, i, a) => a.indexOf(d) === i);
    const last = data[data.length - 1];

    container.innerHTML = `
      <svg class="chart" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img"
        aria-label="Gráfico de peso de ${UI.shortDate(data[0].data)} a ${UI.shortDate(last.data)}">
        <defs>
          <linearGradient id="wgrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="var(--accent)" stop-opacity=".28"/>
            <stop offset="1" stop-color="var(--accent)" stop-opacity="0"/>
          </linearGradient>
        </defs>
        ${ticks.map((t) => `
          <line class="grid" x1="${pad.l}" x2="${W - pad.r}" y1="${y(t)}" y2="${y(t)}"/>
          <text class="axis" x="${pad.l - 8}" y="${y(t) + 4}" text-anchor="end">${fmt(t, 1)}</text>`).join("")}
        ${xLabels.map((d, i) => `<text class="axis" x="${x(d.data)}" y="${H - 6}"
          text-anchor="${i === 0 ? "start" : i === xLabels.length - 1 ? "end" : "middle"}">${UI.shortDate(d.data)}</text>`).join("")}
        <path class="chart-area" d="${area}" fill="url(#wgrad)"/>
        <path class="chart-line" d="${line}" pathLength="1"/>
        ${showDots ? pts.map((p) => `<circle class="chart-dot" cx="${p[0]}" cy="${p[1]}" r="4"/>`).join("") : ""}
        <circle class="chart-last" cx="${pts[pts.length - 1][0]}" cy="${pts[pts.length - 1][1]}" r="5.5"/>
        <g class="cross" visibility="hidden">
          <line class="cross-line" y1="${pad.t}" y2="${pad.t + ih}"/>
          <circle class="cross-dot" r="6"/>
        </g>
        <rect class="hit" x="${pad.l}" y="0" width="${iw}" height="${H}" fill="transparent"/>
      </svg>
      <div class="tooltip" hidden></div>`;

    // Cruz + tooltip ao tocar/passar o dedo
    const svg = container.querySelector("svg");
    const cross = svg.querySelector(".cross");
    const tip = container.querySelector(".tooltip");
    function show(ev) {
      const r = svg.getBoundingClientRect();
      const px = ((ev.clientX - r.left) / r.width) * W;
      let best = 0;
      pts.forEach((p, i) => { if (Math.abs(p[0] - px) < Math.abs(pts[best][0] - px)) best = i; });
      const [cx, cy] = pts[best];
      cross.setAttribute("visibility", "visible");
      cross.querySelector(".cross-line").setAttribute("x1", cx);
      cross.querySelector(".cross-line").setAttribute("x2", cx);
      cross.querySelector(".cross-dot").setAttribute("cx", cx);
      cross.querySelector(".cross-dot").setAttribute("cy", cy);
      const d = data[best];
      tip.innerHTML = `<b>${kgFmt(d.kg)} kg</b><span>${esc(UI.dayLabel(d.data))}</span>`;
      tip.hidden = false;
      const left = (cx / W) * r.width;
      tip.style.left = Math.min(Math.max(left, 50), r.width - 50) + "px";
      tip.style.top = Math.max(0, (cy / H) * r.height - 54) + "px";
    }
    function hide() { cross.setAttribute("visibility", "hidden"); tip.hidden = true; }
    const hit = svg.querySelector(".hit");
    hit.addEventListener("pointerdown", show);
    hit.addEventListener("pointermove", show);
    hit.addEventListener("pointerleave", hide);
    hit.addEventListener("pointerup", (ev) => { if (ev.pointerType !== "mouse") setTimeout(hide, 1500); });
  }

  async function render(app) {
    let weights = await DB.listWeights();
    const today = UI.today();

    app.innerHTML = `
      <header class="page-head"><h1>Peso</h1></header>

      <form class="card weigh-card" autocomplete="off">
        <div class="weigh-row">
          <label class="field grow">
            <span>Peso (kg)</span>
            <input name="kg" class="kg-input" inputmode="decimal" placeholder="0,0" />
          </label>
          <label class="field">
            <span>Dia</span>
            <input name="data" type="date" value="${today}" max="${today}" />
          </label>
        </div>
        <button class="btn primary full" type="submit">Registrar peso</button>
        <p class="weigh-msg"></p>
      </form>

      <section class="card chart-card">
        <div class="chart-head">
          <div>
            <div class="stat-label">Peso atual</div>
            <div class="stat-big"><span class="cur-kg">–</span> <small>kg</small></div>
          </div>
          <div class="stat-delta"></div>
        </div>
        <div class="seg ranges" role="radiogroup" aria-label="Período">
          ${RANGES.map((r) => `<label><input type="radio" name="range" value="${r.id}" ${r.id === currentRange ? "checked" : ""}/><span>${r.label}</span></label>`).join("")}
        </div>
        <div class="chart-box"></div>
      </section>

      <section class="card">
        <h2 class="card-title">Registros</h2>
        <ul class="weight-list"></ul>
      </section>`;

    const form = app.querySelector(".weigh-card");
    const chartBox = app.querySelector(".chart-box");

    function fillForm() {
      const w = weights.find((x) => x.data === form.data.value);
      form.kg.value = w ? String(w.kg).replace(".", ",") : "";
      app.querySelector(".weigh-msg").textContent = w ? "Já tem registro neste dia; salvar substitui." : "";
    }

    function draw() {
      const last = weights[weights.length - 1];
      app.querySelector(".cur-kg").textContent = last ? kgFmt(last.kg) : "–";
      const deltaEl = app.querySelector(".stat-delta");
      const range = RANGES.find((r) => r.id === currentRange);
      const from = range.days ? UI.addDays(today, -range.days + 1) : "";
      const inRange = weights.filter((w) => w.data >= from);
      if (inRange.length >= 2) {
        const d = inRange[inRange.length - 1].kg - inRange[0].kg;
        deltaEl.innerHTML = `<b>${d > 0 ? "+" : d < 0 ? "−" : ""}${fmt(Math.abs(d), 1)} kg</b><span>no período</span>`;
      } else deltaEl.innerHTML = "";
      drawChart(chartBox, weights);

      const list = app.querySelector(".weight-list");
      if (!weights.length) {
        list.innerHTML = `<li class="empty"><p>Nenhum registro ainda. Que tal começar hoje?</p></li>`;
        return;
      }
      const rev = weights.slice().reverse().slice(0, 60);
      list.innerHTML = rev.map((w, i) => {
        const prev = rev[i + 1];
        const d = prev ? w.kg - prev.kg : 0;
        return `<li class="weight-row">
          <span>${esc(UI.dayLabel(w.data))}</span>
          <span class="w-delta">${prev && d ? (d > 0 ? "▲ " : "▼ ") + fmt(Math.abs(d), 1) : ""}</span>
          <b>${kgFmt(w.kg)} kg</b>
          <button class="icon-btn small" data-del="${w.data}" aria-label="Apagar registro">✕</button>
        </li>`;
      }).join("");
    }

    fillForm();
    draw();

    form.data.addEventListener("change", fillForm);
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const kg = parseNum(form.kg.value);
      const data = form.data.value || today;
      if (!(kg > 20 && kg < 400)) { FX.pop(form.kg, "shake"); return; }
      const prev = weights.filter((w) => w.data < data).pop();
      await DB.saveWeight(data, kg);
      weights = await DB.listWeights();
      draw();
      fillForm();
      FX.pop(app.querySelector(".stat-big"));
      FX.buzz();
      FX.confetti({ count: 70, y: 0.3 });
      let msg = "Peso registrado!";
      if (prev) {
        const d = kg - prev.kg;
        msg = d === 0 ? "Mesmo peso do último registro" :
          `${d > 0 ? "+" : "−"}${fmt(Math.abs(d), 1)} kg desde ${UI.dayLabel(prev.data).toLowerCase()}`;
      }
      FX.toast(msg, "⚖️");
    });

    app.querySelector(".ranges").addEventListener("change", (ev) => {
      currentRange = ev.target.value;
      draw();
    });

    app.querySelector(".weight-list").addEventListener("click", async (ev) => {
      const b = ev.target.closest("[data-del]");
      if (!b) return;
      const ok = await UI.confirmSheet(`Apagar o peso de ${UI.dayLabel(b.dataset.del).toLowerCase()}?`, "Apagar", { danger: true });
      if (!ok) return;
      await DB.deleteWeight(b.dataset.del);
      weights = await DB.listWeights();
      draw(); fillForm();
    });

    // Redesenha o gráfico se a largura mudar (girar o celular)
    let lastW = chartBox.clientWidth;
    window.onresize = () => {
      if (!chartBox.isConnected) { window.onresize = null; return; }
      if (chartBox.clientWidth !== lastW) { lastW = chartBox.clientWidth; drawChart(chartBox, weights); }
    };
  }

  window.Screens = window.Screens || {};
  window.Screens.peso = render;
})();
