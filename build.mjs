import { build } from 'esbuild';
import fs from 'node:fs'; import crypto from 'node:crypto';
const I = 'node_modules/lucide-static/icons/';
const names = [...new Set((fs.readFileSync('src/app.js', 'utf8') + fs.readFileSync('src/lib.js', 'utf8')).match(/'[a-z][a-z0-9-]*'/g).map(s => s.slice(1, -1)))].filter(n => fs.existsSync(I + n + '.svg'));
fs.writeFileSync('src/icons.js', 'export default ' + JSON.stringify(Object.fromEntries(names.map(n => [n, fs.readFileSync(I + n + '.svg', 'utf8').replace(/<!--.*?-->/s, '').replace(/^\s*<svg[^>]*>|<\/svg>\s*$/g, '').replace(/\s+/g, ' ').trim()]))) + ';');
const font = fs.readFileSync('node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2');
const face = u => `@font-face{font-family:'Archivo Variable';src:url(${u}) format('woff2');font-weight:100 900;font-stretch:62% 125%;font-display:swap}\n`;
const css = fs.readFileSync('src/style.css', 'utf8');
const body = '<main id="app"></main><nav id="nav" aria-label="Sezioni"></nav><div id="toast" role="status" hidden></div>';
const opt = { entryPoints: ['src/app.js'], bundle: true, minify: true, format: 'esm', target: ['safari16.4', 'chrome100'], legalComments: 'none', logLevel: 'error', external: ['fs', 'canvas', 'stream', 'crypto'] };
fs.rmSync('dist', { recursive: true, force: true }); fs.mkdirSync('dist/web', { recursive: true });
await build({ ...opt, splitting: true, outdir: 'dist/web', chunkNames: 'c-[hash]', define: { PWA: 'true' } });
fs.writeFileSync('dist/web/font.woff2', font); fs.writeFileSync('dist/web/style.css', face('font.woff2') + css);
for (const f of fs.readdirSync('icons')) fs.copyFileSync('icons/' + f, 'dist/web/' + f);
fs.writeFileSync('dist/web/index.html', `<!doctype html><html lang="it"><head><meta charset="utf-8"><title>Mon€yPo$</title><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#0b4647" media="(prefers-color-scheme:light)"><meta name="theme-color" content="#0a3a3c" media="(prefers-color-scheme:dark)"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="apple-mobile-web-app-title" content="Mon€yPo$"><meta name="robots" content="noindex"><link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="euro-180.png"><link rel="icon" href="euro-192.png"><link rel="stylesheet" href="style.css"><script>try{var t=localStorage.getItem("mp-theme");if(t&&t!="auto")document.documentElement.dataset.theme=t}catch(e){}</script></head><body>${body}<script type="module" src="app.js"></script></body></html>`);
fs.writeFileSync('dist/web/manifest.webmanifest', JSON.stringify({ name: 'Mon€yPo$', short_name: 'Mon€yPo$', lang: 'it', start_url: './', scope: './', display: 'standalone', background_color: '#0b4647', theme_color: '#0b4647', icons: [{ src: 'euro-192.png', sizes: '192x192', type: 'image/png' }, { src: 'euro-512.png', sizes: '512x512', type: 'image/png' }, { src: 'euro-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] }));
const files = fs.readdirSync('dist/web'), h = crypto.createHash('sha1'); files.forEach(f => h.update(fs.readFileSync('dist/web/' + f)));
const ver = h.digest('hex').slice(0, 10);
fs.writeFileSync('dist/web/sw.js', `const V='moneypos-${ver}',F=${JSON.stringify(['./', ...files.filter(f => f !== 'index.html')])};
addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))).then(()=>skipWaiting()))});
addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('moneypos-')&&x!==V).map(x=>caches.delete(x)))).then(()=>clients.claim()))});
addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;e.respondWith(caches.match(e.request.mode==='navigate'&&/\\/(index\\.html)?$/.test(new URL(e.request.url).pathname)?'./':e.request).then(r=>r||fetch(e.request)))});`);
// Anteprima in un solo file
const one = await build({ ...opt, format: 'iife', write: false, define: { PWA: 'false' } });
fs.writeFileSync('dist/anteprima.html', `<title>Mon€yPo$</title>
<meta name="claude:search" content="App in italiano per analizzare uscite, entrate e saldo in banca da telefono, con media dei 12 mesi in ogni grafico, storico di categorie, tag e negozi, spese ricorrenti rilevate da sole, analisi con flusso del denaro, calendario e confronto tra anni, budget, associazione in blocco delle categorie e lettura degli estratti di conto e carta da CSV, Excel o PDF. Expense tracker, budget app, gestione spese.">
<meta name="claude:viewport-fit-sides" content="cover">
<style>${face('data:font/woff2;base64,' + font.toString('base64'))}${css}:root{--pt:var(--st)}</style>${body}<script>${one.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')}</script>`);
console.log(ver, files.map(f => f + ' ' + (fs.statSync('dist/web/' + f).size / 1024 | 0) + 'k').join(', '), '| anteprima', fs.statSync('dist/anteprima.html').size / 1024 | 0, 'k');
