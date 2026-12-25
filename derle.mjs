// Kaynakları ve yazı tiplerini tek index.html dosyasına gömer, mobil.html'i de yazar: npm install && npm run derle
import {build} from 'esbuild';
import {readFileSync, writeFileSync} from 'node:fs';
const r = await build({entryPoints: ['kaynak/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2022', charset: 'utf8', write: false, legalComments: 'inline'});
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const yazi = [['Altin Baslik', 700, 'BigShoulders-Bold'], ['Altin Metin', 700, 'InstrumentSans-Bold'], ['Altin Metin', 400, 'InstrumentSans-Regular']].map(([ad, kalin, dosya]) =>
  `@font-face{font-family:"${ad}";font-weight:${kalin};font-display:block;src:url(data:font/ttf;base64,${readFileSync(`kaynak/yazi/${dosya}.ttf`).toString('base64')})}`).join('\n');
const sayfa = readFileSync('kaynak/sayfa.html', 'utf8')
  .replace('/*__YAZI__*/', () => yazi)
  .replace('/*__OYUN__*/', () => js);
writeFileSync('index.html', sayfa);
writeFileSync('mobil.html', readFileSync('kaynak/mobil.html', 'utf8').replace('/*__YAZI__*/', () => yazi));
console.log('index.html', Math.round(sayfa.length / 1024) + ' KB');
