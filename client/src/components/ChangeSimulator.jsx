import React, { useState } from 'react';
import { X, Zap, CheckCircle2, AlertOctagon, ArrowRight } from 'lucide-react';

export default function ChangeSimulator({
  isOpen,
  onClose,
  yearMonth,
  state,
  onSimulate,
  onAssignBackup,
}) {
  const defaultDate = `${yearMonth}-16`;
  const [employeeId, setEmployeeId] = useState('emp-2');
  const [startDate, setStartDate] = useState(defaultDate);
  const [endDate, setEndDate] = useState(defaultDate);
  const [type, setType] = useState('PLANNED_LEAVE');
  const [reason, setReason] = useState('Urgent unplanned leave');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const findWeekdayInMonth = (dayNum) => {
    const [y, m] = yearMonth.split('-').map(Number);
    const maxD = new Date(y, m, 0).getDate();
    for (let d = dayNum; d <= maxD; d++) {
      const dt = new Date(y, m - 1, d, 12, 0, 0);
      if (dt.getDay() >= 1 && dt.getDay() <= 5) {
        return `${yearMonth}-${String(d).padStart(2, '0')}`;
      }
    }
    return `${yearMonth}-10`;
  };

  const applyPreset1 = () => {
    const d = findWeekdayInMonth(16);
    setEmployeeId('emp-2');
    setStartDate(d);
    setEndDate(d);
    setType('PLANNED_LEAVE');
    setReason('Preset 1: Single-resource brand employee unavailable');
    setReport(null);
  };

  const applyPreset2 = () => {
    const d = findWeekdayInMonth(18);
    setEmployeeId('emp-32');
    setStartDate(d);
    setEndDate(d);
    setType('COMP_OFF');
    setReason('Preset 2: 1 of 3 teammates on multi-employee brand unavailable');
    setReport(null);
  };

  const expandDates = (start, end) => {
    const res = [];
    const cur = new Date(`${start}T12:00:00`);
    const last = new Date(`${end}T12:00:00`);
    while (cur <= last && res.length < 14) {
      res.push(cur.toISOString().slice(0, 10));
      cur.setDate(cur.getDate() + 1);
    }
    return res;
  };

  const handleRun = async () => {
    setLoading(true);
    try {
      const dates = expandDates(startDate, endDate);
      const data = await onSimulate({ employeeId, dates, type, reason });
      setReport(data.impactReport);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/20 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-[#E6E2D8] shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col animate-fade-slide">
        <div className="p-5 border-b border-[#E6E2D8] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#FDF2EF] text-[#C84B31] flex items-center justify-center">
              <Zap className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#18181B]">Post-Generation Change Simulator</h2>
              <p className="text-xs text-[#6B6860]">Simulate urgent leave or comp-off and inspect live impact diff</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-[#9A968C] hover:text-[#18181B] hover:bg-[#EFECE6]">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 scrollbar-thin">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={applyPreset1}
              className="px-3 py-1.5 rounded-lg bg-[#FDF2EF] border border-[#F5D0C7] text-[#C84B31] text-xs font-semibold hover:bg-[#FBE4DD] transition-colors"
            >
              Preset 1: Single-Resource Gap (GlowAura)
            </button>
            <button
              onClick={applyPreset2}
              className="px-3 py-1.5 rounded-lg bg-[#F1F6F3] border border-[#CDE0D5] text-[#2D6A4F] text-xs font-semibold hover:bg-[#E4EFE8] transition-colors"
            >
              Preset 2: Multi-Employee Teammate Cover (VitalFuel)
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-[#6B6860] mb-1">Associate</label>
              <select
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                className="w-full border border-[#E6E2D8] rounded-lg px-3 py-2 bg-[#FAF9F6]"
              >
                {state.employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name} ({e.podId})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#6B6860] mb-1">Leave Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full border border-[#E6E2D8] rounded-lg px-3 py-2 bg-[#FAF9F6] font-mono-num"
              >
                <option value="PLANNED_LEAVE">PLANNED_LEAVE</option>
                <option value="COMP_OFF">COMP_OFF</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#6B6860] mb-1">Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full border border-[#E6E2D8] rounded-lg px-3 py-1.5 bg-[#FAF9F6] font-mono-num"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#6B6860] mb-1">End Date</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full border border-[#E6E2D8] rounded-lg px-3 py-1.5 bg-[#FAF9F6] font-mono-num"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#6B6860] mb-1">Reason</label>
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full border border-[#E6E2D8] rounded-lg px-3 py-2 text-xs bg-[#FAF9F6]"
            />
          </div>

          <button
            onClick={handleRun}
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-[#C84B31] text-white text-xs font-semibold hover:bg-[#B03E26] active:scale-[0.99] transition-all disabled:opacity-50"
          >
            {loading ? 'Simulating & Re-validating...' : 'Apply Change & Analyze Impact'}
          </button>

          {report && (
            <div className="border-t border-[#E6E2D8] pt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E6E2D8]">
                  <div className="text-[11px] uppercase tracking-wider text-[#6B6860] font-semibold">
                    Coverage % (Before → After)
                  </div>
                  <div className="text-base font-bold font-mono-num text-[#18181B] flex items-center gap-2 mt-1">
                    <span>{report.before.coveragePct}%</span>
                    <ArrowRight className="w-4 h-4 text-[#9A968C]" />
                    <span className={report.after.coveragePct < report.before.coveragePct ? 'text-[#B42318]' : 'text-[#2D6A4F]'}>
                      {report.after.coveragePct}%
                    </span>
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E6E2D8]">
                  <div className="text-[11px] uppercase tracking-wider text-[#6B6860] font-semibold">
                    Hard Conflicts (Before → After)
                  </div>
                  <div className="text-base font-bold font-mono-num text-[#18181B] flex items-center gap-2 mt-1">
                    <span>{report.before.hardCount}</span>
                    <ArrowRight className="w-4 h-4 text-[#9A968C]" />
                    <span className={report.after.hardCount > report.before.hardCount ? 'text-[#B42318]' : 'text-[#2D6A4F]'}>
                      {report.after.hardCount}
                    </span>
                  </div>
                </div>
              </div>

              {report.coveredByTeammates ? (
                <div className="p-3.5 rounded-xl bg-[#F1F6F3] border border-[#CDE0D5] flex items-center gap-2.5 text-xs text-[#2D6A4F] font-medium">
                  <CheckCircle2 className="w-5 h-5 text-[#2D6A4F] shrink-0" />
                  Zero new hard conflicts! Remaining teammates satisfy minimum brand staffing.
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="text-xs font-bold text-[#B42318] flex items-center gap-1.5">
                    <AlertOctagon className="w-4 h-4" />
                    {report.newlyCreatedConflicts.length} New Coverage Gap(s) Detected
                  </div>
                  {report.recommendations.map((rec) => (
                    <div key={rec.conflictId} className="p-3.5 rounded-xl bg-[#FDF2EF] border border-[#F5D0C7] space-y-2">
                      <div className="text-xs font-semibold text-[#18181B] font-mono-num">
                        {rec.brandName} ({rec.processCode}) • {rec.date}
                      </div>
                      <div className="space-y-1.5">
                        {rec.candidates.map((cand) => (
                          <div
                            key={cand.employeeId}
                            className="flex items-center justify-between bg-white p-2.5 rounded-lg border border-[#E6E2D8] text-xs"
                          >
                            <div>
                              <span className="font-semibold text-[#18181B]">{cand.name}</span>{' '}
                              <span className="text-[#6B6860]">({cand.tags.join(' • ')})</span>
                            </div>
                            <button
                              onClick={async () => {
                                await onAssignBackup({
                                  employeeId: cand.employeeId,
                                  date: rec.date,
                                  brandId: rec.brandId,
                                  processCode: rec.processCode,
                                });
                                onClose();
                              }}
                              className="px-3 py-1 rounded-lg bg-[#18181B] text-white font-semibold hover:bg-[#27272A]"
                            >
                              Assign 1-Click Backup
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
