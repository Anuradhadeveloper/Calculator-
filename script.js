/* =====================================================================
   LUMEN CALCULATOR — SCRIPT
   Table of contents:
   1. DOM references
   2. Application state
   3. Persistence helpers (localStorage)
   4. Display rendering
   5. Core calculator engine (numbers, operators, equals, clear, delete...)
   6. Scientific mode operations
   7. History management
   8. Theme toggle
   9. Sound toggle + beep
   10. Copy result
   11. Event listeners (mouse/touch)
   12. Keyboard support
   13. Init
   ===================================================================== */

/* ---------------------------------------------------------------------
   1. DOM REFERENCES
   Grabbing every element we need once, at the top, keeps the rest of
   the file easy to scan and avoids repeated querySelector calls.
--------------------------------------------------------------------- */
const expressionPreviewEl = document.getElementById("expressionPreview");
const currentOperandEl = document.getElementById("currentOperandDisplay");
const errorMessageEl = document.getElementById("errorMessage");
const screenEl = document.querySelector(".screen");

const numberButtons = document.querySelectorAll('[data-action="number"]');
const decimalButton = document.querySelector('[data-action="decimal"]');
const operatorButtons = document.querySelectorAll('[data-action="operator"]');
const equalsButton = document.querySelector('[data-action="equals"]');
const clearButton = document.querySelector('[data-action="clear"]');
const deleteButton = document.querySelector('[data-action="delete"]');
const percentButton = document.querySelector('[data-action="percent"]');
const scientificButtons = document.querySelectorAll(".key-sci");

const scientificToggleBtn = document.getElementById("scientificToggleBtn");
const scientificKeypad = document.getElementById("scientificKeypad");

const themeToggleBtn = document.getElementById("themeToggleBtn");
const soundToggleBtn = document.getElementById("soundToggleBtn");
const copyResultBtn = document.getElementById("copyResultBtn");

const historyList = document.getElementById("historyList");
const historyEmptyState = document.getElementById("historyEmptyState");
const clearHistoryBtn = document.getElementById("clearHistoryBtn");

/* ---------------------------------------------------------------------
   2. APPLICATION STATE
   Keeping all mutable data in one object makes the app's behaviour
   predictable: every function reads from / writes to `state`.
--------------------------------------------------------------------- */
const state = {
  currentOperand: "0",   // What is currently being typed / shown
  previousOperand: "",   // The operand captured before an operator was pressed
  operation: null,       // "+", "−", "×", "÷" or "xʸ"
  overwrite: false,      // True right after "=" — next digit starts a fresh number
  history: [],           // Array of { expression, result } — newest first
  soundEnabled: false,
  theme: "dark",
};

const HISTORY_LIMIT = 10;
const MAX_DISPLAY_LENGTH = 14; // Prevents the screen from overflowing

/* ---------------------------------------------------------------------
   3. PERSISTENCE HELPERS (localStorage)
   Small wrapper functions so the rest of the code never talks to
   localStorage directly — easier to change storage strategy later.
--------------------------------------------------------------------- */
function loadFromStorage() {
  const savedHistory = localStorage.getItem("lumen:history");
  const savedTheme = localStorage.getItem("lumen:theme");
  const savedSound = localStorage.getItem("lumen:sound");

  if (savedHistory) {
    try {
      state.history = JSON.parse(savedHistory);
    } catch {
      state.history = [];
    }
  }

  if (savedTheme) state.theme = savedTheme;
  if (savedSound) state.soundEnabled = savedSound === "true";
}

function saveHistoryToStorage() {
  localStorage.setItem("lumen:history", JSON.stringify(state.history));
}

function saveThemeToStorage() {
  localStorage.setItem("lumen:theme", state.theme);
}

function saveSoundToStorage() {
  localStorage.setItem("lumen:sound", String(state.soundEnabled));
}

/* ---------------------------------------------------------------------
   4. DISPLAY RENDERING
--------------------------------------------------------------------- */

// Formats a numeric string with thousands separators, keeping decimals intact.
function formatNumber(numberString) {
  if (numberString === "" || numberString === "-") return numberString;

  const [integerPart, decimalPart] = numberString.split(".");
  const formattedInteger = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(Number(integerPart));

  return decimalPart !== undefined
    ? `${formattedInteger}.${decimalPart}`
    : formattedInteger;
}

// Pushes the current state onto the screen.
function updateDisplay() {
  currentOperandEl.textContent = formatNumber(state.currentOperand);

  if (state.operation != null) {
    expressionPreviewEl.textContent =
      `${formatNumber(state.previousOperand)} ${state.operation}`;
  } else {
    expressionPreviewEl.textContent = "";
  }

  // Reflect which operator is "armed" visually
  operatorButtons.forEach((btn) => {
    btn.classList.toggle(
      "is-active",
      state.operation === btn.dataset.operator && state.overwrite === false
    );
  });
}

// Shows a temporary, accessible error message and gently shakes the screen.
function showError(message) {
  errorMessageEl.textContent = message;
  screenEl.classList.remove("has-error");
  // Force reflow so the shake animation can re-trigger on repeated errors
  void screenEl.offsetWidth;
  screenEl.classList.add("has-error");

  state.currentOperand = "0";
  state.previousOperand = "";
  state.operation = null;
  state.overwrite = true;
  updateDisplay();
}

function clearErrorMessage() {
  errorMessageEl.textContent = "";
}

/* ---------------------------------------------------------------------
   5. CORE CALCULATOR ENGINE
--------------------------------------------------------------------- */

// Appends a digit (0-9) to the current operand, respecting max length.
function appendNumber(digit) {
  clearErrorMessage();

  if (state.overwrite) {
    state.currentOperand = digit;
    state.overwrite = false;
    return;
  }

  // Avoid a display that's just "0" turning into "05"
  if (state.currentOperand === "0" && digit !== ".") {
    state.currentOperand = digit;
    return;
  }

  if (state.currentOperand.replace(/[-.]/g, "").length >= MAX_DISPLAY_LENGTH) {
    return; // Silently ignore extra digits past the display limit
  }

  state.currentOperand += digit;
}

// Adds a decimal point — but only if the current operand doesn't have one already.
// This is one of the ways we "prevent invalid expressions".
function appendDecimal() {
  clearErrorMessage();

  if (state.overwrite) {
    state.currentOperand = "0.";
    state.overwrite = false;
    return;
  }

  if (state.currentOperand.includes(".")) return; // Already has a decimal point
  state.currentOperand += ".";
}

// Records an operator. If a previous operand + operator already exist,
// the pending calculation is resolved first (this enables chained sums
// like 2 + 3 + 4 =).
function chooseOperator(operator) {
  if (state.currentOperand === "" && state.previousOperand === "") return;
  clearErrorMessage();

  // Allow switching operator before a second number has been typed
  if (state.previousOperand !== "" && state.overwrite) {
    state.operation = operator;
    updateDisplay();
    return;
  }

  if (state.previousOperand !== "") {
    calculate();
  }

  state.operation = operator;
  state.previousOperand = state.currentOperand;
  state.overwrite = true;
}

// Performs the arithmetic for the pending operation.
function calculate() {
  const prev = parseFloat(state.previousOperand);
  const current = parseFloat(state.currentOperand);

  if (isNaN(prev) || isNaN(current) || state.operation == null) return;

  let result;

  switch (state.operation) {
    case "+":
      result = prev + current;
      break;
    case "−":
      result = prev - current;
      break;
    case "×":
      result = prev * current;
      break;
    case "÷":
      // Graceful handling of division by zero — never crash, always explain.
      if (current === 0) {
        showError("Cannot divide by zero");
        return;
      }
      result = prev / current;
      break;
    case "xʸ":
      result = Math.pow(prev, current);
      break;
    default:
      return;
  }

  if (!isFinite(result)) {
    showError("Result is too large");
    return;
  }

  const expression = `${formatNumber(state.previousOperand)} ${state.operation} ${formatNumber(state.currentOperand)}`;
  const roundedResult = roundResult(result);

  addToHistory(expression, roundedResult);

  state.currentOperand = String(roundedResult);
  state.operation = null;
  state.previousOperand = "";
  state.overwrite = true;
}

// Rounds floating point results to avoid ugly artifacts like 0.1 + 0.2 = 0.30000000000000004
function roundResult(number) {
  return Math.round((number + Number.EPSILON) * 1e10) / 1e10;
}

// Clears everything back to the calculator's initial state.
function clearAll() {
  state.currentOperand = "0";
  state.previousOperand = "";
  state.operation = null;
  state.overwrite = false;
  clearErrorMessage();
  updateDisplay();
}

// Removes the last character typed (digit, decimal point, or minus sign).
function deleteLast() {
  clearErrorMessage();

  if (state.overwrite) return; // Nothing sensible to delete right after "="

  state.currentOperand = state.currentOperand.slice(0, -1);
  if (state.currentOperand === "" || state.currentOperand === "-") {
    state.currentOperand = "0";
  }
}

// Converts the current operand to a percentage value (divides by 100).
function applyPercent() {
  clearErrorMessage();
  const value = parseFloat(state.currentOperand);
  if (isNaN(value)) return;
  state.currentOperand = String(roundResult(value / 100));
}

/* ---------------------------------------------------------------------
   6. SCIENTIFIC MODE OPERATIONS
   Unary functions (√, x², sin, cos, tan, log) act immediately on the
   current operand and log themselves to history. "xʸ" is binary, so
   it's wired up like a normal operator via chooseOperator().
--------------------------------------------------------------------- */
function applyScientificFunction(action) {
  clearErrorMessage();
  const value = parseFloat(state.currentOperand);
  if (isNaN(value)) return;

  let result;
  let label;

  switch (action) {
    case "sqrt":
      if (value < 0) return showError("Invalid input for √");
      result = Math.sqrt(value);
      label = `√(${formatNumber(state.currentOperand)})`;
      break;
    case "square":
      result = Math.pow(value, 2);
      label = `(${formatNumber(state.currentOperand)})²`;
      break;
    case "log":
      if (value <= 0) return showError("Invalid input for log");
      result = Math.log10(value);
      label = `log(${formatNumber(state.currentOperand)})`;
      break;
    case "sin":
      result = Math.sin((value * Math.PI) / 180);
      label = `sin(${formatNumber(state.currentOperand)}°)`;
      break;
    case "cos":
      result = Math.cos((value * Math.PI) / 180);
      label = `cos(${formatNumber(state.currentOperand)}°)`;
      break;
    case "tan":
      result = Math.tan((value * Math.PI) / 180);
      label = `tan(${formatNumber(state.currentOperand)}°)`;
      break;
    case "power":
      // Binary operation — behaves like a regular operator
      chooseOperator("xʸ");
      updateDisplay();
      return;
    default:
      return;
  }

  if (!isFinite(result)) {
    showError("Result is too large");
    return;
  }

  const roundedResult = roundResult(result);
  addToHistory(label, roundedResult);

  state.currentOperand = String(roundedResult);
  state.overwrite = true;
}

/* ---------------------------------------------------------------------
   7. HISTORY MANAGEMENT
--------------------------------------------------------------------- */
function addToHistory(expression, result) {
  state.history.unshift({ expression, result: String(result) });
  if (state.history.length > HISTORY_LIMIT) {
    state.history.pop();
  }
  saveHistoryToStorage();
  renderHistory();
}

function renderHistory() {
  // Clear existing rendered items (but keep re-using the empty-state node)
  historyList.querySelectorAll(".history-item").forEach((item) => item.remove());

  historyEmptyState.hidden = state.history.length > 0;

  state.history.forEach((entry, index) => {
    const li = document.createElement("li");
    li.className = "history-item" + (index === 0 ? " is-new" : "");
    li.setAttribute("tabindex", "0");
    li.setAttribute("role", "button");
    li.setAttribute("aria-label", `Reuse result ${entry.result}`);

    const expressionEl = document.createElement("div");
    expressionEl.className = "history-expression";
    expressionEl.textContent = entry.expression;

    const resultEl = document.createElement("div");
    resultEl.className = "history-result";
    resultEl.textContent = formatNumber(entry.result);

    li.append(expressionEl, resultEl);

    // Clicking (or pressing Enter on) a history row loads that result
    // back into the display, so the user can keep calculating from it.
    const reuseResult = () => {
      state.currentOperand = entry.result;
      state.previousOperand = "";
      state.operation = null;
      state.overwrite = true;
      updateDisplay();
    };
    li.addEventListener("click", reuseResult);
    li.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        reuseResult();
      }
    });

    historyList.appendChild(li);
  });
}

function clearHistory() {
  state.history = [];
  saveHistoryToStorage();
  renderHistory();
}

/* ---------------------------------------------------------------------
   8. THEME TOGGLE
--------------------------------------------------------------------- */
function applyTheme() {
  document.body.setAttribute("data-theme", state.theme);
  themeToggleBtn.setAttribute("aria-pressed", String(state.theme === "light"));
  themeToggleBtn.textContent = state.theme === "light" ? "☀️" : "🌙";
}

function toggleTheme() {
  state.theme = state.theme === "dark" ? "light" : "dark";
  saveThemeToStorage();
  applyTheme();
}

/* ---------------------------------------------------------------------
   9. SOUND TOGGLE + BEEP
   Uses the Web Audio API to generate a short beep in-browser, so no
   external audio file is required.
--------------------------------------------------------------------- */
let audioContext = null;

function playKeySound() {
  if (!state.soundEnabled) return;

  // Lazily create the AudioContext on first use (some browsers require
  // it to be created after a user gesture).
  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
  }

  const oscillator = audioContext.createOscillator();
  const gainNode = audioContext.createGain();

  oscillator.type = "sine";
  oscillator.frequency.value = 880;
  gainNode.gain.value = 0.05;

  oscillator.connect(gainNode);
  gainNode.connect(audioContext.destination);

  oscillator.start();
  gainNode.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + 0.08);
  oscillator.stop(audioContext.currentTime + 0.08);
}

function applySoundButtonState() {
  soundToggleBtn.setAttribute("aria-pressed", String(state.soundEnabled));
  soundToggleBtn.textContent = state.soundEnabled ? "🔊" : "🔈";
}

function toggleSound() {
  state.soundEnabled = !state.soundEnabled;
  saveSoundToStorage();
  applySoundButtonState();
}

/* ---------------------------------------------------------------------
   10. COPY RESULT
--------------------------------------------------------------------- */
async function copyResultToClipboard() {
  try {
    await navigator.clipboard.writeText(state.currentOperand);
    const originalLabel = copyResultBtn.textContent;
    copyResultBtn.textContent = "Copied!";
    setTimeout(() => (copyResultBtn.textContent = originalLabel), 1200);
  } catch {
    showError("Couldn't copy — try selecting manually");
  }
}

/* ---------------------------------------------------------------------
   11. EVENT LISTENERS (mouse / touch)
--------------------------------------------------------------------- */
function bindKeyPressAnimation(button) {
  // Adds the tactile "pressed" animation class briefly on click,
  // reinforcing the physical-button feel described in the design.
  button.addEventListener("animationend", () => button.classList.remove("is-pressed"));
}

numberButtons.forEach((button) => {
  button.addEventListener("click", () => {
    appendNumber(button.dataset.value);
    updateDisplay();
    playKeySound();
  });
});

decimalButton.addEventListener("click", () => {
  appendDecimal();
  updateDisplay();
  playKeySound();
});

operatorButtons.forEach((button) => {
  button.addEventListener("click", () => {
    chooseOperator(button.dataset.operator);
    updateDisplay();
    playKeySound();
  });
});

equalsButton.addEventListener("click", () => {
  calculate();
  updateDisplay();
  playKeySound();
});

clearButton.addEventListener("click", () => {
  clearAll();
  playKeySound();
});

deleteButton.addEventListener("click", () => {
  deleteLast();
  updateDisplay();
  playKeySound();
});

percentButton.addEventListener("click", () => {
  applyPercent();
  updateDisplay();
  playKeySound();
});

scientificButtons.forEach((button) => {
  button.addEventListener("click", () => {
    applyScientificFunction(button.dataset.action);
    updateDisplay();
    playKeySound();
  });
});

scientificToggleBtn.addEventListener("click", () => {
  const isOpen = scientificKeypad.hasAttribute("hidden") === false;
  scientificKeypad.hidden = isOpen;
  scientificToggleBtn.setAttribute("aria-pressed", String(!isOpen));
});

themeToggleBtn.addEventListener("click", toggleTheme);
soundToggleBtn.addEventListener("click", toggleSound);
copyResultBtn.addEventListener("click", copyResultToClipboard);
clearHistoryBtn.addEventListener("click", clearHistory);

/* ---------------------------------------------------------------------
   12. KEYBOARD SUPPORT
   Maps physical keys to the same functions the on-screen buttons use,
   so behaviour is always identical regardless of input method.
--------------------------------------------------------------------- */
const OPERATOR_KEY_MAP = {
  "+": "+",
  "-": "−",
  "*": "×",
  "/": "÷",
};

document.addEventListener("keydown", (event) => {
  const { key } = event;

  if (/^[0-9]$/.test(key)) {
    appendNumber(key);
    updateDisplay();
    playKeySound();
    return;
  }

  if (key === ".") {
    appendDecimal();
    updateDisplay();
    playKeySound();
    return;
  }

  if (key in OPERATOR_KEY_MAP) {
    chooseOperator(OPERATOR_KEY_MAP[key]);
    updateDisplay();
    playKeySound();
    return;
  }

  if (key === "%") {
    applyPercent();
    updateDisplay();
    playKeySound();
    return;
  }

  if (key === "Enter" || key === "=") {
    event.preventDefault(); // Stops Enter from re-submitting nearby forms
    calculate();
    updateDisplay();
    playKeySound();
    return;
  }

  if (key === "Backspace") {
    deleteLast();
    updateDisplay();
    playKeySound();
    return;
  }

  if (key === "Escape") {
    clearAll();
    playKeySound();
    return;
  }
});

/* ---------------------------------------------------------------------
   13. INIT
--------------------------------------------------------------------- */
function init() {
  loadFromStorage();
  applyTheme();
  applySoundButtonState();
  renderHistory();
  updateDisplay();
}

init();
