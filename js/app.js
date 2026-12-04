/*
 * Roteamento por hash:
 *   #/dia[/AAAA-MM-DD]  diário (padrão)
 *   #/alimentos         cadastro de alimentos
 *   #/peso              peso e gráfico
 *   #/ajustes           metas e backup
 */
(function () {
  "use strict";

  const app = document.getElementById("app");
  const TITLES = { dia: "Diário", alimentos: "Alimentos", peso: "Peso", ajustes: "Metas" };
  let lastRoute = "";

  function parse() {
    const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
    const name = Screens[parts[0]] ? parts[0] : "dia";
    const params = {};
    if (name === "dia" && /^\d{4}-\d{2}-\d{2}$/.test(parts[1] || "")) params.date = parts[1];
    return { name, params };
  }

  async function route() {
    const { name, params } = parse();
    UI.closeAllSheets();
    document.querySelectorAll(".tabbar a").forEach((a) =>
      a.classList.toggle("active", a.dataset.tab === name));
    document.title = `${TITLES[name]} · Macro Tracker`;

    // Animação de entrada: desliza para o lado ao trocar de dia, sobe ao trocar de aba
    const prev = lastRoute;
    lastRoute = name + (params.date || "");
    app.classList.remove("enter-left", "enter-right", "enter-up");
    void app.offsetWidth;
    if (prev.startsWith("dia") && name === "dia") {
      const prevDate = prev.slice(3) || UI.today();
      const date = params.date || UI.today();
      app.classList.add(date < prevDate ? "enter-left" : "enter-right");
    } else {
      app.classList.add("enter-up");
    }

    try {
      await Screens[name](app, params);
    } catch (err) {
      console.error(err);
      app.innerHTML = `<div class="card"><p>Algo deu errado ao abrir esta tela.</p>
        <pre class="muted">${UI.esc(err && err.message)}</pre></div>`;
    }
    window.scrollTo(0, 0);
  }

  window.addEventListener("hashchange", route);
  route();
})();
