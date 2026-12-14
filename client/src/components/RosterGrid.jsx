import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Search, X } from 'lucide-react';

const STATUS_META = {
  WORKING: { short: 'W', label: 'Working', cls: 'bg-[#EFF6F1] text-[#3A6B52]' },
  WEEKLY_OFF: { short: 'OFF', label: 'Weekly Off', cls: 'bg-[#F1EFEA] text-[#848078]' },
  PUBLIC_HOLIDAY: { short: 'HOL', label: 'Holiday', cls: 'bg-[#EAF2FA] text-[#2B5B84]' },
  PLANNED_LEAVE: { short: 'L', label: 'Planned Leave', cls: 'bg-[#FCEAEA] text-[#B42318] font-semibold' },
  COMP_OFF: { short: 'CO', label: 'Comp-Off', cls: 'bg-[#FEF5DF] text-[#9A5B13]' },
  BACKUP_COVER: {
    short: 'BKP',
    label: 'Backup Cover',
    cls: 'bg-[#E4F4F1] text-[#0F5C54] border-b-2 border-[#0F5C54]',
  },
};

const RULE_LABEL = {
  '365_DAYS': { label: '365 Days', cls: 'text-[#C84B31] bg-[#FDF2EF]' },
  DAILY_EXCEPT_HOLIDAYS: { label: 'Excl. Holidays', cls: 'text-[#2B5B84] bg-[#EAF2FA]' },
  NO_SUNDAYS_AND_HOLIDAYS: { label: 'Sun + Hol Off', cls: 'text-[#6B6860] bg-[#F1EFEA]' },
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

function getTodayISO() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

export default function RosterGrid({
  yearMonth,
  viewMode,
  selectedPodId,
  onSelectPod,
  search,
  state,
  roster,
  onPatchCell,
}) {
  const [selectedEmpId, setSelectedEmpId] = useState(state.employees[0]?.id || 'emp-1');
  const [empSearch, setEmpSearch] = useState('');
  const [collapsedPods, setCollapsedPods] = useState({});
  const [hoveredCol, setHoveredCol] = useState(null);
  const [hoveredRow, setHoveredRow] = useState(null);
  const [editModal, setEditModal] = useState(null);

  const days = useMemo(() => getDaysList(yearMonth), [yearMonth]);
  const todayISO = useMemo(() => getTodayISO(), []);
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

  const togglePodCollapse = (podId) => {
    setCollapsedPods((prev) => ({ ...prev, [podId]: !prev[podId] }));
  };

  const renderTimelineTable = (employeesToRender) => (
    <div
      className="overflow-x-auto scrollbar-thin"
      onMouseLeave={() => {
        setHoveredCol(null);
        setHoveredRow(null);
      }}
    >
      <table className="min-w-full border-collapse">
        <thead>
          <tr className="bg-[#FAF9F6] border-b border-[#E6E3DA]">
            <th className="sticky left-0 z-20 bg-[#FAF9F6] text-left px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.04em] text-[#848078] min-w-[220px] border-r border-[#E6E3DA]">
              Associate
            </th>
            {days.map((d) => {
              const hol = holidayMap.get(d.dateISO);
              const isSun = d.dow === 0;
              const isToday = d.dateISO === todayISO;
              const isColHovered = hoveredCol === d.dateISO;
              return (
                <th
                  key={d.dateISO}
                  title={hol ? `${d.dateISO} • ${hol}` : d.dateISO}
                  className={`w-[34px] min-w-[34px] py-1.5 text-center border-r border-[#ECEAE3] transition-colors ${
                    isToday ? 'border-l-2 border-l-[#C84B31]/60' : ''
                  } ${
                    isColHovered
                      ? 'bg-[#EFECE4]'
                      : hol
                      ? 'bg-[#EAF2FA]/70'
                      : isSun
                      ? 'sunday-hatch'
                      : ''
                  }`}
                >
                  <div
                    className={`font-mono-num text-[11px] font-medium leading-tight inline-block px-1 rounded ${
                      isToday ? 'bg-[#161615] text-white' : hol ? 'text-[#2B5B84]' : 'text-[#141413]'
                    }`}
                  >
                    {d.day}
                  </div>
                  <div className="text-[10px] font-normal text-[#9A968C] leading-tight mt-0.5">
                    {d.dayName[0]}
                  </div>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {employeesToRender.map((emp) => {
            const asgs = empAssignmentsMap.get(emp.id) || [];
            const brandLabels = asgs.map((a) => brandMap.get(a.brandId)?.name || a.brandId).join(', ');
            const isRowHovered = hoveredRow === emp.id;
            return (
              <tr key={emp.id} className={isRowHovered ? 'bg-[#FAF9F5]' : 'bg-white'}>
                <td
                  className={`sticky left-0 z-10 px-3.5 py-1 border-r border-b border-[#ECEAE3] transition-colors ${
                    isRowHovered ? 'bg-[#FAF9F5]' : 'bg-white'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-semibold shrink-0 ${getAvatarTone(
                        emp.id
                      )}`}
                    >
                      {getInitials(emp.name)}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[12px] font-medium text-[#141413] truncate max-w-[160px] leading-tight">
                        {emp.name}
                      </div>
                      <div
                        className="text-[10px] text-[#848078] truncate max-w-[160px] leading-tight"
                        title={brandLabels}
                      >
                        {emp.role === 'Pod Lead' ? 'Pod Lead · Float' : brandLabels || 'Float Capacity'}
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
                  const isToday = d.dateISO === todayISO;
                  return (
                    <td
                      key={d.dateISO}
                      onMouseEnter={() => {
                        setHoveredCol(d.dateISO);
                        setHoveredRow(emp.id);
                      }}
                      className={`relative w-[34px] h-[38px] p-0 border-r border-b border-[#ECEAE3] ${
                        isToday ? 'border-l-2 border-l-[#C84B31]/60' : ''
                      } ${hol ? 'bg-[#EAF2FA]/35' : isSun ? 'sunday-hatch' : ''}`}
                    >
                      <button
                        onClick={() => openEdit(emp, d.dateISO)}
                        title={`${emp.name} · ${d.dateISO}: ${meta.label}${
                          cell?.note ? ` (${cell.note})` : ''
                        }`}
                        className={`absolute inset-[3px] rounded-[5px] flex items-center justify-center font-mono-num text-[11px] transition-transform duration-150 hover:scale-[1.06] ${
                          hasHard ? 'bg-[#FEF2F2] text-[#B42318] ring-1 ring-inset ring-[#E11D48]' : meta.cls
                        }`}
                      >
                        {hasHard && (
                          <span className="absolute top-[3px] right-[3px] w-[5px] h-[5px] rounded-full bg-[#E11D48]" />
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

  const filteredBrands = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return state.brands;
    return state.brands.filter((b) => b.name.toLowerCase().includes(q));
  }, [state.brands, search]);

  return (
    <div>
      {/* 1. COMPANY ROSTER */}
      {viewMode === 'company' && (
        <div className="space-y-4">
          {state.pods.map((pod) => {
            const podEmps = filteredEmployees.filter((e) => e.podId === pod.id);
            if (podEmps.length === 0) return null;
            const lead = empMap.get(pod.podLeadId);
            const podHard = (roster?.conflicts || []).filter(
              (c) => c.podId === pod.id && c.severity === 'HARD'
            ).length;
            const isCollapsed = Boolean(collapsedPods[pod.id]);
            return (
              <div
                key={pod.id}
                className="bg-white rounded-xl border border-[#E6E3DA] overflow-hidden"
              >
                <button
                  onClick={() => togglePodCollapse(pod.id)}
                  className="w-full px-4 py-2.5 bg-[#FAF9F6] border-b border-[#E6E3DA] flex items-center justify-between text-left hover:bg-[#F4F2EC] transition-colors"
                >
                  <div className="flex items-center gap-2 text-[13px]">
                    {isCollapsed ? (
                      <ChevronRight className="w-3.5 h-3.5 text-[#848078]" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-[#848078]" />
                    )}
                    <span className="font-semibold text-[#141413]">{pod.name}</span>
                    <span className="text-[#848078]">· Lead: {lead?.name || 'Unassigned'}</span>
                  </div>
                  <div className="flex items-center gap-3 text-[12px] font-mono-num">
                    <span className="text-[#848078]">{podEmps.length} staff</span>
                    <span className={podHard > 0 ? 'text-[#B42318] font-medium' : 'text-[#2D6A4F]'}>
                      {podHard > 0 ? `${podHard} gaps` : '0 gaps'}
                    </span>
                  </div>
                </button>
                {!isCollapsed && renderTimelineTable(podEmps)}
              </div>
            );
          })}
        </div>
      )}

      {/* 2. BY POD */}
      {viewMode === 'pod' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {state.pods.map((p) => (
              <button
                key={p.id}
                onClick={() => onSelectPod(p.id)}
                className={`px-3 py-1.5 rounded-lg text-[13px] font-medium transition-colors ${
                  selectedPodId === p.id
                    ? 'bg-[#161615] text-white'
                    : 'bg-white border border-[#E6E3DA] text-[#6B6860] hover:text-[#141413]'
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>
          {(() => {
            const pod = podMap.get(selectedPodId);
            const podEmps = state.employees.filter((e) => e.podId === selectedPodId && e.isActive !== false);
            const hardCount = (roster?.conflicts || []).filter(
              (c) => c.podId === selectedPodId && c.severity === 'HARD'
            ).length;
            const lead = empMap.get(pod?.podLeadId);
            return (
              <div className="bg-white rounded-xl border border-[#E6E3DA] overflow-hidden">
                <div className="px-4 py-2.5 bg-[#FAF9F6] border-b border-[#E6E3DA] flex flex-wrap items-center justify-between gap-2 text-[13px]">
                  <div>
                    <span className="font-semibold text-[#141413]">{pod?.name}</span>
                    <span className="text-[#848078] ml-2">· Lead: {lead?.name || 'None'}</span>
                  </div>
                  <div className="font-mono-num text-[12px] flex items-center gap-3">
                    <span className="text-[#848078]">{podEmps.length} Associates</span>
                    <span className={hardCount > 0 ? 'text-[#B42318] font-medium' : 'text-[#2D6A4F]'}>
                      {hardCount} Critical Gaps
                    </span>
                  </div>
                </div>
                {renderTimelineTable(podEmps)}
              </div>
            );
          })()}
        </div>
      )}

      {/* 3. BY BRAND */}
      {viewMode === 'brand' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredBrands.map((brand) => {
            const rule = RULE_LABEL[brand.defaultOperatingRule] || RULE_LABEL.NO_SUNDAYS_AND_HOLIDAYS;
            const pod = podMap.get(brand.podId);
            const assignedIds = [
              ...new Set(state.assignments.filter((a) => a.brandId === brand.id).map((a) => a.employeeId)),
            ];
            let gapDays = 0;
            return (
              <div
                key={brand.id}
                className="bg-white rounded-xl border border-[#E6E3DA] p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-[14px] font-semibold tracking-[-0.01em] text-[#141413]">
                        {brand.name}
                      </h3>
                      <span className={`px-2 py-0.5 rounded text-[11px] font-medium ${rule.cls}`}>
                        {rule.label}
                      </span>
                    </div>
                    <p className="text-[12px] text-[#848078] mt-0.5">{pod?.name}</p>
                  </div>
                  <div className="flex flex-wrap gap-1 justify-end">
                    {brand.processes.map((p) => (
                      <span
                        key={p.processCode}
                        className="px-1.5 py-0.5 rounded bg-[#FAF9F6] border border-[#E6E3DA] font-mono-num text-[11px] text-[#6B6860]"
                      >
                        {p.processCode}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Avatar Stack & Names */}
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="flex -space-x-1.5">
                    {assignedIds.map((eid) => {
                      const emp = empMap.get(eid);
                      if (!emp) return null;
                      return (
                        <span
                          key={eid}
                          title={emp.name}
                          className={`w-6 h-6 rounded-full ring-2 ring-white flex items-center justify-center text-[9px] font-semibold ${getAvatarTone(
                            eid
                          )}`}
                        >
                          {getInitials(emp.name)}
                        </span>
                      );
                    })}
                  </div>
                  <span className="text-[12px] text-[#6B6860] truncate">
                    {assignedIds.map((eid) => empMap.get(eid)?.name).filter(Boolean).join(', ')}
                  </span>
                </div>

                {/* Continuous 31-segment daily coverage bar */}
                <div>
                  <div className="flex items-center gap-[2px]">
                    {days.map((d) => {
                      const dayCov = roster?.coverageSummary?.[d.dateISO]?.[brand.id] || {};
                      const procs = Object.entries(dayCov);
                      const anyNoCov = procs.some(([, p]) => p.status === 'NO_COVERAGE');
                      const anyUnder = procs.some(([, p]) => p.status === 'UNDERSTAFFED');
                      const anyCov = procs.some(([, p]) => p.status === 'COVERED');
                      if (anyNoCov || anyUnder) gapDays++;
                      const totalAct = procs.reduce((s, [, p]) => s + p.actual, 0);
                      const totalReq = procs.reduce((s, [, p]) => s + p.required, 0);
                      const barCls = anyNoCov
                        ? 'bg-[#E11D48]'
                        : anyUnder
                        ? 'bg-[#D97706]'
                        : anyCov
                        ? 'bg-[#2D6A4F]/75'
                        : 'bg-[#E6E3DA]';
                      return (
                        <div
                          key={d.dateISO}
                          title={`${d.dateISO} (${d.dayName}): ${
                            totalReq === 0 ? 'Closed' : `${totalAct}/${totalReq} staff`
                          }`}
                          className={`flex-1 h-5 rounded-[2px] transition-transform duration-150 hover:scale-y-125 ${barCls}`}
                        />
                      );
                    })}
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono-num text-[#848078] mt-1.5">
                    <span>1</span>
                    <span className={gapDays > 0 ? 'text-[#B42318] font-medium' : 'text-[#2D6A4F]'}>
                      {gapDays > 0 ? `${gapDays} gap days` : '100% covered'}
                    </span>
                    <span>{days.length}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 4. BY PROCESS */}
      {viewMode === 'process' && (
        <div className="bg-white rounded-xl border border-[#E6E3DA] overflow-hidden">
          <div className="overflow-x-auto scrollbar-thin">
            <table className="min-w-full border-collapse">
              <thead>
                <tr className="bg-[#FAF9F6] border-b border-[#E6E3DA]">
                  <th className="sticky left-0 z-20 bg-[#FAF9F6] text-left px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-[#848078] min-w-[200px] border-r border-[#E6E3DA]">
                    Process (Actual / Req)
                  </th>
                  {days.map((d) => {
                    const hol = holidayMap.get(d.dateISO);
                    const isSun = d.dow === 0;
                    return (
                      <th
                        key={d.dateISO}
                        className={`w-[40px] min-w-[40px] py-1.5 text-center border-r border-[#ECEAE3] ${
                          hol ? 'bg-[#EAF2FA]/70' : isSun ? 'sunday-hatch' : ''
                        }`}
                      >
                        <div className="font-mono-num text-[11px] font-medium text-[#141413]">{d.day}</div>
                        <div className="text-[10px] text-[#9A968C]">{d.dayName[0]}</div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {state.processes.map((proc) => (
                  <tr key={proc.code} className="border-b border-[#ECEAE3]">
                    <td className="sticky left-0 z-10 bg-white px-4 py-2.5 border-r border-[#E6E3DA]">
                      <div className="font-mono-num text-[12px] font-semibold text-[#141413]">{proc.code}</div>
                      <div className="text-[11px] text-[#848078]">{proc.name}</div>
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
                        <td
                          key={d.dateISO}
                          className={`relative h-[44px] border-r border-[#ECEAE3] ${
                            d.dow === 0 ? 'sunday-hatch' : ''
                          }`}
                        >
                          <div
                            className={`absolute inset-[3px] rounded-[5px] flex items-center justify-center font-mono-num text-[11px] ${
                              req === 0
                                ? 'bg-[#F1EFEA]/70 text-[#9A968C]'
                                : ok
                                ? 'bg-[#EFF6F1] text-[#3A6B52]'
                                : 'bg-[#FCEAEA] text-[#B42318] font-semibold'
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

      {/* 5. BY ASSOCIATE (Clean Split Layout) */}
      {viewMode === 'employee' && (
        <div className="flex flex-col md:flex-row gap-4 items-start">
          {/* Left Compact Searchable Associate List */}
          <div className="w-full md:w-64 shrink-0 bg-white rounded-xl border border-[#E6E3DA] overflow-hidden">
            <div className="p-2.5 border-b border-[#E6E3DA] bg-[#FAF9F6]">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#9A968C] absolute left-2.5 top-2" />
                <input
                  value={empSearch}
                  onChange={(e) => setEmpSearch(e.target.value)}
                  placeholder="Find associate..."
                  className="w-full pl-8 pr-2.5 py-1 text-[12px] border border-[#E6E3DA] rounded-md bg-white focus:outline-none focus:border-[#141413]"
                />
              </div>
            </div>
            <div className="max-h-[540px] overflow-y-auto scrollbar-thin divide-y divide-[#F0EDE5]">
              {state.employees
                .filter((e) => e.name.toLowerCase().includes(empSearch.trim().toLowerCase()))
                .map((e) => {
                  const active = e.id === selectedEmpId;
                  return (
                    <button
                      key={e.id}
                      onClick={() => setSelectedEmpId(e.id)}
                      className={`w-full px-3 py-2 flex items-center gap-2.5 text-left transition-colors ${
                        active ? 'bg-[#EFECE5]' : 'hover:bg-[#FAF9F6]'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-semibold shrink-0 ${getAvatarTone(
                          e.id
                        )}`}
                      >
                        {getInitials(e.name)}
                      </span>
                      <div className="min-w-0">
                        <div className="text-[12px] font-medium text-[#141413] truncate">{e.name}</div>
                        <div className="text-[10px] text-[#848078] truncate">{e.role}</div>
                      </div>
                    </button>
                  );
                })}
            </div>
          </div>

          {/* Right Spacious 7-column Calendar */}
          {(() => {
            const emp = empMap.get(selectedEmpId);
            if (!emp) return null;
            const entries = roster?.entries?.[emp.id] || {};
            const counts = Object.values(entries).reduce((acc, c) => {
              acc[c.status] = (acc[c.status] || 0) + 1;
              return acc;
            }, {});
            const asgs = empAssignmentsMap.get(emp.id) || [];
            const firstDowMon = (days[0].dow + 6) % 7;

            return (
              <div className="flex-1 w-full bg-white p-5 rounded-xl border border-[#E6E3DA] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E6E3DA] pb-3.5">
                  <div>
                    <h3 className="text-[15px] font-semibold tracking-[-0.02em] text-[#141413]">
                      {emp.name}
                    </h3>
                    <p className="text-[12px] text-[#6B6860] mt-0.5">
                      {emp.role} · {podMap.get(emp.podId)?.name} · Preferred Off: {DAY_NAMES[emp.preferredOffDay]}
                    </p>
                    <p className="text-[12px] text-[#848078] mt-1">
                      {asgs.length
                        ? asgs.map((a) => `${brandMap.get(a.brandId)?.name} (${a.processCodes.join('/')})`).join(' · ')
                        : 'Float / Pod Lead Capacity'}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-[12px] font-mono-num text-[#6B6860]">
                    <span>
                      Working <strong className="text-[#141413]">{counts.WORKING || 0}</strong>
                    </span>
                    <span>
                      Off <strong className="text-[#141413]">{counts.WEEKLY_OFF || 0}</strong>
                    </span>
                    <span>
                      Leave <strong className="text-[#B42318]">{(counts.PLANNED_LEAVE || 0) + (counts.COMP_OFF || 0)}</strong>
                    </span>
                  </div>
                </div>

                <div>
                  <div className="grid grid-cols-7 gap-1.5 mb-1.5">
                    {MON_SUN_HEADERS.map((h) => (
                      <div
                        key={h}
                        className="text-center text-[11px] font-medium uppercase tracking-[0.04em] text-[#9A968C]"
                      >
                        {h}
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-1.5">
                    {Array.from({ length: firstDowMon }).map((_, idx) => (
                      <div key={`empty-${idx}`} className="h-16 rounded-lg bg-[#FAF9F6]" />
                    ))}
                    {days.map((d) => {
                      const cell = entries[d.dateISO];
                      const meta = STATUS_META[cell?.status] || STATUS_META.WORKING;
                      const hasHard = hardConflictByDateEmp.has(`${emp.id}::${d.dateISO}`);
                      return (
                        <button
                          key={d.dateISO}
                          onClick={() => openEdit(emp, d.dateISO)}
                          className={`h-16 p-2 rounded-lg text-left flex flex-col justify-between transition-transform duration-150 hover:scale-[1.02] ${
                            hasHard ? 'bg-[#FEF2F2] text-[#B42318] ring-1 ring-inset ring-[#E11D48]' : meta.cls
                          }`}
                        >
                          <div className="flex items-center justify-between font-mono-num text-[11px]">
                            <span>{d.day}</span>
                            <span className="font-semibold">{meta.short}</span>
                          </div>
                          <div className="text-[10px] truncate opacity-80">{cell?.note || meta.label}</div>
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
          <div className="bg-white rounded-xl border border-[#E6E3DA] shadow-xl max-w-md w-full p-5 space-y-4 animate-fade-slide">
            <div className="flex items-center justify-between border-b border-[#E6E3DA] pb-3">
              <div>
                <h3 className="text-[14px] font-semibold text-[#141413]">{editModal.employee.name}</h3>
                <p className="text-[12px] font-mono-num text-[#6B6860] mt-0.5">{editModal.date}</p>
              </div>
              <button onClick={() => setEditModal(null)} className="text-[#9A968C] hover:text-[#141413]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-[12px]">
              <div>
                <label className="block font-medium text-[#6B6860] mb-1">Schedule Status</label>
                <select
                  value={editModal.status}
                  onChange={(e) => setEditModal({ ...editModal, status: e.target.value })}
                  className="w-full border border-[#E6E3DA] rounded-lg px-3 py-2 bg-[#FAF9F6] font-mono-num text-[#141413]"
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
                    <label className="block font-medium text-[#6B6860] mb-1">Backup For Brand</label>
                    <select
                      value={editModal.backupForBrandId}
                      onChange={(e) => setEditModal({ ...editModal, backupForBrandId: e.target.value })}
                      className="w-full border border-[#E6E3DA] rounded-lg px-3 py-2 bg-[#FAF9F6]"
                    >
                      {state.brands.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-[#6B6860] mb-1">Backup Processes</label>
                    <div className="flex gap-2 flex-wrap">
                      {state.processes.map((p) => {
                        const checked = editModal.backupProcessCodes.includes(p.code);
                        return (
                          <label
                            key={p.code}
                            className="flex items-center gap-1.5 font-mono-num bg-[#FAF9F6] border border-[#E6E3DA] px-2.5 py-1 rounded-md cursor-pointer"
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
                <label className="block font-medium text-[#6B6860] mb-1">Note</label>
                <input
                  value={editModal.note}
                  onChange={(e) => setEditModal({ ...editModal, note: e.target.value })}
                  placeholder="Optional reason or shift note"
                  className="w-full border border-[#E6E3DA] rounded-lg px-3 py-2 bg-[#FAF9F6]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setEditModal(null)}
                className="px-3.5 py-1.5 text-[12px] font-medium rounded-lg border border-[#E6E3DA] text-[#6B6860] hover:text-[#141413]"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveModal}
                className="px-4 py-1.5 text-[12px] font-medium rounded-lg bg-[#161615] text-white hover:bg-[#27272A]"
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
