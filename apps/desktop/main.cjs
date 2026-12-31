const path = require('node:path');
const { app, BrowserWindow, nativeTheme, session } = require('electron');

let window = null;

const createWindow = () => {
  window = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 720,
    minHeight: 560,
    title: 'Locked In',
    show: false,
    // Matches the page, so there is no white flash while it loads.
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#111112' : '#f4f4f2',
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  window.once('ready-to-show', () => window.show());
  window.on('closed', () => (window = null));
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event) => event.preventDefault());
  void window.loadFile(path.join(__dirname, '../../dist/desktop/index.html'));
};

// One window only: two copies would share the same saved data.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    window?.restore();
    window?.focus();
  });
  void app.whenReady().then(() => {
    // Pointer lock is the only permission the game needs.
    const allowed = (permission) => permission === 'pointerLock';
    session.defaultSession.setPermissionRequestHandler((_, permission, done) => done(allowed(permission)));
    session.defaultSession.setPermissionCheckHandler((_, permission) => allowed(permission));
    createWindow();
    app.on('activate', () => window || createWindow());
  });
  app.on('window-all-closed', () => app.quit());
}
