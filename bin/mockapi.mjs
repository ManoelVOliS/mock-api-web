#!/usr/bin/env node
/**
 * MockAPI Studio — Native Local Launcher
 *
 * Stores SQLite database locally in ~/.mockapi-studio/mockapi.db
 * Usage:
 *   mockapi              (starts on http://localhost:3000 and opens browser)
 *   mockapi --port 4000  (starts on custom port)
 *   mockapi --no-open    (starts without opening browser)
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

const args = process.argv.slice(2);
const portIdx = args.indexOf("--port");
const port = portIdx !== -1 && args[portIdx + 1] ? args[portIdx + 1] : process.env.PORT || "3000";
const noOpen = args.includes("--no-open");

const dataDir = path.join(os.homedir(), ".mockapi-studio");
fs.mkdirSync(dataDir, { recursive: true });
const dbPath = path.join(dataDir, "mockapi.db");
const dbUrl = process.env.DATABASE_URL || `file:${dbPath}`;

const standaloneServer = path.join(rootDir, ".next", "standalone", "server.js");
const hasStandalone = fs.existsSync(standaloneServer);

console.log("");
console.log("  MockAPI Studio (Local Native Mode)");
console.log(`  URL:      http://localhost:${port}`);
console.log(`  Storage:  ${dbPath}`);
console.log("");

const env = {
  ...process.env,
  PORT: String(port),
  HOSTNAME: "127.0.0.1",
  DATABASE_URL: dbUrl,
};

function openBrowser(url) {
  const platform = process.platform;
  const cmd =
    platform === "darwin" ? "open" : platform === "win32" ? "cmd" : "xdg-open";
  const cmdArgs = platform === "win32" ? ["/c", "start", "", url] : [url];
  const child = spawn(cmd, cmdArgs, { stdio: "ignore", detached: true });
  child.unref();
}

let serverProc;
if (hasStandalone) {
  serverProc = spawn(process.execPath, [standaloneServer], {
    cwd: rootDir,
    env,
    stdio: "inherit",
  });
} else {
  const nextBin = path.join(rootDir, "node_modules", ".bin", "next");
  serverProc = spawn(nextBin, ["start", "-p", String(port)], {
    cwd: rootDir,
    env,
    stdio: "inherit",
  });
}

if (!noOpen) {
  setTimeout(() => openBrowser(`http://localhost:${port}`), 1500);
}

process.on("SIGINT", () => {
  serverProc.kill("SIGINT");
  process.exit(0);
});
process.on("SIGTERM", () => {
  serverProc.kill("SIGTERM");
  process.exit(0);
});
