import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../..');
const rootDist = path.join(repoRoot, 'dist');
const localDist = path.join(__dirname, 'dist');
const buildDir = path.join(__dirname, 'build');
const assetsDir = path.join(__dirname, 'assets');
const sourceIcon512 = path.join(repoRoot, 'public', 'pwa-512x512.png');

if (!fs.existsSync(rootDist)) {
  console.error('Root dist/ folder not found. Run "npm run build" in the repository root first.');
  process.exit(1);
}

fs.rmSync(localDist, {recursive: true, force: true});
fs.cpSync(rootDist, localDist, {recursive: true});

fs.mkdirSync(buildDir, {recursive: true});
fs.mkdirSync(assetsDir, {recursive: true});
fs.rmSync(path.join(buildDir, 'icon.ico'), {force: true});
if (fs.existsSync(sourceIcon512)) {
  fs.copyFileSync(sourceIcon512, path.join(buildDir, 'icon.png'));
  fs.copyFileSync(sourceIcon512, path.join(assetsDir, 'icon.png'));
} else {
  console.error('Source 512x512 icon not found at public/pwa-512x512.png');
  process.exit(1);
}

let appUrl = '';
const rawEnvUrl = (process.env.LIVOXY_APP_URL || '').trim();
if (rawEnvUrl) {
  try {
    const parsed = new URL(rawEnvUrl);
    if (parsed.protocol === 'https:') {
      appUrl = parsed.toString();
    } else {
      console.warn('Ignoring LIVOXY_APP_URL because it must use https://');
    }
  } catch {
    console.warn('Ignoring invalid LIVOXY_APP_URL');
  }
}

fs.writeFileSync(
  path.join(__dirname, 'app-config.json'),
  JSON.stringify({appUrl}, null, 2) + '\n',
  'utf8',
);

console.log(`Prepared Electron desktop bundle (remote URL: ${appUrl || 'bundled offline app'}).`);
