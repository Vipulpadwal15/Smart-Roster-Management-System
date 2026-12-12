export function getDaysInMonth(yearMonth) {
  const [yStr, mStr] = yearMonth.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const daysCount = new Date(year, month, 0).getDate();
  const days = [];
  for (let d = 1; d <= daysCount; d++) {
    const dt = new Date(year, month - 1, d, 12, 0, 0);
    const dayOfWeek = dt.getDay(); // 0=Sun..6=Sat
    const dateISO = `${yearMonth}-${String(d).padStart(2, '0')}`;
    days.push({
      dateISO,
      dayOfMonth: d,
      dayOfWeek,
      isSunday: dayOfWeek === 0,
      isWeekend: dayOfWeek === 0 || dayOfWeek === 6,
    });
  }
  return days;
}

export function isProcessOperating(brand, proc, dateISO, dayOfWeek, holidaysSet) {
  const rule = proc.operatingRuleOverride || brand.defaultOperatingRule;
  const isHol = holidaysSet.has(dateISO);
  const isSun = dayOfWeek === 0;
  if (rule === '365_DAYS') return true;
  if (rule === 'DAILY_EXCEPT_HOLIDAYS') return !isHol;
  if (rule === 'NO_SUNDAYS_AND_HOLIDAYS') return !isSun && !isHol;
  return !isSun && !isHol;
}

export function getMinStaffRequired(brand, proc, dateISO, dayOfWeek, holidaysSet) {
  if (!isProcessOperating(brand, proc, dateISO, dayOfWeek, holidaysSet)) return 0;
  if (holidaysSet.has(dateISO)) return proc.minStaffHoliday || proc.minStaffWeekday || 1;
  if (dayOfWeek === 0 || dayOfWeek === 6) return proc.minStaffWeekend || proc.minStaffWeekday || 1;
  return proc.minStaffWeekday ?? 1;
}

function buildAssignmentIndex(assignments, brands) {
  const brandMap = new Map(brands.map((b) => [b.id, b]));
  const byEmp = new Map();
  const byBrandProc = new Map();

  for (const asg of assignments) {
    if (!byEmp.has(asg.employeeId)) byEmp.set(asg.employeeId, []);
    byEmp.get(asg.employeeId).push(asg);

    const brand = brandMap.get(asg.brandId);
    if (!brand) continue;
    for (const pCode of asg.processCodes || []) {
      const key = `${asg.brandId}::${pCode}`;
      if (!byBrandProc.has(key)) byBrandProc.set(key, new Set());
      byBrandProc.get(key).add(asg.employeeId);
    }
  }
  return { brandMap, byEmp, byBrandProc };
}

function getWeekBuckets(days) {
  const buckets = [];
  let current = [];
  for (const day of days) {
    // Monday-Sunday (ISO) week bucketing: start a new week on Monday (dayOfWeek === 1)
    if (day.dayOfWeek === 1 && current.length > 0) {
      buckets.push(current);
      current = [];
    }
    current.push(day);
  }
  if (current.length > 0) buckets.push(current);
  return buckets;
}

export function generateMonthlyRoster(db, yearMonth, options = {}) {
  const { preserveManual = false } = options;
  const days = getDaysInMonth(yearMonth);
  const holidaysSet = new Set((db.publicHolidays || []).map((h) => h.date));
  const activeEmployees = (db.employees || []).filter((e) => e.isActive !== false);
  const { brandMap, byEmp, byBrandProc } = buildAssignmentIndex(db.assignments || [], db.brands || []);

  const existingEntries = db.rosters?.[yearMonth]?.entries || {};
  const entries = {};

  // Initialize grid
  for (const emp of activeEmployees) {
    entries[emp.id] = {};
    for (const day of days) {
      const prev = existingEntries[emp.id]?.[day.dateISO];
      if (preserveManual && prev?.isManualOverride) {
        entries[emp.id][day.dateISO] = { ...prev };
      } else {
        entries[emp.id][day.dateISO] = {
          status: 'WORKING',
          backupForBrandId: null,
          backupProcessCodes: [],
          isManualOverride: false,
          note: '',
        };
      }
    }
  }

  // 1. Hard Locks First: PLANNED_LEAVE & COMP_OFF
  for (const lv of db.leaves || []) {
    if (!lv.date?.startsWith(yearMonth)) continue;
    if (!entries[lv.employeeId]?.[lv.date]) continue;
    if (preserveManual && entries[lv.employeeId][lv.date].isManualOverride) continue;
    entries[lv.employeeId][lv.date] = {
      status: lv.type === 'COMP_OFF' ? 'COMP_OFF' : 'PLANNED_LEAVE',
      backupForBrandId: null,
      backupProcessCodes: [],
      isManualOverride: false,
      note: lv.reason || lv.type,
    };
  }

  // 2. Applicable Public Holidays
  for (const emp of activeEmployees) {
    const empAsgs = byEmp.get(emp.id) || [];
    for (const day of days) {
      if (!holidaysSet.has(day.dateISO)) continue;
      const cell = entries[emp.id][day.dateISO];
      if (cell.isManualOverride || cell.status === 'PLANNED_LEAVE' || cell.status === 'COMP_OFF') continue;

      let anyOperating = false;
      for (const asg of empAsgs) {
        const brand = brandMap.get(asg.brandId);
        if (!brand) continue;
        for (const pCode of asg.processCodes || []) {
          const proc = (brand.processes || []).find((p) => p.processCode === pCode);
          if (proc && getMinStaffRequired(brand, proc, day.dateISO, day.dayOfWeek, holidaysSet) > 0) {
            anyOperating = true;
            break;
          }
        }
        if (anyOperating) break;
      }

      if (!anyOperating) {
        cell.status = 'PUBLIC_HOLIDAY';
        const hol = (db.publicHolidays || []).find((h) => h.date === day.dateISO);
        cell.note = hol ? hol.name : 'Public Holiday';
      } else {
        cell.note = 'Holiday shift (Comp-Off eligible)';
      }
    }
  }

  // 3. Smart Weekly-Off Allocation (Hard Constraints > Soft Preferences)
  const weekBuckets = getWeekBuckets(days);
  const sundayOffCount = new Map(activeEmployees.map((e) => [e.id, 0]));

  for (let wIdx = 0; wIdx < weekBuckets.length; wIdx++) {
    const week = weekBuckets[wIdx];
    const isPartialEnd = wIdx === weekBuckets.length - 1 && week.length <= 4;
    if (week.length < 4 && !isPartialEnd) continue;

    for (const emp of activeEmployees) {
      const offTarget = emp.weeklyOffCount ?? 1;
      if (offTarget <= 0) continue;

      // For a trailing partial week (<=4 days), only assign an off if skipping it would exceed 6 consecutive working days
      if (isPartialEnd) {
        const firstDayIdx = days.findIndex((d) => d.dateISO === week[0].dateISO);
        let streakBefore = 0;
        for (let i = firstDayIdx - 1; i >= 0; i--) {
          const st = entries[emp.id][days[i].dateISO]?.status;
          if (st === 'WORKING' || st === 'BACKUP_COVER') streakBefore++;
          else break;
        }
        if (streakBefore + week.length <= 6) continue;
      }

      // Skip if already has a WEEKLY_OFF in this week (e.g. manual override)
      const existingOffs = week.filter((d) => entries[emp.id][d.dateISO].status === 'WEEKLY_OFF').length;
      if (existingOffs >= offTarget) continue;

      const empAsgs = byEmp.get(emp.id) || [];
      const candidates = week.filter((d) => {
        const st = entries[emp.id][d.dateISO].status;
        return st === 'WORKING' && !entries[emp.id][d.dateISO].isManualOverride;
      });

      if (candidates.length === 0) continue;

      let bestDay = null;
      let bestScore = -Infinity;

      for (const day of candidates) {
        let operatingCount = 0;
        let breakingCount = 0;

        for (const asg of empAsgs) {
          const brand = brandMap.get(asg.brandId);
          if (!brand) continue;
          for (const pCode of asg.processCodes || []) {
            const proc = (brand.processes || []).find((p) => p.processCode === pCode);
            if (!proc) continue;
            const req = getMinStaffRequired(brand, proc, day.dateISO, day.dayOfWeek, holidaysSet);
            if (req <= 0) continue;
            operatingCount++;

            const assignedSet = byBrandProc.get(`${brand.id}::${pCode}`) || new Set();
            let otherWorking = 0;
            for (const otherId of assignedSet) {
              if (otherId === emp.id) continue;
              if (entries[otherId]?.[day.dateISO]?.status === 'WORKING') {
                otherWorking++;
              }
            }
            if (otherWorking < req) {
              breakingCount++;
            }
          }
        }

        // Strict priority: 0 coverage gaps > minimum breakingCount > zero-impact day > preferredOffDay > Sunday fairness
        let score = -breakingCount * 10000;
        if (operatingCount === 0) score += 1000;
        if (day.dayOfWeek === emp.preferredOffDay) score += 100;
        if (day.isSunday) score += 20 - (sundayOffCount.get(emp.id) || 0) * 5;

        if (score > bestScore) {
          bestScore = score;
          bestDay = day;
        }
      }

      if (bestDay) {
        entries[emp.id][bestDay.dateISO].status = 'WEEKLY_OFF';
        entries[emp.id][bestDay.dateISO].note =
          bestDay.dayOfWeek === emp.preferredOffDay ? 'Preferred weekly off' : 'Staggered weekly off';
        if (bestDay.isSunday) {
          sundayOffCount.set(emp.id, (sundayOffCount.get(emp.id) || 0) + 1);
        }
      }
    }
  }

  const validation = validateRoster(db, yearMonth, entries);
  return {
    yearMonth,
    entries,
    conflicts: validation.conflicts,
    coverageSummary: validation.coverageSummary,
    meta: {
      generatedAt: new Date().toISOString(),
      healthScore: validation.healthScore,
      stats: validation.stats,
      fairOffStats: Object.fromEntries(sundayOffCount),
    },
  };
}

export function validateRoster(db, yearMonth, entries) {
  const days = getDaysInMonth(yearMonth);
  const holidaysSet = new Set((db.publicHolidays || []).map((h) => h.date));
  const activeEmployees = (db.employees || []).filter((e) => e.isActive !== false);
  const empMap = new Map(activeEmployees.map((e) => [e.id, e]));
  const { byEmp, byBrandProc } = buildAssignmentIndex(db.assignments || [], db.brands || []);

  const conflicts = [];
  const coverageSummary = {};
  let totalRequiredSlots = 0;
  let coveredSlots = 0;

  // Track brand-level gaps per employee per date for MULTI_BRAND_RIPPLE
  const empDateGapBrands = new Map(); // `${empId}::${dateISO}` -> Set(brandId)
  const spofEmitted = new Set(); // Emit SINGLE_POINT_OF_FAILURE at most once per brand+process

  for (const day of days) {
    coverageSummary[day.dateISO] = {};

    // Precompute backups targeting each brand+process on this date
    const backupsByBrandProc = new Map();
    for (const emp of activeEmployees) {
      const cell = entries[emp.id]?.[day.dateISO];
      if (cell?.status === 'BACKUP_COVER' && cell.backupForBrandId) {
        const pCodes = cell.backupProcessCodes?.length ? cell.backupProcessCodes : ['*'];
        for (const p of pCodes) {
          const k = `${cell.backupForBrandId}::${p}`;
          if (!backupsByBrandProc.has(k)) backupsByBrandProc.set(k, []);
          backupsByBrandProc.get(k).push(emp.id);
        }
      }
    }

    for (const brand of db.brands || []) {
      coverageSummary[day.dateISO][brand.id] = {};
      for (const proc of brand.processes || []) {
        const required = getMinStaffRequired(brand, proc, day.dateISO, day.dayOfWeek, holidaysSet);
        const assignedSet = byBrandProc.get(`${brand.id}::${proc.processCode}`) || new Set();
        const workingIds = [];
        const unavailableAssigned = [];

        for (const empId of assignedSet) {
          const st = entries[empId]?.[day.dateISO]?.status;
          if (st === 'WORKING') workingIds.push(empId);
          else unavailableAssigned.push(empId);
        }

        const backupIds = [
          ...(backupsByBrandProc.get(`${brand.id}::${proc.processCode}`) || []),
          ...(backupsByBrandProc.get(`${brand.id}::*`) || []),
        ];
        const uniqueBackups = [...new Set(backupIds)];
        const actual = workingIds.length + uniqueBackups.length;

        let status = 'CLOSED';
        if (required > 0) {
          totalRequiredSlots += required;
          coveredSlots += Math.min(actual, required);
          if (actual === 0) status = 'NO_COVERAGE';
          else if (actual < required) status = 'UNDERSTAFFED';
          else status = 'COVERED';
        }

        coverageSummary[day.dateISO][brand.id][proc.processCode] = {
          required,
          actual,
          status,
          assignedIds: [...assignedSet],
          workingIds,
          backupIds: uniqueBackups,
        };

        if (status === 'NO_COVERAGE' || status === 'UNDERSTAFFED') {
          for (const empId of unavailableAssigned) {
            const k = `${empId}::${day.dateISO}`;
            if (!empDateGapBrands.has(k)) empDateGapBrands.set(k, new Set());
            empDateGapBrands.get(k).add(brand.id);
          }

          conflicts.push({
            id: `conf-${day.dateISO}-${brand.id}-${proc.processCode}-${status}`,
            severity: 'HARD',
            code: status,
            date: day.dateISO,
            brandId: brand.id,
            brandName: brand.name,
            processCode: proc.processCode,
            podId: brand.podId,
            affectedEmployeeIds: unavailableAssigned,
            message:
              status === 'NO_COVERAGE'
                ? `${brand.name} (${proc.processCode}) has 0/${required} coverage on ${day.dateISO}.`
                : `${brand.name} (${proc.processCode}) is understaffed (${actual}/${required}) on ${day.dateISO}.`,
            suggestedAction: 'Assign a cross-trained backup from the same pod.',
          });
        } else if (
          status === 'COVERED' &&
          assignedSet.size === 1 &&
          uniqueBackups.length === 0 &&
          (day.isWeekend || holidaysSet.has(day.dateISO)) &&
          !spofEmitted.has(`${brand.id}::${proc.processCode}`)
        ) {
          spofEmitted.add(`${brand.id}::${proc.processCode}`);
          conflicts.push({
            id: `soft-spof-${brand.id}-${proc.processCode}`,
            severity: 'SOFT',
            code: 'SINGLE_POINT_OF_FAILURE',
            date: day.dateISO,
            brandId: brand.id,
            brandName: brand.name,
            processCode: proc.processCode,
            podId: brand.podId,
            affectedEmployeeIds: [...assignedSet],
            message: `${brand.name} (${proc.processCode}) relies on a single resource with no backup configured on weekends/holidays (first on ${day.dateISO}).`,
            suggestedAction: 'Keep a pod floater on standby.',
          });
        }
      }
    }
  }

  // MULTI_BRAND_RIPPLE
  for (const [key, brandSet] of empDateGapBrands.entries()) {
    if (brandSet.size >= 2) {
      const [empId, dateISO] = key.split('::');
      const emp = empMap.get(empId);
      const brandNames = [...brandSet]
        .map((bid) => (db.brands || []).find((b) => b.id === bid)?.name || bid)
        .join(', ');
      conflicts.push({
        id: `conf-ripple-${dateISO}-${empId}`,
        severity: 'HARD',
        code: 'MULTI_BRAND_RIPPLE',
        date: dateISO,
        brandId: [...brandSet][0],
        brandName: brandNames,
        processCode: 'MULTI',
        podId: emp?.podId || null,
        affectedEmployeeIds: [empId],
        message: `${emp?.name || empId}'s unavailability on ${dateISO} creates simultaneous gaps across ${brandSet.size} brands (${brandNames}).`,
        suggestedAction: 'Assign separate backups for each affected brand.',
      });
    }
  }

  // OVERLOAD_OR_CONFLICT: Working/Backup on approved leave, or Backup breaking own brand
  const leaveMap = new Map();
  for (const lv of db.leaves || []) {
    leaveMap.set(`${lv.employeeId}::${lv.date}`, lv);
  }

  for (const emp of activeEmployees) {
    let consecutiveWork = 0;
    const weekBuckets = getWeekBuckets(days);

    // Check preference violations per week
    for (const week of weekBuckets) {
      const hasPrefDay = week.some((d) => d.dayOfWeek === emp.preferredOffDay);
      if (!hasPrefDay) continue;
      const offDay = week.find((d) => entries[emp.id]?.[d.dateISO]?.status === 'WEEKLY_OFF');
      if (offDay && offDay.dayOfWeek !== emp.preferredOffDay) {
        const empAsgs = byEmp.get(emp.id) || [];
        const primaryBrand = (db.brands || []).find((b) => b.id === empAsgs[0]?.brandId);
        conflicts.push({
          id: `soft-pref-${offDay.dateISO}-${emp.id}`,
          severity: 'SOFT',
          code: 'PREFERENCE_VIOLATED',
          date: offDay.dateISO,
          brandId: primaryBrand?.id || null,
          brandName: primaryBrand?.name || 'Pod Assignment',
          processCode: empAsgs[0]?.processCodes?.[0] || 'ALL',
          podId: emp.podId,
          affectedEmployeeIds: [emp.id],
          message: `${emp.name}'s weekly off was moved to ${offDay.dateISO} instead of preferred day to protect client coverage.`,
          suggestedAction: 'Approve staggered off or assign backup on preferred off day.',
        });
      }
    }

    for (const day of days) {
      const cell = entries[emp.id]?.[day.dateISO];
      if (!cell) continue;
      const isWorkingLike = cell.status === 'WORKING' || cell.status === 'BACKUP_COVER';

      if (isWorkingLike) {
        consecutiveWork++;
        if (consecutiveWork === 7) {
          conflicts.push({
            id: `soft-consec-${day.dateISO}-${emp.id}`,
            severity: 'SOFT',
            code: 'CONSECUTIVE_DAYS_EXCEEDED',
            date: day.dateISO,
            brandId: null,
            brandName: 'Workload Policy',
            processCode: 'ALL',
            podId: emp.podId,
            affectedEmployeeIds: [emp.id],
            message: `${emp.name} is scheduled for 7+ consecutive working days through ${day.dateISO}.`,
            suggestedAction: 'Schedule a weekly off or comp-off.',
          });
        }
      } else {
        consecutiveWork = 0;
      }

      const approvedLeave = leaveMap.get(`${emp.id}::${day.dateISO}`);
      if (approvedLeave && isWorkingLike) {
        conflicts.push({
          id: `conf-overload-leave-${day.dateISO}-${emp.id}`,
          severity: 'HARD',
          code: 'OVERLOAD_OR_CONFLICT',
          date: day.dateISO,
          brandId: cell.backupForBrandId || null,
          brandName: 'Leave Conflict',
          processCode: 'ALL',
          podId: emp.podId,
          affectedEmployeeIds: [emp.id],
          message: `${emp.name} is marked ${cell.status} on ${day.dateISO} despite approved ${approvedLeave.type}.`,
          suggestedAction: `Revert cell to ${approvedLeave.type} and assign backup.`,
        });
      }
    }
  }

  const hardCount = conflicts.filter((c) => c.severity === 'HARD').length;
  const softCount = conflicts.filter((c) => c.severity === 'SOFT').length;
  const coveragePct = totalRequiredSlots > 0 ? Math.round((coveredSlots / totalRequiredSlots) * 1000) / 10 : 100;
  const healthScore = Math.max(0, Math.round(coveragePct - hardCount * 2 - softCount * 0.25));

  return {
    conflicts,
    coverageSummary,
    healthScore,
    stats: {
      totalRequiredSlots,
      coveredSlots,
      coveragePct,
      hardCount,
      softCount,
      activeStaff: activeEmployees.length,
    },
  };
}

export function recommendBackups(db, yearMonth, entries, { brandId, processCode, date }) {
  const brand = (db.brands || []).find((b) => b.id === brandId);
  if (!brand) return [];
  const holidaysSet = new Set((db.publicHolidays || []).map((h) => h.date));
  const dt = new Date(`${date}T12:00:00`);
  const dayOfWeek = dt.getDay();

  const { brandMap, byEmp, byBrandProc } = buildAssignmentIndex(db.assignments || [], db.brands || []);
  const alreadyAssigned = byBrandProc.get(`${brandId}::${processCode}`) || new Set();

  const candidates = [];
  for (const emp of db.employees || []) {
    if (emp.isActive === false) continue;
    if (alreadyAssigned.has(emp.id)) continue;

    const cell = entries[emp.id]?.[date];
    if (!cell) continue;
    if (cell.status === 'PLANNED_LEAVE' || cell.status === 'COMP_OFF' || cell.status === 'PUBLIC_HOLIDAY') continue;
    if (cell.status === 'BACKUP_COVER' && cell.backupForBrandId === brandId) continue;

    const empAsgs = byEmp.get(emp.id) || [];
    // Check if pulling this employee from WORKING breaks any of their own brands
    let breaksOwnBrand = false;
    for (const asg of empAsgs) {
      const ownBrand = brandMap.get(asg.brandId);
      if (!ownBrand) continue;
      for (const pCode of asg.processCodes || []) {
        const proc = (ownBrand.processes || []).find((p) => p.processCode === pCode);
        if (!proc) continue;
        const req = getMinStaffRequired(ownBrand, proc, date, dayOfWeek, holidaysSet);
        if (req <= 0) continue;
        const team = byBrandProc.get(`${ownBrand.id}::${pCode}`) || new Set();
        let otherWorking = 0;
        for (const tid of team) {
          if (tid !== emp.id && entries[tid]?.[date]?.status === 'WORKING') otherWorking++;
        }
        if (otherWorking < req) {
          breaksOwnBrand = true;
          break;
        }
      }
      if (breaksOwnBrand) break;
    }

    const samePod = emp.podId === brand.podId;
    const hasSkill = (emp.skills || []).includes(processCode);
    const isWorking = cell.status === 'WORKING';
    const isOff = cell.status === 'WEEKLY_OFF';
    const uniqueBrands = new Set(empAsgs.map((a) => a.brandId)).size;

    let score = 0;
    const tags = [];
    if (samePod) {
      score += 40;
      tags.push('Same Pod');
    }
    if (hasSkill) {
      score += 30;
      tags.push(`${processCode} Skilled`);
    }
    if (isWorking && !breaksOwnBrand) {
      score += 20;
      tags.push('Safe to Cover');
    } else if (isOff) {
      score += 5;
      tags.push('On Weekly Off (Swappable)');
    }
    if (uniqueBrands === 0) {
      score += 15;
      tags.push('Float Capacity');
    } else if (uniqueBrands === 1) {
      score += 5;
    }
    if (breaksOwnBrand) {
      score -= 50;
      tags.push('Impacts Primary Brand');
    }

    candidates.push({
      employeeId: emp.id,
      name: emp.name,
      role: emp.role,
      podId: emp.podId,
      skills: emp.skills,
      currentStatus: cell.status,
      safeToCover: !breaksOwnBrand,
      score,
      tags,
    });
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates.slice(0, 3);
}
