import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  FlaskConical,
  Pill,
  Plus,
  Stethoscope,
  Trash2,
} from 'lucide-react';
import type {
  ClinicalNote,
  DiagnosticTest,
  Medication,
  Patient,
  TestStatus,
  TreatmentPlan,
  TreatmentStatus,
} from '../types/clinical.ts';

interface PatientProfileViewProps {
  patient: Patient;
  onUpdatePatient: (updated: Patient) => void;
  onOpenRagForPatient: (patientId: string) => void;
  actions: {
    updateVitals: (patientId: string, vitals: Partial<Patient['vitals']>) => Promise<Patient>;
    addTreatment: (patientId: string, data: Partial<TreatmentPlan>) => Promise<Patient>;
    updateTreatment: (
      patientId: string,
      treatId: string,
      data: Partial<TreatmentPlan>
    ) => Promise<Patient>;
    addMedication: (patientId: string, data: Partial<Medication>) => Promise<Patient>;
    updateMedication: (
      patientId: string,
      medId: string,
      data: Partial<Medication>
    ) => Promise<Patient>;
    deleteMedication: (patientId: string, medId: string) => Promise<Patient>;
    addTest: (patientId: string, data: Partial<DiagnosticTest>) => Promise<Patient>;
    updateTest: (
      patientId: string,
      testId: string,
      data: Partial<DiagnosticTest>
    ) => Promise<Patient>;
    addNote: (patientId: string, data: Partial<ClinicalNote>) => Promise<Patient>;
  };
}

type SectionTab = 'treatments' | 'medications' | 'tests' | 'notes';

function formatTreatmentStatus(status: TreatmentStatus): {
  label: string;
  colorClass: string;
  icon: React.ReactNode;
} {
  switch (status) {
    case 'active':
      return {
        label: 'In Process',
        colorClass: 'text-emerald-700',
        icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />,
      };
    case 'monitoring':
      return {
        label: 'Monitoring',
        colorClass: 'text-amber-700',
        icon: <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />,
      };
    case 'paused':
      return {
        label: 'On Hold',
        colorClass: 'text-red-700',
        icon: <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" />,
      };
    case 'completed':
      return {
        label: 'Completed',
        colorClass: 'text-slate-600',
        icon: <CheckCircle2 className="w-3.5 h-3.5 text-slate-500 shrink-0" />,
      };
  }
}

function formatTestStatus(status: TestStatus): {
  label: string;
  colorClass: string;
  icon: React.ReactNode;
} {
  switch (status) {
    case 'normal':
      return {
        label: 'Normal',
        colorClass: 'text-emerald-700',
        icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />,
      };
    case 'abnormal':
      return {
        label: 'Abnormal',
        colorClass: 'text-amber-700',
        icon: <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />,
      };
    case 'critical':
      return {
        label: 'Critical',
        colorClass: 'text-red-700 font-semibold',
        icon: <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" />,
      };
    case 'pending':
      return {
        label: 'Pending',
        colorClass: 'text-slate-500',
        icon: <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />,
      };
  }
}

export const PatientProfileView: React.FC<PatientProfileViewProps> = ({
  patient,
  onUpdatePatient,
  onOpenRagForPatient,
  actions,
}) => {
  const [section, setSection] = useState<SectionTab>('treatments');
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // Vitals editor
  const [editingVitals, setEditingVitals] = useState(false);
  const [bp, setBp] = useState(patient.vitals.bloodPressure);
  const [hr, setHr] = useState(String(patient.vitals.heartRateBpm));
  const [temp, setTemp] = useState(String(patient.vitals.temperatureC));
  const [spo2, setSpo2] = useState(String(patient.vitals.spO2Percent));

  // New Treatment form
  const [showTreatmentForm, setShowTreatmentForm] = useState(false);
  const [tProtocol, setTProtocol] = useState('');
  const [tPhase, setTPhase] = useState('');
  const [tDuration, setTDuration] = useState('');
  const [tGoal, setTGoal] = useState('');
  const [tNotes, setTNotes] = useState('');

  // New Medication form
  const [showMedForm, setShowMedForm] = useState(false);
  const [mName, setMName] = useState('');
  const [mDose, setMDose] = useState('');
  const [mRoute, setMRoute] = useState<Medication['route']>('Oral');
  const [mFreq, setMFreq] = useState('Every 12 hours');
  const [mTimes, setMTimes] = useState('08:00, 20:00');
  const [mDurationDays, setMDurationDays] = useState('14');
  const [mInstructions, setMInstructions] = useState('');

  // New Test form
  const [showTestForm, setShowTestForm] = useState(false);
  const [tstName, setTstName] = useState('');
  const [tstCat, setTstCat] = useState<DiagnosticTest['category']>('Laboratory');
  const [tstVal, setTstVal] = useState('');
  const [tstUnit, setTstUnit] = useState('');
  const [tstRange, setTstRange] = useState('');
  const [tstStatus, setTstStatus] = useState<TestStatus>('pending');
  const [tstInterp, setTstInterp] = useState('');

  // New Note form
  const [noteType, setNoteType] = useState<ClinicalNote['noteType']>('Progress Note');
  const [noteSummary, setNoteSummary] = useState('');

  const runAction = async (label: string, fn: () => Promise<Patient>) => {
    setBusyMessage(label);
    setErrorBanner(null);
    try {
      const updated = await fn();
      onUpdatePatient(updated);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to save clinical update.');
    } finally {
      setBusyMessage(null);
    }
  };

  const handleSaveVitals = async (e: React.FormEvent) => {
    e.preventDefault();
    await runAction('Updating vitals...', () =>
      actions.updateVitals(patient.id, {
        bloodPressure: bp,
        heartRateBpm: Number(hr) || patient.vitals.heartRateBpm,
        temperatureC: Number(temp) || patient.vitals.temperatureC,
        spO2Percent: Number(spo2) || patient.vitals.spO2Percent,
      })
    );
    setEditingVitals(false);
  };

  const handleCreateTreatment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tProtocol.trim()) return;
    await runAction('Adding treatment protocol...', () =>
      actions.addTreatment(patient.id, {
        protocolName: tProtocol,
        phase: tPhase || 'Initiation',
        expectedDuration: tDuration || '14 days',
        clinicalGoal: tGoal || 'Monitor response and stabilize biomarkers.',
        attendingNotes: tNotes,
        status: 'active',
        progressPercent: 10,
      })
    );
    setTProtocol('');
    setTPhase('');
    setTDuration('');
    setTGoal('');
    setTNotes('');
    setShowTreatmentForm(false);
  };

  const handleCreateMedication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mName.trim() || !mDose.trim()) return;
    await runAction('Prescribing medication...', () =>
      actions.addMedication(patient.id, {
        name: mName,
        dosage: mDose,
        route: mRoute,
        frequency: mFreq,
        scheduleTimes: mTimes,
        durationDays: mDurationDays.trim() ? Number(mDurationDays) : null,
        daysCompleted: 1,
        instructions: mInstructions || 'Administer as ordered.',
        status: 'active',
      })
    );
    setMName('');
    setMDose('');
    setMInstructions('');
    setShowMedForm(false);
  };

  const handleCreateTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tstName.trim()) return;
    await runAction('Recording diagnostic test...', () =>
      actions.addTest(patient.id, {
        testName: tstName,
        category: tstCat,
        resultValue: tstVal || 'Pending',
        unit: tstUnit || '-',
        referenceRange: tstRange || 'Standard lab ref',
        status: tstStatus,
        interpretation: tstInterp,
      })
    );
    setTstName('');
    setTstVal('');
    setTstUnit('');
    setTstRange('');
    setTstInterp('');
    setShowTestForm(false);
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteSummary.trim()) return;
    await runAction('Saving clinical note...', () =>
      actions.addNote(patient.id, {
        noteType,
        summary: noteSummary,
      })
    );
    setNoteSummary('');
  };

  const bmi = (
    patient.vitals.weightKg /
    Math.pow(patient.vitals.heightCm / 100, 2)
  ).toFixed(1);

  return (
    <div className="space-y-6">
      {errorBanner && (
        <div className="p-3.5 bg-red-50 border border-red-200 text-red-800 text-sm rounded-lg">
          {errorBanner}
        </div>
      )}

      {/* Patient Identity & Clinical Overview Header */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 font-mono tabular-nums">
              <span>{patient.mrn}</span>
              <span aria-hidden="true">·</span>
              <span>
                {patient.age} yrs, {patient.sex}
              </span>
              <span aria-hidden="true">·</span>
              <span>Blood {patient.bloodType}</span>
              <span aria-hidden="true">·</span>
              <span>
                {patient.ward}, {patient.bed}
              </span>
              <span aria-hidden="true">·</span>
              <span>Admitted {patient.admittedAt}</span>
            </div>

            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {patient.fullName}
            </h1>

            <p className="text-sm text-slate-700">
              <span className="font-medium text-slate-900">Working Diagnosis: </span>
              {patient.primarySuspectedDiagnosis}
            </p>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 pt-1">
              <span>
                <strong className="font-medium text-slate-800">Attending:</strong>{' '}
                {patient.attendingPhysician}
              </span>
              <span>
                <strong className="font-medium text-slate-800">Emergency Contact:</strong>{' '}
                {patient.emergencyContact}
              </span>
              <span className={patient.allergies.length > 0 ? 'text-red-700 font-medium' : ''}>
                <strong>Allergies:</strong>{' '}
                {patient.allergies.length > 0 ? patient.allergies.join(', ') : 'None documented'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setBp(patient.vitals.bloodPressure);
                setHr(String(patient.vitals.heartRateBpm));
                setTemp(String(patient.vitals.temperatureC));
                setSpo2(String(patient.vitals.spO2Percent));
                setEditingVitals((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Activity className="w-3.5 h-3.5" />
              <span>{editingVitals ? 'Close Vitals' : 'Update Vitals'}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenRagForPatient(patient.id)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Stethoscope className="w-3.5 h-3.5" />
              <span>Consult Rare Disease Books</span>
            </button>
          </div>
        </div>

        {/* Vitals Telemetry Strip */}
        <div className="mt-6 pt-5 border-t border-slate-200">
          {editingVitals ? (
            <form onSubmit={handleSaveVitals} className="grid grid-cols-2 sm:grid-cols-5 gap-3 items-end">
              <div>
                <label className="block text-xs text-slate-500 mb-1">Blood Pressure</label>
                <input
                  type="text"
                  value={bp}
                  onChange={(e) => setBp(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums border border-slate-200 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Heart Rate (bpm)</label>
                <input
                  type="number"
                  value={hr}
                  onChange={(e) => setHr(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums border border-slate-200 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Temp (°C)</label>
                <input
                  type="number"
                  step="0.1"
                  value={temp}
                  onChange={(e) => setTemp(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums border border-slate-200 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">SpO2 (%)</label>
                <input
                  type="number"
                  value={spo2}
                  onChange={(e) => setSpo2(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums border border-slate-200 rounded-md"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md whitespace-nowrap"
              >
                Save Vitals
              </button>
            </form>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              <div>
                <div className="text-xs text-slate-500">Blood Pressure</div>
                <div className="mt-1 text-base font-semibold font-mono tabular-nums text-slate-900">
                  {patient.vitals.bloodPressure}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Heart Rate</div>
                <div className="mt-1 text-base font-semibold font-mono tabular-nums text-slate-900">
                  {patient.vitals.heartRateBpm} bpm
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Temperature</div>
                <div className="mt-1 text-base font-semibold font-mono tabular-nums text-slate-900">
                  {patient.vitals.temperatureC.toFixed(1)} °C
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Oxygen Sat</div>
                <div className="mt-1 text-base font-semibold font-mono tabular-nums text-slate-900">
                  {patient.vitals.spO2Percent}%
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Weight / BMI</div>
                <div className="mt-1 text-base font-semibold font-mono tabular-nums text-slate-900">
                  {patient.vitals.weightKg} kg · {bmi}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Last Recorded</div>
                <div className="mt-1 text-xs font-mono tabular-nums text-slate-700">
                  {patient.vitals.recordedAt}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Clinical Workspace Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {(
            [
              { id: 'treatments', label: `Treatments (${patient.treatments.length})` },
              { id: 'medications', label: `Medications (${patient.medications.length})` },
              { id: 'tests', label: `Diagnostic Tests (${patient.tests.length})` },
              { id: 'notes', label: `Clinical Notes (${patient.notes.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                section === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {busyMessage && <span className="text-xs text-teal-700 font-medium">{busyMessage}</span>}
      </div>

      {/* SECTION 1: TREATMENTS IN PROCESS */}
      {section === 'treatments' && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Treatments in Process
              </h2>
              <p className="text-xs text-slate-500">
                Active clinical protocols, therapeutic phases, and progress targets.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowTreatmentForm((s) => !s)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showTreatmentForm ? 'Cancel' : 'Add Treatment'}</span>
            </button>
          </div>

          {showTreatmentForm && (
            <form
              onSubmit={handleCreateTreatment}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Protocol Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={tProtocol}
                    onChange={(e) => setTProtocol(e.target.value)}
                    placeholder="e.g. Plasma Exchange Course"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Current Phase
                  </label>
                  <input
                    type="text"
                    value={tPhase}
                    onChange={(e) => setTPhase(e.target.value)}
                    placeholder="e.g. Session 2 of 5"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Expected Duration
                  </label>
                  <input
                    type="text"
                    value={tDuration}
                    onChange={(e) => setTDuration(e.target.value)}
                    placeholder="e.g. 10 days"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Clinical Goal
                  </label>
                  <input
                    type="text"
                    value={tGoal}
                    onChange={(e) => setTGoal(e.target.value)}
                    placeholder="Target biomarker or symptom endpoint"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Attending Notes
                  </label>
                  <input
                    type="text"
                    value={tNotes}
                    onChange={(e) => setTNotes(e.target.value)}
                    placeholder="Precautions or monitoring parameters"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                >
                  Save Treatment Protocol
                </button>
              </div>
            </form>
          )}

          {patient.treatments.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
              <p className="text-sm text-slate-600">
                No treatment protocols recorded for {patient.fullName}.
              </p>
              <button
                type="button"
                onClick={() => setShowTreatmentForm(true)}
                className="mt-3 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg"
              >
                Start First Treatment Protocol
              </button>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
              {patient.treatments.map((treatment) => {
                const statusInfo = formatTreatmentStatus(treatment.status);
                return (
                  <div key={treatment.id} className="p-6 space-y-4">
                    <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 text-xs">
                          <span className={`inline-flex items-center gap-1 font-medium ${statusInfo.colorClass}`}>
                            {statusInfo.icon}
                            <span>{statusInfo.label}</span>
                          </span>
                          <span className="text-slate-400" aria-hidden="true">·</span>
                          <span className="text-slate-500 font-mono tabular-nums">
                            Started {treatment.startedAt}
                          </span>
                          <span className="text-slate-400" aria-hidden="true">·</span>
                          <span className="text-slate-500">{treatment.expectedDuration}</span>
                        </div>
                        <h3 className="mt-1.5 text-base font-semibold text-slate-900">
                          {treatment.protocolName}
                        </h3>
                        <p className="text-xs text-slate-600 mt-0.5">
                          {treatment.diagnosis} · {treatment.phase}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          aria-label="Update treatment status"
                          value={treatment.status}
                          onChange={(e) =>
                            runAction('Updating treatment status...', () =>
                              actions.updateTreatment(patient.id, treatment.id, {
                                status: e.target.value as TreatmentStatus,
                              })
                            )
                          }
                          className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white text-slate-700"
                        >
                          <option value="active">In Process</option>
                          <option value="monitoring">Monitoring</option>
                          <option value="paused">On Hold</option>
                          <option value="completed">Completed</option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-500">Protocol Completion</span>
                        <span className="font-mono tabular-nums font-medium text-slate-800">
                          {treatment.progressPercent}%
                        </span>
                      </div>
                      <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-teal-700 transition-all duration-200"
                          style={{ width: `${treatment.progressPercent}%` }}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1 text-sm">
                      <div>
                        <div className="text-xs font-medium text-slate-500 mb-1">Clinical Goal</div>
                        <p className="text-slate-700 leading-relaxed">{treatment.clinicalGoal}</p>
                      </div>
                      <div>
                        <div className="text-xs font-medium text-slate-500 mb-1">Attending Notes</div>
                        <p className="text-slate-700 leading-relaxed">
                          {treatment.attendingNotes || 'No additional notes recorded.'}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* SECTION 2: MEDICATIONS & DOSING SCHEDULE */}
      {section === 'medications' && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Medications, Dosing &amp; Duration
              </h2>
              <p className="text-xs text-slate-500">
                Active prescriptions, administration frequency, course length, and instructions.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowMedForm((s) => !s)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showMedForm ? 'Cancel' : 'Prescribe Medication'}</span>
            </button>
          </div>

          {showMedForm && (
            <form
              onSubmit={handleCreateMedication}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Medication Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={mName}
                    onChange={(e) => setMName(e.target.value)}
                    placeholder="e.g. Trientine"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Dosage *
                  </label>
                  <input
                    type="text"
                    required
                    value={mDose}
                    onChange={(e) => setMDose(e.target.value)}
                    placeholder="e.g. 500 mg"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Route</label>
                  <select
                    value={mRoute}
                    onChange={(e) => setMRoute(e.target.value as Medication['route'])}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="Oral">Oral</option>
                    <option value="IV">IV</option>
                    <option value="Subcutaneous">Subcutaneous</option>
                    <option value="IM">IM</option>
                    <option value="Inhaled">Inhaled</option>
                    <option value="Topical">Topical</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Duration (days, blank = ongoing)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={mDurationDays}
                    onChange={(e) => setMDurationDays(e.target.value)}
                    placeholder="14"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Frequency
                  </label>
                  <input
                    type="text"
                    value={mFreq}
                    onChange={(e) => setMFreq(e.target.value)}
                    placeholder="e.g. Every 12 hours"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Schedule Times
                  </label>
                  <input
                    type="text"
                    value={mTimes}
                    onChange={(e) => setMTimes(e.target.value)}
                    placeholder="e.g. 08:00, 20:00"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Clinical Instructions
                  </label>
                  <input
                    type="text"
                    value={mInstructions}
                    onChange={(e) => setMInstructions(e.target.value)}
                    placeholder="e.g. Take 1 hr before meals"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                >
                  Save Prescription
                </button>
              </div>
            </form>
          )}

          {patient.medications.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
              <Pill className="w-6 h-6 text-slate-400 mx-auto mb-2" />
              <p className="text-sm text-slate-600">No active medications prescribed yet.</p>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 bg-slate-50/70">
                    <th className="py-3 px-4">Medication</th>
                    <th className="py-3 px-4">Dose &amp; Route</th>
                    <th className="py-3 px-4">Frequency &amp; Timing</th>
                    <th className="py-3 px-4">Course Duration</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {patient.medications.map((med) => (
                    <tr key={med.id} className="hover:bg-slate-50/70 align-top">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">{med.name}</div>
                        <div className="text-xs text-slate-500 mt-0.5 max-w-xs">
                          {med.instructions}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-mono tabular-nums font-medium text-slate-900">
                          {med.dosage}
                        </div>
                        <div className="text-xs text-slate-500">{med.route}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-slate-800 font-medium">{med.frequency}</div>
                        <div className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                          {med.scheduleTimes}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-mono tabular-nums text-slate-800 font-medium">
                          {med.courseLabel}
                        </div>
                        {med.lastAdministeredAt && (
                          <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                            Last dose {med.lastAdministeredAt}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <select
                          aria-label={`Status for ${med.name}`}
                          value={med.status}
                          onChange={(e) =>
                            runAction('Updating medication status...', () =>
                              actions.updateMedication(patient.id, med.id, {
                                status: e.target.value as Medication['status'],
                              })
                            )
                          }
                          className={`px-2 py-1 text-xs font-medium border border-slate-200 rounded-md bg-white ${
                            med.status === 'active'
                              ? 'text-emerald-700'
                              : med.status === 'held'
                                ? 'text-amber-700'
                                : 'text-slate-500'
                          }`}
                        >
                          <option value="active">Active</option>
                          <option value="held">Held</option>
                          <option value="completed">Completed</option>
                        </select>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              runAction('Logging daily dose...', () =>
                                actions.updateMedication(patient.id, med.id, {
                                  daysCompleted: med.daysCompleted + 1,
                                  lastAdministeredAt: new Date()
                                    .toISOString()
                                    .slice(0, 16)
                                    .replace('T', ' '),
                                })
                              )
                            }
                            className="px-2.5 py-1 text-xs font-medium text-teal-700 hover:bg-teal-50 border border-teal-200 rounded-md"
                          >
                            Log Day +1
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              runAction('Removing medication...', () =>
                                actions.deleteMedication(patient.id, med.id)
                              )
                            }
                            aria-label={`Remove ${med.name}`}
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded-md"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* SECTION 3: DIAGNOSTIC TESTS & LABS */}
      {section === 'tests' && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Diagnostic Tests &amp; Biomarkers
              </h2>
              <p className="text-xs text-slate-500">
                Laboratory assays, imaging findings, genetic panels, and reference ranges.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowTestForm((s) => !s)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showTestForm ? 'Cancel' : 'Add Test / Lab'}</span>
            </button>
          </div>

          {showTestForm && (
            <form
              onSubmit={handleCreateTest}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Test / Imaging Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={tstName}
                    onChange={(e) => setTstName(e.target.value)}
                    placeholder="e.g. Serum Ferritin / Alpha-Galactosidase A"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                  <select
                    value={tstCat}
                    onChange={(e) => setTstCat(e.target.value as DiagnosticTest['category'])}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="Laboratory">Laboratory</option>
                    <option value="Biomarker">Biomarker</option>
                    <option value="Imaging">Imaging</option>
                    <option value="Genetic">Genetic</option>
                    <option value="Pathology">Pathology</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                  <select
                    value={tstStatus}
                    onChange={(e) => setTstStatus(e.target.value as TestStatus)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="pending">Pending</option>
                    <option value="normal">Normal</option>
                    <option value="abnormal">Abnormal</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Result Value</label>
                  <input
                    type="text"
                    value={tstVal}
                    onChange={(e) => setTstVal(e.target.value)}
                    placeholder="e.g. 6.4 or Pending"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Unit</label>
                  <input
                    type="text"
                    value={tstUnit}
                    onChange={(e) => setTstUnit(e.target.value)}
                    placeholder="e.g. mg/dL"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Reference Range
                  </label>
                  <input
                    type="text"
                    value={tstRange}
                    onChange={(e) => setTstRange(e.target.value)}
                    placeholder="e.g. 20.0 – 50.0"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Clinical Interpretation
                </label>
                <input
                  type="text"
                  value={tstInterp}
                  onChange={(e) => setTstInterp(e.target.value)}
                  placeholder="Summary of clinical relevance"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                >
                  Save Diagnostic Test
                </button>
              </div>
            </form>
          )}

          {patient.tests.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
              <FlaskConical className="w-6 h-6 text-slate-400 mx-auto mb-2" />
              <p className="text-sm text-slate-600">No diagnostic tests logged yet.</p>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 bg-slate-50/70">
                    <th className="py-3 px-4">Test &amp; Category</th>
                    <th className="py-3 px-4">Dates</th>
                    <th className="py-3 px-4 text-right">Result</th>
                    <th className="py-3 px-4 text-right">Reference</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Clinical Interpretation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {patient.tests.map((test) => {
                    const st = formatTestStatus(test.status);
                    return (
                      <tr key={test.id} className="hover:bg-slate-50/70 align-top">
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-900">{test.testName}</div>
                          <div className="text-xs text-slate-500 mt-0.5">{test.category}</div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-xs font-mono tabular-nums text-slate-600">
                          <div>Ord {test.orderedDate}</div>
                          {test.resultDate && (
                            <div className="text-slate-400 mt-0.5">Res {test.resultDate}</div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap font-mono tabular-nums">
                          <span className="font-semibold text-slate-900">{test.resultValue}</span>
                          {test.unit && test.unit !== '-' && (
                            <span className="text-xs text-slate-500 ml-1">{test.unit}</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap font-mono tabular-nums text-xs text-slate-500">
                          {test.referenceRange}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className={`inline-flex items-center gap-1.5 text-xs ${st.colorClass}`}>
                            {st.icon}
                            <span>{st.label}</span>
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600 leading-relaxed max-w-sm">
                          {test.interpretation || '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* SECTION 4: CLINICAL NOTES */}
      {section === 'notes' && (
        <section className="space-y-4">
          <form
            onSubmit={handleAddNote}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">Add Clinical Note</h2>
              <select
                value={noteType}
                onChange={(e) => setNoteType(e.target.value as ClinicalNote['noteType'])}
                className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white text-slate-700"
              >
                <option value="Progress Note">Progress Note</option>
                <option value="Consult Note">Consult Note</option>
                <option value="Lab Review">Lab Review</option>
                <option value="Discharge Plan">Discharge Plan</option>
              </select>
            </div>
            <textarea
              rows={3}
              value={noteSummary}
              onChange={(e) => setNoteSummary(e.target.value)}
              placeholder="Document clinical progression, medication response, or specialist discussion..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
              >
                Append Note
              </button>
            </div>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {patient.notes.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No clinical notes documented yet.
              </div>
            ) : (
              patient.notes.map((note) => (
                <article key={note.id} className="p-5 space-y-2">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
                    <span className="font-semibold text-slate-900">{note.noteType}</span>
                    <span aria-hidden="true">·</span>
                    <span>{note.author}</span>
                    <span aria-hidden="true">·</span>
                    <span>{note.role}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{note.createdAt}</span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">{note.summary}</p>
                </article>
              ))
            )}
          </div>
        </section>
      )}
    </div>
  );
};
