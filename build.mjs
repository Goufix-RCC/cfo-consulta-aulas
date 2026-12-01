import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import CleanCSS from 'clean-css';
import { minify } from 'terser';

const assetBaseUrl = (process.env.ASSET_BASE_URL || 'https://cfo-system.goufix.dev').replace(/\/+$/, '');
const [javascript, stylesheet, template] = await Promise.all([
  readFile(new URL('./app.js', import.meta.url), 'utf8'),
  readFile(new URL('./styles.css', import.meta.url), 'utf8'),
  readFile(new URL('./index.html', import.meta.url), 'utf8'),
]);

const script = await minify(javascript, { module: true, compress: true, mangle: true });
const styles = new CleanCSS().minify(stylesheet);

if (styles.errors.length > 0) {
  throw new Error(styles.errors.join('\n'));
}

const html = template
  .replace('href="./styles.css"', `href="${assetBaseUrl}/styles.min.css"`)
  .replace('src="./app.js"', `src="${assetBaseUrl}/app.min.js"`);
const outputDirectory = new URL('./dist/', import.meta.url);

await rm(outputDirectory, { recursive: true, force: true });
await mkdir(outputDirectory, { recursive: true });
await Promise.all([
  writeFile(new URL('app.min.js', outputDirectory), script.code),
  writeFile(new URL('styles.min.css', outputDirectory), styles.styles),
  writeFile(new URL('index.html', outputDirectory), html),
  copyFile(new URL('./app.js', import.meta.url), new URL('app.js', outputDirectory)),
  copyFile(new URL('./styles.css', import.meta.url), new URL('styles.css', outputDirectory)),
  copyFile(new URL('./_headers', import.meta.url), new URL('_headers', outputDirectory)),
]);

console.log(`Assets gerados em dist/ (HTML apontando para ${assetBaseUrl}).`);
