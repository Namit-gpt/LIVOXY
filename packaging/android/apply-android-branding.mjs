import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../..');
const resDir = path.join(__dirname, 'android', 'app', 'src', 'main', 'res');
const icon512 = path.join(repoRoot, 'public', 'pwa-512x512.png');
const icon192 = path.join(repoRoot, 'public', 'pwa-192x192.png');
const maskable512 = path.join(repoRoot, 'public', 'pwa-maskable-512x512.png');

if (!fs.existsSync(resDir)) {
  console.log('Android res/ directory not generated yet; skipping icon branding.');
  process.exit(0);
}

const mipmapFolders = [
  'mipmap-mdpi',
  'mipmap-hdpi',
  'mipmap-xhdpi',
  'mipmap-xxhdpi',
  'mipmap-xxxhdpi',
];

for (const folder of mipmapFolders) {
  const dir = path.join(resDir, folder);
  if (!fs.existsSync(dir)) continue;

  // Avoid AAPT2 duplicate resource conflicts if a Capacitor template includes .webp icons
  for (const stale of ['ic_launcher.webp', 'ic_launcher_round.webp', 'ic_launcher_foreground.webp']) {
    fs.rmSync(path.join(dir, stale), {force: true});
  }

  const standardSrc = folder.includes('mdpi') || folder.includes('hdpi') ? icon192 : icon512;
  if (fs.existsSync(standardSrc)) {
    fs.copyFileSync(standardSrc, path.join(dir, 'ic_launcher.png'));
    fs.copyFileSync(standardSrc, path.join(dir, 'ic_launcher_round.png'));
  }
  if (fs.existsSync(maskable512)) {
    fs.copyFileSync(maskable512, path.join(dir, 'ic_launcher_foreground.png'));
  }
}

const launcherBgPath = path.join(resDir, 'values', 'ic_launcher_background.xml');
if (fs.existsSync(launcherBgPath)) {
  fs.writeFileSync(
    launcherBgPath,
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#090E1A</color>
</resources>
`,
    'utf8',
  );
}

const appGradlePath = path.join(__dirname, 'android', 'app', 'build.gradle');
const pkgJsonPath = path.join(__dirname, 'package.json');
if (fs.existsSync(appGradlePath)) {
  const pkgVersion = fs.existsSync(pkgJsonPath)
    ? JSON.parse(fs.readFileSync(pkgJsonPath, 'utf8')).version || '2.2.0'
    : '2.2.0';
  const rawCode = Number.parseInt(
    process.env.ANDROID_VERSION_CODE || process.env.GITHUB_RUN_NUMBER || '1',
    10,
  );
  const versionCode = Number.isFinite(rawCode) && rawCode >= 1 ? rawCode : 1;

  const gradleContent = fs.readFileSync(appGradlePath, 'utf8');
  const updatedGradle = gradleContent
    .replace(/versionName\s+"[^"]+"/, `versionName "${pkgVersion}"`)
    .replace(/versionCode\s+\d+/, `versionCode ${versionCode}`);
  if (updatedGradle !== gradleContent) {
    fs.writeFileSync(appGradlePath, updatedGradle, 'utf8');
  }
}

console.log('Applied LIVOXY Android launcher icons, adaptive background, and version metadata.');
