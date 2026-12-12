import express from 'express';
import { readDb, writeDb, resetDb } from '../db.js';
import {
  generateMonthlyRoster,
  validateRoster,
  recommendBackups,
  getDaysInMonth,
} from '../engine/scheduler.js';

const router = express.Router();

function nextId(prefix, list) {
  let max = 0;
  for (const item of list) {
    const m = String(item.id || '').match(/(\d+)$/);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `${prefix}-${max + 1}`;
}

function revalidateSavedRosters(db) {
  if (!db.rosters) return;
  for (const ym of Object.keys(db.rosters)) {
    const r = db.rosters[ym];
    if (!r?.entries) continue;
    const validation = validateRoster(db, ym, r.entries);
    r.conflicts = validation.conflicts;
    r.coverageSummary = validation.coverageSummary;
    r.meta = {
      ...r.meta,
      healthScore: validation.healthScore,
      stats: validation.stats,
    };
  }
}

function ensureRoster(db, yearMonth) {
  if (!db.rosters) db.rosters = {};
  if (!db.rosters[yearMonth]) {
    db.rosters[yearMonth] = generateMonthlyRoster(db, yearMonth);
    writeDb(db);
  }
  return db.rosters[yearMonth];
}

// Full state
router.get('/state', (req, res) => {
  const db = readDb();
  res.json({
    processes: db.processes,
    pods: db.pods,
    employees: db.employees,
    brands: db.brands,
    assignments: db.assignments,
    publicHolidays: db.publicHolidays,
    leaves: db.leaves,
  });
});

// Generic CRUD factory
function registerCrud(pathName, collectionKey, prefix) {
  router.post(`/${pathName}`, (req, res) => {
    const db = readDb();
    const list = db[collectionKey] || [];
    const item = { ...req.body, id: req.body.id || nextId(prefix, list) };
    list.push(item);
    db[collectionKey] = list;
    revalidateSavedRosters(db);
    writeDb(db);
    res.status(201).json(item);
  });

  router.put(`/${pathName}/:id`, (req, res) => {
    const db = readDb();
    const list = db[collectionKey] || [];
    const idx = list.findIndex((x) => x.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Not found' });
    list[idx] = { ...list[idx], ...req.body, id: req.params.id };
    revalidateSavedRosters(db);
    writeDb(db);
    res.json(list[idx]);
  });

  router.delete(`/${pathName}/:id`, (req, res) => {
    const db = readDb();
    const list = db[collectionKey] || [];
    db[collectionKey] = list.filter((x) => x.id !== req.params.id);
    if (collectionKey === 'employees') {
      db.assignments = (db.assignments || []).filter((a) => a.employeeId !== req.params.id);
      db.leaves = (db.leaves || []).filter((l) => l.employeeId !== req.params.id);
    }
    if (collectionKey === 'brands') {
      db.assignments = (db.assignments || []).filter((a) => a.brandId !== req.params.id);
    }
    revalidateSavedRosters(db);
    writeDb(db);
    res.json({ ok: true });
  });
}

registerCrud('employees', 'employees', 'emp');
registerCrud('brands', 'brands', 'brand');
registerCrud('pods', 'pods', 'pod');
registerCrud('assignments', 'assignments', 'asg');
registerCrud('holidays', 'publicHolidays', 'hol');
registerCrud('leaves', 'leaves', 'leave');

// Get or auto-generate roster
router.get('/roster/:yearMonth', (req, res) => {
  const db = readDb();
  const roster = ensureRoster(db, req.params.yearMonth);
  res.json(roster);
});

// Generate / Regenerate roster
router.post('/roster/:yearMonth/generate', (req, res) => {
  const db = readDb();
  const preserveManual = Boolean(req.body?.preserveManual);
  const roster = generateMonthlyRoster(db, req.params.yearMonth, { preserveManual });
  if (!db.rosters) db.rosters = {};
  db.rosters[req.params.yearMonth] = roster;
  writeDb(db);
  res.json(roster);
});

// Live cell edit (manual override or backup assignment)
router.patch('/roster/:yearMonth/cell', (req, res) => {
  const { yearMonth } = req.params;
  const { employeeId, date, status, backupForBrandId, backupProcessCodes, note } = req.body;
  const db = readDb();
  const roster = ensureRoster(db, yearMonth);

  if (!roster.entries[employeeId]?.[date]) {
    return res.status(404).json({ error: 'Employee or date not found in roster' });
  }

  const prevHard = roster.conflicts.filter((c) => c.severity === 'HARD').length;

  roster.entries[employeeId][date] = {
    status,
    backupForBrandId: status === 'BACKUP_COVER' ? backupForBrandId || null : null,
    backupProcessCodes: status === 'BACKUP_COVER' ? backupProcessCodes || [] : [],
    isManualOverride: true,
    note: note ?? (status === 'BACKUP_COVER' ? 'Backup cover assigned' : 'Manual override'),
  };

  const validation = validateRoster(db, yearMonth, roster.entries);
  roster.conflicts = validation.conflicts;
  roster.coverageSummary = validation.coverageSummary;
  roster.meta = {
    ...roster.meta,
    healthScore: validation.healthScore,
    stats: validation.stats,
  };
  writeDb(db);

  res.json({
    roster,
    diff: {
      previousHardConflicts: prevHard,
      currentHardConflicts: validation.stats.hardCount,
    },
  });
});

// Post-generation leave/unavailability simulation
router.post('/roster/:yearMonth/simulate-leave', (req, res) => {
  const { yearMonth } = req.params;
  const { employeeId, dates, type = 'PLANNED_LEAVE', reason = 'Urgent unavailability' } = req.body;
  if (!employeeId || !Array.isArray(dates) || dates.length === 0) {
    return res.status(400).json({ error: 'employeeId and dates[] are required' });
  }

  const db = readDb();
  const roster = ensureRoster(db, yearMonth);
  const beforeHardIds = new Set(roster.conflicts.filter((c) => c.severity === 'HARD').map((c) => c.id));
  const beforeStats = { ...roster.meta.stats };

  for (const date of dates) {
    if (!date.startsWith(yearMonth)) continue;
    // Add to leaves collection if not already present
    const exists = (db.leaves || []).some((l) => l.employeeId === employeeId && l.date === date);
    if (!exists) {
      db.leaves.push({
        id: nextId('leave', db.leaves || []),
        employeeId,
        date,
        type,
        reason,
      });
    }
    if (roster.entries[employeeId]?.[date]) {
      roster.entries[employeeId][date] = {
        status: type === 'COMP_OFF' ? 'COMP_OFF' : 'PLANNED_LEAVE',
        backupForBrandId: null,
        backupProcessCodes: [],
        isManualOverride: true,
        note: reason,
      };
    }
  }

  const validation = validateRoster(db, yearMonth, roster.entries);
  roster.conflicts = validation.conflicts;
  roster.coverageSummary = validation.coverageSummary;
  roster.meta = {
    ...roster.meta,
    healthScore: validation.healthScore,
    stats: validation.stats,
  };
  writeDb(db);

  const newlyCreatedConflicts = validation.conflicts.filter(
    (c) => c.severity === 'HARD' && !beforeHardIds.has(c.id)
  );

  // Attach backup recommendations for each newly created conflict
  const recommendations = newlyCreatedConflicts.map((c) => ({
    conflictId: c.id,
    brandId: c.brandId,
    brandName: c.brandName,
    processCode: c.processCode,
    date: c.date,
    candidates: recommendBackups(db, yearMonth, roster.entries, {
      brandId: c.brandId,
      processCode: c.processCode === 'MULTI' ? 'CS' : c.processCode,
      date: c.date,
    }),
  }));

  res.json({
    roster,
    impactReport: {
      before: beforeStats,
      after: validation.stats,
      newlyCreatedConflicts,
      coveredByTeammates: newlyCreatedConflicts.length === 0,
      recommendations,
    },
  });
});

// Backup recommendations
router.get('/roster/:yearMonth/backups', (req, res) => {
  const { yearMonth } = req.params;
  const { brandId, processCode, date } = req.query;
  const db = readDb();
  const roster = ensureRoster(db, yearMonth);
  const candidates = recommendBackups(db, yearMonth, roster.entries, {
    brandId,
    processCode,
    date,
  });
  res.json({ candidates });
});

// Export CSV
router.get('/roster/:yearMonth/export-csv', (req, res) => {
  const { yearMonth } = req.params;
  const db = readDb();
  const roster = ensureRoster(db, yearMonth);
  const days = getDaysInMonth(yearMonth);
  const podMap = new Map(db.pods.map((p) => [p.id, p.name]));

  const header = ['Employee ID', 'Name', 'Role', 'Pod', ...days.map((d) => d.dateISO)];
  const rows = [header.join(',')];

  for (const emp of db.employees) {
    if (emp.isActive === false) continue;
    const row = [
      emp.id,
      `"${emp.name}"`,
      `"${emp.role}"`,
      `"${podMap.get(emp.podId) || emp.podId}"`,
      ...days.map((d) => {
        const cell = roster.entries[emp.id]?.[d.dateISO];
        if (!cell) return '';
        if (cell.status === 'BACKUP_COVER') return `BACKUP(${cell.backupForBrandId || ''})`;
        return cell.status;
      }),
    ];
    rows.push(row.join(','));
  }

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="roster-${yearMonth}.csv"`);
  res.send(rows.join('\n'));
});

// Reset demo data
router.post('/reset', (req, res) => {
  const db = resetDb();
  res.json({ ok: true, counts: { employees: db.employees.length, brands: db.brands.length } });
});

export default router;
