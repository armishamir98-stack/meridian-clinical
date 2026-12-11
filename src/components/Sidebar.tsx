import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  ClipboardList,
  Search,
  Stethoscope,
  UserPlus,
  X,
} from 'lucide-react';
import type { Patient } from '../types/clinical.ts';

export type WorkspaceTab = 'patients' | 'rag' | 'library';

interface SidebarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  patients: Patient[];
  selectedPatientId: string | null;
  onSelectPatient: (patientId: string) => void;
  onOpenNewPatient: () => void;
  bookCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  patients,
  selectedPatientId,
  onSelectPatient,
  onOpenNewPatient,
  bookCount,
  mobileOpen,
  onCloseMobile,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [avatarFailed, setAvatarFailed] = useState(false);

  const filteredPatients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter(
      (p) =>
        p.fullName.toLowerCase().includes(q) ||
        p.mrn.toLowerCase().includes(q) ||
        p.primarySuspectedDiagnosis.toLowerCase().includes(q)
    );
  }, [patients, searchQuery]);

  const navItems: Array<{
    id: WorkspaceTab;
    label: string;
    icon: React.ReactNode;
    count?: number;
  }> = [
    {
      id: 'patients',
      label: 'Patient Charts',
      icon: <ClipboardList className="w-4 h-4 shrink-0" />,
      count: patients.length,
    },
    {
      id: 'rag',
      label: 'Rare Disease RAG',
      icon: <Stethoscope className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'library',
      label: 'Medical Library',
      icon: <BookOpen className="w-4 h-4 shrink-0" />,
      count: bookCount,
    },
  ];

  const sidebarBody = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-[272px] shrink-0">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
        <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          GrandRounds
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="px-3 pt-4 pb-3 border-b border-slate-200 space-y-1">
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-teal-50 text-teal-800'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5">
                {item.icon}
                <span>{item.label}</span>
              </span>
              {typeof item.count === 'number' && (
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="flex-1 flex flex-col min-h-0 px-3 pt-4">
        <div className="flex items-center justify-between px-2 mb-2.5">
          <span className="text-xs font-semibold text-slate-500">Active Roster</span>
          <button
            type="button"
            onClick={() => {
              onOpenNewPatient();
              onCloseMobile();
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-900 whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Admit</span>
          </button>
        </div>

        <div className="relative mb-3">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search name, MRN, diagnosis"
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-teal-600 focus:bg-white"
          />
        </div>

        <div className="flex-1 overflow-y-auto space-y-1 pb-4">
          {filteredPatients.length === 0 ? (
            <p className="px-2 py-4 text-xs text-slate-500">No matching patients.</p>
          ) : (
            filteredPatients.map((patient) => {
              const isSelected = patient.id === selectedPatientId && activeTab === 'patients';
              return (
                <button
                  key={patient.id}
                  type="button"
                  onClick={() => {
                    onSelectPatient(patient.id);
                    onSelectTab('patients');
                    onCloseMobile();
                  }}
                  className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors border ${
                    isSelected
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white border-transparent hover:bg-slate-50 hover:border-slate-200 text-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold truncate">{patient.fullName}</span>
                    <span
                      className={`text-[11px] font-mono tabular-nums shrink-0 ${
                        isSelected ? 'text-slate-300' : 'text-slate-400'
                      }`}
                    >
                      {patient.age}
                      {patient.sex[0]}
                    </span>
                  </div>
                  <div
                    className={`mt-0.5 text-xs truncate ${
                      isSelected ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {patient.primarySuspectedDiagnosis}
                  </div>
                  <div
                    className={`mt-1 text-[11px] font-mono tabular-nums truncate ${
                      isSelected ? 'text-teal-300' : 'text-slate-400'
                    }`}
                  >
                    {patient.mrn} · {patient.ward}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      <div className="p-4 border-t border-slate-200 flex items-center gap-3">
        {avatarFailed ? (
          <div className="w-9 h-9 rounded-full bg-teal-700 text-white flex items-center justify-center text-xs font-semibold shrink-0">
            CV
          </div>
        ) : (
          <img
            src="/src/assets/images/avatar_physician_1796986101752.jpg"
            alt="Dr. Clara Vance"
            referrerPolicy="no-referrer"
            onError={() => setAvatarFailed(true)}
            className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
          />
        )}
        <div className="min-w-0">
          <div className="text-sm font-semibold text-slate-900 truncate">Dr. Clara Vance</div>
          <div className="text-xs text-slate-500 truncate">Attending · Internal Medicine</div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block h-screen sticky top-0 shrink-0">{sidebarBody}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/40" onClick={onCloseMobile} />
          <div className="relative z-10 h-full">{sidebarBody}</div>
        </div>
      )}
    </>
  );
};
