import { build } from "esbuild";
import { execSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const outDir = path.join(rootDir, "dist-electron");

console.log("[1/3] Building frontend bundle (Vite)...");
execSync("npx vite build", { cwd: rootDir, stdio: "inherit" });

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

console.log("[2/3] Bundling Electron main process...");
await build({
  entryPoints: [path.join(rootDir, "electron", "main.ts")],
  outfile: path.join(outDir, "main.cjs"),
  bundle: true,
  platform: "node",
  format: "cjs",
  target: "node22",
  external: ["electron"],
  sourcemap: false,
  minify: true,
});

console.log("[3/3] Bundling embedded Express + Drizzle backend server...");
await build({
  entryPoints: [path.join(rootDir, "server.ts")],
  outfile: path.join(outDir, "server.mjs"),
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  define: {
    "process.env.NODE_ENV": '"production"',
  },
  banner: {
    js: 'import { createRequire as __createRequire } from "module"; const require = __createRequire(import.meta.url);',
  },
  external: [
    "@electric-sql/pglite",
    "vite",
    "pg-native",
    "tsx",
    "vitest",
    "drizzle-kit",
  ],
  sourcemap: false,
  minify: true,
});

console.log("Electron build completed cleanly:", outDir);
