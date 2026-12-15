import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { releaseProblems, releaseSettings } from '../scripts/check-release-env.mjs';

const complete = {
  EXPO_PUBLIC_FIREBASE_API_KEY: 'key',
  EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: 'wellspring.firebaseapp.com',
  EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'wellspring',
  EXPO_PUBLIC_FIREBASE_APP_ID: '1:2:ios:3',
  EXPO_PUBLIC_SUPPORT_EMAIL: 'help@example.com',
};

test('a release build needs the Firebase settings and a support address', () => {
  assert.deepEqual(releaseProblems(complete), []);
  const { EXPO_PUBLIC_SUPPORT_EMAIL: _, ...noSupport } = complete;
  assert.match(releaseProblems(noSupport).join(' '), /EXPO_PUBLIC_SUPPORT_EMAIL is missing/);
  assert.match(releaseProblems({ ...complete, EXPO_PUBLIC_SUPPORT_EMAIL: 'nobody' }).join(' '), /doesn’t look like an email/);
  assert.equal(releaseProblems({}).length, 5);
});

test('release settings come from .env files in Expo’s order, then the environment', () => {
  const dir = mkdtempSync(join(tmpdir(), 'release-env-'));
  writeFileSync(join(dir, '.env'), 'EXPO_PUBLIC_FIREBASE_PROJECT_ID=from-env\nEXPO_PUBLIC_SUPPORT_EMAIL="a@b.co"\n# comment\n');
  writeFileSync(join(dir, '.env.production'), 'EXPO_PUBLIC_FIREBASE_PROJECT_ID=from-production\n');
  const values = releaseSettings(dir, { EXPO_PUBLIC_FIREBASE_APP_ID: 'from-shell' });
  assert.equal(values.EXPO_PUBLIC_FIREBASE_PROJECT_ID, 'from-production');
  assert.equal(values.EXPO_PUBLIC_SUPPORT_EMAIL, 'a@b.co');
  assert.equal(values.EXPO_PUBLIC_FIREBASE_APP_ID, 'from-shell');
});
