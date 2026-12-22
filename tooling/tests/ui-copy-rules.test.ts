import { describe, expect, it } from 'vitest';
import { checkText, countWords } from '../src/ui-copy/rules.js';

const rules = (text: string) => checkText(text, 15).map((p) => p.rule);
const LONG = Array.from({ length: 16 }, () => 'word').join(' ');

describe('ui-copy rules', () => {
  it.each([
    ['dash', 'Saved — read it later', 'Saved. Read it later.'],
    ['semicolon', 'It’s saved; read it later', 'It’s saved. Read it later.'],
    ['word', 'Please try again', 'Try again'],
    ['word', 'Oops, that broke', 'That didn’t work'],
    ['word', 'Invalid address', 'Check the address'],
    ['contraction', 'This is not saved yet', 'This isn’t saved yet'],
    ['contraction', 'You are signed in', 'You’re signed in'],
    ['contraction', 'Cannot reach Gmail', 'Can’t reach Gmail'],
    ['name', 'Newsletters stay in the app', 'Newsletters stay in News reader'],
    ['period', 'Choose a sender.', 'Choose a sender'],
    ['period', 'It’s gone. Choose another', 'It’s gone. Choose another.'],
    ['standard', 'Couldn’t save the setting', 'Couldn’t save. Try again.'],
    ['standard', 'The feed couldn’t be loaded', 'Couldn’t load the feed'],
    ['standard', 'This link can’t be opened', 'Couldn’t open this link'],
    [
      'standard',
      'No internet connection',
      'You’re offline. Connect to the internet and try again.',
    ],
    ['standard', 'Gmail needs reconnecting', 'Reconnect Gmail to get new newsletters'],
    ['length', LONG, 'word word'],
  ])('%s: catches "%s" and accepts "%s"', (rule, bad, good) => {
    expect(rules(bad)).toContain(rule);
    expect(rules(good)).toEqual([]);
  });

  it('says what to do about each problem', () => {
    expect(checkText('Failed to load the feed', 15)).toEqual([
      { rule: 'standard', message: 'is a repeated message: start it with "Couldn’t load"' },
    ]);
  });
  it('leaves an app icon, an ellipsis, a colon and a quoted ending alone', () => {
    for (const t of ['Tap the app icon', 'Loading...', 'One. Two:', 'It said “no.” Then “yes.”'])
      expect(rules(t), t).toEqual([]);
  });
  it('counts a filled-in value as one word and ignores symbols', () => {
    expect(countWords('[…] new · stories')).toBe(3);
  });
});
