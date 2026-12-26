/**
 * 文字に使う色が、載りうる面の上で 4.5:1 を満たすこと(docs/03 §9)。
 * 値はトークンの定義そのものを読むので、色を変えたときに必ずここを通る。
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("../../src/styles/tokens.css", import.meta.url), "utf8");

function tokens(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  expect(start, selector).toBeGreaterThanOrEqual(0);
  const body = css.slice(start, css.indexOf("}", start));
  return Object.fromEntries(
    [...body.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]),
  );
}

function luminance(hex: string): number {
  const channel = (i: number): number => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const dark = tokens(":root");
const light = tokens(':root[data-theme="light"]');
const auto = tokens(':root[data-theme="auto"]');

describe("文字の色のコントラスト", () => {
  for (const [theme, set] of [
    ["ダーク", dark],
    ["ライト", light],
  ] as const) {
    for (const ink of ["ink", "ink-muted", "kintsugi-ink", "danger"]) {
      for (const surface of ["kiln", "tray", "cell-empty"]) {
        it(`${theme}: --${ink} は --${surface} の上で 4.5:1 以上`, () => {
          expect(contrast(set[ink] ?? "", set[surface] ?? "")).toBeGreaterThanOrEqual(4.5);
        });
      }
    }
  }

  it("「自動」のライトは「ライト」と同じ色", () => {
    expect(auto).toEqual(light);
  });
});
