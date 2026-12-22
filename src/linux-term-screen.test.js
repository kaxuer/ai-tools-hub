import assert from "node:assert/strict";
import { test } from "node:test";
import { createTermScreen } from "../linux/term-screen.js";

test("backspace and DEL erase the previous character instead of showing boxes", () => {
  const screen = createTermScreen({ cols: 20, rows: 4 });
  screen.write("abc");
  screen.write("\b \b");
  assert.equal(screen.toText(), "ab");
  screen.write("\x7f");
  assert.equal(screen.toText(), "a");
  assert.ok(screen.visibleRows() < 4);
  screen.write("\x07");
  assert.equal(screen.toText(), "a");
  assert.equal(screen.bells(), 1);
  assert.doesNotMatch(screen.toText(), /[\uFFFD\x07\x08\x7f]/);
});

test("carriage return rewrites the current line and CSI clears the screen", () => {
  const screen = createTermScreen({ cols: 12, rows: 3 });
  screen.write("hello\rworld");
  assert.equal(screen.toText(), "world");
  screen.write("\x1b[2J\x1b[Hready");
  assert.equal(screen.toText(), "ready");
  screen.write("\x1b[K");
  assert.equal(screen.toText(), "ready");
});

test("cursor movement and SGR sequences do not leak into the text", () => {
  const screen = createTermScreen({ cols: 10, rows: 3 });
  screen.write("abcd\x1b[D\x1b[DXY");
  assert.equal(screen.toText(), "abXY");
  screen.write("\x1b[32mok\x1b[0m");
  assert.match(screen.toText(), /ok/);
  assert.doesNotMatch(screen.toHtml(), /\x1b/);
});

test("ANSI black and dim text stay light enough to read on the dark terminal", () => {
  const screen = createTermScreen({ cols: 16, rows: 2 });
  screen.write("\x1b[30mblack\x1b[0m \x1b[90mdim\x1b[0m");
  const html = screen.toHtml();
  assert.match(html, /color:#d5ddd2/);
  assert.match(html, /color:#eef3ea/);
  assert.doesNotMatch(html, /color:#1b1f1c/);
});

test("the waiting cursor is a block on the current cell", () => {
  const screen = createTermScreen({ cols: 8, rows: 2 });
  screen.write("~ ");
  assert.match(screen.toHtml(), /class="lx-term-cursor"/);
});
