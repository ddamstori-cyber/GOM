// src/ 의 원본을 합쳐 index.html(성계)과 table.html(등급표)을 만든다
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
for (const [dir, out] of [['system', 'index.html'], ['table', 'table.html']]) {
  const r = await build({ entryPoints: [`src/${dir}/main.js`], bundle: true, minify: true, format: 'iife', charset: 'utf8', write: false });
  const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const read = f => readFileSync(`src/${dir}/${f}`, 'utf8');
  writeFileSync(out, read('template.html').replace('/*DATA*/', () => read('data.js')).replace('/*BUNDLE*/', () => js));
  console.log('완성:', out);
}
