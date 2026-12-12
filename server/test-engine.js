import assert from 'node:assert/strict';
import { createSeedData } from './seed.js';
import { generateMonthlyRoster, validateRoster, recommendBackups } from './engine/scheduler.js';

const db = createSeedData();
const now = new Date();
const yearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

// 1. Seed invariants
assert(db.employees.length >= 30, `Expected >=30 employees, got ${db.employees.length}`);
assert.equal(db.brands.length, 20, 'Expected 20 brands');
assert.equal(db.pods.length, 4, 'Expected 4 pods');

const multiBrandEmpCount = new Set(
  db.assignments
    .filter((a, _, arr) => arr.filter((x) => x.employeeId === a.employeeId).length >= 2)
    .map((a) => a.employeeId)
).size;
assert(multiBrandEmpCount >= 2, `Expected >=2 multi-brand employees, got ${multiBrandEmpCount}`);

// 2. Generate monthly roster
const roster = generateMonthlyRoster(db, yearMonth);
assert(Object.keys(roster.entries).length === db.employees.length, 'Roster entries missing employees');
assert(roster.meta.stats.totalRequiredSlots > 0, 'Expected positive required coverage slots');

// 3. Single-resource 365-day gaps must be detected as HARD conflicts
const hardConflicts = roster.conflicts.filter((c) => c.severity === 'HARD');
assert(hardConflicts.length > 0, 'Expected HARD conflicts for 365-day single-resource weekly offs & leaves');

// 4. Backup recommender + resolution
const gap = hardConflicts.find((c) => c.code === 'NO_COVERAGE' && c.processCode !== 'MULTI');
assert(gap, 'Expected at least one NO_COVERAGE gap');

const candidates = recommendBackups(db, yearMonth, roster.entries, {
  brandId: gap.brandId,
  processCode: gap.processCode,
  date: gap.date,
});
assert(candidates.length > 0, 'Expected backup candidates for gap');

// Assign top backup and re-validate
const top = candidates[0];
roster.entries[top.employeeId][gap.date] = {
  status: 'BACKUP_COVER',
  backupForBrandId: gap.brandId,
  backupProcessCodes: [gap.processCode],
  isManualOverride: true,
  note: 'Test backup resolution',
};
const after = validateRoster(db, yearMonth, roster.entries);
const stillExists = after.conflicts.some((c) => c.id === gap.id);
assert(!stillExists, `Expected gap ${gap.id} to be resolved after assigning ${top.name}`);

// 5. Simulated leave on multi-brand employee on a weekday triggers MULTI_BRAND_RIPPLE
const holidaysSet = new Set(db.publicHolidays.map((h) => h.date));
const testDate = Object.keys(roster.entries['emp-4']).find((d) => {
  const dow = new Date(`${d}T12:00:00`).getDay();
  return dow >= 1 && dow <= 5 && !holidaysSet.has(d);
});
roster.entries['emp-4'][testDate] = {
  status: 'PLANNED_LEAVE',
  backupForBrandId: null,
  backupProcessCodes: [],
  isManualOverride: true,
  note: 'Simulated ripple leave',
};
const rippleCheck = validateRoster(db, yearMonth, roster.entries);
const hasRipple = rippleCheck.conflicts.some(
  (c) => c.code === 'MULTI_BRAND_RIPPLE' && c.date === testDate && c.affectedEmployeeIds.includes('emp-4')
);
assert(hasRipple, 'Expected MULTI_BRAND_RIPPLE conflict for emp-4');

console.log(
  `Engine smoke test PASSED (${yearMonth}): ${db.employees.length} staff, ${db.brands.length} brands, coverage ${roster.meta.stats.coveragePct}%, initial hard conflicts=${hardConflicts.length}, backup resolved=${top.name}`
);
