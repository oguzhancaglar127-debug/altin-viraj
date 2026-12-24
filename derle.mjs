// Kaynakları tek index.html dosyasına gömer: npm install && npm run derle
import {build} from 'esbuild';
import {readFileSync, writeFileSync} from 'node:fs';
const r = await build({entryPoints: ['kaynak/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2022', charset: 'utf8', write: false, legalComments: 'inline'});
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const sayfa = readFileSync('kaynak/sayfa.html', 'utf8')
  .replace('/*__OYUN__*/', () => js);
writeFileSync('index.html', sayfa);
console.log('index.html', Math.round(sayfa.length / 1024) + ' KB');
