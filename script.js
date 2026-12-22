document.addEventListener("DOMContentLoaded", function () {

  const display = document.getElementById("display");
  const expression = document.getElementById("expression");
  const buttons = document.querySelectorAll("#buttons button");
  const historyList = document.getElementById("history-list");
  const clearHistory = document.getElementById("clear-history");
  const themeToggle = document.getElementById("theme-toggle");

  let current = "0";
  let previous = null;
  let operator = null;
  let resetNext = false;
  let history = [];

  try {
    history = JSON.parse(localStorage.getItem("bxtHistory")) || [];
  } catch (error) {
    history = [];
  }

  let savedTheme = localStorage.getItem("bxtTheme");

  if (savedTheme === "light") {
    document.body.classList.add("light");
    themeToggle.textContent = "🌙 Тёмная тема";
  }

  function formatNumber(value) {
    if (value === "Ошибка") return value;

    const parts = String(value).split(".");
    let integer = parts[0];
    const decimal = parts[1];

    integer = integer.replace(/\B(?=(\d{3})+(?!\d))/g, " ");

    return decimal !== undefined
      ? integer + "." + decimal
      : integer;
  }

  function updateDisplay() {
    display.value = formatNumber(current);

    expression.textContent = operator
      ? formatNumber(previous) + " " + operator + " " +
        (resetNext ? "" : formatNumber(current))
      : "";
  }

  function renderHistory() {
    historyList.innerHTML = "";

    if (history.length === 0) {
      historyList.textContent = "Пока пусто";
      return;
    }

    history.forEach(function (item) {
      const row = document.createElement("div");
      row.className = "history-item";
      row.textContent = item.calculation + " = " + item.answer;
      historyList.appendChild(row);
    });
  }

  function saveHistory(calculation, answer) {
    history.unshift({ calculation, answer });
    history = history.slice(0, 20);

    localStorage.setItem("bxtHistory", JSON.stringify(history));
    renderHistory();
  }

  function calculate() {
    if (operator === null || previous === null) return;

    const a = Number(previous);
    const b = Number(current);
    let result;

    if (operator === "+") result = a + b;
    if (operator === "−") result = a - b;
    if (operator === "×") result = a * b;

    if (operator === "÷") {
      if (b === 0) {
        current = "Ошибка";
        previous = null;
        operator = null;
        resetNext = true;
        updateDisplay();
        return;
      }

      result = a / b;
    }

    const calculation = previous + " " + operator + " " + current;
    const answer = String(Number(result.toPrecision(10)));

    saveHistory(calculation, answer);

    current = answer;
    previous = null;
    operator = null;
    resetNext = true;
  }

  buttons.forEach(function (button) {
    button.addEventListener("click", function () {

      const value = button.dataset.value;

      if (/^[0-9]$/.test(value)) {
        if (resetNext || current === "Ошибка") {
          current = value;
          resetNext = false;
        } else {
          current = current === "0" ? value : current + value;
        }
      }

      else if (value === "00") {
        if (resetNext || current === "Ошибка") {
          current = "0";
          resetNext = false;
        } else if (current !== "0") {
          current += "00";
        }
      }

      else if (value === ".") {
        if (resetNext || current === "Ошибка") {
          current = "0.";
          resetNext = false;
        } else if (!current.includes(".")) {
          current += ".";
        }
      }

      else if (value === "±") {
        if (current !== "0" && current !== "Ошибка") {
          current = String(Number(current) * -1);
        }
      }

      else if (value === "⌫") {
        if (!resetNext) {
          current = current.length > 1
            ? current.slice(0, -1)
            : "0";

          if (current === "-") current = "0";
        }
      }

      else if (value === "C") {
        current = "0";
        previous = null;
        operator = null;
        resetNext = false;
      }

      else if (["+", "−", "×", "÷"].includes(value)) {
        if (operator !== null && !resetNext) {
          calculate();
        }

        previous = current;
        operator = value;
        resetNext = true;
      }

      else if (value === "=") {
        calculate();
      }

      updateDisplay();
    });
  });

  clearHistory.addEventListener("click", function () {
    history = [];
    localStorage.removeItem("bxtHistory");
    renderHistory();
  });

  themeToggle.addEventListener("click", function () {
    document.body.classList.toggle("light");

    if (document.body.classList.contains("light")) {
      localStorage.setItem("bxtTheme", "light");
      themeToggle.textContent = "🌙 Тёмная тема";
    } else {
      localStorage.setItem("bxtTheme", "dark");
      themeToggle.textContent = "☀️ Светлая тема";
    }
  });

  renderHistory();
  updateDisplay();

  console.log("BXT CALCULATOR готов!");
});
