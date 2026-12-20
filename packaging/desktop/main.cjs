const {app, BrowserWindow, Menu, shell} = require('electron');
const fs = require('fs');
const http = require('http');
const path = require('path');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

let mainWindow = null;
let staticServer = null;

function isSafeExternalUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function readConfiguredAppUrl() {
  try {
    const cfgPath = path.join(__dirname, 'app-config.json');
    if (!fs.existsSync(cfgPath)) return null;
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    if (typeof raw?.appUrl === 'string' && raw.appUrl.trim().length > 0) {
      const parsed = new URL(raw.appUrl.trim());
      if (parsed.protocol === 'https:') {
        return parsed.toString();
      }
    }
  } catch {
    // Fall back cleanly to bundled offline app
  }
  return null;
}

function startLocalStaticServer(distDir) {
  return new Promise((resolve, reject) => {
    const resolvedRoot = path.resolve(distDir);
    const server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
      let pathname = '/index.html';
      try {
        pathname = decodeURIComponent(reqUrl.pathname);
      } catch {
        res.writeHead(400, {'Content-Type': 'text/plain; charset=utf-8'});
        res.end('Bad request');
        return;
      }
      if (pathname === '/') pathname = '/index.html';

      const candidate = path.resolve(resolvedRoot, '.' + pathname);
      const isInsideRoot =
        candidate === resolvedRoot || candidate.startsWith(resolvedRoot + path.sep);

      let targetFile = isInsideRoot ? candidate : path.join(resolvedRoot, 'index.html');
      if (!fs.existsSync(targetFile) || fs.statSync(targetFile).isDirectory()) {
        targetFile = path.join(resolvedRoot, 'index.html');
      }

      const ext = path.extname(targetFile).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';

      fs.readFile(targetFile, (err, content) => {
        if (err) {
          res.writeHead(404, {'Content-Type': 'text/plain; charset=utf-8'});
          res.end('Not found');
          return;
        }
        res.writeHead(200, {
          'Content-Type': contentType,
          'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=31536000',
        });
        res.end(content);
      });
    });

    server.on('error', reject);
    server.listen(0, 'localhost', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        reject(new Error('Failed to bind local loopback server'));
        return;
      }
      staticServer = server;
      resolve(`http://localhost:${addr.port}`);
    });
  });
}

async function createWindow() {
  const distDir = path.join(__dirname, 'dist');
  const iconPath = path.join(__dirname, 'assets', 'icon.png');
  const localUrl = await startLocalStaticServer(distDir);
  const remoteUrl = readConfiguredAppUrl();
  const initialUrl = remoteUrl || localUrl;

  const allowedOrigins = new Set([new URL(localUrl).origin]);
  if (remoteUrl) {
    allowedOrigins.add(new URL(remoteUrl).origin);
  }

  mainWindow = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 920,
    minHeight: 620,
    title: 'LIVOXY',
    backgroundColor: '#090E1A',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  // Open external links in default browser; allow Firebase OAuth popups only on trusted auth domains
  mainWindow.webContents.setWindowOpenHandler(({url}) => {
    try {
      const parsed = new URL(url);
      const isGoogleAuth =
        parsed.protocol === 'https:' &&
        (parsed.hostname.endsWith('.firebaseapp.com') ||
          parsed.hostname === 'accounts.google.com' ||
          parsed.hostname.endsWith('.google.com'));
      if (isGoogleAuth) {
        return {
          action: 'allow',
          overrideBrowserWindowOptions: {
            width: 520,
            height: 680,
            backgroundColor: '#090E1A',
            webPreferences: {
              contextIsolation: true,
              nodeIntegration: false,
              sandbox: true,
            },
          },
        };
      }
      if (isSafeExternalUrl(url)) {
        void shell.openExternal(url);
      }
    } catch {
      // Block malformed URLs
    }
    return {action: 'deny'};
  });

  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    try {
      const origin = new URL(targetUrl).origin;
      if (!allowedOrigins.has(origin)) {
        event.preventDefault();
        if (isSafeExternalUrl(targetUrl)) {
          void shell.openExternal(targetUrl);
        }
      }
    } catch {
      event.preventDefault();
    }
  });

  // Graceful offline fallback if remote hosted URL is unreachable
  mainWindow.webContents.on('did-fail-load', (_event, _code, _desc, validatedURL) => {
    if (remoteUrl && validatedURL && validatedURL.startsWith(remoteUrl)) {
      void mainWindow.loadURL(localUrl);
    }
  });

  Menu.setApplicationMenu(null);
  await mainWindow.loadURL(initialUrl);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    void createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        void createWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (staticServer) {
      staticServer.close();
      staticServer = null;
    }
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
