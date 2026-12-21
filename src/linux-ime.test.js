import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import {
  IME_SEED,
  SHORTCUT_SEQUENCES,
  createImeBridge,
  isImeProcessKey,
  sequenceFromBeforeInput,
  sequenceFromInputValue,
  sequenceFromKeydown
} from "../linux/ime.js";

test("desktop keydown still maps letters, enter, backspace and arrows", () => {
  assert.equal(sequenceFromKeydown({ key: "a" }), "a");
  assert.equal(sequenceFromKeydown({ key: "Enter" }), "\r");
  assert.equal(sequenceFromKeydown({ key: "Backspace" }), "\x7f");
  assert.equal(sequenceFromKeydown({ key: "Tab" }), "\t");
  assert.equal(sequenceFromKeydown({ key: "Escape" }), "\x1b");
  assert.equal(sequenceFromKeydown({ key: "ArrowUp" }), "\x1b[A");
  assert.equal(sequenceFromKeydown({ key: "c", ctrlKey: true }), "\x03");
});

test("android unidentified / 229 keys wait for input instead of sending a character", () => {
  assert.equal(isImeProcessKey({ key: "Unidentified", keyCode: 229 }), true);
  assert.equal(sequenceFromKeydown({ key: "Unidentified", keyCode: 229 }), "");
  assert.equal(sequenceFromBeforeInput({ inputType: "insertText", data: "m" }), "m");
  assert.equal(sequenceFromBeforeInput({ inputType: "deleteContentBackward" }), "\x7f");
  assert.equal(sequenceFromBeforeInput({ inputType: "insertLineBreak" }), "\r");
  assert.equal(sequenceFromInputValue(`${IME_SEED}echo`), "echo");
  assert.equal(sequenceFromInputValue(""), "\x7f");
  assert.equal(sequenceFromInputValue(`${IME_SEED}\n`), "\r");
});

test("ime bridge does not double-send when keydown and input both fire", () => {
  const bridge = createImeBridge();
  const first = bridge.keydown({ key: "a" });
  assert.equal(first.send, "a");
  assert.equal(first.preventDefault, true);
  assert.equal(bridge.beforeInput({ inputType: "insertText", data: "a" }).send, "");
  assert.equal(bridge.input(`${IME_SEED}a`), "");
});

test("ime bridge accepts mobile input after unidentified keydown", () => {
  const bridge = createImeBridge();
  const unidentified = bridge.keydown({ key: "Unidentified", keyCode: 229 });
  assert.equal(unidentified.send, "");
  assert.equal(unidentified.handled, false);
  assert.equal(bridge.beforeInput({ inputType: "insertText", data: "o" }).send, "o");
  assert.equal(bridge.input(`${IME_SEED}o`), "");
});

test("ime bridge falls back to the input value when beforeinput is missing", () => {
  const bridge = createImeBridge();
  bridge.keydown({ key: "Unidentified", keyCode: 229 });
  assert.equal(bridge.input(`${IME_SEED}k`), "k");
});

test("compositionend commits text once", () => {
  const bridge = createImeBridge();
  bridge.compositionStart();
  assert.equal(bridge.keydown({ key: "Unidentified", keyCode: 229, isComposing: true }).send, "");
  assert.equal(bridge.beforeInput({ inputType: "insertCompositionText", data: "ni", isComposing: true }).send, "");
  assert.equal(bridge.compositionEnd("你"), "你");
  assert.equal(bridge.input(`${IME_SEED}你`), "");
});

test("shortcut sequences cover the mobile helper bar", () => {
  assert.equal(SHORTCUT_SEQUENCES.tab, "\t");
  assert.equal(SHORTCUT_SEQUENCES["ctrl-c"], "\x03");
  assert.equal(SHORTCUT_SEQUENCES.esc, "\x1b");
  assert.equal(SHORTCUT_SEQUENCES.up, "\x1b[A");
  assert.equal(SHORTCUT_SEQUENCES.enter, "\r");
});

test("linux page exposes a keyboard button, ime proxy and helper bar", async () => {
  const html = await readFile(new URL("../linux/index.html", import.meta.url), "utf8");
  assert.match(html, /id="lx-keyboard"/);
  assert.match(html, /id="lx-ime"/);
  assert.match(html, /autocapitalize="off"/);
  assert.match(html, /autocomplete="off"/);
  assert.match(html, /autocorrect="off"/);
  assert.match(html, /spellcheck="false"/);
  assert.match(html, /inputmode="text"/);
  assert.match(html, /data-shortcut="ctrl-c"/);
  assert.match(html, /id="lx-keys-hide"/);
  assert.match(html, /\/linux\/ime\.js/);
});
