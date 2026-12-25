import {
  Award,
  Bell,
  CheckCheck,
  Gift,
  Lock,
  Megaphone,
  MessageSquare,
  Send,
  X,
} from 'lucide-react';
import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useLockBodyScroll } from '../../hooks/useLockBodyScroll';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { AppNotification, Lesson, Student } from '../../types/afl';
import { sanitiseTeacherProfile } from '../../utils/profileHelpers';
import { PrismSelect } from '../shared/PrismSelect';

const QUICK_STUDENT_PROMPTS = [
  'I need help understanding a step in this week’s Computing task.',
  'Could you explain one of the key words in this lesson?',
  'I finished my practice and would like you to check my work in class.',
  'I was absent and want to catch up on this lesson.',
];

export function getStudentScopedNotifications(
  notifications: AppNotification[] | undefined,
  student: Student
): AppNotification[] {
  if (!notifications) return [];
  return notifications.filter((n) => {
    if (n.audience === 'student') return n.targetId === student.code;
    if (n.audience === 'class') return n.targetId === student.className;
    if (n.audience === 'year') return n.targetId === student.yearGroup;
    if (n.audience === 'all-students') return true;
    return false;
  });
}

function formatShortTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-GB', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

interface PupilTeacherMessageModalProps {
  open: boolean;
  onClose: () => void;
  student: Student;
  activeLesson?: Lesson | null;
}

export function PupilTeacherMessageModal({
  open,
  onClose,
  student,
  activeLesson,
}: PupilTeacherMessageModalProps) {
  const db = useAfLDatabase();
  const teacherProfile = useMemo(
    () => sanitiseTeacherProfile(db.settings.teacherProfile),
    [db.settings.teacherProfile]
  );
  const allowStudentMessages = useMemo(
    () => dataService.getEffectiveControlsForClass(student.className).allowStudentMessages,
    [db.settings.schedule.teacherControls, db.settings.schedule.allowStudentMessages, student.className]
  );

  const [draft, setDraft] = useState('');
  const [selectedPrompt, setSelectedPrompt] = useState('');
  const [sentFlash, setSentFlash] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useLockBodyScroll(open);

  const threadMessages = useMemo(() => {
    const all = db.settings.schedule.directMessages ?? [];
    return all
      .filter((m) => m.studentCode === student.code)
      .slice()
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }, [db.settings.schedule.directMessages, student.code]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    dataService.markThreadReadByStudent(student.code);
    window.setTimeout(() => {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  }, [open, student.code, threadMessages.length]);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || !allowStudentMessages) return;
    const sent = dataService.sendStudentMessageToTeacher({
      student,
      body: draft,
      lessonId: activeLesson?.id,
      lessonTitle: activeLesson?.title,
    });
    if (sent) {
      setDraft('');
      setSelectedPrompt('');
      setSentFlash(true);
      window.setTimeout(() => setSentFlash(false), 2000);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-2 sm:p-4 backdrop-blur-xs no-print"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Message ${teacherProfile.displayName}`}
    >
      <div
        className="studio-card flex h-[90dvh] sm:h-[82vh] max-h-[760px] w-full max-w-xl flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Compact Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 border-b border-slate-200 bg-indigo-50/75 px-4 py-3">
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-900 truncate">
              Message {teacherProfile.displayName}
            </h2>
            <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-800">
              <Lock className="h-3 w-3 shrink-0" />
              <span>Private · Teacher only</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close teacher messages"
            className="studio-btn-secondary p-1.5 shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Full-Height Conversation Thread */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-slate-50/70 px-3.5 sm:px-5 py-3.5 space-y-3">
          {threadMessages.length === 0 ? (
            <div className="house-placeholder-empty flex h-full min-h-[160px] flex-col items-center justify-center p-5 text-center space-y-1.5">
              <MessageSquare className="h-6 w-6 text-indigo-400" />
              <p className="text-sm font-bold text-slate-800">
                Ask {teacherProfile.displayName} a Computing question
              </p>
              <p className="text-xs text-slate-500 max-w-xs">
                Your messages are private between you and your teacher.
              </p>
            </div>
          ) : (
            threadMessages.map((msg) => {
              const isStudent = msg.sender === 'student';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isStudent ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-xs ${
                      isStudent
                        ? 'bg-indigo-800 text-white rounded-br-sm'
                        : 'border border-amber-200 bg-amber-50 text-slate-900 rounded-bl-sm'
                    }`}
                  >
                    <p className="text-[10px] font-bold uppercase tracking-wider opacity-80 mb-0.5">
                      {isStudent ? 'You' : teacherProfile.displayName}
                      {msg.lessonTitle ? ` · ${msg.lessonTitle}` : ''}
                    </p>
                    <p className="whitespace-pre-wrap break-words">{msg.body}</p>
                  </div>
                  <span className="mt-1 px-1 text-[10px] text-slate-400">
                    {formatShortTime(msg.createdAt)}
                  </span>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {/* Compact Composer */}
        <div className="shrink-0 border-t border-slate-200 bg-white px-3.5 sm:px-4 py-2.5 sm:py-3 space-y-2">
          {!allowStudentMessages ? (
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-950">
              {teacherProfile.displayName} has paused new messages right now.
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <PrismSelect
                  value={selectedPrompt}
                  onChange={(e) => {
                    const value = e.target.value;
                    setSelectedPrompt(value);
                    if (value) setDraft(value);
                  }}
                  aria-label="Choose a quick message starter"
                  className="studio-input w-full py-1.5 text-xs text-slate-700"
                >
                  <option value="">Quick message starter…</option>
                  {QUICK_STUDENT_PROMPTS.map((prompt) => (
                    <option key={prompt} value={prompt}>
                      {prompt}
                    </option>
                  ))}
                </PrismSelect>
              </div>

              <form onSubmit={handleSubmit} className="flex items-end gap-2">
                <textarea
                  rows={2}
                  maxLength={400}
                  value={draft}
                  onChange={(e) => {
                    const next = e.target.value;
                    setDraft(next);
                    if (selectedPrompt && next !== selectedPrompt) {
                      setSelectedPrompt('');
                    }
                  }}
                  placeholder={`Write a message to ${teacherProfile.displayName}…`}
                  className="studio-input min-w-0 flex-1 py-2 text-sm resize-none leading-snug"
                />
                <button
                  type="submit"
                  disabled={!draft.trim()}
                  className="studio-btn-primary shrink-0 px-3.5 py-2.5 text-xs disabled:opacity-45"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Send</span>
                </button>
              </form>

              {sentFlash && (
                <p className="text-[11px] font-semibold text-emerald-700">
                  Sent privately to {teacherProfile.displayName}.
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

interface PupilNotificationsModalProps {
  open: boolean;
  onClose: () => void;
  student: Student;
  onOpenTeacherMessages: () => void;
  onOpenTrophies: () => void;
  onOpenWeeklyPack: () => void;
}

export function PupilNotificationsModal({
  open,
  onClose,
  student,
  onOpenTeacherMessages,
  onOpenTrophies,
  onOpenWeeklyPack,
}: PupilNotificationsModalProps) {
  const db = useAfLDatabase();
  useLockBodyScroll(open);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const notifications = useMemo(
    () => getStudentScopedNotifications(db.settings.schedule.notifications, student),
    [db.settings.schedule.notifications, student]
  );

  const unreadIds = useMemo(
    () => notifications.filter((n) => !n.readByIds.includes(student.code)).map((n) => n.id),
    [notifications, student.code]
  );

  if (!open) return null;

  const handleOpenItem = (notif: AppNotification) => {
    dataService.markNotificationRead(notif.id, student.code);
    onClose();
    if (notif.kind === 'teacher-reply') {
      onOpenTeacherMessages();
    } else if (notif.kind === 'award') {
      onOpenTrophies();
    } else {
      onOpenWeeklyPack();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-2 sm:p-4 backdrop-blur-xs no-print"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="My Notifications"
    >
      <div
        className="studio-card flex max-h-[90dvh] sm:max-h-[85vh] w-full max-w-lg flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
          <div className="flex items-center gap-2 min-w-0">
            <Bell className="h-4 w-4 text-indigo-800 shrink-0" />
            <h2 className="font-display text-base font-extrabold text-slate-900 truncate">
              Notifications
            </h2>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {unreadIds.length > 0 && (
              <button
                type="button"
                onClick={() => dataService.markAllNotificationsRead(student.code, unreadIds)}
                className="studio-btn-secondary text-[11px] px-2.5 py-1"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark read
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              className="studio-btn-secondary p-1.5"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3.5 sm:p-4 space-y-2.5">
          {notifications.length === 0 ? (
            <div className="py-10 text-center space-y-1.5">
              <Bell className="mx-auto h-6 w-6 text-slate-300" />
              <p className="text-sm font-bold text-slate-700">No new notifications</p>
            </div>
          ) : (
            notifications.map((notif) => {
              const isUnread = !notif.readByIds.includes(student.code);
              const Icon =
                notif.kind === 'teacher-reply'
                  ? MessageSquare
                  : notif.kind === 'award'
                    ? Award
                    : notif.kind === 'help-pack'
                      ? Gift
                      : Megaphone;
              return (
                <button
                  key={notif.id}
                  type="button"
                  onClick={() => handleOpenItem(notif)}
                  className={`w-full text-left rounded-xl border p-3 transition-colors flex items-start gap-3 ${
                    isUnread
                      ? 'border-indigo-300 bg-indigo-50/70 hover:bg-indigo-50'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div
                    className={`rounded-lg p-2 shrink-0 ${
                      notif.kind === 'award'
                        ? 'bg-amber-100 text-amber-800'
                        : notif.kind === 'help-pack'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-indigo-100 text-indigo-800'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-extrabold text-slate-900 truncate">
                        {notif.title}
                      </p>
                      {isUnread && (
                        <span className="rounded bg-indigo-800 px-1.5 py-0.5 text-[10px] font-bold text-white shrink-0">
                          New
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">{notif.body}</p>
                    <p className="mt-1 text-[10px] text-slate-400">
                      {formatShortTime(notif.createdAt)}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
