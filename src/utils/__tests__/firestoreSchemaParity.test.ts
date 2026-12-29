import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import { sanitiseScheduleForCloudDoc } from '../../services/storage/firestoreHelpers';
import type { ScheduleSettings } from '../../types/afl';

const ROOT = process.cwd();
const rulesSource = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8');
const typesSource = fs.readFileSync(path.join(ROOT, 'src/types/afl.ts'), 'utf8');

/**
 * Extracts top-level property names from a TypeScript interface definition.
 */
function extractInterfaceKeys(source: string, interfaceName: string): string[] {
  const startMatch = new RegExp(`export interface ${interfaceName}\\s*\\{`).exec(source);
  assert.ok(startMatch, `Could not find TypeScript interface ${interfaceName}`);
  let idx = startMatch.index + startMatch[0].length;
  let depth = 1;
  let body = '';
  while (idx < source.length && depth > 0) {
    const ch = source[idx];
    if (ch === '{') depth += 1;
    else if (ch === '}') depth -= 1;
    if (depth > 0) body += ch;
    idx += 1;
  }

  // Strip block and line comments, then collect depth-0 property declarations
  const keys: string[] = [];
  let braceDepth = 0;
  for (const rawLine of body.split('\n')) {
    const line = rawLine.replace(/\/\/.*$/, '').trim();
    if (braceDepth === 0) {
      const m = /^([a-zA-Z0-9_]+)\??\s*:/.exec(line);
      if (m) keys.push(m[1]);
    }
    for (const ch of line) {
      if (ch === '{') braceDepth += 1;
      else if (ch === '}') braceDepth -= 1;
    }
  }
  return keys;
}

/**
 * Extracts quoted keys from a `hasOnly([...])` call inside a named Firestore rule function.
 */
function extractRuleFunctionDetails(
  source: string,
  fnName: string
): { allowedKeys: string[]; maxSize: number | null; body: string } {
  const fnMatch = new RegExp(`function ${fnName}\\([^)]*\\)\\s*\\{`).exec(source);
  assert.ok(fnMatch, `Could not find Firestore rules function ${fnName}`);
  let idx = fnMatch.index + fnMatch[0].length;
  let depth = 1;
  let body = '';
  while (idx < source.length && depth > 0) {
    const ch = source[idx];
    if (ch === '{') depth += 1;
    else if (ch === '}') depth -= 1;
    if (depth > 0) body += ch;
    idx += 1;
  }

  const hasOnlyMatch = /\.keys\(\)\.hasOnly\(\[([\s\S]*?)\]\)/.exec(body);
  assert.ok(hasOnlyMatch, `Could not find keys().hasOnly([...]) inside ${fnName}`);
  const allowedKeys = Array.from(hasOnlyMatch[1].matchAll(/'([^']+)'/g)).map((m) => m[1]);
  const sizeMatch = /\.size\(\)\s*<=\s*(\d+)/.exec(body);
  return {
    allowedKeys,
    maxSize: sizeMatch ? Number(sizeMatch[1]) : null,
    body,
  };
}

describe('Firestore Security Rules ↔ TypeScript Schema Parity', () => {
  it('allows every UiLayoutSettings field in isValidUiLayoutSettings without size overflow', () => {
    const tsKeys = extractInterfaceKeys(typesSource, 'UiLayoutSettings');
    const rule = extractRuleFunctionDetails(rulesSource, 'isValidUiLayoutSettings');
    const missing = tsKeys.filter((k) => !rule.allowedKeys.includes(k));
    assert.deepEqual(
      missing,
      [],
      `UiLayoutSettings fields missing from firestore.rules isValidUiLayoutSettings: ${missing.join(', ')}`
    );
    assert.ok(
      rule.maxSize !== null && rule.maxSize >= rule.allowedKeys.length,
      `isValidUiLayoutSettings maxSize (${rule.maxSize}) is smaller than allowed key count (${rule.allowedKeys.length})`
    );
  });

  it('allows every ScheduleSettings root-doc field surviving sanitiseScheduleForCloudDoc in isValidSchedule', () => {
    const allScheduleKeys = extractInterfaceKeys(typesSource, 'ScheduleSettings');
    const syntheticFullSchedule: Record<string, unknown> = {};
    for (const k of allScheduleKeys) {
      syntheticFullSchedule[k] = true;
    }
    const cloudDocPayload = sanitiseScheduleForCloudDoc(
      syntheticFullSchedule as unknown as ScheduleSettings
    );
    const emittedKeys = Object.keys(cloudDocPayload);
    const rule = extractRuleFunctionDetails(rulesSource, 'isValidSchedule');
    const missing = emittedKeys.filter((k) => !rule.allowedKeys.includes(k));
    assert.deepEqual(
      missing,
      [],
      `Root schedule fields emitted by sanitiseScheduleForCloudDoc missing from firestore.rules isValidSchedule: ${missing.join(', ')}`
    );
    assert.ok(
      rule.maxSize !== null && rule.maxSize >= emittedKeys.length,
      `isValidSchedule maxSize (${rule.maxSize}) is smaller than emitted key count (${emittedKeys.length})`
    );
  });

  it('allows every PupilWorkSubmission field in isValidPupilSubmission without size overflow', () => {
    const tsKeys = extractInterfaceKeys(typesSource, 'PupilWorkSubmission');
    const rule = extractRuleFunctionDetails(rulesSource, 'isValidPupilSubmission');
    const missing = tsKeys.filter((k) => !rule.allowedKeys.includes(k));
    assert.deepEqual(
      missing,
      [],
      `PupilWorkSubmission fields missing from firestore.rules isValidPupilSubmission: ${missing.join(', ')}`
    );
    assert.ok(
      rule.maxSize !== null && rule.maxSize >= rule.allowedKeys.length,
      `isValidPupilSubmission maxSize (${rule.maxSize}) is smaller than allowed key count (${rule.allowedKeys.length})`
    );
  });
});
