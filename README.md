# Lumen Calculator 🧮

A modern, accessible calculator built with **plain HTML, CSS, and vanilla JavaScript** — no frameworks, no build tools, no dependencies. Created as a college assignment to demonstrate clean DOM manipulation, state management, and responsive UI design.

The design takes inspiration from analog instrument panels: a warm amber "LED" display, tactile graphite keys, and a glass history panel.

---

## ✨ Features

**Core**
- Standard operations: add, subtract, multiply, divide, percentage
- Decimal point support with duplicate-decimal prevention
- Clear (`C`) and single-character delete (`⌫`)
- Chained calculations (e.g. `2 + 3 + 4 =`)
- Graceful division-by-zero handling (shows a friendly error, never crashes)
- Long-result protection (overflow shows "Result is too large" instead of `Infinity`)

**Bonus**
- 🔭 **Scientific mode**: √, x², xʸ, sin, cos, tan, log (trig in degrees)
- 🌗 **Light / dark theme toggle**, persisted in `localStorage`
- 🔊 **Optional button sound** using the Web Audio API (no audio files needed)
- 🕘 **Calculation history** (last 10 results), persisted in `localStorage`, click any entry to reuse its result
- 📋 **Copy result** button (uses the Clipboard API)
- 🎛️ Smooth press animations, glassmorphism history panel, hover states
- ⌨️ Full **keyboard support**: numbers, `+ - * /`, `Enter`, `Backspace`, `Escape`
- ♿ **Accessibility**: ARIA labels, `aria-live` display announcements, visible focus rings, skip link
- 🔍 SEO-friendly semantic HTML with meta description & Open Graph tags

---

## 📁 Folder Structure

```
calculator/
│
├── index.html      # Semantic markup: calculator + history panel
├── style.css       # Design tokens, layout, keypad grid, themes, animations
├── script.js       # Calculator engine, history, keyboard, theme/sound logic
└── README.md       # You are here
```

---

## ▶️ How to Run

No build step, no server required.

1. Download or clone this folder.
2. Double-click `index.html` (or open it via **File → Open** in your browser).
3. Start calculating!

*(Optional)* To run it through a local server instead — useful if your browser blocks `localStorage` on `file://` URLs:

```bash
# Using Python
python3 -m http.server 8000

# Then visit
http://localhost:8000/calculator/
```

---

## 🛠️ Technologies Used

| Technology       | Purpose                                     |
|------------------|----------------------------------------------|
| HTML5            | Semantic structure, accessibility attributes |
| CSS3             | Grid layout, custom properties, glassmorphism, animations |
| Vanilla JavaScript (ES6+) | Calculator logic, DOM updates, event handling |
| Web Audio API    | Button click sound effect                    |
| Clipboard API    | Copy result to clipboard                     |
| localStorage     | Persist theme, sound preference, and history |
| Google Fonts     | `Inter` (UI) + `JetBrains Mono` (display)    |

---

## 🖼️ Screenshots

> Add your own screenshots here after running the app locally.

```
screenshots/
├── dark-mode.png
├── light-mode.png
└── scientific-mode.png
```

---

## 🧠 Code Walkthrough (for beginners)

### `index.html`
- Uses semantic tags (`<main>`, `<section>`, `<header>`, `<aside>`, `<footer>`) so the page structure makes sense even without CSS.
- Every button includes a `data-action` (and sometimes `data-value` / `data-operator`) attribute. JavaScript reads these attributes instead of hard-coding button text, which keeps the logic and markup loosely coupled.
- `aria-live="polite"` on the display means screen readers announce the result every time it changes, without interrupting the user.

### `style.css`
- All colors, fonts, radii and shadows are defined once as **CSS custom properties** (`:root { --accent: ... }`). The light theme simply overrides these variables on `body[data-theme="light"]`, so no styles are duplicated.
- The keypad uses **CSS Grid** (`grid-template-columns: repeat(4, 1fr)`), which makes it trivial to have the `0` key span two columns (`grid-column: span 2`).
- `:active` and a `.is-pressed` class create the "physical key" press feedback; `@keyframes shake` gives error messages a distinct, noticeable animation.

### `script.js`
The script is organized into clearly commented sections, each with a single responsibility:

1. **DOM references** — every element is queried once, at the top.
2. **State** — one `state` object holds everything mutable (current number, operator, history, theme...). This is the "single source of truth" pattern: every function reads from and writes to this object, so there's never a question of where the real data lives.
3. **Persistence helpers** — small wrapper functions (`loadFromStorage`, `saveHistoryToStorage`, ...) isolate all `localStorage` access, so the rest of the app doesn't need to know *how* data is saved.
4. **Display rendering** — `updateDisplay()` is the *only* function that writes to the screen. Every user action changes `state`, then calls `updateDisplay()` to reflect it. This one-way data flow makes the app much easier to debug.
5. **Core engine** — `appendNumber`, `appendDecimal`, `chooseOperator`, and `calculate` implement the actual arithmetic using a small state machine (similar to how a real calculator's chip works), rather than risky string-based `eval()`.
6. **Scientific functions** — unary math functions (`√`, `sin`, etc.) are grouped in one function with a `switch` statement, avoiding repeated code.
7. **History** — `addToHistory` keeps only the most recent 10 entries (`HISTORY_LIMIT`) and re-renders the list; clicking a past result loads it back into the display.
8. **Theme & sound toggles** — each is a simple boolean flag in `state`, applied to the DOM and saved to `localStorage`.
9. **Keyboard support** — a single `keydown` listener maps physical keys to the exact same functions the on-screen buttons call, so behavior never diverges between mouse and keyboard.

---

## ✅ Best Practices Followed

- Meaningful, descriptive variable and function names (`appendNumber`, `chooseOperator`, `roundResult`)
- No repeated/duplicated logic — shared behavior is extracted into functions
- One clear responsibility per function
- Comments before every major block explaining *why*, not just *what*
- No inline styles or inline event handlers — all CSS in `style.css`, all JS in `script.js`
- Defensive coding: division by zero, overflow, and invalid math (like `log` of a negative number) are all caught and explained to the user instead of crashing

---

## 📄 License

Free to use for learning and coursework.
