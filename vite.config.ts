import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { restrictedData } from "./scripts/vite/restrictedData.mjs";

/** Short commit of this build, marked when tracked files differ from it. Empty without Git. */
function buildId(): string {
  const git = (...args: string[]) => execFileSync("git", args, { cwd: __dirname, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  try {
    return git("rev-parse", "--short", "HEAD") + (git("status", "--porcelain", "--untracked-files=no") ? "+local" : "");
  } catch {
    return "";
  }
}

export default defineConfig({
  plugins: [react(), restrictedData()],
  define: {
    global: "globalThis",
    "process.env": {},
    __BUILD_ID__: JSON.stringify(buildId()),
  },
  build: {
    rollupOptions: {
      input: {
        app: resolve(__dirname, "index.html"),
        "ketcher-frame": resolve(__dirname, "ketcher-frame.html"),
      },
    },
  },
});
