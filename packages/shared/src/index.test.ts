import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rangeFromPreset, scoreBand } from './index';

test('scoreBand thresholds', () => {
  assert.equal(scoreBand(85), 'green');
  assert.equal(scoreBand(84.9), 'amber');
  assert.equal(scoreBand(65), 'amber');
  assert.equal(scoreBand(64), 'red');
});

test('rangeFromPreset', () => {
  assert.deepEqual(rangeFromPreset('3M', new Date('2026-12-12T10:00:00Z')), {
    from: '2026-09-13',
    to: '2026-12-13',
  });
  assert.deepEqual(rangeFromPreset('1Y', new Date('2026-12-12T10:00:00Z')), {
    from: '2025-12-13',
    to: '2026-12-13',
  });
});

import { effectiveAccess } from './index';

test('effectiveAccess falls back to role defaults and accepts overrides', () => {
  assert.deepEqual(effectiveAccess({ role: 'EMPLOYEE' }), { scope: 'OWN', permissions: [] });
  assert.equal(effectiveAccess({ role: 'ADMIN' }).permissions.includes('users.manage'), true);
  assert.deepEqual(
    effectiveAccess({
      role: 'MANAGER',
      scope: 'DEPARTMENT',
      permissions: ['office.view', 'bogus'],
    }),
    {
      scope: 'DEPARTMENT',
      permissions: ['office.view'],
    },
  );
});
