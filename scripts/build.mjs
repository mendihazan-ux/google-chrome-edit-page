// בנייה: כל נקודת כניסה נארזת לקובץ אחד (IIFE), כי content scripts לא יכולים לייבא מודולים.
import * as esbuild from 'esbuild';
import fs from 'node:fs/promises';
import { writeIcons } from './icons.mjs';

const watch = process.argv.includes('--watch');
const pkg = JSON.parse(await fs.readFile('package.json', 'utf8'));

await fs.rm('dist', { recursive: true, force: true });
await fs.cp('public', 'dist', { recursive: true });
writeIcons('dist/icons');
const manifest = JSON.parse(await fs.readFile('public/manifest.json', 'utf8'));
manifest.version = pkg.version;
await fs.writeFile('dist/manifest.json', JSON.stringify(manifest, null, 2));

const options = {
  entryPoints: {
    background: 'src/background/index.ts',
    content: 'src/surfaces/content/index.ts',
    popup: 'src/surfaces/popup/index.ts'
  },
  bundle: true,
  outdir: 'dist',
  format: 'iife',
  target: 'chrome120',
  sourcemap: watch ? 'inline' : 'linked',
  define: { __VERSION__: JSON.stringify(pkg.version) },
  logLevel: 'info'
};

if (watch) {
  const ctx = await esbuild.context(options);
  await ctx.watch();
  console.log('צופה בשינויים… טענו את התיקייה dist ב-chrome://extensions');
} else {
  await esbuild.build(options);
}
