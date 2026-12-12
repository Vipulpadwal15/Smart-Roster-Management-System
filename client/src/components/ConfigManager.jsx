import React, { useState } from 'react';
import { Trash2, Plus } from 'lucide-react';
import { api } from '../api.js';

export default function ConfigManager({ state, onRefresh }) {
  const [tab, setTab] = useState('employees');
  const [empForm, setEmpForm] = useState({
    name: '',
    email: '',
    podId: state.pods[0]?.id || 'pod-1',
    role: 'Operations Associate',
    skills: ['CS'],
    preferredOffDay: 0,
  });
  const [brandForm, setBrandForm] = useState({
    name: '',
    podId: state.pods[0]?.id || 'pod-1',
    defaultOperatingRule: 'NO_SUNDAYS_AND_HOLIDAYS',
    processCode: 'CS',
  });
  const [asgForm, setAsgForm] = useState({
    employeeId: state.employees[0]?.id || '',
    brandId: state.brands[0]?.id || '',
    processCodes: ['CS'],
    isPrimary: true,
  });
  const [leaveForm, setLeaveForm] = useState({
    employeeId: state.employees[0]?.id || '',
    date: new Date().toISOString().slice(0, 10),
    type: 'PLANNED_LEAVE',
    reason: '',
  });
  const [holForm, setHolForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    name: '',
  });

  const handleDelete = async (resource, id) => {
    await api.deleteItem(resource, id);
    await onRefresh();
  };

  const handleCreateEmp = async (e) => {
    e.preventDefault();
    if (!empForm.name.trim()) return;
    await api.createItem('employees', { ...empForm, weeklyOffCount: 1, isActive: true });
    setEmpForm({ ...empForm, name: '', email: '' });
    await onRefresh();
  };

  const handleCreateBrand = async (e) => {
    e.preventDefault();
    if (!brandForm.name.trim()) return;
    await api.createItem('brands', {
      name: brandForm.name,
      podId: brandForm.podId,
      defaultOperatingRule: brandForm.defaultOperatingRule,
      processes: [
        {
          processCode: brandForm.processCode,
          operatingRuleOverride: null,
          minStaffWeekday: 1,
          minStaffWeekend: brandForm.defaultOperatingRule === 'NO_SUNDAYS_AND_HOLIDAYS' ? 0 : 1,
          minStaffHoliday: brandForm.defaultOperatingRule === '365_DAYS' ? 1 : 0,
        },
      ],
    });
    setBrandForm({ ...brandForm, name: '' });
    await onRefresh();
  };

  const handleCreateAsg = async (e) => {
    e.preventDefault();
    await api.createItem('assignments', asgForm);
    await onRefresh();
  };

  const handleCreateLeave = async (e) => {
    e.preventDefault();
    await api.createItem('leaves', leaveForm);
    setLeaveForm({ ...leaveForm, reason: '' });
    await onRefresh();
  };

  const handleCreateHol = async (e) => {
    e.preventDefault();
    if (!holForm.name.trim()) return;
    await api.createItem('holidays', holForm);
    setHolForm({ ...holForm, name: '' });
    await onRefresh();
  };

  const tabs = [
    ['employees', 'Employees', state.employees.length],
    ['brands', 'Brands & Rules', state.brands.length],
    ['assignments', 'Assignments', state.assignments.length],
    ['leaves', 'Leaves & Comp-Off', state.leaves.length],
    ['holidays', 'Public Holidays', state.publicHolidays.length],
    ['pods', 'Operational Pods', state.pods.length],
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
      {/* Vertical Sidebar Tabs */}
      <aside className="md:col-span-3 bg-white rounded-2xl border border-[#E6E2D8] p-2.5 h-fit shadow-[0_1px_2px_rgba(24,24,27,0.04)] space-y-1">
        {tabs.map(([id, label, count]) => {
          const active = tab === id;
          return (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                active ? 'bg-[#18181B] text-white' : 'text-[#6B6860] hover:bg-[#FAF9F6] hover:text-[#18181B]'
              }`}
            >
              <span>{label}</span>
              <span
                className={`font-mono-num text-[11px] px-1.5 py-0.5 rounded-md ${
                  active ? 'bg-white/15 text-white' : 'bg-[#EFECE6] text-[#6B6860]'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </aside>

      {/* Main Content Panel */}
      <div className="md:col-span-9 bg-white rounded-2xl border border-[#E6E2D8] p-5 shadow-[0_1px_2px_rgba(24,24,27,0.04)] space-y-4">
        {tab === 'employees' && (
          <div className="space-y-4">
            <form onSubmit={handleCreateEmp} className="grid grid-cols-1 sm:grid-cols-5 gap-2 bg-[#FAF9F6] border border-[#E6E2D8] p-3 rounded-xl">
              <input
                placeholder="Full Name"
                value={empForm.name}
                onChange={(e) => setEmpForm({ ...empForm, name: e.target.value })}
                className="border border-[#E6E2D8] rounded-lg px-2.5 py-1.5 text-xs bg-white"
              />
              <input
                placeholder="Email"
                value={empForm.email}
                onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })}
                className="border border-[#E6E2D8] rounded-lg px-2.5 py-1.5 text-xs bg-white"
              />
              <select
                value={empForm.podId}
                onChange={(e) => setEmpForm({ ...empForm, podId: e.target.value })}
                className="border border-[#E6E2D8] rounded-lg px-2.5 py-1.5 text-xs bg-white"
              >
                {state.pods.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <select
                value={empForm.role}
                onChange={(e) => setEmpForm({ ...empForm, role: e.target.value })}
                className="border border-[#E6E2D8] rounded-lg px-2.5 py-1.5 text-xs bg-white"
              >
                <option>Operations Associate</option>
                <option>Senior Associate</option>
                <option>Pod Lead</option>
              </select>
              <button className="flex items-center justify-center gap-1 bg-[#18181B] text-white rounded-lg px-3 py-1.5 text-xs font-semibold hover:bg-[#27272A]">
                <Plus className="w-3.5 h-3.5" /> Add Associate
              </button>
            </form>
            <div className="overflow-x-auto max-h-[420px] scrollbar-thin">
              <table className="min-w-full text-xs">
                <thead className="bg-[#FAF9F6] text-[#6B6860] border-b border-[#E6E2D8]">
                  <tr>
                    <th className="text-left p-2.5 font-semibold">Name</th>
                    <th className="text-left p-2.5 font-semibold">Role</th>
                    <th className="text-left p-2.5 font-semibold">Pod</th>
                    <th className="text-left p-2.5 font-semibold">Skills</th>
                    <th className="text-right p-2.5 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {state.employees.map((e) => (
                    <tr key={e.id} className="border-b border-[#F0EDE5] hover:bg-[#FAF9F6]/60">
                      <td className="p-2.5 font-semibold text-[#18181B]">{e.name}</td>
                      <td className="p-2.5 text-[#6B6860]">{e.role}</td>
                      <td className="p-2.5 font-mono-num text-[#6B6860]">{e.podId}</td>
                      <td className="p-2.5 font-mono-num text-[#6B6860]">{e.skills.join(', ')}</td>
                      <td className="p-2.5 text-right">
                        <button onClick={() => handleDelete('employees', e.id)} className="text-[#B42318] hover:opacity-75">
                          <Trash2 className="w-4 h-4 inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'brands' && (
          <div className="space-y-4">
            <form onSubmit={handleCreateBrand} className="grid grid-cols-1 sm:grid-cols-5 gap-2 bg-[#FAF9F6] border border-[#E6E2D8] p-3 rounded-xl">
              <input
                placeholder="Brand Name"
                value={brandForm.name}
                onChange={(e) => setBrandForm({ ...brandForm, name: e.target.value })}
                className="border border-[#E6E2D8] rounded-lg px-2.5 py-1.5 text-xs bg-white"
              />
              <select
                value={brandForm.podId}
                onChange={(e) => setBrandForm({ ...brandForm, podId: e.target.value })}
                className="border border-[#E6E2D8] rounded-lg px-2.5 py-1.5 text-xs bg-white"
              >
                {state.pods.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <select
                value={brandForm.defaultOperatingRule}
                onChange={(e) => setBrandForm({ ...brandForm, defaultOperatingRule: e.target.value })}
                className="border border-[#E6E2D8] rounded-lg px-2.5 py-1.5 text-xs bg-white font-mono-num"
              >
                <option value="NO_SUNDAYS_AND_HOLIDAYS">NO_SUNDAYS_AND_HOLIDAYS</option>
                <option value="DAILY_EXCEPT_HOLIDAYS">DAILY_EXCEPT_HOLIDAYS</option>
                <option value="365_DAYS">365_DAYS</option>
              </select>
              <select
                value={brandForm.processCode}
                onChange={(e) => setBrandForm({ ...brandForm, processCode: e.target.value })}
                className="border border-[#E6E2D8] rounded-lg px-2.5 py-1.5 text-xs bg-white font-mono-num"
              >
                {state.processes.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.code}
                  </option>
                ))}
              </select>
              <button className="flex items-center justify-center gap-1 bg-[#18181B] text-white rounded-lg px-3 py-1.5 text-xs font-semibold hover:bg-[#27272A]">
                <Plus className="w-3.5 h-3.5" /> Add Brand
              </button>
            </form>
            <div className="overflow-x-auto max-h-[420px] scrollbar-thin">
              <table className="min-w-full text-xs">
                <thead className="bg-[#FAF9F6] text-[#6B6860] border-b border-[#E6E2D8]">
                  <tr>
                    <th className="text-left p-2.5 font-semibold">Brand</th>
                    <th className="text-left p-2.5 font-semibold">Pod</th>
                    <th className="text-left p-2.5 font-semibold">Operating Rule</th>
                    <th className="text-left p-2.5 font-semibold">Processes</th>
                    <th className="text-right p-2.5 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {state.brands.map((b) => (
                    <tr key={b.id} className="border-b border-[#F0EDE5] hover:bg-[#FAF9F6]/60">
                      <td className="p-2.5 font-semibold text-[#18181B]">{b.name}</td>
                      <td className="p-2.5 font-mono-num text-[#6B6860]">{b.podId}</td>
                      <td className="p-2.5">
                        <span className="font-mono-num text-[11px] px-2 py-0.5 rounded bg-[#EFECE6] text-[#18181B]">
                          {b.defaultOperatingRule}
                        </span>
                      </td>
                      <td className="p-2.5 font-mono-num text-[#6B6860]">
                        {b.processes.map((p) => `${p.processCode}(${p.minStaffWeekday})`).join(', ')}
                      </td>
                      <td className="p-2.5 text-right">
                        <button onClick={() => handleDelete('brands', b.id)} className="text-[#B42318] hover:opacity-75">
                          <Trash2 className="w-4 h-4 inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'assignments' && (
          <div className="space-y-4">
            <form onSubmit={handleCreateAsg} className="grid grid-cols-1 sm:grid-cols-4 gap-2 bg-[#FAF9F6] border border-[#E6E2D8] p-3 rounded-xl">
              <select
                value={asgForm.employeeId}
                onChange={(e) => setAsgForm({ ...asgForm, employeeId: e.target.value })}
                className="border border-[#E6E2D8] rounded-lg px-2.5 py-1.5 text-xs bg-white"
              >
                {state.employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </select>
              <select
                value={asgForm.brandId}
                onChange={(e) => setAsgForm({ ...asgForm, brandId: e.target.value })}
                className="border border-[#E6E2D8] rounded-lg px-2.5 py-1.5 text-xs bg-white"
              >
                {state.brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <select
                value={asgForm.processCodes[0]}
                onChange={(e) => setAsgForm({ ...asgForm, processCodes: [e.target.value] })}
                className="border border-[#E6E2D8] rounded-lg px-2.5 py-1.5 text-xs bg-white font-mono-num"
              >
                {state.processes.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.code}
                  </option>
                ))}
              </select>
              <button className="flex items-center justify-center gap-1 bg-[#18181B] text-white rounded-lg px-3 py-1.5 text-xs font-semibold hover:bg-[#27272A]">
                <Plus className="w-3.5 h-3.5" /> Assign Resource
              </button>
            </form>
            <div className="overflow-x-auto max-h-[420px] scrollbar-thin">
              <table className="min-w-full text-xs">
                <thead className="bg-[#FAF9F6] text-[#6B6860] border-b border-[#E6E2D8]">
                  <tr>
                    <th className="text-left p-2.5 font-semibold">Associate</th>
                    <th className="text-left p-2.5 font-semibold">Brand</th>
                    <th className="text-left p-2.5 font-semibold">Processes</th>
                    <th className="text-right p-2.5 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {state.assignments.map((a) => (
                    <tr key={a.id} className="border-b border-[#F0EDE5] hover:bg-[#FAF9F6]/60">
                      <td className="p-2.5 font-medium text-[#18181B]">
                        {state.employees.find((e) => e.id === a.employeeId)?.name || a.employeeId}
                      </td>
                      <td className="p-2.5 text-[#6B6860]">
                        {state.brands.find((b) => b.id === a.brandId)?.name || a.brandId}
                      </td>
                      <td className="p-2.5 font-mono-num text-[#6B6860]">{a.processCodes.join(', ')}</td>
                      <td className="p-2.5 text-right">
                        <button onClick={() => handleDelete('assignments', a.id)} className="text-[#B42318] hover:opacity-75">
                          <Trash2 className="w-4 h-4 inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'leaves' && (
          <div className="space-y-4">
            <form onSubmit={handleCreateLeave} className="grid grid-cols-1 sm:grid-cols-5 gap-2 bg-[#FAF9F6] border border-[#E6E2D8] p-3 rounded-xl">
              <select
                value={leaveForm.employeeId}
                onChange={(e) => setLeaveForm({ ...leaveForm, employeeId: e.target.value })}
                className="border border-[#E6E2D8] rounded-lg px-2.5 py-1.5 text-xs bg-white"
              >
                {state.employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={leaveForm.date}
                onChange={(e) => setLeaveForm({ ...leaveForm, date: e.target.value })}
                className="border border-[#E6E2D8] rounded-lg px-2.5 py-1.5 text-xs bg-white font-mono-num"
              />
              <select
                value={leaveForm.type}
                onChange={(e) => setLeaveForm({ ...leaveForm, type: e.target.value })}
                className="border border-[#E6E2D8] rounded-lg px-2.5 py-1.5 text-xs bg-white font-mono-num"
              >
                <option value="PLANNED_LEAVE">PLANNED_LEAVE</option>
                <option value="COMP_OFF">COMP_OFF</option>
              </select>
              <input
                placeholder="Reason"
                value={leaveForm.reason}
                onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                className="border border-[#E6E2D8] rounded-lg px-2.5 py-1.5 text-xs bg-white"
              />
              <button className="flex items-center justify-center gap-1 bg-[#18181B] text-white rounded-lg px-3 py-1.5 text-xs font-semibold hover:bg-[#27272A]">
                <Plus className="w-3.5 h-3.5" /> Add Leave
              </button>
            </form>
            <div className="overflow-x-auto max-h-[420px] scrollbar-thin">
              <table className="min-w-full text-xs">
                <thead className="bg-[#FAF9F6] text-[#6B6860] border-b border-[#E6E2D8]">
                  <tr>
                    <th className="text-left p-2.5 font-semibold">Associate</th>
                    <th className="text-left p-2.5 font-semibold">Date</th>
                    <th className="text-left p-2.5 font-semibold">Type</th>
                    <th className="text-left p-2.5 font-semibold">Reason</th>
                    <th className="text-right p-2.5 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {state.leaves.map((l) => (
                    <tr key={l.id} className="border-b border-[#F0EDE5] hover:bg-[#FAF9F6]/60">
                      <td className="p-2.5 font-medium text-[#18181B]">
                        {state.employees.find((e) => e.id === l.employeeId)?.name || l.employeeId}
                      </td>
                      <td className="p-2.5 font-mono-num text-[#6B6860]">{l.date}</td>
                      <td className="p-2.5 font-mono-num text-[#6B6860]">{l.type}</td>
                      <td className="p-2.5 text-[#6B6860]">{l.reason}</td>
                      <td className="p-2.5 text-right">
                        <button onClick={() => handleDelete('leaves', l.id)} className="text-[#B42318] hover:opacity-75">
                          <Trash2 className="w-4 h-4 inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'holidays' && (
          <div className="space-y-4">
            <form onSubmit={handleCreateHol} className="grid grid-cols-1 sm:grid-cols-3 gap-2 bg-[#FAF9F6] border border-[#E6E2D8] p-3 rounded-xl">
              <input
                type="date"
                value={holForm.date}
                onChange={(e) => setHolForm({ ...holForm, date: e.target.value })}
                className="border border-[#E6E2D8] rounded-lg px-2.5 py-1.5 text-xs bg-white font-mono-num"
              />
              <input
                placeholder="Holiday Name"
                value={holForm.name}
                onChange={(e) => setHolForm({ ...holForm, name: e.target.value })}
                className="border border-[#E6E2D8] rounded-lg px-2.5 py-1.5 text-xs bg-white"
              />
              <button className="flex items-center justify-center gap-1 bg-[#18181B] text-white rounded-lg px-3 py-1.5 text-xs font-semibold hover:bg-[#27272A]">
                <Plus className="w-3.5 h-3.5" /> Add Holiday
              </button>
            </form>
            <div className="overflow-x-auto max-h-[420px] scrollbar-thin">
              <table className="min-w-full text-xs">
                <thead className="bg-[#FAF9F6] text-[#6B6860] border-b border-[#E6E2D8]">
                  <tr>
                    <th className="text-left p-2.5 font-semibold">Date</th>
                    <th className="text-left p-2.5 font-semibold">Holiday Name</th>
                    <th className="text-right p-2.5 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {state.publicHolidays.map((h) => (
                    <tr key={h.id} className="border-b border-[#F0EDE5] hover:bg-[#FAF9F6]/60">
                      <td className="p-2.5 font-mono-num text-[#6B6860]">{h.date}</td>
                      <td className="p-2.5 font-semibold text-[#18181B]">{h.name}</td>
                      <td className="p-2.5 text-right">
                        <button onClick={() => handleDelete('holidays', h.id)} className="text-[#B42318] hover:opacity-75">
                          <Trash2 className="w-4 h-4 inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'pods' && (
          <div className="overflow-x-auto">
            <table className="min-w-full text-xs">
              <thead className="bg-[#FAF9F6] text-[#6B6860] border-b border-[#E6E2D8]">
                <tr>
                  <th className="text-left p-2.5 font-semibold">Pod ID</th>
                  <th className="text-left p-2.5 font-semibold">Pod Name</th>
                  <th className="text-left p-2.5 font-semibold">Pod Lead</th>
                </tr>
              </thead>
              <tbody>
                {state.pods.map((p) => (
                  <tr key={p.id} className="border-b border-[#F0EDE5]">
                    <td className="p-2.5 font-mono-num text-[#6B6860]">{p.id}</td>
                    <td className="p-2.5 font-semibold text-[#18181B]">{p.name}</td>
                    <td className="p-2.5 text-[#18181B]">
                      {state.employees.find((e) => e.id === p.podLeadId)?.name || p.podLeadId}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
