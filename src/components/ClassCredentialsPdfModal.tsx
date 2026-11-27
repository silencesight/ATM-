import React, { useMemo, useState } from 'react';
import {
  X,
  FileDown,
  Users,
  Scissors,
  Table,
  CheckCircle2,
  KeyRound,
  ShieldCheck,
  QrCode,
} from 'lucide-react';
import { Classroom, Student, TeacherSettings } from '../types';
import {
  CredentialsPdfLayout,
  downloadPdfBytes,
  generateClassCredentialsPdf,
  groupStudentsByClassroom,
} from '../utils/pdfGenerator';

interface ClassCredentialsPdfModalProps {
  isOpen: boolean;
  onClose: () => void;
  students: Student[];
  classrooms: Classroom[];
  settings: TeacherSettings;
  initialClassFilter?: string;
}

export const ClassCredentialsPdfModal: React.FC<ClassCredentialsPdfModalProps> = ({
  isOpen,
  onClose,
  students,
  classrooms,
  settings,
  initialClassFilter = 'all',
}) => {
  const [selectedClassId, setSelectedClassId] = useState<string>(initialClassFilter || 'all');
  const [layout, setLayout] = useState<CredentialsPdfLayout>('slips');
  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);

  const portalUrl = 'https://silencesight.github.io/ATM-/?portal=student';

  const groups = useMemo(
    () => groupStudentsByClassroom(students, classrooms, selectedClassId),
    [students, classrooms, selectedClassId]
  );

  const totalSelectedStudents = useMemo(
    () => groups.reduce((acc, g) => acc + g.students.length, 0),
    [groups]
  );

  if (!isOpen) return null;

  const handleDownloadPdf = async () => {
    setIsDownloading(true);
    setDownloadSuccess(null);
    try {
      const pdfBytes = generateClassCredentialsPdf({
        students,
        classrooms,
        selectedClassId,
        layout,
        settings,
        portalShortUrl: portalUrl,
      });

      const classLabel =
        selectedClassId === 'all'
          ? 'All_Classes'
          : (groups[0]?.className || 'Class').replace(/[^a-zA-Z0-9_-]+/g, '_');
      const modeLabel = layout === 'roster' ? 'Teacher_Roster' : 'Student_Login_Cards';
      const dateLabel = new Date().toISOString().slice(0, 10);
      const filename = `ATM_Credentials_${classLabel}_${modeLabel}_${dateLabel}.pdf`;

      const res = await downloadPdfBytes(pdfBytes, filename);
      if (res.ok) {
        setDownloadSuccess(`Saved "${res.savedName}" (${totalSelectedStudents} students)!`);
      }
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col glass-panel rounded-3xl border border-primary-container/35 shadow-2xl specular-edge overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-outline-variant/25 flex items-center justify-between gap-4 bg-surface-container-low/60">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center text-cyan-300">
              <FileDown className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase tracking-widest text-cyan-300 font-bold block">
                Class Login Credentials PDF Generator
              </span>
              <h2 className="text-lg font-headline font-extrabold text-on-surface">
                Download Student Usernames &amp; Passwords (.PDF)
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl glass-pill flex items-center justify-center text-on-surface-variant hover:text-on-surface cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Controls Bar */}
        <div className="px-6 py-4 border-b border-outline-variant/20 bg-surface-container/40 grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Class Selector */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-mono uppercase tracking-wider text-on-surface-variant font-bold flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-primary-container" />
              1. Select Class / Course
            </label>
            <select
              value={selectedClassId}
              onChange={(e) => {
                setSelectedClassId(e.target.value);
                setDownloadSuccess(null);
              }}
              className="w-full glass-well rounded-xl px-3.5 py-2.5 text-xs font-headline font-bold text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-container"
            >
              <option value="all" className="bg-slate-900 text-white">
                All Classes — Separate Page per Class ({students.filter((s) => s.cardStatus !== 'delisted').length}{' '}
                Students)
              </option>
              {classrooms.map((cls) => {
                const count = students.filter(
                  (s) => s.cardStatus !== 'delisted' && s.classId === cls.id
                ).length;
                return (
                  <option key={cls.id} value={cls.id} className="bg-slate-900 text-white">
                    {cls.name} ({count} Students)
                  </option>
                );
              })}
            </select>
          </div>

          {/* Layout Mode Selector */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-mono uppercase tracking-wider text-on-surface-variant font-bold flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-emerald-400" />
              2. Choose PDF Layout Format
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setLayout('slips');
                  setDownloadSuccess(null);
                }}
                className={`px-3 py-2.5 rounded-xl text-xs font-headline font-bold flex items-center justify-center gap-1.5 border transition-all cursor-pointer ${
                  layout === 'slips'
                    ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/60 shadow-md'
                    : 'glass-well text-on-surface-variant border-outline-variant/25 hover:text-on-surface'
                }`}
              >
                <Scissors className="w-3.5 h-3.5" />
                <span>Cut-Out Login Slips</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setLayout('roster');
                  setDownloadSuccess(null);
                }}
                className={`px-3 py-2.5 rounded-xl text-xs font-headline font-bold flex items-center justify-center gap-1.5 border transition-all cursor-pointer ${
                  layout === 'roster'
                    ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/60 shadow-md'
                    : 'glass-well text-on-surface-variant border-outline-variant/25 hover:text-on-surface'
                }`}
              >
                <Table className="w-3.5 h-3.5" />
                <span>Teacher Roster Table</span>
              </button>
            </div>
          </div>
        </div>

        {/* Live Preview Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {downloadSuccess && (
            <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 text-xs font-mono flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{downloadSuccess}</span>
            </div>
          )}

          {groups.length === 0 ? (
            <div className="text-center py-12 text-on-surface-variant text-sm">
              No active students found in this class filter.
            </div>
          ) : (
            groups.map((group) => (
              <div
                key={group.classId}
                className="glass-well rounded-2xl p-4 sm:p-5 border border-outline-variant/25 space-y-3"
              >
                <div className="flex items-center justify-between flex-wrap gap-2 border-b border-outline-variant/20 pb-2.5">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-cyan-400" />
                    <h3 className="text-sm font-headline font-extrabold text-on-surface">
                      {group.className}
                    </h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-primary-container/15 text-primary-container font-bold">
                      {group.students.length} Students
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-on-surface-variant">
                    {layout === 'slips'
                      ? 'Preview: Individual Private Cut-Out Cards'
                      : 'Preview: Master Class Roster Table'}
                  </span>
                </div>

                {layout === 'roster' ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs font-mono">
                      <thead>
                        <tr className="text-[10px] uppercase tracking-wider text-on-surface-variant border-b border-outline-variant/20">
                          <th className="py-2 pr-3">#</th>
                          <th className="py-2 pr-4">Username (FULL NAME IN CAPS)</th>
                          <th className="py-2 pr-4">Active Password / PIN</th>
                          <th className="py-2 pr-3">Auth Source</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-outline-variant/15">
                        {group.students.map((st, idx) => {
                          const hasCustom = Boolean(
                            st.customPassword && st.customPassword.trim().length > 0
                          );
                          const pass = hasCustom ? st.customPassword!.trim() : st.cvv;
                          return (
                            <tr key={st.id} className="hover:bg-white/5">
                              <td className="py-2 pr-3 text-on-surface-variant">{idx + 1}</td>
                              <td className="py-2 pr-4 font-bold text-on-surface">
                                {st.name.toUpperCase()}
                              </td>
                              <td className="py-2 pr-4 font-extrabold text-emerald-400">{pass}</td>
                              <td className="py-2 pr-3 text-[10px] text-on-surface-variant">
                                {hasCustom ? 'Custom Password' : 'Card CVV'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {group.students.slice(0, 8).map((st) => {
                      const hasCustom = Boolean(
                        st.customPassword && st.customPassword.trim().length > 0
                      );
                      const pass = hasCustom ? st.customPassword!.trim() : st.cvv;
                      return (
                        <div
                          key={st.id}
                          className="rounded-xl border border-dashed border-outline-variant/50 bg-surface-container-low/70 p-3 space-y-2"
                        >
                          <div className="flex items-center justify-between text-[10px] font-mono text-cyan-300 font-bold">
                            <span>{settings.schoolName || 'Oxford English Academy'}</span>
                            <span>{group.className}</span>
                          </div>
                          <div className="bg-black/25 rounded-lg px-2.5 py-1.5">
                            <span className="text-[9px] font-mono uppercase text-on-surface-variant block">
                              1. Username (IN CAPS)
                            </span>
                            <span className="text-xs font-mono font-bold text-on-surface block truncate">
                              {st.name.toUpperCase()}
                            </span>
                          </div>
                          <div className="bg-emerald-500/10 border border-emerald-400/25 rounded-lg px-2.5 py-1.5 flex items-center justify-between">
                            <div>
                              <span className="text-[9px] font-mono uppercase text-emerald-300/80 block">
                                2. Active Password / PIN
                              </span>
                              <span className="text-sm font-mono font-extrabold text-emerald-300">
                                {pass}
                              </span>
                            </div>
                            <QrCode className="w-5 h-5 text-emerald-400/60" />
                          </div>
                        </div>
                      );
                    })}
                    {group.students.length > 8 && (
                      <div className="sm:col-span-2 text-center text-[11px] font-mono text-on-surface-variant py-1">
                        + {group.students.length - 8} more student login slips included in the downloaded PDF...
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-outline-variant/25 bg-surface-container-low/70 flex items-center justify-between gap-3 flex-wrap">
          <p className="text-[11px] font-mono text-on-surface-variant">
            Includes {totalSelectedStudents} active student{totalSelectedStudents === 1 ? '' : 's'} across{' '}
            {groups.length} class{groups.length === 1 ? '' : 'es'}.
          </p>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl glass-pill text-xs font-headline font-bold text-on-surface-variant hover:text-on-surface cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              disabled={isDownloading || totalSelectedStudents === 0}
              onClick={handleDownloadPdf}
              className="liquid-button-primary px-5 py-2.5 rounded-xl text-xs font-headline font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <FileDown className="w-4 h-4" />
              <span>
                {isDownloading
                  ? 'Generating PDF...'
                  : layout === 'slips'
                  ? 'Download Cut-Out Login Cards (.PDF)'
                  : 'Download Class Roster (.PDF)'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
