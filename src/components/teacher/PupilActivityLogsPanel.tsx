import {
  Activity,
  Download,
  Home,
  School,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import { downloadLocalFile } from '../../services/googleDriveService';
import { isSchoolInSessionNow } from '../../utils/schoolTimetableEngine';
import { SaveToDriveButton } from '../shared/SaveToDriveButton';

interface PupilActivityLogsPanelProps {
  actorName: string;
  isAdmin: boolean;
}

export function PupilActivityLogsPanel({ actorName, isAdmin }: PupilActivityLogsPanelProps) {
  const db = useAfLDatabase();
  const homeSettings = dataService.getHomeModeSettings();
  const logs = db.settings.schedule.pupilActivityLogs ?? [];
  const schoolNow = useMemo(
    () => isSchoolInSessionNow(db.settings.schedule.schoolBellSchedule),
    [db.settings.schedule.schoolBellSchedule]
  );

  const [modeFilter, setModeFilter] = useState<'all' | 'home' | 'school'>('all');
  const [search, setSearch] = useState('');

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((entry) => {
      if (modeFilter !== 'all' && entry.mode !== modeFilter) return false;
      if (
        q &&
        !entry.studentName.toLowerCase().includes(q) &&
        !entry.studentCode.toLowerCase().includes(q) &&
        !entry.className.toLowerCase().includes(q) &&
        !entry.detail.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [logs, modeFilter, search]);

  const homeCount = logs.filter((l) => l.mode === 'home').length;
  const schoolCount = logs.filter((l) => l.mode === 'school').length;
  const eSafetyCount = logs.filter((l) => l.activityType === 'esafety-pledge').length;

  const buildActivityCsv = () => {
    const safeCell = (v: unknown) => {
      const raw = String(v ?? '');
      const safe = /^[=+\-@\t\r]/.test(raw.trimStart()) ? `'${raw}` : raw;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const header = [
      'Timestamp',
      'Qatar Time',
      'Mode',
      'Pupil Code',
      'Pupil Name',
      'Class',
      'Year Group',
      'Activity Type',
      'E-Safety Confirmed',
      'Detail',
    ].map(safeCell).join(',');
    const rows = filteredLogs.map((r) =>
      [
        r.timestamp,
        r.qatarTimeLabel,
        r.mode,
        r.studentCode,
        r.studentName,
        r.className,
        r.yearGroup,
        r.activityType,
        r.eSafetyConfirmed ? 'Yes' : 'No',
        r.detail,
      ].map(safeCell).join(',')
    );
    return '\uFEFF' + [header, ...rows].join('\r\n');
  };

  return (
    <section className="studio-card p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 font-mono text-xs font-extrabold uppercase tracking-wider text-emerald-900">
            <Home className="h-3.5 w-3.5" />
            After-School Home Mode, E-Safety &amp; Activity Logs
          </span>
          <h3 className="mt-1 font-display text-lg font-extrabold text-ink-primary">
            Home Practice Controls &amp; Saved Pupil Activity Audit Log
          </h3>
          <p className="text-xs text-slate-600">
            Outside Qatar school hours ({schoolNow.schoolWindowLabel}), pupils automatically enter calm Home Mode with no countdown timers, mandatory E-Safety checks, and independent work. Every activity is logged below.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              downloadLocalFile(
                `MyComputing_Pupil_Activity_Log_${new Date().toISOString().slice(0, 10)}.csv`,
                buildActivityCsv(),
                'text/csv; charset=utf-8'
              )
            }
            className="studio-btn-secondary text-xs px-3 py-1.5"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <SaveToDriveButton
            compact
            label="Save Log to Drive"
            category="export"
            mimeType="text/csv; charset=utf-8"
            savedBy={actorName}
            fileName={`MyComputing_Activity_Log_${new Date().toISOString().slice(0, 10)}.csv`}
            getContent={buildActivityCsv}
          />
        </div>
      </div>

      {/* Home Mode Policy Toggles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
        {(
          [
            {
              key: 'autoAfterSchoolHours' as const,
              label: 'Auto Home Mode After School',
              desc: 'Switches on outside Qatar bell hours & weekends',
            },
            {
              key: 'forceHomeMode' as const,
              label: 'Force Home Mode Now',
              desc: 'Preview Home Mode or use for remote/online days',
            },
            {
              key: 'requireESafetyPledge' as const,
              label: 'Force Home E-Safety Pledge',
              desc: 'Pupils confirm 3 e-safety rules before home study',
            },
            {
              key: 'pauseSocialTradingAtHome' as const,
              label: 'Pause Social Exchanges at Home',
              desc: 'Keeps home practice focused on independent learning',
            },
            {
              key: 'showParentTipCard' as const,
              label: 'Show Parent Support Tip',
              desc: 'Displays a quick family conversation prompt',
            },
          ] as const
        ).map((item) => {
          const active = homeSettings[item.key];
          return (
            <button
              key={item.key}
              type="button"
              disabled={!isAdmin}
              onClick={() => dataService.saveHomeModeSettings({ [item.key]: !active })}
              className={`rounded-xl border p-3 text-left transition-colors ${
                active
                  ? 'border-emerald-400 bg-emerald-50/70'
                  : 'border-slate-200 bg-slate-50/70'
              } ${!isAdmin ? 'opacity-70 cursor-not-allowed' : ''}`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-extrabold text-ink-primary leading-tight">{item.label}</span>
                <span
                  className={`rounded px-1.5 py-0.5 text-xs font-black ${
                    active ? 'bg-emerald-700 text-white' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {active ? 'ON' : 'OFF'}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600 leading-snug">{item.desc}</p>
            </button>
          );
        })}
      </div>

      {/* Live Status & Summary Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
        <div className="rounded-xl border border-slate-200 bg-canvas p-3">
          <div className="text-xs font-extrabold uppercase text-slate-500">Current Qatar Status</div>
          <div className="mt-0.5 font-extrabold text-ink-primary">
            {homeSettings.forceHomeMode
              ? 'Forced Home Mode'
              : schoolNow.inSchoolHours
                ? 'School Lab Hours'
                : 'After-School Home Mode'}
          </div>
          <div className="font-mono text-xs text-slate-500">{schoolNow.qatarTimeLabel}</div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
          <div className="text-xs font-extrabold uppercase text-emerald-800">Home Practice Logs</div>
          <div className="mt-0.5 text-lg font-black text-emerald-950">{homeCount}</div>
        </div>
        <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3">
          <div className="text-xs font-extrabold uppercase text-strand-systems-deep">School Lab Logs</div>
          <div className="mt-0.5 text-lg font-black text-strand-systems-deep">{schoolCount}</div>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3">
          <div className="text-xs font-extrabold uppercase text-amber-900">E-Safety Pledges</div>
          <div className="mt-0.5 text-lg font-black text-amber-950">{eSafetyCount}</div>
        </div>
      </div>

      {/* Filter & Table */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5">
          {(['all', 'home', 'school'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setModeFilter(m)}
              className={`rounded-lg px-2.5 py-1 font-extrabold capitalize ${
                modeFilter === m
                  ? 'bg-strand-systems text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {m === 'all' ? `All (${logs.length})` : m === 'home' ? `Home (${homeCount})` : `School (${schoolCount})`}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <input aria-label="text input"
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search pupil, class or activity..."
            className="studio-input px-2.5 py-1 text-xs w-56"
          />
          {isAdmin && logs.length > 0 && (
            <button
              type="button"
              onClick={() => dataService.clearPupilActivityLogs()}
              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-strand-media-tint px-2.5 py-1 text-xs font-bold text-strand-media-deep hover:bg-strand-media-tint"
            >
              <Trash2 className="h-3 w-3" />
              Clear Log
            </button>
          )}
        </div>
      </div>

      <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-200">
        {filteredLogs.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500 flex flex-col items-center gap-1.5">
            <Activity className="h-5 w-5 text-slate-400" />
            <span>No pupil activity entries yet. Sign-ins, e-safety pledges, simulators, and quizzes log here automatically.</span>
          </div>
        ) : (
          <table className="w-full border-collapse text-xs">
            <thead className="sticky top-0 bg-slate-100 text-xs font-extrabold uppercase text-slate-600">
              <tr>
                <th className="px-3 py-2 text-left">Qatar Time</th>
                <th className="px-3 py-2 text-left">Mode</th>
                <th className="px-3 py-2 text-left">Pupil</th>
                <th className="px-3 py-2 text-left">Activity</th>
                <th className="px-3 py-2 text-left">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filteredLogs.slice(0, 120).map((entry) => (
                <tr key={entry.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2 font-mono text-xs text-slate-600 whitespace-nowrap">
                    {entry.qatarTimeLabel}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {entry.mode === 'home' ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-xs font-extrabold text-emerald-900">
                        <Home className="h-3 w-3" /> Home
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 border border-blue-200 px-2 py-0.5 text-xs font-extrabold text-strand-systems-deep">
                        <School className="h-3 w-3" /> School
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap font-bold text-ink-primary">
                    {entry.studentName}{' '}
                    <span className="font-mono text-xs text-slate-500">({entry.className})</span>
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-xs font-bold text-slate-700">
                      {entry.activityType === 'esafety-pledge' && (
                        <ShieldCheck className="h-3 w-3 text-emerald-700" />
                      )}
                      {entry.activityType}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-slate-700">{entry.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
