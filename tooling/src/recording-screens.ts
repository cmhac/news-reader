import picomatch from 'picomatch';
import { changedAgainstBase, mergeBase } from './changed-files.js';
import { frontendFiles, hashOwnChanges } from './qa-report.js';
import type { ScopeConfig } from './scopes.js';

const NOT_A_SCREEN = picomatch(
  [
    '**/tests/**',
    '**/__tests__/**',
    '**/fixtures/**',
    '**/*.test.{ts,tsx}',
    '**/*.spec.{ts,tsx}',
    '**/*.md',
  ],
  { dot: true },
);

/** The frontend files that can alter what a screen shows: not tests, fixtures or documents. */
export const screenFiles = (files: string[], cfg: ScopeConfig): string[] =>
  frontendFiles(files, cfg).filter((f) => !NOT_A_SCREEN(f));

/**
 * The branch's own screen changes. A recording holds this value, and stays current while it is
 * the same: merging main, or changing only tests, documents or tooling, leaves it alone (spec 129).
 */
export const screensHash = (cfg: ScopeConfig, root = '.'): string =>
  hashOwnChanges(screenFiles(changedAgainstBase(root), cfg), mergeBase(root), root);
