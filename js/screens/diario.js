/*
 * Diário: o dia com as refeições, anéis de meta e sequência de dias (🔥).
 * Rota: #/dia/AAAA-MM-DD (sem data = hoje).
 */
(function () {
  "use strict";

  const { esc, fmt, parseNum, macrosOf, sumMacros, qtdLabel } = UI;

  const MEALS = [
    { id: "cafe", nome: "Café da manhã", emoji: "☕" },
    { id: "almoco", nome: "Almoço", emoji: "🍛" },
    { id: "lanche", nome: "Lanche", emoji: "🥪" },
    { id: "jantar", nome: "Jantar", emoji: "🍝" },
    { id: "extra", nome: "Ceia e extras", emoji: "🍫" },
  ];

  const R = 54;
  const CIRC = 2 * Math.PI * R;

  // Faixa considerada "na meta" de calorias
  const KCAL_OK_MIN = 0.9;
  const KCAL_OK_MAX = 1.1;

  function kcalState(kcal, goal) {
    if (!goal) return "under";
    const r = kcal / goal;
    if (r > KCAL_OK_MAX) return "over";
    if (r >= KCAL_OK_MIN) return "ok";
    return "under";
  }

  /* ---------- Sequência de dias com registro ---------- */
  async function computeStreak() {
    const all = await DB.allEntries();
    const days = new Set(all.map((e) => e.data));
    let d = UI.today();
    if (!days.has(d)) d = UI.addDays(d, -1); // hoje ainda pode ser registrado
    let n = 0;
    while (days.has(d)) { n++; d = UI.addDays(d, -1); }
    return n;
  }

  /* ---------- Tela ---------- */
  async function render(app, params) {
    const date = params.date || UI.today();
    const isToday = date === UI.today();
    let goals = await DB.getGoals();
    let entries = [];
    let streak = await computeStreak();

    app.innerHTML = `
      <header class="day-nav">
        <a class="icon-btn" href="#/dia/${UI.addDays(date, -1)}" aria-label="Dia anterior">‹</a>
        <label class="day-label">
          <span class="day-title">${esc(UI.dayLabel(date))}</span>
          <span class="day-sub">${UI.fromISO(date).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" })}</span>
          <input type="date" class="day-picker" value="${date}" aria-label="Escolher dia" />
        </label>
        <a class="icon-btn ${isToday ? "disabled" : ""}" href="#/dia/${UI.addDays(date, 1)}" aria-label="Próximo dia">›</a>
      </header>

      <div class="day-tools">
        <span class="streak ${streak ? "" : "cold"}" title="Dias seguidos com registro">
          <span class="flame">🔥</span><b class="streak-n">${streak}</b>
          <span class="streak-txt">${streak === 1 ? "dia" : "dias"}</span>
        </span>
        ${isToday ? "" : `<a class="chip" href="#/dia">Voltar para hoje</a>`}
      </div>

      <section class="summary card">
        <div class="ring-wrap">
          <svg class="ring" viewBox="0 0 128 128" aria-hidden="true">
            <circle class="ring-bg" cx="64" cy="64" r="${R}" />
            <circle class="ring-fg" cx="64" cy="64" r="${R}"
              stroke-dasharray="${CIRC}" stroke-dashoffset="${CIRC}" />
          </svg>
          <div class="ring-center">
            <b class="kcal-now">0</b>
            <span class="kcal-goal">de ${fmt(goals.kcal)} kcal</span>
            <span class="kcal-left"></span>
          </div>
        </div>
        <div class="bars">
          ${[["prot", "Proteína", "p"], ["carb", "Carboidrato", "c"], ["gord", "Gordura", "g"]].map(([k, label, cls]) => `
            <div class="bar-item ${cls}" data-k="${k}">
              <div class="bar-head"><span>${label}</span><span class="bar-val">0 / ${fmt(goals[k])} g</span></div>
              <div class="bar"><div class="bar-fill" style="width:0%"></div></div>
            </div>`).join("")}
        </div>
      </section>

      <section class="meals">
        ${MEALS.map((m) => `
          <div class="meal card" data-meal="${m.id}">
            <div class="meal-head">
              <span class="meal-emoji" aria-hidden="true">${m.emoji}</span>
              <span class="meal-name">${m.nome}</span>
              <span class="meal-kcal"></span>
              <button class="add-btn" data-add="${m.id}" aria-label="Adicionar em ${m.nome}">＋</button>
            </div>
            <ul class="meal-items"></ul>
          </div>`).join("")}
      </section>`;

    const ringFg = app.querySelector(".ring-fg");
    const summaryEl = app.querySelector(".summary");

    function totals() {
      return sumMacros(entries.map((e) => macrosOf(e.food, e.qtd)));
    }

    function drawSummary() {
      const t = totals();
      const ratio = goals.kcal ? Math.min(t.kcal / goals.kcal, 1) : 0;
      ringFg.style.strokeDashoffset = String(CIRC * (1 - ratio));
      summaryEl.dataset.state = kcalState(t.kcal, goals.kcal);
      app.querySelector(".kcal-now").textContent = fmt(t.kcal);
      const left = goals.kcal - t.kcal;
      app.querySelector(".kcal-left").textContent =
        left >= 0 ? `faltam ${fmt(left)}` : `passou ${fmt(-left)}`;
      app.querySelectorAll(".bar-item").forEach((el) => {
        const k = el.dataset.k;
        const pct = goals[k] ? Math.min(100, (t[k] / goals[k]) * 100) : 0;
        el.querySelector(".bar-fill").style.width = pct + "%";
        el.querySelector(".bar-val").textContent = `${fmt(t[k])} / ${fmt(goals[k])} g`;
        el.classList.toggle("done", goals[k] > 0 && t[k] >= goals[k]);
      });
    }

    function drawMeals(newId) {
      MEALS.forEach((m) => {
        const card = app.querySelector(`.meal[data-meal="${m.id}"]`);
        const items = entries.filter((e) => e.refeicao === m.id)
          .sort((a, b) => a.criadoEm - b.criadoEm);
        const sum = sumMacros(items.map((e) => macrosOf(e.food, e.qtd)));
        card.querySelector(".meal-kcal").textContent = items.length ? `${fmt(sum.kcal)} kcal` : "";
        card.classList.toggle("empty-meal", !items.length);
        card.querySelector(".meal-items").innerHTML = items.map((e) => {
          const mm = macrosOf(e.food, e.qtd);
          return `
            <li class="${e.id === newId ? "item-new" : ""}">
              <button class="entry-row" data-id="${e.id}">
                <span class="food-main">
                  <span class="food-name">${esc(e.food.nome)}</span>
                  <span class="food-sub">${qtdLabel(e.qtd, e.food.unidade)}${e.food.marca ? " · " + esc(e.food.marca) : ""}</span>
                </span>
                <span class="entry-macros">
                  <b>${fmt(mm.kcal)}</b>
                  <span class="mini-macros"><i class="p">P ${fmt(mm.prot)}</i><i class="c">C ${fmt(mm.carb)}</i><i class="g">G ${fmt(mm.gord)}</i></span>
                </span>
              </button>
            </li>`;
        }).join("");
      });
    }

    async function reload(newId) {
      entries = await DB.entriesByDate(date);
      drawSummary();
      drawMeals(newId);
    }

    // Desenha com o anel em zero e anima até o valor real
    entries = await DB.entriesByDate(date);
    drawMeals();
    requestAnimationFrame(() => requestAnimationFrame(drawSummary));

    /* ----- Comemorações depois de adicionar ----- */
    async function celebrate(before, after, mealId, wasEmptyDay) {
      const card = app.querySelector(`.meal[data-meal="${mealId}"]`);
      const added = after.kcal - before.kcal;
      FX.floatText(`+${fmt(added)} kcal`, card.querySelector(".meal-kcal") || card, "kcal");
      FX.pop(app.querySelector(".ring-wrap"));
      FX.buzz();

      let party = false;
      // Meta de calorias atingida (dentro da faixa)
      if (kcalState(before.kcal, goals.kcal) === "under" && kcalState(after.kcal, goals.kcal) === "ok") {
        FX.toast("Calorias na meta!", "🎯"); party = true;
      } else if (kcalState(before.kcal, goals.kcal) !== "over" && kcalState(after.kcal, goals.kcal) === "over") {
        FX.toast("Passou da meta de calorias", "⚠️");
      }
      if (goals.prot && before.prot < goals.prot && after.prot >= goals.prot) {
        setTimeout(() => FX.toast("Meta de proteína batida!", "💪"), party ? 600 : 0);
        party = true;
      }
      if (party) FX.confetti();

      // Primeiro registro de hoje aumenta a sequência
      if (isToday && wasEmptyDay) {
        const n = await computeStreak();
        if (n > streak) {
          streak = n;
          const el = app.querySelector(".streak");
          el.classList.remove("cold");
          el.querySelector(".streak-n").textContent = n;
          el.querySelector(".streak-txt").textContent = n === 1 ? "dia" : "dias";
          FX.pop(el, "burn");
          const milestone = [3, 7, 14, 30, 60, 100, 365].includes(n);
          setTimeout(() => FX.toast(
            n === 1 ? "Sequência iniciada!" : `${n} dias seguidos!`, "🔥"), 900);
          if (milestone) setTimeout(() => FX.confetti({ count: 200 }), 900);
        }
      }
    }

    /* ----- Adicionar alimento ----- */
    function openAdd(mealId) {
      const meal = MEALS.find((m) => m.id === mealId);
      let foods = [];
      let q = "";
      const s = UI.openSheet(`
        <div class="add-step search-step">
          <input class="search" type="search" placeholder="Buscar alimento" aria-label="Buscar alimento" />
          <button class="btn ghost full new-food">＋ Cadastrar novo alimento</button>
          <ul class="food-list pick"></ul>
        </div>
        <div class="add-step qty-step" hidden></div>`,
      { title: `${meal.emoji} ${meal.nome}`, tall: true });

      const list = s.el.querySelector(".food-list");
      const searchStep = s.el.querySelector(".search-step");
      const qtyStep = s.el.querySelector(".qty-step");

      function drawList() {
        const shown = foods.filter((f) => Foods.matches(f, q));
        if (!foods.length) {
          list.innerHTML = `<li class="empty"><div class="empty-emoji">🥑</div>
            <p>Você ainda não cadastrou alimentos.<br/>Comece pelo botão acima.</p></li>`;
        } else if (!shown.length) {
          list.innerHTML = `<li class="empty"><p>Nada encontrado. Que tal cadastrar "${esc(q)}"?</p></li>`;
        } else {
          list.innerHTML = shown.map((f) => Foods.foodRow(f)).join("");
        }
      }
      async function loadFoods() {
        foods = Foods.sortFoods(await DB.listFoods());
        drawList();
      }
      loadFoods();

      s.el.querySelector(".search").addEventListener("input", (ev) => { q = ev.target.value; drawList(); });
      s.el.querySelector(".new-food").addEventListener("click", () => {
        Foods.openForm(q ? { nome: q, porcao: 100, unidade: "g" } : null, (food) => {
          if (food) { loadFoods(); showQty(food); }
        });
      });
      list.addEventListener("click", (ev) => {
        const b = ev.target.closest(".food-row");
        if (!b) return;
        const food = foods.find((f) => f.id === b.dataset.id);
        if (food) showQty(food);
      });

      function showQty(food) {
        searchStep.hidden = true;
        qtyStep.hidden = false;
        qtyStep.innerHTML = qtyForm(food, food.porcao, "Adicionar");
        bindQty(qtyStep, food, {
          back() { qtyStep.hidden = true; searchStep.hidden = false; },
          async submit(qtd) {
            const before = totals();
            const wasEmpty = entries.length === 0;
            const e = await DB.addEntry({
              data: date, refeicao: mealId, foodId: food.id, qtd,
              food: {
                nome: food.nome, marca: food.marca || "", porcao: food.porcao, unidade: food.unidade,
                kcal: food.kcal, prot: food.prot, carb: food.carb, gord: food.gord,
              },
            });
            s.close();
            await reload(e.id);
            celebrate(before, totals(), mealId, wasEmpty);
          },
        });
      }
    }

    /* ----- Quantidade (usado para adicionar e editar) ----- */
    function qtyForm(food, qtd, okLabel, mealId) {
      const u = food.unidade;
      const chips = u === "un"
        ? [0.5, 1, 2, 3].map((n) => ({ v: n * food.porcao, t: `${fmt(n * food.porcao, 2)} un` }))
        : [0.5, 1, 1.5, 2].map((n) => ({ v: n * food.porcao, t: `${fmt(n * food.porcao, 1)} ${u}` }));
      return `
        <form class="form qty-form" autocomplete="off">
          <div class="qty-food">
            ${okLabel === "Adicionar" ? '<button type="button" class="icon-btn back" aria-label="Voltar">‹</button>' : ""}
            <div><div class="food-name">${esc(food.nome)}</div>
            <div class="food-sub">${food.marca ? esc(food.marca) + " · " : ""}${Foods.porcaoLabel(food)} = ${fmt(food.kcal)} kcal</div></div>
          </div>
          <label class="field">
            <span>Quantidade (${u === "un" ? "unidades" : u})</span>
            <input name="qtd" class="qtd-input" inputmode="decimal" value="${String(+qtd.toFixed(2)).replace(".", ",")}" />
          </label>
          <div class="chips">${chips.map((c) => `<button type="button" class="chip" data-v="${c.v}">${c.t}</button>`).join("")}</div>
          ${mealId ? `<div class="field"><span>Refeição</span>
            <select name="refeicao">${MEALS.map((m) => `<option value="${m.id}" ${m.id === mealId ? "selected" : ""}>${m.emoji} ${m.nome}</option>`).join("")}</select></div>` : ""}
          <div class="preview"></div>
          <div class="row-btns">
            ${okLabel === "Salvar" ? '<button type="button" class="btn danger ghost" data-a="del">Remover</button>' : ""}
            <button type="submit" class="btn primary">${okLabel}</button>
          </div>
        </form>`;
    }

    function bindQty(root, food, handlers) {
      const form = root.querySelector("form");
      const input = form.qtd;
      const preview = root.querySelector(".preview");
      function upd() {
        const q = parseNum(input.value);
        const m = macrosOf(food, isFinite(q) ? q : 0);
        preview.innerHTML = `
          <div class="pv kcal"><b>${fmt(m.kcal)}</b><span>kcal</span></div>
          <div class="pv p"><b>${fmt(m.prot, 1)}</b><span>prot</span></div>
          <div class="pv c"><b>${fmt(m.carb, 1)}</b><span>carb</span></div>
          <div class="pv g"><b>${fmt(m.gord, 1)}</b><span>gord</span></div>`;
      }
      upd();
      input.addEventListener("input", upd);
      setTimeout(() => { input.focus(); input.select(); }, 280);
      root.querySelectorAll(".chips .chip").forEach((c) => c.addEventListener("click", () => {
        input.value = String(+Number(c.dataset.v).toFixed(2)).replace(".", ",");
        upd(); FX.pop(c);
      }));
      const back = root.querySelector(".back");
      if (back) back.addEventListener("click", handlers.back);
      const del = root.querySelector('[data-a="del"]');
      if (del) del.addEventListener("click", handlers.remove);
      form.addEventListener("submit", (ev) => {
        ev.preventDefault();
        const q = parseNum(input.value);
        if (!(q > 0)) { FX.pop(input, "shake"); return; }
        handlers.submit(q, form.refeicao ? form.refeicao.value : null);
      });
    }

    /* ----- Editar um registro ----- */
    function openEdit(entry) {
      const s = UI.openSheet(qtyForm(entry.food, entry.qtd, "Salvar", entry.refeicao), { title: "Editar registro" });
      bindQty(s.el, entry.food, {
        async submit(qtd, refeicao) {
          await DB.updateEntry(Object.assign({}, entry, { qtd, refeicao: refeicao || entry.refeicao }));
          s.close();
          await reload();
        },
        async remove() {
          await DB.deleteEntry(entry.id);
          s.close();
          const li = app.querySelector(`.entry-row[data-id="${entry.id}"]`);
          if (li) li.parentElement.classList.add("item-out");
          setTimeout(reload, 220);
          FX.toast("Registro removido", "🗑️");
        },
      });
    }

    /* ----- Eventos ----- */
    app.querySelector(".day-picker").addEventListener("change", (ev) => {
      if (ev.target.value) location.hash = `#/dia/${ev.target.value}`;
    });
    app.querySelector(".meals").addEventListener("click", (ev) => {
      const add = ev.target.closest("[data-add]");
      if (add) { openAdd(add.dataset.add); return; }
      const row = ev.target.closest(".entry-row");
      if (row) {
        const e = entries.find((x) => x.id === row.dataset.id);
        if (e) openEdit(e);
      }
    });
  }

  window.Screens = window.Screens || {};
  window.Screens.dia = render;
  window.MEALS = MEALS;
})();
