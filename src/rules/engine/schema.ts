/**
 * schema.ts – checks that a rule file has exactly the shape in types.ts, with readable error messages.
 * Run on every rule file by the tests and by `npm run validate:rules` (part of `npm run build`),
 * so a broken rule can never reach the published site.
 */
import { ALL_PLANETS } from '../../engine/planets';
import { HOUSE_TESTS, LAGNA_TESTS, PLANET_TESTS } from './types';

const RULE_KEYS = ['id', 'topic', 'when', 'effect', 'strengthModifiers', 'source', 'reviewStatus', 'textKey'];
const REQUIRED = ['id', 'topic', 'when', 'effect', 'source', 'reviewStatus', 'textKey'];
const STATUSES = ['pending', 'reviewed', 'rejected'];
const FROMS = ['lagna', 'moon', 'venus', 'navamsa'];
const MODIFIERS = ['dignity', 'combust', 'shadbala'];

const isObj = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x);
const isInt = (x: unknown, lo: number, hi: number) =>
  Number.isInteger(x) && (x as number) >= lo && (x as number) <= hi;

/** A planet, "Lagna", or "lordOf:N" with N 1–12. */
export function isPointRef(x: unknown, allowLagna = true): boolean {
  if (typeof x !== 'string') return false;
  if (x === 'Lagna') return allowLagna;
  const m = /^lordOf:(\d+)$/.exec(x);
  if (m) return isInt(Number(m[1]), 1, 12);
  return (ALL_PLANETS as string[]).includes(x);
}

function checkNumbers(v: unknown, lo: number, hi: number): boolean {
  const list = Array.isArray(v) ? v : [v];
  return list.length > 0 && list.every((n) => isInt(n, lo, hi));
}

function checkCondition(c: unknown, path: string, errors: string[]): void {
  if (!isObj(c)) {
    errors.push(`${path}: must be an object`);
    return;
  }
  const keys = Object.keys(c);
  if ('all' in c || 'any' in c) {
    const k = 'all' in c ? 'all' : 'any';
    if (keys.length !== 1) errors.push(`${path}: "${k}" must be the only key`);
    const list = c[k];
    if (!Array.isArray(list) || list.length === 0) errors.push(`${path}.${k}: must be a non-empty list`);
    else list.forEach((x, i) => checkCondition(x, `${path}.${k}[${i}]`, errors));
    return;
  }
  if ('not' in c) {
    if (keys.length !== 1) errors.push(`${path}: "not" must be the only key`);
    checkCondition(c.not, `${path}.not`, errors);
    return;
  }
  if ('gender' in c) {
    if (keys.length !== 1 || !['male', 'female'].includes(c.gender as string))
      errors.push(`${path}: a gender test is only { "gender": "male" | "female" }`);
    return;
  }
  if ('from' in c && !FROMS.includes(c.from as string))
    errors.push(`${path}.from: must be lagna, moon, venus or navamsa`);
  if (c.from === 'navamsa' && !('inHouse' in c || 'occupiedBy' in c || 'rasi' in c))
    errors.push(`${path}.from: "navamsa" works only with inHouse, occupiedBy and rasi`);

  if ('house' in c) {
    if (!isInt(c.house, 1, 12)) errors.push(`${path}.house: must be 1–12`);
    const tests = keys.filter((k) => k !== 'house' && k !== 'from');
    if (tests.length !== 1 || !(HOUSE_TESTS as readonly string[]).includes(tests[0]))
      errors.push(`${path}: a house test needs exactly one of ${HOUSE_TESTS.join(', ')}`);
    else if (tests[0] === 'rasi') {
      if (!checkNumbers(c.rasi, 0, 11)) errors.push(`${path}.rasi: rasi numbers 0–11 (0 = Mesham)`);
    } else if (!isPointRef(c[tests[0]], false))
      errors.push(`${path}.${tests[0]}: must be a planet or "lordOf:N"`);
    return;
  }

  if (!('planet' in c)) {
    errors.push(`${path}: needs all / any / not, "planet", "house" or "gender"`);
    return;
  }
  if (!isPointRef(c.planet)) errors.push(`${path}.planet: unknown planet "${String(c.planet)}"`);
  const tests = keys.filter((k) => k !== 'planet' && k !== 'from');
  if (tests.length !== 1 || !(PLANET_TESTS as readonly string[]).includes(tests[0])) {
    errors.push(`${path}: a planet test needs exactly one of ${PLANET_TESTS.join(', ')}`);
    return;
  }
  const test = tests[0];
  const v = c[test];
  if (c.planet === 'Lagna' && !(LAGNA_TESTS as readonly string[]).includes(test))
    errors.push(`${path}: "${test}" cannot be used with the lagna`);
  switch (test) {
    case 'inHouse':
    case 'aspectsHouse':
      if (!checkNumbers(v, 1, 12)) errors.push(`${path}.${test}: house numbers 1–12`);
      break;
    case 'inRasi':
    case 'navamsaRasi':
      if (!checkNumbers(v, 0, 11)) errors.push(`${path}.${test}: rasi numbers 0–11 (0 = Mesham)`);
      break;
    case 'nakshatra':
      if (!checkNumbers(v, 0, 26)) errors.push(`${path}.${test}: nakshatra numbers 0–26 (0 = Aswini)`);
      break;
    case 'aspectedBy':
    case 'conjunct':
      if (!isPointRef(v, false)) errors.push(`${path}.${test}: must be a planet or "lordOf:N"`);
      break;
    case 'kendraFrom':
    case 'trikonaFrom':
    case 'dusthanaFrom':
      if (!isPointRef(v)) errors.push(`${path}.${test}: must be a planet, "Lagna" or "lordOf:N"`);
      break;
    case 'degreeRange':
      if (
        !Array.isArray(v) ||
        v.length !== 2 ||
        !v.every((n) => typeof n === 'number' && n >= 0 && n <= 30) ||
        v[0] >= v[1]
      )
        errors.push(`${path}.degreeRange: [from, to] within 0–30, from < to`);
      break;
    default:
      if (v !== true) errors.push(`${path}.${test}: must be true`);
  }
}

/** All problems with one rule; an empty list means the rule is valid. */
export function validateRule(rule: unknown, where = 'rule'): string[] {
  const errors: string[] = [];
  if (!isObj(rule)) return [`${where}: must be an object`];
  const at = `${where} ${typeof rule.id === 'string' ? rule.id : '(no id)'}`;
  for (const k of Object.keys(rule)) if (!RULE_KEYS.includes(k)) errors.push(`${at}: unknown key "${k}"`);
  for (const k of REQUIRED) if (!(k in rule)) errors.push(`${at}: missing "${k}"`);
  if ('id' in rule && (typeof rule.id !== 'string' || !/^[A-Za-z0-9.-]+$/.test(rule.id)))
    errors.push(`${at}: id may use letters, digits, dots and hyphens only`);
  if (
    'topic' in rule &&
    (typeof rule.topic !== 'string' || !/^[a-z][A-Za-z]*(\.[a-z][A-Za-z]*)*$/.test(rule.topic))
  )
    errors.push(`${at}: topic must be dotted camelCase, e.g. "spouse.ageGap"`);
  if ('source' in rule && (typeof rule.source !== 'string' || rule.source.trim() === ''))
    errors.push(`${at}: source must name the text (or say "to be supplied by reviewer")`);
  if ('reviewStatus' in rule && !STATUSES.includes(rule.reviewStatus as string))
    errors.push(`${at}: reviewStatus must be ${STATUSES.join(' / ')}`);
  if ('textKey' in rule && (typeof rule.textKey !== 'string' || rule.textKey === ''))
    errors.push(`${at}: textKey must be an i18n key`);
  if ('when' in rule) checkCondition(rule.when, `${at} when`, errors);
  if ('effect' in rule) {
    const e = rule.effect;
    if (!isObj(e)) errors.push(`${at}: effect must be an object`);
    else {
      if (typeof e.weight !== 'number' || !(e.weight > 0))
        errors.push(`${at}: effect.weight must be a positive number`);
      const dims = Object.keys(e).filter((k) => k !== 'weight');
      if (dims.length !== 1 || typeof e[dims[0]] !== 'string')
        errors.push(`${at}: effect needs exactly one "dimension": "value" pair besides weight`);
    }
  }
  if ('strengthModifiers' in rule) {
    const m = rule.strengthModifiers;
    if (!Array.isArray(m)) errors.push(`${at}: strengthModifiers must be a list`);
    else
      for (const s of m) {
        const text = typeof s === 'string' ? s : '';
        const cut = text.indexOf(':');
        const kind = text.slice(0, cut);
        const ref = text.slice(cut + 1);
        if (cut < 0 || !MODIFIERS.includes(kind) || !isPointRef(ref, false))
          errors.push(
            `${at}: strength modifier "${String(s)}" must be dignity|combust|shadbala:<planet or lordOf:N>`,
          );
      }
  }
  return errors;
}

/** Validate a whole rule file (a list of rules); also catches duplicate ids. */
export function validateRuleFile(content: unknown, file: string): string[] {
  if (!Array.isArray(content)) return [`${file}: must be a JSON list of rules`];
  const errors = content.flatMap((r, i) => validateRule(r, `${file}[${i}]`));
  const ids = content.map((r) => (isObj(r) ? r.id : undefined)).filter((x) => typeof x === 'string');
  for (const id of new Set(ids))
    if (ids.filter((x) => x === id).length > 1) errors.push(`${file}: duplicate id "${id}"`);
  return errors;
}
