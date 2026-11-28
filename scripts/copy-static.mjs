import { cp, mkdir } from 'node:fs/promises';
await mkdir('dist', { recursive: true });
for (const file of ['manifest.json', 'content.js', 'content.css', 'merge.html', 'merge.css']) {
  await cp(file, `dist/${file}`);
}
