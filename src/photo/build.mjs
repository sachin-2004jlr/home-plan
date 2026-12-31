// Bundles the photo walkthrough into ../../index.html. Run from src/photo after pack.py
import { build } from 'esbuild'; import { readFileSync, writeFileSync } from 'node:fs';
const r = await build({ entryPoints: ['viewer.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'es2022', nodePaths: (process.env.NODE_PATH || '').split(';').filter(Boolean) });
const js = r.outputFiles[0].text.replaceAll('</script', '<\\/script'), data = 'self.__D=' + readFileSync('data.json', 'utf8'), page = readFileSync('page.html', 'utf8'), out = process.argv[2] || '../../index.html';
writeFileSync(out, page.replace('/*DATA*/', () => data).replace('/*APP*/', () => js)); console.log('built', out);
