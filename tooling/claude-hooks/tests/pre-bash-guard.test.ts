import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { handle } from '../src/pre-bash-guard.js';
import { findViolation } from '../src/shell-guard.js';

const fx = JSON.parse(
  readFileSync(resolve(import.meta.dirname, 'fixtures/commands.json'), 'utf8'),
) as { forbidden: { cmd: string; rule: string }[]; harmless: string[] };

describe('findViolation on the fixture lists', () => {
  it.each(fx.forbidden)('denies $cmd as $rule', ({ cmd, rule }) => {
    expect(findViolation(cmd)?.rule).toBe(rule);
  });
  it.each(fx.harmless)('allows %j', (cmd) => {
    expect(findViolation(cmd)).toBeNull();
  });
});

describe('pre-bash-guard handle', () => {
  it('denies a forbidden command with the reason', () => {
    const out = handle({ tool_name: 'Bash', tool_input: { command: 'gh pr review 5 --approve' } });
    const parsed = JSON.parse(out as string);
    expect(parsed.hookSpecificOutput.permissionDecision).toBe('deny');
    expect(parsed.hookSpecificOutput.permissionDecisionReason).toMatch(/never approve/);
  });
  it('asks before a merge, because permission cannot be checked by a hook', () => {
    const out = handle({ tool_name: 'Bash', tool_input: { command: 'gh pr merge 5' } });
    const parsed = JSON.parse(out as string);
    expect(parsed.hookSpecificOutput.permissionDecision).toBe('ask');
    expect(parsed.hookSpecificOutput.permissionDecisionReason).toMatch(/names this pull request/);
  });
  it('allows a harmless command', () => {
    expect(handle({ tool_input: { command: 'git status' } })).toBeUndefined();
  });
  it('allows input without a command', () => {
    expect(handle({})).toBeUndefined();
    expect(handle({ tool_input: { command: 5 } })).toBeUndefined();
    expect(handle({ tool_input: 'x' })).toBeUndefined();
  });
});
