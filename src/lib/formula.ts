import type { CellStyle, SpreadsheetSheet } from '../types';

export class FormulaError {
  constructor(public code: string) {}
  toString() { return this.code; }
}
export type Scalar = number | string | boolean | FormulaError;
type Matrix = Scalar[][];
type Result = Scalar | Matrix;

const ERR = {
  div: () => new FormulaError('#DIV/0!'),
  value: () => new FormulaError('#VALUE!'),
  ref: () => new FormulaError('#REF!'),
  name: () => new FormulaError('#NAME?'),
  na: () => new FormulaError('#N/A'),
  num: () => new FormulaError('#NUM!'),
  circ: () => new FormulaError('#CIRC!'),
};

export const isError = (v: unknown): v is FormulaError => v instanceof FormulaError;

export function colName(index: number): string {
  let result = '';
  let value = index + 1;
  while (value > 0) { const rem = (value - 1) % 26; result = String.fromCharCode(65 + rem) + result; value = Math.floor((value - 1) / 26); }
  return result;
}
export function colIndex(name: string): number {
  let result = 0;
  for (const ch of name.toUpperCase()) result = result * 26 + ch.charCodeAt(0) - 64;
  return result - 1;
}
export const cellKey = (row: number, col: number) => `${row}:${col}`;
export const cellLabel = (row: number, col: number) => `${colName(col)}${row + 1}`;
export function parseCellLabel(label: string): { row: number; col: number } | null {
  const m = label.trim().toUpperCase().match(/^\$?([A-Z]{1,3})\$?(\d+)$/);
  return m ? { row: Number(m[2]) - 1, col: colIndex(m[1]) } : null;
}

/* ----------------------------- Tokenizer ----------------------------- */
type Token =
  | { t: 'num'; v: number } | { t: 'str'; v: string } | { t: 'ident'; v: string }
  | { t: 'ref'; sheet: string | null; row: number; col: number }
  | { t: 'op'; v: string } | { t: 'paren'; v: '(' | ')' } | { t: 'comma' } | { t: 'colon' };

function tokenize(src: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  let pendingSheet: string | null = null;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (ch === '"') {
      let s = ''; i++;
      while (i < src.length) { if (src[i] === '"' && src[i + 1] === '"') { s += '"'; i += 2; } else if (src[i] === '"') break; else s += src[i++]; }
      if (src[i] !== '"') throw ERR.value();
      i++; tokens.push({ t: 'str', v: s }); continue;
    }
    if (ch === "'") {
      const end = src.indexOf("'!", i + 1);
      if (end < 0) throw ERR.ref();
      pendingSheet = src.slice(i + 1, end); i = end + 2; continue;
    }
    const num = src.slice(i).match(/^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i);
    if (num && !/[A-Z$]/i.test(src[i - 1] ?? '')) { tokens.push({ t: 'num', v: Number(num[0]) }); i += num[0].length; continue; }
    const word = src.slice(i).match(/^[A-Za-z_$][A-Za-z0-9_.$]*/);
    if (word) {
      const w = word[0];
      if (src[i + w.length] === '!') { pendingSheet = w; i += w.length + 1; continue; }
      const ref = w.match(/^\$?([A-Za-z]{1,3})\$?(\d+)$/);
      if (ref && src[i + w.length] !== '(') {
        tokens.push({ t: 'ref', sheet: pendingSheet, row: Number(ref[2]) - 1, col: colIndex(ref[1]) });
        pendingSheet = null; i += w.length; continue;
      }
      tokens.push({ t: 'ident', v: w.toUpperCase() }); i += w.length; continue;
    }
    const two = src.slice(i, i + 2);
    if (two === '<=' || two === '>=' || two === '<>') { tokens.push({ t: 'op', v: two }); i += 2; continue; }
    if ('+-*/^&=<>%'.includes(ch)) { tokens.push({ t: 'op', v: ch }); i++; continue; }
    if (ch === '(' || ch === ')') { tokens.push({ t: 'paren', v: ch }); i++; continue; }
    if (ch === ',' || ch === ';') { tokens.push({ t: 'comma' }); i++; continue; }
    if (ch === ':') { tokens.push({ t: 'colon' }); i++; continue; }
    throw ERR.value();
  }
  return tokens;
}

/* ------------------------------ Parser ------------------------------ */
type Node =
  | { k: 'lit'; v: Scalar }
  | { k: 'ref'; sheet: string | null; row: number; col: number }
  | { k: 'range'; sheet: string | null; r1: number; c1: number; r2: number; c2: number }
  | { k: 'fn'; name: string; args: Node[] }
  | { k: 'bin'; op: string; l: Node; r: Node }
  | { k: 'neg'; e: Node }
  | { k: 'pct'; e: Node };

function parse(tokens: Token[]): Node {
  let pos = 0;
  const peek = () => tokens[pos];
  const isOp = (...ops: string[]) => { const t = peek(); return t?.t === 'op' && ops.includes(t.v); };
  const binary = (next: () => Node, ops: string[]) => () => {
    let left = next();
    while (isOp(...ops)) { const op = (tokens[pos++] as { v: string }).v; left = { k: 'bin', op, l: left, r: next() }; }
    return left;
  };
  const primary = (): Node => {
    const t = tokens[pos++];
    if (!t) throw ERR.value();
    if (t.t === 'num') return { k: 'lit', v: t.v };
    if (t.t === 'str') return { k: 'lit', v: t.v };
    if (t.t === 'ref') {
      if (peek()?.t === 'colon') {
        pos++;
        const end = tokens[pos++];
        if (end?.t !== 'ref') throw ERR.ref();
        return { k: 'range', sheet: t.sheet, r1: Math.min(t.row, end.row), c1: Math.min(t.col, end.col), r2: Math.max(t.row, end.row), c2: Math.max(t.col, end.col) };
      }
      return { k: 'ref', sheet: t.sheet, row: t.row, col: t.col };
    }
    if (t.t === 'ident') {
      if (peek()?.t === 'paren' && (peek() as { v: string }).v === '(') {
        pos++;
        const args: Node[] = [];
        if (!(peek()?.t === 'paren' && (peek() as { v: string }).v === ')')) {
          for (;;) {
            if (peek()?.t === 'comma') args.push({ k: 'lit', v: '' }); else args.push(comparison());
            if (peek()?.t === 'comma') { pos++; continue; }
            break;
          }
        }
        const close = tokens[pos++];
        if (close?.t !== 'paren' || close.v !== ')') throw ERR.value();
        return { k: 'fn', name: t.v, args };
      }
      if (t.v === 'TRUE') return { k: 'lit', v: true };
      if (t.v === 'FALSE') return { k: 'lit', v: false };
      throw ERR.name();
    }
    if (t.t === 'paren' && t.v === '(') {
      const e = comparison();
      const close = tokens[pos++];
      if (close?.t !== 'paren' || close.v !== ')') throw ERR.value();
      return e;
    }
    throw ERR.value();
  };
  const postfix = (): Node => { let e = primary(); while (isOp('%')) { pos++; e = { k: 'pct', e }; } return e; };
  const unary = (): Node => {
    if (isOp('-')) { pos++; return { k: 'neg', e: unary() }; }
    if (isOp('+')) { pos++; return unary(); }
    return postfix();
  };
  const power = binary(unary, ['^']);
  const mul = binary(power, ['*', '/']);
  const add = binary(mul, ['+', '-']);
  const concat = binary(add, ['&']);
  const comparison = binary(concat, ['=', '<>', '<', '>', '<=', '>=']);
  const tree = comparison();
  if (pos < tokens.length) throw ERR.value();
  return tree;
}

/* ----------------------------- Coercion ----------------------------- */
export function toNumber(v: Scalar): number | FormulaError {
  if (isError(v)) return v;
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (v.trim() === '') return 0;
  const n = Number(v.replace(/,/g, ''));
  return Number.isFinite(n) ? n : ERR.value();
}
const toText = (v: Scalar): string => (typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : typeof v === 'number' ? String(Number(v.toPrecision(15))) : String(v));
const toBool = (v: Scalar): boolean | FormulaError => {
  if (isError(v)) return v;
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v !== 0;
  if (v.toUpperCase() === 'TRUE') return true;
  if (v.toUpperCase() === 'FALSE' || v === '') return false;
  return ERR.value();
};
const scalar = (r: Result): Scalar => (Array.isArray(r) ? (r[0]?.[0] ?? '') : r);
const flat = (args: Result[]): Scalar[] => args.flatMap(a => (Array.isArray(a) ? a.flat() : [a]));

/** Numbers from ranges ignore text/blank cells (Excel semantics); direct args are coerced. */
function numbers(args: Result[]): number[] | FormulaError {
  const out: number[] = [];
  for (const a of args) {
    if (Array.isArray(a)) {
      for (const v of a.flat()) { if (isError(v)) return v; if (typeof v === 'number') out.push(v); }
    } else {
      const n = toNumber(a);
      if (isError(n)) return n;
      out.push(n);
    }
  }
  return out;
}

function matchesCriteria(value: Scalar, criteria: Scalar): boolean {
  const c = toText(criteria);
  const m = c.match(/^(<=|>=|<>|=|<|>)?(.*)$/)!;
  const op = m[1] ?? '=';
  const target = m[2];
  const tn = Number(target);
  const vn = typeof value === 'number' ? value : Number(value);
  if (target !== '' && Number.isFinite(tn) && Number.isFinite(vn) && value !== '') {
    switch (op) { case '<': return vn < tn; case '>': return vn > tn; case '<=': return vn <= tn; case '>=': return vn >= tn; case '<>': return vn !== tn; default: return vn === tn; }
  }
  const text = toText(value).toLowerCase();
  const pattern = new RegExp(`^${target.toLowerCase().replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')}$`);
  if (op === '<>') return !pattern.test(text);
  if (op === '=') return pattern.test(text);
  return op === '<' ? text < target.toLowerCase() : op === '>' ? text > target.toLowerCase() : op === '<=' ? text <= target.toLowerCase() : text >= target.toLowerCase();
}

function compare(a: Scalar, b: Scalar): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  if (a === '' && typeof b === 'number') return -b;
  if (b === '' && typeof a === 'number') return a;
  const as = toText(a).toLowerCase();
  const bs = toText(b).toLowerCase();
  return as < bs ? -1 : as > bs ? 1 : 0;
}

/* ------------------------------ Dates ------------------------------- */
const EPOCH = Date.UTC(1899, 11, 30);
export const dateToSerial = (d: Date) => (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - EPOCH) / 86400000 + (d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds()) / 86400;
export const serialToDate = (n: number) => new Date(EPOCH + Math.round(n * 86400000));

/* ---------------------------- Functions ----------------------------- */
type Fn = (args: Result[]) => Result;
const num1 = (args: Result[], f: (n: number, ...rest: number[]) => number): Scalar => {
  const ns: number[] = [];
  for (const a of args) { const n = toNumber(scalar(a)); if (isError(n)) return n; ns.push(n); }
  const r = f(ns[0] ?? 0, ...ns.slice(1));
  return Number.isFinite(r) ? r : ERR.num();
};
const text1 = (args: Result[], f: (s: string, ...rest: Scalar[]) => Scalar): Scalar => {
  const first = scalar(args[0] ?? '');
  if (isError(first)) return first;
  return f(toText(first), ...args.slice(1).map(scalar));
};
const agg = (f: (ns: number[]) => Scalar) => (args: Result[]): Scalar => { const ns = numbers(args); return isError(ns) ? ns : f(ns); };
const roundTo = (n: number, d: number, mode: 'round' | 'up' | 'down') => {
  const p = 10 ** d;
  const x = n * p;
  const r = mode === 'round' ? Math.round(Math.abs(x) + 1e-9) * Math.sign(x) : mode === 'up' ? Math.ceil(Math.abs(x) - 1e-9) * Math.sign(x) : Math.floor(Math.abs(x) + 1e-9) * Math.sign(x);
  return r / p;
};
const asMatrix = (r: Result): Matrix => (Array.isArray(r) ? r : [[r]]);

function conditional(args: Result[], mode: 'sum' | 'count' | 'avg'): Scalar {
  const range = asMatrix(args[0] ?? '');
  const criteria = scalar(args[1] ?? '');
  const target = args[2] !== undefined ? asMatrix(args[2]) : range;
  let total = 0; let count = 0;
  range.forEach((row, r) => row.forEach((v, c) => {
    if (!matchesCriteria(v, criteria)) return;
    count++;
    const t = target[r]?.[c];
    if (typeof t === 'number') total += t;
  }));
  if (mode === 'count') return count;
  if (mode === 'sum') return total;
  return count ? total / count : ERR.div();
}

const FUNCTIONS: Record<string, Fn> = {
  SUM: agg(ns => ns.reduce((a, b) => a + b, 0)),
  AVERAGE: agg(ns => (ns.length ? ns.reduce((a, b) => a + b, 0) / ns.length : ERR.div())),
  MIN: agg(ns => (ns.length ? Math.min(...ns) : 0)),
  MAX: agg(ns => (ns.length ? Math.max(...ns) : 0)),
  PRODUCT: agg(ns => ns.reduce((a, b) => a * b, 1)),
  MEDIAN: agg(ns => { if (!ns.length) return ERR.num(); const s = [...ns].sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }),
  STDEV: agg(ns => { if (ns.length < 2) return ERR.div(); const m = ns.reduce((a, b) => a + b, 0) / ns.length; return Math.sqrt(ns.reduce((a, b) => a + (b - m) ** 2, 0) / (ns.length - 1)); }),
  VAR: agg(ns => { if (ns.length < 2) return ERR.div(); const m = ns.reduce((a, b) => a + b, 0) / ns.length; return ns.reduce((a, b) => a + (b - m) ** 2, 0) / (ns.length - 1); }),
  MODE: agg(ns => { const counts = new Map<number, number>(); ns.forEach(n => counts.set(n, (counts.get(n) ?? 0) + 1)); let best: number | null = null; let bestCount = 1; counts.forEach((c, n) => { if (c > bestCount) { best = n; bestCount = c; } }); return best ?? ERR.na(); }),
  LARGE: args => { const ns = numbers([args[0] ?? '']); const k = toNumber(scalar(args[1] ?? 1)); if (isError(ns)) return ns; if (isError(k)) return k; const s = [...ns].sort((a, b) => b - a); return s[k - 1] ?? ERR.num(); },
  SMALL: args => { const ns = numbers([args[0] ?? '']); const k = toNumber(scalar(args[1] ?? 1)); if (isError(ns)) return ns; if (isError(k)) return k; const s = [...ns].sort((a, b) => a - b); return s[k - 1] ?? ERR.num(); },
  COUNT: args => flat(args).filter(v => typeof v === 'number').length,
  COUNTA: args => flat(args).filter(v => v !== '').length,
  COUNTBLANK: args => flat(args).filter(v => v === '').length,
  SUMIF: args => conditional(args, 'sum'),
  COUNTIF: args => conditional(args, 'count'),
  AVERAGEIF: args => conditional(args, 'avg'),
  SUMPRODUCT: args => { const ms = args.map(asMatrix); let total = 0; ms[0]?.forEach((row, r) => row.forEach((_, c) => { let p = 1; for (const m of ms) { const v = m[r]?.[c]; p *= typeof v === 'number' ? v : 0; } total += p; })); return total; },
  ROUND: args => num1(args, (n, d = 0) => roundTo(n, d, 'round')),
  ROUNDUP: args => num1(args, (n, d = 0) => roundTo(n, d, 'up')),
  ROUNDDOWN: args => num1(args, (n, d = 0) => roundTo(n, d, 'down')),
  INT: args => num1(args, Math.floor),
  TRUNC: args => num1(args, (n, d = 0) => roundTo(n, d, 'down')),
  ABS: args => num1(args, Math.abs),
  SQRT: args => num1(args, n => (n < 0 ? NaN : Math.sqrt(n))),
  POWER: args => num1(args, (a, b = 1) => a ** b),
  EXP: args => num1(args, Math.exp),
  LN: args => num1(args, n => (n <= 0 ? NaN : Math.log(n))),
  LOG10: args => num1(args, n => (n <= 0 ? NaN : Math.log10(n))),
  LOG: args => num1(args, (n, b = 10) => (n <= 0 ? NaN : Math.log(n) / Math.log(b))),
  MOD: args => (toNumber(scalar(args[1] ?? 0)) === 0 ? ERR.div() : num1(args, (a, b) => a - b * Math.floor(a / b))),
  CEILING: args => num1(args, (n, s = 1) => Math.ceil(n / s) * s),
  FLOOR: args => num1(args, (n, s = 1) => Math.floor(n / s) * s),
  SIGN: args => num1(args, Math.sign),
  PI: () => Math.PI,
  RAND: () => Math.random(),
  RANDBETWEEN: args => num1(args, (a, b) => Math.floor(Math.random() * (b - a + 1)) + a),
  AND: args => { for (const v of flat(args)) { const b = toBool(v); if (isError(b)) return b; if (!b) return false; } return true; },
  OR: args => { for (const v of flat(args)) { const b = toBool(v); if (isError(b)) return b; if (b) return true; } return false; },
  XOR: args => { let c = 0; for (const v of flat(args)) { const b = toBool(v); if (isError(b)) return b; if (b) c++; } return c % 2 === 1; },
  NOT: args => { const b = toBool(scalar(args[0] ?? false)); return isError(b) ? b : !b; },
  ISBLANK: args => scalar(args[0] ?? '') === '',
  ISNUMBER: args => typeof scalar(args[0] ?? '') === 'number',
  ISTEXT: args => { const v = scalar(args[0] ?? ''); return typeof v === 'string' && v !== ''; },
  ISERROR: args => isError(scalar(args[0] ?? '')),
  CONCAT: args => { const vs = flat(args); const e = vs.find(isError); return e ?? vs.map(toText).join(''); },
  CONCATENATE: args => { const vs = flat(args); const e = vs.find(isError); return e ?? vs.map(toText).join(''); },
  TEXTJOIN: args => { const d = toText(scalar(args[0] ?? '')); const skip = toBool(scalar(args[1] ?? true)); const vs = flat(args.slice(2)); return vs.filter(v => !(skip === true && v === '')).map(toText).join(d); },
  LEN: args => text1(args, s => s.length),
  UPPER: args => text1(args, s => s.toUpperCase()),
  LOWER: args => text1(args, s => s.toLowerCase()),
  PROPER: args => text1(args, s => s.toLowerCase().replace(/(^|[^a-z])([a-z])/g, (_, a, b) => a + b.toUpperCase())),
  TRIM: args => text1(args, s => s.trim().replace(/\s+/g, ' ')),
  LEFT: args => text1(args, (s, n = 1) => s.slice(0, Number(n))),
  RIGHT: args => text1(args, (s, n = 1) => (Number(n) ? s.slice(-Number(n)) : '')),
  MID: args => text1(args, (s, start = 1, n = 0) => s.substr(Number(start) - 1, Number(n))),
  REPT: args => text1(args, (s, n = 1) => s.repeat(Math.max(0, Number(n)))),
  SUBSTITUTE: args => text1(args, (s, from = '', to = '') => (toText(from) ? s.split(toText(from)).join(toText(to)) : s)),
  FIND: args => { const needle = toText(scalar(args[0] ?? '')); const hay = toText(scalar(args[1] ?? '')); const i = hay.indexOf(needle); return i < 0 ? ERR.value() : i + 1; },
  SEARCH: args => { const needle = toText(scalar(args[0] ?? '')).toLowerCase(); const hay = toText(scalar(args[1] ?? '')).toLowerCase(); const i = hay.indexOf(needle); return i < 0 ? ERR.value() : i + 1; },
  VALUE: args => toNumber(scalar(args[0] ?? '')),
  TEXT: args => { const v = scalar(args[0] ?? ''); const f = toText(scalar(args[1] ?? '')); const n = toNumber(v); if (isError(n)) return toText(v); const dec = (f.split('.')[1] ?? '').replace(/[^0#]/g, '').length; return f.includes('%') ? `${(n * 100).toFixed(dec)}%` : n.toLocaleString(undefined, { minimumFractionDigits: dec, maximumFractionDigits: dec }); },
  TODAY: () => Math.floor(dateToSerial(new Date())),
  NOW: () => dateToSerial(new Date()),
  DATE: args => num1(args, (y, m = 1, d = 1) => (Date.UTC(y, m - 1, d) - EPOCH) / 86400000),
  YEAR: args => num1(args, n => serialToDate(n).getUTCFullYear()),
  MONTH: args => num1(args, n => serialToDate(n).getUTCMonth() + 1),
  DAY: args => num1(args, n => serialToDate(n).getUTCDate()),
  WEEKDAY: args => num1(args, n => serialToDate(n).getUTCDay() + 1),
  DAYS: args => num1(args, (end, start = 0) => Math.floor(end) - Math.floor(start)),
  VLOOKUP: args => lookup(args, 'v'),
  HLOOKUP: args => lookup(args, 'h'),
  XLOOKUP: args => {
    const needle = scalar(args[0] ?? '');
    const keys = asMatrix(args[1] ?? '').flat();
    const vals = asMatrix(args[2] ?? '').flat();
    const i = keys.findIndex(k => compare(k, needle) === 0);
    return i < 0 ? (args[3] !== undefined ? scalar(args[3]) : ERR.na()) : vals[i] ?? ERR.na();
  },
  INDEX: args => { const m = asMatrix(args[0] ?? ''); const r = toNumber(scalar(args[1] ?? 1)); const c = toNumber(scalar(args[2] ?? 1)); if (isError(r)) return r; if (isError(c)) return c; return m[(r || 1) - 1]?.[(c || 1) - 1] ?? ERR.ref(); },
  MATCH: args => {
    const needle = scalar(args[0] ?? '');
    const list = asMatrix(args[1] ?? '').flat();
    const type = toNumber(scalar(args[2] ?? 1));
    if (type === 0) { const i = list.findIndex(v => matchesCriteria(v, needle)); return i < 0 ? ERR.na() : i + 1; }
    let found = -1;
    list.forEach((v, i) => { if (v !== '' && (type === -1 ? compare(v, needle) >= 0 : compare(v, needle) <= 0)) found = i; });
    return found < 0 ? ERR.na() : found + 1;
  },
  ROWS: args => asMatrix(args[0] ?? '').length,
  COLUMNS: args => asMatrix(args[0] ?? '')[0]?.length ?? 0,
  PMT: args => num1(args, (rate, nper, pv, fv = 0, type = 0) => (rate === 0 ? -(pv + fv) / nper : -(rate * (pv * (1 + rate) ** nper + fv)) / ((1 + rate * type) * ((1 + rate) ** nper - 1)))),
};

function lookup(args: Result[], dir: 'v' | 'h'): Scalar {
  const needle = scalar(args[0] ?? '');
  let table = asMatrix(args[1] ?? '');
  if (dir === 'h') table = table[0]?.map((_, c) => table.map(row => row[c])) ?? [];
  const index = toNumber(scalar(args[2] ?? 1));
  if (isError(index)) return index;
  const approximate = args[3] === undefined ? true : toBool(scalar(args[3])) === true;
  if (index < 1 || index > (table[0]?.length ?? 0)) return ERR.ref();
  let row = -1;
  if (approximate) table.forEach((r, i) => { if (r[0] !== '' && compare(r[0], needle) <= 0) row = i; });
  else row = table.findIndex(r => matchesCriteria(r[0], needle));
  return row < 0 ? ERR.na() : table[row][index - 1];
}

export const FUNCTION_NAMES = Object.keys(FUNCTIONS).concat(['IF', 'IFS', 'IFERROR', 'IFNA', 'SWITCH', 'CHOOSE']).sort();

/* ----------------------------- Evaluator ----------------------------- */
export interface EvalContext {
  cell(sheet: string | null, row: number, col: number): Scalar;
}

function binaryOp(op: string, a: Scalar, b: Scalar): Scalar {
  if (isError(a)) return a;
  if (isError(b)) return b;
  if (op === '&') return toText(a) + toText(b);
  if (['=', '<>', '<', '>', '<=', '>='].includes(op)) {
    const c = typeof a === 'boolean' || typeof b === 'boolean' ? (a === b ? 0 : 1) : compare(a, b);
    switch (op) { case '=': return c === 0; case '<>': return c !== 0; case '<': return c < 0; case '>': return c > 0; case '<=': return c <= 0; default: return c >= 0; }
  }
  const x = toNumber(a); const y = toNumber(b);
  if (isError(x)) return x;
  if (isError(y)) return y;
  switch (op) {
    case '+': return x + y;
    case '-': return x - y;
    case '*': return x * y;
    case '/': return y === 0 ? ERR.div() : x / y;
    case '^': { const r = x ** y; return Number.isFinite(r) ? r : ERR.num(); }
  }
  return ERR.value();
}

function evalNode(node: Node, ctx: EvalContext): Result {
  switch (node.k) {
    case 'lit': return node.v;
    case 'ref': return ctx.cell(node.sheet, node.row, node.col);
    case 'range': {
      if ((node.r2 - node.r1 + 1) * (node.c2 - node.c1 + 1) > 200000) return ERR.ref();
      const m: Matrix = [];
      for (let r = node.r1; r <= node.r2; r++) { const row: Scalar[] = []; for (let c = node.c1; c <= node.c2; c++) row.push(ctx.cell(node.sheet, r, c)); m.push(row); }
      return m;
    }
    case 'neg': { const n = toNumber(scalar(evalNode(node.e, ctx))); return isError(n) ? n : -n; }
    case 'pct': { const n = toNumber(scalar(evalNode(node.e, ctx))); return isError(n) ? n : n / 100; }
    case 'bin': return binaryOp(node.op, scalar(evalNode(node.l, ctx)), scalar(evalNode(node.r, ctx)));
    case 'fn': {
      const { name, args } = node;
      // Lazily evaluated control-flow functions.
      if (name === 'IF') {
        const cond = toBool(scalar(evalNode(args[0] ?? { k: 'lit', v: false }, ctx)));
        if (isError(cond)) return cond;
        const branch = cond ? args[1] : args[2];
        return branch ? evalNode(branch, ctx) : cond;
      }
      if (name === 'IFS') {
        for (let i = 0; i + 1 < args.length; i += 2) { const c = toBool(scalar(evalNode(args[i], ctx))); if (isError(c)) return c; if (c) return evalNode(args[i + 1], ctx); }
        return ERR.na();
      }
      if (name === 'IFERROR' || name === 'IFNA') {
        const v = scalar(evalNode(args[0], ctx));
        return isError(v) && (name === 'IFERROR' || v.code === '#N/A') ? evalNode(args[1] ?? { k: 'lit', v: '' }, ctx) : v;
      }
      if (name === 'CHOOSE') {
        const i = toNumber(scalar(evalNode(args[0], ctx)));
        if (isError(i)) return i;
        return args[i] ? evalNode(args[i], ctx) : ERR.value();
      }
      if (name === 'SWITCH') {
        const v = scalar(evalNode(args[0], ctx));
        for (let i = 1; i + 1 < args.length; i += 2) if (compare(scalar(evalNode(args[i], ctx)), v) === 0) return evalNode(args[i + 1], ctx);
        return args.length % 2 === 0 ? evalNode(args[args.length - 1], ctx) : ERR.na();
      }
      const fn = FUNCTIONS[name];
      if (!fn) return ERR.name();
      return fn(args.map(a => evalNode(a, ctx)));
    }
  }
}

const parseCache = new Map<string, Node | FormulaError>();
export function evaluateFormula(formula: string, ctx: EvalContext): Scalar {
  const src = formula.replace(/^=/, '');
  let tree = parseCache.get(src);
  if (!tree) {
    try { tree = parse(tokenize(src)); } catch (e) { tree = e instanceof FormulaError ? e : ERR.value(); }
    if (parseCache.size > 5000) parseCache.clear();
    parseCache.set(src, tree);
  }
  if (tree instanceof FormulaError) return tree;
  try { return scalar(evalNode(tree, ctx)); } catch (e) { return e instanceof FormulaError ? e : ERR.value(); }
}

export function rawToScalar(raw: string): Scalar {
  if (raw === '') return '';
  const t = raw.trim();
  if (/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t)) return Number(t);
  if (/^[-+]?\d+(\.\d+)?%$/.test(t)) return Number(t.slice(0, -1)) / 100;
  if (/^TRUE$/i.test(t)) return true;
  if (/^FALSE$/i.test(t)) return false;
  return raw;
}

/** Workbook calculator with memoization and circular-reference detection. */
export function createCalculator(sheets: SpreadsheetSheet[]) {
  const byName = new Map(sheets.map(s => [s.name.toLowerCase(), s]));
  const memo = new Map<string, Scalar>();
  const visiting = new Set<string>();
  const value = (sheet: SpreadsheetSheet, row: number, col: number): Scalar => {
    const key = `${sheet.id}|${row}:${col}`;
    const cached = memo.get(key);
    if (cached !== undefined) return cached;
    const cell = sheet.data[cellKey(row, col)];
    if (!cell) return '';
    if (!cell.formula) { const v = rawToScalar(cell.value); memo.set(key, v); return v; }
    if (visiting.has(key)) return ERR.circ();
    visiting.add(key);
    const ctx: EvalContext = {
      cell: (name, r, c) => {
        const target = name ? byName.get(name.toLowerCase()) : sheet;
        if (!target) return ERR.ref();
        return value(target, r, c);
      },
    };
    const result = evaluateFormula(cell.formula, ctx);
    visiting.delete(key);
    memo.set(key, result);
    return result;
  };
  return { value };
}

/* ---------------------------- Formatting ---------------------------- */
export function formatValue(v: Scalar, style?: CellStyle, currency = 'USD'): string {
  if (isError(v)) return v.code;
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  if (typeof v === 'string') return v;
  const fmt = style?.fmt ?? 'general';
  const d = style?.decimals;
  switch (fmt) {
    case 'number': return v.toLocaleString(undefined, { minimumFractionDigits: d ?? 2, maximumFractionDigits: d ?? 2 });
    case 'currency': return v.toLocaleString(undefined, { style: 'currency', currency, minimumFractionDigits: d ?? 2, maximumFractionDigits: d ?? 2 });
    case 'percent': return `${(v * 100).toLocaleString(undefined, { minimumFractionDigits: d ?? 0, maximumFractionDigits: d ?? 0 })}%`;
    case 'date': return serialToDate(v).toLocaleDateString(undefined, { timeZone: 'UTC', year: 'numeric', month: 'short', day: 'numeric' });
    default:
      if (d !== undefined) return v.toFixed(d);
      return String(Number(v.toPrecision(12)));
  }
}

/** Shift A1 references in a formula after inserting/deleting rows or columns. */
export function shiftFormula(formula: string, axis: 'row' | 'col', at: number, delta: number): string {
  return formula.replace(/("(?:[^"]|"")*")|(?<![A-Za-z0-9_$.])(\b[A-Za-z_][A-Za-z0-9_]*!|'[^']+'!)?(\$?)([A-Z]{1,3})(\$?)(\d+)(?![A-Za-z0-9_(])/g, (match, str, sheet, d1, col, d2, row) => {
    if (str) return str;
    if (sheet) return match;
    let r = Number(row) - 1;
    let c = colIndex(col);
    const idx = axis === 'row' ? r : c;
    if (delta < 0 && idx >= at && idx < at - delta) return '#REF!';
    if (idx >= at) { if (axis === 'row') r += delta; else c += delta; }
    return `${d1}${colName(c)}${d2}${r + 1}`;
  });
}
