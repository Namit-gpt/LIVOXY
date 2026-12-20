import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../..');
const rootDist = path.join(repoRoot, 'dist');
const configPath = path.join(__dirname, 'capacitor.config.json');

if (!fs.existsSync(rootDist)) {
  console.error('Root dist/ folder not found. Run "npm run build" in the repository root first.');
  process.exit(1);
}

const config = {
  appId: 'app.livoxy.personalos',
  appName: 'LIVOXY',
  webDir: '../../dist',
  backgroundColor: '#090E1A',
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  server: {
    androidScheme: 'https',
  },
};

const rawEnvUrl = (process.env.LIVOXY_APP_URL || '').trim();
if (rawEnvUrl) {
  try {
    const parsed = new URL(rawEnvUrl);
    if (parsed.protocol === 'https:') {
      config.server.url = parsed.toString();
      config.server.cleartext = false;
    } else {
      console.warn('Ignoring LIVOXY_APP_URL because it must use https://');
    }
  } catch {
    console.warn('Ignoring invalid LIVOXY_APP_URL');
  }
}

fs.writeFileSync(configPath, JSON.stringify(config, null, 2) + '\n', 'utf8');
console.log(
  `Prepared Capacitor Android config (mode: ${config.server.url ? `hosted ${config.server.url}` : 'standalone bundled offline app'}).`,
);
