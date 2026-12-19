/**
 * validate-rules.ts – checks every prediction rule file before a build (`npm run validate:rules`,
 * run by `npm run build`): the shape (src/rules/engine/schema.ts) and that each textKey exists in
 * all three language files. Exits with an error, listing every problem, if anything is wrong.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateRuleFile } from '../src/rules/engine/schema';

const dir = join(import.meta.dirname, '..', 'src', 'rules', 'predictions');
const langs = ['en', 'ta', 'tanglish'].map((l) => ({
  l,
  keys: JSON.parse(
    readFileSync(join(import.meta.dirname, '..', 'src', 'i18n', `${l}.json`), 'utf8'),
  ) as Record<string, unknown>,
}));

const errors: string[] = [];
let count = 0;
for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
  const content: unknown = JSON.parse(readFileSync(join(dir, file), 'utf8'));
  errors.push(...validateRuleFile(content, file));
  if (Array.isArray(content))
    for (const r of content as { id?: string; textKey?: string }[]) {
      count++;
      for (const { l, keys } of langs)
        if (r.textKey && !(r.textKey in keys))
          errors.push(`${file} ${r.id}: textKey "${r.textKey}" missing in ${l}.json`);
    }
}
if (errors.length) {
  console.error(`Rule validation failed (${errors.length}):\n- ${errors.join('\n- ')}`);
  process.exit(1);
}
console.log(`Rules OK: ${count} rule(s) checked.`);
