/*
 * Utilitários comuns: datas, números, cálculo de macros e a "gaveta" (bottom sheet)
 * usada para formulários e confirmações (nunca usamos confirm()/prompt() nativos).
 */
(function () {
  "use strict";

  function esc(text) {
    return String(text == null ? "" : text).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  }

  /* ---------- Números ---------- */
  // Aceita "1,5" ou "1.5"
  function parseNum(v) {
    if (v == null) return NaN;
    const s = String(v).trim().replace(/\s/g, "").replace(",", ".");
    if (s === "") return NaN;
    return Number(s);
  }

  function fmt(n, digits) {
    const d = digits == null ? 0 : digits;
    if (!isFinite(n)) return "0";
    return Number(n).toLocaleString("pt-BR", {
      minimumFractionDigits: 0,
      maximumFractionDigits: d,
    });
  }

  /* ---------- Datas (sempre no fuso local) ---------- */
  function toISO(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  function fromISO(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  const today = () => toISO(new Date());
  function addDays(iso, n) {
    const d = fromISO(iso);
    d.setDate(d.getDate() + n);
    return toISO(d);
  }
  function dayLabel(iso) {
    const t = today();
    if (iso === t) return "Hoje";
    if (iso === addDays(t, -1)) return "Ontem";
    if (iso === addDays(t, 1)) return "Amanhã";
    const d = fromISO(iso);
    const s = d.toLocaleDateString("pt-BR", { weekday: "short", day: "numeric", month: "short" });
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  function shortDate(iso) {
    return fromISO(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  }

  /* ---------- Macros ---------- */
  const UNITS = { g: "g", ml: "ml", un: "un" };

  // Macros de um registro: alimento (por porção) × quantidade
  function macrosOf(food, qtd) {
    const f = (qtd || 0) / (food.porcao || 1);
    return {
      kcal: (food.kcal || 0) * f,
      prot: (food.prot || 0) * f,
      carb: (food.carb || 0) * f,
      gord: (food.gord || 0) * f,
    };
  }
  function sumMacros(list) {
    return list.reduce((acc, m) => {
      acc.kcal += m.kcal; acc.prot += m.prot; acc.carb += m.carb; acc.gord += m.gord;
      return acc;
    }, { kcal: 0, prot: 0, carb: 0, gord: 0 });
  }
  function qtdLabel(qtd, unidade) {
    return unidade === "un" ? `${fmt(qtd, 2)} un` : `${fmt(qtd, 1)} ${unidade}`;
  }

  /* ---------- Gaveta (bottom sheet) ---------- */
  let sheetStack = [];

  function openSheet(html, opts) {
    const o = opts || {};
    const root = document.getElementById("sheet-root");
    const wrap = document.createElement("div");
    wrap.className = "sheet-wrap";
    wrap.innerHTML = `
      <div class="sheet-backdrop"></div>
      <div class="sheet ${o.tall ? "tall" : ""}" role="dialog" aria-modal="true">
        <div class="sheet-handle" aria-hidden="true"></div>
        ${o.title ? `<div class="sheet-head"><h2>${esc(o.title)}</h2>
          <button class="icon-btn sheet-close" aria-label="Fechar">✕</button></div>` : ""}
        <div class="sheet-body">${html}</div>
      </div>`;
    root.appendChild(wrap);
    document.body.classList.add("sheet-open");
    requestAnimationFrame(() => wrap.classList.add("in"));

    const api = {
      el: wrap.querySelector(".sheet-body"),
      close() {
        if (!wrap.isConnected) return;
        wrap.classList.remove("in");
        wrap.classList.add("out");
        sheetStack = sheetStack.filter((s) => s !== api);
        if (!sheetStack.length) document.body.classList.remove("sheet-open");
        setTimeout(() => wrap.remove(), 260);
        if (o.onClose) o.onClose();
      },
    };
    wrap.querySelector(".sheet-backdrop").addEventListener("click", api.close);
    const closeBtn = wrap.querySelector(".sheet-close");
    if (closeBtn) closeBtn.addEventListener("click", api.close);
    sheetStack.push(api);
    return api;
  }

  function closeAllSheets() {
    sheetStack.slice().forEach((s) => s.close());
  }

  // Confirmação no lugar do confirm() nativo
  function confirmSheet(message, okLabel, opts) {
    const o = opts || {};
    return new Promise((resolve) => {
      let answered = false;
      const s = openSheet(`
        <p class="confirm-msg">${esc(message)}</p>
        <div class="row-btns">
          <button class="btn ghost" data-a="no">Cancelar</button>
          <button class="btn ${o.danger ? "danger" : "primary"}" data-a="ok">${esc(okLabel || "Confirmar")}</button>
        </div>`, {
        onClose() { if (!answered) resolve(false); },
      });
      s.el.addEventListener("click", (ev) => {
        const b = ev.target.closest("[data-a]");
        if (!b) return;
        answered = true;
        resolve(b.dataset.a === "ok");
        s.close();
      });
    });
  }

  window.UI = {
    esc, parseNum, fmt, toISO, fromISO, today, addDays, dayLabel, shortDate,
    UNITS, macrosOf, sumMacros, qtdLabel,
    openSheet, closeAllSheets, confirmSheet,
  };
})();
