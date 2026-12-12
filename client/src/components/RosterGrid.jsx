import React, { useMemo, useState } from 'react';
import {
  Building2,
  Layers,
  Briefcase,
  Cpu,
  User,
  Search,
  X,
} from 'lucide-react';

const STATUS_META = {
  WORKING: {
    short: 'W',
    label: 'Working',
    cls: 'bg-[#F1F6F3] text-[#2D6A4F]',
  },
  WEEKLY_OFF: {
    short: 'OFF',
    label: 'Weekly Off',
    cls: 'bg-[#EFECE6] text-[#716D65]',
  },
  PUBLIC_HOLIDAY: {
    short: 'HOL',
    label: 'Holiday',
    cls: 'bg-[#EBF3FA] text-[#2B5B84]',
  },
  PLANNED_LEAVE: {
    short: 'L',
    label: 'Planned Leave',
    cls: 'bg-[#FDECEC] text-[#B42318] border border-[#F5C2C0]',
  },
  COMP_OFF: {
    short: 'CO',
    label: 'Comp-Off',
    cls: 'bg-[#FEF6E4] text-[#9A5B13]',
  },
  BACKUP_COVER: {
    short: 'BKP',
    label: 'Backup Cover',
    cls: 'bg-[#E8F5F3] text-[#0F5C54] border-l-2 border-[#0F5C54]',
  },
};

const RULE_BADGE = {
  '365_DAYS': { label: '365 Days', cls: 'bg-[#FDF2EF] text-[#C84B31] border border-[#F5D0C7]' },
  DAILY_EXCEPT_HOLIDAYS: { label: 'Excl. Holidays', cls: 'bg-[#EBF3FA] text-[#2B5B84] border border-[#D2E3F3]' },
  NO_SUNDAYS_AND_HOLIDAYS: { label: 'Sun + Hol Off', cls: 'bg-[#EFECE6] text-[#6B6860] border border-[#E6E2D8]' },
};

const AVATAR_TONES = [
  'bg-[#E6EFEA] text-[#2D6A4F]',
  'bg-[#EFEAE2] text-[#7C5C38]',
  'bg-[#E8EFF5] text-[#2B5B84]',
  'bg-[#F4E9E6] text-[#9C422F]',
  'bg-[#EAECEF] text-[#475569]',
];

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON_SUN_HEADERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function getInitials(name) {
  return name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function getAvatarTone(id) {
  const num = parseInt(String(id).replace(/\D/g, ''), 10) || 0;
  return AVATAR_TONES[num % AVATAR_TONES.length];
}

function getDaysList(yearMonth) {
  const [y, m] = yearMonth.split('-').map(Number);
  const count = new Date(y, m, 0).getDate();
  return Array.from({ length: count }, (_, i) => {
    const d = i + 1;
    const dt = new Date(y, m - 1, d, 12, 0, 0);
    return {
      dateISO: `${yearMonth}-${String(d).padStart(2, '0')}`,
      day: d,
      dow: dt.getDay(),
      dayName: DAY_NAMES[dt.getDay()],
    };
  });
}

export default function RosterGrid({ yearMonth, state, roster, onPatchCell }) {
  const [viewMode, setViewMode] = useState('company');
  const [search, setSearch] = useState('');
  const [selectedPodId, setSelectedPodId] = useState(state.pods[0]?.id || 'pod-1');
  const [selectedEmpId, setSelectedEmpId] = useState(state.employees[0]?.id || 'emp-1');
  const [editModal, setEditModal] = useState(null);

  const days = useMemo(() => getDaysList(yearMonth), [yearMonth]);
  const holidayMap = useMemo(
    () => new Map((state.publicHolidays || []).map((h) => [h.date, h.name])),
    [state.publicHolidays]
  );
  const podMap = useMemo(() => new Map(state.pods.map((p) => [p.id, p])), [state.pods]);
  const brandMap = useMemo(() => new Map(state.brands.map((b) => [b.id, b])), [state.brands]);
  const empMap = useMemo(() => new Map(state.employees.map((e) => [e.id, e])), [state.employees]);

  const empAssignmentsMap = useMemo(() => {
    const map = new Map();
    for (const a of state.assignments) {
      if (!map.has(a.employeeId)) map.set(a.employeeId, []);
      map.get(a.employeeId).push(a);
    }
    return map;
  }, [state.assignments]);

  const hardConflictByDateEmp = useMemo(() => {
    const set = new Set();
    for (const c of roster?.conflicts || []) {
      if (c.severity === 'HARD') {
        for (const eid of c.affectedEmployeeIds || []) {
          set.add(`${eid}::${c.date}`);
        }
      }
    }
    return set;
  }, [roster]);

  const openEdit = (emp, dateISO) => {
    const cell = roster?.entries?.[emp.id]?.[dateISO] || { status: 'WORKING' };
    setEditModal({
      employee: emp,
      date: dateISO,
      status: cell.status,
      backupForBrandId: cell.backupForBrandId || state.brands[0]?.id || '',
      backupProcessCodes: cell.backupProcessCodes?.length ? cell.backupProcessCodes : ['CS'],
      note: cell.note || '',
    });
  };

  const handleSaveModal = async () => {
    if (!editModal) return;
    await onPatchCell({
      employeeId: editModal.employee.id,
      date: editModal.date,
      status: editModal.status,
      backupForBrandId: editModal.status === 'BACKUP_COVER' ? editModal.backupForBrandId : null,
      backupProcessCodes: editModal.status === 'BACKUP_COVER' ? editModal.backupProcessCodes : [],
      note: editModal.note,
    });
    setEditModal(null);
  };

  const renderEmployeeTable = (employeesToRender) => (
    <div className="overflow-x-auto scrollbar-thin">
      <table className="min-w-full text-xs border-collapse">
        <thead>
          <tr className="bg-[#FAF9F6] border-b border-[#E6E2D8]">
            <th className="sticky left-0 z-20 bg-[#FAF9F6] text-left px-4 py-2.5 font-semibold text-[#6B6860] min-w-[230px] border-r border-[#E6E2D8]">
              Associate / Assigned Brands
            </th>
            {days.map((d) => {
              const hol = holidayMap.get(d.dateISO);
              const isSun = d.dow === 0;
              return (
                <th
                  key={d.dateISO}
                  title={hol ? `${d.dateISO} • ${hol}` : d.dateISO}
                  className={`px-1 py-2 text-center min-w-[40px] border-r border-[#F0EDE5] relative ${
                    hol
                      ? 'bg-[#EDF4FA]/80 text-[#2B5B84]'
                      : isSun
                      ? 'bg-[#F4F2EC]/85 text-[#6B6860]'
                      : 'text-[#6B6860]'
                  }`}
                >
                  {hol && (
                    <span className="block w-1.5 h-1.5 rounded-full bg-[#2B5B84] mx-auto mb-0.5" />
                  )}
                  <div className="font-mono-num text-[11px] font-semibold leading-none">{d.day}</div>
                  <div className="text-[10px] font-normal text-[#9A968C] mt-0.5">{d.dayName}</div>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {employeesToRender.map((emp) => {
            const asgs = empAssignmentsMap.get(emp.id) || [];
            const brandLabels = asgs.map((a) => brandMap.get(a.brandId)?.name || a.brandId).join(', ');
            return (
              <tr key={emp.id} className="border-b border-[#F0EDE5] hover:bg-[#FAF9F6]/70 transition-colors">
                <td className="sticky left-0 z-10 bg-white px-4 py-2 border-r border-[#E6E2D8]">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${getAvatarTone(
                        emp.id
                      )}`}
                    >
                      {getInitials(emp.name)}
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-[#18181B] truncate max-w-[165px]">
                        {emp.name}
                      </div>
                      <div
                        className="text-[10px] text-[#9A968C] truncate max-w-[165px]"
                        title={brandLabels}
                      >
                        {emp.role === 'Pod Lead' ? 'Pod Lead • Float' : brandLabels || 'Float Capacity'}
                      </div>
                    </div>
                  </div>
                </td>
                {days.map((d) => {
                  const cell = roster?.entries?.[emp.id]?.[d.dateISO];
                  const meta = STATUS_META[cell?.status] || STATUS_META.WORKING;
                  const hasHard = hardConflictByDateEmp.has(`${emp.id}::${d.dateISO}`);
                  const hol = holidayMap.get(d.dateISO);
                  const isSun = d.dow === 0;
                  return (
                    <td
                      key={d.dateISO}
                      className={`p-1 text-center border-r border-[#F0EDE5] ${
                        hol ? 'bg-[#EDF4FA]/40' : isSun ? 'bg-[#F4F2EC]/65' : ''
                      }`}
                    >
                      <button
                        onClick={() => openEdit(emp, d.dateISO)}
                        title={`${emp.name} • ${d.dateISO}: ${meta.label}${
                          cell?.note ? ` (${cell.note})` : ''
                        }`}
                        className={`relative w-full py-1 rounded-md font-mono-num text-[11px] font-medium transition-all duration-150 hover:scale-105 hover:shadow-sm ${
                          meta.cls
                        } ${hasHard ? 'ring-2 ring-[#DC2626] ring-offset-1' : ''}`}
                      >
                        {hasHard && (
                          <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[#DC2626]" />
                        )}
                        {meta.short}
                      </button>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.employees.filter((e) => {
      if (e.isActive === false) return false;
      if (!q) return true;
      return e.name.toLowerCase().includes(q) || e.role.toLowerCase().includes(q);
    });
  }, [state.employees, search]);

  const views = [
    { id: 'company', label: 'Company-wide', icon: Building2 },
    { id: 'pod', label: 'Pod-wise', icon: Layers },
    { id: 'brand', label: 'Brand-wise', icon: Briefcase },
    { id: 'process', label: 'Process-wise', icon: Cpu },
    { id: 'employee', label: 'Employee-wise', icon: User },
  ];

  return (
    <div className="space-y-4">
      {/* View Switcher Bar & Minimalist Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E2D8] pb-2">
        <div className="flex flex-wrap gap-1">
          {views.map((v) => {
            const Icon = v.icon;
            const active = viewMode === v.id;
            return (
              <button
                key={v.id}
                onClick={() => setViewMode(v.id)}
                className={`relative flex items-center gap-1.5 px-3 py-2 text-xs font-semibold transition-colors ${
                  active ? 'text-[#18181B]' : 'text-[#6B6860] hover:text-[#18181B]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#C84B31]' : ''}`} />
                {v.label}
                {active && (
                  <span className="absolute bottom-[-9px] left-2 right-2 h-[2px] rounded-full bg-[#18181B]" />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
          {Object.entries(STATUS_META).map(([k, v]) => (
            <span key={k} className={`px-2 py-0.5 rounded-md font-mono-num font-medium ${v.cls}`}>
              {v.short} · {v.label}
            </span>
          ))}
        </div>
      </div>

      {/* 1. COMPANY-WIDE VIEW */}
      {viewMode === 'company' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="relative w-full max-w-xs">
              <Search className="w-3.5 h-3.5 text-[#9A968C] absolute left-3 top-2.5" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search associate or role..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-[#E6E2D8] rounded-lg bg-white text-[#18181B] placeholder:text-[#9A968C] focus:outline-none focus:border-[#18181B]"
              />
            </div>
            <span className="text-[11px] text-[#9A968C]">Click any cell to edit status or assign backup</span>
          </div>

          {state.pods.map((pod) => {
            const podEmps = filteredEmployees.filter((e) => e.podId === pod.id);
            if (podEmps.length === 0) return null;
            const lead = empMap.get(pod.podLeadId);
            const podHard = (roster?.conflicts || []).filter(
              (c) => c.podId === pod.id && c.severity === 'HARD'
            ).length;
            return (
              <div
                key={pod.id}
                className="bg-white rounded-2xl border border-[#E6E2D8] shadow-[0_1px_2px_rgba(24,24,27,0.04)] overflow-hidden"
              >
                <div className="px-4 py-3 bg-[#FAF9F6] border-b border-[#E6E2D8] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <h3 className="text-sm font-bold text-[#18181B]">{pod.name}</h3>
                    <span className="px-2 py-0.5 rounded-full bg-[#EFECE6] text-[#6B6860] text-[11px] font-medium">
                      Lead: <strong className="text-[#18181B]">{lead?.name || 'Unassigned'}</strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-mono-num">
                    <span className="text-[#6B6860]">{podEmps.length} staff</span>
                    <span
                      className={`px-2 py-0.5 rounded-full font-semibold ${
                        podHard > 0 ? 'bg-[#FDECEC] text-[#B42318]' : 'bg-[#F1F6F3] text-[#2D6A4F]'
                      }`}
                    >
                      {podHard > 0 ? `${podHard} gaps` : 'Healthy'}
                    </span>
                  </div>
                </div>
                {renderEmployeeTable(podEmps)}
              </div>
            );
          })}
        </div>
      )}

      {/* 2. POD-WISE VIEW */}
      {viewMode === 'pod' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {state.pods.map((p) => (
              <button
                key={p.id}
                onClick={() => setSelectedPodId(p.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                  selectedPodId === p.id
                    ? 'bg-[#18181B] border-[#18181B] text-white'
                    : 'bg-white border-[#E6E2D8] text-[#6B6860] hover:text-[#18181B]'
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>
          {(() => {
            const pod = podMap.get(selectedPodId);
            const podEmps = state.employees.filter((e) => e.podId === selectedPodId && e.isActive !== false);
            const podConflicts = (roster?.conflicts || []).filter((c) => c.podId === selectedPodId);
            const hardCount = podConflicts.filter((c) => c.severity === 'HARD').length;
            const lead = empMap.get(pod?.podLeadId);
            return (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="bg-white p-3.5 rounded-2xl border border-[#E6E2D8]">
                    <div className="text-[11px] uppercase tracking-wider text-[#6B6860] font-semibold">Pod Lead</div>
                    <div className="text-sm font-bold text-[#18181B] mt-1">{lead?.name || 'None'}</div>
                  </div>
                  <div className="bg-white p-3.5 rounded-2xl border border-[#E6E2D8]">
                    <div className="text-[11px] uppercase tracking-wider text-[#6B6860] font-semibold">Active Pod Staff</div>
                    <div className="text-sm font-bold font-mono-num text-[#18181B] mt-1">{podEmps.length} Associates</div>
                  </div>
                  <div className="bg-white p-3.5 rounded-2xl border border-[#E6E2D8]">
                    <div className="text-[11px] uppercase tracking-wider text-[#6B6860] font-semibold">Pod Hard Conflicts</div>
                    <div
                      className={`text-sm font-bold font-mono-num mt-1 ${
                        hardCount > 0 ? 'text-[#B42318]' : 'text-[#2D6A4F]'
                      }`}
                    >
                      {hardCount} Critical Gaps
                    </div>
                  </div>
                </div>
                <div className="bg-white rounded-2xl border border-[#E6E2D8] overflow-hidden">
                  {renderEmployeeTable(podEmps)}
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* 3. BRAND-WISE VIEW (Brand Operations Cards) */}
      {viewMode === 'brand' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {state.brands.map((brand) => {
            const rule = RULE_BADGE[brand.defaultOperatingRule] || RULE_BADGE.NO_SUNDAYS_AND_HOLIDAYS;
            const pod = podMap.get(brand.podId);
            const assignedIds = [
              ...new Set(state.assignments.filter((a) => a.brandId === brand.id).map((a) => a.employeeId)),
            ];
            let gapDays = 0;
            return (
              <div
                key={brand.id}
                className="bg-white rounded-2xl border border-[#E6E2D8] p-4 shadow-[0_1px_2px_rgba(24,24,27,0.04)] flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-[#18181B]">{brand.name}</h3>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${rule.cls}`}>
                        {rule.label}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#9A968C] mt-0.5">{pod?.name}</p>
                  </div>
                  <div className="flex flex-wrap gap-1 justify-end">
                    {brand.processes.map((p) => (
                      <span
                        key={p.processCode}
                        className="px-1.5 py-0.5 rounded bg-[#FAF9F6] border border-[#E6E2D8] font-mono-num text-[10px] font-medium text-[#6B6860]"
                      >
                        {p.processCode}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Assigned Team Chips */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {assignedIds.map((eid) => {
                    const emp = empMap.get(eid);
                    if (!emp) return null;
                    return (
                      <span
                        key={eid}
                        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#FAF9F6] border border-[#E6E2D8] text-[11px] text-[#18181B]"
                      >
                        <span
                          className={`w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-bold ${getAvatarTone(
                            eid
                          )}`}
                        >
                          {getInitials(emp.name)}
                        </span>
                        {emp.name}
                      </span>
                    );
                  })}
                </div>

                {/* 31-day Coverage Strip */}
                <div>
                  <div className="flex items-center gap-[3px]">
                    {days.map((d) => {
                      const dayCov = roster?.coverageSummary?.[d.dateISO]?.[brand.id] || {};
                      const procs = Object.values(dayCov);
                      const anyNoCov = procs.some((p) => p.status === 'NO_COVERAGE');
                      const anyUnder = procs.some((p) => p.status === 'UNDERSTAFFED');
                      const anyCov = procs.some((p) => p.status === 'COVERED');
                      if (anyNoCov || anyUnder) gapDays++;
                      const barCls = anyNoCov
                        ? 'bg-[#DC2626]'
                        : anyUnder
                        ? 'bg-[#D97706]'
                        : anyCov
                        ? 'bg-[#2D6A4F]/75'
                        : 'bg-[#E6E2D8]';
                      const statusText = anyNoCov ? 'NO COVERAGE' : anyUnder ? 'UNDERSTAFFED' : anyCov ? 'COVERED' : 'CLOSED';
                      return (
                        <div
                          key={d.dateISO}
                          title={`${brand.name} • ${d.dateISO} (${d.dayName}): ${statusText}`}
                          className={`flex-1 h-5 rounded-[3px] transition-transform hover:scale-y-125 ${barCls}`}
                        />
                      );
                    })}
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono-num text-[#9A968C] mt-1.5">
                    <span>Day 1</span>
                    <span className={gapDays > 0 ? 'text-[#B42318] font-semibold' : 'text-[#2D6A4F] font-semibold'}>
                      {gapDays > 0 ? `${gapDays} gap days` : '100% covered'}
                    </span>
                    <span>Day {days.length}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 4. PROCESS-WISE VIEW */}
      {viewMode === 'process' && (
        <div className="bg-white rounded-2xl border border-[#E6E2D8] shadow-[0_1px_2px_rgba(24,24,27,0.04)] overflow-hidden">
          <div className="overflow-x-auto scrollbar-thin">
            <table className="min-w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#FAF9F6] border-b border-[#E6E2D8]">
                  <th className="sticky left-0 z-20 bg-[#FAF9F6] text-left px-4 py-2.5 font-semibold text-[#6B6860] min-w-[210px] border-r border-[#E6E2D8]">
                    Process (Actual / Required)
                  </th>
                  {days.map((d) => {
                    const hol = holidayMap.get(d.dateISO);
                    return (
                      <th
                        key={d.dateISO}
                        className={`px-1 py-2 text-center min-w-[42px] border-r border-[#F0EDE5] ${
                          hol ? 'bg-[#EDF4FA]/80 text-[#2B5B84]' : d.dow === 0 ? 'bg-[#F4F2EC]/85 text-[#6B6860]' : 'text-[#6B6860]'
                        }`}
                      >
                        <div className="font-mono-num text-[11px] font-semibold">{d.day}</div>
                        <div className="text-[10px] font-normal text-[#9A968C]">{d.dayName}</div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {state.processes.map((proc) => (
                  <tr key={proc.code} className="border-b border-[#F0EDE5]">
                    <td className="sticky left-0 z-10 bg-white px-4 py-2.5 border-r border-[#E6E2D8]">
                      <div className="font-bold font-mono-num text-[#18181B]">{proc.code}</div>
                      <div className="text-[11px] text-[#9A968C]">{proc.name}</div>
                    </td>
                    {days.map((d) => {
                      let req = 0;
                      let act = 0;
                      const dayBrands = roster?.coverageSummary?.[d.dateISO] || {};
                      for (const bCov of Object.values(dayBrands)) {
                        if (bCov[proc.code]) {
                          req += bCov[proc.code].required;
                          act += bCov[proc.code].actual;
                        }
                      }
                      const ok = act >= req;
                      return (
                        <td key={d.dateISO} className="p-1 text-center border-r border-[#F0EDE5]">
                          <div
                            className={`py-1 rounded-md font-mono-num text-[10px] font-semibold ${
                              req === 0
                                ? 'bg-[#EFECE6]/60 text-[#9A968C]'
                                : ok
                                ? 'bg-[#F1F6F3] text-[#2D6A4F]'
                                : 'bg-[#FDECEC] text-[#B42318]'
                            }`}
                          >
                            {req === 0 ? '—' : `${act}/${req}`}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. EMPLOYEE-WISE VIEW (Personal Schedule Card) */}
      {viewMode === 'employee' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 bg-white p-3.5 rounded-2xl border border-[#E6E2D8]">
            <span className="text-[11px] font-semibold text-[#6B6860] uppercase tracking-wider">Associate:</span>
            <select
              value={selectedEmpId}
              onChange={(e) => setSelectedEmpId(e.target.value)}
              className="px-3 py-1.5 text-xs font-medium border border-[#E6E2D8] rounded-lg bg-[#FAF9F6] text-[#18181B]"
            >
              {state.employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name} ({e.role})
                </option>
              ))}
            </select>
          </div>
          {(() => {
            const emp = empMap.get(selectedEmpId);
            if (!emp) return null;
            const entries = roster?.entries?.[emp.id] || {};
            const counts = Object.values(entries).reduce((acc, c) => {
              acc[c.status] = (acc[c.status] || 0) + 1;
              return acc;
            }, {});
            const asgs = empAssignmentsMap.get(emp.id) || [];
            // Monday-start offset: Mon=0 .. Sun=6
            const firstDowMon = (days[0].dow + 6) % 7;

            return (
              <div className="bg-white p-5 rounded-2xl border border-[#E6E2D8] shadow-[0_1px_2px_rgba(24,24,27,0.04)] space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E6E2D8] pb-4">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-11 h-11 rounded-full flex items-center justify-center text-sm font-bold ${getAvatarTone(
                        emp.id
                      )}`}
                    >
                      {getInitials(emp.name)}
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-[#18181B]">{emp.name}</h3>
                      <p className="text-xs text-[#6B6860]">
                        {emp.role} • {podMap.get(emp.podId)?.name} • Preferred Off:{' '}
                        <span className="font-semibold text-[#18181B]">{DAY_NAMES[emp.preferredOffDay]}</span>
                      </p>
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        {asgs.length ? (
                          asgs.map((a) => (
                            <span
                              key={a.id}
                              className="px-2 py-0.5 rounded-md bg-[#FAF9F6] border border-[#E6E2D8] text-[11px] font-medium text-[#18181B]"
                            >
                              {brandMap.get(a.brandId)?.name} ({a.processCodes.join('/')})
                            </span>
                          ))
                        ) : (
                          <span className="px-2 py-0.5 rounded-md bg-[#EFECE6] text-[11px] text-[#6B6860]">
                            Float / Pod Lead Capacity
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs font-mono-num">
                    <span className="px-2.5 py-1 rounded-lg bg-[#F1F6F3] text-[#2D6A4F] font-semibold">
                      Working: {counts.WORKING || 0}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-[#EFECE6] text-[#716D65] font-semibold">
                      Off: {counts.WEEKLY_OFF || 0}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-[#FDECEC] text-[#B42318] font-semibold">
                      Leave/CO: {(counts.PLANNED_LEAVE || 0) + (counts.COMP_OFF || 0)}
                    </span>
                  </div>
                </div>

                {/* Mon-Sun Calendar Grid */}
                <div>
                  <div className="grid grid-cols-7 gap-2 mb-2">
                    {MON_SUN_HEADERS.map((h) => (
                      <div key={h} className="text-center text-[11px] font-semibold uppercase tracking-wider text-[#9A968C]">
                        {h}
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-2">
                    {Array.from({ length: firstDowMon }).map((_, idx) => (
                      <div key={`empty-${idx}`} className="p-2 rounded-xl bg-[#FAF9F6]/50" />
                    ))}
                    {days.map((d) => {
                      const cell = entries[d.dateISO];
                      const meta = STATUS_META[cell?.status] || STATUS_META.WORKING;
                      const hasHard = hardConflictByDateEmp.has(`${emp.id}::${d.dateISO}`);
                      return (
                        <button
                          key={d.dateISO}
                          onClick={() => openEdit(emp, d.dateISO)}
                          className={`p-2.5 rounded-xl text-left transition-all hover:scale-[1.02] hover:shadow-sm ${
                            meta.cls
                          } ${hasHard ? 'ring-2 ring-[#DC2626]' : ''}`}
                        >
                          <div className="flex items-center justify-between font-mono-num text-[11px] font-semibold">
                            <span>{d.day}</span>
                            <span>{meta.short}</span>
                          </div>
                          <div className="text-[10px] truncate mt-1.5 opacity-80">{cell?.note || meta.label}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* Cell Edit Modal */}
      {editModal && (
        <div className="fixed inset-0 z-50 bg-black/20 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E6E2D8] shadow-xl max-w-md w-full p-5 space-y-4 animate-fade-slide">
            <div className="flex items-center justify-between border-b border-[#E6E2D8] pb-3">
              <div>
                <h3 className="text-sm font-bold text-[#18181B]">{editModal.employee.name}</h3>
                <p className="text-xs font-mono-num text-[#6B6860] mt-0.5">{editModal.date}</p>
              </div>
              <button onClick={() => setEditModal(null)} className="text-[#9A968C] hover:text-[#18181B]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-[#6B6860] mb-1">Schedule Status</label>
                <select
                  value={editModal.status}
                  onChange={(e) => setEditModal({ ...editModal, status: e.target.value })}
                  className="w-full border border-[#E6E2D8] rounded-lg px-3 py-2 bg-[#FAF9F6] font-mono-num text-[#18181B]"
                >
                  <option value="WORKING">WORKING</option>
                  <option value="WEEKLY_OFF">WEEKLY_OFF</option>
                  <option value="PLANNED_LEAVE">PLANNED_LEAVE</option>
                  <option value="COMP_OFF">COMP_OFF</option>
                  <option value="PUBLIC_HOLIDAY">PUBLIC_HOLIDAY</option>
                  <option value="BACKUP_COVER">BACKUP_COVER</option>
                </select>
              </div>

              {editModal.status === 'BACKUP_COVER' && (
                <>
                  <div>
                    <label className="block font-semibold text-[#6B6860] mb-1">Backup For Brand</label>
                    <select
                      value={editModal.backupForBrandId}
                      onChange={(e) => setEditModal({ ...editModal, backupForBrandId: e.target.value })}
                      className="w-full border border-[#E6E2D8] rounded-lg px-3 py-2 bg-[#FAF9F6]"
                    >
                      {state.brands.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-[#6B6860] mb-1">Backup Processes</label>
                    <div className="flex gap-2 flex-wrap">
                      {state.processes.map((p) => {
                        const checked = editModal.backupProcessCodes.includes(p.code);
                        return (
                          <label
                            key={p.code}
                            className="flex items-center gap-1.5 font-mono-num bg-[#FAF9F6] border border-[#E6E2D8] px-2.5 py-1 rounded-lg cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                const next = e.target.checked
                                  ? [...editModal.backupProcessCodes, p.code]
                                  : editModal.backupProcessCodes.filter((x) => x !== p.code);
                                setEditModal({ ...editModal, backupProcessCodes: next });
                              }}
                            />
                            {p.code}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block font-semibold text-[#6B6860] mb-1">Note</label>
                <input
                  value={editModal.note}
                  onChange={(e) => setEditModal({ ...editModal, note: e.target.value })}
                  placeholder="Optional reason or shift note"
                  className="w-full border border-[#E6E2D8] rounded-lg px-3 py-2 bg-[#FAF9F6]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setEditModal(null)}
                className="px-3.5 py-1.5 text-xs font-medium rounded-lg border border-[#E6E2D8] text-[#6B6860] hover:text-[#18181B]"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveModal}
                className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-[#18181B] text-white hover:bg-[#27272A] active:scale-[0.98] transition-all"
              >
                Save & Re-validate
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
