import React, { useEffect, useState } from 'react';
import { X, ShieldCheck, UserPlus } from 'lucide-react';
import { api } from '../api.js';

export default function ConflictDrawer({
  isOpen,
  onClose,
  yearMonth,
  conflicts,
  pods,
  initialSeverity = 'HARD',
  onAssignBackup,
}) {
  const [severityFilter, setSeverityFilter] = useState(initialSeverity);
  const [podFilter, setPodFilter] = useState('ALL');
  const [candidatesByConflict, setCandidatesByConflict] = useState({});
  const [loadingId, setLoadingId] = useState(null);

  useEffect(() => {
    if (isOpen) setSeverityFilter(initialSeverity);
  }, [isOpen, initialSeverity]);

  if (!isOpen) return null;

  const filtered = (conflicts || []).filter((c) => {
    if (severityFilter !== 'ALL' && c.severity !== severityFilter) return false;
    if (podFilter !== 'ALL' && c.podId !== podFilter) return false;
    return true;
  });

  const handleFindBackup = async (conflict) => {
    setLoadingId(conflict.id);
    try {
      const pCode = conflict.processCode === 'MULTI' ? 'CS' : conflict.processCode;
      const res = await api.getBackups(yearMonth, {
        brandId: conflict.brandId,
        processCode: pCode,
        date: conflict.date,
      });
      setCandidatesByConflict((prev) => ({ ...prev, [conflict.id]: res.candidates || [] }));
    } finally {
      setLoadingId(null);
    }
  };

  const handleAssign = async (conflict, cand) => {
    const pCode = conflict.processCode === 'MULTI' ? 'CS' : conflict.processCode;
    await onAssignBackup({
      employeeId: cand.employeeId,
      date: conflict.date,
      brandId: conflict.brandId,
      processCode: pCode,
    });
    setCandidatesByConflict((prev) => {
      const next = { ...prev };
      delete next[conflict.id];
      return next;
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/20 backdrop-blur-[2px]">
      <div className="w-full max-w-xl bg-[#F7F6F2] h-full border-l border-[#E6E2D8] shadow-2xl flex flex-col animate-slide-right">
        <div className="p-5 bg-white border-b border-[#E6E2D8] flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[#18181B]">Conflicts & Resolution Center</h2>
            <p className="text-xs font-mono-num text-[#6B6860] mt-0.5">
              {conflicts.filter((c) => c.severity === 'HARD').length} Hard Errors •{' '}
              {conflicts.filter((c) => c.severity === 'SOFT').length} Soft Warnings
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-[#9A968C] hover:text-[#18181B] hover:bg-[#EFECE6]">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-[#E6E2D8] flex flex-wrap items-center justify-between gap-2 bg-[#FAF9F6]">
          <div className="flex gap-1 bg-[#EFECE6] p-1 rounded-lg">
            {['HARD', 'SOFT', 'ALL'].map((sev) => (
              <button
                key={sev}
                onClick={() => setSeverityFilter(sev)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all ${
                  severityFilter === sev ? 'bg-white text-[#18181B] shadow-sm' : 'text-[#6B6860] hover:text-[#18181B]'
                }`}
              >
                {sev === 'HARD' ? 'Hard Errors' : sev === 'SOFT' ? 'Soft Warnings' : 'All'}
              </button>
            ))}
          </div>
          <select
            value={podFilter}
            onChange={(e) => setPodFilter(e.target.value)}
            className="text-xs border border-[#E6E2D8] rounded-lg px-2.5 py-1.5 bg-white text-[#18181B]"
          >
            <option value="ALL">All Pods</option>
            {pods.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3 scrollbar-thin">
          {filtered.length === 0 && (
            <div className="text-center py-14 text-[#6B6860] text-sm bg-white rounded-2xl border border-[#E6E2D8]">
              <ShieldCheck className="w-10 h-10 text-[#2D6A4F] mx-auto mb-2" />
              No conflicts match this filter.
            </div>
          )}

          {filtered.map((c) => {
            const isHard = c.severity === 'HARD';
            const canFindBackup =
              isHard && c.brandId && ['NO_COVERAGE', 'UNDERSTAFFED', 'MULTI_BRAND_RIPPLE'].includes(c.code);
            const cands = candidatesByConflict[c.id];

            return (
              <div
                key={c.id}
                className="p-4 rounded-2xl bg-white border border-[#E6E2D8] shadow-[0_1px_2px_rgba(24,24,27,0.04)]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-full ${isHard ? 'bg-[#DC2626]' : 'bg-[#D97706]'}`}
                    />
                    <span
                      className={`font-mono-num text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                        isHard ? 'bg-[#FDECEC] text-[#B42318]' : 'bg-[#FEF6E4] text-[#9A5B13]'
                      }`}
                    >
                      {c.code}
                    </span>
                    <span className="font-mono-num text-xs text-[#6B6860]">{c.date}</span>
                  </div>
                  {canFindBackup && (
                    <button
                      onClick={() => handleFindBackup(c)}
                      disabled={loadingId === c.id}
                      className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#C84B31] text-white text-xs font-semibold hover:bg-[#B03E26] active:scale-[0.98] transition-all disabled:opacity-50"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      {loadingId === c.id ? 'Finding...' : 'Find Backup'}
                    </button>
                  )}
                </div>

                <p className="text-xs text-[#18181B] mt-2 font-medium leading-relaxed">{c.message}</p>
                <p className="text-[11px] text-[#9A968C] mt-1">Suggested: {c.suggestedAction}</p>

                {cands && (
                  <div className="mt-3 pt-3 border-t border-[#E6E2D8] space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#6B6860]">
                      Ranked Backup Candidates
                    </div>
                    {cands.length === 0 && (
                      <div className="text-xs text-[#B42318]">No eligible backup candidates found for this date.</div>
                    )}
                    {cands.map((cand) => (
                      <div
                        key={cand.employeeId}
                        className="flex items-center justify-between bg-[#FAF9F6] p-2.5 rounded-xl border border-[#E6E2D8]"
                      >
                        <div>
                          <div className="flex items-center gap-2 text-xs font-semibold text-[#18181B]">
                            <span>{cand.name}</span>
                            <span className="font-mono-num text-[10px] px-1.5 py-0.5 rounded bg-[#EFECE6] text-[#6B6860]">
                              Score {cand.score}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {cand.tags.map((t) => (
                              <span
                                key={t}
                                className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                                  t.includes('Impacts')
                                    ? 'bg-[#FDECEC] text-[#B42318]'
                                    : 'bg-[#E8F5F3] text-[#0F5C54]'
                                }`}
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                        </div>
                        <button
                          onClick={() => handleAssign(c, cand)}
                          className="px-3 py-1.5 rounded-lg bg-[#18181B] text-white text-xs font-semibold hover:bg-[#27272A] active:scale-[0.98] transition-all shrink-0"
                        >
                          Assign Backup
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
