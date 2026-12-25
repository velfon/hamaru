/**
 * package.json のスクリプトの約束事(docs/02 §11 N-10 / N-12)。
 * - 配信物を作るビルドは必ず `validate:config` を先に通す(ブラウザは config を再検証しないため)
 * - デプロイではクライアント(VITE_APP_VERSION)と Worker(APP_VERSION)の両方に同じ版を入れる
 *   (テレメトリの version と /api/health の version を一致させる。topErrors の isNew 判定に使う)
 */
import { execFileSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";

const pkg = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")) as {
  scripts: Record<string, string>;
};

describe("package.json scripts", () => {
  it.each(["build", "deploy"])("%s は vite build より前に validate:config を通す", (name) => {
    const script = pkg.scripts[name] ?? "";
    const validate = script.indexOf("validate:config");
    const build = script.search(/vite build|npm run build/);
    expect(validate, script).toBeGreaterThanOrEqual(0);
    expect(validate, script).toBeLessThan(build);
  });

  it("cf:dev は build(= validate:config 込み)を使う", () => {
    expect(pkg.scripts["cf:dev"]).toMatch(/^npm run build && /);
  });

  it("deploy はクライアントと Worker に同じ版(GIT_SHA)を入れる", () => {
    const script = pkg.scripts["deploy"] ?? "";
    expect(script).toContain("VITE_APP_VERSION=${GIT_SHA:-dev} vite build");
    expect(script).toContain("--var APP_VERSION:${GIT_SHA:-dev}");
  });
});

describe("PWA の更新(docs/02 §11 N-14)", () => {
  const config = readFileSync(new URL("../../vite.config.ts", import.meta.url), "utf8");

  it("skipWaiting が有効(古い版が居座らない)", () => {
    expect(config).toMatch(/skipWaiting:\s*true/);
    expect(config).toMatch(/clientsClaim:\s*true/);
  });
});

describe("配信ヘッダ(docs/02 §10)", () => {
  const headers = readFileSync(new URL("../../public/_headers", import.meta.url), "utf8");
  const csp = headers.match(/Content-Security-Policy: (.+)/)?.[1] ?? "";

  it("外部で許すのはアクセス解析だけ", () => {
    expect(csp.match(/https:\/\/[^ ;]+/g)).toEqual([
      "https://static.cloudflareinsights.com",
      "https://cloudflareinsights.com",
    ]);
  });

  it("CSP は既定で自分のオリジンだけを許す", () => {
    for (const directive of [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self'",
      "connect-src 'self'",
      "base-uri 'none'",
      "form-action 'none'",
      "frame-ancestors 'none'",
      "object-src 'none'",
    ]) {
      expect(csp).toContain(directive);
    }
  });

  it("インラインと eval は許さない(style 属性も使わない)", () => {
    expect(csp).not.toContain("unsafe-inline");
    expect(csp).not.toContain("unsafe-eval");
  });

  it("埋め込み・盗み見への基本の防御が入っている", () => {
    for (const header of [
      "X-Frame-Options: DENY",
      "X-Content-Type-Options: nosniff",
      "Referrer-Policy: strict-origin-when-cross-origin",
      "Cross-Origin-Opener-Policy: same-origin",
      "Cross-Origin-Resource-Policy: same-origin",
      "Strict-Transport-Security: max-age=31536000",
    ]) {
      expect(headers).toContain(header);
    }
  });
});

describe("共有リンクのカード(docs/03 §8)", () => {
  const html = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
  const og = (name: string): string =>
    html.match(new RegExp(`property="og:${name}"\\s+content="([^"]+)"`))?.[1] ?? "";

  it("題・説明・画像がそろい、画像は絶対 URL で実在する", () => {
    expect(og("title")).toContain("HAMARU");
    expect(og("description")).not.toBe("");
    expect(html).toContain('name="twitter:card" content="summary_large_image"');
    const image = new URL(og("image"));
    expect(image.origin).toBe(new URL(og("url")).origin);
    const file = statSync(new URL(`../../public${image.pathname}`, import.meta.url));
    expect(file.size).toBeGreaterThan(10_000);
    expect(file.size).toBeLessThan(300_000);
  });

  it("画像は PWA の precache に入れない(遊ぶ人の端末には要らない)", () => {
    const config = readFileSync(new URL("../../vite.config.ts", import.meta.url), "utf8");
    const patterns = config.match(/globPatterns:\s*\[([^\]]+)\]/)?.[1] ?? "";
    expect(patterns).toContain("png");
    expect(patterns).not.toMatch(/jpe?g/);
    expect(og("image")).toMatch(/\.jpg$/);
  });
});

describe("style 属性を使わない(CSP の 'unsafe-inline' を外したため。docs/02 §10)", () => {
  it("src に style 属性の指定が残っていない", () => {
    const files = execFileSync("git", ["ls-files", "src"], { encoding: "utf8" })
      .split("\n")
      .filter((f) => f.endsWith(".ts"));
    const offenders = files.filter((f) => {
      const source = readFileSync(new URL(`../../${f}`, import.meta.url), "utf8");
      return /style:\s*[`"']/.test(source) || /setAttribute\(\s*["']style["']/.test(source);
    });
    expect(offenders).toEqual([]);
  });
});
