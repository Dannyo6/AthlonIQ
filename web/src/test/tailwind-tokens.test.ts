import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it, expect } from "vitest";

/**
 * UI-1 & UI-4 Test Suite: Full-App Tailwind Token & Canonical Palette Enforcement
 *
 * Scans all `.tsx` files under `web/src/features/`, `web/src/components/`, and `web/src/app/`
 * and asserts:
 * 1. Zero arbitrary [#hex] color classes exist anywhere in the UI tree.
 * 2. Zero default Tailwind lime classes (lime-300, lime-400, etc.) exist anywhere in the UI tree.
 *    All lime accents must use canonical tokens (athloniq-lime, athloniq-lime-hover, athloniq-lime/20, etc.).
 */
describe("Tailwind Token, Hex & Default Lime Enforcement (UI-4)", () => {
  // Eagerly import all UI .tsx files as raw text using Vite's glob import
  const uiModules = import.meta.glob<string>(
    ["../**/*.tsx"],
    {
      query: "?raw",
      import: "default",
      eager: true,
    }
  );
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const srcRoot = path.resolve(testDir, "..");

  function findCssFiles(dir: string): string[] {
    const out: string[] = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === "test" || entry.name === "node_modules") continue;
        out.push(...findCssFiles(fullPath));
      } else if (entry.isFile() && entry.name.endsWith(".css")) {
        out.push(fullPath);
      }
    }
    return out;
  }

  const hexPattern = /\[#([0-9a-fA-F]{3,8})\]/g;
  const cssHexPattern = /#([0-9a-fA-F]{3,8})(?![0-9a-fA-F])/g;
  const cssRgbaPattern = /\brgba?\s*\(/gi;
  const cssVarDefPattern = /^\s*--[a-zA-Z0-9_-]+\s*:[^;]+;/;
  const defaultLimePattern = /\b(bg|text|border|ring|from|to|via|fill|stroke)?-?lime-\d{2,3}\b/g;

  interface ViolationOccurrence {
    file: string;
    line: number;
    match: string;
    rawLine: string;
  }

  function collectHexViolations(): ViolationOccurrence[] {
    const list: ViolationOccurrence[] = [];
    for (const [modulePath, content] of Object.entries(uiModules)) {
      const cleanPath = modulePath.replace(/^\.\.\//, "src/");
      if (cleanPath.includes("/test/") || cleanPath.includes(".test.")) {
        continue;
      }

      const lines = content.split("\n");
      lines.forEach((line: string, idx: number) => {
        let match: RegExpExecArray | null;
        hexPattern.lastIndex = 0;
        while ((match = hexPattern.exec(line)) !== null) {
          list.push({
            file: cleanPath,
            line: idx + 1,
            match: "#" + match[1].toUpperCase(),
            rawLine: line.trim(),
          });
        }
      });
    }
    return list;
  }

  function collectDefaultLimeViolations(): ViolationOccurrence[] {
    const list: ViolationOccurrence[] = [];
    for (const [modulePath, content] of Object.entries(uiModules)) {
      const cleanPath = modulePath.replace(/^\.\.\//, "src/");
      if (cleanPath.includes("/test/") || cleanPath.includes(".test.")) {
        continue;
      }

      const lines = content.split("\n");
      lines.forEach((line: string, idx: number) => {
        let match: RegExpExecArray | null;
        defaultLimePattern.lastIndex = 0;
        while ((match = defaultLimePattern.exec(line)) !== null) {
          list.push({
            file: cleanPath,
            line: idx + 1,
            match: match[0],
            rawLine: line.trim(),
          });
        }
      });
    }
    return list;
  }

  function stripCssComments(source: string): string {
    return source.replace(/\/\*[\s\S]*?\*\//g, (block) =>
      block.replace(/[^\n]/g, " ")
    );
  }

  function scanCssContent(cleanPath: string, content: string): ViolationOccurrence[] {
    const list: ViolationOccurrence[] = [];
    const stripped = stripCssComments(content);
    const isGlobals = cleanPath === "src/styles/globals.css";
    const lines = stripped.split("\n");
    lines.forEach((line: string, idx: number) => {
      if (isGlobals && cssVarDefPattern.test(line)) {
        return;
      }
      let match: RegExpExecArray | null;
      cssHexPattern.lastIndex = 0;
      while ((match = cssHexPattern.exec(line)) !== null) {
        list.push({
          file: cleanPath,
          line: idx + 1,
          match: "#" + match[1].toUpperCase(),
          rawLine: line.trim(),
        });
      }
      cssRgbaPattern.lastIndex = 0;
      while ((match = cssRgbaPattern.exec(line)) !== null) {
        list.push({
          file: cleanPath,
          line: idx + 1,
          match: match[0],
          rawLine: line.trim(),
        });
      }
    });
    return list;
  }

  function collectCssViolations(): { filesScanned: number; violations: ViolationOccurrence[] } {
    const cssFiles = findCssFiles(srcRoot);
    const list: ViolationOccurrence[] = [];
    for (const fullPath of cssFiles) {
      const rel = path.relative(srcRoot, fullPath).replace(/\\/g, "/");
      const cleanPath = `src/${rel}`;
      const content = fs.readFileSync(fullPath, "utf8");
      list.push(...scanCssContent(cleanPath, content));
    }
    return { filesScanned: cssFiles.length, violations: list };
  }

  it("asserts zero arbitrary [#hex] classes exist anywhere across the UI component tree", () => {
    const hexViolations = collectHexViolations();

    if (hexViolations.length > 0) {
      const formatted = hexViolations
        .map((v) => `  ${v.file}:${v.line} (${v.match}) -> ${v.rawLine}`)
        .join("\n");
      throw new Error(
        `Found ${hexViolations.length} unauthorized arbitrary [#hex] class(es) in UI tree:\n${formatted}`
      );
    }

    expect(hexViolations).toHaveLength(0);
  });

  it("asserts zero default Tailwind lime-* classes exist anywhere across the UI component tree", () => {
    const limeViolations = collectDefaultLimeViolations();

    if (limeViolations.length > 0) {
      const formatted = limeViolations
        .map((v) => `  ${v.file}:${v.line} (${v.match}) -> ${v.rawLine}`)
        .join("\n");
      throw new Error(
        `Found ${limeViolations.length} unauthorized default lime class(es) in UI tree (use athloniq-lime):\n${formatted}`
      );
    }

    expect(limeViolations).toHaveLength(0);
  });

  it("fails on synthetic arbitrary [#hex] and default lime-* class injection", () => {
    const sampleClass = "bg-[#1E2330] text-lime-400 border-[#FF00AA]";
    const hexMatches: string[] = [];
    let m: RegExpExecArray | null;
    const testHexRegex = /\[#([0-9a-fA-F]{3,8})\]/g;
    while ((m = testHexRegex.exec(sampleClass)) !== null) {
      hexMatches.push("#" + m[1].toUpperCase());
    }
    expect(hexMatches).toContain("#1E2330");
    expect(hexMatches).toContain("#FF00AA");

    const testLimeRegex = /\b(bg|text|border|ring|from|to|via|fill|stroke)?-?lime-\d{2,3}\b/g;
    const limeMatches: string[] = [];
    while ((m = testLimeRegex.exec(sampleClass)) !== null) {
      limeMatches.push(m[0]);
    }
    expect(limeMatches).toContain("text-lime-400");
  });

  it("scans all .css files under web/src/ and forbids raw hex and rgb/rgba outside globals.css custom properties", () => {
    const { filesScanned, violations: cssViolations } = collectCssViolations();
    expect(filesScanned).toBeGreaterThan(0);

    if (cssViolations.length > 0) {
      const formatted = cssViolations
        .map((v) => `  ${v.file}:${v.line} (${v.match}) -> ${v.rawLine}`)
        .join("\n");
      throw new Error(
        `Found ${cssViolations.length} unauthorized raw hex/rgb literal(s) in CSS files:\n${formatted}`
      );
    }

    expect(cssViolations).toHaveLength(0);
  });

  it("flags raw hex and rgb/rgba in synthetic CSS unless defined as --*: ...; inside globals.css", () => {
    const globalsSample = [
      ":root {",
      "  --color-lime: #bef264;",
      "  --color-glow: rgba(190, 242, 100, 0.25);",
      "}",
      ".bad { color: #bef264; background: rgba(0, 0, 0, 0.5); border-color: rgb(1, 2, 3); }",
    ].join("\n");
    const globalsViolations = scanCssContent("src/styles/globals.css", globalsSample);
    expect(globalsViolations.map((v) => v.match)).toEqual([
      "#BEF264",
      "rgba(",
      "rgb(",
    ]);

    const otherCssViolations = scanCssContent(
      "src/components/Other.css",
      "  --color-lime: #bef264;\n.x { color: rgba(0, 0, 0, 0.1); }"
    );
    expect(otherCssViolations.map((v) => v.match)).toEqual(["#BEF264", "rgba("]);
  });

  it("forbids off-brand colors (purple/violet/orange/red/bg-slate/bg-zinc/bg-black), raw rgba/hex, and UI emojis in non-test TS/TSX files", () => {
    const offBrandTokenPattern =
      /\b(?:purple|violet|orange|red)-\d{2,3}\b|\bbg-(?:slate|zinc)-\d{2,3}\b|\bbg-black\b|glow\s*=\s*["']violet["']|variant\s*=\s*["']violet["']/g;
    const rawHexOrRgbaPattern = /\brgba?\s*\(|#([0-9a-fA-F]{3,8})\b/g;
    const emojiPattern = /[\uD83C-\uDBFF][\uDC00-\uDFFF]/g;

    const tsModules = import.meta.glob<string>(["../**/*.ts", "../**/*.tsx"], {
      query: "?raw",
      import: "default",
      eager: true,
    });

    const violations: string[] = [];

    for (const [modulePath, content] of Object.entries(tsModules)) {
      const cleanPath = modulePath.replace(/^\.\.\//, "src/");
      if (cleanPath.includes("/test/") || cleanPath.includes(".test.")) continue;
      const allowManifestHex = cleanPath === "src/config/pwaConfig.ts";

      const lines = content.split("\n");
      lines.forEach((line, idx) => {
        const lineNum = idx + 1;

        for (const match of line.matchAll(offBrandTokenPattern)) {
          violations.push(`${cleanPath}:${lineNum} off-brand token "${match[0]}"`);
        }

        if (!allowManifestHex) {
          for (const match of line.matchAll(rawHexOrRgbaPattern)) {
            violations.push(`${cleanPath}:${lineNum} raw hex/rgba literal "${match[0]}"`);
          }
        }

        for (const match of line.matchAll(emojiPattern)) {
          violations.push(`${cleanPath}:${lineNum} UI emoji "${match[0]}"`);
        }
      });
    }

    expect(violations).toEqual([]);
  });
});
