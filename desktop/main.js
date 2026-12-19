// AmmaGPT for Windows (and Linux): ammagpt.com in its own window.
// Google doesn't allow its sign-in page inside apps, so sign-in opens in the computer's browser and comes back
// to the app through ammagpt:// with a one-time code that only this copy of the app can use (PKCE-style).
const { app, BrowserWindow, shell, Menu } = require("electron");
const crypto = require("node:crypto");
const path = require("node:path");
const fs = require("node:fs");

/**
 * Windows: the app is a single portable .exe with no installer, so it adds itself to the Start menu (so Windows
 * search finds "AmmaGPT") and the Desktop, with the AmmaGPT icon. Kept up to date if the .exe is moved.
 */
function addWindowsShortcuts() {
  const exe = process.env.PORTABLE_EXECUTABLE_FILE;
  if (process.platform !== "win32" || !exe) return;
  try {
    // The icon must be a real file outside the app package for Windows to show it.
    const icon = path.join(app.getPath("userData"), "AmmaGPT.ico");
    fs.copyFileSync(path.join(__dirname, "build", "icon.ico"), icon);
    const link = { target: exe, icon, iconIndex: 0, description: "AmmaGPT: a home tutor for your child", appUserModelId: "com.ammagpt.desktop" };
    const startMenu = path.join(app.getPath("appData"), "Microsoft", "Windows", "Start Menu", "Programs", "AmmaGPT.lnk");
    shell.writeShortcutLink(startMenu, fs.existsSync(startMenu) ? "replace" : "create", link);
    const desktop = path.join(app.getPath("desktop"), "AmmaGPT.lnk");
    shell.writeShortcutLink(desktop, fs.existsSync(desktop) ? "replace" : "create", link);
  } catch (e) {
    console.error("shortcuts:", e);
  }
}

const HOME = "https://ammagpt.com";
const START = HOME + "/learn";
let win = null;
let verifier = null; // the secret for the sign-in that is in progress
let inConnectorSignIn = false;

if (!app.requestSingleInstanceLock()) app.quit();
if (process.defaultApp) app.setAsDefaultProtocolClient("ammagpt", process.execPath, [path.resolve(process.argv[1])]);
else app.setAsDefaultProtocolClient("ammagpt");

const isOurs = (host) => host === "ammagpt.com" || host === "www.ammagpt.com";
const b64 = (buf) => buf.toString("base64url");

function startGoogleSignIn() {
  verifier = b64(crypto.randomBytes(32));
  const challenge = b64(crypto.createHash("sha256").update(verifier).digest());
  shell.openExternal(`${HOME}/app-login?platform=desktop&challenge=${challenge}`);
}

function handleProtocolUrl(raw) {
  let u;
  try {
    u = new URL(raw);
  } catch {
    return;
  }
  if (u.protocol !== "ammagpt:" || u.hostname !== "auth") return;
  const code = u.searchParams.get("code");
  if (!code || !verifier || !win) return;
  const v = verifier;
  verifier = null;
  win.loadURL(`${HOME}/api/app-session?code=${encodeURIComponent(code)}&verifier=${encodeURIComponent(v)}`);
  if (win.isMinimized()) win.restore();
  win.focus();
}

/** Decide where a navigation goes: true = stay in the app window. */
function allowInApp(url) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") {
    shell.openExternal(url); // mailto:, upi:, …
    return false;
  }
  if (u.hostname === "accounts.google.com") {
    const redirect = u.searchParams.get("redirect_uri") || "";
    if (redirect.includes("/api/connectors/callback")) shell.openExternal(url); // Google Docs / Slides connectors
    else startGoogleSignIn();
    return false;
  }
  if (isOurs(u.hostname)) {
    inConnectorSignIn = false;
    return true;
  }
  if (u.hostname.endsWith("razorpay.com")) return true; // payments stay in the app
  const redirect = u.searchParams.get("redirect_uri") || "";
  if (redirect.startsWith(HOME + "/api/connectors/callback")) {
    inConnectorSignIn = true; // a connected app's sign-in (Canva, Notion…) returns to ammagpt.com
    return true;
  }
  if (inConnectorSignIn) return true;
  shell.openExternal(url); // any other website opens in the browser
  return false;
}

function createWindow() {
  win = new BrowserWindow({
    width: 1200,
    height: 820,
    minWidth: 380,
    minHeight: 560,
    title: "AmmaGPT",
    backgroundColor: "#fbf6ee",
    icon: path.join(__dirname, "build", "icon.png"),
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  const ua = win.webContents.getUserAgent().replace(/ Electron\/\S+/, "").replace(/ ammagpt-desktop\/\S+/i, "");
  win.webContents.setUserAgent(`${ua} AmmaGPTApp/desktop-${app.getVersion()}`);

  win.webContents.on("will-navigate", (e, url) => {
    if (!allowInApp(url)) e.preventDefault();
  });
  win.webContents.on("will-redirect", (e, url) => {
    if (!allowInApp(url)) e.preventDefault();
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    let u;
    try {
      u = new URL(url);
    } catch {
      return { action: "deny" };
    }
    if (u.hostname.endsWith("razorpay.com")) return { action: "allow" }; // checkout pop-ups
    if (allowInApp(url)) win.loadURL(url);
    return { action: "deny" };
  });
  win.webContents.on("did-fail-load", (_e, code, _desc, _url, isMainFrame) => {
    if (isMainFrame && code !== -3)
      win.loadURL(
        "data:text/html;charset=utf-8," +
          encodeURIComponent(
            `<body style="font-family:system-ui;background:#fbf6ee;color:#2b211b;display:grid;place-items:center;height:100vh;margin:0;text-align:center"><div><h2>You're offline</h2><p>Connect to the internet, then click below.</p><button onclick="location.href='${START}'" style="background:#c4552d;color:#fff;border:0;border-radius:999px;padding:12px 22px;font-size:16px;cursor:pointer">Try again</button></div></body>`,
          ),
      );
  });

  const fromArgs = process.argv.find((a) => a.startsWith("ammagpt://"));
  win.loadURL(START);
  if (fromArgs) handleProtocolUrl(fromArgs);
}

// Windows/Linux: ammagpt:// arrives as an argument to a second copy of the app.
app.on("second-instance", (_e, argv) => {
  const url = argv.find((a) => a.startsWith("ammagpt://"));
  if (url) handleProtocolUrl(url);
  else if (win) {
    if (win.isMinimized()) win.restore();
    win.focus();
  }
});
// macOS
app.on("open-url", (e, url) => {
  e.preventDefault();
  handleProtocolUrl(url);
});

if (process.platform === "win32") app.setAppUserModelId("com.ammagpt.desktop");

app.whenReady().then(() => {
  addWindowsShortcuts();
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      {
        label: "AmmaGPT",
        submenu: [
          { label: "Home", click: () => win && win.loadURL(START) },
          { role: "reload" },
          { type: "separator" },
          { role: "zoomIn" },
          { role: "zoomOut" },
          { role: "resetZoom" },
          { type: "separator" },
          { role: "quit" },
        ],
      },
      { label: "Edit", submenu: [{ role: "undo" }, { role: "redo" }, { type: "separator" }, { role: "cut" }, { role: "copy" }, { role: "paste" }, { role: "selectAll" }] },
    ]),
  );
  createWindow();
  app.on("activate", () => BrowserWindow.getAllWindows().length === 0 && createWindow());
});
app.on("window-all-closed", () => process.platform !== "darwin" && app.quit());
