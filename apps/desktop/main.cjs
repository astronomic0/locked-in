const path = require('node:path');
const { app, BrowserWindow, session } = require('electron');

const createWindow = () => {
  const window = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 720,
    minHeight: 560,
    title: 'Locked In',
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event) => event.preventDefault());
  void window.loadFile(path.join(__dirname, '../../dist/desktop/index.html'));
};

void app.whenReady().then(() => {
  // Pointer lock is the only permission the game needs.
  const allowed = (permission) => permission === 'pointerLock';
  session.defaultSession.setPermissionRequestHandler((_, permission, done) => done(allowed(permission)));
  session.defaultSession.setPermissionCheckHandler((_, permission) => allowed(permission));
  createWindow();
  app.on('activate', () => BrowserWindow.getAllWindows().length || createWindow());
});
app.on('window-all-closed', () => app.quit());
