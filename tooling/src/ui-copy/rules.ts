import { SLOT } from './extract.js';

export interface Problem {
  rule: string;
  message: string;
}

/** Repeated events have one wording: text about the event must start the standard way. */
const STANDARD: { about: RegExp; start: string }[] = [
  {
    about: /^(couldn[’']t|could not|can[’']t|cannot|failed to|unable to) save\b|\bnot saved\b/i,
    start: 'Couldn’t save. Try again.',
  },
  {
    about:
      /\b(did not|didn[’']t|could not|couldn[’']t|can[’']t|cannot|failed to|unable to) (be )?load(ed)?\b/i,
    start: 'Couldn’t load ',
  },
  {
    about:
      /\b(could not|couldn[’']t|can[’']t|cannot|failed to|unable to) (open|share) (this|the) link\b|\blink (cannot|can[’']t|could not) be opened\b/i,
    start: 'Couldn’t ',
  },
  {
    about: /^(you are|you[’']re) offline\b|^no (internet )?connection\b/i,
    start: 'You’re offline.',
  },
  {
    about: /\b(google stopped|gmail needs reconnecting)\b/i,
    start: 'Reconnect Gmail to ',
  },
];

const FULL =
  /\b(?:(?:do|does|did|is|are|was|were|has|have|had|could|would|should|will) not|can ?not|you are)\b/i;
const WORDS =
  /\b(please|sorry|oops|whoops|invalid|successfully|simply|seamless(?:ly)?|effortless(?:ly)?|in order to)\b/i;

export const countWords = (s: string): number =>
  s
    .replaceAll(SLOT, ' x ')
    .split(/\s+/)
    .filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

/** The rules a machine can judge. The rest is the ui-copy skill's job. */
export function checkText(text: string, maxWords: number): Problem[] {
  const out: Problem[] = [];
  const add = (rule: string, message: string) => out.push({ rule, message });
  if (text.includes('—')) add('dash', 'has an em dash: use two sentences or a comma');
  if (text.includes(';')) add('semicolon', 'has a semicolon: use two sentences');
  const word = WORDS.exec(text);
  if (word) add('word', `says "${word[0]}": leave it out`);
  const full = FULL.exec(text);
  if (full) add('contraction', `says "${full[0]}": use a contraction`);
  if (/\bthe app\b(?! icon)/i.test(text)) add('name', 'says "the app": say "News reader"');
  const several = /[.?!]\s+\S/.test(text);
  if (!several && /[^.]\.$/.test(text)) add('period', 'is one sentence: drop the final period');
  if (several && !/[.?!…:]["”]?$/.test(text))
    add('period', 'has several sentences: end the last one with a period');
  for (const s of STANDARD)
    if (s.about.test(text) && !text.startsWith(s.start))
      add('standard', `is a repeated message: start it with "${s.start.trim()}"`);
  const words = countWords(text);
  if (words > maxWords) add('length', `has ${words} words: the most is ${maxWords}`);
  return out;
}
