(() => {
  const CATEGORY_LABELS = {
    etfs: "ETFs",
    funds: "Funds",
    bonds: "Government Bonds",
    reits: "Real Estate Funds",
    crypto: "Crypto",
    stocks_featured: "Stocks"
  };

  const WINDOW_ORDER = ["10y", "5y", "3y", "1y"];

  const state = {
    presets: null,
    stocks: null,
    category: "etfs",
    selectedId: null,
    selectedStock: null,
    windowKey: null,
    annualReturn: 7,
    isCustom: false,
    principal: 10000,
    years: 10,
    hasMonthly: false,
    monthly: 0
  };

  const els = {
    tabs: document.getElementById("category-tabs"),
    presetList: document.getElementById("preset-list"),
    stockSearchWrap: document.getElementById("stock-search-wrap"),
    stockSearch: document.getElementById("stock-search"),
    stockResults: document.getElementById("stock-results"),
    windowWrap: document.getElementById("window-wrap"),
    windowButtons: document.getElementById("window-buttons"),
    returnInput: document.getElementById("return-input"),
    returnBadge: document.getElementById("return-badge"),
    principalInput: document.getElementById("principal-input"),
    yearsInput: document.getElementById("years-input"),
    monthlyNo: document.getElementById("monthly-no"),
    monthlyYes: document.getElementById("monthly-yes"),
    monthlyWrap: document.getElementById("monthly-wrap"),
    monthlyInput: document.getElementById("monthly-input"),
    resultFinal: document.getElementById("result-final"),
    resultContrib: document.getElementById("result-contrib"),
    resultGain: document.getElementById("result-gain"),
    selectedTitle: document.getElementById("selected-title")
  };

  function fmtUSD(n) {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0
    }).format(Number.isFinite(n) ? n : 0);
  }

  function getAvailableWindows(obj) {
    if (!obj) return [];
    const w = obj.windows || obj.w || {};
    return WINDOW_ORDER.filter((k) => typeof w[k] === "number" && Number.isFinite(w[k]));
  }

  function getCurrentItem() {
    if (state.category === "stocks_featured" && state.selectedStock) {
      return state.selectedStock;
    }
    const list = (state.presets && state.presets.categories && state.presets.categories[state.category]) || [];
    return list.find((item) => item.id === state.selectedId) || list[0] || null;
  }

  function applyItemSelection(item, isStockFromSearch = false) {
    if (!item) return;
    if (isStockFromSearch) {
      state.selectedStock = item;
      state.selectedId = null;
    } else {
      state.selectedStock = null;
      state.selectedId = item.id;
    }

    const avail = getAvailableWindows(item);
    state.isCustom = false;
    if (avail.length > 0) {
      state.windowKey = avail.includes(state.windowKey) ? state.windowKey : avail[0];
      const w = item.windows || item.w || {};
      state.annualReturn = w[state.windowKey];
      els.returnInput.value = String(state.annualReturn);
    } else {
      state.windowKey = null;
    }
    render();
  }

  function calculate() {
    const P = Math.max(0, Number(state.principal) || 0);
    const Y = Math.max(0, Number(state.years) || 0);
    const rAnnual = (Number(state.annualReturn) || 0) / 100;
    const M = state.hasMonthly ? Math.max(0, Number(state.monthly) || 0) : 0;

    const months = Math.round(Y * 12);
    const rMonthly = Math.pow(1 + rAnnual, 1 / 12) - 1;

    let balance = P;
    for (let i = 0; i < months; i++) {
      balance = balance * (1 + rMonthly) + M;
    }

    const contributed = P + M * months;
    const gain = balance - contributed;

    els.resultFinal.textContent = fmtUSD(balance);
    els.resultContrib.textContent = fmtUSD(contributed);
    els.resultGain.textContent = fmtUSD(gain);
  }

  function renderTabs() {
    els.tabs.innerHTML = "";
    Object.keys(CATEGORY_LABELS).forEach((catKey) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tab-btn" + (state.category === catKey ? " active" : "");
      btn.textContent = CATEGORY_LABELS[catKey];
      btn.addEventListener("click", () => {
        state.category = catKey;
        state.selectedStock = null;
        const list = (state.presets && state.presets.categories && state.presets.categories[catKey]) || [];
        if (list.length > 0) {
          applyItemSelection(list[0], false);
        } else {
          render();
        }
      });
      els.tabs.appendChild(btn);
    });
  }

  function renderPresets() {
    els.presetList.innerHTML = "";
    const list = (state.presets && state.presets.categories && state.presets.categories[state.category]) || [];
    list.forEach((item) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const active = !state.selectedStock && (state.selectedId === item.id || (!state.selectedId && list[0] && list[0].id === item.id));
      btn.className = "preset-btn" + (active ? " active" : "");
      btn.textContent = item.ticker && state.category !== "reits"
        ? `${item.name} (${item.ticker})`
        : item.name;
      btn.addEventListener("click", () => applyItemSelection(item, false));
      els.presetList.appendChild(btn);
    });

    const isStocks = state.category === "stocks_featured";
    els.stockSearchWrap.style.display = isStocks ? "block" : "none";
  }

  function renderWindows(item) {
    const avail = getAvailableWindows(item);
    els.windowButtons.innerHTML = "";
    if (avail.length === 0) {
      els.windowWrap.style.display = "none";
      return;
    }
    els.windowWrap.style.display = "block";
    avail.forEach((k) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "win-btn" + (!state.isCustom && state.windowKey === k ? " active" : "");
      btn.textContent = k.toUpperCase();
      btn.addEventListener("click", () => {
        const w = item.windows || item.w || {};
        state.isCustom = false;
        state.windowKey = k;
        state.annualReturn = w[k];
        els.returnInput.value = String(state.annualReturn);
        render();
      });
      els.windowButtons.appendChild(btn);
    });
  }

  function renderStockResults() {
    if (state.category !== "stocks_featured") return;
    const q = (els.stockSearch.value || "").trim().toLowerCase();
    els.stockResults.innerHTML = "";
    if (!q || !state.stocks || !Array.isArray(state.stocks.items)) return;

    const matches = state.stocks.items
      .filter((s) => (s.t && s.t.toLowerCase().includes(q)) || (s.n && s.n.toLowerCase().includes(q)))
      .slice(0, 8);

    matches.forEach((s) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "search-item";
      btn.textContent = `${s.n} (${s.t})`;
      btn.addEventListener("click", () => {
        applyItemSelection(s, true);
        els.stockResults.innerHTML = "";
        els.stockSearch.value = `${s.t} — ${s.n}`;
      });
      els.stockResults.appendChild(btn);
    });
  }

  function render() {
    renderTabs();
    renderPresets();
    const item = getCurrentItem();
    const itemName = item ? (item.name || `${item.n} (${item.t})`) : "Custom";
    els.selectedTitle.textContent = state.isCustom ? `${itemName} · Custom` : itemName;
    renderWindows(item);
    els.returnBadge.textContent = state.isCustom ? "Custom" : (state.windowKey ? state.windowKey.toUpperCase() : "Manual");
    els.monthlyWrap.style.display = state.hasMonthly ? "block" : "none";
    calculate();
  }

  function bindEvents() {
    els.returnInput.addEventListener("input", () => {
      state.isCustom = true;
      state.annualReturn = Number(els.returnInput.value) || 0;
      els.returnBadge.textContent = "Custom";
      calculate();
    });

    els.principalInput.addEventListener("input", () => {
      state.principal = Number(els.principalInput.value) || 0;
      calculate();
    });

    els.yearsInput.addEventListener("input", () => {
      state.years = Number(els.yearsInput.value) || 0;
      calculate();
    });

    els.monthlyNo.addEventListener("change", () => {
      if (els.monthlyNo.checked) {
        state.hasMonthly = false;
        state.monthly = 0;
        render();
      }
    });

    els.monthlyYes.addEventListener("change", () => {
      if (els.monthlyYes.checked) {
        state.hasMonthly = true;
        state.monthly = Number(els.monthlyInput.value) || 0;
        render();
      }
    });

    els.monthlyInput.addEventListener("input", () => {
      state.monthly = Number(els.monthlyInput.value) || 0;
      calculate();
    });

    els.stockSearch.addEventListener("input", renderStockResults);
  }

  async function init() {
    bindEvents();

    const params = new URLSearchParams(window.location.search);
    const catParam = (params.get("cat") || "").toLowerCase();
    const catMap = {
      etf: "etfs",
      etfs: "etfs",
      fund: "funds",
      funds: "funds",
      bond: "bonds",
      bonds: "bonds",
      reit: "reits",
      reits: "reits",
      crypto: "crypto",
      stock: "stocks_featured",
      stocks: "stocks_featured"
    };
    if (catMap[catParam]) state.category = catMap[catParam];

    try {
      const [presetsRes, stocksRes] = await Promise.all([
        fetch("data/presets.json", { cache: "no-store" }),
        fetch("data/stocks.json", { cache: "no-store" })
      ]);
      state.presets = presetsRes.ok ? await presetsRes.json() : { categories: {} };
      state.stocks = stocksRes.ok ? await stocksRes.json() : { items: [] };
    } catch {
      state.presets = { categories: {} };
      state.stocks = { items: [] };
    }

    const firstList = (state.presets.categories && state.presets.categories[state.category]) || [];
    if (firstList.length > 0) {
      applyItemSelection(firstList[0], false);
    } else {
      render();
    }
  }

  init();
})();
