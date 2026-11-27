import React, { useEffect, useState } from 'react';
import { Clock, CheckCircle2, Sparkles, Calendar } from 'lucide-react';
import { Student, TeacherSettings } from '../types';
import {
  getEndOfMonthCountdown,
  isSalaryPaidInCurrentMonth,
} from '../utils/studentFormatters';

interface MonthlySalaryCountdownProps {
  student: Student;
  settings: TeacherSettings;
}

export const MonthlySalaryCountdown: React.FC<MonthlySalaryCountdownProps> = ({
  student,
  settings,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const countdown = getEndOfMonthCountdown(now);
  const alreadyPaidThisMonth = isSalaryPaidInCurrentMonth(student, now);

  const expectedSalary =
    typeof student.customSalaryAmount === 'number' && student.customSalaryAmount > 0
      ? student.customSalaryAmount
      : settings.monthlyPayment || 482;

  return (
    <div className="glass-panel rounded-3xl p-4 sm:p-5 border border-emerald-400/30 specular-edge shadow-xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Left: Title & Expected Monthly Salary */}
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300">
              <Clock className="w-4 h-4" />
            </span>
            <div>
              <span className="text-[10px] font-mono uppercase tracking-widest text-emerald-300 font-bold block">
                End-of-Month Payroll Schedule
              </span>
              <h3 className="text-sm sm:text-base font-headline font-extrabold text-on-surface flex items-center gap-2">
                <span>Monthly Salary Countdown</span>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-extrabold bg-emerald-500/15 text-emerald-300 border border-emerald-400/35">
                  +E${expectedSalary}
                </span>
              </h3>
            </div>
          </div>
          <p className="text-[11px] font-mono text-on-surface-variant flex items-center gap-1.5 pl-9">
            <Calendar className="w-3 h-3 text-primary-container shrink-0" />
            <span>Payday Target: {countdown.targetDateLabel} (End of Month)</span>
          </p>
        </div>

        {/* Right: Countdown Boxes or Paid Banner */}
        {alreadyPaidThisMonth ? (
          <div className="px-4 py-2.5 rounded-2xl bg-emerald-500/15 border border-emerald-400/45 flex items-center gap-2.5 text-emerald-200">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <div>
              <span className="text-xs font-headline font-extrabold block">
                Monthly Salary Received!
              </span>
              <span className="text-[10px] font-mono text-emerald-300/85">
                Next cycle unlocks next month
              </span>
            </div>
          </div>
        ) : countdown.isLastDayOfMonth ? (
          <div className="px-4 py-2.5 rounded-2xl bg-amber-400/20 border border-amber-400/55 flex items-center gap-2.5 text-amber-200 animate-pulse">
            <Sparkles className="w-5 h-5 text-amber-300 shrink-0" />
            <div>
              <span className="text-xs font-headline font-extrabold block">
                Payday Today! (+E${expectedSalary})
              </span>
              <span className="text-[10px] font-mono text-amber-200/85">
                Ready for Teacher end-of-month disbursement
              </span>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-2 shrink-0">
            {[
              { label: 'DAYS', val: countdown.days },
              { label: 'HRS', val: countdown.hours },
              { label: 'MIN', val: countdown.minutes },
              { label: 'SEC', val: countdown.seconds },
            ].map((unit) => (
              <div
                key={unit.label}
                className="glass-well rounded-xl px-2.5 py-2 text-center border border-outline-variant/25 min-w-[54px]"
              >
                <span className="text-base sm:text-lg font-mono font-extrabold text-on-surface block leading-none">
                  {String(unit.val).padStart(2, '0')}
                </span>
                <span className="text-[9px] font-mono uppercase tracking-wider text-on-surface-variant mt-1 block">
                  {unit.label}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
