import {
  ArrowLeft,
  Bell,
  CheckCheck,
  Hand,
  Lock,
  Megaphone,
  MessageSquare,
  Search,
  Send,
  ShieldAlert,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useLockBodyScroll } from '../../hooks/useLockBodyScroll';
import { dataService, useAfLDatabase } from '../../services/dataService';
import type { AppNotification, Student, YearGroup } from '../../types/afl';
import { PrismSelect } from '../shared/PrismSelect';

const QUICK_TEACHER_REPLIES = [
  'Great question! Let’s check this together at your PC in our next lesson.',
  'Well done! Check Step 2 on your Study Card to double-check.',
  'I have sent a Help Pack to your Weekly Learning Pack to help you.',
  'Brilliant effort on your practice — keep up the great Computing focus!',
];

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

interface TeacherMessagesModalProps {
  open: boolean;
  onClose: () => void;
  initialStudentCode?: string | null;
  onOpenStudentProfile?: (studentCode: string) => void;
  onOpenNotifications?: () => void;
  unreadNotificationsCount?: number;
}

export function TeacherMessagesModal({
  open,
  onClose,
  initialStudentCode,
  onOpenStudentProfile,
  onOpenNotifications,
  unreadNotificationsCount = 0,
}: TeacherMessagesModalProps) {
  const db = useAfLDatabase();
  useLockBodyScroll(open);

  const allowStudentMessages = db.settings.schedule.allowStudentMessages !== false;
  const allMessages = db.settings.schedule.directMessages ?? [];

  const [yearFilter, setYearFilter] = useState<'All' | YearGroup>('All');
  const [search, setSearch] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [selectedStudentCode, setSelectedStudentCode] = useState<string>('');
  const [mobilePane, setMobilePane] = useState<'list' | 'chat'>('list');
  const [replyDraft, setReplyDraft] = useState('');
  const [selectedQuickReply, setSelectedQuickReply] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const threads = useMemo(() => {
    const map = new Map<
      string,
      {
        studentCode: string;
        studentName: string;
        className: string;
        yearGroup: YearGroup;
        lastMessageAt: string;
        lastBody: string;
        lastSender: 'student' | 'teacher';
        unreadCount: number;
        totalCount: number;
      }
    >();

    for (const msg of allMessages) {
      const existing = map.get(msg.studentCode);
      const isUnread = msg.sender === 'student' && !msg.readByTeacher;
      if (!existing) {
        map.set(msg.studentCode, {
          studentCode: msg.studentCode,
          studentName: msg.studentName,
          className: msg.className,
          yearGroup: msg.yearGroup,
          lastMessageAt: msg.createdAt,
          lastBody: msg.body,
          lastSender: msg.sender,
          unreadCount: isUnread ? 1 : 0,
          totalCount: 1,
        });
      } else {
        if (msg.createdAt > existing.lastMessageAt) {
          existing.lastMessageAt = msg.createdAt;
          existing.lastBody = msg.body;
          existing.lastSender = msg.sender;
        }
        if (isUnread) existing.unreadCount += 1;
        existing.totalCount += 1;
      }
    }

    const q = search.trim().toLowerCase();
    return Array.from(map.values())
      .filter((t) => {
        if (yearFilter !== 'All' && t.yearGroup !== yearFilter) return false;
        if (unreadOnly && t.unreadCount === 0) return false;
        if (!q) return true;
        return (
          t.studentName.toLowerCase().includes(q) ||
          t.className.toLowerCase().includes(q) ||
          t.studentCode.toLowerCase().includes(q) ||
          t.lastBody.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
  }, [allMessages, yearFilter, unreadOnly, search]);

  useEffect(() => {
    if (!open) return;
    if (initialStudentCode) {
      setSelectedStudentCode(initialStudentCode);
      setMobilePane('chat');
      setSelectedQuickReply('');
      dataService.markThreadReadByTeacher(initialStudentCode);
    }
  }, [open, initialStudentCode]);

  useEffect(() => {
    if (!open || initialStudentCode) return;
    if (threads.length === 0) return;
    const firstUnread = threads.find((t) => t.unreadCount > 0);
    if (!selectedStudentCode) {
      const targetCode = firstUnread?.studentCode ?? threads[0].studentCode;
      setSelectedStudentCode(targetCode);
      dataService.markThreadReadByTeacher(targetCode);
    } else if (firstUnread && !threads.some((t) => t.studentCode === selectedStudentCode && t.unreadCount > 0)) {
      setSelectedStudentCode(firstUnread.studentCode);
      dataService.markThreadReadByTeacher(firstUnread.studentCode);
    }
  }, [open, initialStudentCode, selectedStudentCode, threads]);

  const activeStudent: Student | null = useMemo(() => {
    if (!selectedStudentCode) return null;
    return db.students.find((s) => s.code === selectedStudentCode) ?? null;
  }, [db.students, selectedStudentCode]);

  const activeThreadMessages = useMemo(() => {
    if (!selectedStudentCode) return [];
    return allMessages
      .filter((m) => m.studentCode === selectedStudentCode)
      .slice()
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }, [allMessages, selectedStudentCode]);

  const totalUnreadMessages = useMemo(
    () => allMessages.filter((m) => m.sender === 'student' && !m.readByTeacher).length,
    [allMessages]
  );

  // Always clear unread flag for the currently visible thread when opened or when a new message arrives
  useEffect(() => {
    if (!open || !selectedStudentCode) return;
    const hasUnreadInActive = activeThreadMessages.some(
      (m) => m.sender === 'student' && !m.readByTeacher
    );
    if (hasUnreadInActive) {
      dataService.markThreadReadByTeacher(selectedStudentCode);
    }
  }, [open, selectedStudentCode, activeThreadMessages]);

  useEffect(() => {
    if (!open || !selectedStudentCode) return;
    window.setTimeout(() => {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  }, [open, selectedStudentCode, activeThreadMessages.length, mobilePane]);

  const activeRosterOptions = useMemo(
    () =>
      db.students
        .filter((s) => s.active)
        .sort(
          (a, b) =>
            a.yearGroup.localeCompare(b.yearGroup) ||
            a.className.localeCompare(b.className) ||
            a.displayName.localeCompare(b.displayName)
        ),
    [db.students]
  );

  if (!open) return null;

  const handleSelectThread = (code: string) => {
    setSelectedStudentCode(code);
    setSelectedQuickReply('');
    setMobilePane('chat');
    dataService.markThreadReadByTeacher(code);
  };

  const handleSendReply = (e: FormEvent) => {
    e.preventDefault();
    if (!activeStudent || !replyDraft.trim()) return;
    const sent = dataService.sendTeacherReplyToStudent({
      student: activeStudent,
      body: replyDraft,
    });
    if (sent) {
      setReplyDraft('');
      setSelectedQuickReply('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-2 sm:p-4 backdrop-blur-xs no-print"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Student Messages"
    >
      <div
        className="studio-card flex h-[92dvh] sm:h-[86vh] max-h-[820px] w-full max-w-5xl flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Compact Top Bar */}
        <div className="shrink-0 flex items-center justify-between gap-2 border-b border-slate-200 bg-strand-systems-tint/75 px-4 py-2.5">
          <div className="min-w-0 flex items-center gap-2">
            <Lock className="h-4 w-4 text-strand-systems-deep shrink-0" />
            <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-900 truncate">
              Student Messages
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {totalUnreadMessages > 0 && (
              <button
                type="button"
                onClick={() => dataService.markAllThreadsReadByTeacher()}
                className="studio-btn-secondary px-2.5 py-1 text-xs"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            )}
            {onOpenNotifications && (
              <button
                type="button"
                onClick={onOpenNotifications}
                className="studio-btn-secondary px-2.5 py-1 text-xs"
              >
                <Bell className="h-3.5 w-3.5" />
                Alerts
                {unreadNotificationsCount > 0 && (
                  <span className="rounded-full bg-strand-media px-1.5 py-0.5 text-xs font-extrabold text-white">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => dataService.setAllowStudentMessages(!allowStudentMessages)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors ${
                allowStudentMessages
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                  : 'border-amber-500 bg-amber-50 text-amber-950 hover:bg-amber-100'
              }`}
            >
              {allowStudentMessages ? 'Messaging: On' : 'Messaging: Paused'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close teacher inbox"
              className="studio-btn-secondary p-1.5"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Responsive Split Body (Single-Pane on Mobile, Split on Desktop) */}
        <div className="min-h-0 flex-1 grid grid-cols-1 md:grid-cols-[300px_1fr]">
          {/* Left Thread Sidebar */}
          <aside
            className={`min-h-0 flex-col border-slate-200 bg-slate-50 md:border-r ${
              mobilePane === 'chat' ? 'hidden md:flex' : 'flex'
            }`}
          >
            <div className="shrink-0 p-2.5 space-y-2 border-b border-slate-200">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input aria-label="search input"
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search pupil…"
                  className="studio-input w-full pl-8 py-1.5 text-xs"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1">
                {(['All', 'Year 3', 'Year 4', 'Year 5', 'Year 6'] as const).map((yg) => (
                  <button
                    key={yg}
                    type="button"
                    onClick={() => setYearFilter(yg)}
                    className={`rounded-md border px-2 py-0.5 text-xs font-bold ${
                      yearFilter === yg
                        ? 'border-strand-systems-deep bg-strand-systems text-white'
                        : 'border-slate-300 bg-white text-slate-700'
                    }`}
                  >
                    {yg === 'All' ? 'All' : yg.replace('Year ', 'Y')}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setUnreadOnly((p) => !p)}
                  className={`ml-auto rounded-md border px-2 py-0.5 text-xs font-bold ${
                    unreadOnly
                      ? 'border-amber-600 bg-amber-100 text-amber-950'
                      : 'border-slate-300 bg-white text-slate-700'
                  }`}
                >
                  Unread
                </button>
              </div>

              <PrismSelect
                value={selectedStudentCode}
                onChange={(e) => {
                  const code = e.target.value;
                  if (code) handleSelectThread(code);
                }}
                aria-label="Message a student privately"
                className="studio-input w-full py-1.5 text-xs"
              >
                <option value="">+ Message a pupil…</option>
                {activeRosterOptions.map((st) => (
                  <option key={st.code} value={st.code}>
                    {st.displayName} ({st.className} · {st.code})
                  </option>
                ))}
              </PrismSelect>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2 space-y-1.5">
              {threads.length === 0 ? (
                <p className="p-6 text-center text-xs text-slate-500">
                  No student messages yet. Pick a pupil above to start a conversation.
                </p>
              ) : (
                threads.map((t) => {
                  const selected = selectedStudentCode === t.studentCode;
                  return (
                    <button
                      key={t.studentCode}
                      type="button"
                      onClick={() => handleSelectThread(t.studentCode)}
                      className={`w-full text-left rounded-xl border p-2.5 transition-colors ${
                        selected
                          ? 'border-strand-systems-deep bg-strand-systems-tint shadow-xs'
                          : 'border-slate-200 bg-white hover:border-blue-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-slate-900 truncate">
                          {t.studentName}
                        </span>
                        {t.unreadCount > 0 && (
                          <span className="rounded-full bg-strand-systems px-1.5 py-0.5 text-xs font-bold text-white shrink-0">
                            {t.unreadCount}
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-semibold text-strand-systems-deep">
                        {t.className} · {t.yearGroup} · {t.studentCode}
                      </p>
                      <p className="mt-1 text-xs text-slate-600 line-clamp-1">
                        {t.lastSender === 'teacher' ? 'You: ' : ''}
                        {t.lastBody}
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Right Conversation Panel */}
          <section
            className={`min-h-0 flex-col bg-white ${
              mobilePane === 'list' ? 'hidden md:flex' : 'flex'
            }`}
          >
            {activeStudent ? (
              <>
                <div className="shrink-0 border-b border-slate-200 px-3.5 sm:px-5 py-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={() => setMobilePane('list')}
                      className="md:hidden studio-btn-secondary px-2 py-1 text-xs shrink-0"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      Inbox
                    </button>
                    <div className="hidden sm:flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-strand-systems-tint text-strand-systems-deep">
                      <User className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-slate-900 truncate">
                        {activeStudent.displayName}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        Class {activeStudent.className} · {activeStudent.yearGroup} · {activeStudent.code}
                      </p>
                    </div>
                  </div>
                  {onOpenStudentProfile && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenStudentProfile(activeStudent.code);
                      }}
                      className="studio-btn-secondary text-xs px-3 py-1.5 whitespace-nowrap shrink-0"
                    >
                      <User className="h-3.5 w-3.5" />
                      Open Pupil Profile
                    </button>
                  )}
                </div>

                {/* Full-Height Conversation Thread */}
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-slate-50/70 px-3.5 sm:px-5 py-3.5 space-y-3">
                  {activeThreadMessages.length === 0 ? (
                    <div className="py-10 text-center text-xs text-slate-500">
                      Send a private Computing message to {activeStudent.displayName}.
                    </div>
                  ) : (
                    activeThreadMessages.map((msg) => {
                      const isTeacher = msg.sender === 'teacher';
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${isTeacher ? 'items-end' : 'items-start'}`}
                        >
                          <div
                            className={`max-w-[86%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-xs ${
                              isTeacher
                                ? 'bg-strand-systems text-white rounded-br-sm'
                                : 'border border-slate-200 bg-white text-slate-900 rounded-bl-sm'
                            }`}
                          >
                            <p className="text-xs font-bold uppercase tracking-wider opacity-80 mb-0.5">
                              {isTeacher ? 'You' : msg.studentName}
                              {msg.lessonTitle ? ` · ${msg.lessonTitle}` : ''}
                            </p>
                            <p className="whitespace-pre-wrap break-words">{msg.body}</p>
                          </div>
                          <span className="mt-1 px-1 text-xs text-slate-400">
                            {formatShortTime(msg.createdAt)}
                          </span>
                        </div>
                      );
                    })
                  )}
                  <div ref={bottomRef} />
                </div>

                {/* Compact Reply Composer with Dropdown */}
                <div className="shrink-0 border-t border-slate-200 bg-white px-3.5 sm:px-4 py-2.5 sm:py-3 space-y-2">
                  <PrismSelect
                    value={selectedQuickReply}
                    onChange={(e) => {
                      const value = e.target.value;
                      setSelectedQuickReply(value);
                      if (value) setReplyDraft(value);
                    }}
                    aria-label="Choose a quick reply"
                    className="studio-input w-full py-1.5 text-xs text-slate-700"
                  >
                    <option value="">Quick reply…</option>
                    {QUICK_TEACHER_REPLIES.map((qr) => (
                      <option key={qr} value={qr}>
                        {qr}
                      </option>
                    ))}
                  </PrismSelect>

                  <form onSubmit={handleSendReply} className="flex items-end gap-2">
                    <textarea
                      rows={2}
                      maxLength={400}
                      value={replyDraft}
                      onChange={(e) => {
                        const next = e.target.value;
                        setReplyDraft(next);
                        if (selectedQuickReply && next !== selectedQuickReply) {
                          setSelectedQuickReply('');
                        }
                      }}
                      placeholder={`Reply to ${activeStudent.displayName}…`}
                      className="studio-input min-w-0 flex-1 py-2 text-sm resize-none leading-snug"
                    />
                    <button
                      type="submit"
                      disabled={!replyDraft.trim()}
                      className="studio-btn-primary text-xs px-3.5 py-2.5 disabled:opacity-45 shrink-0"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Send</span>
                    </button>
                  </form>
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-500 space-y-2">
                <MessageSquare className="h-8 w-8 text-slate-300" />
                <p className="text-sm font-bold text-slate-700">Select a student conversation</p>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

interface TeacherNotificationsModalProps {
  open: boolean;
  onClose: () => void;
  onOpenStudentThread: (studentCode: string) => void;
  onOpenStudentProfile: (studentCode: string, focusLessonId?: string) => void;
  onOpenHeatmap: () => void;
  onOpenMessages?: () => void;
  unreadMessagesCount?: number;
  onOpenSafeguarding?: () => void;
}

export function TeacherNotificationsModal({
  open,
  onClose,
  onOpenStudentThread,
  onOpenStudentProfile,
  onOpenHeatmap,
  onOpenMessages,
  unreadMessagesCount = 0,
  onOpenSafeguarding,
}: TeacherNotificationsModalProps) {
  const db = useAfLDatabase();
  useLockBodyScroll(open);

  const [tab, setTab] = useState<'alerts' | 'broadcast'>('alerts');
  const [audience, setAudience] = useState<'student' | 'class' | 'year' | 'all-students'>('class');
  const [targetId, setTargetId] = useState('');
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeBody, setNoticeBody] = useState('');
  const [sentNoticeMsg, setSentNoticeMsg] = useState<string | null>(null);
  const [freshlyOpenedIds, setFreshlyOpenedIds] = useState<string[]>([]);

  const teacherNotifications = useMemo(() => {
    const all = db.settings.schedule.notifications ?? [];
    return all.filter((n) => n.audience === 'teacher');
  }, [db.settings.schedule.notifications]);

  const unreadIds = useMemo(
    () => teacherNotifications.filter((n) => !n.readByIds.includes('teacher')).map((n) => n.id),
    [teacherNotifications]
  );

  // Automatically clear the unread notification badge as soon as the teacher opens the Alerts tab,
  // while keeping freshlyOpenedIds highlighted during the current open session.
  useEffect(() => {
    if (!open) {
      setFreshlyOpenedIds([]);
      return;
    }
    if (tab === 'alerts' && unreadIds.length > 0) {
      setFreshlyOpenedIds((prev) => Array.from(new Set([...prev, ...unreadIds])));
      dataService.markAllNotificationsRead('teacher', unreadIds);
    }
  }, [open, tab, unreadIds]);

  const allClasses = useMemo(() => {
    const set = new Set<string>();
    db.classStates.forEach((c) => set.add(c.className));
    db.students.filter((s) => s.active).forEach((s) => set.add(s.className));
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [db.classStates, db.students]);

  const activeStudents = useMemo(
    () =>
      db.students
        .filter((s) => s.active)
        .sort((a, b) => a.className.localeCompare(b.className) || a.displayName.localeCompare(b.displayName)),
    [db.students]
  );

  useEffect(() => {
    if (audience === 'class') {
      if (!allClasses.includes(targetId) && allClasses.length > 0) {
        setTargetId(allClasses[0]);
      }
    } else if (audience === 'year') {
      if (!(['Year 3', 'Year 4', 'Year 5', 'Year 6'] as const).includes(targetId as YearGroup)) {
        setTargetId('Year 3');
      }
    } else if (audience === 'student') {
      if (!activeStudents.some((s) => s.code === targetId) && activeStudents.length > 0) {
        setTargetId(activeStudents[0].code);
      }
    } else if (targetId !== '') {
      setTargetId('');
    }
  }, [audience, allClasses, activeStudents, targetId]);

  if (!open) return null;

  const isSafeguardingNotif = (notif: AppNotification) =>
    notif.kind === 'safeguarding' ||
    notif.id.startsWith('ntf_dsl_') ||
    notif.title.toLowerCase().includes('safeguarding') ||
    notif.title.toLowerCase().includes('concern') ||
    notif.title.toLowerCase().includes('worry');

  const handleOpenAlert = (notif: AppNotification) => {
    dataService.markNotificationRead(notif.id, 'teacher');
    onClose();
    if (isSafeguardingNotif(notif) && onOpenSafeguarding) {
      onOpenSafeguarding();
      return;
    }
    const resolvedStudentCode =
      notif.studentCode ||
      db.students.find((s) => notif.title.toLowerCase().includes(s.displayName.toLowerCase()))?.code;

    if (notif.kind === 'silent-hand') {
      if (resolvedStudentCode) {
        onOpenStudentProfile(resolvedStudentCode, notif.lessonId);
      } else {
        onOpenHeatmap();
      }
    } else if (notif.kind === 'student-message' && resolvedStudentCode) {
      onOpenStudentThread(resolvedStudentCode);
    } else if (resolvedStudentCode) {
      onOpenStudentProfile(resolvedStudentCode, notif.lessonId);
    }
  };

  const handleSendNotice = (e: FormEvent) => {
    e.preventDefault();
    if (!noticeTitle.trim() || !noticeBody.trim()) return;
    dataService.pushNotification({
      audience,
      ...(audience !== 'all-students' && targetId ? { targetId } : {}),
      kind: 'announcement',
      title: noticeTitle,
      body: noticeBody,
      ...(audience === 'student' && targetId ? { studentCode: targetId } : {}),
    });
    setNoticeTitle('');
    setNoticeBody('');
    setSentNoticeMsg('Notification sent.');
    window.setTimeout(() => setSentNoticeMsg(null), 2400);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-2 sm:p-4 backdrop-blur-xs no-print"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Teacher Notifications"
    >
      <div
        className="studio-card flex max-h-[90dvh] sm:max-h-[86vh] w-full max-w-xl flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
          <div className="flex items-center gap-2 min-w-0">
            <Bell className="h-4 w-4 text-strand-systems-deep shrink-0" />
            <h2 className="font-display text-base font-extrabold text-slate-900 truncate">
              Notifications &amp; Notices
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notifications centre"
            className="studio-btn-secondary p-1.5 shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sub-Tabs */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2 bg-white">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTab('alerts')}
              className={tab === 'alerts' ? 'studio-tab-active text-xs px-3 py-1.5' : 'studio-tab-inactive text-xs px-3 py-1.5'}
            >
              <Bell className="h-3.5 w-3.5" />
              Alerts ({teacherNotifications.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('broadcast')}
              className={tab === 'broadcast' ? 'studio-tab-active text-xs px-3 py-1.5' : 'studio-tab-inactive text-xs px-3 py-1.5'}
            >
              <Megaphone className="h-3.5 w-3.5" />
              Send Notice
            </button>
            {onOpenMessages && (
              <button
                type="button"
                onClick={onOpenMessages}
                className="studio-tab-inactive text-xs px-3 py-1.5"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Messages
                {unreadMessagesCount > 0 && (
                  <span className="rounded-full bg-strand-media px-1.5 py-0.5 text-xs font-extrabold text-white">
                    {unreadMessagesCount}
                  </span>
                )}
              </button>
            )}
          </div>
          {tab === 'alerts' && unreadIds.length > 0 && (
            <button
              type="button"
              onClick={() => dataService.markAllNotificationsRead('teacher', unreadIds)}
              className="studio-btn-secondary text-xs px-2.5 py-1"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark read
            </button>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
          {tab === 'alerts' ? (
            teacherNotifications.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 bg-canvas/70 dark:bg-slate-800/50 px-5 py-8 text-center space-y-2">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-strand-systems-tint dark:bg-blue-950/60 text-strand-systems dark:text-blue-300">
                  <Bell className="h-6 w-6" />
                </div>
                <p className="font-display text-sm font-extrabold text-ink-primary">
                  All caught up — no notifications yet
                </p>
                <p className="text-xs text-ink-secondary">
                  Silent Hand raises, pupil messages, and safeguarding alerts will appear here in real time.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {teacherNotifications.map((notif) => {
                  const isSafeguarding = isSafeguardingNotif(notif);
                  const isUnreadOrFresh =
                    !notif.readByIds.includes('teacher') || freshlyOpenedIds.includes(notif.id);
                  const Icon = isSafeguarding
                    ? ShieldAlert
                    : notif.kind === 'silent-hand'
                      ? Hand
                      : MessageSquare;
                  return (
                    <div
                      key={notif.id}
                      className={`rounded-xl border p-3 flex items-start justify-between gap-2.5 ${
                        isSafeguarding
                          ? 'border-strand-media/50 bg-strand-media-tint/80'
                          : isUnreadOrFresh
                            ? 'border-blue-300 bg-strand-systems-tint/70'
                            : 'border-slate-200 bg-white'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleOpenAlert(notif)}
                        className="flex items-start gap-2.5 text-left flex-1 min-w-0"
                      >
                        <div
                          className={`rounded-lg p-2 shrink-0 ${
                            isSafeguarding || notif.kind === 'silent-hand'
                              ? 'bg-strand-media-tint text-strand-media-deep border border-strand-media/20'
                              : 'bg-strand-systems-tint text-strand-systems-deep'
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-xs font-extrabold text-slate-900 truncate">
                              {notif.title}
                            </p>
                            {isSafeguarding ? (
                              <span className="rounded bg-strand-media px-1.5 py-0.5 text-xs font-bold text-white shrink-0">
                                Concern
                              </span>
                            ) : isUnreadOrFresh ? (
                              <span className="rounded bg-strand-systems px-1.5 py-0.5 text-xs font-bold text-white shrink-0">
                                New
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">{notif.body}</p>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                            <span>{formatShortTime(notif.createdAt)}</span>
                            {isSafeguarding ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-bold text-strand-media-deep">
                                  Click to open DSL Safeguarding Log
                                </span>
                              </>
                            ) : notif.kind === 'silent-hand' ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-bold text-strand-media-deep">
                                  Click to open pupil profile &amp; check need
                                </span>
                              </>
                            ) : null}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => dataService.dismissNotification(notif.id)}
                        title="Dismiss notification"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-strand-media shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )
          ) : (
            <form onSubmit={handleSendNotice} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="font-bold text-slate-700">Send To</span>
                  <PrismSelect
                    value={audience}
                    onChange={(e) => setAudience(e.target.value as typeof audience)}
                    className="studio-input w-full text-xs"
                  >
                    <option value="class">Specific Class</option>
                    <option value="year">Whole Year Group</option>
                    <option value="student">Individual Pupil</option>
                    <option value="all-students">All Pupils</option>
                  </PrismSelect>
                </label>

                {audience === 'class' && (
                  <label className="space-y-1">
                    <span className="font-bold text-slate-700">Class</span>
                    <PrismSelect
                      value={targetId}
                      onChange={(e) => setTargetId(e.target.value)}
                      className="studio-input w-full text-xs"
                    >
                      {allClasses.map((cls) => (
                        <option key={cls} value={cls}>
                          Class {cls}
                        </option>
                      ))}
                    </PrismSelect>
                  </label>
                )}

                {audience === 'year' && (
                  <label className="space-y-1">
                    <span className="font-bold text-slate-700">Year Group</span>
                    <PrismSelect
                      value={targetId}
                      onChange={(e) => setTargetId(e.target.value)}
                      className="studio-input w-full text-xs"
                    >
                      {(['Year 3', 'Year 4', 'Year 5', 'Year 6'] as const).map((yg) => (
                        <option key={yg} value={yg}>
                          {yg}
                        </option>
                      ))}
                    </PrismSelect>
                  </label>
                )}

                {audience === 'student' && (
                  <label className="space-y-1">
                    <span className="font-bold text-slate-700">Pupil</span>
                    <PrismSelect
                      value={targetId}
                      onChange={(e) => setTargetId(e.target.value)}
                      className="studio-input w-full text-xs"
                    >
                      {activeStudents.map((st) => (
                        <option key={st.code} value={st.code}>
                          {st.displayName} ({st.className} · {st.code})
                        </option>
                      ))}
                    </PrismSelect>
                  </label>
                )}
              </div>

              <label className="block space-y-1">
                <span className="font-bold text-slate-700">Title</span>
                <input aria-label="e.g. Week 5 Practical Checkpoint"
                  type="text"
                  required
                  maxLength={90}
                  placeholder="e.g. Week 5 Practical Checkpoint"
                  value={noticeTitle}
                  onChange={(e) => setNoticeTitle(e.target.value)}
                  className="studio-input w-full text-xs"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-bold text-slate-700">Message</span>
                <textarea
                  rows={3}
                  required
                  maxLength={280}
                  placeholder="Write a concise Computing notice…"
                  value={noticeBody}
                  onChange={(e) => setNoticeBody(e.target.value)}
                  className="studio-input w-full text-xs"
                />
              </label>

              {sentNoticeMsg && (
                <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 font-semibold text-emerald-900">
                  {sentNoticeMsg}
                </div>
              )}

              <button type="submit" className="studio-btn-primary w-full justify-center text-xs py-2.5">
                <Send className="h-3.5 w-3.5" />
                Send Notification
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
