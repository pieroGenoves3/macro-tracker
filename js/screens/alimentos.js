/*
 * Alimentos: cadastro próprio com macros por porção.
 * Também expõe Foods.openForm() para criar um alimento no meio do fluxo de adicionar.
 */
(function () {
  "use strict";

  const { esc, fmt, parseNum } = UI;

  function normalize(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  }

  function matches(food, q) {
    if (!q) return true;
    const hay = normalize(food.nome + " " + (food.marca || ""));
    return normalize(q).split(/\s+/).every((t) => hay.includes(t));
  }

  // Mais usados primeiro, depois ordem alfabética
  function sortFoods(list) {
    return list.slice().sort((a, b) =>
      (b.usos || 0) - (a.usos || 0) || a.nome.localeCompare(b.nome, "pt-BR"));
  }

  function porcaoLabel(f) {
    return f.unidade === "un" ? `${fmt(f.porcao, 2)} un` : `${fmt(f.porcao, 1)} ${f.unidade}`;
  }

  function foodRow(f, extra) {
    return `
      <li>
        <button class="food-row" data-id="${esc(f.id)}">
          <span class="food-main">
            <span class="food-name">${esc(f.nome)}</span>
            <span class="food-sub">${f.marca ? esc(f.marca) + " · " : ""}${porcaoLabel(f)}</span>
          </span>
          <span class="food-macros">
            <b>${fmt(f.kcal)}</b> kcal
            <span class="mini-macros">
              <i class="p">P ${fmt(f.prot, 1)}</i><i class="c">C ${fmt(f.carb, 1)}</i><i class="g">G ${fmt(f.gord, 1)}</i>
            </span>
          </span>
          ${extra || ""}
        </button>
      </li>`;
  }

  /* ---------- Formulário ---------- */
  function openForm(food, onSaved) {
    const f = food || { porcao: 100, unidade: "g" };
    const editing = !!f.id;
    const val = (k) => (f[k] == null ? "" : String(f[k]).replace(".", ","));
    const s = UI.openSheet(`
      <form class="form" autocomplete="off">
        <label class="field">
          <span>Nome</span>
          <input name="nome" required placeholder="Ex.: Iogurte natural" value="${esc(f.nome || "")}" />
        </label>
        <label class="field">
          <span>Marca <em>(opcional)</em></span>
          <input name="marca" placeholder="Ex.: Nestlé" value="${esc(f.marca || "")}" />
        </label>
        <div class="field">
          <span>Os valores abaixo são para</span>
          <div class="porcao-row">
            <input name="porcao" inputmode="decimal" required value="${val("porcao")}" />
            <div class="seg" role="radiogroup">
              ${["g", "ml", "un"].map((u) => `
                <label><input type="radio" name="unidade" value="${u}" ${f.unidade === u ? "checked" : ""}/><span>${u === "un" ? "unidade" : u}</span></label>`).join("")}
            </div>
          </div>
        </div>
        <div class="macro-grid">
          <label class="field kcal"><span>Calorias (kcal)</span>
            <input name="kcal" inputmode="decimal" placeholder="auto" value="${val("kcal")}" /></label>
          <label class="field p"><span>Proteína (g)</span>
            <input name="prot" inputmode="decimal" placeholder="0" value="${val("prot")}" /></label>
          <label class="field c"><span>Carboidrato (g)</span>
            <input name="carb" inputmode="decimal" placeholder="0" value="${val("carb")}" /></label>
          <label class="field g"><span>Gordura (g)</span>
            <input name="gord" inputmode="decimal" placeholder="0" value="${val("gord")}" /></label>
        </div>
        <p class="hint">Deixe as calorias em branco para calcular pelos macros (4 · 4 · 9).</p>
        <p class="form-error" hidden></p>
        <div class="row-btns">
          ${editing ? '<button type="button" class="btn danger ghost" data-a="del">Excluir</button>' : ""}
          <button type="submit" class="btn primary">${editing ? "Salvar" : "Cadastrar"}</button>
        </div>
      </form>`, { title: editing ? "Editar alimento" : "Novo alimento", tall: true });

    const form = s.el.querySelector("form");
    const err = s.el.querySelector(".form-error");
    if (!editing) setTimeout(() => form.nome.focus(), 280);

    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const nome = form.nome.value.trim();
      const porcao = parseNum(form.porcao.value);
      const n = (k) => { const v = parseNum(form[k].value); return isFinite(v) ? v : 0; };
      const prot = n("prot"), carb = n("carb"), gord = n("gord");
      let kcal = parseNum(form.kcal.value);
      if (!isFinite(kcal)) kcal = Math.round(prot * 4 + carb * 4 + gord * 9);
      if (!nome) { err.textContent = "Dê um nome ao alimento."; err.hidden = false; return; }
      if (!(porcao > 0)) { err.textContent = "A porção precisa ser maior que zero."; err.hidden = false; return; }
      const saved = await DB.saveFood(Object.assign({}, f, {
        nome, marca: form.marca.value.trim(), porcao,
        unidade: form.unidade.value || "g", kcal, prot, carb, gord,
      }));
      s.close();
      if (!editing) { FX.toast("Alimento cadastrado!", "🥫"); FX.confetti({ count: 50, y: 0.6 }); }
      if (onSaved) onSaved(saved);
    });

    const delBtn = s.el.querySelector('[data-a="del"]');
    if (delBtn) {
      delBtn.addEventListener("click", async () => {
        const ok = await UI.confirmSheet(
          `Excluir "${f.nome}"? Os registros antigos do diário continuam como estão.`,
          "Excluir", { danger: true });
        if (!ok) return;
        await DB.deleteFood(f.id);
        s.close();
        FX.toast("Alimento excluído", "🗑️");
        if (onSaved) onSaved(null);
      });
    }
    return s;
  }

  /* ---------- Tela ---------- */
  async function render(app) {
    let foods = sortFoods(await DB.listFoods());
    let q = "";

    app.innerHTML = `
      <header class="page-head">
        <h1>Alimentos</h1>
        <button class="btn primary small" data-a="new">＋ Novo</button>
      </header>
      <input class="search" type="search" placeholder="Buscar por nome ou marca" aria-label="Buscar alimento" />
      <ul class="food-list"></ul>`;

    const list = app.querySelector(".food-list");
    function draw() {
      const shown = foods.filter((f) => matches(f, q));
      if (!foods.length) {
        list.innerHTML = `<li class="empty">
          <div class="empty-emoji">🥑</div>
          <p>Nenhum alimento ainda.<br/>Cadastre os que você mais come, com os valores da embalagem.</p>
        </li>`;
      } else if (!shown.length) {
        list.innerHTML = `<li class="empty"><p>Nada encontrado para "${esc(q)}".</p></li>`;
      } else {
        list.innerHTML = shown.map((f) => foodRow(f, '<span class="chev" aria-hidden="true">›</span>')).join("");
      }
    }
    draw();

    const reload = async () => { foods = sortFoods(await DB.listFoods()); draw(); };
    app.querySelector(".search").addEventListener("input", (ev) => { q = ev.target.value; draw(); });
    app.querySelector('[data-a="new"]').addEventListener("click", () => openForm(null, reload));
    list.addEventListener("click", (ev) => {
      const b = ev.target.closest(".food-row");
      if (!b) return;
      const food = foods.find((f) => f.id === b.dataset.id);
      if (food) openForm(food, reload);
    });
  }

  window.Foods = { openForm, sortFoods, matches, foodRow, porcaoLabel };
  window.Screens = window.Screens || {};
  window.Screens.alimentos = render;
})();
