// Copies the built website into ../app/site/, the copy that bas-bolo-app.vercel.app serves at "/".
// The Vercel project's root is app/ (the web app and its /api functions live there, and the APK calls that /api),
// so the website rides along inside it. app/vercel.json routes "/" to site/index.html and "/app" to the web app.
// The APK packages app/ as its assets; android/app/build.gradle.kts leaves site/ out.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '..', 'app', 'site');
const ORIGIN = 'https://bas-bolo-app.vercel.app';

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const d of ['assets', 'img', 'downloads']) cpSync(join(here, d), join(out, d), { recursive: true });

// Served at "/", so relative paths must resolve inside /site/: a <base> tag does that.
// Share previews need an absolute image URL.
let html = readFileSync(join(here, 'index.html'), 'utf8');
html = html.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n  <base href="/site/">');
html = html.replace('content="img/og.jpg"', `content="${ORIGIN}/site/img/og.jpg"`);
writeFileSync(join(out, 'index.html'), html);
console.log('website copied to', out);
