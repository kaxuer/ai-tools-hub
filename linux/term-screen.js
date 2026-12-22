/** 把 PTY 字节流画成终端屏幕：处理退格、响铃、回车和常见 CSI 序列。 */

const DEFAULT_FG = "#f4ffe8";

function blankCell() {
  return { ch: " ", fg: DEFAULT_FG, bg: "", bold: false, inverse: false };
}

function cloneCell(cell) {
  return { ch: cell.ch, fg: cell.fg, bg: cell.bg, bold: cell.bold, inverse: cell.inverse };
}

export function createTermScreen({ cols = 80, rows = 24 } = {}) {
  let width = Math.max(2, cols | 0);
  let height = Math.max(2, rows | 0);
  let grid = makeGrid(width, height);
  let alt = null;
  let cursorX = 0;
  let cursorY = 0;
  let savedX = 0;
  let savedY = 0;
  let fg = DEFAULT_FG;
  let bg = "";
  let bold = false;
  let inverse = false;
  let wrap = true;
  let pending = "";
  let bells = 0;

  function makeGrid(w, h) {
    return Array.from({ length: h }, () => Array.from({ length: w }, blankCell));
  }

  function cell() {
    return { ch: " ", fg, bg, bold, inverse };
  }

  function clampCursor() {
    cursorX = Math.max(0, Math.min(width - 1, cursorX));
    cursorY = Math.max(0, Math.min(height - 1, cursorY));
  }

  function scrollUp() {
    grid.shift();
    grid.push(Array.from({ length: width }, blankCell));
  }

  function newline() {
    cursorX = 0;
    if (cursorY >= height - 1) scrollUp();
    else cursorY += 1;
  }

  function putChar(ch) {
    if (cursorX >= width) {
      if (wrap) newline();
      else cursorX = width - 1;
    }
    grid[cursorY][cursorX] = { ch, fg, bg, bold, inverse };
    cursorX += 1;
  }

  function eraseLine(mode) {
    const row = grid[cursorY];
    if (mode === 1) {
      for (let x = 0; x <= cursorX && x < width; x++) row[x] = cell();
    } else if (mode === 2) {
      for (let x = 0; x < width; x++) row[x] = cell();
    } else {
      for (let x = cursorX; x < width; x++) row[x] = cell();
    }
  }

  function eraseDisplay(mode) {
    if (mode === 1) {
      for (let y = 0; y < cursorY; y++) grid[y] = Array.from({ length: width }, cell);
      eraseLine(1);
    } else if (mode === 2 || mode === 3) {
      grid = makeGrid(width, height);
      if (mode === 2) {
        cursorX = 0;
        cursorY = 0;
      }
    } else {
      eraseLine(0);
      for (let y = cursorY + 1; y < height; y++) grid[y] = Array.from({ length: width }, cell);
    }
  }

  function applySgr(params) {
    const list = params.length ? params : [0];
    for (let i = 0; i < list.length; i++) {
      const n = list[i];
      if (n === 0) {
        fg = DEFAULT_FG;
        bg = "";
        bold = false;
        inverse = false;
      } else if (n === 1) bold = true;
      else if (n === 7) inverse = true;
      else if (n === 22) bold = false;
      else if (n === 27) inverse = false;
      else if (n === 39) fg = DEFAULT_FG;
      else if (n === 49) bg = "";
      else if (n >= 30 && n <= 37) fg = ANSI_FG[n - 30];
      else if (n >= 90 && n <= 97) fg = ANSI_FG_BRIGHT[n - 90];
      else if (n >= 40 && n <= 47) bg = ANSI_BG[n - 40];
      else if (n >= 100 && n <= 107) bg = ANSI_BG[n - 100];
    }
  }

  function csi(body, final) {
    const priv = body.startsWith("?");
    const raw = priv ? body.slice(1) : body;
    const params = raw.split(";").filter((part, i, arr) => !(part === "" && arr.length === 1)).map((part) => {
      const n = Number(part);
      return Number.isFinite(n) ? n : 0;
    });
    const p = (i, fallback = 1) => (params[i] ? params[i] : fallback);
    if (priv) {
      if (final === "h" || final === "l") {
        const on = final === "h";
        for (const n of params) {
          if (n === 7) wrap = on;
          if (n === 25) { /* cursor visibility ignored for paint */ }
          if (n === 1049 || n === 47 || n === 1047) {
            if (on && !alt) {
              alt = { grid, cursorX, cursorY };
              grid = makeGrid(width, height);
              cursorX = 0;
              cursorY = 0;
            } else if (!on && alt) {
              grid = alt.grid;
              cursorX = alt.cursorX;
              cursorY = alt.cursorY;
              alt = null;
            }
          }
        }
      }
      return;
    }
    switch (final) {
      case "A": cursorY -= p(0); break;
      case "B": cursorY += p(0); break;
      case "C": cursorX += p(0); break;
      case "D": cursorX -= p(0); break;
      case "E": cursorY += p(0); cursorX = 0; break;
      case "F": cursorY -= p(0); cursorX = 0; break;
      case "G": cursorX = p(0) - 1; break;
      case "H":
      case "f":
        cursorY = p(0) - 1;
        cursorX = p(1) - 1;
        break;
      case "J": eraseDisplay(params[0] || 0); break;
      case "K": eraseLine(params[0] || 0); break;
      case "m": applySgr(params); break;
      case "s": savedX = cursorX; savedY = cursorY; break;
      case "u": cursorX = savedX; cursorY = savedY; break;
      case "d": cursorY = p(0) - 1; break;
      default: break;
    }
    clampCursor();
  }

  function consume(text) {
    let i = 0;
    while (i < text.length) {
      const ch = text[i];
      if (ch === "\x1b") {
        const rest = text.slice(i);
        const osc = /^\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/.exec(rest);
        if (osc) {
          i += osc[0].length;
          continue;
        }
        const csiMatch = /^\x1b\[([0-9;?]*)([@-~])/.exec(rest);
        if (csiMatch) {
          csi(csiMatch[1], csiMatch[2]);
          i += csiMatch[0].length;
          continue;
        }
        const simple = /^\x1b([@-Z\\-_])/.exec(rest);
        if (simple) {
          if (simple[1] === "c") reset();
          i += simple[0].length;
          continue;
        }
        pending = rest;
        return;
      }
      if (ch === "\n") newline();
      else if (ch === "\r") cursorX = 0;
      else if (ch === "\b" || ch === "\x08") cursorX = Math.max(0, cursorX - 1);
      else if (ch === "\x7f") {
        cursorX = Math.max(0, cursorX - 1);
        grid[cursorY][cursorX] = cell();
      } else if (ch === "\x07") bells += 1;
      else if (ch === "\t") cursorX = Math.min(width - 1, (Math.floor(cursorX / 8) + 1) * 8);
      else if (ch >= " " || ch === "\u00a0") putChar(ch);
      i += 1;
    }
    pending = "";
  }

  function write(chunk) {
    consume(pending + String(chunk || ""));
  }

  function reset() {
    grid = makeGrid(width, height);
    alt = null;
    cursorX = 0;
    cursorY = 0;
    fg = DEFAULT_FG;
    bg = "";
    bold = false;
    inverse = false;
    pending = "";
  }

  function resize(colsNext, rowsNext) {
    width = Math.max(2, colsNext | 0);
    height = Math.max(2, rowsNext | 0);
    const next = makeGrid(width, height);
    for (let y = 0; y < Math.min(height, grid.length); y++) {
      for (let x = 0; x < Math.min(width, grid[y].length); x++) next[y][x] = cloneCell(grid[y][x]);
    }
    grid = next;
    clampCursor();
  }

  function lineText(y) {
    return grid[y].map((item) => item.ch).join("").replace(/\s+$/g, "");
  }

  function toText() {
    return grid.map((_, y) => lineText(y)).join("\n").replace(/\n+$/g, "");
  }

  function visibleRows() {
    let last = cursorY;
    for (let y = height - 1; y >= 0; y--) {
      if (lineText(y)) {
        last = Math.max(last, y);
        break;
      }
    }
    return last + 1;
  }

  function toHtml() {
    return grid.slice(0, visibleRows()).map((row, y) => {
      let html = "";
      for (let x = 0; x < row.length; x++) {
        const item = row[x];
        const atCursor = x === cursorX && y === cursorY;
        const style = [];
        if (item.fg && item.fg !== DEFAULT_FG) style.push(`color:${item.fg}`);
        if (item.bg) style.push(`background:${item.bg}`);
        if (item.bold) style.push("font-weight:700");
        if (item.inverse) style.push("filter:invert(1)");
        const cls = atCursor ? "lx-term-cursor" : "";
        const content = escapeHtml(item.ch === " " && atCursor ? " " : item.ch);
        html += `<span class="${cls}"${style.length ? ` style="${style.join(";")}"` : ""}>${content}</span>`;
      }
      return html.replace(/(?:<span class=""[^>]*> <\/span>)+$/g, "") || "&nbsp;";
    }).join("\n");
  }

  return {
    write,
    reset,
    resize,
    toText,
    toHtml,
    visibleRows,
    bells: () => bells,
    size: () => ({ cols: width, rows: height }),
    cursor: () => ({ x: cursorX, y: cursorY })
  };
}

const ANSI_FG = ["#d5ddd2", "#ff8b93", "#b6e394", "#f0d48a", "#8ec8ff", "#e0a0f0", "#7ad4de", "#f4ffe8"];
const ANSI_FG_BRIGHT = ["#eef3ea", "#ffb0b6", "#d4f5b8", "#ffe6a8", "#b7dcff", "#f0c4fa", "#b4eef3", "#ffffff"];
const ANSI_BG = ["#1b1f1c", "#e06c75", "#98c379", "#e5c07b", "#61afef", "#c678dd", "#56b6c2", "#d7f5c4"];

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
