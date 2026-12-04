/*
 * Metas diárias e backup (exportar/importar arquivo).
 */
(function () {
  "use strict";

  const { fmt, parseNum } = UI;

  async function exportBackup() {
    const data = await DB.exportAll();
    const name = `macros-backup-${UI.today()}.json`;
    const blob = new Blob([JSON.stringify(data)], { type: "application/json" });
    const file = new File([blob], name, { type: "application/json" });
    // No iPhone, compartilhar permite "Salvar em Arquivos", iCloud, WhatsApp etc.
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: "Backup Macro Tracker" });
        return true;
      } catch (e) {
        if (e && e.name === "AbortError") return false;
      }
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    return true;
  }

  async function render(app) {
    const goals = await DB.getGoals();
    const val = (n) => String(n).replace(".", ",");

    app.innerHTML = `
      <header class="page-head"><h1>Metas</h1></header>

      <form class="card form goals-form" autocomplete="off">
        <h2 class="card-title">Metas diárias</h2>
        <div class="macro-grid">
          <label class="field kcal"><span>Calorias (kcal)</span><input name="kcal" inputmode="decimal" value="${val(goals.kcal)}"/></label>
          <label class="field p"><span>Proteína (g)</span><input name="prot" inputmode="decimal" value="${val(goals.prot)}"/></label>
          <label class="field c"><span>Carboidrato (g)</span><input name="carb" inputmode="decimal" value="${val(goals.carb)}"/></label>
          <label class="field g"><span>Gordura (g)</span><input name="gord" inputmode="decimal" value="${val(goals.gord)}"/></label>
        </div>
        <p class="hint macro-kcal"></p>
        <button class="btn primary full" type="submit">Salvar metas</button>
      </form>

      <section class="card">
        <h2 class="card-title">Backup</h2>
        <p class="muted">Seus dados ficam só neste aparelho. Exporte um backup de vez em quando
          (salve no Arquivos/iCloud) para não perder nada se trocar de celular.</p>
        <div class="row-btns stack">
          <button class="btn primary" data-a="export">⬇︎ Exportar backup</button>
          <label class="btn ghost file-btn">⬆︎ Importar backup
            <input type="file" accept="application/json,.json" hidden /></label>
        </div>
        <p class="hint last-backup"></p>
      </section>

      <p class="footer-note">Macro Tracker · feito sob medida 💜</p>`;

    const form = app.querySelector(".goals-form");
    function hint() {
      const n = (k) => { const v = parseNum(form[k].value); return isFinite(v) ? v : 0; };
      const fromMacros = n("prot") * 4 + n("carb") * 4 + n("gord") * 9;
      app.querySelector(".macro-kcal").textContent =
        `Os macros somam ${fmt(fromMacros)} kcal (meta: ${fmt(n("kcal"))} kcal).`;
    }
    hint();
    form.addEventListener("input", hint);
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const g = {};
      for (const k of ["kcal", "prot", "carb", "gord"]) {
        const v = parseNum(form[k].value);
        if (!(v >= 0)) { FX.pop(form[k], "shake"); return; }
        g[k] = v;
      }
      await DB.saveGoals(g);
      FX.toast("Metas salvas!", "🎯");
      FX.confetti({ count: 60, y: 0.4 });
    });

    const last = localStorage.getItem("macro-tracker:lastBackup");
    if (last) app.querySelector(".last-backup").textContent = `Último backup: ${UI.dayLabel(last).toLowerCase()}.`;

    app.querySelector('[data-a="export"]').addEventListener("click", async () => {
      const ok = await exportBackup();
      if (ok) {
        localStorage.setItem("macro-tracker:lastBackup", UI.today());
        app.querySelector(".last-backup").textContent = "Último backup: hoje.";
        FX.toast("Backup exportado", "💾");
      }
    });

    app.querySelector('input[type="file"]').addEventListener("change", async (ev) => {
      const file = ev.target.files[0];
      ev.target.value = "";
      if (!file) return;
      let data;
      try { data = JSON.parse(await file.text()); } catch (e) {
        FX.toast("Arquivo inválido", "❌"); return;
      }
      if (!data || data.app !== "macro-tracker") { FX.toast("Esse arquivo não é um backup deste app", "❌"); return; }
      const ok = await UI.confirmSheet(
        `Importar o backup de ${new Date(data.exportadoEm).toLocaleDateString("pt-BR")}? ` +
        "Os dados atuais deste aparelho serão substituídos.", "Importar", { danger: true });
      if (!ok) return;
      await DB.importAll(data);
      FX.toast("Backup importado!", "✅");
      render(app);
    });
  }

  window.Screens = window.Screens || {};
  window.Screens.ajustes = render;
})();
