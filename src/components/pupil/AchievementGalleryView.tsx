import {
  Award,
  CheckCircle2,
  Crown,
  Lock,
  MessageSquareHeart,
  Printer,
  Star,
  Trophy,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { Student } from '../../types/afl';
import { computePupilAwardsProfile } from '../../utils/awardsAndLabHelpers';
import {
  buildHouseStyleCertificateHtml,
  buildHouseStyleFooterHtml,
  buildHouseStyleHeaderHtml,
  IP_COPYRIGHT,
} from '../../utils/ipProtection';
import { escapePrintHtml, printHtmlDocument } from '../../utils/printHelper';
import { sanitiseTeacherProfile } from '../../utils/profileHelpers';
import { SaveToDriveButton } from '../shared/SaveToDriveButton';
import { SCHOOL_INFO } from '../shared/SchoolBrandMark';

interface AchievementGalleryViewProps {
  student: Student;
}

type GalleryFilter = 'all' | 'badges' | 'certificates' | 'shoutouts';

export function AchievementGalleryView({ student }: AchievementGalleryViewProps) {
  const db = useAfLDatabase();
  const [filter, setFilter] = useState<GalleryFilter>('all');

  const controls = dataService.getEffectiveControlsForClass(student.className);
  const canPrint = controls.allowPrintingCertificates;
  const teacherProfile = useMemo(
    () => sanitiseTeacherProfile(db.settings.teacherProfile),
    [db.settings.teacherProfile]
  );

  const awardsProfile = useMemo(
    () => computePupilAwardsProfile(db, student),
    [db, student]
  );

  const starOfWeekCerts = useMemo(
    () =>
      (db.settings.schedule.starOfTheWeekHistory ?? []).filter(
        (rec) => rec.studentCode === student.code
      ),
    [db.settings.schedule.starOfTheWeekHistory, student.code]
  );

  const praiseLogs = useMemo(
    () =>
      (db.settings.schedule.behaviourRecords ?? []).filter(
        (rec) =>
          rec.studentCode === student.code &&
          (rec.level === 'exemplary' || rec.level === 'good')
      ),
    [db.settings.schedule.behaviourRecords, student.code]
  );

  const unlockedBadges = useMemo(
    () => awardsProfile.badges.filter((b) => b.unlocked),
    [awardsProfile.badges]
  );

  const certificates = useMemo(() => {
    const list: Array<{
      id: string;
      title: string;
      subtitle: string;
      dateLabel: string;
      tone: 'blue' | 'gold' | 'emerald';
    }> = [];

    // Rank Milestone Certificate (always earned once Rank 1+ active)
    list.push({
      id: `cert_rank_${awardsProfile.rank.level}`,
      title: `Computing Rank Certificate: ${awardsProfile.rank.title}`,
      subtitle: `Level ${awardsProfile.rank.level} · ${awardsProfile.xp} XP earned in ${student.yearGroup} Computing`,
      dateLabel: new Date().toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
      tone: 'blue',
    });

    // Star of the Week official certificates
    for (const star of starOfWeekCerts) {
      list.push({
        id: `cert_star_${star.id}`,
        title: `Computing Star of the Week (${star.yearGroup})`,
        subtitle: star.reason || 'Outstanding effort, creativity, and kindness in Computing.',
        dateLabel: star.weekLabel || star.awardedAt.slice(0, 10),
        tone: 'gold',
      });
    }

    // Badge Collector Milestone Certificate
    if (unlockedBadges.length >= 3) {
      list.push({
        id: 'cert_badge_collector',
        title: 'Digital Excellence Badge Portfolio Award',
        subtitle: `Unlocked ${unlockedBadges.length} official KS2 Computing badges`,
        dateLabel: new Date().toLocaleDateString('en-GB', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }),
        tone: 'emerald',
      });
    }

    return list;
  }, [awardsProfile.rank, awardsProfile.xp, starOfWeekCerts, student.yearGroup, unlockedBadges.length]);

  const shoutOuts = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      note: string;
      dateLabel: string;
      badge: string;
    }> = [];

    for (const award of awardsProfile.teacherAwards) {
      items.push({
        id: `ta_${award.id}`,
        title: award.title || 'Teacher Commendation',
        note: award.citation || 'Well done for brilliant work in Computing!',
        dateLabel: award.awardedAt.slice(0, 10),
        badge: award.kind || 'Teacher Award',
      });
    }

    for (const p of praiseLogs) {
      items.push({
        id: `bh_${p.id}`,
        title: p.level === 'exemplary' ? 'Exemplary Computing Role Model' : 'Positive Computing Praise',
        note: p.comment || p.category,
        dateLabel: p.recordedAt.slice(0, 10),
        badge: p.category,
      });
    }

    return items;
  }, [awardsProfile.teacherAwards, praiseLogs]);

  const buildPrintableGalleryHtml = (): string => {
    const today = new Date().toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    const badgeRows =
      unlockedBadges.length > 0
        ? unlockedBadges
            .map(
              (b) => `
          <div style="border:1.5px solid #cbd5e1;border-left:4px solid #2554D4;border-radius:10px;padding:8px 10px;background:#ffffff;">
            <div style="font-weight:800;font-size:12px;color:#111827;">${escapePrintHtml(b.title)}</div>
            <div style="font-size:10.5px;color:#475467;margin-top:2px;">${escapePrintHtml(b.description)}</div>
          </div>`
            )
            .join('')
        : '<p style="font-size:12px;color:#64748b;">Keep learning lessons and playing games to unlock your first badges!</p>';

    const certRows = certificates
      .map(
        (c) => `
        <div style="border:2px solid #D98A16;border-radius:12px;padding:10px 12px;background:#FFFDF7;margin-bottom:8px;">
          <div style="font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:0.08em;color:#B45309;">Official Certificate · ${escapePrintHtml(c.dateLabel)}</div>
          <div style="font-size:14px;font-weight:900;color:#111827;margin-top:2px;">${escapePrintHtml(c.title)}</div>
          <div style="font-size:11.5px;color:#334155;margin-top:2px;">${escapePrintHtml(c.subtitle)}</div>
        </div>`
      )
      .join('');

    const shoutRows =
      shoutOuts.length > 0
        ? shoutOuts
            .map(
              (s) => `
          <tr>
            <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-weight:700;">${escapePrintHtml(s.title)}</td>
            <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;">${escapePrintHtml(s.note)}</td>
            <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;white-space:nowrap;">${escapePrintHtml(s.dateLabel)}</td>
          </tr>`
            )
            .join('')
        : '<tr><td colspan="3" style="padding:8px;color:#64748b;">No teacher shout-outs recorded yet this term.</td></tr>';

    return `
      <div style="font-family:'Plus Jakarta Sans',system-ui,sans-serif;color:#111827;max-width:780px;margin:0 auto;">
        ${buildHouseStyleHeaderHtml({
          documentType: 'Student Achievement Gallery',
          title: student.displayName,
          subtitle: `Class ${student.className} · ${student.yearGroup} · Rank: ${awardsProfile.rank.title} (${awardsProfile.xp} Score)`,
          metaRight: [teacherProfile.displayName, today],
        })}

        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:16px;page-break-inside:avoid;">
          <div style="border:1.5px solid #cbd5e1;border-top:5px solid #2554D4;border-radius:10px;padding:8px;text-align:center;background:#F7F6F2;">
            <div style="font-size:18px;font-weight:900;color:#2554D4;">${unlockedBadges.length}</div>
            <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#475467;">Badges</div>
          </div>
          <div style="border:1.5px solid #cbd5e1;border-top:5px solid #D98A16;border-radius:10px;padding:8px;text-align:center;background:#F7F6F2;">
            <div style="font-size:18px;font-weight:900;color:#B45309;">${certificates.length}</div>
            <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#475467;">Certificates</div>
          </div>
          <div style="border:1.5px solid #cbd5e1;border-top:5px solid #0F8B6D;border-radius:10px;padding:8px;text-align:center;background:#F7F6F2;">
            <div style="font-size:18px;font-weight:900;color:#0F8B6D;">${shoutOuts.length}</div>
            <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#475467;">Shout-Outs</div>
          </div>
          <div style="border:1.5px solid #cbd5e1;border-top:5px solid #E04E32;border-radius:10px;padding:8px;text-align:center;background:#F7F6F2;">
            <div style="font-size:18px;font-weight:900;color:#E04E32;">Lv ${awardsProfile.rank.level}</div>
            <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#475467;">Computing Rank</div>
          </div>
        </div>

        <h2 style="font-family:'Bricolage Grotesque',sans-serif;font-size:14px;font-weight:900;margin:14px 0 6px;color:#1E3A8A;">1. Official Certificates</h2>
        ${certRows}

        <h2 style="font-family:'Bricolage Grotesque',sans-serif;font-size:14px;font-weight:900;margin:14px 0 6px;color:#0F8B6D;">2. Computing Badges Unlocked</h2>
        <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;">
          ${badgeRows}
        </div>

        <h2 style="font-family:'Bricolage Grotesque',sans-serif;font-size:14px;font-weight:900;margin:14px 0 6px;color:#B45309;">3. Teacher Shout-Outs &amp; Commendations</h2>
        <table style="width:100%;border-collapse:collapse;font-size:11.5px;border:1px solid #cbd5e1;page-break-inside:avoid;">
          <thead>
            <tr style="background:#f1f5f9;text-align:left;">
              <th style="padding:6px 8px;border-bottom:1px solid #cbd5e1;">Award</th>
              <th style="padding:6px 8px;border-bottom:1px solid #cbd5e1;">Teacher Note</th>
              <th style="padding:6px 8px;border-bottom:1px solid #cbd5e1;">Date</th>
            </tr>
          </thead>
          <tbody>${shoutRows}</tbody>
        </table>

        ${buildHouseStyleFooterHtml(`${SCHOOL_INFO.schoolName} · Verified by ${teacherProfile.displayName}`)}
      </div>
    `;
  };

  const handlePrintSingleCertificate = (cert: { title: string; subtitle: string; dateLabel: string }) => {
    const html = buildHouseStyleCertificateHtml({
      recipientName: student.displayName,
      className: student.className,
      yearGroup: student.yearGroup,
      categoryLabel: 'Official Computing Award',
      awardTitle: cert.title,
      citation: cert.subtitle,
      dateLabel: cert.dateLabel,
      signedBy: teacherProfile.displayName,
      roleTitle: teacherProfile.roleTitle,
      metaLine: `${awardsProfile.xp} Score · ${unlockedBadges.length} Badges Unlocked · ${awardsProfile.rank.title}`,
    });
    printHtmlDocument({
      title: `${student.displayName} - ${cert.title}`,
      bodyHtml: html,
      landscape: true,
    });
  };

  const handlePrintGallery = () => {
    printHtmlDocument({
      title: `${student.displayName} - Computing Achievement Gallery`,
      bodyHtml: buildPrintableGalleryHtml(),
    });
  };

  return (
    <div className="space-y-5 min-w-0">
      {/* Header Banner */}
      <section className="house-card-yellow bg-white p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-strand-data text-slate-950 shadow-xs">
              <Trophy className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-black uppercase tracking-wider text-strand-data-deep">
                My Learning Portfolio
              </div>
              <h2 className="font-display text-lg sm:text-2xl font-black text-ink-primary leading-tight">
                My Achievement Gallery
              </h2>
              <p className="text-xs sm:text-sm text-ink-secondary">
                See all your badges, certificates, teacher shout-outs, and rewards in one printable gallery.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canPrint ? (
              <button
                type="button"
                onClick={handlePrintGallery}
                className="studio-btn-primary h-10 px-4 text-xs"
              >
                <Printer className="h-4 w-4 shrink-0" />
                <span>Print My Gallery</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-xs font-bold text-slate-600">
                <Lock className="h-3.5 w-3.5" />
                <span>Printing Paused by Teacher</span>
              </span>
            )}
            <SaveToDriveButton
              category="certificate"
              fileName={`Achievement_Gallery_${student.className}_${student.code}.html`}
              mimeType="text/html"
              getContent={buildPrintableGalleryHtml}
              savedBy={student.displayName}
              label="Save to Drive"
              compact
            />
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-center">
            <div className="font-display text-xl font-black text-strand-systems">
              {unlockedBadges.length}/{awardsProfile.badges.length}
            </div>
            <div className="text-xs font-bold text-slate-700">Badges</div>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-center">
            <div className="font-display text-xl font-black text-strand-data-deep">
              {certificates.length}
            </div>
            <div className="text-xs font-bold text-slate-700">Certificates</div>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-center">
            <div className="font-display text-xl font-black text-strand-programming">
              {shoutOuts.length}
            </div>
            <div className="text-xs font-bold text-slate-700">Shout-Outs</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
            <div className="font-display text-xl font-black text-strand-systems-deep">
              {awardsProfile.xp}
            </div>
            <div className="text-xs font-bold text-slate-700">
              Score · Lv {awardsProfile.rank.level}
            </div>
          </div>
        </div>

        {/* Simple Filter Chips */}
        <div className="flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
          {(
            [
              { id: 'all', label: 'Show All' },
              { id: 'certificates', label: `Certificates (${certificates.length})` },
              { id: 'badges', label: `Badges (${unlockedBadges.length})` },
              { id: 'shoutouts', label: `Teacher Shout-Outs (${shoutOuts.length})` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-colors ${
                filter === item.id
                  ? 'border-strand-systems bg-strand-systems text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </section>

      {/* 1. Certificates */}
      {(filter === 'all' || filter === 'certificates') && (
        <section className="studio-card p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Crown className="h-5 w-5 text-strand-data-deep" />
            <h3 className="font-display text-base sm:text-lg font-extrabold text-ink-primary">
              My Certificates
            </h3>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {certificates.map((cert) => (
              <div
                key={cert.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border-2 border-amber-200 bg-[#FFFDF7] p-4"
              >
                <div>
                  <span className="inline-block rounded-lg bg-amber-100 px-2 py-0.5 text-xs font-black uppercase tracking-wider text-amber-900">
                    {cert.dateLabel}
                  </span>
                  <h4 className="mt-1.5 font-display text-sm sm:text-base font-black text-ink-primary">
                    {cert.title}
                  </h4>
                  <p className="mt-1 text-xs text-slate-600">{cert.subtitle}</p>
                </div>
                {canPrint && (
                  <button
                    type="button"
                    onClick={() => handlePrintSingleCertificate(cert)}
                    className="inline-flex w-fit items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-extrabold text-amber-950 hover:bg-amber-100"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    <span>Print Certificate</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 2. Badges */}
      {(filter === 'all' || filter === 'badges') && (
        <section className="studio-card p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Award className="h-5 w-5 text-strand-systems" />
              <h3 className="font-display text-base sm:text-lg font-extrabold text-ink-primary">
                My Computing Badges
              </h3>
            </div>
            <span className="text-xs font-bold text-slate-500">
              {unlockedBadges.length} unlocked
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {awardsProfile.badges.map((badge) => (
              <div
                key={badge.id}
                className={`rounded-2xl border p-3.5 transition-all ${
                  badge.unlocked
                    ? 'border-blue-200 bg-blue-50/40'
                    : 'border-slate-200 bg-slate-50/70 opacity-75'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="font-display text-sm font-extrabold text-ink-primary">
                    {badge.title}
                  </div>
                  {badge.unlocked ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-strand-programming" />
                  ) : (
                    <Lock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  {badge.unlocked ? badge.description : badge.unlockHint}
                </p>
                <div className="mt-2 flex items-center justify-between text-xs font-bold text-slate-500">
                  <span>{badge.category}</span>
                  <span>
                    {Math.min(badge.progressCurrent, badge.progressTarget)} / {badge.progressTarget}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3. Teacher Shout-Outs */}
      {(filter === 'all' || filter === 'shoutouts') && (
        <section className="studio-card p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2">
            <MessageSquareHeart className="h-5 w-5 text-strand-programming" />
            <h3 className="font-display text-base sm:text-lg font-extrabold text-ink-primary">
              Teacher Shout-Outs &amp; Stars
            </h3>
          </div>
          {shoutOuts.length === 0 ? (
            <div className="house-placeholder-empty p-5 text-center text-xs font-semibold text-ink-secondary">
              Your teacher&apos;s stars and praise notes will appear here as soon as you earn them!
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {shoutOuts.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-3.5 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 font-display text-sm font-extrabold text-emerald-950">
                      <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-400" />
                      {item.title}
                    </span>
                    <span className="rounded-lg bg-white border border-emerald-200 px-2 py-0.5 text-xs font-extrabold text-emerald-800">
                      {item.badge}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700">{item.note}</p>
                  <div className="text-xs font-semibold text-slate-500">{item.dateLabel}</div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
