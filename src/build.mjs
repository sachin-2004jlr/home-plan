// Bundles code + assets into one offline HTML file next to this folder. Run: npm install && npm run build
import { build } from 'esbuild'; import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const r = await build({ entryPoints: ['main.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'es2022', nodePaths: (process.env.NODE_PATH || '').split(';').filter(Boolean) });
const js = r.outputFiles[0].text.replaceAll('</script', '<\\/script'), A = {};
for (const f of readdirSync('assets')) { const [n, x] = f.split('.'), b = readFileSync('assets/' + f); if (x === 'json') A[n + '_json'] = JSON.parse(b); else if (x === 'bin') A[n + '_bin'] = b.toString('base64'); else A[n] = `data:image/${x};base64,` + b.toString('base64'); }
const assets = 'self.__A=' + JSON.stringify(A);
writeFileSync('../Farmhouse-3D-Walkthrough.html', readFileSync('page.html', 'utf8').replace('/*ASSETS*/', () => assets).replace('/*APP*/', () => js)); console.log('built: code', (js.length / 1024 | 0) + ' KB, assets', (assets.length / 1048576).toFixed(1) + ' MB');
