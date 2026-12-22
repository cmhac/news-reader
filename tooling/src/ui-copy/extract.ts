import ts from 'typescript';

/** One piece of text a person can see or hear. Values filled in at run time read as `[…]`. */
export interface Line {
  file: string;
  line: number;
  text: string;
}
export type Kind = 'tsx' | 'html' | 'manifest' | 'sql' | 'python';

export const SLOT = '[…]';
const ENTITIES: Record<string, string> = {
  '&apos;': '’',
  '&rsquo;': '’',
  '&#39;': '’',
  '&amp;': '&',
  '&nbsp;': ' ',
  '&quot;': '"',
};
const decode = (s: string) => s.replace(/&(?:apos|rsquo|#39|amp|nbsp|quot);/g, (m) => ENTITIES[m]!);
export const squash = (s: string) => decode(s).replace(/\s+/g, ' ').trim();
const lineAt = (source: string, index: number) => source.slice(0, index).split('\n').length;
const hasWord = (s: string) => /\p{L}{2,}/u.test(s.replaceAll(SLOT, ''));

/** JSX attributes that never hold text for people. */
const CODE_ATTRIBUTES =
  /^(className|class|id|key|role|type|href|to|src|rel|target|d|viewBox|style|points|transform|allow|sandbox|sizes|autoComplete|inputMode|method|htmlFor|data-.+|aria-(labelledby|describedby|controls|live|hidden|haspopup|current|modal|expanded|pressed))$/;
/** Calls and errors whose strings go to logs, the browser or the database, not to a person. */
const CODE_CALLS =
  /(^|\.)(log|warn|error|debug|info|querySelector|querySelectorAll|closest|matches|select|rpc|from|eq|order|getItem|setItem|removeItem|matchMedia|addEventListener|createElement|setAttribute|getAttribute|test|exec|replace|replaceAll|split|join|includes|startsWith|endsWith|append|set|get|has|describe|it)$/;

/** True for a plain string that reads like words for a person rather than a code value. */
export function readsLikeText(s: string): boolean {
  const words = s.replaceAll(SLOT, 'x').split(' ').filter(Boolean);
  if (!hasWord(s) || /^\/|^[\w-]+(\/[\w.-]+)+$|^https?:|[{}<>=]|::|\bvar\(|\d(px|rem|ms)\b/.test(s))
    return false;
  if (/^\p{Lu}/u.test(s)) return words.length > 1 || /^\p{Lu}\p{Ll}+[.…]?$/u.test(s);
  if (s.startsWith(SLOT)) return words.length > 1 && /(^| )\p{L}{2,}/u.test(s);
  return words.length >= 4 && !/[_:;#]|--/.test(s);
}

function fromTs(file: string, source: string): Line[] {
  const kind = file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, kind);
  const out: Line[] = [];
  const add = (node: ts.Node, raw: string) => {
    // Emails are built as HTML in strings: each piece between tags is its own line.
    for (const part of /<\/?[a-z]/i.test(raw) ? raw.split(/<[^>]*>/) : [raw]) {
      const text = squash(part);
      if (hasWord(text))
        out.push({
          file,
          line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1,
          text,
        });
    }
  };
  const isPlus = (n: ts.Node): n is ts.BinaryExpression =>
    ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.PlusToken;
  const flat = (n: ts.Node): string => {
    if (ts.isJsxText(n)) return n.text;
    if (ts.isStringLiteralLike(n)) return n.text;
    if (ts.isTemplateExpression(n))
      return n.head.text + n.templateSpans.map((s) => SLOT + s.literal.text).join('');
    if (ts.isJsxExpression(n)) {
      const e = n.expression;
      return e && (ts.isStringLiteralLike(e) || ts.isTemplateExpression(e))
        ? flat(e)
        : e
          ? SLOT
          : '';
    }
    if (ts.isJsxElement(n) || ts.isJsxFragment(n)) return n.children.map(flat).join('');
    if (ts.isJsxSelfClosingElement(n)) return ' ';
    if (isPlus(n)) return flat(n.left) + flat(n.right);
    return SLOT;
  };
  /** Whether a string sits where only code reads it. */
  const inCode = (n: ts.Node): boolean => {
    const p = n.parent;
    if (ts.isJsxAttribute(p)) {
      const name = p.name.getText(sf);
      // `name` is a form field on <input>, but often the visible label on a component.
      if (name === 'name') return /^\p{Ll}/u.test(p.parent.parent.tagName.getText(sf));
      return CODE_ATTRIBUTES.test(name);
    }
    if (ts.isJsxExpression(p) || ts.isConditionalExpression(p) || isPlus(p)) return inCode(p);
    if (ts.isNewExpression(p)) return p.expression.getText(sf) === 'Error';
    if (ts.isCallExpression(p)) return CODE_CALLS.test(p.expression.getText(sf));
    if (ts.isPropertyAssignment(p)) return p.name === n || CODE_ATTRIBUTES.test(p.name.getText(sf));
    if (ts.isBinaryExpression(p)) {
      const op = p.operatorToken.kind;
      if (op === ts.SyntaxKind.EqualsToken)
        return /className$|\.(src|href)$/.test(p.left.getText(sf));
      return op !== ts.SyntaxKind.QuestionQuestionToken && op !== ts.SyntaxKind.BarBarToken;
    }
    return ts.isLiteralTypeNode(p) || ts.isCaseClause(p) || ts.isElementAccessExpression(p);
  };
  const visit = (n: ts.Node, covered: boolean): void => {
    if (ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) return;
    if (ts.isJsxElement(n) || ts.isJsxFragment(n)) {
      if (!covered && n.children.some((c) => ts.isJsxText(c) && hasWord(squash(c.text)))) {
        add(n, flat(n));
        covered = true;
      }
    } else if (ts.isStringLiteralLike(n) || ts.isTemplateExpression(n) || isPlus(n)) {
      const text = squash(flat(n));
      const attribute = ts.isJsxAttribute(n.parent) && /^\P{Ll}| /u.test(text);
      const html = /<(p|h1|a|td)\b/.test(text);
      if (!covered && !inCode(n) && (attribute || html || readsLikeText(text))) add(n, flat(n));
      if (isPlus(n)) return;
    }
    // Text a JSX expression holds directly is already part of its element; anything deeper is not.
    const e = ts.isJsxExpression(n) ? n.expression : undefined;
    const direct = e !== undefined && (ts.isStringLiteralLike(e) || ts.isTemplateExpression(e));
    const next = ts.isJsxExpression(n) || ts.isJsxAttribute(n) ? covered && direct : covered;
    ts.forEachChild(n, (c) => visit(c, next));
  };
  visit(sf, false);
  return out;
}

function fromHtml(file: string, source: string): Line[] {
  const out: Line[] = [];
  const blank = (m: string) => m.replace(/[^\n]/g, ' ');
  const clean = source
    .replace(/<!--[\s\S]*?-->|<(style|script)\b[\s\S]*?<\/\1>/g, blank)
    .replace(/\{\{[^}]*\}\}/g, SLOT);
  for (const m of clean.matchAll(/<meta\s[^>]*?name="description"[^>]*?content="([^"]*)"/g))
    out.push({ file, line: lineAt(clean, m.index), text: squash(m[1]!) });
  // Inline tags stay inside their sentence; block tags end it.
  const flat = clean.replace(/<\/?(a|b|strong|em|span)\b[^>]*>/g, blank);
  for (const m of flat.matchAll(/(?<=^|>)[^<>]+/g)) {
    const text = squash(m[0]);
    if (hasWord(text)) out.push({ file, line: lineAt(flat, m.index + m[0].search(/\S/)), text });
  }
  return out;
}

function fromManifest(file: string, source: string): Line[] {
  const doc = JSON.parse(source) as Record<string, unknown>;
  return ['name', 'short_name', 'description']
    .filter((k) => typeof doc[k] === 'string')
    .map((k) => ({
      file,
      line: lineAt(source, source.indexOf(`"${k}"`)),
      text: squash(doc[k] as string),
    }));
}

/** Messages a migration raises; the app shows them. Very short ones are internal codes. */
function fromSql(file: string, source: string): Line[] {
  return [...source.matchAll(/raise\s+exception\s+'((?:[^']|'')*)'/gi)]
    .map((m) => ({
      file,
      line: lineAt(source, m.index),
      text: squash(m[1]!.replaceAll("''", '’').replaceAll('%', SLOT)),
    }))
    .filter((l) => l.text.split(' ').length > 4 && !l.text.includes('_'));
}

/** Quoted Python strings that read like text; docstrings and logs are left out. */
function fromPython(file: string, source: string): Line[] {
  const blank = (m: string) => m.replace(/[^\n]/g, ' ');
  const code = source.replace(/"""[\s\S]*?"""/g, blank).replace(/^\s*(#|log\.|raise ).*$/gm, blank);
  return [...code.matchAll(/(["'])((?:(?!\1)[^\\\n]|\\.)*)\1/g)]
    .map((m) => ({
      file,
      line: lineAt(code, m.index),
      text: squash(m[2]!.replace(/<[^>]*>/g, ' ').replace(/\{[^{}]*\}/g, SLOT)),
    }))
    .filter((l) => readsLikeText(l.text));
}

const READERS: Record<Kind, (file: string, source: string) => Line[]> = {
  tsx: fromTs,
  html: fromHtml,
  manifest: fromManifest,
  sql: fromSql,
  python: fromPython,
};

export const extract = (kind: Kind, file: string, source: string): Line[] =>
  READERS[kind](file, source);
