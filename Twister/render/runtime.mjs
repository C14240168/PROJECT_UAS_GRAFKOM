// Node.js membaca nama modul yang sama dengan import map di index.html.
import fs from 'node:fs';

const index = new URL('../index.html', import.meta.url);
const html = fs.readFileSync(index, 'utf8');
const { imports } = JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]);

export async function resolve(specifier, context, nextResolve) {
  if (Object.hasOwn(imports, specifier)) {
    return { url: new URL(imports[specifier], index).href, shortCircuit: true };
  }
  return nextResolve(specifier, context);
}
