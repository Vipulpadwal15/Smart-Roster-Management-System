import React, { useEffect, useState } from 'react';
import {
  Calendar,
  RefreshCw,
  Zap,
  Download,
  RotateCcw,
  Users,
  CheckCircle2,
  ArrowRight,
  Layers,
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

export default function App() {
  const [yearMonth, setYearMonth] = useState(getCurrentYM());
  const [activeTab, setActiveTab] = useState('roster'); // 'roster' | 'config'
  const [state, setState] = useState(null);
  const [roster, setRoster] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerSeverity, setDrawerSeverity] = useState('HARD');
  const [simOpen, setSimOpen] = useState(false);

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
      <div className="min-h-screen flex items-center justify-center bg-[#F7F6F2] text-[#6B6860] text-sm">
        <div className="flex items-center gap-2.5">
          <div className="w-2.5 h-2.5 rounded-full bg-[#C84B31] animate-pulse" />
          Loading RosterOps workspace...
        </div>
      </div>
    );
  }

  const stats = roster.meta?.stats || {};
  const coveragePct = stats.coveragePct ?? 100;
  const hardCount = stats.hardCount ?? 0;
  const softCount = stats.softCount ?? 0;

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-[#18181B]">
      {/* Architectural Top Bar */}
      <header className="sticky top-0 z-30 bg-[#F7F6F2]/90 backdrop-blur-md border-b border-[#E6E2D8]">
        <div className="max-w-[1600px] mx-auto px-5 py-3 flex flex-wrap items-center justify-between gap-4">
          {/* Left: Brand Mark */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#18181B] flex items-center justify-center shadow-[0_1px_2px_rgba(24,24,27,0.12)] relative overflow-hidden">
              <div className="grid grid-cols-2 gap-1">
                <span className="w-1.5 h-1.5 rounded-[2px] bg-[#F7F6F2]" />
                <span className="w-1.5 h-1.5 rounded-[2px] bg-[#C84B31]" />
                <span className="w-1.5 h-1.5 rounded-[2px] bg-[#9A968C]" />
                <span className="w-1.5 h-1.5 rounded-[2px] bg-[#F7F6F2]" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-[15px] font-bold tracking-tight text-[#18181B]">RosterOps</h1>
                <span className="text-[10px] font-mono-num uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#EFECE6] text-[#6B6860]">
                  D2C CX
                </span>
              </div>
              <p className="text-[11px] text-[#6B6860]">Smart Roster Management System</p>
            </div>
          </div>

          {/* Center: Segmented Pill Switcher */}
          <div className="flex items-center bg-[#EFECE6] p-1 rounded-xl border border-[#E6E2D8]">
            <button
              onClick={() => setActiveTab('roster')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 ${
                activeTab === 'roster'
                  ? 'bg-white text-[#18181B] shadow-[0_1px_2px_rgba(24,24,27,0.06)]'
                  : 'text-[#6B6860] hover:text-[#18181B]'
              }`}
            >
              Roster Workspace
            </button>
            <button
              onClick={() => setActiveTab('config')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 ${
                activeTab === 'config'
                  ? 'bg-white text-[#18181B] shadow-[0_1px_2px_rgba(24,24,27,0.06)]'
                  : 'text-[#6B6860] hover:text-[#18181B]'
              }`}
            >
              Operations Setup
            </button>
          </div>

          {/* Right: Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-lg border border-[#E6E2D8] shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
              <Calendar className="w-3.5 h-3.5 text-[#6B6860]" />
              <input
                type="month"
                value={yearMonth}
                onChange={(e) => setYearMonth(e.target.value)}
                className="bg-transparent text-xs font-mono-num font-medium text-[#18181B] outline-none cursor-pointer"
              />
            </div>

            <button
              onClick={handleGenerate}
              disabled={busy}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#18181B] text-white text-xs font-semibold hover:bg-[#27272A] active:scale-[0.98] transition-all disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
              Generate Roster
            </button>

            <button
              onClick={() => setSimOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#C84B31] text-white text-xs font-semibold hover:bg-[#B03E26] active:scale-[0.98] transition-all"
            >
              <Zap className="w-3.5 h-3.5" />
              Simulate Change
            </button>

            <a
              href={api.exportCsvUrl(yearMonth)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[#6B6860] hover:text-[#18181B] hover:bg-[#EFECE6] text-xs font-medium transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </a>

            <button
              onClick={handleReset}
              disabled={busy}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[#6B6860] hover:text-[#18181B] hover:bg-[#EFECE6] text-xs font-medium transition-colors disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1600px] mx-auto px-5 py-5 space-y-5">
        {/* Bento KPI Summary Strip */}
        <section className="grid grid-cols-1 md:grid-cols-12 gap-4">
          {/* 1. Coverage Health Card */}
          <div className="md:col-span-4 bg-white rounded-2xl border border-[#E6E2D8] p-4 shadow-[0_1px_2px_rgba(24,24,27,0.04)] flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6B6860]">
                Coverage Health
              </span>
              <span className="text-[11px] font-mono-num text-[#6B6860]">
                {stats.coveredSlots ?? 0}/{stats.totalRequiredSlots ?? 0} slots
              </span>
            </div>
            <div className="mt-2 flex items-baseline gap-2.5">
              <span className="text-3xl font-bold font-mono-num tracking-tight text-[#18181B]">
                {coveragePct}%
              </span>
              <span className="text-xs text-[#2D6A4F] font-medium">
                {state.pods.length} active pods
              </span>
            </div>
            <div className="mt-3 h-1.5 w-full rounded-full bg-[#EFECE6] overflow-hidden flex">
              <div
                className="h-full bg-[#2D6A4F] transition-all duration-300"
                style={{ width: `${Math.min(100, coveragePct)}%` }}
              />
              {coveragePct < 100 && (
                <div
                  className="h-full bg-[#DC2626]/70"
                  style={{ width: `${Math.max(0, 100 - coveragePct)}%` }}
                />
              )}
            </div>
          </div>

          {/* 2. Hard Conflicts Action Card */}
          <div
            onClick={() => openDrawer('HARD')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && openDrawer('HARD')}
            className={`md:col-span-3 bg-white rounded-2xl border border-[#E6E2D8] p-4 shadow-[0_1px_2px_rgba(24,24,27,0.04)] cursor-pointer hover:border-[#D6D1C4] transition-all relative overflow-hidden flex flex-col justify-between`}
          >
            <div
              className={`absolute left-0 top-0 bottom-0 w-[3px] ${
                hardCount > 0 ? 'bg-[#C84B31]' : 'bg-[#2D6A4F]'
              }`}
            />
            <div className="flex items-center justify-between pl-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6B6860]">
                Hard Conflicts
              </span>
              {hardCount === 0 && <CheckCircle2 className="w-4 h-4 text-[#2D6A4F]" />}
            </div>
            <div className="mt-2 flex items-center justify-between pl-1.5">
              <span
                className={`text-3xl font-bold font-mono-num tracking-tight ${
                  hardCount > 0 ? 'text-[#B42318]' : 'text-[#2D6A4F]'
                }`}
              >
                {hardCount}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FDF2EF] text-[#C84B31] text-[11px] font-semibold">
                Review & Resolve <ArrowRight className="w-3 h-3" />
              </span>
            </div>
            <p className="mt-2 pl-1.5 text-[11px] text-[#9A968C]">
              {hardCount > 0 ? 'Blocking gaps requiring backup cover' : 'All mandatory SLAs satisfied'}
            </p>
          </div>

          {/* 3. Soft Warnings Card */}
          <div
            onClick={() => openDrawer('SOFT')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && openDrawer('SOFT')}
            className="md:col-span-2 bg-white rounded-2xl border border-[#E6E2D8] p-4 shadow-[0_1px_2px_rgba(24,24,27,0.04)] cursor-pointer hover:border-[#D6D1C4] transition-all flex flex-col justify-between"
          >
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#D97706]" />
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6B6860]">
                Soft Warnings
              </span>
            </div>
            <div className="mt-2 text-3xl font-bold font-mono-num tracking-tight text-[#18181B]">
              {softCount}
            </div>
            <p className="mt-2 text-[11px] text-[#9A968C]">Preferences & SPOF alerts</p>
          </div>

          {/* 4. Workforce Overview Card */}
          <div className="md:col-span-3 bg-white rounded-2xl border border-[#E6E2D8] p-4 shadow-[0_1px_2px_rgba(24,24,27,0.04)] flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6B6860]">
                Workforce Overview
              </span>
              <Users className="w-4 h-4 text-[#9A968C]" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-bold font-mono-num tracking-tight text-[#18181B]">
                {stats.activeStaff ?? state.employees.length}
              </span>
              <span className="text-xs text-[#6B6860] font-medium">Active Associates</span>
            </div>
            <div className="mt-2 flex items-center gap-2 text-[11px] text-[#6B6860] font-mono-num">
              <span className="inline-flex items-center gap-1">
                <Layers className="w-3 h-3 text-[#9A968C]" /> {state.pods.length} Pods
              </span>
              <span>•</span>
              <span>{state.brands.length} Brands</span>
              <span>•</span>
              <span>{state.processes.length} Processes</span>
            </div>
          </div>
        </section>

        {activeTab === 'roster' ? (
          <RosterGrid
            yearMonth={yearMonth}
            state={state}
            roster={roster}
            onPatchCell={handlePatchCell}
          />
        ) : (
          <ConfigManager state={state} onRefresh={() => loadAll(yearMonth)} />
        )}
      </main>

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
