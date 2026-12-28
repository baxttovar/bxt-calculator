// BXT CALCULATOR 2.0.0

const $ = id => document.getElementById(id);

const STORAGE = {
  calc: "bxt_calc_history",
  conversions: "bxt_conversion_history",
  favorites: "bxt_favorites",
  theme: "bxt_theme",
  mode: "bxt_mode"
};

function getSaved(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function save(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

// THEME

function applyTheme(theme) {
  document.body.classList.toggle("light", theme === "light");
  $("theme-toggle").textContent = theme === "light" ? "🌙" : "☀️";
  save(STORAGE.theme, theme);
}

applyTheme(getSaved(STORAGE.theme, "dark"));

$("theme-toggle").addEventListener("click", () => {
  applyTheme(
    document.body.classList.contains("light") ? "dark" : "light"
  );
});

// MODE

function setMode(mode) {
  $("calculator-mode").hidden = mode !== "calculator";
  $("converter-mode").hidden = mode !== "converter";

  document.querySelectorAll(".mode-button").forEach(button => {
    button.classList.toggle("active", button.dataset.mode === mode);
  });

  save(STORAGE.mode, mode);

  if (mode === "converter") loadRates();
}

document.querySelectorAll(".mode-button").forEach(button => {
  button.addEventListener("click", () => {
    setMode(button.dataset.mode);
  });
});

// CALCULATOR

let currentInput = "0";
let previousInput = null;
let operator = null;
let shouldReset = false;

function updateDisplay() {
  $("display").textContent = currentInput;
}

function formatNumber(number) {
  if (!Number.isFinite(number)) return "Error";
  return String(Number(number.toPrecision(12)));
}

function calculate(a, b, op) {
  if (op === "+") return a + b;
  if (op === "-") return a - b;
  if (op === "*") return a * b;
  if (op === "/") return b === 0 ? NaN : a / b;
  return b;
}

function renderCalcHistory() {
  const history = getSaved(STORAGE.calc, []);
  const list = $("history-list");

  list.innerHTML = "";

  history.forEach(item => {
    const row = document.createElement("div");
    row.textContent = item.expression + " = " + item.result;
    list.appendChild(row);
  });
}

function addCalcHistory(expression, result) {
  const history = getSaved(STORAGE.calc, []);

  history.unshift({ expression, result });

  save(STORAGE.calc, history.slice(0, 30));
  renderCalcHistory();
}

function handleCalculator(value) {
  if (value === "clear") {
    currentInput = "0";
    previousInput = null;
    operator = null;
    shouldReset = false;
    $("expression").textContent = "";
    updateDisplay();
    return;
  }

  if (value === "backspace") {
    if (shouldReset || currentInput === "Error") {
      currentInput = "0";
      shouldReset = false;
    } else {
      currentInput = currentInput.length > 1
        ? currentInput.slice(0, -1)
        : "0";
    }

    updateDisplay();
    return;
  }

  if (value === "sign") {
    if (currentInput !== "0" && currentInput !== "Error") {
      currentInput = currentInput.startsWith("-")
        ? currentInput.slice(1)
        : "-" + currentInput;
    }

    updateDisplay();
    return;
  }

  if (value === "percent") {
    currentInput = formatNumber(Number(currentInput) / 100);
    updateDisplay();
    return;
  }

  if (["+", "-", "*", "/"].includes(value)) {
    if (currentInput === "Error") return;

    if (operator && !shouldReset) {
      currentInput = formatNumber(
        calculate(Number(previousInput), Number(currentInput), operator)
      );
    }

    previousInput = currentInput;
    operator = value;
    shouldReset = true;

    $("expression").textContent = previousInput + " " + value;
    updateDisplay();
    return;
  }

  if (value === "=") {
    if (operator === null || previousInput === null) return;

    const expression =
      previousInput + " " + operator + " " + currentInput;

    const result = calculate(
      Number(previousInput),
      Number(currentInput),
      operator
    );

    currentInput = formatNumber(result);

    $("expression").textContent = expression + " =";

    addCalcHistory(expression, currentInput);

    previousInput = null;
    operator = null;
    shouldReset = true;

    updateDisplay();
    return;
  }

  if (value === ".") {
    if (shouldReset || currentInput === "Error") {
      currentInput = "0.";
      shouldReset = false;
    } else if (!currentInput.includes(".")) {
      currentInput += ".";
    }

    updateDisplay();
    return;
  }

  if (/^\d$/.test(value)) {
    if (shouldReset || currentInput === "Error") {
      currentInput = value;
      shouldReset = false;
    } else {
      currentInput = currentInput === "0"
        ? value
        : currentInput + value;
    }

    updateDisplay();
  }
}

$("buttons").addEventListener("click", event => {
  const button = event.target.closest("button[data-value]");

  if (!button) return;

  handleCalculator(button.dataset.value);
});

$("clear-history").addEventListener("click", () => {
  save(STORAGE.calc, []);
  renderCalcHistory();
});

renderCalcHistory();
updateDisplay();

// CONVERTER

const currencies = {
  USD: "US Dollar",
  EUR: "Euro",
  RUB: "Russian Ruble",
  TJS: "Tajikistani Somoni",
  GBP: "British Pound",
  BTC: "Bitcoin",
  ETH: "Ethereum",
  USDT: "Tether",
  SOL: "Solana",
  BNB: "BNB",
  XRP: "XRP",
  DOGE: "Dogecoin",
  LTC: "Litecoin"
};

const cryptoIds = {
  BTC: "bitcoin",
  ETH: "ethereum",
  USDT: "tether",
  SOL: "solana",
  BNB: "binancecoin",
  XRP: "ripple",
  DOGE: "dogecoin",
  LTC: "litecoin"
};

let rates = { USD: 1 };
let ratesLoaded = false;
let ratesLoading = false;

function populateCurrencies() {
  ["convert-from", "convert-to"].forEach(id => {
    const select = $(id);
    select.innerHTML = "";

    Object.entries(currencies).forEach(([code, name]) => {
      const option = document.createElement("option");
      option.value = code;
      option.textContent = code + " — " + name;
      select.appendChild(option);
    });
  });

  $("convert-from").value = "USD";
  $("convert-to").value = "RUB";
}

populateCurrencies();

async function loadRates() {
  if (ratesLoading) return;

  ratesLoading = true;
  $("converter-status").textContent = "Updating exchange rates...";

  let fiatSuccess = false;
  let cryptoSuccess = false;

  try {
    const response = await fetch(
      "https://open.er-api.com/v6/latest/USD"
    );

    if (!response.ok) throw new Error("Fiat rates unavailable");

    const data = await response.json();

    if (data.result !== "success") {
      throw new Error("Invalid fiat rates");
    }

    rates.USD = 1;

    ["EUR", "RUB", "TJS", "GBP"].forEach(code => {
      if (data.rates[code]) rates[code] = data.rates[code];
    });

    fiatSuccess = true;
  } catch (error) {
    console.error(error);
  }

  try {
    const ids = Object.values(cryptoIds).join(",");

    const response = await fetch(
      "https://api.coingecko.com/api/v3/simple/price?ids=" +
      ids + "&vs_currencies=usd"
    );

    if (!response.ok) throw new Error("Crypto rates unavailable");

    const data = await response.json();

    Object.entries(cryptoIds).forEach(([code, id]) => {
      const price = data[id]?.usd;

      if (price > 0) rates[code] = 1 / price;
    });

    cryptoSuccess = true;
  } catch (error) {
    console.error(error);
  }

  ratesLoaded = fiatSuccess || cryptoSuccess;
  ratesLoading = false;

  if (fiatSuccess && cryptoSuccess) {
    $("converter-status").textContent = "Rates updated successfully.";
  } else if (fiatSuccess) {
    $("converter-status").textContent =
      "Fiat rates updated. Crypto rates unavailable.";
  } else if (cryptoSuccess) {
    $("converter-status").textContent =
      "Crypto rates updated. Fiat rates unavailable.";
  } else {
    $("converter-status").textContent =
      "Unable to load rates. Check your connection.";
  }

  convertCurrency();
}

function convertCurrency() {
  const amount = Number($("convert-amount").value);
  const from = $("convert-from").value;
  const to = $("convert-to").value;

  if (!Number.isFinite(amount) || amount < 0) {
    $("convert-result").textContent = "Invalid amount";
    return null;
  }

  if (!rates[from] || !rates[to]) {
    $("convert-result").textContent = "Rate unavailable";
    return null;
  }

  const result = amount / rates[from] * rates[to];

  if (!Number.isFinite(result)) {
    $("convert-result").textContent = "Error";
    return null;
  }

  const formatted = new Intl.NumberFormat("en-US", {
    maximumSignificantDigits: 10
  }).format(result);

  $("convert-result").textContent = formatted + " " + to;

  return { amount, from, to, result, formatted };
}

["convert-amount", "convert-from", "convert-to"].forEach(id => {
  $(id).addEventListener("input", convertCurrency);
});

$("swap-currencies").addEventListener("click", () => {
  const from = $("convert-from").value;

  $("convert-from").value = $("convert-to").value;
  $("convert-to").value = from;

  convertCurrency();
});

$("refresh-rates").addEventListener("click", loadRates);

// CONVERSION HISTORY

function renderConversionHistory() {
  const history = getSaved(STORAGE.conversions, []);
  const list = $("conversion-history-list");

  list.innerHTML = "";

  history.forEach(item => {
    const row = document.createElement("div");

    row.textContent =
      item.amount + " " + item.from +
      " → " + item.formatted + " " + item.to;

    list.appendChild(row);
  });
}

$("save-conversion").addEventListener("click", () => {
  const conversion = convertCurrency();

  if (!conversion) return;

  const history = getSaved(STORAGE.conversions, []);

  history.unshift(conversion);

  save(STORAGE.conversions, history.slice(0, 30));
  renderConversionHistory();
});

$("clear-conversion-history").addEventListener("click", () => {
  save(STORAGE.conversions, []);
  renderConversionHistory();
});

renderConversionHistory();

// FAVORITES

function renderFavorites() {
  const favorites = getSaved(STORAGE.favorites, []);
  const list = $("favorites-list");

  list.innerHTML = "";

  favorites.forEach((pair, index) => {
    const row = document.createElement("div");
    row.className = "favorite-row";

    const label = document.createElement("span");
    label.textContent = pair.from + " → " + pair.to;

    const actions = document.createElement("div");

    const useButton = document.createElement("button");
    useButton.className = "text-button";
    useButton.textContent = "USE";

    useButton.addEventListener("click", () => {
      $("convert-from").value = pair.from;
      $("convert-to").value = pair.to;
      convertCurrency();
    });

    const deleteButton = document.createElement("button");
    deleteButton.className = "text-button";
    deleteButton.textContent = "✕";

    deleteButton.addEventListener("click", () => {
      const updated = getSaved(STORAGE.favorites, []);
      updated.splice(index, 1);
      save(STORAGE.favorites, updated);
      renderFavorites();
    });

    actions.append(useButton, deleteButton);
    row.append(label, actions);
    list.appendChild(row);
  });
}

$("save-favorite").addEventListener("click", () => {
  const pair = {
    from: $("convert-from").value,
    to: $("convert-to").value
  };

  const favorites = getSaved(STORAGE.favorites, []);

  const exists = favorites.some(item =>
    item.from === pair.from && item.to === pair.to
  );

  if (!exists) {
    favorites.push(pair);
    save(STORAGE.favorites, favorites);
    renderFavorites();
  }

  $("converter-status").textContent = exists
    ? "This pair is already in favorites."
    : "Pair added to favorites.";
});

renderFavorites();

// COPY RESULT

$("copy-result").addEventListener("click", async () => {
  const text = $("convert-result").textContent;

  if (!text || text === "Loading..." || text === "Rate unavailable") {
    return;
  }

  try {
    await navigator.clipboard.writeText(text);
    $("converter-status").textContent = "Result copied.";
  } catch {
    $("converter-status").textContent =
      "Copy is unavailable in this browser.";
  }
});

// INITIALIZATION

setMode(getSaved(STORAGE.mode, "calculator"));

setInterval(() => {
  if (ratesLoaded) loadRates();
}, 5 * 60 * 1000);

// SERVICE WORKER

if ("serviceWorker" in navigator && location.protocol === "https:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js")
      .catch(error => console.log("Service Worker:", error));
  });
}