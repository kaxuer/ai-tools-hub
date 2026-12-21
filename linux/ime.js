/** 把物理键盘、手机软键盘和辅助键条转成发给 Debian PTY 的字节。 */

export const IME_SEED = " ";

export const KEY_SEQUENCES = {
  Tab: "\t",
  Escape: "\x1b",
  Enter: "\r",
  Backspace: "\x7f",
  ArrowUp: "\x1b[A",
  ArrowDown: "\x1b[B",
  ArrowRight: "\x1b[C",
  ArrowLeft: "\x1b[D"
};

export const SHORTCUT_SEQUENCES = {
  tab: "\t",
  "ctrl-c": "\x03",
  esc: "\x1b",
  up: "\x1b[A",
  down: "\x1b[B",
  left: "\x1b[D",
  right: "\x1b[C",
  slash: "/",
  dash: "-",
  enter: "\r"
};

export function isImeProcessKey(event) {
  if (!event) return false;
  if (event.isComposing) return true;
  if (event.key === "Unidentified" || event.key === "Process") return true;
  const code = event.keyCode || event.which;
  return code === 229;
}

export function sequenceFromKeydown(event) {
  if (!event || event.metaKey || event.altKey) return "";
  if (isImeProcessKey(event)) return "";
  if (event.ctrlKey && typeof event.key === "string" && event.key.length === 1) {
    const code = event.key.toUpperCase().charCodeAt(0) - 64;
    return code > 0 ? String.fromCharCode(code) : "";
  }
  if (KEY_SEQUENCES[event.key]) return KEY_SEQUENCES[event.key];
  if (!event.ctrlKey && typeof event.key === "string" && event.key.length === 1) return event.key;
  return "";
}

function normalizeNewlines(text) {
  return String(text).replace(/\r\n/g, "\r").replace(/\n/g, "\r");
}

export function sequenceFromBeforeInput(event) {
  if (!event) return "";
  const type = event.inputType || "";
  if (type === "deleteContentBackward" || type === "deleteByCut" || type === "deleteContent") return "\x7f";
  if (type === "deleteContentForward") return "\x1b[3~";
  if (type === "insertLineBreak" || type === "insertParagraph") return "\r";
  if (type === "insertFromPaste" || type === "insertFromDrop") return "";
  if (typeof event.data === "string" && event.data) return normalizeNewlines(event.data);
  return "";
}

export function sequenceFromInputValue(value, seed = IME_SEED) {
  const text = String(value ?? "");
  if (text === seed) return "";
  if (!text || text.length < seed.length) {
    return "\x7f".repeat(Math.max(1, seed.length - text.length));
  }
  let added = text.startsWith(seed) ? text.slice(seed.length) : text;
  added = added.replace(/\u00a0/g, " ");
  if (!added) return "";
  return normalizeNewlines(added);
}

export function createImeBridge() {
  let composing = false;
  let ignoreInput = false;
  let ignoreTimer = 0;

  function armIgnore() {
    ignoreInput = true;
    clearTimeout(ignoreTimer);
    ignoreTimer = setTimeout(() => {
      ignoreInput = false;
    }, 80);
  }

  function consumeIgnore() {
    if (!ignoreInput) return false;
    ignoreInput = false;
    clearTimeout(ignoreTimer);
    return true;
  }

  return {
    get composing() {
      return composing;
    },
    compositionStart() {
      composing = true;
    },
    compositionEnd(data) {
      composing = false;
      armIgnore();
      return typeof data === "string" ? data : "";
    },
    keydown(event) {
      if (composing || isImeProcessKey(event)) {
        return { send: "", preventDefault: false, handled: false };
      }
      const send = sequenceFromKeydown(event);
      if (!send) return { send: "", preventDefault: false, handled: false };
      armIgnore();
      return { send, preventDefault: true, handled: true };
    },
    beforeInput(event) {
      if (composing || event?.isComposing) return { send: "", preventDefault: false };
      if (ignoreInput) return { send: "", preventDefault: true };
      const send = sequenceFromBeforeInput(event);
      if (!send) return { send: "", preventDefault: false };
      armIgnore();
      return { send, preventDefault: true };
    },
    input(value) {
      if (composing) return "";
      if (consumeIgnore()) return "";
      return sequenceFromInputValue(value);
    },
    paste(text) {
      armIgnore();
      return typeof text === "string" ? text : "";
    }
  };
}
