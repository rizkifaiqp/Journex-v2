const { app, BrowserWindow, ipcMain, Menu } = require('electron');
const fs = require('fs');
const path = require('path');

const dir = () => app.getPath('userData');
const dataFile = () => path.join(dir(), 'journex-data.json');
const imgDir = () => path.join(dir(), 'images');
const imgPath = (name) => {
  if (!/^[a-z0-9]+\.jpg$/.test(name)) throw new Error('Nama gambar tidak valid');
  return path.join(imgDir(), name);
};

ipcMain.handle('load', () => {
  if (!fs.existsSync(dataFile())) return null;
  return JSON.parse(fs.readFileSync(dataFile(), 'utf8'));
});
ipcMain.handle('save', (_e, data) => {
  const tmp = dataFile() + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data));
  if (fs.existsSync(dataFile())) fs.copyFileSync(dataFile(), dataFile() + '.bak');
  fs.renameSync(tmp, dataFile());
});
ipcMain.handle('img-save', (_e, name, dataUrl) => {
  fs.mkdirSync(imgDir(), { recursive: true });
  fs.writeFileSync(imgPath(name), Buffer.from(dataUrl.split(',')[1], 'base64'));
});
ipcMain.handle('img-load', (_e, name) => {
  const p = imgPath(name);
  return fs.existsSync(p) ? 'data:image/jpeg;base64,' + fs.readFileSync(p).toString('base64') : null;
});
ipcMain.handle('img-delete', (_e, name) => fs.rmSync(imgPath(name), { force: true }));

function createWindow() {
  const win = new BrowserWindow({
    width: 1200, height: 800, minWidth: 900, minHeight: 600, title: 'Journex',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false }
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { const w = BrowserWindow.getAllWindows()[0]; if (w) { w.restore(); w.focus(); } });
  app.whenReady().then(() => {
    if (process.platform !== 'darwin') Menu.setApplicationMenu(null);
    createWindow();
    app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
  });
}
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
