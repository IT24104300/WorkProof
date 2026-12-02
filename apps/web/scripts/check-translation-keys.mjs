/**
 * Checks that every t('key') in the web app points to one string, not a group of
 * strings, in messages/en.json. Catches the "INSUFFICIENT_PATH" mistake (a key used
 * both as a label and as a group) before it reaches the browser.
 *
 *   node apps/web/scripts/check-translation-keys.mjs
 *
 * Only literal keys are checked; keys built at runtime (t(`status.${x}`)) are not.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const messages = JSON.parse(readFileSync(join(root, 'messages', 'en.json'), 'utf8'));

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* files(p);
    else if (p.endsWith('.tsx') || p.endsWith('.ts')) yield p;
  }
}

const lookup = (path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), messages);
const problems = [];

for (const file of files(join(root, 'src'))) {
  const src = readFileSync(file, 'utf8');
  const bindings = [
    ...src.matchAll(
      /(?:const|let)\s+(\w+)\s*=\s*(?:await\s+)?(?:useTranslations|getTranslations)\('([\w.]+)'\)/g,
    ),
  ];
  // Several components in one file often each have their own `t`: a call belongs
  // to the nearest binding of that name before it.
  for (const [i, m] of bindings.entries()) {
    const [, name, ns] = m;
    const next = bindings.slice(i + 1).find((b) => b[1] === name);
    const scope = src.slice(m.index, next ? next.index : src.length);
    const call = new RegExp(`\\b${name}(?:\\.rich)?\\('([\\w.]+)'`, 'g');
    for (const [, key] of scope.matchAll(call)) {
      const value = lookup(`${ns}.${key}`);
      if (typeof value !== 'string') {
        problems.push(
          `${file.slice(root.length + 1)}: ${ns}.${key} is ${value === undefined ? 'missing' : 'a group, not a string'}`,
        );
      }
    }
  }
}

if (problems.length) {
  console.error(`Translation key problems:\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.warn('All literal translation keys point to strings.');
