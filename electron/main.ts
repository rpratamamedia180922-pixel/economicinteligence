import { app, BrowserWindow, dialog, Menu, shell } from "electron";
import fs from "fs";
import path from "path";
import { pathToFileURL } from "url";

interface DesktopServerHandle {
  port: number;
  close: () => Promise<void>;
}

let mainWindow: BrowserWindow | null = null;
let splashWindow: BrowserWindow | null = null;
let serverHandle: DesktopServerHandle | null = null;
let isQuitting = false;

// Ensure single running instance on Windows
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

function loadOptionalEnvFile(filePath: string): void {
  if (!fs.existsSync(filePath)) return;
  try {
    const content = fs.readFileSync(filePath, "utf8");
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const eqIdx = line.indexOf("=");
      if (eqIdx <= 0) continue;
      const key = line.slice(0, eqIdx).trim();
      let value = line.slice(eqIdx + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (key && !(key in process.env)) {
        process.env[key] = value;
      }
    }
  } catch (err) {
    console.warn("Could not load .env file:", filePath, err);
  }
}

function resolveAppIcon(): string | undefined {
  const candidates = [
    path.join(app.getAppPath(), "electron", "icons", "icon.ico"),
    path.join(app.getAppPath(), "electron", "icons", "icon.png"),
    path.join(process.resourcesPath, "icon.ico"),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return undefined;
}

function createSplashWindow(iconPath?: string): BrowserWindow {
  const splash = new BrowserWindow({
    width: 460,
    height: 290,
    frame: false,
    resizable: false,
    movable: true,
    center: true,
    show: true,
    backgroundColor: "#080D17",
    icon: iconPath,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const html = `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    background: radial-gradient(ellipse at 50% 0%, rgba(101,120,255,0.22), transparent 60%), #080D17;
    color: #F2F5FC;
    font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
    border: 1px solid rgba(130, 145, 255, 0.3);
    user-select: none;
  }
  .wrap { text-align: center; padding: 32px; }
  .badge {
    width: 52px; height: 52px; margin: 0 auto 18px;
    border-radius: 14px;
    border: 1px solid rgba(130, 145, 255, 0.4);
    background: linear-gradient(145deg, rgba(130,145,255,0.24), rgba(34,201,160,0.12));
    display: grid; place-items: center;
    font-weight: 700; font-size: 18px; color: #AAB4FF;
  }
  h1 { font-size: 19px; font-weight: 700; letter-spacing: -0.01em; }
  p { margin-top: 8px; font-size: 12.5px; color: #929EB3; }
  .bar {
    margin: 22px auto 0; width: 220px; height: 4px;
    background: #192235; border-radius: 999px; overflow: hidden;
  }
  .bar > span {
    display: block; width: 45%; height: 100%;
    background: linear-gradient(90deg, #6578FF, #22C9A0);
    border-radius: 999px;
    animation: slide 1.2s ease-in-out infinite;
  }
  @keyframes slide {
    0% { transform: translateX(-100%); }
    100% { transform: translateX(300%); }
  }
</style>
</head>
<body>
  <div class="wrap">
    <div class="badge">EI</div>
    <h1>Economic Intelligence OS</h1>
    <p>Menyiapkan modul keamanan PIN &amp; database lokal...</p>
    <div class="bar"><span></span></div>
  </div>
</body>
</html>`;

  void splash.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
  return splash;
}

async function bootDesktopApp(): Promise<void> {
  const iconPath = resolveAppIcon();
  splashWindow = createSplashWindow(iconPath);

  // Load optional user .env located next to portable .exe or in %APPDATA%
  const portableDir = process.env.PORTABLE_EXECUTABLE_DIR;
  if (portableDir) {
    loadOptionalEnvFile(path.join(portableDir, ".env"));
  }
  const userDataDir = app.getPath("userData");
  loadOptionalEnvFile(path.join(userDataDir, ".env"));

  // Configure production desktop runtime environment
  process.env.NODE_ENV = "production";
  process.env.DISABLE_AUTO_START = "1";
  if (!process.env.EMBEDDED_DB_DIR) {
    process.env.EMBEDDED_DB_DIR = path.join(userDataDir, "pgdata");
  }
  const staticDistDir = path.join(app.getAppPath(), "dist");
  process.env.STATIC_DIST_DIR = staticDistDir;

  // Dynamically import the bundled Express + PGlite server
  const serverModulePath = path.join(__dirname, "server.mjs");
  const serverMod = (await import(pathToFileURL(serverModulePath).href)) as {
    startDesktopServer: (opts: {
      host: string;
      port: number;
      staticDistDir: string;
    }) => Promise<DesktopServerHandle>;
  };

  serverHandle = await serverMod.startDesktopServer({
    host: "127.0.0.1",
    port: 0,
    staticDistDir,
  });

  const appUrl = `http://127.0.0.1:${serverHandle.port}`;

  Menu.setApplicationMenu(null);

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    show: false,
    title: "Economic Intelligence & Macro Analysis OS",
    backgroundColor: "#080D17",
    icon: iconPath,
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("http://") || url.startsWith("https://")) {
      if (!url.startsWith(appUrl)) {
        void shell.openExternal(url);
        return { action: "deny" };
      }
    }
    return { action: "allow" };
  });

  mainWindow.once("ready-to-show", () => {
    if (splashWindow && !splashWindow.isDestroyed()) {
      splashWindow.close();
      splashWindow = null;
    }
    mainWindow?.show();
    mainWindow?.focus();
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  await mainWindow.loadURL(appUrl);
}

app.whenReady().then(() => {
  bootDesktopApp().catch((err) => {
    console.error("Failed to launch Economic Intelligence OS:", err);
    if (splashWindow && !splashWindow.isDestroyed()) {
      splashWindow.close();
      splashWindow = null;
    }
    dialog.showErrorBox(
      "Gagal Menjalankan Economic Intelligence OS",
      err instanceof Error ? err.stack || err.message : String(err)
    );
    app.quit();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("before-quit", (event) => {
  if (isQuitting || !serverHandle) return;
  event.preventDefault();
  isQuitting = true;
  const handle = serverHandle;
  serverHandle = null;
  handle
    .close()
    .catch((err) => console.error("Error during server shutdown:", err))
    .finally(() => {
      app.exit(0);
    });
});
