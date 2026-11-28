import { cp, mkdir } from 'node:fs/promises';
await mkdir('dist',{recursive:true});
for (const file of ['manifest.json','popup.html','styles.css','content.js']) await cp(file,`dist/${file}`);
