const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const { spawn } = require('child_process');
const { pathToFileURL } = require('url');
const path = require('path');
const ffmpeg = require('ffmpeg-static');

function ejecutar(args) {
  return new Promise(resolve => {
    let log = '';
    const p = spawn(ffmpeg, args);
    p.stderr.on('data', d => { log = (log + d).slice(-20000); });
    p.on('error', e => resolve({ code: 1, log: e.message }));
    p.on('close', code => resolve({ code, log }));
  });
}

ipcMain.handle('importar', async () => {
  const r = await dialog.showOpenDialog({
    properties: ['openFile', 'multiSelections'],
    filters: [{ name: 'Videos', extensions: ['mp4', 'webm', 'mov', 'm4v'] }]
  });
  return r.filePaths.map(p => ({ ruta: p, url: pathToFileURL(p).href, nombre: path.basename(p) }));
});

ipcMain.handle('exportar', async (_e, clips) => {
  const r = await dialog.showSaveDialog({ defaultPath: 'mi-video.mp4', filters: [{ name: 'MP4', extensions: ['mp4'] }] });
  if (r.canceled) return 'Exportación cancelada.';
  if (clips.some(c => path.resolve(c.ruta) === path.resolve(r.filePath))) return 'Elige un nombre distinto al de los videos originales.';
  const entradas = [], filtros = [];
  let pares = '', n = 0;
  for (let i = 0; i < clips.length; i++) {
    const c = clips[i], dur = String(c.fin - c.inicio);
    const tieneAudio = /Audio:/.test((await ejecutar(['-hide_banner', '-i', c.ruta])).log);
    entradas.push('-ss', String(c.inicio), '-t', dur, '-i', c.ruta);
    const v = n++;
    let a = v;
    if (!tieneAudio) {
      entradas.push('-f', 'lavfi', '-t', dur, '-i', 'anullsrc=r=48000:cl=stereo');
      a = n++;
    }
    filtros.push(`[${v}:v:0]scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30,format=yuv420p[v${i}]`);
    filtros.push(`[${a}:a:0]aresample=48000,aformat=channel_layouts=stereo[a${i}]`);
    pares += `[v${i}][a${i}]`;
  }
  filtros.push(`${pares}concat=n=${clips.length}:v=1:a=1[v][a]`);
  const res = await ejecutar(['-y', ...entradas, '-filter_complex', filtros.join(';'), '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-crf', '20', '-c:a', 'aac', r.filePath]);
  return res.code === 0 ? 'Video exportado en ' + r.filePath : 'No se pudo exportar: ' + res.log.slice(-300);
});

app.whenReady().then(() => {
  const w = new BrowserWindow({ width: 1280, height: 800, backgroundColor: '#090a12', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js') } });
  w.loadFile('index.html');
});
app.on('window-all-closed', () => app.quit());
