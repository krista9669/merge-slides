import { mkdir, copyFile } from 'node:fs/promises';
await mkdir('dist', { recursive: true });
for (const file of ['manifest.json', 'popup.html', 'styles.css', 'content.js']) {
  await copyFile(file, `dist/${file}`);
}
console.log('Extension built in dist/');
