import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  CloudSun,
  Printer,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { dataService } from '../../services/dataService';
import type {
  AfterSchoolClubRoom,
  AfterSchoolDutyLocation,
  SchoolBellSchedule,
  SchoolWeekday,
  StaffAccount,
  TeacherTimetable,
} from '../../types/afl';
import { escapePrintHtml, printHtmlDocument } from '../../utils/printHelper';
import {
  AFTER_SCHOOL_CLUB_ROOMS,
  AFTER_SCHOOL_DUTY_LOCATIONS,
  buildMasterDutyCoverage,
  getAfterSchoolClubRoomLabel,
  getAfterSchoolDutyLabel,
  getEffectiveWeatherBreakMode,
  getOutdoorZoneLabel,
  getQatarClockParts,
  isBreakOutdoor,
  isRamadanTimetableActive,
  OUTDOOR_ZONE_NUMBERS,
  resolveStaffTimetable,
  SCHOOL_WEEKDAYS,
  WEATHER_BREAK_MODE_META,
} from '../../utils/schoolTimetableEngine';
import { PrismSelect } from '../shared/PrismSelect';

interface MasterBreakDutyRotaPanelProps {
  schedule: SchoolBellSchedule;
  allTimetables: Record<string, TeacherTimetable>;
  staffAccounts: StaffAccount[];
  actorName?: string;
  onFlashNotice: (msg: string) => void;
}

export function MasterBreakDutyRotaPanel({
  schedule,
  allTimetables,
  staffAccounts,
  actorName = 'Admin',
  onFlashNotice,
}: MasterBreakDutyRotaPanelProps) {
  const activeStaff = useMemo(() => staffAccounts.filter((s) => s.active), [staffAccounts]);
  const weatherInfo = useMemo(() => getEffectiveWeatherBreakMode(schedule), [schedule]);
  const weatherMeta = WEATHER_BREAK_MODE_META[weatherInfo.mode];
  const ramadanActive = useMemo(() => isRamadanTimetableActive(schedule), [schedule]);
  const b1Out = isBreakOutdoor(weatherInfo.mode, 1);
  const b2Out = !ramadanActive && isBreakOutdoor(weatherInfo.mode, 2);
  const indoorAreas = schedule.indoorDutyAreas ?? ['Classroom', 'Main Hall', 'Computer Lab'];

  const [mobileDay, setMobileDay] = useState<SchoolWeekday>(() => {
    const w = getQatarClockParts().weekday as SchoolWeekday;
    return SCHOOL_WEEKDAYS.includes(w) ? w : 'Sun';
  });

  const coverage = useMemo(
    () => buildMasterDutyCoverage(schedule, allTimetables, activeStaff),
    [schedule, allTimetables, activeStaff]
  );

  const totalDoubleBookings = coverage.reduce((sum, d) => sum + d.doubleBookedAlerts.length, 0);
  const totalClubConflicts = coverage.reduce((sum, d) => sum + d.clubRoomConflicts.length, 0);
  const totalSafeguardingAlerts = coverage.reduce((sum, d) => sum + d.safeguardingAlerts.length, 0);

  const getTimetable = (staffId: string): TeacherTimetable => {
    const staffObj = activeStaff.find((s) => s.id === staffId);
    const resolved = staffObj
      ? resolveStaffTimetable(allTimetables, staffObj)
      : allTimetables[staffId];
    return resolved ?? { teacherId: staffId, slots: [], showLiveTimer: true };
  };

  const updateBreakDuty = (
    staffId: string,
    day: SchoolWeekday,
    breakNumber: 1 | 2,
    outdoor: boolean,
    rawVal: string
  ) => {
    const tt = getTimetable(staffId);
    const prevDay = tt.breakDuties?.[day] ?? {};
    const nextDay = { ...prevDay };
    if (outdoor) {
      const z = Number(rawVal);
      if (breakNumber === 1) nextDay.break1Zone = z >= 1 && z <= 7 ? z : null;
      else nextDay.break2Zone = z >= 1 && z <= 7 ? z : null;
    } else {
      const area = rawVal === 'none' ? '' : rawVal;
      if (breakNumber === 1) nextDay.break1IndoorArea = area;
      else nextDay.break2IndoorArea = area;
    }
    const staffName = activeStaff.find((s) => s.id === staffId)?.displayName ?? staffId;
    const dutyTarget = outdoor
      ? Number(rawVal) >= 1 && Number(rawVal) <= 7
        ? `Zone ${Number(rawVal)}`
        : 'Cleared'
      : rawVal === 'none' || !rawVal
        ? 'Cleared'
        : rawVal;
    const breakLabel = ramadanActive && breakNumber === 1 ? 'Ramadan Break' : `Break ${breakNumber}`;
    dataService.saveTeacherTimetable(
      {
        ...tt,
        breakDuties: {
          ...(tt.breakDuties ?? {}),
          [day]: nextDay,
        },
      },
      actorName,
      `${staffName} · ${day} ${breakLabel} (${outdoor ? 'Outdoor' : 'Indoor'}) -> ${dutyTarget}`
    );
    onFlashNotice(`Updated ${day} ${breakLabel} duty allocation.`);
  };

  const updateAfterSchoolGate = (
    staffId: string,
    day: SchoolWeekday,
    location: AfterSchoolDutyLocation
  ) => {
    const tt = getTimetable(staffId);
    const staffName = activeStaff.find((s) => s.id === staffId)?.displayName ?? staffId;
    const label = getAfterSchoolDutyLabel(location);
    dataService.saveTeacherTimetable(
      {
        ...tt,
        afterSchoolDuties: {
          ...(tt.afterSchoolDuties ?? {}),
          [day]: { location },
        },
      },
      actorName,
      `${staffName} · ${day} After-School Duty -> ${label}`
    );
    onFlashNotice(`Updated ${day} After-School Duty (${label}).`);
  };

  const updateClub = (
    staffId: string,
    patch: { enabled?: boolean; day?: SchoolWeekday; room?: AfterSchoolClubRoom; clubName?: string }
  ) => {
    const tt = getTimetable(staffId);
    const staffName = activeStaff.find((s) => s.id === staffId)?.displayName ?? staffId;
    const prev = tt.afterSchoolClub ?? {
      enabled: false,
      day: 'Tue' as SchoolWeekday,
      room: 'computer-lab' as AfterSchoolClubRoom,
      clubName: 'Computing Club',
      startTime: schedule.afterSchoolClubWindow?.startTime ?? '13:40',
      endTime: schedule.afterSchoolClubWindow?.endTime ?? '14:20',
    };
    const mergedClub = { ...prev, ...patch };
    dataService.saveTeacherTimetable(
      {
        ...tt,
        afterSchoolClub: mergedClub,
      },
      actorName,
      `${staffName} · After-School Club -> ${mergedClub.enabled ? `${mergedClub.day} (${mergedClub.room})` : 'Disabled'}`
    );
    onFlashNotice('Updated weekly After-School Club allocation.');
  };

  const handlePrintMasterRota = () => {
    const b1Label = ramadanActive ? 'Ramadan Break' : 'B1';
    const staffRows = activeStaff
      .map((s) => {
        const tt = getTimetable(s.id);
        const dayCells = SCHOOL_WEEKDAYS.map((day) => {
          const d = tt.breakDuties?.[day];
          const b1 = b1Out
            ? d?.break1Zone
              ? getOutdoorZoneLabel(schedule, d.break1Zone)
              : '—'
            : d?.break1IndoorArea || 'Indoor';
          const b2 = ramadanActive
            ? ''
            : b2Out
              ? d?.break2Zone
                ? getOutdoorZoneLabel(schedule, d.break2Zone)
                : '—'
              : d?.break2IndoorArea || 'Indoor';
          const gate = tt.afterSchoolDuties?.[day]?.location;
          const gateStr = gate && gate !== 'none' ? getAfterSchoolDutyLabel(gate) : '—';
          const clubStr =
            tt.afterSchoolClub?.enabled && tt.afterSchoolClub.day === day
              ? `${tt.afterSchoolClub.clubName || 'Club'} (${getAfterSchoolClubRoomLabel(tt.afterSchoolClub.room)})`
              : '';
          const gateWin = ramadanActive
            ? { startTime: '12:35', endTime: '12:50' }
            : (schedule.afterSchoolDutyWindow ?? { startTime: '13:30', endTime: '13:45' });
          const clubStart = tt.afterSchoolClub?.startTime || schedule.afterSchoolClubWindow?.startTime || '13:40';
          const clubEnd = tt.afterSchoolClub?.endTime || schedule.afterSchoolClubWindow?.endTime || '14:20';
          const clubLineHtml = clubStr
            ? ramadanActive
              ? `<div style="color:#64748B;font-weight:700;"><strong>Club:</strong> Paused (Ramadan) — ${escapePrintHtml(clubStr)}</div>`
              : `<div style="color:#5B21B6;font-weight:700;"><strong>Club (${escapePrintHtml(clubStart)}–${escapePrintHtml(clubEnd)}):</strong> ${escapePrintHtml(clubStr)}</div>`
            : '';
          return `
            <td style="border:1px solid #cbd5e1;padding:6px;font-size:11px;vertical-align:top;">
              <div><strong>${b1Label}:</strong> ${escapePrintHtml(b1)}</div>
              ${ramadanActive ? '' : `<div><strong>B2:</strong> ${escapePrintHtml(b2)}</div>`}
              <div><strong>Gate (${escapePrintHtml(gateWin.startTime)}–${escapePrintHtml(gateWin.endTime)}):</strong> ${escapePrintHtml(gateStr)}</div>
              ${clubLineHtml}
            </td>
          `;
        }).join('');
        return `
          <tr>
            <td style="border:1px solid #cbd5e1;padding:6px;font-weight:700;font-size:11px;">${escapePrintHtml(s.displayName)}</td>
            ${dayCells}
          </tr>
        `;
      })
      .join('');

    printHtmlDocument({
      documentType: 'Master Weekly Break & After-School Duty Rota',
      title: 'Master Break Duty, Gate Duty & After-School Club Rota',
      subtitle: `Active Weather Mode: ${weatherMeta.label}${weatherInfo.isTodayOverride ? ' (Today Override)' : ''}${ramadanActive ? ' · Ramadan Timetable' : ''} · ${getQatarClockParts().isoDate}`,
      landscape: true,
      bodyHtml: `
        <div class="hs-meta-strip">
          <span><strong>Weather Mode:</strong> ${escapePrintHtml(weatherMeta.label)}</span>
          <span><strong>${ramadanActive ? 'Ramadan Break' : 'Break 1'}:</strong> ${b1Out ? 'Outdoor (Zones 1–7)' : 'Indoor'}</span>
          ${ramadanActive ? '' : `<span><strong>Break 2:</strong> ${b2Out ? 'Outdoor (Zones 1–7)' : 'Indoor'}</span>`}
          <span><strong>After-School Duty:</strong> ${ramadanActive ? '12:35–12:50 (Ramadan)' : `${schedule.afterSchoolDutyWindow?.startTime ?? '13:30'}–${schedule.afterSchoolDutyWindow?.endTime ?? '13:45'}`}</span>
          <span><strong>After-School Club:</strong> ${ramadanActive ? 'Paused during Ramadan' : `${schedule.afterSchoolClubWindow?.startTime ?? '13:40'}–${schedule.afterSchoolClubWindow?.endTime ?? '14:20'}`}</span>
        </div>
        <table>
          <thead>
            <tr>
              <th style="width:16%;">Staff Member</th>
              ${SCHOOL_WEEKDAYS.map((d) => `<th style="width:16.8%;">${d}</th>`).join('')}
            </tr>
          </thead>
          <tbody>${staffRows}</tbody>
        </table>
      `,
    });
  };

  const renderStaffDayControls = (staffId: string, staffName: string, day: SchoolWeekday) => {
    const tt = getTimetable(staffId);
    const d = tt.breakDuties?.[day];
    const gate = tt.afterSchoolDuties?.[day]?.location ?? 'none';
    const b1Label = ramadanActive ? 'Ramadan Break' : 'Break 1';
    return (
      <div className="space-y-1.5">
        <div>
          <div className="text-xs font-bold text-ink-secondary flex items-center gap-1 mb-0.5">
            {b1Out ? <CloudSun className="h-3 w-3 text-amber-600" /> : <Building2 className="h-3 w-3 text-blue-600" />}
            {b1Label} ({b1Out ? 'Out' : 'In'})
          </div>
          <PrismSelect
            aria-label={`${staffName} ${day} ${b1Label} duty`}
            value={b1Out ? String(d?.break1Zone ?? '') : d?.break1IndoorArea || 'none'}
            onChange={(e) => updateBreakDuty(staffId, day, 1, b1Out, e.target.value)}
            className="studio-input w-full py-1 px-1.5 text-xs font-bold"
          >
            {b1Out ? (
              <>
                <option value="">— No Duty —</option>
                {OUTDOOR_ZONE_NUMBERS.map((z) => (
                  <option key={z} value={String(z)}>
                    {getOutdoorZoneLabel(schedule, z)}
                  </option>
                ))}
              </>
            ) : (
              <>
                <option value="none">— No Duty —</option>
                {indoorAreas.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </>
            )}
          </PrismSelect>
        </div>

        {!ramadanActive && (
          <div>
            <div className="text-xs font-bold text-ink-secondary flex items-center gap-1 mb-0.5">
              {b2Out ? <CloudSun className="h-3 w-3 text-amber-600" /> : <Building2 className="h-3 w-3 text-blue-600" />}
              Break 2 ({b2Out ? 'Out' : 'In'})
            </div>
            <PrismSelect
              aria-label={`${staffName} ${day} Break 2 duty`}
              value={b2Out ? String(d?.break2Zone ?? '') : d?.break2IndoorArea || 'none'}
              onChange={(e) => updateBreakDuty(staffId, day, 2, b2Out, e.target.value)}
              className="studio-input w-full py-1 px-1.5 text-xs font-bold"
            >
              {b2Out ? (
                <>
                  <option value="">— No Duty —</option>
                  {OUTDOOR_ZONE_NUMBERS.map((z) => (
                    <option key={z} value={String(z)}>
                      {getOutdoorZoneLabel(schedule, z)}
                    </option>
                  ))}
                </>
              ) : (
                <>
                  <option value="none">— No Duty —</option>
                  {indoorAreas.map((area) => (
                    <option key={area} value={area}>
                      {area}
                    </option>
                  ))}
                </>
              )}
            </PrismSelect>
          </div>
        )}

        <div>
          <div className="text-xs font-bold text-ink-secondary mb-0.5">
            Gate (
            {ramadanActive
              ? '12:35–12:50'
              : `${schedule.afterSchoolDutyWindow?.startTime ?? '13:30'}–${schedule.afterSchoolDutyWindow?.endTime ?? '13:45'}`}
            )
          </div>
          <PrismSelect
            aria-label={`${staffName} ${day} after-school gate duty`}
            value={gate}
            onChange={(e) =>
              updateAfterSchoolGate(staffId, day, e.target.value as AfterSchoolDutyLocation)
            }
            className="studio-input w-full py-1 px-1.5 text-xs font-bold"
          >
            {AFTER_SCHOOL_DUTY_LOCATIONS.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.label}
              </option>
            ))}
          </PrismSelect>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <section className="studio-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 px-2.5 py-0.5 text-xs font-extrabold text-amber-900 dark:text-amber-200">
              <Users className="h-3.5 w-3.5" />
              Admin Master Duty Allocation ({activeStaff.length} Active Staff)
            </span>
            <h3 className="mt-1 font-display text-lg font-extrabold text-ink-primary">
              Weekly Break Zones, Gate Duty &amp; After-School Club Rota
            </h3>
            <p className="text-xs text-ink-secondary">
              Active Weather Mode: <strong>{weatherMeta.label}</strong> —{' '}
              {ramadanActive ? (
                <>
                  <strong>Ramadan Break</strong> is <strong>{b1Out ? 'Outdoor (Zones 1–7)' : 'Indoor'}</strong> (Break 2 suspended in Ramadan mode).
                </>
              ) : (
                <>
                  Break 1 is <strong>{b1Out ? 'Outdoor (Zones 1–7)' : 'Indoor'}</strong>, Break 2 is{' '}
                  <strong>{b2Out ? 'Outdoor (Zones 1–7)' : 'Indoor'}</strong>.
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={handlePrintMasterRota}
            className="studio-btn-secondary studio-btn-sm"
          >
            <Printer className="h-3.5 w-3.5" />
            Print Master Duty Rota
          </button>
        </div>

        {/* Conflict & Coverage Alerts */}
        <div className="flex flex-col gap-2">
          {totalDoubleBookings > 0 ? (
            <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-900 dark:text-rose-200 space-y-1">
              <div className="font-extrabold flex items-center gap-1.5">
                <ShieldAlert className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                {totalDoubleBookings} Double-Booked Zone Alert{totalDoubleBookings > 1 ? 's' : ''}
              </div>
              <ul className="list-disc pl-5 space-y-0.5">
                {coverage.flatMap((d) => d.doubleBookedAlerts).map((alert) => (
                  <li key={alert}>{alert}</li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 px-3.5 py-2 text-xs font-bold text-emerald-900 dark:text-emerald-200 inline-flex items-center gap-2 self-start">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              Zero double-booked outdoor zones across Sun–Thu.
            </div>
          )}
          {totalSafeguardingAlerts > 0 && (
            <div className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-950 dark:text-amber-100 space-y-1">
              <div className="font-extrabold flex items-center gap-1.5">
                <ShieldAlert className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                {totalSafeguardingAlerts} Safeguarding Coverage Gap{totalSafeguardingAlerts > 1 ? 's' : ''}
              </div>
              <ul className="list-disc ps-5 space-y-0.5">
                {coverage.flatMap((d) => d.safeguardingAlerts).map((alert) => (
                  <li key={alert}>{alert}</li>
                ))}
              </ul>
            </div>
          )}

          {totalClubConflicts > 0 && (
            <div className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-900 dark:text-amber-200 space-y-1">
              <div className="font-extrabold flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                {totalClubConflicts} After-School Club Room Conflict{totalClubConflicts > 1 ? 's' : ''}
              </div>
              <ul className="list-disc pl-5 space-y-0.5">
                {coverage.flatMap((d) => d.clubRoomConflicts).map((conflict) => (
                  <li key={conflict}>{conflict}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Compact Zone & Gate Coverage Board (Sun-Thu) */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-canvas dark:bg-slate-900/60 p-3 space-y-2">
          <div className="text-xs font-extrabold uppercase tracking-wider text-ink-secondary">
            Zone &amp; Gate Coverage Board (Sun–Thu)
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
            {coverage.map((c) => {
              const b1Count = b1Out ? 7 - c.uncoveredBreak1Zones.length : c.break1Indoor.length;
              const b2Count = b2Out ? 7 - c.uncoveredBreak2Zones.length : c.break2Indoor.length;
              return (
                <div
                  key={c.day}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 p-2.5 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between font-extrabold text-ink-primary">
                    <span>{c.day}</span>
                    {!ramadanActive && c.clubRoomConflicts.length > 0 && (
                      <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                    )}
                  </div>
                  <div className="text-ink-secondary tabular-nums">
                    {ramadanActive ? 'Ramadan' : 'B1'}:{' '}
                    <strong className={b1Out && c.uncoveredBreak1Zones.length > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-700 dark:text-emerald-400'}>
                      {b1Out ? `${b1Count}/7 zones` : `${b1Count} staff`}
                    </strong>
                  </div>
                  {!ramadanActive && (
                    <div className="text-ink-secondary tabular-nums">
                      B2:{' '}
                      <strong className={b2Out && c.uncoveredBreak2Zones.length > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-700 dark:text-emerald-400'}>
                        {b2Out ? `${b2Count}/7 zones` : `${b2Count} staff`}
                      </strong>
                    </div>
                  )}
                  <div className="text-ink-secondary tabular-nums">
                    Gates: <strong className="text-ink-primary">V1 {c.villa1Gate.length}</strong> ·{' '}
                    <strong className="text-ink-primary">V3 {c.villa3Gate.length}</strong>
                  </div>
                  {c.clubs.length > 0 && (
                    <div
                      className={
                        ramadanActive
                          ? 'text-slate-500 dark:text-slate-400 font-bold tabular-nums'
                          : 'text-purple-700 dark:text-purple-300 font-bold tabular-nums'
                      }
                    >
                      {ramadanActive ? 'Clubs: Paused (Ramadan)' : `Clubs: ${c.clubs.length}`}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Mobile Day-Tab Card View */}
        <div className="md:hidden space-y-3">
          <div
            className="grid grid-cols-5 gap-1.5 w-full rounded-2xl border border-slate-200/80 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-900/70 p-1"
            role="tablist"
            aria-label="Select weekday"
          >
            {SCHOOL_WEEKDAYS.map((day) => {
              const active = mobileDay === day;
              return (
                <button
                  key={day}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setMobileDay(day)}
                  className={`inline-flex min-h-[42px] w-full items-center justify-center rounded-xl border px-2 py-2 text-xs font-extrabold whitespace-nowrap transition-colors ${
                    active
                      ? 'border-strand-systems bg-strand-systems text-white shadow-xs'
                      : 'border-transparent bg-white dark:bg-slate-800 text-ink-primary hover:border-slate-200 dark:hover:border-slate-700'
                  }`}
                >
                  <span className="truncate">{day}</span>
                </button>
              );
            })}
          </div>
          <div className="space-y-3">
            {activeStaff.map((staff) => {
              const tt = getTimetable(staff.id);
              const club = tt.afterSchoolClub;
              return (
                <div
                  key={staff.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3.5 space-y-2.5"
                >
                  <div>
                    <div className="font-extrabold text-sm text-ink-primary">{staff.displayName}</div>
                    <div className="text-xs text-ink-secondary">{staff.email}</div>
                  </div>
                  {renderStaffDayControls(staff.id, staff.displayName, mobileDay)}
                  <div
                    className={`rounded-lg border p-2.5 space-y-2 ${
                      ramadanActive
                        ? 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60'
                        : 'border-purple-200 dark:border-purple-800 bg-purple-50/60 dark:bg-purple-950/30'
                    }`}
                  >
                    <label
                      className={`flex items-center gap-1.5 text-xs font-extrabold cursor-pointer ${
                        ramadanActive
                          ? 'text-slate-700 dark:text-slate-300'
                          : 'text-purple-900 dark:text-purple-200'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(club?.enabled)}
                        onChange={(e) => updateClub(staff.id, { enabled: e.target.checked })}
                        className="rounded border-purple-400"
                      />
                      <Sparkles className="h-3.5 w-3.5" />
                      {ramadanActive
                        ? 'Weekly Club (Paused during Ramadan)'
                        : `Weekly Club (${schedule.afterSchoolClubWindow?.startTime ?? '13:40'}–${schedule.afterSchoolClubWindow?.endTime ?? '14:20'})`}
                    </label>
                    {club?.enabled && (
                      <div className="grid grid-cols-2 gap-1.5">
                        <PrismSelect
                          aria-label={`${staff.displayName} mobile weekly club day`}
                          value={club.day}
                          onChange={(e) =>
                            updateClub(staff.id, { day: e.target.value as SchoolWeekday })
                          }
                          className="studio-input py-1 px-1.5 text-xs font-bold"
                        >
                          {SCHOOL_WEEKDAYS.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </PrismSelect>
                        <PrismSelect
                          aria-label={`${staff.displayName} mobile weekly club room`}
                          value={club.room}
                          onChange={(e) =>
                            updateClub(staff.id, {
                              room: e.target.value as AfterSchoolClubRoom,
                            })
                          }
                          className="studio-input py-1 px-1.5 text-xs font-bold"
                        >
                          {AFTER_SCHOOL_CLUB_ROOMS.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.label}
                            </option>
                          ))}
                        </PrismSelect>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Desktop Per-Staff Allocation Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-xs">
            <thead>
              <tr className="bg-canvas dark:bg-slate-800 text-left">
                <th className="border border-slate-200 dark:border-slate-700 px-3 py-2 font-extrabold text-ink-primary w-44">
                  Teacher &amp; Weekly Club
                </th>
                {SCHOOL_WEEKDAYS.map((day) => {
                  const dayCov = coverage.find((c) => c.day === day);
                  const uncov1 = dayCov?.uncoveredBreak1Zones.length ?? 0;
                  const uncov2 = dayCov?.uncoveredBreak2Zones.length ?? 0;
                  return (
                    <th
                      key={day}
                      className="border border-slate-200 dark:border-slate-700 px-2.5 py-2 text-center font-extrabold text-ink-primary"
                    >
                      <div>{day}</div>
                      {(b1Out || b2Out) && (uncov1 > 0 || uncov2 > 0) && (
                        <div className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
                          <AlertTriangle className="h-3 w-3" />
                          {b1Out && uncov1 > 0 ? `${ramadanActive ? 'R' : 'B1'}: ${uncov1} open` : ''}
                          {b1Out && uncov1 > 0 && b2Out && uncov2 > 0 ? ' · ' : ''}
                          {b2Out && uncov2 > 0 ? `B2: ${uncov2} open` : ''}
                        </div>
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {activeStaff.map((staff) => {
                const tt = getTimetable(staff.id);
                const club = tt.afterSchoolClub;
                return (
                  <tr key={staff.id} className="bg-surface dark:bg-slate-900">
                    <td className="border border-slate-200 dark:border-slate-700 p-2.5 align-top space-y-2">
                      <div>
                        <div className="font-extrabold text-ink-primary">{staff.displayName}</div>
                        <div className="text-xs text-ink-secondary">{staff.email}</div>
                      </div>
                      <div
                        className={`rounded-lg border p-2 space-y-1.5 ${
                          ramadanActive
                            ? 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60'
                            : 'border-purple-200 dark:border-purple-800 bg-purple-50/60 dark:bg-purple-950/30'
                        }`}
                      >
                        <label
                          className={`flex items-center gap-1.5 text-xs font-extrabold cursor-pointer ${
                            ramadanActive
                              ? 'text-slate-700 dark:text-slate-300'
                              : 'text-purple-900 dark:text-purple-200'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(club?.enabled)}
                            onChange={(e) => updateClub(staff.id, { enabled: e.target.checked })}
                            className="rounded border-purple-400"
                          />
                          <Sparkles className="h-3 w-3" />
                          {ramadanActive
                            ? 'Weekly Club (Paused during Ramadan)'
                            : `Weekly Club (${schedule.afterSchoolClubWindow?.startTime ?? '13:40'}–${schedule.afterSchoolClubWindow?.endTime ?? '14:20'})`}
                        </label>
                        {club?.enabled && (
                          <div className="grid grid-cols-2 gap-1">
                            <PrismSelect
                              aria-label={`${staff.displayName} weekly club day`}
                              value={club.day}
                              onChange={(e) =>
                                updateClub(staff.id, { day: e.target.value as SchoolWeekday })
                              }
                              className="studio-input py-1 px-1.5 text-xs font-bold"
                            >
                              {SCHOOL_WEEKDAYS.map((d) => (
                                <option key={d} value={d}>
                                  {d}
                                </option>
                              ))}
                            </PrismSelect>
                            <PrismSelect
                              aria-label={`${staff.displayName} weekly club room`}
                              value={club.room}
                              onChange={(e) =>
                                updateClub(staff.id, {
                                  room: e.target.value as AfterSchoolClubRoom,
                                })
                              }
                              className="studio-input py-1 px-1.5 text-xs font-bold"
                            >
                              {AFTER_SCHOOL_CLUB_ROOMS.map((r) => (
                                <option key={r.id} value={r.id}>
                                  {r.label}
                                </option>
                              ))}
                            </PrismSelect>
                          </div>
                        )}
                      </div>
                    </td>

                    {SCHOOL_WEEKDAYS.map((day) => (
                      <td
                        key={`${staff.id}_${day}`}
                        className="border border-slate-200 dark:border-slate-700 p-2 align-top"
                      >
                        {renderStaffDayControls(staff.id, staff.displayName, day)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
