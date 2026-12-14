import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Search,
  MoreHorizontal,
  Download,
  RotateCcw,
  RefreshCw,
  Settings,
  Building2,
  Layers,
  Briefcase,
  Cpu,
  User,
} from 'lucide-react';
import { api } from './api.js';
import RosterGrid from './components/RosterGrid.jsx';
import ConflictDrawer from './components/ConflictDrawer.jsx';
import ChangeSimulator from './components/ChangeSimulator.jsx';
import ConfigManager from './components/ConfigManager.jsx';

function getCurrentYM() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabel(ym) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function stepMonth(ym, delta) {
  const [y, m] = ym.split('-').map(Number);
  const dt = new Date(y, m - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

const VIEW_ITEMS = [
  { id: 'company', label: 'Company Roster', icon: Building2 },
  { id: 'pod', label: 'By Pod', icon: Layers },
  { id: 'brand', label: 'By Brand', icon: Briefcase },
  { id: 'process', label: 'By Process', icon: Cpu },
  { id: 'employee', label: 'By Associate', icon: User },
];

const LEGEND_ITEMS = [
  { label: 'Working', swatch: 'bg-[#EFF6F1] border border-[#C6DFCD]' },
  { label: 'Off', swatch: 'bg-[#F1EFEA] border border-[#DCD8CE]' },
  { label: 'Holiday', swatch: 'bg-[#EAF2FA] border border-[#C4DBF0]' },
  { label: 'Leave', swatch: 'bg-[#FCEAEA] border border-[#F2C0C0]' },
  { label: 'Comp-Off', swatch: 'bg-[#FEF5DF] border border-[#F0D99E]' },
  { label: 'Backup', swatch: 'bg-[#E4F4F1] border border-[#9ED6CC]' },
];

export default function App() {
  const [yearMonth, setYearMonth] = useState(getCurrentYM());
  const [activeTab, setActiveTab] = useState('roster'); // 'roster' | 'config'
  const [viewMode, setViewMode] = useState('company');
  const [selectedPodId, setSelectedPodId] = useState('pod-1');
  const [search, setSearch] = useState('');
  const [state, setState] = useState(null);
  const [roster, setRoster] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerSeverity, setDrawerSeverity] = useState('HARD');
  const [simOpen, setSimOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  const loadAll = async (ym = yearMonth) => {
    setLoading(true);
    try {
      const [st, ros] = await Promise.all([api.getState(), api.getRoster(ym)]);
      setState(st);
      setRoster(ros);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll(yearMonth);
  }, [yearMonth]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleGenerate = async () => {
    setBusy(true);
    try {
      const ros = await api.generateRoster(yearMonth, false);
      setRoster(ros);
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    setMenuOpen(false);
    setBusy(true);
    try {
      await api.resetDemo();
      await loadAll(yearMonth);
    } finally {
      setBusy(false);
    }
  };

  const handlePatchCell = async (payload) => {
    const res = await api.patchCell(yearMonth, payload);
    setRoster(res.roster);
  };

  const handleAssignBackup = async ({ employeeId, date, brandId, processCode }) => {
    await handlePatchCell({
      employeeId,
      date,
      status: 'BACKUP_COVER',
      backupForBrandId: brandId,
      backupProcessCodes: [processCode],
      note: `Backup for ${brandId} (${processCode})`,
    });
  };

  const handleSimulate = async (payload) => {
    const res = await api.simulateLeave(yearMonth, payload);
    setRoster(res.roster);
    const st = await api.getState();
    setState(st);
    return res;
  };

  const openDrawer = (sev = 'HARD') => {
    setDrawerSeverity(sev);
    setDrawerOpen(true);
  };

  if (loading || !state || !roster) {
    return (
      <div className="h-screen flex items-center justify-center bg-[#F6F5F1] text-[#6B6860] text-[13px]">
        <div className="flex items-center gap-2.5">
          <span className="w-2 h-2 rounded-full bg-[#C84B31] animate-pulse" />
          Loading RosterOps workspace...
        </div>
      </div>
    );
  }

  const stats = roster.meta?.stats || {};
  const coveragePct = stats.coveragePct ?? 100;
  const hardCount = stats.hardCount ?? 0;
  const softCount = stats.softCount ?? 0;
  const activeTitle =
    activeTab === 'config'
      ? 'Operations Setup'
      : VIEW_ITEMS.find((v) => v.id === viewMode)?.label || 'Company Roster';

  return (
    <div className="h-screen flex overflow-hidden bg-[#F6F5F1] text-[#141413]">
      {/* Slim Left Navigation Rail */}
      <aside className="w-[228px] shrink-0 bg-[#FBFBF9] border-r border-[#E6E3DA] flex flex-col justify-between select-none">
        <div className="p-3.5 space-y-6 overflow-y-auto scrollbar-thin">
          {/* Top Brand Block */}
          <div className="flex items-center gap-2.5 px-1.5 pt-0.5">
            <div className="w-7 h-7 rounded-lg bg-[#141413] flex items-center justify-center shrink-0">
              <div className="grid grid-cols-2 gap-[3px]">
                <span className="w-1 h-1 rounded-[1px] bg-[#FBFBF9]" />
                <span className="w-1 h-1 rounded-[1px] bg-[#C84B31]" />
                <span className="w-1 h-1 rounded-[1px] bg-[#9A968C]" />
                <span className="w-1 h-1 rounded-[1px] bg-[#FBFBF9]" />
              </div>
            </div>
            <div className="leading-tight">
              <div className="text-[15px] font-semibold tracking-[-0.02em] text-[#141413]">
                RosterOps
              </div>
              <div className="text-[11px] text-[#848078]">D2C Ops</div>
            </div>
          </div>

          {/* Primary Section: VIEWS */}
          <div className="space-y-1">
            <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#9A968C]">
              Views
            </div>
            {VIEW_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === 'roster' && viewMode === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab('roster');
                    setViewMode(item.id);
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 text-[13px] rounded-lg transition-colors duration-150 ${
                    isActive
                      ? 'bg-[#EFECE5] text-[#141413] font-medium'
                      : 'text-[#6B6860] hover:bg-[#F3F1EC] hover:text-[#141413]'
                  }`}
                >
                  <Icon className="w-[15px] h-[15px] shrink-0 opacity-80" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Pods Quick-Jump Section */}
          <div className="space-y-1">
            <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#9A968C]">
              Pods
            </div>
            {state.pods.map((pod) => {
              const podGaps = (roster.conflicts || []).filter(
                (c) => c.podId === pod.id && c.severity === 'HARD'
              ).length;
              const isPodActive =
                activeTab === 'roster' && viewMode === 'pod' && selectedPodId === pod.id;
              const shortPodName = pod.name.split(' (')[0];
              return (
                <button
                  key={pod.id}
                  onClick={() => {
                    setSelectedPodId(pod.id);
                    setViewMode('pod');
                    setActiveTab('roster');
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 text-[13px] rounded-lg transition-colors duration-150 ${
                    isPodActive
                      ? 'bg-[#EFECE5] text-[#141413] font-medium'
                      : 'text-[#6B6860] hover:bg-[#F3F1EC] hover:text-[#141413]'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        podGaps > 0 ? 'bg-[#E11D48]' : 'bg-[#2D6A4F]'
                      }`}
                    />
                    <span className="truncate">{shortPodName}</span>
                  </span>
                  <span
                    className={`font-mono-num text-[11px] ${
                      podGaps > 0 ? 'text-[#B42318] font-medium' : 'text-[#9A968C]'
                    }`}
                  >
                    {podGaps}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom Section: ADMIN */}
        <div className="p-3.5 border-t border-[#E6E3DA] space-y-2">
          <div className="px-2 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#9A968C]">
            Admin
          </div>
          <button
            onClick={() => setActiveTab('config')}
            className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 text-[13px] rounded-lg transition-colors duration-150 ${
              activeTab === 'config'
                ? 'bg-[#EFECE5] text-[#141413] font-medium'
                : 'text-[#6B6860] hover:bg-[#F3F1EC] hover:text-[#141413]'
            }`}
          >
            <Settings className="w-[15px] h-[15px] shrink-0 opacity-80" />
            <span>Operations Setup</span>
          </button>
          <div className="px-2.5 pt-1 text-[11px] text-[#9A968C] font-mono-num">
            {stats.activeStaff ?? state.employees.length} Staff · {state.brands.length} Brands
          </div>
        </div>
      </aside>

      {/* Right Main Pane */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Compact Top Command Header */}
        <header className="h-[56px] shrink-0 bg-white border-b border-[#E6E3DA] px-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <h1 className="text-[15px] font-semibold tracking-[-0.02em] text-[#141413] truncate">
              {activeTitle}
            </h1>
            <div className="inline-flex items-center h-8 rounded-lg border border-[#E6E3DA] bg-[#FAF9F6] px-1">
              <button
                onClick={() => setYearMonth(stepMonth(yearMonth, -1))}
                title="Previous month"
                className="p-1 text-[#6B6860] hover:text-[#141413] rounded transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <label className="relative px-2 text-[13px] font-medium text-[#141413] cursor-pointer select-none">
                {formatMonthLabel(yearMonth)}
                <input
                  type="month"
                  value={yearMonth}
                  onChange={(e) => e.target.value && setYearMonth(e.target.value)}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full"
                />
              </label>
              <button
                onClick={() => setYearMonth(stepMonth(yearMonth, 1))}
                title="Next month"
                className="p-1 text-[#6B6860] hover:text-[#141413] rounded transition-colors"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {activeTab === 'roster' && (viewMode === 'company' || viewMode === 'brand') && (
              <div className="relative hidden sm:block">
                <Search className="w-3.5 h-3.5 text-[#9A968C] absolute left-2.5 top-2.5" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={viewMode === 'brand' ? 'Filter brands...' : 'Filter associates...'}
                  className="w-52 h-8 pl-8 pr-2.5 text-[13px] border border-[#E6E3DA] rounded-lg bg-[#FAF9F6] text-[#141413] placeholder:text-[#9A968C] focus:outline-none focus:bg-white focus:border-[#141413] transition-colors"
                />
              </div>
            )}

            <button
              onClick={() => setSimOpen(true)}
              className="inline-flex items-center gap-2 h-8 px-3 text-[13px] font-medium rounded-lg border border-[#DDD9CE] bg-white text-[#141413] hover:bg-[#FAF9F6] transition-colors"
            >
              <span className="w-2 h-2 rounded-full bg-[#C84B31]" />
              Simulate Leave
            </button>

            <button
              onClick={handleGenerate}
              disabled={busy}
              className="inline-flex items-center gap-1.5 h-8 px-3.5 text-[13px] font-medium rounded-lg bg-[#161615] text-white hover:bg-[#27272A] transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
              Generate Roster
            </button>

            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setMenuOpen((o) => !o)}
                aria-label="More actions"
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#E6E3DA] text-[#6B6860] hover:text-[#141413] hover:bg-[#FAF9F6] transition-colors"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
              {menuOpen && (
                <div className="absolute right-0 mt-1.5 w-44 bg-white rounded-xl border border-[#E6E3DA] shadow-lg py-1 z-40 animate-fade-slide">
                  <a
                    href={api.exportCsvUrl(yearMonth)}
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 px-3 py-1.5 text-[13px] text-[#141413] hover:bg-[#F6F5F1]"
                  >
                    <Download className="w-3.5 h-3.5 text-[#6B6860]" />
                    Export CSV
                  </a>
                  <button
                    onClick={handleReset}
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-[13px] text-[#B42318] hover:bg-[#FEF2F2] text-left"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset Demo Data
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Unified Telemetry Strip */}
        <div className="h-[44px] shrink-0 bg-[#FAF9F6] border-b border-[#E6E3DA] px-5 flex items-center justify-between gap-4 text-[13px] overflow-x-auto scrollbar-thin">
          <div className="flex items-center gap-4 shrink-0">
            {/* Coverage */}
            <div className="flex items-center gap-2.5">
              <span className="text-[#6B6860]">Coverage</span>
              <span className="font-mono-num font-semibold text-[#141413]">{coveragePct}%</span>
              <div className="w-20 h-1.5 rounded-full bg-[#E6E3DA] overflow-hidden">
                <div
                  className="h-full bg-[#2D6A4F] transition-all duration-200"
                  style={{ width: `${Math.min(100, coveragePct)}%` }}
                />
              </div>
              <span className="font-mono-num text-[11px] text-[#848078]">
                {stats.coveredSlots ?? 0}/{stats.totalRequiredSlots ?? 0}
              </span>
            </div>

            <div className="h-4 w-px bg-[#E5E2D9]" />

            {/* Blocking Gaps */}
            <button
              onClick={() => openDrawer('HARD')}
              className="inline-flex items-center gap-2 px-2 py-0.5 rounded-md hover:bg-[#EFECE5] transition-colors"
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  hardCount > 0 ? 'bg-[#E11D48] animate-pulse' : 'bg-[#2D6A4F]'
                }`}
              />
              <span className={`font-mono-num font-medium ${hardCount > 0 ? 'text-[#B42318]' : 'text-[#2D6A4F]'}`}>
                {hardCount} {hardCount === 1 ? 'Gap' : 'Gaps'}
              </span>
              <span className="text-[#6B6860] text-[12px]">· Resolve →</span>
            </button>

            <div className="h-4 w-px bg-[#E5E2D9]" />

            {/* Warnings */}
            <button
              onClick={() => openDrawer('SOFT')}
              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md hover:bg-[#EFECE5] transition-colors"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#D97706]" />
              <span className="font-mono-num text-[#6B6860]">{softCount} Warnings</span>
            </button>
          </div>

          {/* Right Minimalist Key Legend */}
          <div className="hidden lg:flex items-center gap-3.5 shrink-0 text-[11px] text-[#6B6860]">
            {LEGEND_ITEMS.map((item) => (
              <span key={item.label} className="inline-flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-[2px] ${item.swatch}`} />
                {item.label}
              </span>
            ))}
          </div>
        </div>

        {/* Scrollable Workspace Body */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden p-5 scrollbar-thin">
          {activeTab === 'roster' ? (
            <RosterGrid
              yearMonth={yearMonth}
              viewMode={viewMode}
              selectedPodId={selectedPodId}
              onSelectPod={setSelectedPodId}
              search={search}
              state={state}
              roster={roster}
              onPatchCell={handlePatchCell}
            />
          ) : (
            <ConfigManager state={state} onRefresh={() => loadAll(yearMonth)} />
          )}
        </main>
      </div>

      <ConflictDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        yearMonth={yearMonth}
        conflicts={roster.conflicts || []}
        pods={state.pods}
        initialSeverity={drawerSeverity}
        onAssignBackup={handleAssignBackup}
      />

      <ChangeSimulator
        isOpen={simOpen}
        onClose={() => setSimOpen(false)}
        yearMonth={yearMonth}
        state={state}
        onSimulate={handleSimulate}
        onAssignBackup={handleAssignBackup}
      />
    </div>
  );
}
