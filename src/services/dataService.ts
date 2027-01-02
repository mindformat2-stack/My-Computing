import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  FieldPath,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  getEffectiveTermContext,
  getScheduleKey,
  getWeekOverrideKey,
} from '../data/academicCalendar';
import {
  buildDefaultWeeklyLessonOrder,
  buildInitialClassStates,
  createDefaultScheduleSettings,
  createSeedDatabase,
  SAMPLE_KS2_STUDENTS,
  TERM1_SEED_LESSONS,
  TERM1_SEED_UNITS,
} from '../data/seedData';
import {
  auth,
  db as firestoreDb,
  handleFirestoreError,
  OperationType,
  signInTeacherWithGoogle,
  signOutTeacherGoogle,
} from '../firebase';
import {
  apiClient,
  type ServerDirectMessageRecord,
  type ServerPupilProgressRecord,
} from './apiClient';
import {
  awardPupilStarXp as computeStarAwardXp,
  sendPupilNudge as computePupilNudge,
  type AwardPupilStarXpResult,
  type SendPupilNudgeResult,
  type SpotlightLockState,
} from '../utils/liveClassroomControls';
import {
  createDefaultStaffPreferences,
  getDefaultPinnedQuickLinks,
  recordRecentMarkingInHistory,
  sanitisePinnedQuickLinks,
  sanitiseRecentMarkingContext,
  sanitiseRecentMarkingHistory,
} from '../utils/teacherQuickLinks';
import type {
  AfLDatabase,
  BirdRarity,
  ClassPointAward,
  ClassroomPointAward,
  LessonReflectionNote,
  ProjectorExitPoll,
  SchoolHouseId,
  StarOfTheWeekRecord,
  TermPointsArchive,
  VirtualClassroomSession,
  CustomTeacherQuestion,
  LabPcFault,
  LivePlenaryRace,
  PupilEvidenceSnapshot,
  PupilSupportFlags,
  AidCategory,
  AppNotification,
  Assessment,
  AssignedAid,
  BirdTradeOffer,
  ClassState,
  CloudSyncStatus,
  DirectMessage,
  AbilityTier,
  ForcedLessonAssignment,
  GameScore,
  ImportUnitBundle,
  Lesson,
  LessonResourceLink,
  LongTermPlanConfig,
  LongTermPlanUnitOverride,
  MagicalBird,
  MediumTermPlanOverride,
  NotificationKind,
  PlatformActivityCategory,
  PlatformActivityLogEntry,
  PracticalRubricLevel,
  PupilGameHighScores,
  PupilGamificationState,
  RagRating,
  RecentMarkingContext,
  RecentMarkingTabTarget,
  ScheduleSettings,
  SchoolAchievementCode,
  SchoolEffortCode,
  ShortTermPlanOverride,
  SprintScore,
  StaffPreferences,
  Student,
  StudentProfile,
  TeacherAward,
  TeacherAwardKind,
  TeacherNote,
  TeacherPlatformControls,
  TeacherProfile,
  TeacherQuickToolId,
  TermId,
  Unit,
  AdaptiveRagPack,
  BehaviourLevel,
  BehaviourRecord,
  BugJournalEntry,
  LabObservationEntry,
  LessonFeedbackEntry,
  LiveInkStroke,
  PupilWorkSubmission,
  AcademicCalendarOverride,
  ActionPlanEvaluation,
  ActionPlanItem,
  CatchUpCompletion,
  ClassShowcaseItem,
  HomeworkAssignment,
  HomeworkSubmissionRecord,
  LongitudinalCohortMetrics,
  LongitudinalPupilRecord,
  LongitudinalYearSnapshot,
  OnlineExamAttempt,
  OnlineExamConfig,
  ParentReadReceipt,
  ParentNotice,
  PlatformDesignTheme,
  UnitBaselineCheckRecord,
  ESafetyPledgeRecord,
  SubjectLeaderQaRecord,
  SubjectLeaderQaType,
  VoiceNoteEntry,
  SendProvisionPassport,
  PupilTypingProgress,
  TypingTierId,
  ItHelpdeskTicket,
  ItTicketPriority,
  ItTicketStatus,
  LabAssetCategory,
  LabAssetItem,
  RolloverAuditRecord,
  GovernorBriefingRecord,
  ShowcasePeerCritique,
  RecycleBinEntry,
  RecycleBinItemType,
  ShowcaseStampId,
  AgentActionLogEntry,
  ClassHandoverNote,
  ClassOutOfHoursOverride,
  DriveSavedFileRecord,
  HomeModeSettings,
  OutOfHoursAccessMode,
  PupilActivityEventType,
  PupilActivityLogEntry,
  PushedFocusSignal,
  SafeguardingAlert,
  SafeguardingSeverity,
  SavedExamPaper,
  SchoolBellSchedule,
  SchoolExtraResourceLink,
  DigitalLeaderRecord,
  EdTechGovernanceEntry,
  PupilBebrasProgress,
  StaffAccount,
  StaffCpdRecord,
  StarterWarmupRecord,
  TeacherRole,
  TeacherTimetable,
  UiLayoutSettings,
  UkcisStrandRecord,
  UnitBirdScarcityConfig,
  UnitCrossCurricularMap,
  UploadedSchoolTemplate,
  WeeklyBossQuest,
  YearGroup,
} from '../types/afl';
import { generateTypoProofCode, isVerifiedGreen, sanitiseLoginCode } from '../utils/aflHelpers';
import {
  computeFocusSignalExpiry,
  sortUnitsForTerm,
  type ClassPromotionRule,
  type ParsedStudentCsvRow,
} from '../utils/classroomGovernance';
import { createDefaultGamificationState } from '../utils/curriculumQuizHelpers';
import {
  createDefaultTeacherProfile,
  resolveStudentHouse,
  sanitiseStudentProfile,
  sanitiseTeacherProfile,
} from '../utils/profileHelpers';
import {
  clampSingleRewardDelta,
  evaluateRewardRateLimit,
  signGamificationState,
  verifyAndSanitiseGamificationState,
} from '../utils/antiCheatGuard';
import { runSafeguardingTextCheck } from '../utils/safeguardingFilter';
import {
  buildRagAdaptivePack,
  detectStudentActiveContext,
  generateContextAwareReply,
} from '../utils/smartAutomationEngine';

// v3 upgrades seamlessly to the 483-pupil NIS West Bay roster, 96 Term 2/3 Teach Computing lessons & 2026–2027 calendar
const STORAGE_KEY = 'computecheck_ks2_db_v3';

export interface GovernanceAuditLogEntry {
  id: string;
  actorUid: string;
  actorName: string;
  actorRole: string;
  action: string;
  category: string;
  timestamp: string;
  clientTimestamp?: string;
  targetId?: string;
  detail?: string;
  beforeSummary?: string;
  afterSummary?: string;
}

export const DEFAULT_TEACHER_CONTROLS: Omit<TeacherPlatformControls, 'classOverrides'> = {
  allowGames: true,
  requireLessonBeforeGames: true,
  allowMagicalEgg: true,
  allowBirdTrading: false,
  allowMarketShop: true,
  allowStudentMessages: true,
  allowPrintingCertificates: true,
  allowPastLearning: true,
  allowWordWallAndTools: true,
  allowAbilityTierSwitch: true,
  lockedAbilityTier: 'auto',
  maxPupilResources: null,
  guidedStepPacing: 'self-paced',
  requireStepOrder: true,
  showArabicSupportDefault: false,
  quietModeEnabled: false,
  progressiveGameUnlock: true,
  preventCodeSharing: true,
  deviceLockMode: 'auto',
};

export const DEFAULT_UNIT_BIRD_SCARCITY: UnitBirdScarcityConfig = {
  maxSuperRarePerClassPerUnit: 4,
  maxLegendaryPerClassPerUnit: 2,
  superRareClaimedByUnitClass: {},
  legendaryClaimedByUnitClass: {},
  grantedSparksByUnitClass: {},
};

type Listener = () => void;

import {
  deepStripUndefinedValue,
  mergeByKey,
  mergePupilGamification,
  mergeSafeguardingAlerts,
  mergeScheduleFromCloud,
  reconcileCloudList,
  sanitiseScheduleForCloudDoc,
  stripUndefined,
  toFirestoreId,
} from './storage/firestoreHelpers';
import { LocalPersistenceAdapter, redactSecretsForLocalCache } from './storage/localPersistence';

const SHARED_WORKSPACE_UID_KEY = 'mc_school_workspace_uid_v1';
const DELETED_TOMBSTONES_KEY = 'mc_deleted_tombstones_v1';
const TOMBSTONE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const CLOUD_REDACTED_PIN = 'server-managed';

/**
 * Hybrid Local-First + Firebase Firestore Sync Repository Layer.
 * - Reads synchronously from localStorage cache so the UI responds in <10ms even offline.
 * - Supports 483+ NIS West Bay pupils, 96 Term 2 & 3 lessons, Qatar 2026–2027 calendar drip-release,
 *   flexible lesson reordering, custom resource links, and teacher-assigned differentiated Help Packs.
 */
class AfLDataService {
  private readonly persistence = new LocalPersistenceAdapter(STORAGE_KEY, 300);
  private cache: AfLDatabase | null = null;
  private listeners = new Set<Listener>();
  private syncListeners = new Set<Listener>();
  private cloudUnsubs: Unsubscribe[] = [];
  private scopedCloudUnsubs: Unsubscribe[] = [];
  private adminCloudUnsubs: Unsubscribe[] = [];
  private activeScopedClassesKey: string | null = null;
  private attachGeneration = 0;
  private adminListenersRequested = false;
  private currentUser: User | null = null;
  private sharedSchoolWorkspaceUid: string | null = null;
  private knownCloudDocPaths = new Set<string>();
  private cloudKnownKeysByCollection = new Map<string, Set<string>>();
  private deletedTombstones: Record<string, number> = {};
  private scheduleCloudFlushTimer: ReturnType<typeof setTimeout> | null = null;
  private scheduleCloudWriteInFlight = 0;
  private dirtySubcollectionOps = new Map<
    string,
    {
      subName: string;
      rawId: string;
      fullPayload: Record<string, unknown>;
      updateFields: Record<string, unknown>;
    }
  >();
  private dirtyDeletes = new Map<string, { subName: string; rawId: string }>();
  private dirtyScheduleKeys = new Set<string>();
  private lastSyncedScheduleSnapshot: Record<string, unknown> | null = null;
  private syncStatus: CloudSyncStatus = {
    connected: false,
    syncing: false,
    userEmail: null,
    lastSyncedAt: null,
    error: null,
  };
  private staffPrefsCache = new Map<string, StaffPreferences>();
  private staffPrefsListeners = new Set<Listener>();
  private staffPrefsSyncTimer: ReturnType<typeof setTimeout> | null = null;
  private staffPrefsHydratedKeys = new Set<string>();
  private lastSyncedStaffPrefsPayload = new Map<string, string>();
  private staffPrefsSaveState: 'idle' | 'saving' | 'saved' | 'local-only' = 'idle';

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const storedWs = localStorage.getItem(SHARED_WORKSPACE_UID_KEY);
        if (storedWs && /^[a-zA-Z0-9_-]{4,128}$/.test(storedWs)) {
          this.sharedSchoolWorkspaceUid = storedWs;
        }
        const rawTombs = localStorage.getItem(DELETED_TOMBSTONES_KEY);
        if (rawTombs) {
          const parsed = JSON.parse(rawTombs) as Record<string, number>;
          const cutoff = Date.now() - TOMBSTONE_TTL_MS;
          for (const [k, ts] of Object.entries(parsed)) {
            if (typeof ts === 'number' && ts > cutoff) {
              this.deletedTombstones[k] = ts;
            }
          }
        }
      } catch {
        // Ignore storage access issues
      }

      // Hydrate unpruned snapshots from IndexedDB asynchronously after initial sync boot
      this.persistence.hydrateFromIndexedDb(
        () => this.load(),
        (hydrated) => {
          this.cache = hydrated;
          this.listeners.forEach((listener) => listener());
        }
      );

      // Flush ONLY dirty offline mutations on reconnect (eliminates full-DB Wi-Fi reconnect write storms)
      window.addEventListener('online', () => {
        if (this.isCloudActive()) {
          void this.flushDirtyOfflineChanges().then(() => {
            this.persistence.clearOfflineQueue();
          });
          void this.flushOfflineAuditQueue();
        } else {
          this.persistence.clearOfflineQueue();
        }
      });

      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible' && this.isCloudActive()) {
            void this.flushOfflineAuditQueue();
          }
        });
      }

      onAuthStateChanged(auth, (user) => {
        this.currentUser = user;
        if (user && user.emailVerified) {
          if (user.email?.trim().toLowerCase() === 'mind.format2@gmail.com') {
            this.setSchoolWorkspaceUid(user.uid, false);
          }
          this.attachCloudListeners(user);
        } else {
          this.detachCloudListeners();
          this.setSyncStatus({
            connected: false,
            syncing: false,
            userEmail: null,
            lastSyncedAt: null,
            error: null,
          });
        }
      });
    }
  }

  public setSchoolWorkspaceUid(uid: string | null, rebindIfActive = true): void {
    const cleaned = uid && /^[a-zA-Z0-9_-]{4,128}$/.test(uid.trim()) ? uid.trim() : null;
    if (cleaned === this.sharedSchoolWorkspaceUid) return;
    this.sharedSchoolWorkspaceUid = cleaned;
    try {
      if (typeof window !== 'undefined') {
        if (cleaned) localStorage.setItem(SHARED_WORKSPACE_UID_KEY, cleaned);
        else localStorage.removeItem(SHARED_WORKSPACE_UID_KEY);
      }
    } catch {
      // Non-fatal
    }
    if (rebindIfActive && this.currentUser && this.currentUser.emailVerified) {
      this.attachCloudListeners(this.currentUser);
    }
  }

  private recordDeletionTombstone(subName: string, rawId: string): void {
    const now = Date.now();
    this.deletedTombstones[`${subName}::${rawId}`] = now;
    this.deletedTombstones[`${subName}::${toFirestoreId(rawId)}`] = now;
    try {
      if (typeof window !== 'undefined') {
        localStorage.setItem(DELETED_TOMBSTONES_KEY, JSON.stringify(this.deletedTombstones));
      }
    } catch {
      // Non-fatal
    }
  }

  private getTombstoneKeysFor(subName: string): Set<string> {
    const prefix = `${subName}::`;
    const cutoff = Date.now() - TOMBSTONE_TTL_MS;
    const set = new Set<string>();
    for (const [key, ts] of Object.entries(this.deletedTombstones)) {
      if (key.startsWith(prefix) && ts > cutoff) {
        set.add(key.slice(prefix.length));
      }
    }
    return set;
  }

  private setSyncStatus(next: Partial<CloudSyncStatus>) {
    this.syncStatus = { ...this.syncStatus, ...next };
    this.syncListeners.forEach((l) => l());
  }

  public getCloudSyncStatus(): CloudSyncStatus {
    return this.syncStatus;
  }

  public subscribeSyncStatus(listener: Listener): () => void {
    this.syncListeners.add(listener);
    return () => {
      this.syncListeners.delete(listener);
    };
  }

  private isCloudActive(): boolean {
    return Boolean(this.currentUser && this.currentUser.emailVerified && this.syncStatus.connected);
  }

  private schoolUid(): string | null {
    return this.sharedSchoolWorkspaceUid || this.currentUser?.uid || null;
  }

  private detachCloudListeners() {
    this.attachGeneration += 1;
    if (this.scheduleCloudFlushTimer !== null) {
      clearTimeout(this.scheduleCloudFlushTimer);
      this.scheduleCloudFlushTimer = null;
    }
    this.cloudUnsubs.forEach((unsub) => unsub());
    this.cloudUnsubs = [];
    this.scopedCloudUnsubs.forEach((unsub) => unsub());
    this.scopedCloudUnsubs = [];
    this.activeScopedClassesKey = null;
    this.adminCloudUnsubs.forEach((unsub) => unsub());
    this.adminCloudUnsubs = [];
    this.knownCloudDocPaths.clear();
    this.cloudKnownKeysByCollection.clear();
    this.lastSyncedScheduleSnapshot = null;
  }

  public enableAdminCloudListeners(): void {
    this.adminListenersRequested = true;
    if (this.currentUser && this.currentUser.emailVerified && this.adminCloudUnsubs.length === 0) {
      const uid = this.schoolUid();
      if (uid) this.attachAdminEnterpriseListeners(uid);
    }
  }

  private attachAdminEnterpriseListeners(uid: string): void {
    this.adminCloudUnsubs.forEach((unsub) => unsub());
    this.adminCloudUnsubs = [];

    const bindEnterpriseSubcollection = <T extends { id: string }>(
      subName: 'staffMembers' | 'exams' | 'actionPlans' | 'driveFiles',
      scheduleKey: 'staffAccounts' | 'savedExams' | 'actionPlans' | 'driveSavedFiles',
      maxLocalCap: number
    ) => {
      const path = `schools/${uid}/${subName}`;
      const queryLimit = 250;
      const q = query(collection(firestoreDb, path), where('ownerUid', '==', uid), limit(queryLimit));
      const unsub = onSnapshot(
        q,
        (snap) => {
          const incomingItems = snap.docs.map((d) => {
            this.knownCloudDocPaths.add(`${path}/${d.id}`);
            const raw = d.data() as Record<string, unknown>;
            const { ownerUid: _o, createdAt: rawCreated, updatedAt: rawUpd, recordCreatedAt, ...rest } = raw;
            const createdIso =
              typeof recordCreatedAt === 'string'
                ? recordCreatedAt
                : typeof rawCreated === 'string'
                  ? rawCreated
                  : undefined;
            const updatedIso =
              typeof rawUpd === 'string'
                ? rawUpd
                : rawUpd && typeof (rawUpd as { toDate?: () => Date }).toDate === 'function'
                  ? (rawUpd as { toDate: () => Date }).toDate().toISOString()
                  : undefined;
            return {
              ...rest,
              ...(createdIso ? { createdAt: createdIso } : {}),
              ...(updatedIso && scheduleKey === 'actionPlans' ? { updatedAt: updatedIso } : {}),
            } as unknown as T;
          });
          const getKey = (item: T) => item?.id ?? '';
          const prevKnown = this.cloudKnownKeysByCollection.get(subName) ?? new Set<string>();
          const current = this.load();
          const localList = (current.settings.schedule[scheduleKey] as unknown as T[] | undefined) ?? [];
          const mergedList = reconcileCloudList({
            localItems: localList,
            cloudItems: incomingItems,
            getKey,
            tombstonedKeys: this.getTombstoneKeysFor(subName),
            previouslyKnownCloudKeys: prevKnown,
            snapshotComplete: snap.size < queryLimit,
            maxItems: maxLocalCap,
          });
          this.cloudKnownKeysByCollection.set(
            subName,
            new Set(incomingItems.map(getKey).filter(Boolean))
          );
          this.saveLocalOnly({
            ...current,
            settings: {
              ...current.settings,
              schedule: {
                ...current.settings.schedule,
                [scheduleKey]: mergedList,
              },
            },
          });
          this.setSyncStatus({
            connected: true,
            syncing: false,
            lastSyncedAt: new Date().toISOString(),
            error: null,
          });
        },
        (error) => {
          try {
            handleFirestoreError(error, OperationType.LIST, path);
          } catch {
            // Keep classroom UI running smoothly on local cache
          }
        }
      );
      this.adminCloudUnsubs.push(unsub);
    };

    const sgPath = `schools/${uid}/safeguardingAlerts`;
    const sgLimit = 250;
    const unsubSg = onSnapshot(
      query(collection(firestoreDb, sgPath), where('ownerUid', '==', uid), limit(sgLimit)),
      (snap) => {
        const incomingItems = snap.docs.map((d) => {
          this.knownCloudDocPaths.add(`${sgPath}/${d.id}`);
          const raw = d.data() as Record<string, unknown>;
          const { ownerUid: _o, createdAt: _c, updatedAt: _u, alertCreatedAt, ...rest } = raw;
          return (
            typeof alertCreatedAt === 'string' ? { ...rest, createdAt: alertCreatedAt } : rest
          ) as unknown as SafeguardingAlert;
        });
        const getKey = (item: SafeguardingAlert) => item?.id ?? '';
        const prevKnown = this.cloudKnownKeysByCollection.get('safeguardingAlerts') ?? new Set<string>();
        const current = this.load();
        const localList = current.settings.schedule.safeguardingAlerts ?? [];
        const mergedList = reconcileCloudList({
          localItems: localList,
          cloudItems: incomingItems,
          getKey,
          tombstonedKeys: this.getTombstoneKeysFor('safeguardingAlerts'),
          previouslyKnownCloudKeys: prevKnown,
          snapshotComplete: snap.size < sgLimit,
          maxItems: 150,
        });
        this.cloudKnownKeysByCollection.set(
          'safeguardingAlerts',
          new Set(incomingItems.map(getKey).filter(Boolean))
        );
        this.saveLocalOnly({
          ...current,
          settings: {
            ...current.settings,
            schedule: { ...current.settings.schedule, safeguardingAlerts: mergedList },
          },
        });
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, sgPath);
        } catch {
          // Graceful local fallback
        }
      }
    );
    this.adminCloudUnsubs.push(unsubSg);

    bindEnterpriseSubcollection<StaffAccount>('staffMembers', 'staffAccounts', 120);
    bindEnterpriseSubcollection<SavedExamPaper>('exams', 'savedExams', 80);
    bindEnterpriseSubcollection<ActionPlanItem>('actionPlans', 'actionPlans', 60);
    bindEnterpriseSubcollection<DriveSavedFileRecord>('driveFiles', 'driveSavedFiles', 120);
  }

  private attachCloudListeners(user: User) {
    this.detachCloudListeners();
    const uid = this.schoolUid() || user.uid;
    const isPrimaryWorkspaceOwner =
      uid === user.uid || user.email?.trim().toLowerCase() === 'mind.format2@gmail.com';
    this.setSyncStatus({
      connected: true,
      syncing: true,
      userEmail: user.email,
      error: null,
    });

    const generation = ++this.attachGeneration;
    if (isPrimaryWorkspaceOwner) {
      void this.ensureSchoolWorkspaceDoc(uid);
    }
    void this.flushOfflineAuditQueue();

    const resolveStaffScopeFromDoc = (
      staffDoc?: { role?: string; assignedClasses?: string[] } | null
    ): { scopedClasses: string[] | null; staffRole: string } => {
      if (isPrimaryWorkspaceOwner) {
        return { scopedClasses: null, staffRole: 'super_admin' };
      }
      const email = user.email?.trim().toLowerCase() || '';
      const matched =
        staffDoc ??
        (this.load().settings.schedule.staffAccounts ?? []).find(
          (s) => s.uid === user.uid || (email && s.email.toLowerCase() === email)
        );
      if (!matched) {
        return { scopedClasses: null, staffRole: 'cover' };
      }
      const role = String(matched.role || 'teacher');
      if (role === 'super_admin' || role === 'admin' || role === 'slt') {
        return { scopedClasses: null, staffRole: role };
      }
      const classes = Array.from(
        new Set((matched.assignedClasses ?? []).map((c) => String(c).trim()).filter(Boolean))
      ).slice(0, 30);
      return {
        scopedClasses: classes.length > 0 ? classes : null,
        staffRole: role,
      };
    };

    const bindCollection = <T>(
      subName: string,
      key: keyof Pick<
        AfLDatabase,
        | 'students'
        | 'units'
        | 'lessons'
        | 'classStates'
        | 'assessments'
        | 'gameScores'
        | 'sprintScores'
        | 'teacherNotes'
        | 'assignedAids'
      >,
      options?: {
        queryLimit?: number;
        orderByUpdatedDesc?: boolean;
        scopedClasses?: string[] | null;
        unsubBucket?: Unsubscribe[];
      }
    ) => {
      const path = `schools/${uid}/${subName}`;
      const queryLimit = options?.queryLimit ?? 1000;
      const targetUnsubs = options?.unsubBucket ?? this.cloudUnsubs;
      const getItemId = (item: unknown): string => {
        const obj = item as Record<string, unknown>;
        if (key === 'students') return String(obj.code ?? '');
        if (key === 'classStates') return String(obj.className ?? '');
        return String(obj.id ?? '');
      };

      const attachQuery = (useOrderedQuery: boolean) => {
        // Single-field className filter avoids requiring composite indexes (ownerUid is redundant inside /schools/{uid}/... for staff)
        const q =
          options?.scopedClasses && options.scopedClasses.length > 0
            ? query(
                collection(firestoreDb, path),
                where('className', 'in', options.scopedClasses),
                limit(queryLimit)
              )
            : useOrderedQuery
              ? query(collection(firestoreDb, path), orderBy('updatedAt', 'desc'), limit(queryLimit))
              : query(collection(firestoreDb, path), where('ownerUid', '==', uid), limit(queryLimit));

        const unsub = onSnapshot(
          q,
          (snap) => {
            const items = snap.docs.map((d) => {
              this.knownCloudDocPaths.add(`${path}/${d.id}`);
              const raw = d.data() as Record<string, unknown>;
              const { ownerUid: _o, createdAt: _c, updatedAt: rawUpd, ...rest } = raw;
              const isoUpdated =
                rawUpd && typeof (rawUpd as { toDate?: () => Date }).toDate === 'function'
                  ? (rawUpd as { toDate: () => Date }).toDate().toISOString()
                  : new Date().toISOString();
              if (
                key === 'students' ||
                key === 'units' ||
                key === 'lessons' ||
                key === 'classStates' ||
                key === 'assignedAids'
              ) {
                return rest as T;
              }
              return { ...rest, updatedAt: isoUpdated } as T;
            });

            const prevKnown = this.cloudKnownKeysByCollection.get(subName) ?? new Set<string>();
            const current = this.load();
            const merged = reconcileCloudList({
              localItems: current[key] as T[],
              cloudItems: items,
              getKey: getItemId,
              tombstonedKeys: this.getTombstoneKeysFor(subName),
              previouslyKnownCloudKeys: prevKnown,
              snapshotComplete: snap.size < queryLimit,
            });
            this.cloudKnownKeysByCollection.set(
              subName,
              new Set(items.map(getItemId).filter(Boolean))
            );
            const nextDb: AfLDatabase = { ...current, [key]: merged };
            this.saveLocalOnly(nextDb);
            this.setSyncStatus({
              connected: true,
              syncing: false,
              lastSyncedAt: new Date().toISOString(),
              error: null,
            });
          },
          (error) => {
            if (useOrderedQuery) {
              // Automatically fall back to ownerUid-filtered query if workspace doc or permission requires it
              unsub();
              attachQuery(false);
              return;
            }
            this.setSyncStatus({
              syncing: false,
              error: 'Cloud listener paused — continuing with local cache.',
            });
            try {
              handleFirestoreError(error, OperationType.LIST, path);
            } catch {
              // Keep classroom UI running smoothly on local cache
            }
          }
        );
        targetUnsubs.push(unsub);
      };

      attachQuery(Boolean(options?.orderByUpdatedDesc));
    };

    const bindScheduleSubcollection = <T extends { id: string }>(
      subName:
        | 'pupilSubmissions'
        | 'behaviourRecords'
        | 'lessonFeedback'
        | 'labObservations'
        | 'bugJournalEntries',
      maxLocalCap: number,
      scheduleKey:
        | 'pupilSubmissions'
        | 'behaviourRecords'
        | 'lessonFeedback'
        | 'labObservations'
        | 'bugJournalEntries' = subName,
      scopeOptions?: { scopedClasses?: string[] | null; unsubBucket?: Unsubscribe[] }
    ) => {
      const path = `schools/${uid}/${subName}`;
      const queryLimit = subName === 'pupilSubmissions' ? 120 : 500;
      const targetUnsubs = scopeOptions?.unsubBucket ?? this.cloudUnsubs;
      const scoped = scopeOptions?.scopedClasses;
      const supportsClassScope =
        subName === 'pupilSubmissions' ||
        subName === 'behaviourRecords' ||
        subName === 'lessonFeedback' ||
        subName === 'labObservations';
      const q =
        supportsClassScope && scoped && scoped.length > 0
          ? query(
              collection(firestoreDb, path),
              where('className', 'in', scoped),
              limit(queryLimit)
            )
          : subName === 'pupilSubmissions'
            ? query(
                collection(firestoreDb, path),
                where('ownerUid', '==', uid),
                orderBy('submittedAt', 'desc'),
                limit(queryLimit)
              )
            : query(
                collection(firestoreDb, path),
                where('ownerUid', '==', uid),
                limit(queryLimit)
              );
      const unsub = onSnapshot(
        q,
        (snap) => {
          const incomingItems = snap.docs.map((d) => {
            this.knownCloudDocPaths.add(`${path}/${d.id}`);
            const raw = d.data() as Record<string, unknown>;
            const { ownerUid: _o, createdAt: _c, updatedAt: _u, feedbackCreatedAt, ...rest } = raw;
            if (subName === 'lessonFeedback' && typeof feedbackCreatedAt === 'string') {
              return { ...rest, createdAt: feedbackCreatedAt } as unknown as T;
            }
            return rest as unknown as T;
          });
          const getKey = (item: T) => item?.id ?? '';
          const prevKnown = this.cloudKnownKeysByCollection.get(subName) ?? new Set<string>();
          const current = this.load();
          const localList = (current.settings.schedule[scheduleKey] as unknown as T[] | undefined) ?? [];
          const mergedList = reconcileCloudList({
            localItems: localList,
            cloudItems: incomingItems,
            getKey,
            tombstonedKeys: this.getTombstoneKeysFor(subName),
            previouslyKnownCloudKeys: prevKnown,
            snapshotComplete: snap.size < queryLimit,
            maxItems: maxLocalCap,
          });
          this.cloudKnownKeysByCollection.set(
            subName,
            new Set(incomingItems.map(getKey).filter(Boolean))
          );
          this.saveLocalOnly({
            ...current,
            settings: {
              ...current.settings,
              schedule: {
                ...current.settings.schedule,
                [scheduleKey]: mergedList,
              },
            },
          });
          this.setSyncStatus({
            connected: true,
            syncing: false,
            lastSyncedAt: new Date().toISOString(),
            error: null,
          });
        },
        (error) => {
          try {
            handleFirestoreError(error, OperationType.LIST, path);
          } catch {
            // Keep classroom UI running smoothly on local cache
          }
        }
      );
      targetUnsubs.push(unsub);
    };

    bindCollection<Unit>('units', 'units', { queryLimit: 300 });
    bindCollection<Lesson>('lessons', 'lessons', { queryLimit: 500 });
    bindCollection<ClassState>('classStates', 'classStates', { queryLimit: 100 });

    // Admin/enterprise subcollections attach lazily once TeacherCommandCentre mounts
    if (this.adminListenersRequested) {
      this.attachAdminEnterpriseListeners(uid);
    }

    // Per-pupil gamification subcollection (offloaded from root schools/{uid} to prevent 1 MiB overflow)
    const gamifPath = `schools/${uid}/pupilGamification`;
    const unsubGamif = onSnapshot(
      query(collection(firestoreDb, gamifPath), where('ownerUid', '==', uid), limit(650)),
      (snap) => {
        if (snap.empty) return;
        const cloudGamif: Record<string, PupilGamificationState> = {};
        snap.docs.forEach((d) => {
          const raw = d.data() as { studentCode?: string; state?: PupilGamificationState };
          const code = raw.studentCode || d.id;
          if (code && raw.state && typeof raw.state === 'object') {
            cloudGamif[code] = raw.state;
          }
        });
        const current = this.load();
        const mergedGamif = mergePupilGamification(
          current.settings.schedule.pupilGamification ?? {},
          cloudGamif
        );
        this.saveLocalOnly({
          ...current,
          settings: {
            ...current.settings,
            schedule: {
              ...current.settings.schedule,
              pupilGamification: mergedGamif,
            },
          },
        });
        this.setSyncStatus({
          connected: true,
          syncing: false,
          lastSyncedAt: new Date().toISOString(),
          error: null,
        });
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, gamifPath);
        } catch {
          // Graceful local fallback
        }
      }
    );
    this.cloudUnsubs.push(unsubGamif);

    // Per-teacher timetables & duty allocations subcollection (eliminates multi-teacher overwrite races)
    const unsubTimetables = onSnapshot(
      query(collection(firestoreDb, `schools/${uid}/teacherTimetables`), where('ownerUid', '==', uid), limit(60)),
      (snap) => {
        if (snap.empty) return;
        const current = this.load();
        const merged: Record<string, TeacherTimetable> = {
          ...(current.settings.schedule.teacherTimetables ?? {}),
        };
        let changed = false;
        snap.docs.forEach((d) => {
          const raw = d.data() as TeacherTimetable & { ownerUid?: string };
          const id = raw.teacherId || d.id;
          if (!id) return;
          const { ownerUid: _owner, ...clean } = raw;
          merged[id] = { ...clean, teacherId: id };
          changed = true;
        });
        if (changed) {
          this.saveLocalOnly({
            ...current,
            settings: {
              ...current.settings,
              schedule: { ...current.settings.schedule, teacherTimetables: merged },
            },
          });
        }
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.GET, `schools/${uid}/teacherTimetables`);
        } catch {
          // Graceful local fallback
        }
      }
    );
    this.cloudUnsubs.push(unsubTimetables);

    const BASE_EXTENDED_DOC_KEYS = [
      'teacherTimetables',
      'arcadeHouseClaimsByDay',
      'pupilActivityLogs',
      'homeworkAssignments',
      'publishedOnlineExams',
      'onlineExamAttempts',
      'parentReceipts',
      'showcaseItems',
      'longitudinalSnapshots',
      'catchUpCompletions',
      'parentNotices',
      'esafetyPledges',
      'qaRecords',
      'voiceNotes',
      'typingProgress',
      'itHelpdeskTickets',
      'labAssetInventory',
      'showcaseCritiques',
      'ukcisRecords',
      'digitalLeaders',
      'bebrasProgress',
      'crossCurricularMaps',
    ] as const;

    // Class-scoped and role-gated listeners bind after staffMembers/{uid} hydrates so fresh
    // browsers never hit cold-start PERMISSION_DENIED and automatically re-bind if an admin
    // updates assignedClasses or role.
    const bindClassScopedListeners = (scopedClasses: string[] | null, staffRole: string) => {
      if (generation !== this.attachGeneration) return;
      const classesKey =
        scopedClasses && scopedClasses.length > 0
          ? scopedClasses.slice().sort().join('|')
          : '__ALL__';
      const scopeKey = `${staffRole}::${classesKey}`;
      if (scopeKey === this.activeScopedClassesKey && this.scopedCloudUnsubs.length > 0) {
        return;
      }
      this.scopedCloudUnsubs.forEach((unsub) => unsub());
      this.scopedCloudUnsubs = [];
      this.activeScopedClassesKey = scopeKey;

      bindCollection<Student>('students', 'students', {
        queryLimit: 1000,
        scopedClasses,
        unsubBucket: this.scopedCloudUnsubs,
      });
      bindCollection<Assessment>('assessments', 'assessments', {
        queryLimit: 2000,
        orderByUpdatedDesc: true,
        scopedClasses,
        unsubBucket: this.scopedCloudUnsubs,
      });
      bindCollection<GameScore>('gameScores', 'gameScores', {
        queryLimit: 2000,
        orderByUpdatedDesc: true,
        scopedClasses,
        unsubBucket: this.scopedCloudUnsubs,
      });
      bindCollection<SprintScore>('sprintScores', 'sprintScores', {
        queryLimit: 1000,
        scopedClasses,
        unsubBucket: this.scopedCloudUnsubs,
      });
      bindCollection<TeacherNote>('teacherNotes', 'teacherNotes', {
        queryLimit: 1000,
        scopedClasses,
        unsubBucket: this.scopedCloudUnsubs,
      });
      bindCollection<AssignedAid>('assignedAids', 'assignedAids', {
        queryLimit: 500,
        scopedClasses,
        unsubBucket: this.scopedCloudUnsubs,
      });
      bindScheduleSubcollection<PupilWorkSubmission>('pupilSubmissions', 250, 'pupilSubmissions', {
        scopedClasses,
        unsubBucket: this.scopedCloudUnsubs,
      });
      bindScheduleSubcollection<BehaviourRecord>('behaviourRecords', 300, 'behaviourRecords', {
        scopedClasses,
        unsubBucket: this.scopedCloudUnsubs,
      });
      bindScheduleSubcollection<LessonFeedbackEntry>('lessonFeedback', 300, 'lessonFeedback', {
        scopedClasses,
        unsubBucket: this.scopedCloudUnsubs,
      });
      bindScheduleSubcollection<LabObservationEntry>('labObservations', 300, 'labObservations', {
        scopedClasses,
        unsubBucket: this.scopedCloudUnsubs,
      });
      bindScheduleSubcollection<BugJournalEntry>('bugJournalEntries', 300, 'bugJournalEntries', {
        scopedClasses,
        unsubBucket: this.scopedCloudUnsubs,
      });

      // Per-note voice notes subcollection (prevents 1 MiB single-document overflow on schoolExtendedDocs/voiceNotes)
      const vnPath = `schools/${uid}/voiceNotes`;
      const vnLimit = 50;
      const vnQuery =
        scopedClasses && scopedClasses.length > 0
          ? query(
              collection(firestoreDb, vnPath),
              where('className', 'in', scopedClasses),
              limit(vnLimit)
            )
          : query(collection(firestoreDb, vnPath), where('ownerUid', '==', uid), limit(vnLimit));
      const unsubVoiceNotes = onSnapshot(
        vnQuery,
        (snap) => {
          const incomingNotes = snap.docs.map((d) => {
            this.knownCloudDocPaths.add(`${vnPath}/${d.id}`);
            const raw = d.data() as Record<string, unknown>;
            const { ownerUid: _o, createdAt: rawCreated, updatedAt: _u, recordedAt, ...rest } = raw;
            const createdIso =
              typeof recordedAt === 'string'
                ? recordedAt
                : typeof rawCreated === 'string'
                  ? rawCreated
                  : rawCreated && typeof (rawCreated as { toDate?: () => Date }).toDate === 'function'
                    ? (rawCreated as { toDate: () => Date }).toDate().toISOString()
                    : new Date().toISOString();
            return {
              ...rest,
              id: String(rest.id || d.id),
              createdAt: createdIso,
            } as unknown as VoiceNoteEntry;
          });
          const getKey = (item: VoiceNoteEntry) => item?.id ?? '';
          const prevKnown = this.cloudKnownKeysByCollection.get('voiceNotes') ?? new Set<string>();
          const current = this.load();
          const mergedNotes = reconcileCloudList({
            localItems: current.settings.schedule.voiceNotes ?? [],
            cloudItems: incomingNotes,
            getKey,
            tombstonedKeys: this.getTombstoneKeysFor('voiceNotes'),
            previouslyKnownCloudKeys: prevKnown,
            snapshotComplete: snap.size < vnLimit,
            maxItems: 40,
          });
          this.cloudKnownKeysByCollection.set(
            'voiceNotes',
            new Set(incomingNotes.map(getKey).filter(Boolean))
          );
          this.saveLocalOnly({
            ...current,
            settings: {
              ...current.settings,
              schedule: { ...current.settings.schedule, voiceNotes: mergedNotes },
            },
          });
        },
        (err) => {
          try {
            handleFirestoreError(err, OperationType.LIST, vnPath);
          } catch {
            // Graceful local fallback
          }
        }
      );
      this.scopedCloudUnsubs.push(unsubVoiceNotes);

      // Role-gated schoolExtendedDocs listener matching canReadExtendedDocKey in firestore.rules
      const extPath = `schools/${uid}/schoolExtendedDocs`;
      const isFullAdminRole =
        isPrimaryWorkspaceOwner || staffRole === 'super_admin' || staffRole === 'admin';
      const allowedExtendedKeys: string[] =
        staffRole === 'slt'
          ? [...BASE_EXTENDED_DOC_KEYS, 'governorBriefings', 'sendPassports']
          : [...BASE_EXTENDED_DOC_KEYS];
      const extQuery = isFullAdminRole
        ? query(collection(firestoreDb, extPath), where('ownerUid', '==', uid), limit(40))
        : query(
            collection(firestoreDb, extPath),
            where('docKey', 'in', allowedExtendedKeys),
            limit(40)
          );
      const unsubExt = onSnapshot(
        extQuery,
        (snap) => {
          if (snap.empty) return;
          const current = this.load();
          const nextSchedule: ScheduleSettings = { ...current.settings.schedule };
        let changed = false;
        snap.docs.forEach((d) => {
          const raw = d.data() as { docKey?: string; payload?: unknown };
          const key = raw.docKey || d.id;
          if (key === 'teacherTimetables' && raw.payload && typeof raw.payload === 'object') {
            nextSchedule.teacherTimetables = {
              ...(nextSchedule.teacherTimetables ?? {}),
              ...(raw.payload as Record<string, TeacherTimetable>),
            };
            changed = true;
          } else if (key === 'arcadeHouseClaimsByDay' && raw.payload && typeof raw.payload === 'object') {
            const incoming = raw.payload as Record<string, number>;
            const mergedClaims = { ...(nextSchedule.arcadeHouseClaimsByDay ?? {}) };
            for (const [k, v] of Object.entries(incoming)) {
              mergedClaims[k] = Math.max(mergedClaims[k] ?? 0, Number(v) || 0);
            }
            nextSchedule.arcadeHouseClaimsByDay = mergedClaims;
            changed = true;
          } else if (key === 'pupilActivityLogs' && Array.isArray(raw.payload)) {
            nextSchedule.pupilActivityLogs = mergeByKey(
              nextSchedule.pupilActivityLogs ?? [],
              raw.payload as PupilActivityLogEntry[],
              (item) => item?.id ?? '',
              400
            );
            changed = true;
          } else if (key === 'agentActionLogs' && Array.isArray(raw.payload)) {
            nextSchedule.agentActionLogs = mergeByKey(
              nextSchedule.agentActionLogs ?? [],
              raw.payload as AgentActionLogEntry[],
              (item) => item?.id ?? '',
              150
            );
            changed = true;
          } else if (key === 'homeworkAssignments' && Array.isArray(raw.payload)) {
            nextSchedule.homeworkAssignments = mergeByKey(
              nextSchedule.homeworkAssignments ?? [],
              raw.payload as HomeworkAssignment[],
              (item) => item?.id ?? '',
              120
            );
            changed = true;
          } else if (key === 'publishedOnlineExams' && Array.isArray(raw.payload)) {
            nextSchedule.publishedOnlineExams = mergeByKey(
              nextSchedule.publishedOnlineExams ?? [],
              raw.payload as OnlineExamConfig[],
              (item) => item?.id ?? '',
              80
            );
            changed = true;
          } else if (key === 'onlineExamAttempts' && Array.isArray(raw.payload)) {
            nextSchedule.onlineExamAttempts = mergeByKey(
              nextSchedule.onlineExamAttempts ?? [],
              raw.payload as OnlineExamAttempt[],
              (item) => item?.id ?? '',
              600
            );
            changed = true;
          } else if (key === 'parentReceipts' && Array.isArray(raw.payload)) {
            nextSchedule.parentReceipts = mergeByKey(
              nextSchedule.parentReceipts ?? [],
              raw.payload as ParentReadReceipt[],
              (item) => item?.id ?? '',
              600
            );
            changed = true;
          } else if (key === 'showcaseItems' && Array.isArray(raw.payload)) {
            nextSchedule.showcaseItems = mergeByKey(
              nextSchedule.showcaseItems ?? [],
              raw.payload as ClassShowcaseItem[],
              (item) => item?.id ?? '',
              120
            );
            changed = true;
          } else if (key === 'longitudinalSnapshots' && Array.isArray(raw.payload)) {
            nextSchedule.longitudinalSnapshots = mergeByKey(
              nextSchedule.longitudinalSnapshots ?? [],
              raw.payload as LongitudinalYearSnapshot[],
              (item) => item?.academicYear ?? '',
              12
            );
            changed = true;
          } else if (key === 'recycleBin' && Array.isArray(raw.payload)) {
            nextSchedule.recycleBin = mergeByKey(
              nextSchedule.recycleBin ?? [],
              raw.payload as RecycleBinEntry[],
              (item) => item?.id ?? '',
              120
            );
            changed = true;
          } else if (key === 'catchUpCompletions' && Array.isArray(raw.payload)) {
            nextSchedule.catchUpCompletions = mergeByKey(
              nextSchedule.catchUpCompletions ?? [],
              raw.payload as CatchUpCompletion[],
              (item) => item?.key ?? '',
              500
            );
            changed = true;
          } else if (key === 'parentNotices' && Array.isArray(raw.payload)) {
            nextSchedule.parentNotices = mergeByKey(
              nextSchedule.parentNotices ?? [],
              raw.payload as ParentNotice[],
              (item) => item?.id ?? '',
              60
            );
            changed = true;
          } else if (key === 'esafetyPledges' && Array.isArray(raw.payload)) {
            nextSchedule.esafetyPledges = mergeByKey(
              nextSchedule.esafetyPledges ?? [],
              raw.payload as ESafetyPledgeRecord[],
              (item) => item?.id ?? '',
              800
            );
            changed = true;
          } else if (key === 'qaRecords' && Array.isArray(raw.payload)) {
            nextSchedule.qaRecords = mergeByKey(
              nextSchedule.qaRecords ?? [],
              raw.payload as SubjectLeaderQaRecord[],
              (item) => item?.id ?? '',
              160
            );
            changed = true;
          } else if (key === 'voiceNotes' && Array.isArray(raw.payload)) {
            const voiceTombstones = this.getTombstoneKeysFor('voiceNotes');
            const filteredLegacy = (raw.payload as VoiceNoteEntry[]).filter(
              (vn) => vn?.id && !voiceTombstones.has(vn.id)
            );
            nextSchedule.voiceNotes = mergeByKey(
              nextSchedule.voiceNotes ?? [],
              filteredLegacy,
              (item) => item?.id ?? '',
              40
            );
            changed = true;
          } else if (key === 'sendPassports' && raw.payload && typeof raw.payload === 'object') {
            nextSchedule.sendPassports = {
              ...(nextSchedule.sendPassports ?? {}),
              ...(raw.payload as Record<string, SendProvisionPassport>),
            };
            changed = true;
          } else if (key === 'typingProgress' && raw.payload && typeof raw.payload === 'object') {
            const incoming = raw.payload as Record<string, PupilTypingProgress>;
            const mergedTyping: Record<string, PupilTypingProgress> = {
              ...(nextSchedule.typingProgress ?? {}),
            };
            for (const [code, rec] of Object.entries(incoming)) {
              const prev = mergedTyping[code];
              if (!prev || (rec.updatedAt ?? '') >= (prev.updatedAt ?? '')) {
                mergedTyping[code] = rec;
              }
            }
            nextSchedule.typingProgress = mergedTyping;
            changed = true;
          } else if (key === 'itHelpdeskTickets' && Array.isArray(raw.payload)) {
            nextSchedule.itHelpdeskTickets = mergeByKey(
              nextSchedule.itHelpdeskTickets ?? [],
              raw.payload as ItHelpdeskTicket[],
              (item) => item?.id ?? '',
              250
            );
            changed = true;
          } else if (key === 'labAssetInventory' && Array.isArray(raw.payload)) {
            nextSchedule.labAssetInventory = mergeByKey(
              nextSchedule.labAssetInventory ?? [],
              raw.payload as LabAssetItem[],
              (item) => item?.id ?? '',
              200
            );
            changed = true;
          } else if (key === 'rolloverHistory' && Array.isArray(raw.payload)) {
            nextSchedule.rolloverHistory = mergeByKey(
              nextSchedule.rolloverHistory ?? [],
              raw.payload as RolloverAuditRecord[],
              (item) => item?.id ?? '',
              30
            );
            changed = true;
          } else if (key === 'governorBriefings' && Array.isArray(raw.payload)) {
            nextSchedule.governorBriefings = mergeByKey(
              nextSchedule.governorBriefings ?? [],
              raw.payload as GovernorBriefingRecord[],
              (item) => item?.id ?? '',
              30
            );
            changed = true;
          } else if (key === 'showcaseCritiques' && Array.isArray(raw.payload)) {
            nextSchedule.showcaseCritiques = mergeByKey(
              nextSchedule.showcaseCritiques ?? [],
              raw.payload as ShowcasePeerCritique[],
              (item) => item?.id ?? '',
              400
            );
            changed = true;
          } else if (key === 'ukcisRecords' && Array.isArray(raw.payload)) {
            nextSchedule.ukcisRecords = mergeByKey(
              nextSchedule.ukcisRecords ?? [],
              raw.payload as UkcisStrandRecord[],
              (item) => item?.id ?? '',
              80
            );
            changed = true;
          } else if (key === 'staffCpdLogs' && Array.isArray(raw.payload)) {
            nextSchedule.staffCpdLogs = mergeByKey(
              nextSchedule.staffCpdLogs ?? [],
              raw.payload as StaffCpdRecord[],
              (item) => item?.id ?? '',
              250
            );
            changed = true;
          } else if (key === 'edtechGovernanceRegister' && Array.isArray(raw.payload)) {
            nextSchedule.edtechGovernanceRegister = mergeByKey(
              nextSchedule.edtechGovernanceRegister ?? [],
              raw.payload as EdTechGovernanceEntry[],
              (item) => item?.id ?? '',
              120
            );
            changed = true;
          } else if (key === 'digitalLeaders' && Array.isArray(raw.payload)) {
            nextSchedule.digitalLeaders = mergeByKey(
              nextSchedule.digitalLeaders ?? [],
              raw.payload as DigitalLeaderRecord[],
              (item) => item?.id ?? '',
              200
            );
            changed = true;
          } else if (key === 'bebrasProgress' && raw.payload && typeof raw.payload === 'object') {
            const incoming = raw.payload as Record<string, PupilBebrasProgress>;
            const mergedBebras: Record<string, PupilBebrasProgress> = {
              ...(nextSchedule.bebrasProgress ?? {}),
            };
            for (const [code, rec] of Object.entries(incoming)) {
              const prev = mergedBebras[code];
              if (!prev || (rec.updatedAt ?? '') >= (prev.updatedAt ?? '')) {
                mergedBebras[code] = rec;
              }
            }
            nextSchedule.bebrasProgress = mergedBebras;
            changed = true;
          } else if (key === 'crossCurricularMaps' && raw.payload && typeof raw.payload === 'object') {
            nextSchedule.crossCurricularMaps = {
              ...(nextSchedule.crossCurricularMaps ?? {}),
              ...(raw.payload as Record<string, UnitCrossCurricularMap>),
            };
            changed = true;
          }
        });
        if (changed) {
          this.saveLocalOnly({
            ...current,
            settings: { ...current.settings, schedule: nextSchedule },
          });
          this.setSyncStatus({
            connected: true,
            syncing: false,
            lastSyncedAt: new Date().toISOString(),
            error: null,
          });
        }
      },
        (error) => {
          try {
            handleFirestoreError(error, OperationType.LIST, extPath);
          } catch {
            // Graceful local fallback
          }
        }
      );
      this.scopedCloudUnsubs.push(unsubExt);
    };

    if (isPrimaryWorkspaceOwner) {
      bindClassScopedListeners(null, 'super_admin');
    } else {
      const selfStaffRef = doc(firestoreDb, 'schools', uid, 'staffMembers', user.uid);
      const unsubSelfStaff = onSnapshot(
        selfStaffRef,
        (snap) => {
          if (generation !== this.attachGeneration) return;
          const staffData = snap.exists()
            ? (snap.data() as { role?: string; assignedClasses?: string[] })
            : null;
          const scope = resolveStaffScopeFromDoc(staffData);
          bindClassScopedListeners(scope.scopedClasses, scope.staffRole);
        },
        () => {
          if (generation !== this.attachGeneration) return;
          const scope = resolveStaffScopeFromDoc(null);
          bindClassScopedListeners(scope.scopedClasses, scope.staffRole);
        }
      );
      this.cloudUnsubs.push(unsubSelfStaff);
    }

    const schoolPath = `schools/${uid}`;
    const unsubSchool = onSnapshot(
      doc(firestoreDb, 'schools', uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as {
            teacherPin?: string;
            schedule?: ScheduleSettings;
            teacherProfile?: TeacherProfile;
          };
          const current = this.load();
          let changed = false;
          const nextSettings = { ...current.settings };
          if (
            data.teacherPin &&
            data.teacherPin !== CLOUD_REDACTED_PIN &&
            data.teacherPin !== current.settings.teacherPin
          ) {
            nextSettings.teacherPin = data.teacherPin;
            changed = true;
          }
          if (data.schedule && typeof data.schedule === 'object') {
            // Skip overwriting while a local burst or offline schedule mutation is still pending flush
            if (
              this.scheduleCloudFlushTimer === null &&
              this.scheduleCloudWriteInFlight === 0 &&
              this.dirtyScheduleKeys.size === 0
            ) {
              nextSettings.schedule = mergeScheduleFromCloud(
                createDefaultScheduleSettings(),
                current.settings.schedule,
                data.schedule
              );
              this.lastSyncedScheduleSnapshot = this.sanitiseScheduleForCloudDoc(nextSettings.schedule);
              changed = true;
            }
          }
          if (data.teacherProfile && typeof data.teacherProfile === 'object') {
            nextSettings.teacherProfile = {
              ...createDefaultTeacherProfile(),
              ...data.teacherProfile,
            };
            changed = true;
          }
          if (changed) {
            this.saveLocalOnly({ ...current, settings: nextSettings });
          }
        }
        this.setSyncStatus({ syncing: false, lastSyncedAt: new Date().toISOString() });
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, schoolPath);
        } catch {
          // Graceful local fallback
        }
      }
    );
    this.cloudUnsubs.push(unsubSchool);
  }

  private sanitiseScheduleForCloudDoc(schedule: ScheduleSettings): Record<string, unknown> {
    return sanitiseScheduleForCloudDoc(schedule);
  }

  private async ensureSchoolWorkspaceDoc(uid: string): Promise<void> {
    const ref = doc(firestoreDb, 'schools', uid);
    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        const local = this.load();
        const tp = sanitiseTeacherProfile(local.settings.teacherProfile);
        await setDoc(ref, {
          ownerUid: uid,
          schoolName: tp.schoolName || 'Newton International School West Bay',
          teacherName: tp.displayName || 'Mr. Mohammed Omar',
          teacherPin: CLOUD_REDACTED_PIN,
          schedule: this.sanitiseScheduleForCloudDoc(local.settings.schedule),
          teacherProfile: deepStripUndefinedValue(tp),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.WRITE, `schools/${uid}`);
      } catch {
        // Silent local fallback
      }
    }
  }

  private isBrowserOffline(): boolean {
    return typeof navigator !== 'undefined' && navigator.onLine === false;
  }

  public getPendingDirtySyncCount(): number {
    return (
      this.dirtySubcollectionOps.size +
      this.dirtyDeletes.size +
      this.dirtyScheduleKeys.size
    );
  }

  public async flushDirtyOfflineChanges(): Promise<{
    flushedDocs: number;
    flushedDeletes: number;
    flushedScheduleKeys: number;
  }> {
    const uid = this.schoolUid();
    if (!this.isCloudActive() || !uid || this.isBrowserOffline()) {
      return { flushedDocs: 0, flushedDeletes: 0, flushedScheduleKeys: 0 };
    }
    let flushedDocs = 0;
    let flushedDeletes = 0;
    let flushedScheduleKeys = 0;

    const pendingOps = Array.from(this.dirtySubcollectionOps.entries());
    for (const [opKey, op] of pendingOps) {
      this.dirtySubcollectionOps.delete(opKey);
      await this.upsertDoc(op.subName, op.rawId, op.fullPayload, op.updateFields);
      if (!this.dirtySubcollectionOps.has(opKey)) {
        flushedDocs += 1;
      }
    }

    const pendingDeletes = Array.from(this.dirtyDeletes.entries());
    for (const [delKey, del] of pendingDeletes) {
      this.dirtyDeletes.delete(delKey);
      await this.removeDoc(del.subName, del.rawId);
      if (!this.dirtyDeletes.has(delKey)) {
        flushedDeletes += 1;
      }
    }

    if (this.dirtyScheduleKeys.size > 0) {
      const keysToFlush = Array.from(this.dirtyScheduleKeys);
      const ok = await this.flushDirtyScheduleFields(uid, keysToFlush);
      if (ok) {
        flushedScheduleKeys = keysToFlush.length;
      }
    }

    return { flushedDocs, flushedDeletes, flushedScheduleKeys };
  }

  private async upsertDoc(
    subName: string,
    rawId: string,
    fullPayload: Record<string, unknown>,
    updateFields: Record<string, unknown>
  ): Promise<void> {
    const dirtyKey = `${subName}::${rawId}`;
    this.dirtyDeletes.delete(dirtyKey);
    if (!this.isCloudActive() || this.isBrowserOffline()) {
      this.dirtySubcollectionOps.set(dirtyKey, { subName, rawId, fullPayload, updateFields });
      return;
    }
    const uid = this.schoolUid();
    if (!uid) {
      this.dirtySubcollectionOps.set(dirtyKey, { subName, rawId, fullPayload, updateFields });
      return;
    }
    const docId = toFirestoreId(rawId);
    const path = `schools/${uid}/${subName}/${docId}`;
    const ref = doc(firestoreDb, `schools/${uid}/${subName}`, docId);
    try {
      if (this.knownCloudDocPaths.has(path)) {
        try {
          await updateDoc(ref, {
            ...stripUndefined(updateFields),
            updatedAt: serverTimestamp(),
          });
          this.dirtySubcollectionOps.delete(dirtyKey);
          this.setSyncStatus({ lastSyncedAt: new Date().toISOString(), error: null });
          return;
        } catch (updateErr) {
          const code = (updateErr as { code?: string })?.code ?? '';
          if (code !== 'not-found') throw updateErr;
          this.knownCloudDocPaths.delete(path);
        }
      }
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          ...stripUndefined(updateFields),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          ...stripUndefined(fullPayload),
          ownerUid: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      this.knownCloudDocPaths.add(path);
      this.dirtySubcollectionOps.delete(dirtyKey);
      this.setSyncStatus({ lastSyncedAt: new Date().toISOString(), error: null });
    } catch (error) {
      this.dirtySubcollectionOps.set(dirtyKey, { subName, rawId, fullPayload, updateFields });
      this.setSyncStatus({ error: 'Last cloud sync write failed; saved locally.' });
      try {
        handleFirestoreError(error, OperationType.WRITE, path);
      } catch {
        // Never crash classroom workflow
      }
    }
  }

  private async removeDoc(subName: string, rawId: string): Promise<void> {
    this.recordDeletionTombstone(subName, rawId);
    const dirtyKey = `${subName}::${rawId}`;
    this.dirtySubcollectionOps.delete(dirtyKey);
    if (!this.isCloudActive() || this.isBrowserOffline()) {
      this.dirtyDeletes.set(dirtyKey, { subName, rawId });
      return;
    }
    const uid = this.schoolUid();
    if (!uid) {
      this.dirtyDeletes.set(dirtyKey, { subName, rawId });
      return;
    }
    const docId = toFirestoreId(rawId);
    const path = `schools/${uid}/${subName}/${docId}`;
    this.knownCloudDocPaths.delete(path);
    try {
      await deleteDoc(doc(firestoreDb, `schools/${uid}/${subName}`, docId));
      this.dirtyDeletes.delete(dirtyKey);
      this.setSyncStatus({ lastSyncedAt: new Date().toISOString(), error: null });
    } catch (error) {
      this.dirtyDeletes.set(dirtyKey, { subName, rawId });
      try {
        handleFirestoreError(error, OperationType.DELETE, path);
      } catch {
        // Ignore gracefully
      }
    }
  }

  private canWriteSchoolExtendedSendPassports(): boolean {
    if (!this.activeScopedClassesKey) {
      return this.currentUser?.email?.trim().toLowerCase() === 'mind.format2@gmail.com';
    }
    const role = this.activeScopedClassesKey.split('::')[0];
    return role === 'super_admin' || role === 'admin';
  }

  private syncExtendedScheduleDoc(
    docKey:
      | 'teacherTimetables'
      | 'arcadeHouseClaimsByDay'
      | 'pupilActivityLogs'
      | 'agentActionLogs'
      | 'homeworkAssignments'
      | 'publishedOnlineExams'
      | 'onlineExamAttempts'
      | 'parentReceipts'
      | 'showcaseItems'
      | 'longitudinalSnapshots'
      | 'recycleBin'
      | 'catchUpCompletions'
      | 'parentNotices'
      | 'esafetyPledges'
      | 'qaRecords'
      | 'voiceNotes'
      | 'sendPassports'
      | 'typingProgress'
      | 'itHelpdeskTickets'
      | 'labAssetInventory'
      | 'rolloverHistory'
      | 'governorBriefings'
      | 'showcaseCritiques'
      | 'ukcisRecords'
      | 'staffCpdLogs'
      | 'edtechGovernanceRegister'
      | 'digitalLeaders'
      | 'bebrasProgress'
      | 'crossCurricularMaps',
    payload: unknown
  ): void {
    void this.upsertDoc(
      'schoolExtendedDocs',
      docKey,
      { docKey, payload },
      { docKey, payload }
    );
  }

  public async connectGoogleCloudSync(): Promise<{ ok: boolean; message: string }> {
    try {
      const user = await signInTeacherWithGoogle();
      if (!user.emailVerified) {
        return { ok: false, message: 'Please use a verified Google account.' };
      }
      const idToken = await user.getIdToken();
      const cleanedEmail = (user.email || '').trim().toLowerCase();
      const matchedStaff = this.findStaffByEmail(cleanedEmail);
      const roleHint: TeacherRole =
        cleanedEmail === 'mind.format2@gmail.com'
          ? 'super_admin'
          : matchedStaff?.role ?? 'teacher';
      const sessionRes = await apiClient
        .exchangeFirebaseSession({ idToken, role: roleHint })
        .catch(() => null);
      if (sessionRes && !sessionRes.ok) {
        await signOutTeacherGoogle().catch(() => {});
        return {
          ok: false,
          message:
            sessionRes.error || 'This Google account is not authorised for this school workspace.',
        };
      }
      const workspaceUid =
        sessionRes?.data?.schoolWorkspaceId ||
        (cleanedEmail === 'mind.format2@gmail.com' ? user.uid : this.schoolUid() || user.uid);
      this.setSchoolWorkspaceUid(workspaceUid, true);
      if (workspaceUid === user.uid || cleanedEmail === 'mind.format2@gmail.com') {
        await this.ensureSchoolWorkspaceDoc(workspaceUid);
      }
      return {
        ok: true,
        message: `Signed in as ${user.email}.`,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled.';
      return { ok: false, message: msg };
    }
  }

  public async disconnectGoogleCloudSync(): Promise<void> {
    this.detachCloudListeners();
    await signOutTeacherGoogle();
  }

  public async syncLocalSnapshotToCloud(): Promise<{ ok: boolean; message: string }> {
    const uid = this.schoolUid();
    if (!uid || !this.currentUser?.emailVerified) {
      return { ok: false, message: 'Sign in with Google first to sync your school data to the cloud.' };
    }
    this.setSyncStatus({ syncing: true, error: null });
    const db = this.load();
    await this.ensureSchoolWorkspaceDoc(uid);

    try {
      const tp = sanitiseTeacherProfile(db.settings.teacherProfile);
      await updateDoc(doc(firestoreDb, 'schools', uid), {
        schoolName: tp.schoolName,
        teacherName: tp.displayName,
        teacherPin: CLOUD_REDACTED_PIN,
        schedule: this.sanitiseScheduleForCloudDoc(db.settings.schedule),
        teacherProfile: deepStripUndefinedValue(tp),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      this.setSyncStatus({ error: 'Workspace settings sync failed; saved locally.' });
      try {
        handleFirestoreError(error, OperationType.WRITE, `schools/${uid}`);
      } catch {
        // Never crash classroom workflow
      }
    }

    type UpsertEntry = {
      subName: string;
      rawId: string;
      fullPayload: Record<string, unknown>;
      updateFields: Record<string, unknown>;
    };
    const entries: UpsertEntry[] = [];

    for (const s of db.students) {
      const cleanProfile = s.profile ? sanitiseStudentProfile(s.profile) : undefined;
      entries.push({
        subName: 'students',
        rawId: s.code,
        fullPayload: {
          ...s,
          ...(cleanProfile ? { profile: cleanProfile } : {}),
          ...(s.supportFlags ? { supportFlags: s.supportFlags } : {}),
        },
        updateFields: {
          firstName: s.firstName,
          lastName: s.lastName,
          displayName: s.displayName,
          className: s.className,
          yearGroup: s.yearGroup,
          ...(s.admissionNumber !== undefined ? { admissionNumber: s.admissionNumber } : {}),
          ...(s.upn !== undefined ? { upn: s.upn } : {}),
          active: s.active,
          ...(cleanProfile ? { profile: cleanProfile } : {}),
          ...(s.supportFlags ? { supportFlags: s.supportFlags } : {}),
        },
      });
    }
    for (const u of db.units) {
      entries.push({
        subName: 'units',
        rawId: u.id,
        fullPayload: { ...u },
        updateFields: {
          yearGroup: u.yearGroup,
          term: u.term,
          unitNumber: u.unitNumber,
          strand: u.strand,
          softwareTool: u.softwareTool,
          title: u.title,
          wordWall: u.wordWall,
          isArchived: u.isArchived,
        },
      });
    }
    for (const l of db.lessons) {
      entries.push({
        subName: 'lessons',
        rawId: l.id,
        fullPayload: { ...l },
        updateFields: {
          unitId: l.unitId,
          lessonNumber: l.lessonNumber,
          title: l.title,
          learningObjective: l.learningObjective,
          objectives: l.objectives,
          gameType: l.gameType,
          gameData: l.gameData,
          visualPreview: l.visualPreview,
          exceedingChallenge: l.exceedingChallenge,
          quickTip: l.quickTip,
          homePack: l.homePack,
          teachingAids: l.teachingAids,
        },
      });
    }
    for (const cs of db.classStates) {
      entries.push({
        subName: 'classStates',
        rawId: cs.className,
        fullPayload: { ...cs },
        updateFields: {
          className: cs.className,
          yearGroup: cs.yearGroup,
          activeUnitId: cs.activeUnitId,
          activeLessonId: cs.activeLessonId,
        },
      });
    }
    for (const a of db.assessments) {
      const { updatedAt: _u, ...rest } = a;
      entries.push({
        subName: 'assessments',
        rawId: a.id,
        fullPayload: rest,
        updateFields: {
          currentRating: a.currentRating,
          verifiedGreen: a.verifiedGreen,
          needsHelp: a.needsHelp,
          absent: a.absent,
          reflection: a.reflection,
        },
      });
    }
    for (const g of db.gameScores) {
      const { updatedAt: _u, ...rest } = g;
      entries.push({
        subName: 'gameScores',
        rawId: g.id,
        fullPayload: rest,
        updateFields: {
          bestScorePct: g.bestScorePct,
          attempts: g.attempts,
          exceedingComplete: g.exceedingComplete,
        },
      });
    }
    for (const sp of db.sprintScores) {
      const { updatedAt: _u, ...rest } = sp;
      entries.push({
        subName: 'sprintScores',
        rawId: sp.id,
        fullPayload: rest,
        updateFields: {
          displayName: sp.displayName,
          bestSprintScore: sp.bestSprintScore,
          bestStreak: sp.bestStreak,
          attempts: sp.attempts,
        },
      });
    }
    const studentClassByCode = new Map(db.students.map((s) => [s.code, s.className]));
    for (const n of db.teacherNotes) {
      const { updatedAt: _u, ...rest } = n;
      const resolvedClassName = n.className || studentClassByCode.get(n.studentCode);
      const payload = resolvedClassName ? { ...rest, className: resolvedClassName } : rest;
      entries.push({
        subName: 'teacherNotes',
        rawId: n.id,
        fullPayload: payload,
        updateFields: {
          note: n.note,
          practicalLevel: n.practicalLevel ?? null,
          ...(resolvedClassName ? { className: resolvedClassName } : {}),
        },
      });
    }
    for (const aid of db.assignedAids) {
      entries.push({
        subName: 'assignedAids',
        rawId: aid.id,
        fullPayload: { ...aid },
        updateFields: {
          teacherNote: aid.teacherNote,
          openedByPupil: Boolean(aid.openedByPupil),
        },
      });
    }
    for (const sub of db.settings.schedule.pupilSubmissions ?? []) {
      entries.push({
        subName: 'pupilSubmissions',
        rawId: sub.id,
        fullPayload: { ...sub },
        updateFields: {
          verifiedByTeacher: Boolean(sub.verifiedByTeacher),
          teacherStarAwarded: Boolean(sub.teacherStarAwarded),
          teacherFeedbackSent: Boolean(sub.teacherFeedbackSent),
        },
      });
    }
    for (const beh of db.settings.schedule.behaviourRecords ?? []) {
      entries.push({
        subName: 'behaviourRecords',
        rawId: beh.id,
        fullPayload: { ...beh },
        updateFields: {
          ...(beh.parentNotifiedAt ? { parentNotifiedAt: beh.parentNotifiedAt } : {}),
          ...(beh.parentChannel ? { parentChannel: beh.parentChannel } : {}),
          comment: beh.comment,
        },
      });
    }
    for (const fb of db.settings.schedule.lessonFeedback ?? []) {
      const { createdAt: fbCreatedAt, ...fbRest } = fb;
      entries.push({
        subName: 'lessonFeedback',
        rawId: fb.id,
        fullPayload: { ...fbRest, feedbackCreatedAt: fbCreatedAt },
        updateFields: {
          ...(fb.acknowledgedByPupilAt ? { acknowledgedByPupilAt: fb.acknowledgedByPupilAt } : {}),
          ...(fb.pupilResponseNote ? { pupilResponseNote: fb.pupilResponseNote } : {}),
          ...(fb.pupilImprovedAt ? { pupilImprovedAt: fb.pupilImprovedAt } : {}),
          www: fb.www,
          ebi: fb.ebi,
        },
      });
    }
    for (const obs of db.settings.schedule.labObservations ?? []) {
      entries.push({
        subName: 'labObservations',
        rawId: obs.id,
        fullPayload: { ...obs },
        updateFields: {
          tag: obs.tag,
          note: obs.note,
        },
      });
    }
    for (const bug of db.settings.schedule.bugJournalEntries ?? []) {
      const resolvedClass =
        bug.className ||
        db.students.find((s) => s.code === bug.studentCode)?.className ||
        undefined;
      entries.push({
        subName: 'bugJournalEntries',
        rawId: bug.id,
        fullPayload: { ...bug, ...(resolvedClass ? { className: resolvedClass } : {}) },
        updateFields: {
          ...(bug.fixedAt ? { fixedAt: bug.fixedAt } : {}),
          ...(resolvedClass ? { className: resolvedClass } : {}),
        },
      });
    }
    for (const alert of db.settings.schedule.safeguardingAlerts ?? []) {
      const { createdAt: alertCreatedAt, ...alertRest } = alert;
      entries.push({
        subName: 'safeguardingAlerts',
        rawId: alert.id,
        fullPayload: { ...alertRest, alertCreatedAt },
        updateFields: {
          ...(alert.reviewedByDslAt ? { reviewedByDslAt: alert.reviewedByDslAt } : {}),
          ...(alert.dslNote ? { dslNote: alert.dslNote } : {}),
        },
      });
    }
    for (const staff of db.settings.schedule.staffAccounts ?? []) {
      const payload = this.sanitiseStaffForFirestore(staff);
      const docId = staff.uid || staff.id;
      entries.push({
        subName: 'staffMembers',
        rawId: docId,
        fullPayload: payload,
        updateFields: payload,
      });
    }
    for (const exam of db.settings.schedule.savedExams ?? []) {
      const { createdAt: recordCreatedAt, ...examRest } = exam;
      entries.push({
        subName: 'exams',
        rawId: exam.id,
        fullPayload: { ...examRest, recordCreatedAt },
        updateFields: { ...examRest, recordCreatedAt },
      });
    }
    for (const plan of db.settings.schedule.actionPlans ?? []) {
      const { createdAt: recordCreatedAt, updatedAt: _planUpd, ...planRest } = plan;
      entries.push({
        subName: 'actionPlans',
        rawId: plan.id,
        fullPayload: { ...planRest, recordCreatedAt },
        updateFields: { ...planRest, recordCreatedAt },
      });
    }
    for (const drv of db.settings.schedule.driveSavedFiles ?? []) {
      entries.push({
        subName: 'driveFiles',
        rawId: drv.id,
        fullPayload: { ...drv },
        updateFields: { ...drv },
      });
    }
    for (const [studentCode, gState] of Object.entries(db.settings.schedule.pupilGamification ?? {})) {
      entries.push({
        subName: 'pupilGamification',
        rawId: studentCode,
        fullPayload: { studentCode, state: gState },
        updateFields: { studentCode, state: gState },
      });
    }
    // Wave B: teacherTimetables are synced per teacher via schools/{uid}/teacherTimetables/{teacherId}
    // rather than legacy schoolExtendedDocs/teacherTimetables to prevent multi-teacher overwrite races.
    if (db.settings.schedule.arcadeHouseClaimsByDay) {
      entries.push({
        subName: 'schoolExtendedDocs',
        rawId: 'arcadeHouseClaimsByDay',
        fullPayload: { docKey: 'arcadeHouseClaimsByDay', payload: db.settings.schedule.arcadeHouseClaimsByDay },
        updateFields: { docKey: 'arcadeHouseClaimsByDay', payload: db.settings.schedule.arcadeHouseClaimsByDay },
      });
    }
    if ((db.settings.schedule.pupilActivityLogs ?? []).length > 0) {
      entries.push({
        subName: 'schoolExtendedDocs',
        rawId: 'pupilActivityLogs',
        fullPayload: { docKey: 'pupilActivityLogs', payload: db.settings.schedule.pupilActivityLogs },
        updateFields: { docKey: 'pupilActivityLogs', payload: db.settings.schedule.pupilActivityLogs },
      });
    }
    if ((db.settings.schedule.agentActionLogs ?? []).length > 0) {
      entries.push({
        subName: 'schoolExtendedDocs',
        rawId: 'agentActionLogs',
        fullPayload: { docKey: 'agentActionLogs', payload: db.settings.schedule.agentActionLogs },
        updateFields: { docKey: 'agentActionLogs', payload: db.settings.schedule.agentActionLogs },
      });
    }
    if (
      this.canWriteSchoolExtendedSendPassports() &&
      db.settings.schedule.sendPassports &&
      Object.keys(db.settings.schedule.sendPassports).length > 0
    ) {
      entries.push({
        subName: 'schoolExtendedDocs',
        rawId: 'sendPassports',
        fullPayload: { docKey: 'sendPassports', payload: db.settings.schedule.sendPassports },
        updateFields: { docKey: 'sendPassports', payload: db.settings.schedule.sendPassports },
      });
    }
    if (db.settings.schedule.typingProgress && Object.keys(db.settings.schedule.typingProgress).length > 0) {
      entries.push({
        subName: 'schoolExtendedDocs',
        rawId: 'typingProgress',
        fullPayload: { docKey: 'typingProgress', payload: db.settings.schedule.typingProgress },
        updateFields: { docKey: 'typingProgress', payload: db.settings.schedule.typingProgress },
      });
    }
    if (db.settings.schedule.bebrasProgress && Object.keys(db.settings.schedule.bebrasProgress).length > 0) {
      entries.push({
        subName: 'schoolExtendedDocs',
        rawId: 'bebrasProgress',
        fullPayload: { docKey: 'bebrasProgress', payload: db.settings.schedule.bebrasProgress },
        updateFields: { docKey: 'bebrasProgress', payload: db.settings.schedule.bebrasProgress },
      });
    }
    if (db.settings.schedule.crossCurricularMaps && Object.keys(db.settings.schedule.crossCurricularMaps).length > 0) {
      entries.push({
        subName: 'schoolExtendedDocs',
        rawId: 'crossCurricularMaps',
        fullPayload: { docKey: 'crossCurricularMaps', payload: db.settings.schedule.crossCurricularMaps },
        updateFields: { docKey: 'crossCurricularMaps', payload: db.settings.schedule.crossCurricularMaps },
      });
    }
    // Per-note voice notes subcollection (prevents 1 MiB overflow on schoolExtendedDocs/voiceNotes)
    for (const vn of (db.settings.schedule.voiceNotes ?? []).slice(0, 40)) {
      const { createdAt: recordedAt, ...rest } = vn;
      const cloudNote = {
        ...rest,
        recordedAt,
      };
      entries.push({
        subName: 'voiceNotes',
        rawId: vn.id,
        fullPayload: cloudNote,
        updateFields: {
          label: vn.label,
          ...(vn.driveUrl !== undefined ? { driveUrl: vn.driveUrl } : {}),
          ...(vn.driveFileId !== undefined ? { driveFileId: vn.driveFileId } : {}),
          ...(vn.driveFolderName !== undefined ? { driveFolderName: vn.driveFolderName } : {}),
        },
      });
    }

    const extraExtendedListKeys: Array<
      | 'homeworkAssignments'
      | 'publishedOnlineExams'
      | 'onlineExamAttempts'
      | 'parentReceipts'
      | 'showcaseItems'
      | 'longitudinalSnapshots'
      | 'recycleBin'
      | 'catchUpCompletions'
      | 'parentNotices'
      | 'esafetyPledges'
      | 'qaRecords'
      | 'itHelpdeskTickets'
      | 'labAssetInventory'
      | 'rolloverHistory'
      | 'governorBriefings'
      | 'showcaseCritiques'
      | 'ukcisRecords'
      | 'staffCpdLogs'
      | 'edtechGovernanceRegister'
      | 'digitalLeaders'
    > = [
      'homeworkAssignments',
      'publishedOnlineExams',
      'onlineExamAttempts',
      'parentReceipts',
      'showcaseItems',
      'longitudinalSnapshots',
      'recycleBin',
      'catchUpCompletions',
      'parentNotices',
      'esafetyPledges',
      'qaRecords',
      'itHelpdeskTickets',
      'labAssetInventory',
      'rolloverHistory',
      'governorBriefings',
      'showcaseCritiques',
      'ukcisRecords',
      'staffCpdLogs',
      'edtechGovernanceRegister',
      'digitalLeaders',
    ];
    for (const extKey of extraExtendedListKeys) {
      const list = db.settings.schedule[extKey];
      if (Array.isArray(list) && list.length > 0) {
        entries.push({
          subName: 'schoolExtendedDocs',
          rawId: extKey,
          fullPayload: { docKey: extKey, payload: list },
          updateFields: { docKey: extKey, payload: list },
        });
      }
    }

    // Commit in bounded chunks of <= 400 operations using merge:true (zero N+1 pre-flight getDoc reads)
    const BATCH_LIMIT = 400;
    for (let i = 0; i < entries.length; i += BATCH_LIMIT) {
      const chunk = entries.slice(i, i + BATCH_LIMIT);
      try {
        const batch = writeBatch(firestoreDb);
        chunk.forEach((item) => {
          const ref = doc(firestoreDb, `schools/${uid}/${item.subName}`, toFirestoreId(item.rawId));
          batch.set(
            ref,
            {
              ...stripUndefined(item.fullPayload),
              ownerUid: uid,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
        });
        await batch.commit();
      } catch {
        // Fallback to individual upserts if any single doc in the chunk had a rule/network conflict
        for (const item of chunk) {
          await this.upsertDoc(item.subName, item.rawId, item.fullPayload, item.updateFields);
        }
      }
    }

    this.setSyncStatus({ syncing: false, lastSyncedAt: new Date().toISOString(), error: null });
    return {
      ok: true,
      message: `Synced ${db.units.length} units, ${db.lessons.length} lessons, ${db.students.length} pupils, and ${db.assignedAids.length} assigned help aids to Firebase Cloud.`,
    };
  }

  // ===================== LOCAL STORAGE CORE =====================

  private load(): AfLDatabase {
    if (this.cache) return this.cache;
    const CLEAN_SLATE_KEY = 'computecheck_ks2_clean_slate_v3';
    try {
      const cleanSlateApplied = localStorage.getItem(CLEAN_SLATE_KEY) === '1';
      if (!cleanSlateApplied) {
        const fresh = createSeedDatabase();
        localStorage.setItem(CLEAN_SLATE_KEY, '1');
        this.saveLocalOnly(fresh);
        return fresh;
      }

      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as AfLDatabase;
        if (parsed && Array.isArray(parsed.students) && Array.isArray(parsed.units)) {
          let mutated = false;
          if (!parsed.settings || !parsed.settings.teacherPin) {
            parsed.settings = {
              teacherPin: '2361',
              schedule: createDefaultScheduleSettings(),
            };
            mutated = true;
          } else {
            if (parsed.settings.teacherPin === '1234') {
              parsed.settings.teacherPin = '2361';
              mutated = true;
            }
            if (!parsed.settings.schedule) {
              parsed.settings.schedule = createDefaultScheduleSettings();
              mutated = true;
            }
          }
          if (!Array.isArray(parsed.sprintScores)) {
            parsed.sprintScores = [];
            mutated = true;
          }
          if (!Array.isArray(parsed.assignedAids)) {
            parsed.assignedAids = [];
            mutated = true;
          }
          if (!Array.isArray(parsed.settings.schedule.teacherAwards)) {
            parsed.settings.schedule.teacherAwards = [];
            mutated = true;
          }

          // Guarantee the 4 built-in KS2 sample students exist with their exact canonical year groups
          const sampleByCode = new Map(SAMPLE_KS2_STUDENTS.map((s) => [s.code, s]));
          const existingCodes = new Set(parsed.students.map((s) => sanitiseLoginCode(s.code)));
          const missingSamples = SAMPLE_KS2_STUDENTS.filter((s) => !existingCodes.has(s.code));
          if (missingSamples.length > 0) {
            parsed.students = [...missingSamples.map((s) => ({ ...s })), ...parsed.students];
            mutated = true;
          }
          parsed.students = parsed.students.map((s) => {
            const canonical = sampleByCode.get(sanitiseLoginCode(s.code));
            if (!canonical) return s;
            if (
              s.yearGroup !== canonical.yearGroup ||
              s.firstName !== canonical.firstName ||
              s.lastName !== canonical.lastName ||
              s.displayName !== canonical.displayName ||
              s.active !== true
            ) {
              mutated = true;
              return {
                ...s,
                code: canonical.code,
                firstName: canonical.firstName,
                lastName: canonical.lastName,
                displayName: canonical.displayName,
                yearGroup: canonical.yearGroup,
                active: true,
              };
            }
            return s;
          });

          // Seamless non-destructive upgrade: merge Term 1 Units 1–2 (48 lessons) & schedule keys into existing saved databases
          const hasTerm1Units = parsed.units.some((u) => u.term === 'Term 1');
          if (!hasTerm1Units) {
            const existingUnitIds = new Set(parsed.units.map((u) => u.id));
            const existingLessonIds = new Set(parsed.lessons.map((l) => l.id));
            const addedUnits = TERM1_SEED_UNITS.filter((u) => !existingUnitIds.has(u.id)).map((u) => ({
              ...u,
              wordWall: [...u.wordWall],
            }));
            const addedLessons = TERM1_SEED_LESSONS.filter((l) => !existingLessonIds.has(l.id)).map(
              (l) => ({ ...l })
            );
            parsed.units = [...addedUnits, ...parsed.units];
            parsed.lessons = [...addedLessons, ...parsed.lessons];

            const term1Orders = buildDefaultWeeklyLessonOrder(parsed.units, parsed.lessons);
            const years: YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];
            const nextManual = { ...parsed.settings.schedule.manualUnlockedWeekByTerm };
            const nextOrders = { ...parsed.settings.schedule.weeklyLessonOrder };
            for (const yg of years) {
              const t1Key = getScheduleKey(yg, 'Term 1');
              if (nextManual[t1Key] === undefined) {
                nextManual[t1Key] = 1;
              }
              if (!nextOrders[t1Key] || nextOrders[t1Key].length === 0) {
                nextOrders[t1Key] = term1Orders[t1Key] ?? [];
              }
            }
            parsed.settings.schedule = {
              ...parsed.settings.schedule,
              manualUnlockedWeekByTerm: nextManual,
              weeklyLessonOrder: nextOrders,
            };
            mutated = true;
          }

          // Keep activeTerm aligned with live academic calendar when in calendar-auto mode
          if (parsed.settings.schedule.unlockMode === 'calendar-auto') {
            const effectiveTerm = getEffectiveTermContext(parsed.settings.schedule).currentTerm;
            if (parsed.settings.schedule.activeTerm !== effectiveTerm) {
              parsed.settings.schedule = {
                ...parsed.settings.schedule,
                activeTerm: effectiveTerm,
              };
              mutated = true;
            }
          }

          if (mutated) {
            this.saveLocalOnly(parsed);
            return parsed;
          }

          this.cache = parsed;
          return parsed;
        }
      }
    } catch {
      // Fallback cleanly to fresh Terms 1–3 seed
    }
    const seed = createSeedDatabase();
    this.saveLocalOnly(seed);
    return seed;
  }

  public getStorageQuotaWarning(): string | null {
    return this.persistence.getQuotaWarning();
  }

  public getPendingOfflineCount(): number {
    return this.persistence.getPendingOfflineCount();
  }

  public subscribeOfflineQueue(listener: () => void): () => void {
    return this.persistence.subscribeOfflineQueue(listener);
  }

  public clearOfflineQueue(): void {
    this.persistence.clearOfflineQueue();
  }

  public flushPendingLocalSave(): void {
    this.persistence.flush();
  }

  private saveLocalOnly(next: AfLDatabase): void {
    this.cache = next;
    this.listeners.forEach((listener) => listener());
    this.persistence.scheduleWrite(next, (pruned) => {
      this.cache = pruned;
    });
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getSnapshot(): AfLDatabase {
    return this.load();
  }

  public resetDemoData(): AfLDatabase {
    const fresh = createSeedDatabase();
    this.saveLocalOnly(fresh);
    if (this.isCloudActive()) {
      void this.syncLocalSnapshotToCloud();
    }
    return fresh;
  }

  // ===================== FULL JSON BACKUP EXPORT & RESTORE =====================

  public exportFullBackupJson(): string {
    const db = redactSecretsForLocalCache(this.load());
    return JSON.stringify(
      {
        schemaVersion: 3,
        exportedAt: new Date().toISOString(),
        school: 'Newton International School West Bay',
        data: db,
      },
      null,
      2
    );
  }

  public importFullBackupJson(raw: string): { ok: boolean; message: string } {
    try {
      const parsed = JSON.parse(raw) as { data?: AfLDatabase } & Partial<AfLDatabase>;
      const candidate = (parsed.data ?? parsed) as Partial<AfLDatabase>;
      if (
        !candidate ||
        !Array.isArray(candidate.students) ||
        !Array.isArray(candidate.units) ||
        !Array.isArray(candidate.lessons) ||
        !Array.isArray(candidate.classStates)
      ) {
        return {
          ok: false,
          message: 'Invalid backup file: expected MyComputing JSON containing students, units, lessons, and classStates.',
        };
      }
      const restored: AfLDatabase = {
        students: candidate.students,
        units: candidate.units,
        lessons: candidate.lessons,
        classStates: candidate.classStates,
        assessments: Array.isArray(candidate.assessments) ? candidate.assessments : [],
        gameScores: Array.isArray(candidate.gameScores) ? candidate.gameScores : [],
        sprintScores: Array.isArray(candidate.sprintScores) ? candidate.sprintScores : [],
        teacherNotes: Array.isArray(candidate.teacherNotes) ? candidate.teacherNotes : [],
        assignedAids: Array.isArray(candidate.assignedAids) ? candidate.assignedAids : [],
        settings: {
          teacherPin: candidate.settings?.teacherPin || '2361',
          schedule: candidate.settings?.schedule
            ? { ...createDefaultScheduleSettings(), ...candidate.settings.schedule }
            : createDefaultScheduleSettings(),
          teacherProfile: candidate.settings?.teacherProfile
            ? sanitiseTeacherProfile(candidate.settings.teacherProfile)
            : createDefaultTeacherProfile(),
        },
      };
      this.saveLocalOnly(restored);
      if (this.isCloudActive()) {
        void this.syncLocalSnapshotToCloud();
      }
      return {
        ok: true,
        message: `Restored ${restored.units.length} units, ${restored.lessons.length} lessons, and ${restored.students.length} pupils successfully.`,
      };
    } catch (err) {
      return {
        ok: false,
        message: `Could not read JSON backup: ${err instanceof Error ? err.message : 'Syntax error.'}`,
      };
    }
  }

  public recordGovernanceAuditEvent(params: {
    action: string;
    category: string;
    actorName: string;
    actorRole?: string;
    targetId?: string;
    detail?: string;
    beforeSummary?: string;
    afterSummary?: string;
  }): void {
    const uid = this.schoolUid();
    const actorUid = auth.currentUser?.uid;
    if (!this.isCloudActive() || !uid || !actorUid) return;
    const eventId = `gov_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const safeAction = params.action.trim().slice(0, 200) || 'Governance update';
    const safeCategory = params.category.trim().slice(0, 60) || 'governance';
    const safeActorName = params.actorName.trim().slice(0, 120) || 'Admin';
    const actorEmail = (auth.currentUser?.email || '').trim().toLowerCase();
    const matchedStaff = this.getStaffAccounts().find(
      (s) =>
        (s.uid && s.uid === actorUid) ||
        (actorEmail && s.email.trim().toLowerCase() === actorEmail)
    );
    const isPrimaryOwner = actorUid === uid || actorEmail === 'mind.format2@gmail.com';
    const rawRole = matchedStaff?.role ?? (isPrimaryOwner ? 'super_admin' : params.actorRole || 'teacher');
    const safeActorRole = rawRole.trim().slice(0, 40);
    const payload: Record<string, unknown> = {
      id: eventId,
      ownerUid: uid,
      actorUid,
      actorName: safeActorName,
      actorRole: safeActorRole,
      action: safeAction,
      category: safeCategory,
      timestamp: serverTimestamp(),
      clientTimestamp: new Date().toISOString(),
    };
    if (params.targetId) payload.targetId = params.targetId.slice(0, 120);
    if (params.detail) payload.detail = params.detail.slice(0, 600);
    if (params.beforeSummary) payload.beforeSummary = params.beforeSummary.slice(0, 240);
    if (params.afterSummary) payload.afterSummary = params.afterSummary.slice(0, 240);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.enqueueOfflineAuditEvent({ uid, eventId, payload });
      return;
    }
    void setDoc(doc(firestoreDb, 'schools', uid, 'governanceAuditLogs', eventId), payload).catch(
      () => {
        this.enqueueOfflineAuditEvent({ uid, eventId, payload });
      }
    );
  }

  public async fetchGovernanceAuditLogs(maxEntries = 100): Promise<GovernanceAuditLogEntry[]> {
    const uid = this.schoolUid();
    if (!this.isCloudActive() || !uid || !auth.currentUser) {
      return [];
    }
    const safeLimit = Math.min(200, Math.max(1, Math.floor(maxEntries)));
    const q = query(
      collection(firestoreDb, 'schools', uid, 'governanceAuditLogs'),
      orderBy('timestamp', 'desc'),
      limit(safeLimit)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const data = docSnap.data() as Record<string, unknown>;
      const rawTs = data.timestamp as { toDate?: () => Date } | undefined;
      const isoFromServer =
        rawTs && typeof rawTs.toDate === 'function' ? rawTs.toDate().toISOString() : '';
      return {
        id: typeof data.id === 'string' && data.id ? data.id : docSnap.id,
        actorUid: typeof data.actorUid === 'string' ? data.actorUid : '',
        actorName: typeof data.actorName === 'string' ? data.actorName : 'Admin',
        actorRole: typeof data.actorRole === 'string' ? data.actorRole : 'teacher',
        action: typeof data.action === 'string' ? data.action : 'Governance update',
        category: typeof data.category === 'string' ? data.category : 'governance',
        timestamp:
          isoFromServer ||
          (typeof data.clientTimestamp === 'string' ? data.clientTimestamp : ''),
        clientTimestamp:
          typeof data.clientTimestamp === 'string' ? data.clientTimestamp : undefined,
        targetId: typeof data.targetId === 'string' ? data.targetId : undefined,
        detail: typeof data.detail === 'string' ? data.detail : undefined,
        beforeSummary: typeof data.beforeSummary === 'string' ? data.beforeSummary : undefined,
        afterSummary: typeof data.afterSummary === 'string' ? data.afterSummary : undefined,
      };
    });
  }

  private static readonly OFFLINE_AUDIT_QUEUE_KEY = 'mycomputing_offline_audit_queue_v1';
  private static readonly OFFLINE_AUDIT_QUEUE_MAX = 100;

  private readOfflineAuditQueue(): Array<{
    uid: string;
    eventId: string;
    payload: Record<string, unknown>;
  }> {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(AfLDataService.OFFLINE_AUDIT_QUEUE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private writeOfflineAuditQueue(
    items: Array<{ uid: string; eventId: string; payload: Record<string, unknown> }>
  ): void {
    if (typeof window === 'undefined') return;
    try {
      if (items.length === 0) {
        window.localStorage.removeItem(AfLDataService.OFFLINE_AUDIT_QUEUE_KEY);
      } else {
        window.localStorage.setItem(
          AfLDataService.OFFLINE_AUDIT_QUEUE_KEY,
          JSON.stringify(items.slice(-AfLDataService.OFFLINE_AUDIT_QUEUE_MAX))
        );
      }
    } catch {
      // Ignore storage quota failures
    }
  }

  private enqueueOfflineAuditEvent(entry: {
    uid: string;
    eventId: string;
    payload: Record<string, unknown>;
  }): void {
    // Strip FieldValue sentinel before JSON serialisation
    const serialisable: Record<string, unknown> = { ...entry.payload };
    delete serialisable.timestamp;
    const queue = this.readOfflineAuditQueue();
    if (queue.some((item) => item.eventId === entry.eventId)) return;
    queue.push({ uid: entry.uid, eventId: entry.eventId, payload: serialisable });
    this.writeOfflineAuditQueue(queue);
  }

  private async flushOfflineAuditQueue(): Promise<void> {
    if (!this.isCloudActive() || !auth.currentUser) return;
    const queue = this.readOfflineAuditQueue();
    if (queue.length === 0) return;
    const remaining: typeof queue = [];
    for (const item of queue) {
      try {
        await setDoc(doc(firestoreDb, 'schools', item.uid, 'governanceAuditLogs', item.eventId), {
          ...item.payload,
          timestamp: serverTimestamp(),
        });
      } catch {
        remaining.push(item);
      }
    }
    this.writeOfflineAuditQueue(remaining);
  }

  public updateTeacherPin(newPin: string, actorName = 'Admin'): void {
    const db = this.load();
    const cleaned = newPin.trim();
    if (!cleaned) return;
    this.saveLocalOnly({
      ...db,
      settings: { ...db.settings, teacherPin: cleaned },
    });
    const uid = this.schoolUid();
    if (this.isCloudActive() && uid) {
      void updateDoc(doc(firestoreDb, 'schools', uid), {
        teacherPin: CLOUD_REDACTED_PIN,
        updatedAt: serverTimestamp(),
      })
        .then(() => {
          this.setSyncStatus({ lastSyncedAt: new Date().toISOString(), error: null });
        })
        .catch((error) => {
          this.setSyncStatus({ error: 'PIN cloud sync failed; saved locally.' });
          try {
            handleFirestoreError(error, OperationType.WRITE, `schools/${uid}`);
          } catch {
            // Never crash classroom workflow
          }
        });
    }
    this.syncPinsToServer();
    this.recordGovernanceAuditEvent({
      action: 'Updated Admin PIN',
      category: 'security',
      actorName,
      actorRole: 'admin',
      detail: 'Server-managed PIN hash rotated.',
    });
  }

  public syncPinsToServer(): void {
    if (typeof window === 'undefined') return;
    const db = this.load();
    const staffDirectory = (db.settings.schedule.staffAccounts ?? []).map((s) => ({
      id: s.id,
      email: s.email,
      role: s.role,
      active: s.active,
      assignedClasses: s.assignedClasses ?? [],
      ...(s.quickPin ? { quickPin: s.quickPin } : {}),
      ...(s.isPrimarySuperAdmin ? { isPrimarySuperAdmin: true } : {}),
    }));
    const rawAdminPin = (db.settings.teacherPin || '').trim();
    const adminPin = /^[0-9]{4,8}$/.test(rawAdminPin) ? rawAdminPin : undefined;
    void apiClient
      .syncServerPins({
        ...(adminPin ? { adminPin } : {}),
        coverPin: db.settings.schedule.coverPin,
        sltPin: db.settings.schedule.sltPin,
        primarySchoolUid: this.schoolUid() || undefined,
        staffDirectory,
      })
      .catch(() => {
        // Non-fatal in offline/static mode
      });
  }

  public authenticatePupil(rawCode: string): Student | null {
    const db = this.load();
    const code = sanitiseLoginCode(rawCode);
    // Built-in KS2 preview/demo codes (S301-S601) always resolve canonically to their exact year group
    // so S301 never fails login and S401 never maps to a Year 3 profile due to stale cache/roster rows.
    const demoCanonical = SAMPLE_KS2_STUDENTS.find((s) => sanitiseLoginCode(s.code) === code);
    if (demoCanonical) {
      const existingDemo = db.students.find((s) => sanitiseLoginCode(s.code) === code);
      return this.upsertAuthenticatedPupil({
        ...(existingDemo ?? {}),
        ...demoCanonical,
        active: true,
      });
    }

    const existingMatch = db.students.find((s) => sanitiseLoginCode(s.code) === code);
    if (existingMatch) {
      return existingMatch.active ? existingMatch : null;
    }
    return null;
  }

  public authenticateTeacher(pin: string): boolean {
    const db = this.load();
    const cleaned = pin
      .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
      .replace(/\s+/g, '')
      .trim();
    const stored = (db.settings.teacherPin || '').trim();
    if (!stored || stored === 'server-managed') {
      return cleaned === '2361';
    }
    return cleaned === stored;
  }

  // ===================== WEEKLY CALENDAR, REORDERING & RESOURCE LINKS =====================

  private async flushDirtyScheduleFields(activeUid: string, keys: string[]): Promise<boolean> {
    if (keys.length === 0) return true;
    const latestSchedule = this.load().settings.schedule;
    const sanitised = this.sanitiseScheduleForCloudDoc(latestSchedule);
    const patch: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    for (const key of keys) {
      if (Object.prototype.hasOwnProperty.call(sanitised, key)) {
        patch[`schedule.${key}`] = sanitised[key];
      } else {
        patch[`schedule.${key}`] = deleteField();
      }
    }
    this.scheduleCloudWriteInFlight += 1;
    try {
      const ref = doc(firestoreDb, 'schools', activeUid);
      try {
        await updateDoc(ref, patch);
      } catch (error) {
        const code = (error as { code?: string })?.code ?? '';
        if (code === 'not-found') {
          await this.ensureSchoolWorkspaceDoc(activeUid);
          await updateDoc(ref, patch);
        } else {
          throw error;
        }
      }
      for (const k of keys) {
        this.dirtyScheduleKeys.delete(k);
      }
      this.lastSyncedScheduleSnapshot = sanitised;
      this.persistence.clearOfflineQueue();
      this.setSyncStatus({ lastSyncedAt: new Date().toISOString(), error: null });
      return true;
    } catch (error) {
      for (const k of keys) {
        this.dirtyScheduleKeys.add(k);
      }
      this.setSyncStatus({ error: 'Schedule cloud sync failed; saved locally.' });
      try {
        handleFirestoreError(error, OperationType.WRITE, `schools/${activeUid}`);
      } catch {
        // Never crash classroom workflow
      }
      return false;
    } finally {
      this.scheduleCloudWriteInFlight = Math.max(0, this.scheduleCloudWriteInFlight - 1);
    }
  }

  private persistSchedule(nextSchedule: ScheduleSettings): void {
    const db = this.load();
    const prevSanitised =
      this.lastSyncedScheduleSnapshot ?? this.sanitiseScheduleForCloudDoc(db.settings.schedule);
    const nextSanitised = this.sanitiseScheduleForCloudDoc(nextSchedule);
    const allKeys = new Set([
      ...Object.keys(prevSanitised),
      ...Object.keys(nextSanitised),
    ]);
    for (const k of allKeys) {
      const prevVal = prevSanitised[k];
      const nextVal = nextSanitised[k];
      if (prevVal !== nextVal) {
        try {
          if (JSON.stringify(prevVal) !== JSON.stringify(nextVal)) {
            this.dirtyScheduleKeys.add(k);
          }
        } catch {
          this.dirtyScheduleKeys.add(k);
        }
      }
    }

    this.saveLocalOnly({
      ...db,
      settings: { ...db.settings, schedule: nextSchedule },
    });
    const uid = this.schoolUid();
    if (this.isCloudActive() && uid && !this.isBrowserOffline() && this.dirtyScheduleKeys.size > 0) {
      // Coalesce burst mutations into a single field-level dot-notation updateDoc
      // so concurrent teachers editing separate schedule keys never overwrite each other.
      if (this.scheduleCloudFlushTimer !== null) {
        clearTimeout(this.scheduleCloudFlushTimer);
      }
      this.scheduleCloudFlushTimer = setTimeout(() => {
        this.scheduleCloudFlushTimer = null;
        const activeUid = this.schoolUid();
        if (!this.isCloudActive() || !activeUid || this.isBrowserOffline()) return;
        const keysToFlush = Array.from(this.dirtyScheduleKeys);
        if (keysToFlush.length === 0) return;
        void this.flushDirtyScheduleFields(activeUid, keysToFlush);
      }, 120);
    }
  }

  public updateScheduleSettings(patch: Partial<ScheduleSettings>): void {
    const db = this.load();
    const unifiedPatch: Partial<ScheduleSettings> = { ...patch };

    // Unify Classroom Focus Light & Projector Focus Signal, and ensure every pushed signal carries an auto-expiry
    if (patch.classroomFocusLight !== undefined && patch.pushedFocusSignal === undefined) {
      unifiedPatch.pushedFocusSignal = null;
    } else if (patch.pushedFocusSignal) {
      const mode = patch.pushedFocusSignal.mode;
      const expiresAt =
        patch.pushedFocusSignal.expiresAt ??
        computeFocusSignalExpiry(db.settings.schedule.schoolBellSchedule);
      unifiedPatch.pushedFocusSignal = {
        ...patch.pushedFocusSignal,
        expiresAt,
        allowAtHome: Boolean(patch.pushedFocusSignal.allowAtHome),
      };
      if (patch.classroomFocusLight === undefined) {
        unifiedPatch.classroomFocusLight =
          mode === 'eyes-front' || mode === 'save-logoff' ? 'red' : 'amber';
      }
    }

    const nextSchedule: ScheduleSettings = {
      ...db.settings.schedule,
      ...unifiedPatch,
    };
    this.persistSchedule(nextSchedule);
    if (patch.coverPin !== undefined || patch.sltPin !== undefined || patch.staffAccounts !== undefined) {
      this.syncPinsToServer();
    }
  }

  public pushFocusSignal(params: {
    mode: PushedFocusSignal['mode'];
    className?: string;
    allowAtHome?: boolean;
    expiresAt?: string;
  }): PushedFocusSignal {
    const db = this.load();
    const now = new Date();
    const signal: PushedFocusSignal = {
      mode: params.mode,
      ...(params.className ? { className: params.className } : {}),
      pushedAt: now.toISOString(),
      expiresAt:
        params.expiresAt ?? computeFocusSignalExpiry(db.settings.schedule.schoolBellSchedule, now),
      allowAtHome: Boolean(params.allowAtHome),
    };
    this.updateScheduleSettings({
      pushedFocusSignal: signal,
      classroomFocusLight:
        params.mode === 'eyes-front' || params.mode === 'save-logoff' ? 'red' : 'amber',
    });
    if (typeof window !== 'undefined') {
      void apiClient
        .broadcastClassroomSignal({
          mode: signal.mode,
          className: signal.className,
          pushedAt: signal.pushedAt,
          expiresAt: signal.expiresAt,
          allowAtHome: signal.allowAtHome,
        })
        .catch(() => null);
    }
    return signal;
  }

  public clearFocusSignal(): void {
    this.updateScheduleSettings({
      pushedFocusSignal: null,
      classroomFocusLight: 'green',
    });
    if (typeof window !== 'undefined') {
      void apiClient
        .broadcastClassroomSignal({
          mode: 'clear',
          pushedAt: new Date().toISOString(),
        })
        .catch(() => null);
    }
  }

  public sendLivePupilNudge(
    studentCode: string,
    message: string,
    cooldownMap: Readonly<Record<string, number>> = {}
  ): SendPupilNudgeResult {
    const nowMs = Date.now();
    const db = this.load();
    const mergedCooldowns: Record<string, number> = { ...cooldownMap };
    const persistedNudges = db.settings.schedule.livePupilNudges ?? {};
    for (const [code, entry] of Object.entries(persistedNudges)) {
      if (typeof entry?.sentAtMs === 'number') {
        mergedCooldowns[code] = Math.max(mergedCooldowns[code] ?? 0, entry.sentAtMs);
      }
    }
    const result = computePupilNudge(mergedCooldowns, studentCode, message, nowMs);
    if (!result.sent || !result.notification) return result;
    this.updateScheduleSettings({
      livePupilNudges: {
        ...persistedNudges,
        [studentCode]: result.notification,
      },
    });
    return result;
  }

  public awardLivePupilStarXp(
    studentCode: string,
    reason = 'Brilliant Computing effort!',
    lastAwardedAtByStudent: Readonly<Record<string, number>> = {}
  ): AwardPupilStarXpResult {
    const nowMs = Date.now();
    const db = this.load();
    const mergedCooldowns: Record<string, number> = { ...lastAwardedAtByStudent };
    const persistedAwards = db.settings.schedule.liveStarAwards ?? {};
    for (const [code, entry] of Object.entries(persistedAwards)) {
      if (typeof entry?.awardedAtMs === 'number') {
        mergedCooldowns[code] = Math.max(mergedCooldowns[code] ?? 0, entry.awardedAtMs);
      }
    }
    const prevGam = this.getPupilGamification(studentCode);
    const currentXp = prevGam.activityXpBonus ?? 0;
    const result = computeStarAwardXp(
      {
        xpByStudent: { [studentCode]: currentXp },
        lastAwardedAtByStudent: mergedCooldowns,
      },
      studentCode,
      reason,
      nowMs
    );
    if (!result.awarded || !result.notification) return result;

    this.savePupilGamification(studentCode, {
      ...prevGam,
      activityXpBonus: result.newTotalXp,
      recentRewards: [
        {
          id: result.notification.id,
          label: `Teacher Star Award (+${result.notification.xpDelta} XP) — ${result.notification.reason}`,
          coins: 0,
          gems: 0,
          xp: result.notification.xpDelta,
          createdAt: new Date(nowMs).toISOString(),
        },
        ...(prevGam.recentRewards ?? []),
      ].slice(0, 16),
    });

    const latestDb = this.load();
    this.updateScheduleSettings({
      liveStarAwards: {
        ...(latestDb.settings.schedule.liveStarAwards ?? {}),
        [studentCode]: result.notification,
      },
    });
    return result;
  }

  public clearAllPupilSilentHandsForStudent(studentCode: string): void {
    const db = this.load();
    const now = new Date().toISOString();
    const touched: Assessment[] = [];
    const nextAssessments = db.assessments.map((a) => {
      if (a.studentCode === studentCode && a.needsHelp) {
        const next = { ...a, needsHelp: false, updatedAt: now };
        touched.push(next);
        return next;
      }
      return a;
    });
    if (touched.length === 0) return;
    this.saveLocalOnly({ ...db, assessments: nextAssessments });
    touched.forEach((a) => {
      const { updatedAt: _u, ...rest } = a;
      void this.upsertDoc('assessments', a.id, rest, { needsHelp: false });
    });
  }

  public setLiveSpotlightLock(lock: SpotlightLockState): void {
    const db = this.load();
    this.updateScheduleSettings({
      liveSpotlightLocks: {
        ...(db.settings.schedule.liveSpotlightLocks ?? {}),
        [lock.className]: lock,
      },
    });
  }

  public clearLiveSpotlightLock(className: string): void {
    const db = this.load();
    const existing = db.settings.schedule.liveSpotlightLocks;
    if (!existing || !(className in existing)) return;
    const next = { ...existing };
    delete next[className];
    this.updateScheduleSettings({
      liveSpotlightLocks: next,
    });
  }

  public updateVirtualClassroom(
    updater: (current: VirtualClassroomSession | null) => VirtualClassroomSession | null
  ): void {
    const db = this.load();
    const current = db.settings.schedule.virtualClassroom ?? null;
    const nextSession = updater(current);
    this.persistSchedule({
      ...db.settings.schedule,
      virtualClassroom: nextSession,
    });
  }

  public submitVirtualPollResponse(student: Student, optionIndex: number): void {
    this.updateVirtualClassroom((current) => {
      if (!current || !current.livePoll || current.livePoll.closed) return current;
      const now = new Date().toISOString();
      return {
        ...current,
        updatedAt: now,
        livePoll: {
          ...current.livePoll,
          responses: {
            ...current.livePoll.responses,
            [student.code]: {
              optionIndex,
              answeredAt: now,
              displayName: student.displayName,
            },
          },
        },
      };
    });
  }

  public setVirtualPupilStatus(
    student: Student,
    status: 'ready' | 'working' | 'needs-hint'
  ): void {
    this.updateVirtualClassroom((current) => {
      if (!current || !current.active) return current;
      const now = new Date().toISOString();
      return {
        ...current,
        updatedAt: now,
        pupilStatuses: {
          ...current.pupilStatuses,
          [student.code]: {
            studentCode: student.code,
            displayName: student.displayName,
            className: student.className,
            status,
            updatedAt: now,
          },
        },
      };
    });
  }

  public setLabPcFault(pcNumber: number, fault: Omit<LabPcFault, 'pcNumber' | 'reportedAt'> | null): void {
    const db = this.load();
    const nextFaults = { ...(db.settings.schedule.labPcFaults ?? {}) };
    const key = String(pcNumber);
    if (!fault) {
      delete nextFaults[key];
    } else {
      nextFaults[key] = {
        pcNumber,
        issue: fault.issue.trim().slice(0, 120),
        notes: fault.notes?.trim().slice(0, 200),
        reportedAt: new Date().toISOString(),
      };
    }
    this.persistSchedule({
      ...db.settings.schedule,
      labPcFaults: nextFaults,
    });
    this.logPlatformActivity({
      actorRole: 'teacher',
      actorName: 'Computing Teacher',
      category: 'teacher',
      action: fault ? `Flagged PC ${String(pcNumber).padStart(2, '0')} hardware fault` : `Cleared PC ${String(pcNumber).padStart(2, '0')} hardware fault`,
      detail: fault?.issue,
    });
  }

  public updateStudentSupportFlags(studentCode: string, flags: PupilSupportFlags): void {
    const db = this.load();
    const target = db.students.find((s) => s.code === studentCode);
    if (!target) return;
    const cleaned: PupilSupportFlags = {
      send: Boolean(flags.send),
      eal: Boolean(flags.eal),
      greaterDepth: Boolean(flags.greaterDepth),
      privateNote: flags.privateNote?.trim().slice(0, 180) || '',
    };
    const nextStudents = db.students.map((s) =>
      s.code === studentCode ? { ...s, supportFlags: cleaned } : s
    );
    this.saveLocalOnly({ ...db, students: nextStudents });
    const updatedStudent = { ...target, supportFlags: cleaned };
    void this.upsertDoc('students', studentCode, updatedStudent, {
      firstName: target.firstName,
      lastName: target.lastName,
      displayName: target.displayName,
      className: target.className,
      yearGroup: target.yearGroup,
      active: target.active,
      supportFlags: cleaned,
    });
  }

  public saveCustomTeacherQuestion(
    lessonId: string,
    q: Omit<CustomTeacherQuestion, 'id' | 'lessonId' | 'createdAt'>
  ): void {
    const db = this.load();
    const map = { ...(db.settings.schedule.customQuestionsByLesson ?? {}) };
    const list = [...(map[lessonId] ?? [])];
    const nextItem: CustomTeacherQuestion = {
      id: `cq_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      lessonId,
      prompt: q.prompt.trim().slice(0, 260),
      options: q.options.map((o) => o.trim().slice(0, 140)).filter(Boolean).slice(0, 4),
      correctIndex: Math.max(0, Math.min(q.correctIndex, Math.max(0, q.options.length - 1))),
      bloomLevel: q.bloomLevel,
      misconceptionTag: q.misconceptionTag?.trim().slice(0, 120),
      active: q.active,
      createdAt: new Date().toISOString(),
    };
    map[lessonId] = [nextItem, ...list].slice(0, 25);
    this.persistSchedule({
      ...db.settings.schedule,
      customQuestionsByLesson: map,
    });
    this.logPlatformActivity({
      actorRole: 'teacher',
      actorName: 'Computing Teacher',
      category: 'teacher',
      action: 'Added custom question to Question Bank',
      detail: `${lessonId} · ${nextItem.bloomLevel}`,
    });
  }

  public toggleCustomTeacherQuestion(lessonId: string, questionId: string): void {
    const db = this.load();
    const map = { ...(db.settings.schedule.customQuestionsByLesson ?? {}) };
    const list = map[lessonId];
    if (!list) return;
    map[lessonId] = list.map((q) => (q.id === questionId ? { ...q, active: !q.active } : q));
    this.persistSchedule({
      ...db.settings.schedule,
      customQuestionsByLesson: map,
    });
  }

  public appendPupilEvidenceSnapshot(
    studentCode: string,
    snapshot: Omit<PupilEvidenceSnapshot, 'id' | 'savedAt'>
  ): void {
    const db = this.load();
    const student = db.students.find((s) => s.code === studentCode);
    if (!student) return;
    const currentProfile = sanitiseStudentProfile(student.profile);
    const nextSnap: PupilEvidenceSnapshot = {
      ...snapshot,
      id: `ev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      savedAt: new Date().toISOString(),
    };
    this.updateStudentProfile(studentCode, {
      ...currentProfile,
      evidencePortfolio: [nextSnap, ...(currentProfile.evidencePortfolio ?? [])].slice(0, 20),
    });
  }

  public updatePlenaryRace(
    updater: (current: LivePlenaryRace | null) => LivePlenaryRace | null
  ): void {
    const db = this.load();
    const nextRace = updater(db.settings.schedule.plenaryRace ?? null);
    this.persistSchedule({
      ...db.settings.schedule,
      plenaryRace: nextRace,
    });
  }

  public recordPlenaryRaceAnswer(
    student: Student,
    isCorrect: boolean,
    questionIdx?: number
  ): void {
    const currentRace = this.load().settings.schedule.plenaryRace;
    if (!currentRace || !currentRace.active) return;
    const qIdx = typeof questionIdx === 'number' ? questionIdx : currentRace.currentQuestionIdx;
    const rewardKey = `plenary_race_${currentRace.id}_q${qIdx}`;
    const gam = this.getPupilGamification(student.code);
    if ((gam.claimedActivityKeys ?? []).includes(rewardKey)) {
      return;
    }

    this.updatePlenaryRace((curr) => {
      if (!curr || !curr.active) return curr;
      const house: SchoolHouseId = resolveStudentHouse(student.profile?.houseTeam, student.code);
      const points = isCorrect ? 10 : 2;
      const prevStudent = curr.answeredByStudent[student.code];
      const baseScores: Record<SchoolHouseId, number> = {
        Bell: curr.houseScores?.Bell ?? 0,
        Wright: curr.houseScores?.Wright ?? 0,
        Edison: curr.houseScores?.Edison ?? 0,
        Curie: curr.houseScores?.Curie ?? 0,
      };
      return {
        ...curr,
        houseScores: {
          ...baseScores,
          [house]: baseScores[house] + points,
        },
        answeredByStudent: {
          ...curr.answeredByStudent,
          [student.code]: {
            score: (prevStudent?.score ?? 0) + points,
            house,
          },
        },
      };
    });

    this.awardActivityReward(student.code, {
      activityKey: rewardKey,
      label: isCorrect ? 'Plenary House Race — Correct Answer' : 'Plenary House Race — Great Effort',
      coins: isCorrect ? 8 : 3,
      gems: 0,
      xpBonus: isCorrect ? 10 : 4,
    });
  }

  public runEndOfYearRollover(): { promoted: number; archivedY6: number } {
    // Capture a multi-year longitudinal snapshot BEFORE promoting cohorts
    this.captureLongitudinalSnapshot();
    const db = this.load();
    let promoted = 0;
    let archivedY6 = 0;

    const nextYearMap: Record<YearGroup, YearGroup | null> = {
      'Year 3': 'Year 4',
      'Year 4': 'Year 5',
      'Year 5': 'Year 6',
      'Year 6': null,
    };

    const changedStudents: Student[] = [];
    const nextStudents = db.students.map((s) => {
      if (!s.active || SAMPLE_KS2_STUDENTS.some((smp) => smp.code === s.code)) return s;
      const nextYear = nextYearMap[s.yearGroup];
      if (!nextYear) {
        archivedY6 += 1;
        const archived = { ...s, active: false };
        changedStudents.push(archived);
        return archived;
      }
      promoted += 1;
      const nextClassNum = nextYear.replace('Year ', '');
      const suffix = s.className.replace(/^\d+/, '') || 'A';
      const updated: Student = {
        ...s,
        yearGroup: nextYear,
        className: `${nextClassNum}${suffix}`,
      };
      changedStudents.push(updated);
      return updated;
    });

    this.saveLocalOnly({ ...db, students: nextStudents });
    // Clear stale seating plans and forced focus lessons after cohort promotion
    this.persistSchedule({
      ...db.settings.schedule,
      labSeatingPlans: {},
      forcedLessonsByClass: {},
    });
    if (this.isCloudActive() && changedStudents.length > 0) {
      for (const s of changedStudents) {
        const cleanProfile = s.profile ? sanitiseStudentProfile(s.profile) : undefined;
        void this.upsertDoc(
          'students',
          s.code,
          {
            ...s,
            ...(cleanProfile ? { profile: cleanProfile } : {}),
            ...(s.supportFlags ? { supportFlags: s.supportFlags } : {}),
          },
          {
            firstName: s.firstName,
            lastName: s.lastName,
            displayName: s.displayName,
            className: s.className,
            yearGroup: s.yearGroup,
            active: s.active,
            ...(cleanProfile ? { profile: cleanProfile } : {}),
            ...(s.supportFlags ? { supportFlags: s.supportFlags } : {}),
          }
        );
      }
    }
    this.logPlatformActivity({
      actorRole: 'teacher',
      actorName: 'Computing Teacher',
      category: 'teacher',
      action: 'Executed End-of-Year Rollover',
      detail: `Promoted ${promoted} pupils (Y3→Y6); archived ${archivedY6} graduating Year 6 pupils.`,
    });
    return { promoted, archivedY6 };
  }

  public setManualUnlockedWeek(yearGroup: YearGroup, term: TermId, weekNumber: number): void {
    const db = this.load();
    const key = getScheduleKey(yearGroup, term);
    const clamped = Math.max(1, Math.min(12, Math.round(weekNumber)));
    const nextSchedule: ScheduleSettings = {
      ...db.settings.schedule,
      manualUnlockedWeekByTerm: {
        ...db.settings.schedule.manualUnlockedWeekByTerm,
        [key]: clamped,
      },
    };
    this.persistSchedule(nextSchedule);
  }

  public setWeekOverride(
    yearGroup: YearGroup,
    weekId: string,
    mode: 'unlocked' | 'locked' | null
  ): void {
    const db = this.load();
    const key = getWeekOverrideKey(yearGroup, weekId);
    const nextOverrides = { ...db.settings.schedule.weekOverrides };
    if (mode === null) {
      delete nextOverrides[key];
    } else {
      nextOverrides[key] = mode;
    }
    this.persistSchedule({
      ...db.settings.schedule,
      weekOverrides: nextOverrides,
    });
  }

  public reorderTermLessons(yearGroup: YearGroup, term: TermId, orderedLessonIds: string[]): void {
    const db = this.load();
    const key = getScheduleKey(yearGroup, term);
    this.persistSchedule({
      ...db.settings.schedule,
      weeklyLessonOrder: {
        ...db.settings.schedule.weeklyLessonOrder,
        [key]: orderedLessonIds,
      },
    });
  }

  public resetTermLessonOrder(yearGroup: YearGroup, term: TermId): void {
    const db = this.load();
    const key = getScheduleKey(yearGroup, term);
    const termUnits = db.units
      .filter((u) => !u.isArchived && u.yearGroup === yearGroup && u.term === term)
      .sort((a, b) => (a.unitNumber ?? 0) - (b.unitNumber ?? 0));
    const orderedIds: string[] = [];
    for (const u of termUnits) {
      const uLessons = db.lessons
        .filter((l) => l.unitId === u.id)
        .sort((a, b) => a.lessonNumber - b.lessonNumber);
      orderedIds.push(...uLessons.map((l) => l.id));
    }
    this.reorderTermLessons(yearGroup, term, orderedIds);
  }

  public saveShortTermPlanOverride(
    lessonId: string,
    patch: ShortTermPlanOverride
  ): void {
    const db = this.load();
    const existing = db.settings.schedule.shortTermPlans ?? {};
    const currentLessonPlan = existing[lessonId] ?? {};
    const merged: ShortTermPlanOverride = {
      ...currentLessonPlan,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    this.persistSchedule({
      ...db.settings.schedule,
      shortTermPlans: {
        ...existing,
        [lessonId]: merged,
      },
    });
  }

  public resetShortTermPlanOverride(lessonId: string): void {
    const db = this.load();
    const existing = { ...(db.settings.schedule.shortTermPlans ?? {}) };
    if (!(lessonId in existing)) return;
    delete existing[lessonId];
    this.persistSchedule({
      ...db.settings.schedule,
      shortTermPlans: existing,
    });
  }

  public saveLongTermPlan(config: LongTermPlanConfig, updatedBy?: string): void {
    const db = this.load();
    const next: LongTermPlanConfig = {
      ...config,
      updatedAt: new Date().toISOString(),
      updatedBy: updatedBy ?? config.updatedBy ?? 'Teacher',
    };
    this.persistSchedule({
      ...db.settings.schedule,
      longTermPlan: next,
    });
  }

  public saveLongTermPlanUnitOverride(
    unitId: string,
    patch: Partial<LongTermPlanUnitOverride>,
    baseConfig: LongTermPlanConfig,
    updatedBy?: string
  ): void {
    const db = this.load();
    const current = db.settings.schedule.longTermPlan ?? baseConfig;
    const prevUnit = current.unitOverrides?.[unitId];
    const nextUnit: LongTermPlanUnitOverride = {
      ...(prevUnit ?? { unitId }),
      ...patch,
      unitId,
      updatedAt: new Date().toISOString(),
    };
    this.persistSchedule({
      ...db.settings.schedule,
      longTermPlan: {
        ...current,
        unitOverrides: {
          ...(current.unitOverrides ?? {}),
          [unitId]: nextUnit,
        },
        updatedAt: new Date().toISOString(),
        updatedBy: updatedBy ?? current.updatedBy ?? 'Teacher',
      },
    });
  }

  public resetLongTermPlan(): void {
    const db = this.load();
    const nextSchedule = { ...db.settings.schedule };
    delete nextSchedule.longTermPlan;
    this.persistSchedule(nextSchedule);
  }

  public saveMediumTermPlanOverride(
    unitId: string,
    patch: Partial<MediumTermPlanOverride>,
    updatedBy?: string
  ): void {
    const db = this.load();
    const existing = db.settings.schedule.mediumTermPlans ?? {};
    const prev = existing[unitId] ?? { unitId };
    const merged: MediumTermPlanOverride = {
      ...prev,
      ...patch,
      unitId,
      updatedAt: new Date().toISOString(),
      updatedBy: updatedBy ?? patch.updatedBy ?? prev.updatedBy ?? 'Teacher',
    };
    this.persistSchedule({
      ...db.settings.schedule,
      mediumTermPlans: {
        ...existing,
        [unitId]: merged,
      },
    });
  }

  public resetMediumTermPlanOverride(unitId: string): void {
    const db = this.load();
    const existing = { ...(db.settings.schedule.mediumTermPlans ?? {}) };
    if (!(unitId in existing)) return;
    delete existing[unitId];
    this.persistSchedule({
      ...db.settings.schedule,
      mediumTermPlans: existing,
    });
  }

  private patchScheduleMapEntry(
    field: 'termMarkOverrides' | 'termAchievementOverrides' | 'termEffortOverrides',
    key: string,
    value: number | string | null
  ): void {
    const db = this.load();
    const nextMap = { ...((db.settings.schedule[field] ?? {}) as Record<string, number | string>) };
    if (value === null) {
      delete nextMap[key];
    } else {
      nextMap[key] = value;
    }
    const nextSchedule: ScheduleSettings = {
      ...db.settings.schedule,
      [field]: nextMap,
    };
    this.saveLocalOnly({
      ...db,
      settings: { ...db.settings, schedule: nextSchedule },
    });

    const uid = this.schoolUid();
    if (this.isCloudActive() && uid) {
      void updateDoc(
        doc(firestoreDb, 'schools', uid),
        new FieldPath('schedule', field, key),
        value === null ? deleteField() : value,
        'updatedAt',
        serverTimestamp()
      ).catch(() => {
        // Fallback when root doc or nested map has not yet been initialized
        this.persistSchedule(nextSchedule);
      });
    }
  }

  public savePupilTermMark(
    studentCode: string,
    term: TermId,
    mark: number | null,
    actorName = 'Teacher'
  ): void {
    const db = this.load();
    const key = `${studentCode}::${term}`;
    const prev = db.settings.schedule.termMarkOverrides?.[key] ?? null;
    const clamped =
      mark === null || Number.isNaN(mark)
        ? null
        : Math.max(0, Math.min(25, Math.round(mark * 2) / 2));
    this.patchScheduleMapEntry('termMarkOverrides', key, clamped);
    this.logPlatformActivity({
      actorRole: 'teacher',
      actorName,
      category: 'teacher',
      action: 'Updated term mark (/25)',
      detail: `${studentCode} (${term}): ${prev ?? 'auto'} → ${clamped ?? 'auto'}`,
    });
    this.recordGovernanceAuditEvent({
      action: 'Updated term mark (/25)',
      category: 'grading',
      actorName,
      actorRole: 'teacher',
      targetId: key,
      beforeSummary: String(prev ?? 'auto'),
      afterSummary: String(clamped ?? 'auto'),
      detail: `${studentCode} (${term}): ${prev ?? 'auto'} → ${clamped ?? 'auto'}`,
    });
  }

  public savePupilTermAchievement(
    studentCode: string,
    term: TermId,
    grade: SchoolAchievementCode | null,
    actorName = 'Teacher'
  ): void {
    const db = this.load();
    const key = `${studentCode}::${term}`;
    const prev = db.settings.schedule.termAchievementOverrides?.[key] ?? null;
    const next = !grade || grade === 'Unassessed' ? null : grade;
    this.patchScheduleMapEntry('termAchievementOverrides', key, next);
    this.logPlatformActivity({
      actorRole: 'teacher',
      actorName,
      category: 'teacher',
      action: 'Updated achievement grade (M–D)',
      detail: `${studentCode} (${term}): ${prev ?? 'auto'} → ${next ?? 'auto'}`,
    });
    this.recordGovernanceAuditEvent({
      action: 'Updated achievement grade (M–D)',
      category: 'grading',
      actorName,
      actorRole: 'teacher',
      targetId: key,
      beforeSummary: String(prev ?? 'auto'),
      afterSummary: String(next ?? 'auto'),
      detail: `${studentCode} (${term}): ${prev ?? 'auto'} → ${next ?? 'auto'}`,
    });
  }

  public savePupilTermEffort(
    studentCode: string,
    term: TermId,
    effort: SchoolEffortCode | null,
    actorName = 'Teacher'
  ): void {
    const db = this.load();
    const key = `${studentCode}::${term}`;
    const prev = db.settings.schedule.termEffortOverrides?.[key] ?? null;
    this.patchScheduleMapEntry('termEffortOverrides', key, effort);
    this.logPlatformActivity({
      actorRole: 'teacher',
      actorName,
      category: 'teacher',
      action: 'Updated effort grade (1–5)',
      detail: `${studentCode} (${term}): ${prev ?? 'auto'} → ${effort ?? 'auto'}`,
    });
    this.recordGovernanceAuditEvent({
      action: 'Updated effort grade (1–5)',
      category: 'grading',
      actorName,
      actorRole: 'teacher',
      targetId: key,
      beforeSummary: String(prev ?? 'auto'),
      afterSummary: String(effort ?? 'auto'),
      detail: `${studentCode} (${term}): ${prev ?? 'auto'} → ${effort ?? 'auto'}`,
    });
  }

  public getGuardianPdpplConsent(studentCode: string): {
    studentCode: string;
    familyCode: string;
    acknowledgedAt: string;
    lang: 'en' | 'ar';
    policyVersion: string;
    guardianConfirmed: boolean;
  } | null {
    const db = this.load();
    const cleanCode = studentCode.trim().toUpperCase();
    return db.settings.schedule.guardianPdpplConsents?.[cleanCode] ?? null;
  }

  public saveGuardianPdpplConsent(record: {
    studentCode: string;
    familyCode: string;
    acknowledgedAt: string;
    lang: 'en' | 'ar';
    policyVersion: string;
    guardianConfirmed: boolean;
  }): void {
    const cleanCode = record.studentCode.trim().toUpperCase();
    const db = this.load();
    const nextConsents = {
      ...(db.settings.schedule.guardianPdpplConsents ?? {}),
      [cleanCode]: { ...record, studentCode: cleanCode },
    };
    this.saveLocalOnly({
      ...db,
      settings: {
        ...db.settings,
        schedule: {
          ...db.settings.schedule,
          guardianPdpplConsents: nextConsents,
        },
      },
    });
    const uid = this.schoolUid();
    if (this.isCloudActive() && uid) {
      void updateDoc(
        doc(firestoreDb, 'schools', uid),
        new FieldPath('schedule', 'guardianPdpplConsents', cleanCode),
        { ...record, studentCode: cleanCode },
        'updatedAt',
        serverTimestamp()
      ).catch(() => {
        // Local consent record remains safely persisted for offline resilience
      });
    }
    this.logPlatformActivity({
      actorRole: 'teacher',
      actorName: 'Guardian Portal',
      category: 'auth',
      action: 'Recorded Qatar PDPPL guardian privacy acknowledgement',
      detail: `${cleanCode} · Policy ${record.policyVersion} (${record.lang.toUpperCase()})`,
    });
  }

  // ===================== PRIVATE STUDENT <-> TEACHER MESSAGING & NOTIFICATIONS =====================

  public setAllowStudentMessages(enabled: boolean): void {
    const db = this.load();
    this.persistSchedule({
      ...db.settings.schedule,
      allowStudentMessages: enabled,
    });
  }

  public pushNotification(params: {
    audience: AppNotification['audience'];
    targetId?: string;
    kind: NotificationKind;
    title: string;
    body: string;
    lessonId?: string;
    studentCode?: string;
  }): AppNotification {
    const db = this.load();
    const record: AppNotification = {
      id: `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      audience: params.audience,
      ...(params.targetId ? { targetId: params.targetId } : {}),
      kind: params.kind,
      title: params.title.trim().slice(0, 90),
      body: params.body.trim().slice(0, 280),
      createdAt: new Date().toISOString(),
      ...(params.lessonId ? { lessonId: params.lessonId } : {}),
      ...(params.studentCode ? { studentCode: params.studentCode } : {}),
      readByIds: [],
    };
    const existing = db.settings.schedule.notifications ?? [];
    const nextNotifications = [record, ...existing].slice(0, 250);
    this.persistSchedule({
      ...db.settings.schedule,
      notifications: nextNotifications,
    });
    return record;
  }

  public sendStudentMessageToTeacher(params: {
    student: Student;
    body: string;
    lessonId?: string;
    lessonTitle?: string;
  }): DirectMessage | null {
    const db = this.load();
    if (!this.getEffectiveControlsForClass(params.student.className).allowStudentMessages) {
      return null;
    }
    const rawBody = params.body.trim().slice(0, 400);
    if (!rawBody) return null;

    const sgCheck = runSafeguardingTextCheck(rawBody);
    const cleanedBody = sgCheck.safeText.slice(0, 400);
    if (!cleanedBody) return null;

    const detected = detectStudentActiveContext(db, params.student.code);
    const resolvedLesson =
      (params.lessonId ? db.lessons.find((l) => l.id === params.lessonId) : null) ??
      detected.lesson;
    const resolvedUnit =
      (resolvedLesson ? db.units.find((u) => u.id === resolvedLesson.unitId) : null) ??
      detected.unit;
    const resolvedLessonId = resolvedLesson?.id ?? params.lessonId;
    const resolvedLessonTitle = resolvedLesson?.title ?? params.lessonTitle;
    const liveTeacherName = sanitiseTeacherProfile(db.settings.teacherProfile).displayName;

    const suggestedReplyDraft = sgCheck.urgentDsl
      ? `Thank you for sharing this privately. ${liveTeacherName} and our school pastoral support team have been alerted and will check in with you safely. You are never alone at school.`
      : generateContextAwareReply({
          student: params.student,
          unit: resolvedUnit,
          lesson: resolvedLesson,
          messageBody: cleanedBody,
          dominantRag: detected.dominantRag,
        });

    const now = new Date().toISOString();
    const msg: DirectMessage = {
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      studentCode: params.student.code,
      studentName: params.student.displayName,
      className: params.student.className,
      yearGroup: params.student.yearGroup,
      sender: 'student',
      body: cleanedBody,
      ...(resolvedUnit ? { unitId: resolvedUnit.id, unitTitle: resolvedUnit.title } : {}),
      ...(resolvedLessonId ? { lessonId: resolvedLessonId } : {}),
      ...(resolvedLessonTitle ? { lessonTitle: resolvedLessonTitle } : {}),
      ragSnapshot: detected.dominantRag,
      suggestedReplyDraft,
      createdAt: now,
      readByTeacher: false,
      readByStudent: true,
    };

    const existingMsgs = db.settings.schedule.directMessages ?? [];
    const existingNotifs = db.settings.schedule.notifications ?? [];
    const autoReplyEnabled = db.settings.schedule.autoReplyToMessages !== false;

    const newMessages: DirectMessage[] = [msg];
    const newNotifs: AppNotification[] = [];

    const teacherAlert: AppNotification = {
      id: `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      audience: 'teacher',
      kind: sgCheck.urgentDsl ? 'silent-hand' : 'student-message',
      title: sgCheck.urgentDsl
        ? `DSL Urgent Message — ${params.student.displayName} (${params.student.className})`
        : `Message from ${params.student.displayName} (${params.student.className})`,
      body: `${resolvedLessonTitle ? `[${resolvedLessonTitle}] ` : ''}${cleanedBody}`.slice(0, 180),
      createdAt: now,
      ...(resolvedLessonId ? { lessonId: resolvedLessonId } : {}),
      studentCode: params.student.code,
      readByIds: [],
    };
    newNotifs.push(teacherAlert);

    if (autoReplyEnabled || sgCheck.urgentDsl) {
      const autoReplyTime = new Date(Date.now() + 100).toISOString();
      const autoReplyMsg: DirectMessage = {
        id: `msg_auto_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        studentCode: params.student.code,
        studentName: params.student.displayName,
        className: params.student.className,
        yearGroup: params.student.yearGroup,
        sender: 'teacher',
        body: suggestedReplyDraft.slice(0, 400),
        ...(resolvedUnit ? { unitId: resolvedUnit.id, unitTitle: resolvedUnit.title } : {}),
        ...(resolvedLessonId ? { lessonId: resolvedLessonId } : {}),
        ...(resolvedLessonTitle ? { lessonTitle: resolvedLessonTitle } : {}),
        ragSnapshot: detected.dominantRag,
        isAutoReply: true,
        createdAt: autoReplyTime,
        readByTeacher: true,
        readByStudent: false,
      };
      newMessages.unshift(autoReplyMsg);

      const pupilAutoNotif: AppNotification = {
        id: `ntf_auto_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        audience: 'student',
        targetId: params.student.code,
        kind: 'teacher-reply',
        title: sgCheck.urgentDsl
          ? `Private Support Reassurance (${liveTeacherName})`
          : `Instant Study Helper Reply (${resolvedLessonTitle ?? 'Computing'})`,
        body: suggestedReplyDraft.slice(0, 180),
        createdAt: autoReplyTime,
        ...(resolvedLessonId ? { lessonId: resolvedLessonId } : {}),
        studentCode: params.student.code,
        readByIds: [],
      };
      newNotifs.unshift(pupilAutoNotif);
    }

    this.persistSchedule({
      ...db.settings.schedule,
      directMessages: [...newMessages, ...existingMsgs].slice(0, 400),
      notifications: [...newNotifs, ...existingNotifs].slice(0, 250),
    });

    if (sgCheck.flagged && sgCheck.severity !== 'none') {
      this.recordSafeguardingAlert({
        studentCode: params.student.code,
        studentName: params.student.displayName,
        className: params.student.className,
        source: 'message',
        severity: sgCheck.severity,
        reasons: sgCheck.reasons,
        redactedExcerpt: cleanedBody,
      });
    }

    if (typeof window !== 'undefined') {
      void apiClient
        .sendPupilMessageToServer({
          id: msg.id,
          studentCode: msg.studentCode,
          studentName: msg.studentName,
          className: msg.className,
          ...(msg.lessonId ? { lessonId: msg.lessonId } : {}),
          text: msg.body,
          createdAt: msg.createdAt,
        })
        .catch(() => {
          // Offline queue handles retry automatically
        });
    }

    return msg;
  }

  public sendTeacherReplyToStudent(params: {
    student: Student;
    body: string;
    lessonId?: string;
    lessonTitle?: string;
  }): DirectMessage | null {
    const db = this.load();
    const cleanedBody = params.body.trim().slice(0, 400);
    if (!cleanedBody) return null;

    const now = new Date().toISOString();
    const msg: DirectMessage = {
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      studentCode: params.student.code,
      studentName: params.student.displayName,
      className: params.student.className,
      yearGroup: params.student.yearGroup,
      sender: 'teacher',
      body: cleanedBody,
      ...(params.lessonId ? { lessonId: params.lessonId } : {}),
      ...(params.lessonTitle ? { lessonTitle: params.lessonTitle } : {}),
      createdAt: now,
      readByTeacher: true,
      readByStudent: false,
    };

    const existingMsgs = (db.settings.schedule.directMessages ?? []).map((m) =>
      m.studentCode === params.student.code && m.sender === 'student'
        ? { ...m, readByTeacher: true }
        : m
    );
    const existingNotifs = db.settings.schedule.notifications ?? [];
    const studentAlert: AppNotification = {
      id: `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      audience: 'student',
      targetId: params.student.code,
      kind: 'teacher-reply',
      title: 'New reply from your Computing Teacher',
      body: cleanedBody.slice(0, 180),
      createdAt: now,
      ...(params.lessonId ? { lessonId: params.lessonId } : {}),
      studentCode: params.student.code,
      readByIds: [],
    };

    this.persistSchedule({
      ...db.settings.schedule,
      directMessages: [msg, ...existingMsgs].slice(0, 400),
      notifications: [studentAlert, ...existingNotifs].slice(0, 250),
    });

    if (typeof window !== 'undefined') {
      void apiClient
        .sendTeacherReplyToServer({
          id: msg.id,
          studentCode: msg.studentCode,
          studentName: msg.studentName,
          className: msg.className,
          ...(msg.lessonId ? { lessonId: msg.lessonId } : {}),
          text: msg.body,
          createdAt: msg.createdAt,
        })
        .catch(() => {
          // Offline queue handles retry automatically
        });
    }
    return msg;
  }

  public markThreadReadByTeacher(studentCode: string): void {
    const db = this.load();
    const existing = db.settings.schedule.directMessages ?? [];
    let changed = false;
    const next = existing.map((m) => {
      if (m.studentCode === studentCode && !m.readByTeacher) {
        changed = true;
        return { ...m, readByTeacher: true };
      }
      return m;
    });
    if (!changed) return;
    this.persistSchedule({
      ...db.settings.schedule,
      directMessages: next,
    });
    if (typeof window !== 'undefined') {
      void apiClient.markTeacherThreadReadOnServer(studentCode).catch(() => {});
    }
  }

  public markAllThreadsReadByTeacher(): void {
    const db = this.load();
    const existing = db.settings.schedule.directMessages ?? [];
    let changed = false;
    const next = existing.map((m) => {
      if (m.sender === 'student' && !m.readByTeacher) {
        changed = true;
        return { ...m, readByTeacher: true };
      }
      return m;
    });
    if (!changed) return;
    this.persistSchedule({
      ...db.settings.schedule,
      directMessages: next,
    });
  }

  public markThreadReadByStudent(studentCode: string): void {
    const db = this.load();
    const existing = db.settings.schedule.directMessages ?? [];
    let changed = false;
    const next = existing.map((m) => {
      if (m.studentCode === studentCode && !m.readByStudent) {
        changed = true;
        return { ...m, readByStudent: true };
      }
      return m;
    });
    if (!changed) return;
    this.persistSchedule({
      ...db.settings.schedule,
      directMessages: next,
    });
  }

  public markNotificationRead(notificationId: string, readerId: string): void {
    const db = this.load();
    const existing = db.settings.schedule.notifications ?? [];
    let changed = false;
    const next = existing.map((n) => {
      if (n.id === notificationId && !n.readByIds.includes(readerId)) {
        changed = true;
        return { ...n, readByIds: [...n.readByIds, readerId] };
      }
      return n;
    });
    if (!changed) return;
    this.persistSchedule({
      ...db.settings.schedule,
      notifications: next,
    });
  }

  public markAllNotificationsRead(readerId: string, notificationIds: string[]): void {
    const db = this.load();
    const idSet = new Set(notificationIds);
    const existing = db.settings.schedule.notifications ?? [];
    let changed = false;
    const next = existing.map((n) => {
      if (idSet.has(n.id) && !n.readByIds.includes(readerId)) {
        changed = true;
        return { ...n, readByIds: [...n.readByIds, readerId] };
      }
      return n;
    });
    if (!changed) return;
    this.persistSchedule({
      ...db.settings.schedule,
      notifications: next,
    });
  }

  public dismissNotification(notificationId: string): void {
    const db = this.load();
    const existing = db.settings.schedule.notifications ?? [];
    const dismissed = Array.from(
      new Set([...(db.settings.schedule.dismissedNotificationIds ?? []), notificationId])
    ).slice(-200);
    this.persistSchedule({
      ...db.settings.schedule,
      notifications: existing.filter((n) => n.id !== notificationId),
      dismissedNotificationIds: dismissed,
    });
  }

  // ===================== TEACHER CUSTOM STAR AWARDS & 25-PC LAB SEATING =====================

  public awardTeacherBadge(params: {
    studentCode: string;
    className: string;
    yearGroup: YearGroup;
    kind: TeacherAwardKind;
    title: string;
    citation: string;
    awardedBy?: string;
  }): TeacherAward {
    const db = this.load();
    const record: TeacherAward = {
      id: `awd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      studentCode: params.studentCode,
      className: params.className,
      yearGroup: params.yearGroup,
      kind: params.kind,
      title: params.title.trim().slice(0, 80),
      citation: params.citation.trim().slice(0, 260),
      awardedBy: (params.awardedBy || 'Mr. Mohammed Omar').trim().slice(0, 80),
      awardedAt: new Date().toISOString(),
    };
    const existing = db.settings.schedule.teacherAwards ?? [];
    const nextAwards = [record, ...existing].slice(0, 300);
    const existingNotifs = db.settings.schedule.notifications ?? [];
    const awardAlert: AppNotification = {
      id: `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      audience: 'student',
      targetId: params.studentCode,
      kind: 'award',
      title: `New Teacher Award: ${record.title}`,
      body: record.citation,
      createdAt: record.awardedAt,
      studentCode: params.studentCode,
      readByIds: [],
    };
    this.persistSchedule({
      ...db.settings.schedule,
      teacherAwards: nextAwards,
      notifications: [awardAlert, ...existingNotifs].slice(0, 250),
    });
    return record;
  }

  public removeTeacherAward(awardId: string): void {
    const db = this.load();
    const existing = db.settings.schedule.teacherAwards ?? [];
    this.persistSchedule({
      ...db.settings.schedule,
      teacherAwards: existing.filter((a) => a.id !== awardId),
    });
  }

  public saveClassLabSeating(className: string, pcSeats: string[]): void {
    const db = this.load();
    const normalised = Array.from({ length: 25 }, (_, i) => (pcSeats[i] ?? '').trim());
    this.persistSchedule({
      ...db.settings.schedule,
      labSeatingPlans: {
        ...(db.settings.schedule.labSeatingPlans ?? {}),
        [className]: normalised,
      },
    });
  }

  public assignStudentToPc(
    className: string,
    pcNumber: number,
    studentCode: string | null
  ): void {
    if (pcNumber < 1 || pcNumber > 25) return;
    const db = this.load();
    const existing = db.settings.schedule.labSeatingPlans?.[className] ?? [];
    const nextSeats = Array.from({ length: 25 }, (_, i) => (existing[i] ?? '').trim());
    const cleanCode = (studentCode ?? '').trim();

    if (cleanCode) {
      // Ensure each pupil only occupies one PC in this class
      for (let i = 0; i < nextSeats.length; i++) {
        if (nextSeats[i] === cleanCode) {
          nextSeats[i] = '';
        }
      }
    }

    nextSeats[pcNumber - 1] = cleanCode;
    this.persistSchedule({
      ...db.settings.schedule,
      labSeatingPlans: {
        ...(db.settings.schedule.labSeatingPlans ?? {}),
        [className]: nextSeats,
      },
    });
  }

  public clearStudentPcAssignment(className: string, studentCode: string): void {
    const db = this.load();
    const existing = db.settings.schedule.labSeatingPlans?.[className];
    if (!existing) return;
    const nextSeats = Array.from({ length: 25 }, (_, i) => {
      const code = (existing[i] ?? '').trim();
      return code === studentCode ? '' : code;
    });
    this.persistSchedule({
      ...db.settings.schedule,
      labSeatingPlans: {
        ...(db.settings.schedule.labSeatingPlans ?? {}),
        [className]: nextSeats,
      },
    });
  }

  public autoFillClassLabSeating(className: string, shuffle = false): void {
    const db = this.load();
    const pupils = db.students
      .filter((s) => s.active && s.className === className)
      .sort((a, b) => a.displayName.localeCompare(b.displayName));

    const ordered = [...pupils];
    if (shuffle) {
      for (let i = ordered.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [ordered[i], ordered[j]] = [ordered[j], ordered[i]];
      }
    }

    const seats = Array.from({ length: 25 }, (_, i) => ordered[i]?.code ?? '');
    this.saveClassLabSeating(className, seats);
  }

  public clearClassLabSeating(className: string): void {
    const db = this.load();
    const nextPlans = { ...(db.settings.schedule.labSeatingPlans ?? {}) };
    delete nextPlans[className];
    this.persistSchedule({
      ...db.settings.schedule,
      labSeatingPlans: nextPlans,
    });
  }

  public addLessonResourceLink(
    lessonId: string,
    link: Omit<LessonResourceLink, 'id'>
  ): LessonResourceLink | null {
    const db = this.load();
    const lesson = db.lessons.find((l) => l.id === lessonId);
    if (!lesson) return null;
    const newLink: LessonResourceLink = {
      ...link,
      id: `res_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    };
    const existingPack = lesson.homePack ?? {
      bigIdea: lesson.learningObjective,
      stepByStep: [lesson.quickTip],
      workedExample: {
        title: lesson.title,
        walkthrough: lesson.quickTip,
        takeaway: lesson.learningObjective,
      },
      tryAtHome: {
        title: `Practise ${lesson.title}`,
        instructions: lesson.quickTip,
        toolName: 'Scratch / Browser Studio',
      },
      quickRescue: [],
      externalResources: [],
    };
    const updatedLesson: Lesson = {
      ...lesson,
      homePack: {
        ...existingPack,
        externalResources: [...(existingPack.externalResources ?? []), newLink],
      },
    };
    this.saveLesson(updatedLesson);
    return newLink;
  }

  public removeLessonResourceLink(lessonId: string, linkId: string): void {
    const db = this.load();
    const lesson = db.lessons.find((l) => l.id === lessonId);
    if (!lesson || !lesson.homePack) return;
    const updatedLesson: Lesson = {
      ...lesson,
      homePack: {
        ...lesson.homePack,
        externalResources: (lesson.homePack.externalResources ?? []).filter((r) => r.id !== linkId),
      },
    };
    this.saveLesson(updatedLesson);
  }

  public bulkAddLessonResourceLinks(
    entries: Array<{
      lessonId: string;
      title: string;
      url: string;
      kind: LessonResourceLink['kind'];
      note?: string;
    }>
  ): number {
    let added = 0;
    for (const entry of entries) {
      const res = this.addLessonResourceLink(entry.lessonId, {
        title: entry.title,
        url: entry.url,
        kind: entry.kind,
        ...(entry.note ? { note: entry.note } : {}),
      });
      if (res) added += 1;
    }
    return added;
  }

  // ===================== TEACHER-ASSIGNED DIFFERENTIATED TEACHING AIDS =====================

  public assignTeachingAid(params: Omit<AssignedAid, 'id' | 'assignedAt'>): AssignedAid {
    const db = this.load();
    const now = new Date().toISOString();
    const deterministicId = toFirestoreId(
      `aid_${params.lessonId}_${params.aidId}_${params.targetType}_${params.targetId}`
    );
    const existing = db.assignedAids.find((a) => a.id === deterministicId);
    const record: AssignedAid = {
      ...params,
      id: deterministicId,
      assignedAt: now,
      openedByPupil: existing?.openedByPupil ?? false,
    };

    const nextAids = existing
      ? db.assignedAids.map((a) => (a.id === deterministicId ? record : a))
      : [record, ...db.assignedAids];

    this.saveLocalOnly({ ...db, assignedAids: nextAids });
    void this.upsertDoc('assignedAids', record.id, { ...record }, {
      teacherNote: record.teacherNote,
      openedByPupil: Boolean(record.openedByPupil),
    });
    this.pushNotification({
      audience: params.targetType === 'class' ? 'class' : 'student',
      targetId: params.targetId,
      kind: 'help-pack',
      title: `New Help Pack Assigned: ${params.aidTitle}`,
      body: params.teacherNote || 'Open your Weekly Learning Pack to view this study guide.',
      lessonId: params.lessonId,
      ...(params.targetType === 'pupil' ? { studentCode: params.targetId } : {}),
    });
    return record;
  }

  public bulkAssignAidToPupils(params: {
    lessonId: string;
    aidId: string;
    aidTitle: string;
    category: AidCategory;
    className: string;
    studentCodes: string[];
    teacherNote: string;
  }): number {
    let count = 0;
    for (const code of params.studentCodes) {
      this.assignTeachingAid({
        lessonId: params.lessonId,
        aidId: params.aidId,
        aidTitle: params.aidTitle,
        category: params.category,
        targetType: 'pupil',
        targetId: code,
        className: params.className,
        teacherNote: params.teacherNote,
      });
      count += 1;
    }
    return count;
  }

  public markAssignedAidOpened(assignedAidId: string, studentCode?: string): void {
    const db = this.load();
    let updated: AssignedAid | null = null;
    const nextAids = db.assignedAids.map((a) => {
      if (a.id === assignedAidId) {
        updated = { ...a, openedByPupil: true };
        return updated;
      }
      return a;
    });
    this.saveLocalOnly({ ...db, assignedAids: nextAids });
    if (updated) {
      const aid = updated as AssignedAid;
      void this.upsertDoc('assignedAids', aid.id, { ...aid }, { openedByPupil: true });
      const rewardCode = studentCode || (aid.targetType === 'pupil' ? aid.targetId : undefined);
      if (rewardCode) {
        this.awardActivityReward(rewardCode, {
          activityKey: `aid_${aid.id}`,
          label: `Opened Help Pack: ${aid.aidTitle.slice(0, 32)}`,
          coins: 12,
          gems: 0,
          xpBonus: 15,
        });
      }
    }
  }

  public removeAssignedAid(assignedAidId: string): void {
    const db = this.load();
    this.saveLocalOnly({
      ...db,
      assignedAids: db.assignedAids.filter((a) => a.id !== assignedAidId),
    });
    void this.removeDoc('assignedAids', assignedAidId);
  }

  // ===================== ASSESSMENTS & SILENT HAND =====================

  public saveObjectiveRating(params: {
    studentCode: string;
    className: string;
    unitId: string;
    lessonId: string;
    objectiveId: string;
    rating: RagRating;
  }): Assessment {
    const db = this.load();
    const id = `${params.studentCode}_${params.objectiveId}`;
    const existing = db.assessments.find((a) => a.id === id);
    const score = db.gameScores.find(
      (s) => s.studentCode === params.studentCode && s.lessonId === params.lessonId
    );
    const verified = isVerifiedGreen(params.rating, score?.bestScorePct);
    const now = new Date().toISOString();

    const updated: Assessment = existing
      ? {
          ...existing,
          currentRating: params.rating,
          verifiedGreen: verified,
          needsHelp: params.rating === 'red' ? existing.needsHelp : false,
          absent: false,
          updatedAt: now,
        }
      : {
          id,
          studentCode: params.studentCode,
          className: params.className,
          unitId: params.unitId,
          lessonId: params.lessonId,
          objectiveId: params.objectiveId,
          initialRating: params.rating,
          currentRating: params.rating,
          verifiedGreen: verified,
          needsHelp: false,
          absent: false,
          reflection: '',
          updatedAt: now,
        };

    const nextAssessments = existing
      ? db.assessments.map((a) => (a.id === id ? updated : a))
      : [...db.assessments, updated];

    this.saveLocalOnly({ ...db, assessments: nextAssessments });
    const { updatedAt: _u, ...rest } = updated;
    void this.upsertDoc('assessments', updated.id, rest, {
      currentRating: updated.currentRating,
      verifiedGreen: updated.verifiedGreen,
      needsHelp: updated.needsHelp,
      absent: updated.absent,
      reflection: updated.reflection,
    });

    // Reward every RAG self-assessment & Level-Up + record lesson unlock step
    const levelledUpNow =
      Boolean(existing) && existing!.currentRating !== 'green' && params.rating === 'green';
    if (!existing) {
      this.awardActivityReward(params.studentCode, {
        activityKey: `rag_${params.objectiveId}`,
        label: 'Rated "I Can..." Learning Goal',
        coins: 10,
        gems: 0,
        xpBonus: 10,
      });
    } else if (levelledUpNow) {
      this.awardActivityReward(params.studentCode, {
        activityKey: `levelup_${params.objectiveId}`,
        label: 'Growth Mindset Level-Up to Green!',
        coins: 22,
        gems: 1,
        xpBonus: 25,
        crackEgg: true,
      });
    }
    this.markLessonStepCompleted(params.studentCode, params.lessonId, 'objectivesRated', true);

    // Automatically deliver a RAG-tailored explanation & hands-on activity pack
    const latestDb = this.load();
    if (latestDb.settings.schedule.autoRagAdaptivePacks !== false) {
      const studentObj = latestDb.students.find((s) => s.code === params.studentCode);
      const unitObj = latestDb.units.find((u) => u.id === params.unitId);
      const lessonObj = latestDb.lessons.find((l) => l.id === params.lessonId);
      if (studentObj && unitObj && lessonObj) {
        const pack = buildRagAdaptivePack({
          student: studentObj,
          unit: unitObj,
          lesson: lessonObj,
          rag: params.rating,
        });
        const existingPacks = (latestDb.settings.schedule.adaptiveRagPacks ?? []).filter(
          (p) => p.id !== pack.id
        );
        this.persistSchedule({
          ...latestDb.settings.schedule,
          adaptiveRagPacks: [pack, ...existingPacks].slice(0, 250),
        });
      }
    }

    return updated;
  }

  public toggleSilentHand(
    studentCode: string,
    objectiveId: string,
    needsHelp: boolean,
    context?: { className: string; unitId: string; lessonId: string }
  ): void {
    const db = this.load();
    const id = `${studentCode}_${objectiveId}`;
    const now = new Date().toISOString();
    let updatedDoc: Assessment | null = null;
    let found = false;
    let nextAssessments = db.assessments.map((a) => {
      if (a.id === id) {
        found = true;
        updatedDoc = { ...a, needsHelp, updatedAt: now };
        return updatedDoc;
      }
      return a;
    });
    if (!found && needsHelp && context) {
      updatedDoc = {
        id,
        studentCode,
        className: context.className,
        unitId: context.unitId,
        lessonId: context.lessonId,
        objectiveId,
        initialRating: 'red',
        currentRating: 'red',
        verifiedGreen: false,
        needsHelp: true,
        absent: false,
        reflection: '',
        updatedAt: now,
      };
      nextAssessments = [...nextAssessments, updatedDoc];
    }
    this.saveLocalOnly({ ...db, assessments: nextAssessments });
    if (updatedDoc) {
      const a = updatedDoc as Assessment;
      const { updatedAt: _u, ...rest } = a;
      void this.upsertDoc('assessments', a.id, rest, { needsHelp: a.needsHelp });
      if (needsHelp) {
        const student = db.students.find((s) => s.code === studentCode);
        const lesson = db.lessons.find((l) => l.id === a.lessonId);
        void apiClient
          .broadcastSilentHand({
            studentCode,
            studentName: student?.displayName ?? studentCode,
            className: a.className,
            lessonId: a.lessonId,
            needsHelp: true,
          })
          .catch(() => {});
        this.pushNotification({
          audience: 'teacher',
          kind: 'silent-hand',
          title: `Silent Hand Raised · ${student?.displayName ?? studentCode} (${a.className})`,
          body: lesson ? `Requested individual support on "${lesson.title}".` : 'Requested individual support in class.',
          lessonId: a.lessonId,
          studentCode,
        });
        this.logPlatformActivity({
          actorRole: 'student',
          actorName: student?.displayName ?? studentCode,
          actorCode: studentCode,
          className: a.className,
          yearGroup: student?.yearGroup,
          category: 'lesson',
          action: 'Raised Silent Hand',
          detail: lesson ? lesson.title : 'Asked for quiet help',
        });
      }
    }
  }

  public clearPupilSilentHands(studentCode: string, lessonId: string): void {
    const db = this.load();
    const now = new Date().toISOString();
    const touched: Assessment[] = [];
    const nextAssessments = db.assessments.map((a) => {
      if (a.studentCode === studentCode && a.lessonId === lessonId && a.needsHelp) {
        const next = { ...a, needsHelp: false, updatedAt: now };
        touched.push(next);
        return next;
      }
      return a;
    });
    this.saveLocalOnly({ ...db, assessments: nextAssessments });
    touched.forEach((a) => {
      const { updatedAt: _u, ...rest } = a;
      void this.upsertDoc('assessments', a.id, rest, { needsHelp: false });
    });
  }

  public saveLessonReflection(params: {
    studentCode: string;
    className: string;
    unitId: string;
    lessonId: string;
    firstObjectiveId: string;
    reflection: string;
  }): void {
    const db = this.load();
    const now = new Date().toISOString();
    const check = runSafeguardingTextCheck(params.reflection);
    const cleanedReflection = check.safeText;

    if (check.flagged && check.severity !== 'none') {
      const pupil = db.students.find((s) => s.code === params.studentCode);
      this.recordSafeguardingAlert({
        studentCode: params.studentCode,
        studentName: pupil?.displayName ?? params.studentCode,
        className: params.className,
        source: 'reflection',
        severity: check.severity,
        reasons: check.reasons,
        redactedExcerpt: cleanedReflection,
      });
    }

    const hasAny = db.assessments.some(
      (a) => a.studentCode === params.studentCode && a.lessonId === params.lessonId
    );

    if (hasAny) {
      const touched: Assessment[] = [];
      const nextAssessments = db.assessments.map((a) => {
        if (a.studentCode === params.studentCode && a.lessonId === params.lessonId) {
          const next = { ...a, reflection: cleanedReflection, updatedAt: now };
          touched.push(next);
          return next;
        }
        return a;
      });
      this.saveLocalOnly({ ...db, assessments: nextAssessments });
      touched.forEach((a) => {
        const { updatedAt: _u, ...rest } = a;
        void this.upsertDoc('assessments', a.id, rest, { reflection: a.reflection });
      });
    } else {
      const id = `${params.studentCode}_${params.firstObjectiveId}`;
      const record: Assessment = {
        id,
        studentCode: params.studentCode,
        className: params.className,
        unitId: params.unitId,
        lessonId: params.lessonId,
        objectiveId: params.firstObjectiveId,
        initialRating: 'amber',
        currentRating: 'amber',
        verifiedGreen: false,
        needsHelp: false,
        absent: false,
        reflection: params.reflection,
        updatedAt: now,
      };
      this.saveLocalOnly({ ...db, assessments: [...db.assessments, record] });
      const { updatedAt: _u, ...rest } = record;
      void this.upsertDoc('assessments', record.id, rest, { reflection: record.reflection });
    }

    if (params.reflection.trim().length >= 8) {
      this.awardActivityReward(params.studentCode, {
        activityKey: `reflect_${params.lessonId}`,
        label: 'Saved Lesson Reflection',
        coins: 15,
        gems: 1,
        xpBonus: 20,
        crackEgg: true,
      });
    }
  }

  public togglePupilLessonAbsent(params: {
    studentCode: string;
    className: string;
    unitId: string;
    lesson: Lesson;
    absent: boolean;
  }): void {
    const db = this.load();
    const now = new Date().toISOString();
    const nextAssessments = [...db.assessments];
    const touched: Assessment[] = [];

    for (const obj of params.lesson.objectives) {
      const id = `${params.studentCode}_${obj.id}`;
      const idx = nextAssessments.findIndex((a) => a.id === id);
      if (idx >= 0) {
        const updated: Assessment = {
          ...nextAssessments[idx],
          absent: params.absent,
          needsHelp: params.absent ? false : nextAssessments[idx].needsHelp,
          updatedAt: now,
        };
        nextAssessments[idx] = updated;
        touched.push(updated);
      } else if (params.absent) {
        const created: Assessment = {
          id,
          studentCode: params.studentCode,
          className: params.className,
          unitId: params.unitId,
          lessonId: params.lesson.id,
          objectiveId: obj.id,
          initialRating: 'amber',
          currentRating: 'amber',
          verifiedGreen: false,
          needsHelp: false,
          absent: true,
          reflection: '',
          updatedAt: now,
        };
        nextAssessments.push(created);
        touched.push(created);
      }
    }

    this.saveLocalOnly({ ...db, assessments: nextAssessments });
    touched.forEach((a) => {
      const { updatedAt: _u, ...rest } = a;
      void this.upsertDoc('assessments', a.id, rest, {
        absent: a.absent,
        needsHelp: a.needsHelp,
      });
    });
  }

  // ===================== MINI-GAME SCORES, EXCEEDING & COMPUTING SPRINT =====================

  public recordGameScore(params: {
    studentCode: string;
    className: string;
    unitId: string;
    term: string;
    lessonId: string;
    scorePct: number;
  }): GameScore {
    const db = this.load();
    const id = `${params.studentCode}_${params.lessonId}`;
    const existing = db.gameScores.find((s) => s.id === id);
    const now = new Date().toISOString();

    const updatedScore: GameScore = existing
      ? {
          ...existing,
          bestScorePct: Math.max(existing.bestScorePct, params.scorePct),
          attempts: existing.attempts + 1,
          updatedAt: now,
        }
      : {
          id,
          studentCode: params.studentCode,
          className: params.className,
          unitId: params.unitId,
          term: params.term,
          lessonId: params.lessonId,
          firstScorePct: params.scorePct,
          bestScorePct: params.scorePct,
          attempts: 1,
          exceedingComplete: false,
          updatedAt: now,
        };

    const nextScores = existing
      ? db.gameScores.map((s) => (s.id === id ? updatedScore : s))
      : [...db.gameScores, updatedScore];

    const touchedAssessments: Assessment[] = [];
    const nextAssessments = db.assessments.map((a) => {
      if (a.studentCode === params.studentCode && a.lessonId === params.lessonId) {
        const nextVerified = isVerifiedGreen(a.currentRating, updatedScore.bestScorePct);
        if (nextVerified !== a.verifiedGreen) {
          const updatedA = { ...a, verifiedGreen: nextVerified, updatedAt: now };
          touchedAssessments.push(updatedA);
          return updatedA;
        }
      }
      return a;
    });

    this.saveLocalOnly({ ...db, gameScores: nextScores, assessments: nextAssessments });

    const { updatedAt: _u, ...scoreRest } = updatedScore;
    void this.upsertDoc('gameScores', updatedScore.id, scoreRest, {
      bestScorePct: updatedScore.bestScorePct,
      attempts: updatedScore.attempts,
      exceedingComplete: updatedScore.exceedingComplete,
    });
    touchedAssessments.forEach((a) => {
      const { updatedAt: _au, ...rest } = a;
      void this.upsertDoc('assessments', a.id, rest, { verifiedGreen: a.verifiedGreen });
    });

    // Reward EVERY lesson Check-In completion (including effort coins below 60%) & unlock Game Hub step
    const tierCoins = params.scorePct >= 80 ? 35 : params.scorePct >= 60 ? 25 : 15;
    const tierGems = params.scorePct >= 80 ? 2 : params.scorePct >= 60 ? 1 : 0;
    const firstAttemptKey = `checkin_${params.lessonId}`;
    const alreadyClaimedFirst = (this.getPupilGamification(params.studentCode).claimedActivityKeys ?? []).includes(
      firstAttemptKey
    );
    this.awardActivityReward(params.studentCode, {
      activityKey: alreadyClaimedFirst ? undefined : firstAttemptKey,
      label: alreadyClaimedFirst
        ? `Check-In Practice (${params.scorePct}%)`
        : `Lesson Check-In Complete (${params.scorePct}%)`,
      coins: alreadyClaimedFirst ? Math.max(8, Math.round(tierCoins * 0.4)) : tierCoins,
      gems: alreadyClaimedFirst ? 0 : tierGems,
      xpBonus: alreadyClaimedFirst ? 8 : 25,
      crackEgg: params.scorePct >= 60,
    });
    this.markLessonStepCompleted(params.studentCode, params.lessonId, 'checkInDone', true);
    const student = db.students.find((s) => s.code === params.studentCode);
    const lesson = db.lessons.find((l) => l.id === params.lessonId);
    this.logPlatformActivity({
      actorRole: 'student',
      actorName: student?.displayName ?? params.studentCode,
      actorCode: params.studentCode,
      className: params.className,
      yearGroup: student?.yearGroup,
      category: 'lesson',
      action: `Finished Check-In (${params.scorePct}%)`,
      detail: lesson ? lesson.title : params.lessonId,
    });

    return updatedScore;
  }

  public completeExceedingChallenge(studentCode: string, lessonId: string): void {
    const db = this.load();
    const id = `${studentCode}_${lessonId}`;
    const now = new Date().toISOString();
    let updated: GameScore | null = null;
    const nextScores = db.gameScores.map((s) => {
      if (s.id === id) {
        updated = { ...s, exceedingComplete: true, updatedAt: now };
        return updated;
      }
      return s;
    });
    this.saveLocalOnly({ ...db, gameScores: nextScores });
    if (updated) {
      const sc = updated as GameScore;
      const { updatedAt: _u, ...rest } = sc;
      void this.upsertDoc('gameScores', sc.id, rest, { exceedingComplete: true });
    }

    this.awardActivityReward(studentCode, {
      activityKey: `exceeding_${lessonId}`,
      label: 'Greater Depth Exceeding Challenge!',
      coins: 45,
      gems: 4,
      xpBonus: 35,
      crackEgg: true,
    });
  }

  public recordSprintScore(params: {
    studentCode: string;
    displayName: string;
    className: string;
    unitId: string;
    score: number;
    bestStreak: number;
  }): SprintScore {
    const db = this.load();
    const id = `${params.studentCode}_${params.unitId}`;
    const existing = db.sprintScores.find((s) => s.id === id);
    const now = new Date().toISOString();

    const updated: SprintScore = existing
      ? {
          ...existing,
          displayName: params.displayName,
          bestSprintScore: Math.max(existing.bestSprintScore, params.score),
          bestStreak: Math.max(existing.bestStreak, params.bestStreak),
          attempts: existing.attempts + 1,
          updatedAt: now,
        }
      : {
          id,
          studentCode: params.studentCode,
          displayName: params.displayName,
          className: params.className,
          unitId: params.unitId,
          bestSprintScore: params.score,
          bestStreak: params.bestStreak,
          attempts: 1,
          updatedAt: now,
        };

    const nextSprints = existing
      ? db.sprintScores.map((s) => (s.id === id ? updated : s))
      : [...db.sprintScores, updated];

    this.saveLocalOnly({ ...db, sprintScores: nextSprints });
    const { updatedAt: _u, ...rest } = updated;
    void this.upsertDoc('sprintScores', updated.id, rest, {
      displayName: updated.displayName,
      bestSprintScore: updated.bestSprintScore,
      bestStreak: updated.bestStreak,
      attempts: updated.attempts,
    });

    const isNewBest = !existing || params.score > existing.bestSprintScore;
    if (params.score > 0) {
      this.awardActivityReward(params.studentCode, {
        label: isNewBest
          ? `Computing Sprint Personal Best (${params.score})!`
          : `Computing Sprint Run (${params.score})`,
        coins: isNewBest ? 25 : 12,
        gems: isNewBest ? 2 : 0,
        xpBonus: isNewBest ? 20 : 10,
        crackEgg: params.score >= 5,
      });
    }

    return updated;
  }

  // ===================== TEACHER NOTES =====================

  public saveTeacherNote(studentCode: string, unitId: string, note: string): void {
    const db = this.load();
    const id = `${studentCode}_${unitId}`;
    const now = new Date().toISOString();
    const existing = db.teacherNotes.find((n) => n.id === id);
    const resolvedClassName =
      db.students.find((s) => s.code === studentCode)?.className ?? existing?.className;
    const record: TeacherNote = {
      id,
      studentCode,
      unitId,
      ...(resolvedClassName ? { className: resolvedClassName } : {}),
      note: note.trim().slice(0, 1200),
      ...(existing?.practicalLevel ? { practicalLevel: existing.practicalLevel } : {}),
      updatedAt: now,
    };

    const nextNotes = existing
      ? db.teacherNotes.map((n) => (n.id === id ? record : n))
      : [...db.teacherNotes, record];
    this.saveLocalOnly({ ...db, teacherNotes: nextNotes });
    const { updatedAt: _u, ...rest } = record;
    void this.upsertDoc('teacherNotes', record.id, rest, {
      note: record.note,
      practicalLevel: record.practicalLevel ?? null,
      ...(resolvedClassName ? { className: resolvedClassName } : {}),
    });
  }

  public savePracticalModeration(
    studentCode: string,
    unitId: string,
    practicalLevel: PracticalRubricLevel | null
  ): void {
    const db = this.load();
    const id = `${studentCode}_${unitId}`;
    const now = new Date().toISOString();
    const existing = db.teacherNotes.find((n) => n.id === id);
    const resolvedClassName =
      db.students.find((s) => s.code === studentCode)?.className ?? existing?.className;
    const record: TeacherNote = {
      id,
      studentCode,
      unitId,
      ...(resolvedClassName ? { className: resolvedClassName } : {}),
      note: existing?.note ?? '',
      ...(practicalLevel ? { practicalLevel } : {}),
      updatedAt: now,
    };

    const nextNotes = existing
      ? db.teacherNotes.map((n) => (n.id === id ? record : n))
      : [...db.teacherNotes, record];
    this.saveLocalOnly({ ...db, teacherNotes: nextNotes });
    const { updatedAt: _u, ...rest } = record;
    void this.upsertDoc('teacherNotes', record.id, rest, {
      note: record.note,
      practicalLevel: practicalLevel ?? null,
      ...(resolvedClassName ? { className: resolvedClassName } : {}),
    });
  }

  // ===================== CLASS STATE (TIMETABLE DRIFT) =====================

  public setClassActiveLesson(className: string, unitId: string, lessonId: string): void {
    const db = this.load();
    const exists = db.classStates.some((c) => c.className === className);
    const unit = db.units.find((u) => u.id === unitId);
    if (!unit) return;

    const record: ClassState = {
      className,
      yearGroup: unit.yearGroup,
      activeUnitId: unitId,
      activeLessonId: lessonId,
    };

    const nextClassStates: ClassState[] = exists
      ? db.classStates.map((c) => (c.className === className ? record : c))
      : [...db.classStates, record];

    this.saveLocalOnly({ ...db, classStates: nextClassStates });
    void this.upsertDoc('classStates', className, { ...record }, {
      className: record.className,
      yearGroup: record.yearGroup,
      activeUnitId: record.activeUnitId,
      activeLessonId: record.activeLessonId,
    });
  }

  // ===================== CURRICULUM EDITOR & JSON IMPORTER =====================

  public saveUnit(unit: Unit): void {
    const db = this.load();
    const exists = db.units.some((u) => u.id === unit.id);
    const nextUnits = exists
      ? db.units.map((u) => (u.id === unit.id ? unit : u))
      : [...db.units, unit];
    this.saveLocalOnly({ ...db, units: nextUnits });
    void this.upsertDoc('units', unit.id, { ...unit }, {
      yearGroup: unit.yearGroup,
      term: unit.term,
      unitNumber: unit.unitNumber,
      displayOrder: unit.displayOrder,
      strand: unit.strand,
      softwareTool: unit.softwareTool,
      title: unit.title,
      wordWall: unit.wordWall,
      isArchived: unit.isArchived,
    });
  }

  /**
   * Moves a curriculum unit to a different term (Term 1 / Term 2 / Term 3), recalculates
   * deterministic displayOrder within both the source and destination terms, and refreshes
   * weeklyLessonOrder for both terms without breaking existing pupil assessments.
   */
  public moveUnitToTerm(unitId: string, nextTerm: TermId): void {
    const db = this.load();
    const target = db.units.find((u) => u.id === unitId);
    if (!target || target.term === nextTerm) return;

    const prevTerm = target.term as TermId;
    const yearGroup = target.yearGroup;

    const destExisting = sortUnitsForTerm(db.units, yearGroup, nextTerm);
    const nextDisplayOrder = destExisting.length + 1;

    const updatedUnits = db.units.map((u) =>
      u.id === unitId ? { ...u, term: nextTerm, displayOrder: nextDisplayOrder } : u
    );

    // Re-normalise displayOrder for source term
    const reorderedPrev = sortUnitsForTerm(updatedUnits, yearGroup, prevTerm);
    const prevOrderMap = new Map(reorderedPrev.map((u, idx) => [u.id, idx + 1]));
    const reorderedNext = sortUnitsForTerm(updatedUnits, yearGroup, nextTerm);
    const nextOrderMap = new Map(reorderedNext.map((u, idx) => [u.id, idx + 1]));

    const finalUnits = updatedUnits.map((u) => {
      if (prevOrderMap.has(u.id)) {
        return { ...u, displayOrder: prevOrderMap.get(u.id) };
      }
      if (nextOrderMap.has(u.id)) {
        return { ...u, displayOrder: nextOrderMap.get(u.id) };
      }
      return u;
    });

    const rebuildTermLessonIds = (term: TermId): string[] => {
      const orderedUnits = sortUnitsForTerm(finalUnits, yearGroup, term);
      return orderedUnits.flatMap((u) =>
        db.lessons
          .filter((l) => l.unitId === u.id)
          .sort((a, b) => a.lessonNumber - b.lessonNumber)
          .map((l) => l.id)
      );
    };

    const nextWeeklyOrder = {
      ...db.settings.schedule.weeklyLessonOrder,
      [getScheduleKey(yearGroup, prevTerm)]: rebuildTermLessonIds(prevTerm),
      [getScheduleKey(yearGroup, nextTerm)]: rebuildTermLessonIds(nextTerm),
    };

    this.saveLocalOnly({
      ...db,
      units: finalUnits,
      settings: {
        ...db.settings,
        schedule: {
          ...db.settings.schedule,
          weeklyLessonOrder: nextWeeklyOrder,
        },
      },
    });

    finalUnits
      .filter((u) => u.yearGroup === yearGroup && (u.term === prevTerm || u.term === nextTerm))
      .forEach((u) => {
        void this.upsertDoc('units', u.id, { ...u }, {
          term: u.term,
          displayOrder: u.displayOrder,
        });
      });
    this.persistSchedule({
      ...this.load().settings.schedule,
      weeklyLessonOrder: nextWeeklyOrder,
    });
  }

  /**
   * Reorders active units within a specific Year Group & Term and refreshes weeklyLessonOrder
   * so lesson plans and pupil journeys immediately follow the teacher's preferred sequence.
   */
  public reorderUnitsInTerm(
    yearGroup: YearGroup,
    term: TermId,
    orderedUnitIds: string[]
  ): void {
    const db = this.load();
    const orderMap = new Map(orderedUnitIds.map((id, idx) => [id, idx + 1]));
    const nextUnits = db.units.map((u) => {
      if (u.yearGroup === yearGroup && u.term === term && orderMap.has(u.id)) {
        return { ...u, displayOrder: orderMap.get(u.id) };
      }
      return u;
    });

    const orderedUnits = sortUnitsForTerm(nextUnits, yearGroup, term);
    const orderedLessonIds = orderedUnits.flatMap((u) =>
      db.lessons
        .filter((l) => l.unitId === u.id)
        .sort((a, b) => a.lessonNumber - b.lessonNumber)
        .map((l) => l.id)
    );

    const nextWeeklyOrder = {
      ...db.settings.schedule.weeklyLessonOrder,
      [getScheduleKey(yearGroup, term)]: orderedLessonIds,
    };

    this.saveLocalOnly({
      ...db,
      units: nextUnits,
      settings: {
        ...db.settings,
        schedule: {
          ...db.settings.schedule,
          weeklyLessonOrder: nextWeeklyOrder,
        },
      },
    });

    orderedUnits.forEach((u) => {
      void this.upsertDoc('units', u.id, { ...u }, {
        displayOrder: u.displayOrder,
      });
    });
    this.persistSchedule({
      ...this.load().settings.schedule,
      weeklyLessonOrder: nextWeeklyOrder,
    });
  }

  public saveLesson(lesson: Lesson): void {
    const db = this.load();
    const exists = db.lessons.some((l) => l.id === lesson.id);
    const nextLessons = exists
      ? db.lessons.map((l) => (l.id === lesson.id ? lesson : l))
      : [...db.lessons, lesson];
    this.saveLocalOnly({ ...db, lessons: nextLessons });
    const payload = stripUndefined({ ...lesson });
    void this.upsertDoc('lessons', lesson.id, payload, {
      unitId: lesson.unitId,
      lessonNumber: lesson.lessonNumber,
      title: lesson.title,
      learningObjective: lesson.learningObjective,
      objectives: lesson.objectives,
      gameType: lesson.gameType,
      gameData: lesson.gameData,
      exceedingChallenge: lesson.exceedingChallenge,
      quickTip: lesson.quickTip,
      visualPreview: lesson.visualPreview,
      homePack: lesson.homePack,
      teachingAids: lesson.teachingAids,
    });
  }

  public deleteLesson(lessonId: string): void {
    const db = this.load();
    const target = db.lessons.find((l) => l.id === lessonId);
    if (target) {
      this.moveToRecycleBin({
        itemType: 'lesson',
        label: `L${target.lessonNumber}: ${target.title}`,
        subtitle: `Unit ${target.unitId}`,
        deletedBy: db.settings.teacherProfile?.displayName || 'Teacher',
        payload: target,
      });
    }
    const fresh = this.load();
    this.saveLocalOnly({
      ...fresh,
      lessons: fresh.lessons.filter((l) => l.id !== lessonId),
    });
    void this.removeDoc('lessons', lessonId);
  }

  public importUnitBundle(bundle: ImportUnitBundle): { unit: Unit; lessonCount: number } {
    const db = this.load();
    const unitId = bundle.unit.id?.trim() || `unit-${Date.now()}`;
    const newUnit: Unit = {
      id: unitId,
      yearGroup: bundle.unit.yearGroup,
      term: bundle.unit.term,
      unitNumber: bundle.unit.unitNumber,
      strand: bundle.unit.strand,
      softwareTool: bundle.unit.softwareTool,
      title: bundle.unit.title,
      wordWall: bundle.unit.wordWall,
      isArchived: Boolean(bundle.unit.isArchived),
    };

    const newLessons: Lesson[] = bundle.lessons.map((l, idx) => {
      const lessonId = l.id?.trim() || `${unitId}-l${l.lessonNumber ?? idx + 1}-${Date.now()}`;
      return {
        id: lessonId,
        unitId,
        lessonNumber: l.lessonNumber ?? idx + 1,
        title: l.title,
        learningObjective: l.learningObjective || '',
        objectives: l.objectives.map((o, oIdx) => ({
          id: o.id?.trim() || `${lessonId}-o${oIdx + 1}`,
          text: o.text,
        })),
        gameType: l.gameType,
        gameData: l.gameData,
        ...(l.visualPreview ? { visualPreview: l.visualPreview } : {}),
        ...(l.homePack ? { homePack: l.homePack } : {}),
        ...(l.teachingAids ? { teachingAids: l.teachingAids } : {}),
        exceedingChallenge: l.exceedingChallenge,
        quickTip: l.quickTip || 'Review the Unit Word Wall and trace each step carefully.',
      };
    });

    const filteredUnits = db.units.filter((u) => u.id !== unitId);
    const importedIds = new Set(newLessons.map((l) => l.id));
    const filteredLessons = db.lessons.filter((l) => !importedIds.has(l.id));

    this.saveLocalOnly({
      ...db,
      units: [...filteredUnits, newUnit],
      lessons: [...filteredLessons, ...newLessons],
    });

    this.saveUnit(newUnit);
    newLessons.forEach((l) => this.saveLesson(l));

    return { unit: newUnit, lessonCount: newLessons.length };
  }

  // ===================== ROSTER MANAGEMENT =====================

  public bulkAddStudents(
    entries: Array<{
      firstName: string;
      lastName?: string;
      lastInitial?: string;
      className: string;
      yearGroup: YearGroup;
      customCode?: string;
    }>
  ): Student[] {
    const db = this.load();
    const existingCodes = new Set(db.students.map((s) => sanitiseLoginCode(s.code)));
    const added: Student[] = [];
    const nextClassStates = [...db.classStates];

    for (const entry of entries) {
      const requested = entry.customCode ? sanitiseLoginCode(entry.customCode) : '';
      const code =
        requested && !existingCodes.has(requested)
          ? requested
          : generateTypoProofCode(entry.className, entry.yearGroup, existingCodes);
      existingCodes.add(code);
      const first = entry.firstName.trim();
      const rawLast = (entry.lastName ?? entry.lastInitial ?? '').trim().replace(/\.$/, '');
      const formattedDisplay =
        rawLast.length === 1 ? `${first} ${rawLast.toUpperCase()}.` : `${first} ${rawLast}`.trim();

      const student: Student = {
        code,
        firstName: first,
        lastName: rawLast,
        displayName: formattedDisplay,
        className: entry.className.trim(),
        yearGroup: entry.yearGroup,
        active: true,
      };
      added.push(student);

      if (!nextClassStates.some((c) => c.className === student.className)) {
        const effectiveTerm = getEffectiveTermContext(db.settings.schedule).currentTerm;
        const matchingUnit =
          sortUnitsForTerm(db.units, student.yearGroup, effectiveTerm)[0] ??
          db.units.find((u) => !u.isArchived && u.yearGroup === student.yearGroup) ??
          db.units[0];
        const firstLesson = matchingUnit
          ? db.lessons
              .filter((l) => l.unitId === matchingUnit.id)
              .sort((a, b) => a.lessonNumber - b.lessonNumber)[0]
          : undefined;
        if (matchingUnit && firstLesson) {
          const newCs: ClassState = {
            className: student.className,
            yearGroup: student.yearGroup,
            activeUnitId: matchingUnit.id,
            activeLessonId: firstLesson.id,
          };
          nextClassStates.push(newCs);
          void this.upsertDoc('classStates', newCs.className, { ...newCs }, { ...newCs });
        }
      }
    }

    this.saveLocalOnly({
      ...db,
      students: [...db.students, ...added],
      classStates: nextClassStates,
    });
    added.forEach((s) => {
      void this.upsertDoc('students', s.code, { ...s }, {
        firstName: s.firstName,
        lastName: s.lastName,
        displayName: s.displayName,
        className: s.className,
        yearGroup: s.yearGroup,
        active: s.active,
      });
    });
    if (added.length > 0 && typeof fetch === 'function') {
      void apiClient.saveStaffRoster(added).catch(() => null);
    }
    return added;
  }

  /**
   * Non-destructively merges the authenticated server-side private school roster
   * (e.g. 483 NIS West Bay KS2 pupils across 21 classes) into local cache without
   * ever embedding pupil PII in the public client JS bundle.
   */
  public async hydrateServerRosterForStaff(): Promise<{
    ok: boolean;
    loadedCount: number;
    totalCount: number;
  }> {
    try {
      const res = await apiClient.fetchStaffRoster();
      if (!res.ok || !res.data?.ok || !Array.isArray(res.data.students)) {
        const cur = this.load();
        return { ok: false, loadedCount: 0, totalCount: cur.students.length };
      }
      const incoming = res.data.students;
      if (incoming.length === 0) {
        const cur = this.load();
        return { ok: true, loadedCount: 0, totalCount: cur.students.length };
      }

      const db = this.load();
      const byCode = new Map<string, Student>();
      for (const s of db.students) {
        byCode.set(sanitiseLoginCode(s.code), s);
      }

      let addedOrUpdated = 0;
      for (const raw of incoming) {
        const normCode = sanitiseLoginCode(raw.code);
        if (!normCode) continue;
        const existing = byCode.get(normCode);
        if (existing) {
          byCode.set(normCode, {
            ...existing,
            firstName: existing.firstName || raw.firstName,
            lastName: existing.lastName || raw.lastName,
            displayName: existing.displayName || raw.displayName,
            className: existing.className || raw.className,
            yearGroup: existing.yearGroup || raw.yearGroup,
          });
        } else {
          byCode.set(normCode, { ...raw, code: normCode });
          addedOrUpdated += 1;
        }
      }

      const mergedStudents = Array.from(byCode.values()).sort(
        (a, b) =>
          a.className.localeCompare(b.className, undefined, { numeric: true }) ||
          a.displayName.localeCompare(b.displayName)
      );
      const existingClassNames = new Set(db.classStates.map((c) => c.className));
      const missingClassStates = buildInitialClassStates(
        mergedStudents,
        db.units,
        db.lessons,
        db.settings.schedule
      ).filter((cs) => !existingClassNames.has(cs.className));

      if (addedOrUpdated > 0 || missingClassStates.length > 0) {
        this.saveLocalOnly({
          ...db,
          students: mergedStudents,
          classStates: [...db.classStates, ...missingClassStates].sort((a, b) =>
            a.className.localeCompare(b.className, undefined, { numeric: true })
          ),
        });
      }

      return { ok: true, loadedCount: addedOrUpdated, totalCount: mergedStudents.length };
    } catch {
      const cur = this.load();
      return { ok: false, loadedCount: 0, totalCount: cur.students.length };
    }
  }

  /**
   * Stores a single server-verified pupil record locally after passcode login
   * and ensures their class state exists so lesson views load immediately.
   */
  public upsertAuthenticatedPupil(student: Student): Student {
    const db = this.load();
    const normCode = sanitiseLoginCode(student.code);
    const canonicalDemo = SAMPLE_KS2_STUDENTS.find((s) => sanitiseLoginCode(s.code) === normCode);
    const existing = db.students.find((s) => sanitiseLoginCode(s.code) === normCode);
    const resolved: Student = canonicalDemo
      ? {
          ...(existing ?? {}),
          ...student,
          code: canonicalDemo.code,
          firstName: canonicalDemo.firstName,
          lastName: canonicalDemo.lastName,
          displayName: canonicalDemo.displayName,
          yearGroup: canonicalDemo.yearGroup,
          active: true,
        }
      : existing
        ? { ...existing, ...student, code: existing.code, active: student.active !== false }
        : { ...student, code: normCode || student.code, active: student.active !== false };

    const nextStudents = existing
      ? db.students.map((s) => (sanitiseLoginCode(s.code) === normCode ? resolved : s))
      : [...db.students, resolved];

    const existingClassState = db.classStates.find((c) => c.className === resolved.className);
    const activeUnitMatchesYear = existingClassState?.activeUnitId
      ? db.units.some(
          (u) => u.id === existingClassState.activeUnitId && u.yearGroup === resolved.yearGroup
        )
      : false;
    const needsFreshClassState =
      !existingClassState ||
      existingClassState.yearGroup !== resolved.yearGroup ||
      !activeUnitMatchesYear;

    const freshClassStates = needsFreshClassState
      ? buildInitialClassStates([resolved], db.units, db.lessons, db.settings.schedule)
      : [];
    const nextClassStates = needsFreshClassState
      ? [
          ...db.classStates.filter((c) => c.className !== resolved.className),
          ...freshClassStates,
        ]
      : db.classStates;

    this.saveLocalOnly({
      ...db,
      students: nextStudents,
      classStates: nextClassStates.sort((a, b) =>
        a.className.localeCompare(b.className, undefined, { numeric: true })
      ),
    });
    return resolved;
  }

  public toggleStudentActive(code: string, active: boolean): void {
    const db = this.load();
    let updated: Student | null = null;
    const nextStudents = db.students.map((s) => {
      if (s.code === code) {
        updated = { ...s, active };
        return updated;
      }
      return s;
    });
    this.saveLocalOnly({ ...db, students: nextStudents });
    if (updated) {
      const st = updated as Student;
      void this.upsertDoc('students', st.code, { ...st }, { active: st.active });
      if (typeof fetch === 'function') {
        void apiClient.saveStaffRoster([st]).catch(() => null);
      }
    }
  }

  private ensureClassStateForTarget(
    db: AfLDatabase,
    className: string,
    yearGroup: YearGroup
  ): ClassState[] {
    if (db.classStates.some((c) => c.className === className)) {
      return db.classStates;
    }
    const effectiveTerm = getEffectiveTermContext(db.settings.schedule).currentTerm;
    const matchingUnit =
      sortUnitsForTerm(db.units, yearGroup, effectiveTerm)[0] ??
      db.units.find((u) => !u.isArchived && u.yearGroup === yearGroup) ??
      db.units[0];
    const firstLesson = matchingUnit
      ? db.lessons
          .filter((l) => l.unitId === matchingUnit.id)
          .sort((a, b) => a.lessonNumber - b.lessonNumber)[0]
      : undefined;
    if (!matchingUnit || !firstLesson) return db.classStates;
    const newCs: ClassState = {
      className,
      yearGroup,
      activeUnitId: matchingUnit.id,
      activeLessonId: firstLesson.id,
    };
    void this.upsertDoc('classStates', newCs.className, { ...newCs }, { ...newCs });
    return [...db.classStates, newCs];
  }

  /**
   * Reallocates one or more students to a target class & year group while preserving
   * all AfL assessments, game scores, badges, house teams, and points cleanly.
   */
  public bulkTransferStudents(
    studentCodes: string[],
    targetClassName: string,
    targetYearGroup: YearGroup
  ): number {
    const cleanClass = targetClassName.trim().toUpperCase();
    if (!cleanClass || studentCodes.length === 0) return 0;
    const codeSet = new Set(studentCodes);
    const db = this.load();
    const updatedStudents: Student[] = [];

    const nextStudents = db.students.map((s) => {
      if (!codeSet.has(s.code)) return s;
      const next: Student = {
        ...s,
        className: cleanClass,
        yearGroup: targetYearGroup,
        active: true,
      };
      updatedStudents.push(next);
      return next;
    });

    if (updatedStudents.length === 0) return 0;

    const nextClassStates = this.ensureClassStateForTarget(db, cleanClass, targetYearGroup);
    const nextAssessments = db.assessments.map((a) =>
      codeSet.has(a.studentCode) ? { ...a, className: cleanClass } : a
    );
    const nextGameScores = db.gameScores.map((g) =>
      codeSet.has(g.studentCode) ? { ...g, className: cleanClass } : g
    );
    const nextSprintScores = db.sprintScores.map((sp) =>
      codeSet.has(sp.studentCode) ? { ...sp, className: cleanClass } : sp
    );

    this.saveLocalOnly({
      ...db,
      students: nextStudents,
      classStates: nextClassStates,
      assessments: nextAssessments,
      gameScores: nextGameScores,
      sprintScores: nextSprintScores,
    });

    updatedStudents.forEach((st) => {
      void this.upsertDoc('students', st.code, { ...st }, {
        className: st.className,
        yearGroup: st.yearGroup,
        active: st.active,
      });
    });
    if (typeof fetch === 'function') {
      void apiClient.saveStaffRoster(updatedStudents).catch(() => null);
    }
    return updatedStudents.length;
  }

  public archiveStudents(studentCodes: string[], active: boolean): number {
    if (studentCodes.length === 0) return 0;
    const codeSet = new Set(studentCodes);
    const db = this.load();
    const changed: Student[] = [];
    const nextStudents = db.students.map((s) => {
      if (!codeSet.has(s.code) || s.active === active) return s;
      const next = { ...s, active };
      changed.push(next);
      return next;
    });
    if (changed.length === 0) return 0;
    this.saveLocalOnly({ ...db, students: nextStudents });
    changed.forEach((st) => {
      void this.upsertDoc('students', st.code, { ...st }, { active: st.active });
    });
    if (typeof fetch === 'function') {
      void apiClient.saveStaffRoster(changed).catch(() => null);
    }
    return changed.length;
  }

  public permanentlyDeleteStudent(studentCode: string, actorName = 'Admin'): boolean {
    const db = this.load();
    const target = db.students.find((s) => s.code === studentCode);
    if (!target) return false;

    const stripTermKeys = <T,>(map: Record<string, T> | undefined): Record<string, T> => {
      const next: Record<string, T> = {};
      for (const [k, v] of Object.entries(map ?? {})) {
        if (!k.startsWith(`${studentCode}::`) && !k.endsWith(`::${studentCode}`) && k !== studentCode) {
          next[k] = v;
        }
      }
      return next;
    };

    const nextGamification = { ...(db.settings.schedule.pupilGamification ?? {}) };
    delete nextGamification[studentCode];
    const nextSendPassports = { ...(db.settings.schedule.sendPassports ?? {}) };
    delete nextSendPassports[studentCode];
    const nextStarterStreaks = { ...(db.settings.schedule.starterStreaksByStudent ?? {}) };
    delete nextStarterStreaks[studentCode];
    const nextTyping = { ...(db.settings.schedule.typingProgress ?? {}) };
    delete nextTyping[studentCode];
    const nextBebras = { ...(db.settings.schedule.bebrasProgress ?? {}) };
    delete nextBebras[studentCode];
    const nextArcadeClaims: Record<string, number> = {};
    for (const [dayKey, dayVal] of Object.entries(db.settings.schedule.arcadeHouseClaimsByDay ?? {})) {
      if (!dayKey.startsWith(`${studentCode}_`)) {
        nextArcadeClaims[dayKey] = dayVal;
      }
    }

    const nextSeatingPlans: Record<string, string[]> = {};
    for (const [cls, plan] of Object.entries(db.settings.schedule.labSeatingPlans ?? {})) {
      if (Array.isArray(plan)) {
        nextSeatingPlans[cls] = plan.map((occupant) => (occupant === studentCode ? '' : occupant));
      }
    }

    const nextHomework = (db.settings.schedule.homeworkAssignments ?? []).map((hw) => {
      if (!hw.submissions || !(studentCode in hw.submissions)) return hw;
      const cleanedSubs = { ...hw.submissions };
      delete cleanedSubs[studentCode];
      return { ...hw, submissions: cleanedSubs };
    });

    const nextExitPoll = db.settings.schedule.activeExitPoll
      ? {
          ...db.settings.schedule.activeExitPoll,
          studentVotes: Object.fromEntries(
            Object.entries(db.settings.schedule.activeExitPoll.studentVotes ?? {}).filter(
              ([code]) => code !== studentCode
            )
          ),
        }
      : db.settings.schedule.activeExitPoll;

    const nextVirtualClassroom = db.settings.schedule.virtualClassroom
      ? {
          ...db.settings.schedule.virtualClassroom,
          pupilStatuses: Object.fromEntries(
            Object.entries(db.settings.schedule.virtualClassroom.pupilStatuses ?? {}).filter(
              ([code]) => code !== studentCode
            )
          ),
        }
      : db.settings.schedule.virtualClassroom;

    const nextPlenaryRace = db.settings.schedule.plenaryRace
      ? {
          ...db.settings.schedule.plenaryRace,
          answeredByStudent: Object.fromEntries(
            Object.entries(db.settings.schedule.plenaryRace.answeredByStudent ?? {}).filter(
              ([code]) => code !== studentCode
            )
          ),
        }
      : db.settings.schedule.plenaryRace;

    const removedAssessments = db.assessments.filter((a) => a.studentCode === studentCode);
    const removedGameScores = db.gameScores.filter((g) => g.studentCode === studentCode);
    const removedSprintScores = db.sprintScores.filter((sp) => sp.studentCode === studentCode);
    const removedNotes = db.teacherNotes.filter((n) => n.studentCode === studentCode);
    const removedAids = db.assignedAids.filter((a) => a.targetType === 'pupil' && a.targetId === studentCode);
    const removedSubmissions = (db.settings.schedule.pupilSubmissions ?? []).filter((s) => s.studentCode === studentCode);
    const removedBehaviours = (db.settings.schedule.behaviourRecords ?? []).filter((b) => b.studentCode === studentCode);
    const removedFeedback = (db.settings.schedule.lessonFeedback ?? []).filter((f) => f.studentCode === studentCode);
    const removedObs = (db.settings.schedule.labObservations ?? []).filter((o) => o.studentCode === studentCode);
    const removedBugs = (db.settings.schedule.bugJournalEntries ?? []).filter((b) => b.studentCode === studentCode);
    const removedAlerts = (db.settings.schedule.safeguardingAlerts ?? []).filter((a) => a.studentCode === studentCode);
    const removedVoiceNotes = (db.settings.schedule.voiceNotes ?? []).filter((vn) => vn.studentCode === studentCode);

    const nextSchedule: ScheduleSettings = {
      ...db.settings.schedule,
      termMarkOverrides: stripTermKeys(db.settings.schedule.termMarkOverrides),
      termAchievementOverrides: stripTermKeys(db.settings.schedule.termAchievementOverrides),
      termEffortOverrides: stripTermKeys(db.settings.schedule.termEffortOverrides),
      unitBaselines: stripTermKeys(db.settings.schedule.unitBaselines),
      behaviourRecords: (db.settings.schedule.behaviourRecords ?? []).filter(
        (b) => b.studentCode !== studentCode
      ),
      lessonFeedback: (db.settings.schedule.lessonFeedback ?? []).filter(
        (f) => f.studentCode !== studentCode
      ),
      parentReceipts: (db.settings.schedule.parentReceipts ?? []).filter(
        (r) => r.studentCode !== studentCode
      ),
      directMessages: (db.settings.schedule.directMessages ?? []).filter(
        (m) => m.studentCode !== studentCode
      ),
      pupilSubmissions: (db.settings.schedule.pupilSubmissions ?? []).filter(
        (sub) => sub.studentCode !== studentCode
      ),
      voiceNotes: (db.settings.schedule.voiceNotes ?? []).filter(
        (vn) => vn.studentCode !== studentCode
      ),
      bugJournalEntries: (db.settings.schedule.bugJournalEntries ?? []).filter(
        (b) => b.studentCode !== studentCode
      ),
      teacherAwards: (db.settings.schedule.teacherAwards ?? []).filter(
        (aw) => aw.studentCode !== studentCode
      ),
      starOfTheWeekHistory: (db.settings.schedule.starOfTheWeekHistory ?? []).filter(
        (sw) => sw.studentCode !== studentCode
      ),
      labObservations: (db.settings.schedule.labObservations ?? []).filter(
        (obs) => obs.studentCode !== studentCode
      ),
      safeguardingAlerts: (db.settings.schedule.safeguardingAlerts ?? []).filter(
        (sg) => sg.studentCode !== studentCode
      ),
      adaptiveRagPacks: (db.settings.schedule.adaptiveRagPacks ?? []).filter(
        (pk) => pk.studentCode !== studentCode
      ),
      pupilActivityLogs: (db.settings.schedule.pupilActivityLogs ?? []).filter(
        (lg) => lg.studentCode !== studentCode
      ),
      onlineExamAttempts: (db.settings.schedule.onlineExamAttempts ?? []).filter(
        (at) => at.studentCode !== studentCode
      ),
      showcaseItems: (db.settings.schedule.showcaseItems ?? []).filter(
        (it) => it.studentCode !== studentCode
      ),
      showcaseCritiques: (db.settings.schedule.showcaseCritiques ?? []).filter(
        (cr) => cr.fromStudentCode !== studentCode
      ),
      catchUpCompletions: (db.settings.schedule.catchUpCompletions ?? []).filter(
        (cc) => cc.studentCode !== studentCode
      ),
      esafetyPledges: (db.settings.schedule.esafetyPledges ?? []).filter(
        (ep) => ep.studentCode !== studentCode
      ),
      digitalLeaders: (db.settings.schedule.digitalLeaders ?? []).filter(
        (dl) => dl.studentCode !== studentCode
      ),
      recycleBin: (db.settings.schedule.recycleBin ?? []).filter(
        (rb) => rb.id !== studentCode && !String(rb.label || '').includes(studentCode)
      ),
      starterStreaksByStudent: nextStarterStreaks,
      arcadeHouseClaimsByDay: nextArcadeClaims,
      homeworkAssignments: nextHomework,
      typingProgress: nextTyping,
      bebrasProgress: nextBebras,
      labSeatingPlans: nextSeatingPlans,
      activeExitPoll: nextExitPoll,
      virtualClassroom: nextVirtualClassroom,
      plenaryRace: nextPlenaryRace,
      pupilGamification: nextGamification,
      sendPassports: nextSendPassports,
    };

    this.saveLocalOnly({
      ...db,
      students: db.students.filter((s) => s.code !== studentCode),
      assessments: db.assessments.filter((a) => a.studentCode !== studentCode),
      gameScores: db.gameScores.filter((g) => g.studentCode !== studentCode),
      sprintScores: db.sprintScores.filter((sp) => sp.studentCode !== studentCode),
      teacherNotes: db.teacherNotes.filter((n) => n.studentCode !== studentCode),
      assignedAids: db.assignedAids.filter(
        (a) => !(a.targetType === 'pupil' && a.targetId === studentCode)
      ),
      settings: {
        ...db.settings,
        schedule: nextSchedule,
      },
    });
    this.persistSchedule(nextSchedule);
    void this.removeDoc('students', studentCode);
    void this.removeDoc('pupilGamification', studentCode);
    removedAssessments.forEach((a) => void this.removeDoc('assessments', a.id));
    removedGameScores.forEach((g) => void this.removeDoc('gameScores', g.id));
    removedSprintScores.forEach((s) => void this.removeDoc('sprintScores', s.id));
    removedNotes.forEach((n) => void this.removeDoc('teacherNotes', n.id));
    removedAids.forEach((a) => void this.removeDoc('assignedAids', a.id));
    removedSubmissions.forEach((s) => void this.removeDoc('pupilSubmissions', s.id));
    removedBehaviours.forEach((b) => void this.removeDoc('behaviourRecords', b.id));
    removedFeedback.forEach((f) => void this.removeDoc('lessonFeedback', f.id));
    removedObs.forEach((o) => void this.removeDoc('labObservations', o.id));
    removedBugs.forEach((b) => void this.removeDoc('bugJournalEntries', b.id));
    removedAlerts.forEach((a) => void this.removeDoc('safeguardingAlerts', a.id));
    removedVoiceNotes.forEach((vn) => void this.removeDoc('voiceNotes', vn.id));

    if (typeof fetch === 'function') {
      void apiClient.eraseStudentServer(studentCode).catch(() => null);
    }
    this.recordGovernanceAuditEvent({
      action: 'Permanent student data erasure (PDPPL)',
      category: 'privacy',
      actorName,
      actorRole: 'admin',
      targetId: studentCode,
      detail: 'Cascaded erasure across all local stores, Firestore subcollections, and server roster.',
    });
    this.logPlatformActivity({
      actorRole: 'teacher',
      actorName,
      category: 'teacher',
      action: 'Permanent student data erasure (PDPPL)',
      detail: `Removed ${studentCode} and cascaded across all records, portfolio, SEND, safeguarding & voice notes.`,
    });
    return true;
  }

  /**
   * Executes whole-class promotion rules (e.g. 3A -> 4A, 6A -> Archive) atomically
   * so Year 3 -> 4 -> 5 -> 6 transitions never collide mid-update.
   */
  public applyWholeClassPromotion(rules: ClassPromotionRule[]): {
    promotedCount: number;
    archivedCount: number;
  } {
    const db = this.load();
    const ruleBySource = new Map(rules.map((r) => [r.sourceClassName, r]));
    let promotedCount = 0;
    let archivedCount = 0;
    const touched: Student[] = [];
    let nextClassStates = [...db.classStates];

    const nextStudents = db.students.map((s) => {
      if (!s.active) return s;
      const rule = ruleBySource.get(s.className);
      if (!rule) return s;

      if (rule.targetYearGroup === 'Archive') {
        archivedCount += 1;
        const archived: Student = { ...s, active: false };
        touched.push(archived);
        return archived;
      }

      const cleanTarget = rule.targetClassName.trim().toUpperCase();
      if (!cleanTarget) return s;
      promotedCount += 1;
      const promoted: Student = {
        ...s,
        className: cleanTarget,
        yearGroup: rule.targetYearGroup,
        active: true,
      };
      touched.push(promoted);
      return promoted;
    });

    for (const rule of rules) {
      if (rule.targetYearGroup !== 'Archive' && rule.targetClassName.trim()) {
        nextClassStates = this.ensureClassStateForTarget(
          { ...db, classStates: nextClassStates },
          rule.targetClassName.trim().toUpperCase(),
          rule.targetYearGroup
        );
      }
    }

    this.saveLocalOnly({
      ...db,
      students: nextStudents,
      classStates: nextClassStates,
    });

    touched.forEach((st) => {
      void this.upsertDoc('students', st.code, { ...st }, {
        className: st.className,
        yearGroup: st.yearGroup,
        active: st.active,
      });
    });
    if (touched.length > 0 && typeof fetch === 'function') {
      void apiClient.saveStaffRoster(touched).catch(() => null);
    }

    return { promotedCount, archivedCount };
  }

  /**
   * Applies validated bulk CSV rows: adds new students, transfers existing students across classes,
   * and updates names/houses while keeping passcodes and assessment histories intact.
   */
  public applyBulkStudentCsv(rows: ParsedStudentCsvRow[]): {
    addedCount: number;
    transferredCount: number;
    updatedCount: number;
  } {
    let addedCount = 0;
    let transferredCount = 0;
    let updatedCount = 0;

    const toAdd = rows.filter((r) => r.action === 'add');
    if (toAdd.length > 0) {
      const created = this.bulkAddStudents(
        toAdd.map((r) => ({
          firstName: r.firstName,
          lastName: r.lastName,
          className: r.className,
          yearGroup: r.yearGroup,
          customCode: r.code,
        }))
      );
      addedCount = created.length;
      created.forEach((st, idx) => {
        const house = toAdd[idx]?.houseTeam;
        if (house) {
          this.updateStudentProfile(st.code, { houseTeam: house });
        }
      });
    }

    const toModify = rows.filter(
      (r) => (r.action === 'transfer' || r.action === 'update') && r.code
    );
    if (toModify.length > 0) {
      const db = this.load();
      let nextClassStates = [...db.classStates];
      const byCode = new Map(toModify.map((r) => [r.code!, r]));
      const touched: Student[] = [];

      const nextStudents = db.students.map((s) => {
        const row = byCode.get(s.code);
        if (!row) return s;
        if (row.action === 'transfer') transferredCount += 1;
        else updatedCount += 1;

        const first = row.firstName.trim() || s.firstName || s.displayName;
        const last = row.lastName.trim();
        const displayName = last ? `${first} ${last}`.trim() : s.displayName;
        const nextProfile = row.houseTeam
          ? sanitiseStudentProfile({
              ...(s.profile ?? {}),
              houseTeam: row.houseTeam,
              updatedAt: new Date().toISOString(),
            })
          : s.profile;

        const updated: Student = {
          ...s,
          firstName: first,
          lastName: last || s.lastName,
          displayName,
          className: row.className,
          yearGroup: row.yearGroup,
          active: true,
          ...(nextProfile ? { profile: nextProfile } : {}),
        };
        touched.push(updated);
        return updated;
      });

      for (const row of toModify) {
        nextClassStates = this.ensureClassStateForTarget(
          { ...db, classStates: nextClassStates },
          row.className,
          row.yearGroup
        );
      }

      this.saveLocalOnly({
        ...db,
        students: nextStudents,
        classStates: nextClassStates,
      });

      touched.forEach((st) => {
        void this.upsertDoc('students', st.code, { ...st }, {
          firstName: st.firstName,
          lastName: st.lastName,
          displayName: st.displayName,
          className: st.className,
          yearGroup: st.yearGroup,
          active: st.active,
          profile: st.profile,
        });
      });
      if (touched.length > 0 && typeof fetch === 'function') {
        void apiClient.saveStaffRoster(touched).catch(() => null);
      }
    }

    return { addedCount, transferredCount, updatedCount };
  }

  // ===================== TEACHER & STUDENT PROFILES =====================

  public getTeacherProfile(): TeacherProfile {
    const db = this.load();
    return sanitiseTeacherProfile(db.settings.teacherProfile);
  }

  public updateTeacherProfile(patch: Partial<TeacherProfile>): TeacherProfile {
    const db = this.load();
    const current = sanitiseTeacherProfile(db.settings.teacherProfile);
    const next = sanitiseTeacherProfile({
      ...current,
      ...patch,
      updatedAt: new Date().toISOString(),
    });
    this.saveLocalOnly({
      ...db,
      settings: {
        ...db.settings,
        teacherProfile: next,
      },
    });
    const uid = this.schoolUid();
    if (this.isCloudActive() && uid) {
      void updateDoc(doc(firestoreDb, 'schools', uid), {
        schoolName: next.schoolName,
        teacherName: next.displayName,
        teacherProfile: next,
        updatedAt: serverTimestamp(),
      }).catch((error) => {
        try {
          handleFirestoreError(error, OperationType.UPDATE, `schools/${uid}`);
        } catch {
          // Local copy already persisted
        }
      });
    }
    return next;
  }

  public updateStudentProfile(studentCode: string, patch: Partial<StudentProfile>): StudentProfile | null {
    const db = this.load();
    let updatedStudent: Student | null = null;
    const nextStudents = db.students.map((s) => {
      if (s.code !== studentCode) return s;
      // Preserve saved classroom points & history unless explicitly supplied
      const safePatch: Partial<StudentProfile> = { ...patch };
      if (safePatch.classroomPoints === undefined && s.profile?.classroomPoints !== undefined) {
        safePatch.classroomPoints = s.profile.classroomPoints;
      }
      if (
        safePatch.classroomPointHistory === undefined &&
        s.profile?.classroomPointHistory !== undefined
      ) {
        safePatch.classroomPointHistory = s.profile.classroomPointHistory;
      }
      const merged = sanitiseStudentProfile({
        ...(s.profile ?? {}),
        ...safePatch,
        updatedAt: new Date().toISOString(),
      });
      updatedStudent = { ...s, profile: merged };
      return updatedStudent;
    });
    if (!updatedStudent) return null;
    this.saveLocalOnly({ ...db, students: nextStudents });
    const st = updatedStudent as Student;
    void this.upsertDoc('students', st.code, { ...st }, { profile: st.profile });
    return st.profile ?? null;
  }

  public awardClassroomPoints(params: {
    studentCode: string;
    points: number;
    reason?: string;
    lessonId?: string;
    lessonTitle?: string;
  }): { totalPoints: number; award: ClassroomPointAward } | null {
    const db = this.load();
    const cleanPoints = Math.max(1, Math.min(25, Math.round(params.points)));
    const now = new Date().toISOString();
    const award: ClassroomPointAward = {
      id: `pts_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      points: cleanPoints,
      reason: (params.reason?.trim() || 'Live Class Q&A Spotlight').slice(0, 140),
      ...(params.lessonId ? { lessonId: params.lessonId } : {}),
      ...(params.lessonTitle ? { lessonTitle: params.lessonTitle.slice(0, 120) } : {}),
      awardedAt: now,
    };

    let updatedStudent: Student | null = null;
    const nextStudents = db.students.map((s) => {
      if (s.code !== params.studentCode) return s;
      const currentProfile = sanitiseStudentProfile(s.profile);
      const nextPoints = (currentProfile.classroomPoints ?? 0) + cleanPoints;
      const nextHistory = [award, ...(currentProfile.classroomPointHistory ?? [])].slice(0, 50);
      const merged = sanitiseStudentProfile({
        ...currentProfile,
        classroomPoints: nextPoints,
        classroomPointHistory: nextHistory,
        updatedAt: now,
      });
      updatedStudent = { ...s, profile: merged };
      return updatedStudent;
    });

    if (!updatedStudent) return null;
    const st = updatedStudent as Student;
    this.saveLocalOnly({ ...db, students: nextStudents });
    void this.upsertDoc('students', st.code, { ...st }, { profile: st.profile });

    // Notify the pupil so they see their newly earned classroom points right away
    this.pushNotification({
      audience: 'student',
      targetId: st.code,
      kind: 'award',
      title: `+${cleanPoints} Classroom ${cleanPoints === 1 ? 'Point' : 'Points'}!`,
      body: `${award.reason}${params.lessonTitle ? ` (${params.lessonTitle})` : ''} — saved to your Computing profile!`,
      lessonId: params.lessonId,
      studentCode: st.code,
    });

    return {
      totalPoints: st.profile?.classroomPoints ?? cleanPoints,
      award,
    };
  }

  public undoClassroomPointAward(studentCode: string, awardId: string): number | null {
    const db = this.load();
    let updatedStudent: Student | null = null;
    const nextStudents = db.students.map((s) => {
      if (s.code !== studentCode) return s;
      const currentProfile = sanitiseStudentProfile(s.profile);
      const history = currentProfile.classroomPointHistory ?? [];
      const target = history.find((item) => item.id === awardId);
      if (!target) return s;
      const nextPoints = Math.max(0, (currentProfile.classroomPoints ?? 0) - target.points);
      const nextHistory = history.filter((item) => item.id !== awardId);
      const merged = sanitiseStudentProfile({
        ...currentProfile,
        classroomPoints: nextPoints,
        classroomPointHistory: nextHistory,
        updatedAt: new Date().toISOString(),
      });
      updatedStudent = { ...s, profile: merged };
      return updatedStudent;
    });

    if (!updatedStudent) return null;
    const st = updatedStudent as Student;
    this.saveLocalOnly({ ...db, students: nextStudents });
    void this.upsertDoc('students', st.code, { ...st }, { profile: st.profile });
    return st.profile?.classroomPoints ?? 0;
  }

  public awardWholeClassPoints(params: {
    className: string;
    points: number;
    reason?: string;
    lessonId?: string;
    lessonTitle?: string;
  }): number {
    const db = this.load();
    const cleanPoints = Math.max(1, Math.min(25, Math.round(params.points)));
    const now = new Date().toISOString();
    const cleanReason = (params.reason?.trim() || 'Whole-Class Computing Bonus').slice(0, 140);
    const updatedStudents: Student[] = [];

    const nextStudents = db.students.map((s) => {
      if (!s.active || s.className !== params.className) return s;
      const currentProfile = sanitiseStudentProfile(s.profile);
      const award: ClassroomPointAward = {
        id: `pts_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        points: cleanPoints,
        reason: cleanReason,
        ...(params.lessonId ? { lessonId: params.lessonId } : {}),
        ...(params.lessonTitle ? { lessonTitle: params.lessonTitle.slice(0, 120) } : {}),
        awardedAt: now,
      };
      const merged = sanitiseStudentProfile({
        ...currentProfile,
        classroomPoints: (currentProfile.classroomPoints ?? 0) + cleanPoints,
        classroomPointHistory: [award, ...(currentProfile.classroomPointHistory ?? [])].slice(0, 50),
        updatedAt: now,
      });
      const updated = { ...s, profile: merged };
      updatedStudents.push(updated);
      return updated;
    });

    if (updatedStudents.length === 0) return 0;
    this.saveLocalOnly({ ...db, students: nextStudents });
    for (const st of updatedStudents) {
      void this.upsertDoc('students', st.code, { ...st }, { profile: st.profile });
    }

    this.pushNotification({
      audience: 'class',
      targetId: params.className,
      kind: 'award',
      title: `Class ${params.className}: +${cleanPoints} Bonus Points!`,
      body: `${cleanReason} — added to every pupil's profile!`,
      lessonId: params.lessonId,
    });

    return updatedStudents.length;
  }

  /**
   * Awards teacher-given Class Points directly to a class team (e.g. Class 3B, 4E, 5G, 6T).
   * Persists in ScheduleSettings so both Teacher & Pupil portals reflect live Class Points.
   * Optionally also awards individual Classroom Points to every pupil in that class.
   */
  public awardClassPoints(params: {
    className: string;
    points: number;
    reason?: string;
    lessonId?: string;
    lessonTitle?: string;
    alsoAwardPupils?: boolean;
  }): { totalClassPoints: number; award: ClassPointAward; pupilCount: number } | null {
    const cleanClass = params.className.trim().slice(0, 60);
    if (!cleanClass) return null;
    const cleanPoints = Math.max(1, Math.min(50, Math.round(params.points)));
    const now = new Date().toISOString();
    const db = this.load();
    const teacherName =
      db.settings.teacherProfile?.displayName || 'Computing Teacher';
    const cleanReason = (params.reason?.trim() || 'Superb Whole-Class Teamwork').slice(0, 140);

    const award: ClassPointAward = {
      id: `cpts_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      className: cleanClass,
      points: cleanPoints,
      reason: cleanReason,
      awardedBy: teacherName.slice(0, 80),
      ...(params.lessonId ? { lessonId: params.lessonId } : {}),
      ...(params.lessonTitle ? { lessonTitle: params.lessonTitle.slice(0, 120) } : {}),
      awardedAt: now,
    };

    const existingMap = db.settings.schedule.classPointsByClass ?? {};
    const nextTotal = Math.min(99999, (existingMap[cleanClass] ?? 0) + cleanPoints);
    const nextMap: Record<string, number> = {
      ...existingMap,
      [cleanClass]: nextTotal,
    };
    const nextHistory = [award, ...(db.settings.schedule.classPointHistory ?? [])].slice(0, 150);

    this.persistSchedule({
      ...db.settings.schedule,
      classPointsByClass: nextMap,
      classPointHistory: nextHistory,
    });

    let pupilCount = 0;
    if (params.alsoAwardPupils) {
      pupilCount = this.awardWholeClassPoints({
        className: cleanClass,
        points: Math.min(25, cleanPoints),
        reason: `Class Points Bonus: ${cleanReason}`,
        lessonId: params.lessonId,
        lessonTitle: params.lessonTitle,
      });
    } else {
      this.pushNotification({
        audience: 'class',
        targetId: cleanClass,
        kind: 'award',
        title: `Class ${cleanClass} earned +${cleanPoints} Class ${cleanPoints === 1 ? 'Point' : 'Points'}!`,
        body: `${cleanReason} — Class ${cleanClass} now has ${nextTotal} Class Points!`,
        lessonId: params.lessonId,
      });
    }

    this.logPlatformActivity({
      actorRole: 'teacher',
      actorName: teacherName,
      category: 'teacher',
      action: `Awarded +${cleanPoints} Class Points to Class ${cleanClass}`,
      detail: cleanReason,
      className: cleanClass,
    });

    return { totalClassPoints: nextTotal, award, pupilCount };
  }

  public undoClassPointAward(awardId: string): number | null {
    const db = this.load();
    const history = db.settings.schedule.classPointHistory ?? [];
    const target = history.find((item) => item.id === awardId);
    if (!target) return null;

    const existingMap = db.settings.schedule.classPointsByClass ?? {};
    const nextTotal = Math.max(0, (existingMap[target.className] ?? 0) - target.points);
    const nextMap: Record<string, number> = {
      ...existingMap,
      [target.className]: nextTotal,
    };

    this.persistSchedule({
      ...db.settings.schedule,
      classPointsByClass: nextMap,
      classPointHistory: history.filter((item) => item.id !== awardId),
    });

    return nextTotal;
  }

  public awardHouseBonusPoints(params: {
    house: SchoolHouseId;
    points: number;
    reason?: string;
  }): number {
    const db = this.load();
    const cleanPoints = Math.max(-25, Math.min(50, Math.round(params.points)));
    const existing = db.settings.schedule.houseBonusPoints ?? {};
    const nextTotal = Math.max(0, Math.min(99999, (existing[params.house] ?? 0) + cleanPoints));
    this.persistSchedule({
      ...db.settings.schedule,
      houseBonusPoints: {
        ...existing,
        [params.house]: nextTotal,
      },
    });
    return nextTotal;
  }

  public resetHouseBonusPoints(): void {
    const db = this.load();
    this.persistSchedule({
      ...db.settings.schedule,
      houseBonusPoints: { Bell: 0, Wright: 0, Edison: 0, Curie: 0 },
    });
  }

  public archiveAndResetTermPoints(termLabel: string): TermPointsArchive {
    const db = this.load();
    const now = new Date().toISOString();
    const activeWithPts = db.students
      .filter((s) => s.active && (s.profile?.classroomPoints ?? 0) > 0)
      .sort((a, b) => (b.profile?.classroomPoints ?? 0) - (a.profile?.classroomPoints ?? 0));

    const totalPoints = activeWithPts.reduce(
      (sum, s) => sum + (s.profile?.classroomPoints ?? 0),
      0
    );

    const archive: TermPointsArchive = {
      id: `arch_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      termLabel: termLabel.trim().slice(0, 60) || db.settings.schedule.activeTerm,
      archivedAt: now,
      totalPoints,
      topStudents: activeWithPts.slice(0, 12).map((s) => ({
        studentCode: s.code,
        studentName: s.displayName,
        className: s.className,
        points: s.profile?.classroomPoints ?? 0,
      })),
    };

    const touched: Student[] = [];
    const nextStudents = db.students.map((s) => {
      if ((s.profile?.classroomPoints ?? 0) === 0 && (s.profile?.classroomPointHistory?.length ?? 0) === 0) {
        return s;
      }
      const merged = sanitiseStudentProfile({
        ...(s.profile ?? {}),
        classroomPoints: 0,
        classroomPointHistory: [],
        updatedAt: now,
      });
      const updated = { ...s, profile: merged };
      touched.push(updated);
      return updated;
    });

    const existingArchives = db.settings.schedule.termPointsArchives ?? [];
    const nextSchedule: ScheduleSettings = {
      ...db.settings.schedule,
      termPointsArchives: [archive, ...existingArchives].slice(0, 24),
      classPointsByClass: {},
      classPointHistory: [],
      houseBonusPoints: { Bell: 0, Wright: 0, Edison: 0, Curie: 0 },
    };

    this.saveLocalOnly({
      ...db,
      students: nextStudents,
      settings: {
        ...db.settings,
        schedule: nextSchedule,
      },
    });
    this.persistSchedule(nextSchedule);
    for (const st of touched) {
      void this.upsertDoc('students', st.code, { ...st }, { profile: st.profile });
    }
    return archive;
  }

  public saveTeacherLessonReflection(params: {
    className: string;
    lessonId: string;
    lessonTitle: string;
    note: string;
    labIssue?: string;
    labIssueResolved?: boolean;
  }): LessonReflectionNote {
    const db = this.load();
    const id = `${params.className}::${params.lessonId}`;
    const existing = db.settings.schedule.lessonReflections ?? {};
    const record: LessonReflectionNote = {
      id,
      className: params.className,
      lessonId: params.lessonId,
      lessonTitle: params.lessonTitle.trim().slice(0, 120),
      note: params.note.trim().slice(0, 600),
      ...(params.labIssue?.trim() ? { labIssue: params.labIssue.trim().slice(0, 200) } : {}),
      labIssueResolved: Boolean(params.labIssueResolved),
      updatedAt: new Date().toISOString(),
    };
    this.persistSchedule({
      ...db.settings.schedule,
      lessonReflections: {
        ...existing,
        [id]: record,
      },
    });
    return record;
  }

  public toggleLabIssueResolved(reflectionId: string): void {
    const db = this.load();
    const existing = db.settings.schedule.lessonReflections ?? {};
    const current = existing[reflectionId];
    if (!current) return;
    this.persistSchedule({
      ...db.settings.schedule,
      lessonReflections: {
        ...existing,
        [reflectionId]: {
          ...current,
          labIssueResolved: !current.labIssueResolved,
          updatedAt: new Date().toISOString(),
        },
      },
    });
  }

  public deleteLessonReflection(reflectionId: string): void {
    const db = this.load();
    const existing = { ...(db.settings.schedule.lessonReflections ?? {}) };
    if (!(reflectionId in existing)) return;
    delete existing[reflectionId];
    this.persistSchedule({
      ...db.settings.schedule,
      lessonReflections: existing,
    });
  }

  public crownStarOfTheWeek(params: {
    weekKey: string;
    weekLabel: string;
    yearGroup: YearGroup;
    student: Student;
    score: number;
    breakdown: string;
    reason?: string;
    awardBonusPoints?: boolean;
  }): StarOfTheWeekRecord {
    const db = this.load();
    const now = new Date().toISOString();
    const record: StarOfTheWeekRecord = {
      id: `sotw_${params.weekKey}_${params.yearGroup.replace(/\s+/g, '')}`,
      weekKey: params.weekKey,
      weekLabel: params.weekLabel,
      yearGroup: params.yearGroup,
      studentCode: params.student.code,
      studentName: params.student.displayName,
      className: params.student.className,
      score: Math.round(params.score),
      breakdown: params.breakdown.slice(0, 180),
      reason: (
        params.reason?.trim() ||
        `Outstanding Computing activities, mastery, and classroom points in ${params.yearGroup}!`
      ).slice(0, 220),
      awardedAt: now,
    };

    const existing = (db.settings.schedule.starOfTheWeekHistory ?? []).filter(
      (r) => !(r.weekKey === params.weekKey && r.yearGroup === params.yearGroup)
    );
    this.persistSchedule({
      ...db.settings.schedule,
      starOfTheWeekHistory: [record, ...existing].slice(0, 120),
    });

    if (params.awardBonusPoints !== false) {
      this.awardClassroomPoints({
        studentCode: params.student.code,
        points: 5,
        reason: `Computing Star of the Week (${params.yearGroup})`,
      });
    } else {
      this.pushNotification({
        audience: 'student',
        targetId: params.student.code,
        kind: 'award',
        title: `Computing Star of the Week — ${params.yearGroup}!`,
        body: record.reason,
        studentCode: params.student.code,
      });
    }

    return record;
  }

  public startExitPoll(params: {
    className: string;
    lessonId: string;
    question: string;
    mode: 'thumbs' | 'abcd';
    options: string[];
  }): ProjectorExitPoll {
    const db = this.load();
    const poll: ProjectorExitPoll = {
      id: `poll_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      className: params.className,
      lessonId: params.lessonId,
      question: params.question.trim().slice(0, 200),
      mode: params.mode,
      options: params.options.map((o) => o.trim().slice(0, 90)),
      manualCounts: params.options.map(() => 0),
      studentVotes: {},
      isOpen: true,
      createdAt: new Date().toISOString(),
    };
    this.persistSchedule({
      ...db.settings.schedule,
      activeExitPoll: poll,
    });
    return poll;
  }

  public voteExitPoll(studentCode: string, optionIndex: number): void {
    const db = this.load();
    const poll = db.settings.schedule.activeExitPoll;
    if (!poll || !poll.isOpen) return;
    if (optionIndex < 0 || optionIndex >= poll.options.length) return;
    this.persistSchedule({
      ...db.settings.schedule,
      activeExitPoll: {
        ...poll,
        studentVotes: {
          ...poll.studentVotes,
          [studentCode]: optionIndex,
        },
      },
    });
    this.awardActivityReward(studentCode, {
      activityKey: `exitpoll_${poll.id}`,
      label: 'Answered Live Class Exit Poll',
      coins: 12,
      gems: 0,
      xpBonus: 15,
    });
    void apiClient.broadcastExitPollVote({ studentCode, optionIndex }).catch(() => {});
  }

  public adjustExitPollManualCount(optionIndex: number, delta: number): void {
    const db = this.load();
    const poll = db.settings.schedule.activeExitPoll;
    if (!poll) return;
    if (optionIndex < 0 || optionIndex >= poll.options.length) return;
    const nextManual = [...poll.manualCounts];
    nextManual[optionIndex] = Math.max(0, (nextManual[optionIndex] ?? 0) + delta);
    this.persistSchedule({
      ...db.settings.schedule,
      activeExitPoll: {
        ...poll,
        manualCounts: nextManual,
      },
    });
  }

  public closeExitPoll(): void {
    const db = this.load();
    const poll = db.settings.schedule.activeExitPoll;
    if (!poll) return;
    this.persistSchedule({
      ...db.settings.schedule,
      activeExitPoll: {
        ...poll,
        isOpen: false,
      },
    });
  }

  public clearExitPoll(): void {
    const db = this.load();
    if (!db.settings.schedule.activeExitPoll) return;
    this.persistSchedule({
      ...db.settings.schedule,
      activeExitPoll: null,
    });
  }

  // ===========================================================================
  // LEGACY REWARD CACHE & CLASSROOM REWARD BOOTH (DISABLED IN UI)
  // (Auto-synced via schools/{uid}.schedule in Firestore + localStorage fallback)
  // ===========================================================================
  public getPupilGamification(studentCode: string): PupilGamificationState {
    const db = this.load();
    const existing = db.settings.schedule.pupilGamification?.[studentCode];
    const defaults = createDefaultGamificationState();
    if (!existing) return defaults;
    const hydrated: PupilGamificationState = {
      ...defaults,
      ...existing,
      gameHighScores: {
        ...defaults.gameHighScores,
        ...(existing.gameHighScores ?? {}),
      },
      hatchedBirds: Array.isArray(existing.hatchedBirds) ? existing.hatchedBirds : [],
      seenQuestionIds: Array.isArray(existing.seenQuestionIds) ? existing.seenQuestionIds : [],
      recentAccuracyWindow: Array.isArray(existing.recentAccuracyWindow)
        ? existing.recentAccuracyWindow
        : [],
      lessonStepsCompleted: existing.lessonStepsCompleted ?? {},
      claimedActivityKeys: Array.isArray(existing.claimedActivityKeys)
        ? existing.claimedActivityKeys
        : [],
      claimedPathwayIds: Array.isArray(existing.claimedPathwayIds)
        ? existing.claimedPathwayIds
        : [],
      claimedClassChests: Array.isArray(existing.claimedClassChests)
        ? existing.claimedClassChests
        : [],
      claimedSetBonusIds: Array.isArray(existing.claimedSetBonusIds)
        ? existing.claimedSetBonusIds
        : [],
      recentRewards: Array.isArray(existing.recentRewards) ? existing.recentRewards : [],
      ownedMarketPerks: Array.isArray(existing.ownedMarketPerks) ? existing.ownedMarketPerks : [],
      abilityTier: existing.abilityTier ?? 'core',
      tradesCompleted: existing.tradesCompleted ?? 0,
      activityXpBonus: existing.activityXpBonus ?? 0,
    };
    const verified = verifyAndSanitiseGamificationState(studentCode, hydrated);
    if (verified.tampered) {
      // Automatically repair and re-sign tampered client state so forged points/birds cannot persist
      this.savePupilGamification(studentCode, verified.state);
    }
    return verified.state;
  }

  private savePupilGamification(studentCode: string, next: PupilGamificationState): void {
    const db = this.load();
    const all = { ...(db.settings.schedule.pupilGamification ?? {}) };
    const signed = signGamificationState(studentCode, {
      ...next,
      hatchedBirds: next.hatchedBirds.slice(0, 60),
      seenQuestionIds: (next.seenQuestionIds ?? []).slice(-100),
      recentAccuracyWindow: (next.recentAccuracyWindow ?? []).slice(-8),
      claimedActivityKeys: (next.claimedActivityKeys ?? []).slice(-140),
      recentRewards: (next.recentRewards ?? []).slice(0, 16),
      updatedAt: new Date().toISOString(),
    });
    all[studentCode] = signed;
    this.persistSchedule({
      ...db.settings.schedule,
      pupilGamification: all,
    });
    void this.upsertDoc(
      'pupilGamification',
      studentCode,
      { studentCode, state: signed },
      { studentCode, state: signed }
    );
  }

  /**
   * Unified reward ledger writer so EVERY student activity is rewarded, deduplicated when
   * appropriate, protected against cheating/scripted replay, logged cleanly, and persisted.
   */
  public awardActivityReward(
    studentCode: string,
    opts: {
      activityKey?: string;
      label: string;
      coins: number;
      gems?: number;
      xpBonus?: number;
      crackEgg?: boolean;
    }
  ): { awarded: boolean; nextState: PupilGamificationState } {
    const prev = this.getPupilGamification(studentCode);
    const claimed = prev.claimedActivityKeys ?? [];
    if (opts.activityKey && claimed.includes(opts.activityKey)) {
      return { awarded: false, nextState: prev };
    }

    const rateCheck = evaluateRewardRateLimit(prev, {
      isRepeatable: !opts.activityKey,
    });
    if (!rateCheck.allowed) {
      return { awarded: false, nextState: prev };
    }

    const clamped = clampSingleRewardDelta(opts.coins, opts.gems ?? 0, opts.xpBonus ?? 0);
    const coinsAdd = clamped.coins;
    const gemsAdd = clamped.gems;
    const xpAdd = clamped.xp;
    const nextEggStage = opts.crackEgg
      ? (Math.min(4, prev.eggStage + 1) as 0 | 1 | 2 | 3 | 4)
      : prev.eggStage;

    const entry = {
      id: `rw_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      label: opts.label.slice(0, 64),
      coins: coinsAdd,
      gems: gemsAdd,
      xp: xpAdd,
      createdAt: new Date().toISOString(),
    };

    const nextState: PupilGamificationState = {
      ...prev,
      eggStage: nextEggStage,
      coins: prev.coins + coinsAdd,
      gems: prev.gems + gemsAdd,
      activityXpBonus: (prev.activityXpBonus ?? 0) + xpAdd,
      claimedActivityKeys: opts.activityKey ? [...claimed, opts.activityKey] : claimed,
      recentRewards: [entry, ...(prev.recentRewards ?? [])].slice(0, 16),
      dailyRewardDate: rateCheck.nextDailyDate,
      dailyRewardCount: rateCheck.nextDailyCount,
      lastRewardAtMs: rateCheck.nowMs,
      updatedAt: new Date().toISOString(),
    };
    this.savePupilGamification(studentCode, nextState);
    return { awarded: true, nextState };
  }

  /**
   * Tracks student progression through each lesson's learning steps so the Game Hub
   * unlocks ONLY after engaging with the lesson (preventing classroom distraction).
   */
  public markLessonStepCompleted(
    studentCode: string,
    lessonId: string,
    step: 'guideStudied' | 'slidesViewed' | 'objectivesRated' | 'checkInDone',
    silent = false
  ): PupilGamificationState {
    const prev = this.getPupilGamification(studentCode);
    const current = prev.lessonStepsCompleted?.[lessonId] ?? {};
    if (current[step]) return prev;

    const nextSteps = {
      ...(prev.lessonStepsCompleted ?? {}),
      [lessonId]: {
        ...current,
        [step]: true,
      },
    };
    const nextState: PupilGamificationState = {
      ...prev,
      lessonStepsCompleted: nextSteps,
      updatedAt: new Date().toISOString(),
    };
    this.savePupilGamification(studentCode, nextState);

    if (!silent && (step === 'guideStudied' || step === 'slidesViewed')) {
      return this.awardActivityReward(studentCode, {
        activityKey: `${step}_${lessonId}`,
        label: step === 'slidesViewed' ? 'Studied Lesson Presentation' : 'Completed Lesson Study Guide',
        coins: 12,
        gems: 0,
        xpBonus: 15,
      }).nextState;
    }

    return nextState;
  }

  public saveCheckedGuideSteps(
    studentCode: string,
    lessonId: string,
    checkedIndices: number[],
    totalSteps = 0
  ): PupilGamificationState {
    const prev = this.getPupilGamification(studentCode);
    const current = prev.lessonStepsCompleted?.[lessonId] ?? {};
    const cleaned = Array.from(
      new Set(
        checkedIndices
          .filter((n) => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < 50)
      )
    ).sort((a, b) => a - b);

    const allChecked = totalSteps > 0 && cleaned.length >= totalSteps;
    const nextSteps = {
      ...(prev.lessonStepsCompleted ?? {}),
      [lessonId]: {
        ...current,
        checkedGuideSteps: cleaned,
        ...(allChecked ? { guideStudied: true } : {}),
      },
    };
    const nextState: PupilGamificationState = {
      ...prev,
      lessonStepsCompleted: nextSteps,
      updatedAt: new Date().toISOString(),
    };
    this.savePupilGamification(studentCode, nextState);

    if (allChecked && !current.guideStudied) {
      return this.awardActivityReward(studentCode, {
        activityKey: `guideStudied_${lessonId}`,
        label: 'Completed Lesson Study Guide',
        coins: 12,
        gems: 0,
        xpBonus: 15,
      }).nextState;
    }

    return nextState;
  }

  public savePupilJourneyStep(
    studentCode: string,
    lessonId: string,
    stepIndex: number,
    markCompletedStep?: number
  ): PupilGamificationState {
    const prev = this.getPupilGamification(studentCode);
    const current = prev.lessonStepsCompleted?.[lessonId] ?? {};
    const clampedStep = Math.max(1, Math.min(6, Math.round(stepIndex)));
    const prevCompleted = Array.isArray(current.completedJourneySteps)
      ? current.completedJourneySteps
      : [];
    const nextCompletedSet = new Set<number>(prevCompleted);
    if (typeof markCompletedStep === 'number' && markCompletedStep >= 1 && markCompletedStep <= 6) {
      nextCompletedSet.add(Math.round(markCompletedStep));
    }
    if (clampedStep === 6) {
      for (let i = 1; i <= 6; i += 1) nextCompletedSet.add(i);
    }
    const nextCompleted = Array.from(nextCompletedSet).sort((a, b) => a - b);

    const nextLessonProgress = {
      ...current,
      currentJourneyStep: clampedStep,
      completedJourneySteps: nextCompleted,
      ...(clampedStep >= 3 || nextCompleted.includes(2) ? { guideStudied: true, slidesViewed: true } : {}),
      ...(nextCompleted.includes(4) ? { objectivesRated: true } : {}),
      ...(clampedStep === 6 || nextCompleted.includes(5)
        ? { checkInDone: true, journeyCompletedAt: current.journeyCompletedAt ?? new Date().toISOString() }
        : {}),
    };

    const nextState: PupilGamificationState = {
      ...prev,
      lessonStepsCompleted: {
        ...(prev.lessonStepsCompleted ?? {}),
        [lessonId]: nextLessonProgress,
      },
      updatedAt: new Date().toISOString(),
    };
    this.savePupilGamification(studentCode, nextState);

    if (typeof window !== 'undefined') {
      const db = this.load();
      const matchedStudent = db.students.find((s) => s.code === studentCode);
      const matchedLesson = db.lessons.find((l) => l.id === lessonId);
      const highestStep = Math.max(clampedStep, ...nextCompleted);
      void apiClient
        .syncPupilProgress({
          studentCode,
          ...(matchedStudent
            ? { studentName: matchedStudent.displayName, className: matchedStudent.className }
            : {}),
          lessonId,
          ...(matchedLesson?.unitId ? { unitId: matchedLesson.unitId } : {}),
          highestStep,
          quizPassed: Boolean(nextLessonProgress.checkInDone),
        })
        .catch(() => {
          // Offline queue handles retry automatically
        });
    }

    if (clampedStep === 6 && !current.journeyCompletedAt) {
      return this.awardActivityReward(studentCode, {
        activityKey: `journey_complete_${lessonId}`,
        label: 'Completed Full Lesson Pathway',
        coins: 20,
        gems: 1,
        xpBonus: 35,
      }).nextState;
    }

    return nextState;
  }

  public saveProofOfMakingChecks(
    studentCode: string,
    lessonId: string,
    checks: { built: boolean; tested: boolean }
  ): PupilGamificationState {
    const prev = this.getPupilGamification(studentCode);
    const current = prev.lessonStepsCompleted?.[lessonId] ?? {};
    const nextState: PupilGamificationState = {
      ...prev,
      lessonStepsCompleted: {
        ...(prev.lessonStepsCompleted ?? {}),
        [lessonId]: {
          ...current,
          proofOfMakingBuilt: checks.built,
          proofOfMakingTested: checks.tested,
        },
      },
      updatedAt: new Date().toISOString(),
    };
    this.savePupilGamification(studentCode, nextState);
    return nextState;
  }

  public flagLessonForTeacherCheckIn(
    studentCode: string,
    lessonId: string,
    lessonTitle: string
  ): PupilGamificationState {
    const prev = this.getPupilGamification(studentCode);
    const current = prev.lessonStepsCompleted?.[lessonId] ?? {};
    const nextState: PupilGamificationState = {
      ...prev,
      lessonStepsCompleted: {
        ...(prev.lessonStepsCompleted ?? {}),
        [lessonId]: {
          ...current,
          teacherCheckInFlagged: true,
        },
      },
      updatedAt: new Date().toISOString(),
    };
    this.savePupilGamification(studentCode, nextState);

    const db = this.load();
    const student = db.students.find((s) => s.code === studentCode);
    const existingNotifs = db.settings.schedule.notifications ?? [];
    const dedupeId = `checkin_flag_${studentCode}_${lessonId}`;
    if (!existingNotifs.some((n) => n.id === dedupeId)) {
      const notif: AppNotification = {
        id: dedupeId,
        audience: 'teacher',
        kind: 'silent-hand',
        title: `Quick Check-In Requested · ${student?.displayName ?? studentCode} (${student?.className ?? ''})`,
        body: `Completed 2 quiz attempts on "${lessonTitle}" and unlocked Lesson Complete with a gentle Teacher Check-In flag.`,
        createdAt: new Date().toISOString(),
        lessonId,
        studentCode,
        readByIds: [],
      };
      this.updateScheduleSettings({
        notifications: [notif, ...existingNotifs].slice(0, 160),
      });
    }
    return nextState;
  }

  public getLessonUnlockStatus(
    studentCode: string,
    lessonId: string | null
  ): {
    guideStudied: boolean;
    objectivesRated: boolean;
    checkInDone: boolean;
    completedCount: number;
    totalSteps: number;
    unlocked: boolean;
  } {
    if (!lessonId) {
      return {
        guideStudied: true,
        objectivesRated: true,
        checkInDone: true,
        completedCount: 3,
        totalSteps: 3,
        unlocked: true,
      };
    }
    const db = this.load();
    const gam = this.getPupilGamification(studentCode);
    const stepRec = gam.lessonStepsCompleted?.[lessonId] ?? {};

    const hasObjectiveRating = db.assessments.some(
      (a) => a.studentCode === studentCode && a.lessonId === lessonId && !a.absent
    );
    const hasCheckInScore = db.gameScores.some(
      (s) => s.studentCode === studentCode && s.lessonId === lessonId
    );

    const guideStudied = Boolean(stepRec.guideStudied || stepRec.slidesViewed);
    const objectivesRated = Boolean(stepRec.objectivesRated || hasObjectiveRating);
    const checkInDone = Boolean(stepRec.checkInDone || hasCheckInScore);

    const completedCount = Number(guideStudied) + Number(objectivesRated) + Number(checkInDone);
    return {
      guideStudied,
      objectivesRated,
      checkInDone,
      completedCount,
      totalSteps: 3,
      unlocked: completedCount >= 3,
    };
  }

  /**
   * Records a question as seen (preventing repeats across all games) and adapts
   * the student's KS2 ability tier gently based on recent accuracy!
   */
  public recordQuestionOutcome(
    studentCode: string,
    questionId: string,
    isCorrect: boolean
  ): PupilGamificationState {
    const prev = this.getPupilGamification(studentCode);
    const seen = prev.seenQuestionIds ?? [];
    const nextSeen = seen.includes(questionId) ? seen : [...seen, questionId].slice(-100);
    const nextWindow = [...(prev.recentAccuracyWindow ?? []), isCorrect].slice(-8);

    // Adaptive KS2 differentiation over the last 4 answers
    let nextTier = prev.abilityTier ?? 'core';
    if (nextWindow.length >= 4) {
      const last4 = nextWindow.slice(-4);
      const rightInLast4 = last4.filter(Boolean).length;
      if (rightInLast4 === 4) {
        nextTier = nextTier === 'foundation' ? 'core' : 'stretch';
      } else if (rightInLast4 <= 1) {
        nextTier = nextTier === 'stretch' ? 'core' : 'foundation';
      }
    }

    const nextState: PupilGamificationState = {
      ...prev,
      seenQuestionIds: nextSeen,
      recentAccuracyWindow: nextWindow,
      abilityTier: nextTier,
      updatedAt: new Date().toISOString(),
    };
    this.savePupilGamification(studentCode, nextState);
    return nextState;
  }

  public setPupilAbilityTier(
    studentCode: string,
    tier: 'foundation' | 'core' | 'stretch'
  ): void {
    const prev = this.getPupilGamification(studentCode);
    this.savePupilGamification(studentCode, {
      ...prev,
      abilityTier: tier,
      updatedAt: new Date().toISOString(),
    });
  }

  public resetSeenQuestions(studentCode: string): void {
    const prev = this.getPupilGamification(studentCode);
    this.savePupilGamification(studentCode, {
      ...prev,
      seenQuestionIds: [],
      updatedAt: new Date().toISOString(),
    });
  }

  public recordGamifiedCorrectAnswer(
    studentCode: string,
    opts?: {
      activityKey?: string;
      bonusCoins?: number;
      bonusGems?: number;
      fragments?: number;
      crackEgg?: boolean;
      questionId?: string;
      difficulty?: 'foundation' | 'core' | 'stretch';
      label?: string;
    }
  ): {
    nextState: PupilGamificationState;
    coinsAwarded: number;
    gemsAwarded: number;
    streakBonus: number;
    eggCracked: boolean;
  } {
    if (opts?.questionId) {
      this.recordQuestionOutcome(studentCode, opts.questionId, true);
    }
    const prev = this.getPupilGamification(studentCode);
    const claimed = prev.claimedActivityKeys ?? [];
    if (opts?.activityKey && claimed.includes(opts.activityKey)) {
      return {
        nextState: prev,
        coinsAwarded: 0,
        gemsAwarded: 0,
        streakBonus: 0,
        eggCracked: false,
      };
    }

    const rateCheck = evaluateRewardRateLimit(prev, {
      isRepeatable: !opts?.activityKey,
    });
    if (!rateCheck.allowed) {
      return {
        nextState: prev,
        coinsAwarded: 0,
        gemsAwarded: 0,
        streakBonus: 0,
        eggCracked: false,
      };
    }

    const nextStreak = prev.streak + 1;
    const streakBonus = nextStreak > 0 && nextStreak % 3 === 0 ? 15 : 0;
    const tierBonus = opts?.difficulty === 'stretch' ? 10 : opts?.difficulty === 'core' ? 4 : 0;
    const rawCoins = (opts?.bonusCoins ?? 10) + streakBonus + tierBonus;
    const rawGems = (opts?.bonusGems ?? 0) + (nextStreak > 0 && nextStreak % 5 === 0 ? 2 : 0);
    const rawXp = 8 + (opts?.difficulty === 'stretch' ? 6 : 0);
    const clamped = clampSingleRewardDelta(rawCoins, rawGems, rawXp);
    const coinsAwarded = clamped.coins;
    const gemsAwarded = clamped.gems;
    const shouldCrack = opts?.crackEgg !== false;
    const nextEggStage = shouldCrack
      ? (Math.min(4, prev.eggStage + 1) as 0 | 1 | 2 | 3 | 4)
      : prev.eggStage;
    const eggCracked = nextEggStage > prev.eggStage;

    const entry = {
      id: `ans_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      label: opts?.label ?? (streakBonus > 0 ? `${nextStreak}× Answer Streak!` : 'Correct Computing Answer'),
      coins: coinsAwarded,
      gems: gemsAwarded,
      xp: clamped.xp,
      createdAt: new Date().toISOString(),
    };

    const nextState: PupilGamificationState = {
      ...prev,
      eggStage: nextEggStage,
      eggFragments: prev.eggFragments + (opts?.fragments ?? 0),
      coins: prev.coins + coinsAwarded,
      gems: prev.gems + gemsAwarded,
      streak: nextStreak,
      totalCorrectAnswers: prev.totalCorrectAnswers + 1,
      activityXpBonus: (prev.activityXpBonus ?? 0) + entry.xp,
      claimedActivityKeys: opts?.activityKey ? [...claimed, opts.activityKey] : claimed,
      recentRewards: [entry, ...(prev.recentRewards ?? [])].slice(0, 16),
      dailyRewardDate: rateCheck.nextDailyDate,
      dailyRewardCount: rateCheck.nextDailyCount,
      lastRewardAtMs: rateCheck.nowMs,
      updatedAt: new Date().toISOString(),
    };

    this.savePupilGamification(studentCode, nextState);
    return { nextState, coinsAwarded, gemsAwarded, streakBonus, eggCracked };
  }

  public recordGamifiedWrongAnswer(studentCode: string, questionId?: string): void {
    if (questionId) {
      this.recordQuestionOutcome(studentCode, questionId, false);
    }
    const prev = this.getPupilGamification(studentCode);
    if (prev.streak === 0) return;
    this.savePupilGamification(studentCode, {
      ...prev,
      streak: 0,
      updatedAt: new Date().toISOString(),
    });
  }

  public buyMarketPerk(
    studentCode: string,
    perk: {
      id: string;
      label: string;
      coinCost: number;
      gemCost: number;
      kind: 'egg-crack' | 'perch-frame' | 'certificate-seal';
    }
  ): { ok: boolean; error?: string } {
    const db = this.load();
    const student = db.students.find((s) => s.code === studentCode);
    const controls = this.getEffectiveControlsForClass(student?.className);
    if (!controls.allowMarketShop) {
      return { ok: false, error: 'The shop is paused by your teacher at the moment.' };
    }

    const prev = this.getPupilGamification(studentCode);
    if (prev.coins < perk.coinCost) {
      return { ok: false, error: `You need ${perk.coinCost} Coins for ${perk.label}.` };
    }
    if (prev.gems < perk.gemCost) {
      return { ok: false, error: `You need ${perk.gemCost} Gems for ${perk.label}.` };
    }
    const owned = prev.ownedMarketPerks ?? [];
    if (perk.kind !== 'egg-crack' && owned.includes(perk.id)) {
      return { ok: false, error: 'You already own this item!' };
    }
    if (perk.kind === 'egg-crack' && prev.eggStage >= 4) {
      return { ok: false, error: 'Your companion reward tier is already at Stage 4 — claim your upgrade first!' };
    }

    const nextState: PupilGamificationState = {
      ...prev,
      coins: prev.coins - perk.coinCost,
      gems: prev.gems - perk.gemCost,
      eggStage:
        perk.kind === 'egg-crack'
          ? (Math.min(4, prev.eggStage + 1) as 0 | 1 | 2 | 3 | 4)
          : prev.eggStage,
      ownedMarketPerks: perk.kind === 'egg-crack' ? owned : [...owned, perk.id],
      equippedPerchFrame: perk.kind === 'perch-frame' ? perk.id : prev.equippedPerchFrame,
      updatedAt: new Date().toISOString(),
    };
    this.savePupilGamification(studentCode, nextState);
    this.logPlatformActivity({
      actorRole: 'student',
      actorName: student?.displayName ?? studentCode,
      actorCode: studentCode,
      className: student?.className,
      yearGroup: student?.yearGroup,
      category: 'market',
      action: `Bought ${perk.label}`,
      detail: `${perk.coinCost} Coins${perk.gemCost > 0 ? ` + ${perk.gemCost} Gems` : ''}`,
    });
    return { ok: true };
  }

  public equipPerchFrame(studentCode: string, frameId: string | null): void {
    const prev = this.getPupilGamification(studentCode);
    this.savePupilGamification(studentCode, {
      ...prev,
      equippedPerchFrame: frameId,
      updatedAt: new Date().toISOString(),
    });
  }

  public claimPathwayMilestone(
    studentCode: string,
    milestone: { id: string; title: string; coins: number; gems: number; xp: number }
  ): { ok: boolean } {
    const prev = this.getPupilGamification(studentCode);
    const claimed = prev.claimedPathwayIds ?? [];
    if (claimed.includes(milestone.id)) return { ok: false };

    const entry = {
      id: `path_${milestone.id}_${Date.now()}`,
      label: `Pathway Unlocked: ${milestone.title}`,
      coins: milestone.coins,
      gems: milestone.gems,
      xp: milestone.xp,
      createdAt: new Date().toISOString(),
    };

    this.savePupilGamification(studentCode, {
      ...prev,
      coins: prev.coins + milestone.coins,
      gems: prev.gems + milestone.gems,
      activityXpBonus: (prev.activityXpBonus ?? 0) + milestone.xp,
      claimedPathwayIds: [...claimed, milestone.id],
      recentRewards: [entry, ...(prev.recentRewards ?? [])].slice(0, 16),
      updatedAt: new Date().toISOString(),
    });
    return { ok: true };
  }

  public claimCollectorSetBonus(
    studentCode: string,
    setBonus: { id: string; title: string; coins: number; gems: number; xp: number }
  ): { ok: boolean } {
    const prev = this.getPupilGamification(studentCode);
    const claimed = prev.claimedSetBonusIds ?? [];
    if (claimed.includes(setBonus.id)) return { ok: false };

    const entry = {
      id: `set_${setBonus.id}_${Date.now()}`,
      label: `Collector Set: ${setBonus.title}`,
      coins: setBonus.coins,
      gems: setBonus.gems,
      xp: setBonus.xp,
      createdAt: new Date().toISOString(),
    };

    this.savePupilGamification(studentCode, {
      ...prev,
      coins: prev.coins + setBonus.coins,
      gems: prev.gems + setBonus.gems,
      activityXpBonus: (prev.activityXpBonus ?? 0) + setBonus.xp,
      claimedSetBonusIds: [...claimed, setBonus.id],
      recentRewards: [entry, ...(prev.recentRewards ?? [])].slice(0, 16),
      updatedAt: new Date().toISOString(),
    });
    return { ok: true };
  }

  public claimClassTreasureChest(
    studentCode: string,
    chest: { id: string; title: string; coins: number; gems: number; fragments: number }
  ): { ok: boolean } {
    const prev = this.getPupilGamification(studentCode);
    const claimed = prev.claimedClassChests ?? [];
    if (claimed.includes(chest.id)) return { ok: false };

    const entry = {
      id: `chest_${chest.id}_${Date.now()}`,
      label: `Class Chest: ${chest.title}`,
      coins: chest.coins,
      gems: chest.gems,
      xp: 25,
      createdAt: new Date().toISOString(),
    };

    this.savePupilGamification(studentCode, {
      ...prev,
      coins: prev.coins + chest.coins,
      gems: prev.gems + chest.gems,
      eggFragments: prev.eggFragments + chest.fragments,
      activityXpBonus: (prev.activityXpBonus ?? 0) + 25,
      claimedClassChests: [...claimed, chest.id],
      recentRewards: [entry, ...(prev.recentRewards ?? [])].slice(0, 16),
      updatedAt: new Date().toISOString(),
    });
    return { ok: true };
  }

  public recordMiniGameReward(
    studentCode: string,
    gameKey: keyof PupilGameHighScores,
    score: number,
    coinsDelta: number,
    gemsDelta = 0,
    fragmentsDelta = 0
  ): PupilGamificationState {
    const prev = this.getPupilGamification(studentCode);
    const gameLabelMap: Record<keyof PupilGameHighScores, string> = {
      treasureHunt: 'Treasure Hunt',
      skyDash: 'Sky Dash',
      bugBuster: 'Bug Buster Defence',
      vaultHeist: 'Vault Heist',
      packetPost: 'Packet Post Office',
      mazeRunner: 'Algorithm Maze Runner',
      phishGuard: 'Phish or Safe? Cyber Blitz',
      binaryBlitz: 'Binary Blitz',
      packetDash: 'Packet Dash',
      pixelRacer: 'Pixel Forge Racer',
    };
    const safeCoins = Math.max(0, Math.round(coinsDelta));
    const safeGems = Math.max(0, Math.round(gemsDelta));
    const xpEarned = safeCoins > 0 || score > 0 ? Math.min(30, Math.max(8, Math.round(score / 25))) : 0;

    const nextRewards =
      safeCoins > 0 || safeGems > 0 || fragmentsDelta > 0
        ? [
            {
              id: `mg_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
              label: `${gameLabelMap[gameKey]} Reward`,
              coins: safeCoins,
              gems: safeGems,
              xp: xpEarned,
              createdAt: new Date().toISOString(),
            },
            ...(prev.recentRewards ?? []),
          ].slice(0, 16)
        : prev.recentRewards ?? [];

    const nextState: PupilGamificationState = {
      ...prev,
      coins: prev.coins + safeCoins,
      gems: prev.gems + safeGems,
      eggFragments: prev.eggFragments + Math.max(0, fragmentsDelta),
      activityXpBonus: (prev.activityXpBonus ?? 0) + xpEarned,
      gameHighScores: {
        ...prev.gameHighScores,
        [gameKey]: Math.max(prev.gameHighScores[gameKey] ?? 0, score),
      },
      recentRewards: nextRewards,
      updatedAt: new Date().toISOString(),
    };
    this.savePupilGamification(studentCode, nextState);
    if (safeCoins > 0 || safeGems > 0 || score >= 100) {
      const db = this.load();
      const student = db.students.find((s) => s.code === studentCode);
      this.logPlatformActivity({
        actorRole: 'student',
        actorName: student?.displayName ?? studentCode,
        actorCode: studentCode,
        className: student?.className,
        yearGroup: student?.yearGroup,
        category: 'game',
        action: `Played ${gameLabelMap[gameKey]} (Score ${score})`,
        detail: `+${safeCoins} Coins${safeGems > 0 ? `, +${safeGems} Gems` : ''}`,
      });
    }
    return nextState;
  }

  public setAllowBirdTrading(allowed: boolean): void {
    this.updateTeacherControls({ allowBirdTrading: allowed });
  }

  public createBirdTradeOffer(
    student: Student,
    birdId: string,
    opts?: { wantedRarity?: BirdRarity | 'any'; note?: string }
  ): { ok: boolean; offer?: BirdTradeOffer; error?: string } {
    const db = this.load();
    if (!this.getEffectiveControlsForClass(student.className).allowBirdTrading) {
      return {
        ok: false,
        error: 'Class Market trading is paused by your teacher at the moment.',
      };
    }

    const state = this.getPupilGamification(student.code);
    const bird = state.hatchedBirds.find((b) => b.id === birdId);
    if (!bird) {
      return { ok: false, error: 'Please pick a companion reward from your collection first.' };
    }

    const existingOffers = (db.settings.schedule.birdTradeOffers ?? []).filter(
      (o) => o.status === 'open'
    );
    const usedCodes = new Set(existingOffers.map((o) => o.code));
    let code = String(Math.floor(1000 + Math.random() * 9000));
    let guard = 0;
    while (usedCodes.has(code) && guard < 30) {
      code = String(Math.floor(1000 + Math.random() * 9000));
      guard++;
    }

    const firstName =
      student.profile?.preferredName?.trim() ||
      student.firstName?.trim() ||
      student.displayName.split(' ')[0] ||
      'Classmate';

    const offer: BirdTradeOffer = {
      code,
      fromStudentCode: student.code,
      fromStudentFirstName: firstName,
      className: student.className,
      bird,
      wantedRarity: opts?.wantedRarity ?? 'any',
      note: opts?.note?.trim().slice(0, 60) || undefined,
      status: 'open',
      createdAt: new Date().toISOString(),
    };

    const nextOffers = [
      offer,
      ...existingOffers.filter(
        (o) => !(o.fromStudentCode === student.code && o.bird.id === bird.id)
      ),
    ].slice(0, 60);

    this.persistSchedule({
      ...db.settings.schedule,
      birdTradeOffers: nextOffers,
    });

    return { ok: true, offer };
  }

  public cancelBirdTradeOffer(studentCode: string, code: string): void {
    const db = this.load();
    const existingOffers = db.settings.schedule.birdTradeOffers ?? [];
    const nextOffers = existingOffers.map((o) =>
      o.code === code && o.fromStudentCode === studentCode
        ? { ...o, status: 'cancelled' as const }
        : o
    );
    this.persistSchedule({
      ...db.settings.schedule,
      birdTradeOffers: nextOffers,
    });
  }

  /**
   * Strictly class-scoped bird trading: only students in the EXACT same className
   * can swap birds. Never allows cross-class, cross-year, or whole-school trading.
   * Awards BOTH classmates a +15 Coins & +15 XP Fair Class Trade bonus!
   */
  public acceptBirdTradeOffer(
    student: Student,
    rawTradeCode: string,
    offeredBirdId: string
  ): { ok: boolean; receivedBird?: MagicalBird; error?: string } {
    const db = this.load();
    if (!this.getEffectiveControlsForClass(student.className).allowBirdTrading) {
      return {
        ok: false,
        error: 'Class Market trading is paused by your teacher at the moment.',
      };
    }

    const code = rawTradeCode.replace(/\D/g, '').slice(0, 4);
    if (code.length !== 4) {
      return { ok: false, error: 'Enter a valid 4-digit classmate trade code.' };
    }

    const offers = db.settings.schedule.birdTradeOffers ?? [];
    const offer = offers.find((o) => o.code === code && o.status === 'open');
    if (!offer) {
      return {
        ok: false,
        error: `No open stall found for code ${code} in Class ${student.className}.`,
      };
    }
    if (offer.className !== student.className) {
      return {
        ok: false,
        error: `Class Market is for Class ${student.className} classmates only! That trade belongs to another class.`,
      };
    }
    if (offer.fromStudentCode === student.code) {
      return { ok: false, error: 'You cannot trade with your own stall!' };
    }

    const senderState = this.getPupilGamification(offer.fromStudentCode);
    const receiverState = this.getPupilGamification(student.code);

    const senderBird = senderState.hatchedBirds.find((b) => b.id === offer.bird.id);
    const receiverBird = receiverState.hatchedBirds.find((b) => b.id === offeredBirdId);

    if (!senderBird) {
      return { ok: false, error: 'That reward item is no longer available in this stall.' };
    }
    if (!receiverBird) {
      return { ok: false, error: 'Pick one of your own reward items to swap.' };
    }

    const nextSenderBirds = [
      receiverBird,
      ...senderState.hatchedBirds.filter((b) => b.id !== senderBird.id),
    ];
    const nextReceiverBirds = [
      senderBird,
      ...receiverState.hatchedBirds.filter((b) => b.id !== receiverBird.id),
    ];

    const now = new Date().toISOString();
    const senderTradeLog = {
      id: `tr_s_${Date.now()}`,
      label: `Class ${student.className} Trade: Swapped for ${receiverBird.name}`,
      coins: 15,
      gems: 1,
      xp: 15,
      createdAt: now,
    };
    const receiverTradeLog = {
      id: `tr_r_${Date.now()}`,
      label: `Class ${student.className} Trade: Received ${senderBird.name}`,
      coins: 15,
      gems: 1,
      xp: 15,
      createdAt: now,
    };

    const allGamification = {
      ...(db.settings.schedule.pupilGamification ?? {}),
      [offer.fromStudentCode]: {
        ...senderState,
        coins: senderState.coins + 15,
        gems: senderState.gems + 1,
        tradesCompleted: (senderState.tradesCompleted ?? 0) + 1,
        activityXpBonus: (senderState.activityXpBonus ?? 0) + 15,
        recentRewards: [senderTradeLog, ...(senderState.recentRewards ?? [])].slice(0, 16),
        hatchedBirds: nextSenderBirds,
        equippedBirdId:
          senderState.equippedBirdId === senderBird.id
            ? receiverBird.id
            : senderState.equippedBirdId,
        updatedAt: now,
      },
      [student.code]: {
        ...receiverState,
        coins: receiverState.coins + 15,
        gems: receiverState.gems + 1,
        tradesCompleted: (receiverState.tradesCompleted ?? 0) + 1,
        activityXpBonus: (receiverState.activityXpBonus ?? 0) + 15,
        recentRewards: [receiverTradeLog, ...(receiverState.recentRewards ?? [])].slice(0, 16),
        hatchedBirds: nextReceiverBirds,
        equippedBirdId:
          receiverState.equippedBirdId === receiverBird.id
            ? senderBird.id
            : receiverState.equippedBirdId,
        updatedAt: now,
      },
    };

    const signedSender = signGamificationState(offer.fromStudentCode, allGamification[offer.fromStudentCode]);
    const signedReceiver = signGamificationState(student.code, allGamification[student.code]);
    allGamification[offer.fromStudentCode] = signedSender;
    allGamification[student.code] = signedReceiver;

    const nextOffers = offers.map((o) =>
      o.code === code ? { ...o, status: 'completed' as const } : o
    );

    this.persistSchedule({
      ...db.settings.schedule,
      pupilGamification: allGamification,
      birdTradeOffers: nextOffers,
    });
    void this.upsertDoc(
      'pupilGamification',
      offer.fromStudentCode,
      { studentCode: offer.fromStudentCode, state: signedSender },
      { studentCode: offer.fromStudentCode, state: signedSender }
    );
    void this.upsertDoc(
      'pupilGamification',
      student.code,
      { studentCode: student.code, state: signedReceiver },
      { studentCode: student.code, state: signedReceiver }
    );

    this.logPlatformActivity({
      actorRole: 'student',
      actorName: student.displayName,
      actorCode: student.code,
      className: student.className,
      yearGroup: student.yearGroup,
      category: 'market',
      action: `Swapped birds with ${offer.fromStudentFirstName}`,
      detail: `${receiverBird.name} ⇄ ${senderBird.name}`,
    });

    return { ok: true, receivedBird: senderBird };
  }

  // ===================== TEACHER PLATFORM CONTROLS, FORCED LESSONS, ACTIVITY LOG & UNIT RARE BIRDS =====================

  public getEffectiveControlsForClass(
    className?: string
  ): Omit<TeacherPlatformControls, 'classOverrides'> {
    const schedule = this.load().settings.schedule;
    const saved = schedule.teacherControls;
    const unifiedQuietMode =
      saved?.quietModeEnabled !== undefined
        ? Boolean(saved.quietModeEnabled)
        : Boolean(schedule.mutePupilAudio);
    const base: Omit<TeacherPlatformControls, 'classOverrides'> = {
      ...DEFAULT_TEACHER_CONTROLS,
      ...(saved
        ? {
            allowGames: saved.allowGames,
            requireLessonBeforeGames: saved.requireLessonBeforeGames,
            allowMagicalEgg: saved.allowMagicalEgg,
            allowBirdTrading: saved.allowBirdTrading,
            allowMarketShop: saved.allowMarketShop,
            allowStudentMessages: saved.allowStudentMessages,
            allowPrintingCertificates: saved.allowPrintingCertificates,
            allowPastLearning: saved.allowPastLearning,
            allowWordWallAndTools: saved.allowWordWallAndTools,
            allowAbilityTierSwitch: saved.allowAbilityTierSwitch,
            lockedAbilityTier: saved.lockedAbilityTier,
            maxPupilResources: saved.maxPupilResources ?? null,
            guidedStepPacing: saved.guidedStepPacing ?? DEFAULT_TEACHER_CONTROLS.guidedStepPacing,
            requireStepOrder: saved.requireStepOrder ?? DEFAULT_TEACHER_CONTROLS.requireStepOrder,
            showArabicSupportDefault:
              saved.showArabicSupportDefault ?? DEFAULT_TEACHER_CONTROLS.showArabicSupportDefault,
            quietModeEnabled: unifiedQuietMode,
            progressiveGameUnlock:
              saved.progressiveGameUnlock ?? DEFAULT_TEACHER_CONTROLS.progressiveGameUnlock,
            preventCodeSharing:
              saved.preventCodeSharing ?? DEFAULT_TEACHER_CONTROLS.preventCodeSharing,
            deviceLockMode: saved.deviceLockMode ?? DEFAULT_TEACHER_CONTROLS.deviceLockMode,
          }
        : { quietModeEnabled: unifiedQuietMode }),
    };
    // Backwards compatibility with legacy top-level toggles
    if (saved === undefined && schedule.allowBirdTrading === false) {
      base.allowBirdTrading = false;
    }
    if (saved === undefined && schedule.allowStudentMessages === false) {
      base.allowStudentMessages = false;
    }

    if (className && saved?.classOverrides?.[className]) {
      return {
        ...base,
        ...saved.classOverrides[className],
      };
    }
    return base;
  }

  public updateTeacherControls(
    patch: Partial<Omit<TeacherPlatformControls, 'classOverrides'>>,
    className?: string
  ): void {
    const db = this.load();
    const prevControls: TeacherPlatformControls = {
      ...DEFAULT_TEACHER_CONTROLS,
      ...(db.settings.schedule.teacherControls ?? {}),
    };

    let nextControls: TeacherPlatformControls;
    if (className) {
      const nextOverrides = {
        ...(prevControls.classOverrides ?? {}),
        [className]: {
          ...(prevControls.classOverrides?.[className] ?? {}),
          ...patch,
        },
      };
      nextControls = {
        ...prevControls,
        classOverrides: nextOverrides,
      };
    } else {
      nextControls = {
        ...prevControls,
        ...patch,
      };
    }

    const changedSummary = Object.entries(patch)
      .map(([k, v]) => `${k}: ${String(v)}`)
      .join(', ');

    const logEntry: PlatformActivityLogEntry = {
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      actorRole: 'teacher',
      actorName: db.settings.teacherProfile?.displayName || 'Teacher',
      className: className || 'All Classes',
      category: 'teacher',
      action: className
        ? `Updated controls for Class ${className}`
        : 'Updated global platform controls',
      detail: changedSummary,
    };

    const nextMutePupilAudio =
      !className && patch.quietModeEnabled !== undefined
        ? patch.quietModeEnabled
        : db.settings.schedule.mutePupilAudio;

    this.persistSchedule({
      ...db.settings.schedule,
      teacherControls: nextControls,
      mutePupilAudio: nextMutePupilAudio,
      allowBirdTrading: !className && patch.allowBirdTrading !== undefined
        ? patch.allowBirdTrading
        : db.settings.schedule.allowBirdTrading,
      allowStudentMessages: !className && patch.allowStudentMessages !== undefined
        ? patch.allowStudentMessages
        : db.settings.schedule.allowStudentMessages,
      platformActivityLog: [logEntry, ...(db.settings.schedule.platformActivityLog ?? [])].slice(
        0,
        180
      ),
    });

    if (
      typeof window !== 'undefined' &&
      !className &&
      (patch.preventCodeSharing !== undefined || patch.deviceLockMode !== undefined)
    ) {
      void apiClient
        .syncSessionPolicy({
          enforceAntiSharing: nextControls.preventCodeSharing !== false,
          deviceLockMode: nextControls.deviceLockMode ?? 'auto',
        })
        .catch(() => null);
    }
  }

  public clearClassControlOverride(className: string): void {
    const db = this.load();
    const prevControls = db.settings.schedule.teacherControls;
    if (!prevControls?.classOverrides?.[className]) return;
    const nextOverrides = { ...prevControls.classOverrides };
    delete nextOverrides[className];
    const logEntry: PlatformActivityLogEntry = {
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      actorRole: 'teacher',
      actorName: db.settings.teacherProfile?.displayName || 'Teacher',
      className,
      category: 'teacher',
      action: `Reset Class ${className} to global controls`,
    };
    this.persistSchedule({
      ...db.settings.schedule,
      teacherControls: { ...prevControls, classOverrides: nextOverrides },
      platformActivityLog: [logEntry, ...(db.settings.schedule.platformActivityLog ?? [])].slice(
        0,
        180
      ),
    });
  }

  public getForcedLessonForStudent(student: Student): ForcedLessonAssignment | null {
    const schedule = this.load().settings.schedule;
    const byClass = schedule.forcedLessonsByClass?.[student.className];
    if (byClass) return byClass;
    const byYear = schedule.forcedLessonsByYear?.[student.yearGroup];
    if (byYear) return byYear;
    return null;
  }

  public setForcedLesson(
    scope: 'class' | 'year',
    targetId: string,
    assignment: Omit<ForcedLessonAssignment, 'setAt'> | null
  ): void {
    const db = this.load();
    const nextByClass = { ...(db.settings.schedule.forcedLessonsByClass ?? {}) };
    const nextByYear = { ...(db.settings.schedule.forcedLessonsByYear ?? {}) };

    const lessonObj = assignment
      ? db.lessons.find((l) => l.id === assignment.lessonId)
      : null;

    if (scope === 'class') {
      if (assignment) {
        nextByClass[targetId] = { ...assignment, setAt: new Date().toISOString() };
      } else {
        delete nextByClass[targetId];
      }
    } else {
      if (assignment) {
        nextByYear[targetId] = { ...assignment, setAt: new Date().toISOString() };
      } else {
        delete nextByYear[targetId];
      }
    }

    const logEntry: PlatformActivityLogEntry = {
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      actorRole: 'teacher',
      actorName: db.settings.teacherProfile?.displayName || 'Teacher',
      className: scope === 'class' ? targetId : undefined,
      yearGroup: scope === 'year' ? (targetId as YearGroup) : undefined,
      category: 'teacher',
      action: assignment
        ? `Forced lesson for ${scope === 'class' ? `Class ${targetId}` : targetId}`
        : `Released forced lesson for ${scope === 'class' ? `Class ${targetId}` : targetId}`,
      detail: assignment
        ? `${lessonObj?.title ?? assignment.lessonId}${assignment.lockedToLesson ? ' (Locked)' : ''}`
        : 'Pupils returned to normal timetable',
    };

    // Also update classState activeLessonId when forcing a specific class
    const nextClassStates =
      scope === 'class' && assignment
        ? db.classStates.map((c) =>
            c.className === targetId
              ? { ...c, activeUnitId: assignment.unitId, activeLessonId: assignment.lessonId }
              : c
          )
        : db.classStates;

    if (scope === 'class' && assignment) {
      this.saveLocalOnly({ ...db, classStates: nextClassStates });
      const updatedState = nextClassStates.find((c) => c.className === targetId);
      if (updatedState) {
        void this.upsertDoc('classStates', updatedState.className, { ...updatedState }, {
          className: updatedState.className,
          yearGroup: updatedState.yearGroup,
          activeUnitId: updatedState.activeUnitId,
          activeLessonId: updatedState.activeLessonId,
        });
      }
    }

    this.persistSchedule({
      ...db.settings.schedule,
      forcedLessonsByClass: nextByClass,
      forcedLessonsByYear: nextByYear,
      platformActivityLog: [logEntry, ...(db.settings.schedule.platformActivityLog ?? [])].slice(
        0,
        180
      ),
    });
  }

  public logPlatformActivity(
    entry: Omit<PlatformActivityLogEntry, 'id' | 'timestamp'>
  ): void {
    const db = this.load();
    const record: PlatformActivityLogEntry = {
      ...entry,
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
    };
    const nextLog = [record, ...(db.settings.schedule.platformActivityLog ?? [])].slice(0, 180);
    this.saveLocalOnly({
      ...db,
      settings: {
        ...db.settings,
        schedule: {
          ...db.settings.schedule,
          platformActivityLog: nextLog,
        },
      },
    });
    const uid = this.schoolUid();
    if (this.isCloudActive() && uid) {
      void updateDoc(
        doc(firestoreDb, 'schools', uid),
        new FieldPath('schedule', 'platformActivityLog'),
        nextLog,
        new FieldPath('updatedAt'),
        serverTimestamp()
      ).catch(() => {});
    }
  }

  public clearPlatformActivityLog(actorName?: string): void {
    const db = this.load();
    const resolvedActor =
      (actorName && actorName.trim()) ||
      db.settings.teacherProfile?.displayName ||
      'Teacher';
    const priorCount = (db.settings.schedule.platformActivityLog ?? []).length;
    const resetEntry: PlatformActivityLogEntry = {
      id: `log_${Date.now()}_reset`,
      timestamp: new Date().toISOString(),
      actorRole: 'teacher',
      actorName: resolvedActor,
      category: 'teacher',
      action: 'Cleared platform activity log',
    };
    this.persistSchedule({
      ...db.settings.schedule,
      platformActivityLog: [resetEntry],
    });
    this.recordGovernanceAuditEvent({
      action: 'Cleared platform activity log',
      category: 'security',
      actorName: resolvedActor,
      detail: `Cleared ${priorCount} rolling classroom activity log entries.`,
    });
  }

  public getUnitBirdScarcityStatus(
    unitId: string,
    className: string,
    studentCode?: string
  ): {
    unitKey: string;
    maxSuperRare: number;
    maxLegendary: number;
    superRareClaimed: string[];
    legendaryClaimed: string[];
    superRareRemaining: number;
    legendaryRemaining: number;
    pupilSpark: 'super-rare' | 'legendary' | null;
    pupilAlreadyClaimedRare: boolean;
    pupilUnitLessonsCompleted: number;
    eligibleByMastery: boolean;
    pupilCanRollSuperRare: boolean;
    pupilCanRollLegendary: boolean;
  } {
    const db = this.load();
    const cfg: UnitBirdScarcityConfig = {
      ...DEFAULT_UNIT_BIRD_SCARCITY,
      ...(db.settings.schedule.unitBirdScarcity ?? {}),
    };
    const unitKey = `${unitId}::${className}`;
    const superRareClaimed = cfg.superRareClaimedByUnitClass?.[unitKey] ?? [];
    const legendaryClaimed = cfg.legendaryClaimedByUnitClass?.[unitKey] ?? [];
    const sparksMap = cfg.grantedSparksByUnitClass?.[unitKey] ?? {};

    const superRareRemaining = Math.max(
      0,
      cfg.maxSuperRarePerClassPerUnit - superRareClaimed.length
    );
    const legendaryRemaining = Math.max(
      0,
      cfg.maxLegendaryPerClassPerUnit - legendaryClaimed.length
    );

    const pupilSpark = studentCode ? sparksMap[studentCode] ?? null : null;
    const pupilAlreadyClaimedRare = Boolean(
      studentCode &&
        (superRareClaimed.includes(studentCode) || legendaryClaimed.includes(studentCode))
    );

    // Count how many lessons in this unit the pupil has scored >= 75% on
    const pupilUnitLessonsCompleted = studentCode
      ? db.gameScores.filter(
          (g) => g.studentCode === studentCode && g.unitId === unitId && g.bestScorePct >= 75
        ).length
      : 0;
    const pupilStreak = studentCode
      ? this.getPupilGamification(studentCode).totalCorrectAnswers
      : 0;

    // To keep Super Rare & Legendary truly special across the WHOLE unit:
    // Only pupils who hold a Golden Spark (teacher-chosen or lucky class draw) OR have reached
    // strong whole-unit mastery (>= 3 lessons mastered in this unit & >= 15 right answers) can even roll them!
    const eligibleByMastery = pupilUnitLessonsCompleted >= 3 && pupilStreak >= 15;

    const pupilCanRollSuperRare =
      superRareRemaining > 0 &&
      !pupilAlreadyClaimedRare &&
      (pupilSpark === 'super-rare' || pupilSpark === 'legendary' || eligibleByMastery);

    const pupilCanRollLegendary =
      legendaryRemaining > 0 &&
      !pupilAlreadyClaimedRare &&
      (pupilSpark === 'legendary' || (eligibleByMastery && pupilUnitLessonsCompleted >= 5));

    return {
      unitKey,
      maxSuperRare: cfg.maxSuperRarePerClassPerUnit,
      maxLegendary: cfg.maxLegendaryPerClassPerUnit,
      superRareClaimed,
      legendaryClaimed,
      superRareRemaining,
      legendaryRemaining,
      pupilSpark,
      pupilAlreadyClaimedRare,
      pupilUnitLessonsCompleted,
      eligibleByMastery,
      pupilCanRollSuperRare,
      pupilCanRollLegendary,
    };
  }

  private recordUnitRareBirdClaim(
    unitId: string,
    className: string,
    studentCode: string,
    rarity: 'super-rare' | 'legendary'
  ): void {
    const db = this.load();
    const prev: UnitBirdScarcityConfig = {
      ...DEFAULT_UNIT_BIRD_SCARCITY,
      ...(db.settings.schedule.unitBirdScarcity ?? {}),
    };
    const unitKey = `${unitId}::${className}`;
    const nextSuper = { ...(prev.superRareClaimedByUnitClass ?? {}) };
    const nextLeg = { ...(prev.legendaryClaimedByUnitClass ?? {}) };
    const nextSparks = { ...(prev.grantedSparksByUnitClass ?? {}) };

    if (rarity === 'super-rare') {
      const list = nextSuper[unitKey] ?? [];
      if (!list.includes(studentCode)) {
        nextSuper[unitKey] = [...list, studentCode];
      }
    } else {
      const list = nextLeg[unitKey] ?? [];
      if (!list.includes(studentCode)) {
        nextLeg[unitKey] = [...list, studentCode];
      }
    }

    // Consume the pupil's bonus spark once they claim their special reward
    if (nextSparks[unitKey]?.[studentCode]) {
      const classSparks = { ...nextSparks[unitKey] };
      delete classSparks[studentCode];
      nextSparks[unitKey] = classSparks;
    }

    this.persistSchedule({
      ...db.settings.schedule,
      unitBirdScarcity: {
        ...prev,
        superRareClaimedByUnitClass: nextSuper,
        legendaryClaimedByUnitClass: nextLeg,
        grantedSparksByUnitClass: nextSparks,
      },
    });
  }

  public updateUnitBirdScarcityLimits(maxSuperRare: number, maxLegendary: number): void {
    const db = this.load();
    const prev: UnitBirdScarcityConfig = {
      ...DEFAULT_UNIT_BIRD_SCARCITY,
      ...(db.settings.schedule.unitBirdScarcity ?? {}),
    };
    const safeSuper = Math.max(0, Math.min(12, Math.round(maxSuperRare)));
    const safeLeg = Math.max(0, Math.min(6, Math.round(maxLegendary)));
    const logEntry: PlatformActivityLogEntry = {
      id: `log_${Date.now()}_scarcity`,
      timestamp: new Date().toISOString(),
      actorRole: 'teacher',
      actorName: db.settings.teacherProfile?.displayName || 'Teacher',
      category: 'teacher',
      action: 'Updated unit spotlight limits',
      detail: `Updated class spotlight settings (${safeSuper} / ${safeLeg})`,
    };
    this.persistSchedule({
      ...db.settings.schedule,
      unitBirdScarcity: {
        ...prev,
        maxSuperRarePerClassPerUnit: safeSuper,
        maxLegendaryPerClassPerUnit: safeLeg,
      },
      platformActivityLog: [logEntry, ...(db.settings.schedule.platformActivityLog ?? [])].slice(
        0,
        180
      ),
    });
  }

  public grantUnitBirdSpark(
    unitId: string,
    className: string,
    studentCode: string,
    tier: 'super-rare' | 'legendary' | null
  ): void {
    const db = this.load();
    const prev: UnitBirdScarcityConfig = {
      ...DEFAULT_UNIT_BIRD_SCARCITY,
      ...(db.settings.schedule.unitBirdScarcity ?? {}),
    };
    const unitKey = `${unitId}::${className}`;
    const classSparks = { ...(prev.grantedSparksByUnitClass?.[unitKey] ?? {}) };
    if (tier) {
      classSparks[studentCode] = tier;
    } else {
      delete classSparks[studentCode];
    }

    const student = db.students.find((s) => s.code === studentCode);
    const logEntry: PlatformActivityLogEntry = {
      id: `log_${Date.now()}_spark`,
      timestamp: new Date().toISOString(),
      actorRole: 'teacher',
      actorName: db.settings.teacherProfile?.displayName || 'Teacher',
      className,
      category: 'birds',
      action: tier ? 'Awarded Computing Spotlight' : 'Removed Computing Spotlight',
      detail: student?.displayName ?? studentCode,
    };

    this.persistSchedule({
      ...db.settings.schedule,
      unitBirdScarcity: {
        ...prev,
        grantedSparksByUnitClass: {
          ...(prev.grantedSparksByUnitClass ?? {}),
          [unitKey]: classSparks,
        },
      },
      platformActivityLog: [logEntry, ...(db.settings.schedule.platformActivityLog ?? [])].slice(
        0,
        180
      ),
    });

    if (tier && student) {
      this.pushNotification({
        audience: 'student',
        targetId: student.code,
        studentCode: student.code,
        kind: 'announcement',
        title: 'You received a Computing Spotlight Award!',
        body: 'Fantastic effort in Computing this unit! Keep practising your lesson skills and badges.',
      });
    }
  }

  public pickLuckyPupilsForUnitSparks(
    unitId: string,
    className: string,
    count = 3
  ): Array<{ student: Student; tier: 'super-rare' | 'legendary' }> {
    const db = this.load();
    const status = this.getUnitBirdScarcityStatus(unitId, className);
    const existingSparks =
      db.settings.schedule.unitBirdScarcity?.grantedSparksByUnitClass?.[status.unitKey] ?? {};

    const candidates = db.students.filter(
      (s) =>
        s.className === className &&
        s.active &&
        !status.superRareClaimed.includes(s.code) &&
        !status.legendaryClaimed.includes(s.code) &&
        !existingSparks[s.code]
    );

    const shuffled = [...candidates].sort(() => Math.random() - 0.5);
    const picked = shuffled.slice(0, Math.max(1, Math.min(count, shuffled.length)));
    const results: Array<{ student: Student; tier: 'super-rare' | 'legendary' }> = [];

    picked.forEach((student, idx) => {
      const tier: 'super-rare' | 'legendary' =
        idx === 0 && status.legendaryRemaining > 0 ? 'legendary' : 'super-rare';
      this.grantUnitBirdSpark(unitId, className, student.code, tier);
      results.push({ student, tier });
    });
    return results;
  }

  // ===================== PHASE 3: SMART AUTOMATION, BEHAVIOUR & FEEDBACK =====================

  public updateSmartAutomationSettings(patch: {
    autoReplyToMessages?: boolean;
    autoRagAdaptivePacks?: boolean;
  }): void {
    const db = this.load();
    this.persistSchedule({
      ...db.settings.schedule,
      ...(typeof patch.autoReplyToMessages === 'boolean'
        ? { autoReplyToMessages: patch.autoReplyToMessages }
        : {}),
      ...(typeof patch.autoRagAdaptivePacks === 'boolean'
        ? { autoRagAdaptivePacks: patch.autoRagAdaptivePacks }
        : {}),
    });
  }

  public recordBehaviourEntry(params: {
    student: Student;
    level: BehaviourLevel;
    category: string;
    comment: string;
    lessonId?: string;
    lessonTitle?: string;
    recordedBy?: string;
  }): BehaviourRecord {
    const db = this.load();
    const now = new Date().toISOString();
    const record: BehaviourRecord = {
      id: `beh_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      studentCode: params.student.code,
      studentName: params.student.displayName,
      className: params.student.className,
      yearGroup: params.student.yearGroup,
      level: params.level,
      category: params.category.trim().slice(0, 140) || 'Computing Lab Attitude',
      comment: params.comment.trim().slice(0, 500),
      ...(params.lessonId ? { lessonId: params.lessonId } : {}),
      ...(params.lessonTitle ? { lessonTitle: params.lessonTitle } : {}),
      recordedAt: now,
      recordedBy: params.recordedBy?.trim().slice(0, 80) || 'Mr. Mohammed Omar',
    };

    const existing = db.settings.schedule.behaviourRecords ?? [];
    const existingNotifs = db.settings.schedule.notifications ?? [];
    const nextNotifs = [...existingNotifs];

    // Only positive commendations (L1 / L2) notify the pupil directly; L3 / L4 stay strictly teacher/parent pastoral records
    if (params.level === 'exemplary' || params.level === 'good') {
      nextNotifs.unshift({
        id: `ntf_beh_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        audience: 'student',
        targetId: params.student.code,
        kind: 'award',
        title:
          params.level === 'exemplary'
            ? 'Exemplary Behaviour Commendation!'
            : 'Positive Lab Attitude Recognised!',
        body: `${record.category}${record.comment ? ` — ${record.comment}` : ''}`.slice(0, 180),
        createdAt: now,
        studentCode: params.student.code,
        readByIds: [],
      });
    }

    this.persistSchedule({
      ...db.settings.schedule,
      behaviourRecords: [record, ...existing].slice(0, 300),
      notifications: nextNotifs.slice(0, 250),
    });
    void this.upsertDoc('behaviourRecords', record.id, { ...record }, { comment: record.comment });

    this.logPlatformActivity({
      actorRole: 'teacher',
      actorName: record.recordedBy,
      className: params.student.className,
      yearGroup: params.student.yearGroup,
      category: 'teacher',
      action: `Recorded Behaviour (${params.level.toUpperCase()}) for ${params.student.displayName}`,
      detail: record.category,
    });
    return record;
  }

  public markBehaviourParentNotified(
    recordId: string,
    channel: 'outlook' | 'classdojo'
  ): void {
    const db = this.load();
    const now = new Date().toISOString();
    let updatedRec: BehaviourRecord | null = null;
    const next = (db.settings.schedule.behaviourRecords ?? []).map((r) => {
      if (r.id === recordId) {
        updatedRec = { ...r, parentNotifiedAt: now, parentChannel: channel };
        return updatedRec;
      }
      return r;
    });
    this.persistSchedule({
      ...db.settings.schedule,
      behaviourRecords: next,
    });
    if (updatedRec) {
      const rec = updatedRec as BehaviourRecord;
      void this.upsertDoc(
        'behaviourRecords',
        rec.id,
        { ...rec },
        { parentNotifiedAt: now, parentChannel: channel }
      );
    }
  }

  public saveLessonFeedback(params: {
    student: Student;
    unitId: string;
    lessonId: string;
    lessonTitle: string;
    www: string;
    ebi: string;
    createdBy?: string;
  }): LessonFeedbackEntry | null {
    const www = params.www.trim().slice(0, 400);
    const ebi = params.ebi.trim().slice(0, 400);
    if (!www && !ebi) return null;

    const db = this.load();
    const now = new Date().toISOString();
    const entry: LessonFeedbackEntry = {
      id: `fb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      studentCode: params.student.code,
      studentName: params.student.displayName,
      className: params.student.className,
      unitId: params.unitId,
      lessonId: params.lessonId,
      lessonTitle: params.lessonTitle,
      www: www || 'Great effort in Computing today!',
      ebi: ebi || 'Keep practising your key vocabulary and checking your steps.',
      createdAt: now,
      createdBy: params.createdBy?.trim().slice(0, 80) || 'Mr. Mohammed Omar',
    };

    const existing = db.settings.schedule.lessonFeedback ?? [];
    const existingNotifs = db.settings.schedule.notifications ?? [];
    const studentNotif: AppNotification = {
      id: `ntf_fb_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      audience: 'student',
      targetId: params.student.code,
      kind: 'teacher-reply',
      title: `Teacher Feedback (${params.lessonTitle})`,
      body: `WWW: ${entry.www}`.slice(0, 180),
      createdAt: now,
      lessonId: params.lessonId,
      studentCode: params.student.code,
      readByIds: [],
    };

    this.persistSchedule({
      ...db.settings.schedule,
      lessonFeedback: [entry, ...existing].slice(0, 300),
      notifications: [studentNotif, ...existingNotifs].slice(0, 250),
    });
    const { createdAt: fbCreatedAt, ...fbRest } = entry;
    void this.upsertDoc(
      'lessonFeedback',
      entry.id,
      { ...fbRest, feedbackCreatedAt: fbCreatedAt },
      { www: entry.www, ebi: entry.ebi }
    );
    return entry;
  }

  public acknowledgeLessonFeedback(feedbackId: string, studentCode: string): void {
    const db = this.load();
    const now = new Date().toISOString();
    let updatedEntry: LessonFeedbackEntry | null = null;
    const next = (db.settings.schedule.lessonFeedback ?? []).map((f) => {
      if (f.id === feedbackId && f.studentCode === studentCode && !f.acknowledgedByPupilAt) {
        updatedEntry = { ...f, acknowledgedByPupilAt: now };
        return updatedEntry;
      }
      return f;
    });
    if (!updatedEntry) return;
    const fb = updatedEntry as LessonFeedbackEntry;
    this.persistSchedule({
      ...db.settings.schedule,
      lessonFeedback: next,
    });
    const { createdAt: fbCreatedAt, ...fbRest } = fb;
    void this.upsertDoc(
      'lessonFeedback',
      fb.id,
      { ...fbRest, feedbackCreatedAt: fbCreatedAt },
      { acknowledgedByPupilAt: now }
    );
    this.awardActivityReward(studentCode, {
      activityKey: `fb_ack_${feedbackId}`,
      label: 'Read & Acted on Teacher Feedback',
      coins: 10,
      gems: 0,
      xpBonus: 12,
    });
  }

  public completeAdaptiveRagPack(packId: string, studentCode: string): boolean {
    const db = this.load();
    const now = new Date().toISOString();
    let marked = false;
    const next = (db.settings.schedule.adaptiveRagPacks ?? []).map((p) => {
      if (p.id === packId && p.studentCode === studentCode && !p.completedByPupil) {
        marked = true;
        return { ...p, completedByPupil: true, completedAt: now };
      }
      return p;
    });
    if (!marked) return false;
    this.persistSchedule({
      ...db.settings.schedule,
      adaptiveRagPacks: next,
    });
    this.awardActivityReward(studentCode, {
      activityKey: `rag_pack_${packId}_${now.slice(0, 10)}`,
      label: 'Completed Adaptive RAG Activity Pack',
      coins: 15,
      gems: 0,
      xpBonus: 15,
    });
    return true;
  }

  // ===================== PHASE 4: STARTER, BUG JOURNAL, SUBMISSIONS & WALK-AROUND OBSERVATIONS =====================

  public recordBugJournalEntry(
    params: Omit<BugJournalEntry, 'id' | 'missedAt'>
  ): BugJournalEntry | null {
    const db = this.load();
    const promptClean = params.questionPrompt.trim().slice(0, 320);
    if (!promptClean || !Array.isArray(params.options) || params.options.length < 2) return null;

    const existing = db.settings.schedule.bugJournalEntries ?? [];
    const alreadyOpen = existing.find(
      (b) =>
        b.studentCode === params.studentCode &&
        b.questionPrompt === promptClean &&
        !b.fixedAt
    );
    if (alreadyOpen) return alreadyOpen;

    const resolvedClassName =
      params.className ||
      db.students.find((s) => s.code === params.studentCode)?.className ||
      undefined;

    const entry: BugJournalEntry = {
      id: `bug_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      studentCode: params.studentCode,
      ...(resolvedClassName ? { className: resolvedClassName } : {}),
      unitId: params.unitId,
      lessonId: params.lessonId,
      lessonTitle: params.lessonTitle.trim().slice(0, 120),
      questionPrompt: promptClean,
      options: params.options.slice(0, 4).map((o) => o.trim().slice(0, 220)),
      correctIndex: Math.max(0, Math.min(params.correctIndex, Math.min(3, params.options.length - 1))),
      explanation: params.explanation.trim().slice(0, 320),
      missedAt: new Date().toISOString(),
    };

    this.persistSchedule({
      ...db.settings.schedule,
      bugJournalEntries: [entry, ...existing].slice(0, 300),
    });
    void this.upsertDoc('bugJournalEntries', entry.id, { ...entry }, {});
    return entry;
  }

  public markBugJournalFixed(entryId: string, studentCode: string): boolean {
    const db = this.load();
    const now = new Date().toISOString();
    const studentClass = db.students.find((s) => s.code === studentCode)?.className;
    let fixedEntry: BugJournalEntry | null = null;
    const next = (db.settings.schedule.bugJournalEntries ?? []).map((b) => {
      if (b.id === entryId && b.studentCode === studentCode && !b.fixedAt) {
        const resolvedClass = b.className || studentClass || undefined;
        fixedEntry = {
          ...b,
          ...(resolvedClass ? { className: resolvedClass } : {}),
          fixedAt: now,
        };
        return fixedEntry;
      }
      return b;
    });
    if (!fixedEntry) return false;
    const bug = fixedEntry as BugJournalEntry;

    this.persistSchedule({
      ...db.settings.schedule,
      bugJournalEntries: next,
    });
    void this.upsertDoc(
      'bugJournalEntries',
      bug.id,
      { ...bug },
      { fixedAt: now, ...(bug.className ? { className: bug.className } : {}) }
    );
    this.awardActivityReward(studentCode, {
      activityKey: `bug_fix_${entryId}`,
      label: 'Fixed a Bug in My Bug Journal (Growth Mindset!)',
      coins: 20,
      gems: 0,
      xpBonus: 20,
    });
    return true;
  }

  public recordStarterWarmupComplete(
    studentCode: string,
    scoreOutOf3: number
  ): StarterWarmupRecord {
    const db = this.load();
    const today = new Date().toISOString().slice(0, 10);
    const map = { ...(db.settings.schedule.starterStreaksByStudent ?? {}) };
    const prev = map[studentCode];

    const alreadyDoneToday = prev?.lastDate === today;
    const nextRecord: StarterWarmupRecord = alreadyDoneToday
      ? prev
      : {
          lastDate: today,
          streak: (prev?.streak ?? 0) + 1,
          totalCompleted: (prev?.totalCompleted ?? 0) + 1,
        };

    map[studentCode] = nextRecord;
    this.persistSchedule({
      ...db.settings.schedule,
      starterStreaksByStudent: map,
    });

    if (!alreadyDoneToday) {
      this.awardActivityReward(studentCode, {
        activityKey: `starter_warmup_${today}`,
        label: `60-Second Lab Starter (${Math.max(0, Math.min(3, scoreOutOf3))}/3)`,
        coins: 15,
        gems: 0,
        xpBonus: 15,
      });
    }
    return nextRecord;
  }

  public submitPupilWorkSnapshot(params: {
    student: Student;
    unitId: string;
    lessonId: string;
    lessonTitle: string;
    toolName: string;
    reflection: string;
    snapshotDataUrl?: string;
    fileName?: string;
    fileMimeType?: string;
    fileSizeBytes?: number;
    fileDriveUrl?: string;
    fileDriveId?: string;
    voiceNoteDataUrl?: string;
    voiceNoteDurationSec?: number;
    voiceNoteDriveUrl?: string;
    voiceNoteDriveId?: string;
    voiceNoteFileName?: string;
    rubricChecks?: { logic?: boolean; debugging?: boolean; craft?: boolean };
  }): PupilWorkSubmission {
    const db = this.load();
    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    const sgCheck = runSafeguardingTextCheck(params.reflection);
    const cleanReflection =
      sgCheck.safeText.slice(0, 260) || 'I built and tested my project!';
    if (sgCheck.flagged && sgCheck.severity !== 'none') {
      this.recordSafeguardingAlert({
        studentCode: params.student.code,
        studentName: params.student.displayName,
        className: params.student.className,
        source: 'submission',
        severity: sgCheck.severity,
        reasons: sgCheck.reasons,
        redactedExcerpt: cleanReflection,
      });
    }
    const cleanTool = params.toolName.trim().slice(0, 80) || 'Computing Simulator';
    const safeSnapshot =
      params.snapshotDataUrl &&
      /^data:image\/(?!svg)/i.test(params.snapshotDataUrl) &&
      params.snapshotDataUrl.length <= 45000
        ? params.snapshotDataUrl
        : undefined;
    const safeFileName = params.fileName?.trim().slice(0, 160) || undefined;
    const safeFileMimeType = params.fileMimeType?.trim().slice(0, 120) || undefined;
    const safeFileSizeBytes =
      typeof params.fileSizeBytes === 'number' &&
      Number.isFinite(params.fileSizeBytes) &&
      params.fileSizeBytes >= 0 &&
      params.fileSizeBytes <= 15_000_000
        ? Math.round(params.fileSizeBytes)
        : undefined;
    const safeFileDriveUrl =
      params.fileDriveUrl && /^https:\/\//.test(params.fileDriveUrl.trim())
        ? params.fileDriveUrl.trim().slice(0, 500)
        : undefined;
    const safeFileDriveId = params.fileDriveId?.trim().slice(0, 160) || undefined;
    const safeVoiceNote =
      params.voiceNoteDataUrl &&
      params.voiceNoteDataUrl.startsWith('data:audio/') &&
      params.voiceNoteDataUrl.length <= 250_000
        ? params.voiceNoteDataUrl
        : undefined;
    const safeVoiceDuration =
      typeof params.voiceNoteDurationSec === 'number' &&
      Number.isFinite(params.voiceNoteDurationSec)
        ? Math.max(0, Math.min(25, Math.round(params.voiceNoteDurationSec)))
        : undefined;
    const safeVoiceDriveUrl =
      params.voiceNoteDriveUrl && /^https:\/\//.test(params.voiceNoteDriveUrl.trim())
        ? params.voiceNoteDriveUrl.trim().slice(0, 500)
        : undefined;
    const safeVoiceDriveId = params.voiceNoteDriveId?.trim().slice(0, 160) || undefined;
    const safeVoiceFileName = params.voiceNoteFileName?.trim().slice(0, 160) || undefined;
    const safeRubricChecks = params.rubricChecks
      ? {
          logic: Boolean(params.rubricChecks.logic),
          debugging: Boolean(params.rubricChecks.debugging),
          craft: Boolean(params.rubricChecks.craft),
        }
      : undefined;

    const submission: PupilWorkSubmission = {
      id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      studentCode: params.student.code,
      studentName: params.student.displayName,
      className: params.student.className,
      yearGroup: params.student.yearGroup,
      unitId: params.unitId,
      lessonId: params.lessonId,
      lessonTitle: params.lessonTitle.trim().slice(0, 120),
      toolName: cleanTool,
      reflection: cleanReflection,
      ...(safeSnapshot ? { snapshotDataUrl: safeSnapshot } : {}),
      ...(safeFileName ? { fileName: safeFileName } : {}),
      ...(safeFileMimeType ? { fileMimeType: safeFileMimeType } : {}),
      ...(safeFileSizeBytes !== undefined ? { fileSizeBytes: safeFileSizeBytes } : {}),
      ...(safeFileDriveUrl ? { fileDriveUrl: safeFileDriveUrl } : {}),
      ...(safeFileDriveId ? { fileDriveId: safeFileDriveId } : {}),
      ...(safeVoiceNote ? { voiceNoteDataUrl: safeVoiceNote } : {}),
      ...(safeVoiceDuration !== undefined ? { voiceNoteDurationSec: safeVoiceDuration } : {}),
      ...(safeVoiceDriveUrl ? { voiceNoteDriveUrl: safeVoiceDriveUrl } : {}),
      ...(safeVoiceDriveId ? { voiceNoteDriveId: safeVoiceDriveId } : {}),
      ...(safeVoiceFileName ? { voiceNoteFileName: safeVoiceFileName } : {}),
      ...(safeRubricChecks ? { rubricChecks: safeRubricChecks } : {}),
      submittedAt: now,
    };

    const existingSubs = db.settings.schedule.pupilSubmissions ?? [];
    const existingNotifs = db.settings.schedule.notifications ?? [];
    const teacherNotif: AppNotification = {
      id: `ntf_sub_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      audience: 'teacher',
      kind: 'announcement',
      title: `Work Submitted: ${params.student.displayName} (${params.student.className})`,
      body: `${cleanTool} — "${cleanReflection}"`.slice(0, 180),
      createdAt: now,
      lessonId: params.lessonId,
      studentCode: params.student.code,
      readByIds: [],
    };

    this.persistSchedule({
      ...db.settings.schedule,
      pupilSubmissions: [submission, ...existingSubs].slice(0, 250),
      notifications: [teacherNotif, ...existingNotifs].slice(0, 250),
    });
    void this.upsertDoc('pupilSubmissions', submission.id, { ...submission }, {});

    this.appendPupilEvidenceSnapshot(params.student.code, {
      title: `${cleanTool} · ${params.lessonTitle.slice(0, 48)}`,
      unitId: params.unitId,
      lessonId: params.lessonId,
      kind: 'simulator',
      ...(safeSnapshot ? { dataUrl: safeSnapshot } : {}),
      summary: cleanReflection,
    });

    this.awardActivityReward(params.student.code, {
      activityKey: `work_sub_${params.lessonId}_${toFirestoreId(cleanTool)}_${today}`,
      label: `Submitted ${cleanTool} Work to Teacher`,
      coins: 15,
      gems: 0,
      xpBonus: 15,
    });

    return submission;
  }

  public updateSubmissionRubric(
    submissionId: string,
    rubricChecks: { logic?: boolean; debugging?: boolean; craft?: boolean }
  ): PupilWorkSubmission | null {
    const db = this.load();
    let updated: PupilWorkSubmission | null = null;
    const nextSubs = (db.settings.schedule.pupilSubmissions ?? []).map((sub) => {
      if (sub.id !== submissionId) return sub;
      const merged = {
        logic: rubricChecks.logic ?? Boolean(sub.rubricChecks?.logic),
        debugging: rubricChecks.debugging ?? Boolean(sub.rubricChecks?.debugging),
        craft: rubricChecks.craft ?? Boolean(sub.rubricChecks?.craft),
      };
      updated = { ...sub, rubricChecks: merged };
      return updated;
    });
    if (!updated) return null;
    this.persistSchedule({ ...db.settings.schedule, pupilSubmissions: nextSubs });
    const sub = updated as PupilWorkSubmission;
    void this.upsertDoc('pupilSubmissions', sub.id, { ...sub }, { rubricChecks: sub.rubricChecks });
    return sub;
  }

  public saveUnitBaselineCheck(record: {
    studentCode: string;
    unitId: string;
    preCorrect: number;
    preTotal: number;
    preScorePct?: number;
    completedAt?: string;
  }): UnitBaselineCheckRecord {
    const db = this.load();
    const normCode = record.studentCode.toUpperCase();
    const key = `${normCode}::${record.unitId}`;
    const existing = db.settings.schedule.unitBaselines ?? {};
    const safeTotal = Math.max(1, Math.round(record.preTotal));
    const safeCorrect = Math.max(0, Math.min(safeTotal, Math.round(record.preCorrect)));
    const safePct =
      typeof record.preScorePct === 'number'
        ? Math.max(0, Math.min(100, Math.round(record.preScorePct)))
        : Math.round((safeCorrect / safeTotal) * 100);
    const saved: UnitBaselineCheckRecord = {
      id: existing[key]?.id ?? `base_${normCode}_${record.unitId}`,
      studentCode: normCode,
      unitId: record.unitId,
      preScorePct: safePct,
      preCorrect: safeCorrect,
      preTotal: safeTotal,
      completedAt: record.completedAt ?? new Date().toISOString(),
    };
    this.persistSchedule({
      ...db.settings.schedule,
      unitBaselines: { ...existing, [key]: saved },
    });
    return saved;
  }

  public getUnitBaselineCheck(studentCode: string, unitId: string): UnitBaselineCheckRecord | undefined {
    const key = `${studentCode.toUpperCase()}::${unitId}`;
    return this.load().settings.schedule.unitBaselines?.[key];
  }

  public reviewPupilSubmission(
    submissionId: string,
    action: 'verify' | 'star' | 'feedback'
  ): PupilWorkSubmission | null {
    const db = this.load();
    let updated: PupilWorkSubmission | null = null;
    const nextSubs = (db.settings.schedule.pupilSubmissions ?? []).map((sub) => {
      if (sub.id !== submissionId) return sub;
      updated = {
        ...sub,
        ...(action === 'verify' ? { verifiedByTeacher: true } : {}),
        ...(action === 'star' ? { teacherStarAwarded: true } : {}),
        ...(action === 'feedback' ? { teacherFeedbackSent: true } : {}),
      };
      return updated;
    });

    if (!updated) return null;
    const sub = updated as PupilWorkSubmission;

    this.persistSchedule({
      ...db.settings.schedule,
      pupilSubmissions: nextSubs,
    });
    void this.upsertDoc(
      'pupilSubmissions',
      sub.id,
      { ...sub },
      {
        ...(action === 'verify' ? { verifiedByTeacher: true } : {}),
        ...(action === 'star' ? { teacherStarAwarded: true } : {}),
        ...(action === 'feedback' ? { teacherFeedbackSent: true } : {}),
      }
    );

    if (action === 'star') {
      this.awardClassroomPoints({
        studentCode: sub.studentCode,
        points: 5,
        reason: `Star Practical Work: ${sub.toolName}`,
        lessonId: sub.lessonId,
        lessonTitle: sub.lessonTitle,
      });
    } else if (action === 'verify') {
      this.pushNotification({
        audience: 'student',
        targetId: sub.studentCode,
        kind: 'award',
        title: `Mr. Mohammed Omar verified your ${sub.toolName} work!`,
        body: `Brilliant effort on ${sub.lessonTitle}. Keep up the awesome Computing!`,
        lessonId: sub.lessonId,
        studentCode: sub.studentCode,
      });
    }

    return sub;
  }

  public recordLabObservation(params: {
    student: Student;
    pcNumber?: number;
    tag: string;
    note: string;
    recordedBy?: string;
  }): LabObservationEntry {
    const db = this.load();
    const now = new Date().toISOString();
    const cleanTag = params.tag.trim().slice(0, 80) || 'Lab Observation';
    const cleanNote = params.note.trim().slice(0, 320);
    const entry: LabObservationEntry = {
      id: `obs_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      studentCode: params.student.code,
      studentName: params.student.displayName,
      className: params.student.className,
      ...(typeof params.pcNumber === 'number' && params.pcNumber >= 1 && params.pcNumber <= 25
        ? { pcNumber: params.pcNumber }
        : {}),
      tag: cleanTag,
      note: cleanNote || cleanTag,
      recordedAt: now,
      recordedBy: params.recordedBy?.trim().slice(0, 80) || 'Mr. Mohammed Omar',
    };

    const existing = db.settings.schedule.labObservations ?? [];
    this.persistSchedule({
      ...db.settings.schedule,
      labObservations: [entry, ...existing].slice(0, 300),
    });
    void this.upsertDoc('labObservations', entry.id, { ...entry }, { tag: entry.tag, note: entry.note });

    // Also append seamlessly into the pupil's active unit teacher note so it flows into Unit & Term Reports!
    const ctx = detectStudentActiveContext(db, params.student.code);
    if (ctx.unit) {
      const existingNote =
        db.teacherNotes.find(
          (n) => n.studentCode === params.student.code && n.unitId === ctx.unit!.id
        )?.note ?? '';
      const line = `[${now.slice(0, 10)} · ${cleanTag}] ${entry.note}`;
      const mergedNote = existingNote ? `${existingNote}\n${line}` : line;
      this.saveTeacherNote(params.student.code, ctx.unit.id, mergedNote.slice(0, 1200));
    }

    return entry;
  }

  // ===================== WAVES A-D: SAFEGUARDING DSL LOG, DIRT LOOP, SILENT LAB, BOSS QUESTS & WHITEBOARD INK =====================

  public recordSafeguardingAlert(params: {
    studentCode: string;
    studentName: string;
    className: string;
    source: SafeguardingAlert['source'];
    severity: Exclude<SafeguardingSeverity, 'none'>;
    reasons: string[];
    redactedExcerpt: string;
  }): SafeguardingAlert {
    const db = this.load();
    const now = new Date().toISOString();
    const alert: SafeguardingAlert = {
      id: `sg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      studentCode: params.studentCode,
      studentName: params.studentName.trim().slice(0, 80) || params.studentCode,
      className: params.className.trim().slice(0, 20) || 'KS2',
      source: params.source,
      severity: params.severity,
      reasons: params.reasons.slice(0, 4),
      redactedExcerpt: params.redactedExcerpt.trim().slice(0, 220),
      createdAt: now,
    };
    const existingAlerts = db.settings.schedule.safeguardingAlerts ?? [];
    const existingNotifs = db.settings.schedule.notifications ?? [];
    const urgentNotif: AppNotification[] =
      params.severity === 'tier2_dsl_urgent'
        ? [
            {
              id: `ntf_dsl_${alert.id}`,
              audience: 'teacher',
              kind: 'safeguarding',
              title:
                params.source === 'pupil-worry'
                  ? `Student Concern — ${alert.studentName} (${alert.className})`
                  : `DSL Safeguarding Check — ${alert.studentName} (${alert.className})`,
              body: `${alert.redactedExcerpt || alert.reasons[0] || 'Pastoral phrase flagged'}`.slice(
                0,
                180
              ),
              createdAt: now,
              studentCode: alert.studentCode,
              readByIds: [],
            },
          ]
        : [];

    this.persistSchedule({
      ...db.settings.schedule,
      safeguardingAlerts: [alert, ...existingAlerts].slice(0, 150),
      notifications: [...urgentNotif, ...existingNotifs].slice(0, 250),
    });
    const { createdAt: alertCreatedAt, ...alertRest } = alert;
    void this.upsertDoc(
      'safeguardingAlerts',
      alert.id,
      { ...alertRest, alertCreatedAt },
      {}
    );

    // Relay urgent student-triggered safeguarding flags across devices via server API
    // (pupil-worry reports are awaited directly in PupilReportWorryModal for delivery confirmation)
    if (params.severity === 'tier2_dsl_urgent' && params.source !== 'pupil-worry') {
      void apiClient
        .submitPupilConcern({
          id: alert.id,
          studentCode: alert.studentCode,
          studentName: alert.studentName,
          className: alert.className,
          categoryLabel: alert.reasons[0] || 'Safeguarding alert',
          source: alert.source,
          severity: alert.severity,
          reasons: alert.reasons,
          redactedExcerpt: alert.redactedExcerpt,
          createdAt: alert.createdAt,
        })
        .catch(() => {
          // Best-effort relay when offline
        });
    }

    this.logPlatformActivity({
      actorRole: 'student',
      actorName: alert.studentName,
      actorCode: alert.studentCode,
      className: alert.className,
      category: 'teacher',
      action:
        params.severity === 'tier2_dsl_urgent'
          ? `DSL Urgent Safeguarding Alert (${params.source})`
          : `Safeguarding / PII Filter (${params.source})`,
      detail: alert.reasons.join(' · '),
    });
    return alert;
  }

  /**
   * Ingests server-delivered or real-time SSE student safeguarding concerns into the
   * teacher's local database and raises unread safeguarding notifications for new items.
   */
  public ingestServerSafeguardingAlerts(alerts: SafeguardingAlert[]): number {
    if (!Array.isArray(alerts) || alerts.length === 0) return 0;
    const db = this.load();
    const existingAlerts = db.settings.schedule.safeguardingAlerts ?? [];
    const existingIds = new Set(existingAlerts.map((a) => a.id));
    const existingNotifs = db.settings.schedule.notifications ?? [];
    const existingNotifIds = new Set(existingNotifs.map((n) => n.id));
    const dismissedIds = new Set(db.settings.schedule.dismissedNotificationIds ?? []);

    const mergedAlerts = mergeSafeguardingAlerts(existingAlerts, alerts, 150);
    const addedNotifs: AppNotification[] = [];
    let newlyAddedUnreviewed = 0;

    for (const incoming of alerts) {
      if (!incoming?.id || !incoming.studentCode) continue;
      const isNewAlert = !existingIds.has(incoming.id);
      if (isNewAlert && !incoming.reviewedByDslAt) {
        newlyAddedUnreviewed += 1;
      }
      const notifId = `ntf_dsl_${incoming.id}`;
      if (
        !incoming.reviewedByDslAt &&
        !existingNotifIds.has(notifId) &&
        !dismissedIds.has(notifId)
      ) {
        existingNotifIds.add(notifId);
        addedNotifs.push({
          id: notifId,
          audience: 'teacher',
          kind: 'safeguarding',
          title:
            incoming.source === 'pupil-worry'
              ? `Student Concern — ${incoming.studentName} (${incoming.className})`
              : `DSL Safeguarding Check — ${incoming.studentName} (${incoming.className})`,
          body: (incoming.redactedExcerpt || incoming.reasons?.[0] || 'Student raised a concern').slice(
            0,
            180
          ),
          createdAt: incoming.createdAt || new Date().toISOString(),
          studentCode: incoming.studentCode,
          readByIds: [],
        });
      }
    }

    const alertsChanged =
      mergedAlerts.length !== existingAlerts.length ||
      mergedAlerts.some((a, i) => {
        const prev = existingAlerts[i];
        return (
          !prev ||
          prev.id !== a.id ||
          prev.reviewedByDslAt !== a.reviewedByDslAt ||
          prev.dslNote !== a.dslNote
        );
      });

    if (!alertsChanged && addedNotifs.length === 0) return 0;

    this.persistSchedule({
      ...db.settings.schedule,
      safeguardingAlerts: mergedAlerts,
      notifications:
        addedNotifs.length > 0
          ? [...addedNotifs, ...existingNotifs].slice(0, 250)
          : existingNotifs,
    });
    return newlyAddedUnreviewed;
  }

  /**
   * Merges cross-device 1-to-1 direct messages fetched from the server (or pushed over SSE)
   * into the local store so teacher replies and pupil questions sync across devices.
   */
  public ingestServerDirectMessages(
    messages: ServerDirectMessageRecord[],
    options?: { raiseTeacherNotif?: boolean }
  ): number {
    if (!Array.isArray(messages) || messages.length === 0) return 0;
    const db = this.load();
    const existingMsgs = db.settings.schedule.directMessages ?? [];
    const byId = new Map<string, DirectMessage>(existingMsgs.map((m) => [m.id, m]));
    const existingNotifs = db.settings.schedule.notifications ?? [];
    const existingNotifIds = new Set(existingNotifs.map((n) => n.id));
    const dismissedIds = new Set(db.settings.schedule.dismissedNotificationIds ?? []);
    const addedNotifs: AppNotification[] = [];
    let newlyAdded = 0;

    for (const incoming of messages) {
      if (!incoming?.id || !incoming.studentCode || !incoming.text) continue;
      const prev = byId.get(incoming.id);
      const student = db.students.find((s) => s.code === incoming.studentCode);
      const lesson = incoming.lessonId ? db.lessons.find((l) => l.id === incoming.lessonId) : undefined;
      if (prev) {
        const nextReadTeacher = Boolean(prev.readByTeacher || incoming.readByTeacher);
        const nextReadStudent = Boolean(prev.readByStudent || incoming.readByStudent);
        if (nextReadTeacher !== prev.readByTeacher || nextReadStudent !== prev.readByStudent) {
          byId.set(incoming.id, {
            ...prev,
            readByTeacher: nextReadTeacher,
            readByStudent: nextReadStudent,
          });
          newlyAdded += 1;
        }
        continue;
      }

      const hydrated: DirectMessage = {
        id: incoming.id,
        studentCode: incoming.studentCode,
        studentName: student?.displayName || incoming.studentName || incoming.studentCode,
        className: student?.className || incoming.className || 'KS2',
        yearGroup: student?.yearGroup || 'Year 4',
        sender: incoming.sender === 'teacher' ? 'teacher' : 'student',
        body: incoming.text.slice(0, 400),
        ...(incoming.lessonId ? { lessonId: incoming.lessonId } : {}),
        ...(lesson?.title ? { lessonTitle: lesson.title } : {}),
        createdAt: incoming.createdAt || new Date().toISOString(),
        readByTeacher: incoming.sender === 'teacher' ? true : Boolean(incoming.readByTeacher),
        readByStudent: incoming.sender === 'student' ? true : Boolean(incoming.readByStudent),
      };
      byId.set(hydrated.id, hydrated);
      newlyAdded += 1;

      if (
        options?.raiseTeacherNotif &&
        hydrated.sender === 'student' &&
        !hydrated.readByTeacher
      ) {
        const notifId = `ntf_msg_${hydrated.id}`;
        if (!existingNotifIds.has(notifId) && !dismissedIds.has(notifId)) {
          existingNotifIds.add(notifId);
          addedNotifs.push({
            id: notifId,
            audience: 'teacher',
            kind: 'student-message',
            title: `Message from ${hydrated.studentName} (${hydrated.className})`,
            body: hydrated.body.slice(0, 180),
            createdAt: hydrated.createdAt,
            ...(hydrated.lessonId ? { lessonId: hydrated.lessonId } : {}),
            studentCode: hydrated.studentCode,
            readByIds: [],
          });
        }
      }
    }

    if (newlyAdded === 0 && addedNotifs.length === 0) return 0;

    const mergedMsgs = Array.from(byId.values())
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
      .slice(0, 400);

    this.persistSchedule({
      ...db.settings.schedule,
      directMessages: mergedMsgs,
      notifications:
        addedNotifs.length > 0
          ? [...addedNotifs, ...existingNotifs].slice(0, 250)
          : existingNotifs,
    });
    return newlyAdded;
  }

  /**
   * Merges cross-device pupil lesson-pathway progress snapshots pushed from
   * pupil devices into the teacher's local AfL database.
   */
  public ingestServerPupilProgress(records: ServerPupilProgressRecord[]): number {
    if (!Array.isArray(records) || records.length === 0) return 0;
    const db = this.load();
    const existingGamification = { ...(db.settings.schedule.pupilGamification ?? {}) };
    let changed = 0;

    for (const rec of records) {
      if (!rec?.studentCode || !rec.lessonId) continue;
      const prevState = existingGamification[rec.studentCode] ?? this.getPupilGamification(rec.studentCode);
      const prevLesson = prevState.lessonStepsCompleted?.[rec.lessonId] ?? {};
      const prevHighest = Math.max(
        prevLesson.currentJourneyStep ?? 0,
        ...(prevLesson.completedJourneySteps ?? [])
      );
      const nextStep = Math.max(prevHighest, Math.max(0, Math.min(6, Math.round(rec.highestStep || 0))));
      const nextCompleted = new Set<number>(prevLesson.completedJourneySteps ?? []);
      if (nextStep >= 2) nextCompleted.add(1);
      if (nextStep >= 3) nextCompleted.add(2);
      if (nextStep >= 4) nextCompleted.add(3);
      if (nextStep >= 5) nextCompleted.add(4);
      if (rec.quizPassed || nextStep >= 6) {
        nextCompleted.add(5);
        if (nextStep >= 6) nextCompleted.add(6);
      }

      const prevCount = (prevLesson.completedJourneySteps ?? []).length;
      const nextList = Array.from(nextCompleted).sort((a, b) => a - b);
      const checkInDone = Boolean(prevLesson.checkInDone || rec.quizPassed || nextStep >= 6);

      if (
        nextStep > (prevLesson.currentJourneyStep ?? 0) ||
        nextList.length > prevCount ||
        checkInDone !== Boolean(prevLesson.checkInDone)
      ) {
        existingGamification[rec.studentCode] = {
          ...prevState,
          lessonStepsCompleted: {
            ...(prevState.lessonStepsCompleted ?? {}),
            [rec.lessonId]: {
              ...prevLesson,
              currentJourneyStep: Math.max(prevLesson.currentJourneyStep ?? 1, nextStep || 1),
              completedJourneySteps: nextList,
              ...(nextStep >= 3 ? { guideStudied: true, slidesViewed: true } : {}),
              ...(nextStep >= 5 ? { objectivesRated: true } : {}),
              ...(checkInDone
                ? { checkInDone: true, journeyCompletedAt: prevLesson.journeyCompletedAt ?? rec.updatedAt }
                : {}),
            },
          },
          updatedAt: rec.updatedAt || new Date().toISOString(),
        };
        changed += 1;
      }
    }

    if (changed === 0) return 0;

    this.persistSchedule({
      ...db.settings.schedule,
      pupilGamification: existingGamification,
    });
    return changed;
  }

  public markSafeguardingAlertReviewed(alertId: string, dslNote?: string): void {
    const db = this.load();
    const now = new Date().toISOString();
    let updatedAlert: SafeguardingAlert | null = null;
    const next = (db.settings.schedule.safeguardingAlerts ?? []).map((a) => {
      if (a.id !== alertId) return a;
      updatedAlert = {
        ...a,
        reviewedByDslAt: now,
        ...(dslNote?.trim() ? { dslNote: dslNote.trim().slice(0, 240) } : {}),
      };
      return updatedAlert;
    });
    const linkedNotifId = `ntf_dsl_${alertId}`;
    const nextNotifs = (db.settings.schedule.notifications ?? []).map((n) =>
      n.id === linkedNotifId && !n.readByIds.includes('teacher')
        ? { ...n, readByIds: [...n.readByIds, 'teacher'] }
        : n
    );
    this.persistSchedule({
      ...db.settings.schedule,
      safeguardingAlerts: next,
      notifications: nextNotifs,
    });
    if (updatedAlert) {
      const reviewed = updatedAlert as SafeguardingAlert;
      const { createdAt: alertCreatedAt, ...alertRest } = reviewed;
      void this.upsertDoc(
        'safeguardingAlerts',
        reviewed.id,
        { ...alertRest, alertCreatedAt },
        {
          reviewedByDslAt: now,
          ...(reviewed.dslNote ? { dslNote: reviewed.dslNote } : {}),
        }
      );
    }
    void apiClient.reviewTeacherConcern(alertId, dslNote).catch(() => {
      // Best-effort server review sync
    });
  }

  public submitPupilDirtResponse(
    feedbackId: string,
    studentCode: string,
    responseNote: string
  ): boolean {
    const db = this.load();
    const pupil = db.students.find((s) => s.code === studentCode);
    const check = runSafeguardingTextCheck(responseNote);
    const cleanNote =
      check.safeText.slice(0, 240) || 'I read the feedback and improved my computing work!';
    if (check.flagged && check.severity !== 'none' && pupil) {
      this.recordSafeguardingAlert({
        studentCode: pupil.code,
        studentName: pupil.displayName,
        className: pupil.className,
        source: 'reflection',
        severity: check.severity,
        reasons: check.reasons,
        redactedExcerpt: cleanNote,
      });
    }
    const now = new Date().toISOString();
    let updated: LessonFeedbackEntry | null = null;
    const next = (db.settings.schedule.lessonFeedback ?? []).map((f) => {
      if (f.id === feedbackId && f.studentCode === studentCode) {
        updated = {
          ...f,
          acknowledgedByPupilAt: f.acknowledgedByPupilAt ?? now,
          pupilResponseNote: cleanNote,
          pupilImprovedAt: now,
        };
        return updated;
      }
      return f;
    });
    if (!updated) return false;
    const fb = updated as LessonFeedbackEntry;
    const existingNotifs = db.settings.schedule.notifications ?? [];
    const teacherNotif: AppNotification = {
      id: `ntf_dirt_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      audience: 'teacher',
      kind: 'student-message',
      title: `Green-Pen Fix Ready: ${fb.studentName} (${fb.className})`,
      body: `Responded to EBI on ${fb.lessonTitle}: "${cleanNote}"`.slice(0, 180),
      createdAt: now,
      lessonId: fb.lessonId,
      studentCode,
      readByIds: [],
    };
    this.persistSchedule({
      ...db.settings.schedule,
      lessonFeedback: next,
      notifications: [teacherNotif, ...existingNotifs].slice(0, 250),
    });
    const { createdAt: fbCreatedAt, ...fbRest } = fb;
    void this.upsertDoc(
      'lessonFeedback',
      fb.id,
      { ...fbRest, feedbackCreatedAt: fbCreatedAt },
      {
        acknowledgedByPupilAt: fb.acknowledgedByPupilAt ?? now,
        pupilResponseNote: cleanNote,
        pupilImprovedAt: now,
      }
    );
    this.awardActivityReward(studentCode, {
      activityKey: `dirt_fix_${feedbackId}`,
      label: 'Green-Pen EBI Improvement Completed!',
      coins: 18,
      gems: 0,
      xpBonus: 20,
    });
    return true;
  }

  public setTeacherSilentLab(muted: boolean): void {
    const db = this.load();
    const prevControls: TeacherPlatformControls = {
      ...DEFAULT_TEACHER_CONTROLS,
      ...(db.settings.schedule.teacherControls ?? {}),
    };
    this.persistSchedule({
      ...db.settings.schedule,
      mutePupilAudio: muted,
      teacherControls: {
        ...prevControls,
        quietModeEnabled: muted,
      },
    });
  }

  public setWeeklyBossQuest(quest: WeeklyBossQuest | null): void {
    const db = this.load();
    this.persistSchedule({
      ...db.settings.schedule,
      weeklyBossQuest: quest,
    });
  }

  public claimArcadeHousePoints(
    studentCode: string,
    requestedPoints: number,
    reason: string
  ): number {
    const db = this.load();
    const student = db.students.find((s) => s.code === studentCode);
    if (!student) return 0;
    const house = resolveStudentHouse(student.profile?.houseTeam, student.code);

    const today = new Date().toISOString().slice(0, 10);
    const claimKey = `${studentCode}_${today}`;
    const claims = { ...(db.settings.schedule.arcadeHouseClaimsByDay ?? {}) };
    const alreadyClaimed = claims[claimKey] ?? 0;
    const DAILY_CAP = 30;
    const grant = Math.max(0, Math.min(requestedPoints, DAILY_CAP - alreadyClaimed));
    if (grant <= 0) return 0;

    claims[claimKey] = alreadyClaimed + grant;
    const houseBonus = { ...(db.settings.schedule.houseBonusPoints ?? {}) };
    houseBonus[house] = (houseBonus[house] ?? 0) + grant;

    this.persistSchedule({
      ...db.settings.schedule,
      arcadeHouseClaimsByDay: claims,
      houseBonusPoints: houseBonus,
    });
    this.syncExtendedScheduleDoc('arcadeHouseClaimsByDay', claims);
    this.logPlatformActivity({
      actorRole: 'student',
      actorName: student.displayName,
      actorCode: student.code,
      className: student.className,
      category: 'game',
      action: `Earned +${grant} House Cup pts (${house})`,
      detail: reason.slice(0, 140),
    });
    return grant;
  }

  public updateVirtualWhiteboardInk(strokes: LiveInkStroke[]): void {
    const db = this.load();
    const vc = db.settings.schedule.virtualClassroom;
    if (!vc) return;
    this.persistSchedule({
      ...db.settings.schedule,
      virtualClassroom: {
        ...vc,
        whiteboardInkStrokes: strokes.slice(-60),
        updatedAt: new Date().toISOString(),
      },
    });
  }

  // =========================================================================
  // SCHOOL ENTERPRISE METHODS (MULTI-TEACHER, TIMETABLES, EXAMS, KPIs, ACTION PLANS, DRIVE)
  // =========================================================================

  public getStaffAccounts(): StaffAccount[] {
    const db = this.load();
    const existing = db.settings.schedule.staffAccounts ?? [];
    if (existing.length > 0) return existing;
    const profile = db.settings.teacherProfile;
    const primaryAdmin: StaffAccount = {
      id: 'super_admin_primary',
      email: (profile?.email || 'mind.format2@gmail.com').trim().toLowerCase(),
      displayName: profile?.displayName || 'Mr. Mohammed Omar',
      role: 'super_admin',
      assignedClasses: [],
      assignedYearGroups: ['Year 3', 'Year 4', 'Year 5', 'Year 6'],
      active: true,
      isPrimarySuperAdmin: true,
      createdBy: 'system',
      createdAt: '2026-09-01T07:00:00.000Z',
    };
    return [primaryAdmin];
  }

  public findStaffByEmail(email: string): StaffAccount | null {
    const target = email.trim().toLowerCase();
    if (!target) return null;
    return this.getStaffAccounts().find((s) => s.email.trim().toLowerCase() === target) ?? null;
  }

  public findStaffByQuickPin(pin: string, excludeStaffId?: string): StaffAccount | null {
    const clean = pin.trim();
    if (!clean) return null;
    return (
      this.getStaffAccounts().find(
        (s) =>
          s.active &&
          s.id !== excludeStaffId &&
          typeof s.quickPin === 'string' &&
          s.quickPin.trim() === clean
      ) ?? null
    );
  }

  private sanitiseStaffForFirestore(staff: StaffAccount): Record<string, unknown> {
    const { createdAt: staffCreatedAt, quickPin, ...rest } = staff;
    return {
      ...rest,
      hasQuickPin: Boolean(staff.hasQuickPin || (quickPin && quickPin.trim())),
      recordCreatedAt: staffCreatedAt,
    };
  }

  public recordStaffLogin(account: StaffAccount): void {
    const db = this.load();
    const list = this.getStaffAccounts();
    const idx = list.findIndex(
      (s) => s.id === account.id || s.email.toLowerCase() === account.email.toLowerCase()
    );
    const now = new Date().toISOString();
    const next =
      idx >= 0
        ? list.map((s, i) => (i === idx ? { ...s, uid: account.uid ?? s.uid, lastLoginAt: now } : s))
        : [...list, { ...account, lastLoginAt: now }];
    const syncedStaff =
      idx >= 0 ? { ...list[idx], uid: account.uid ?? list[idx].uid, lastLoginAt: now } : { ...account, lastLoginAt: now };
    this.persistSchedule({
      ...db.settings.schedule,
      staffAccounts: next,
    });
    const payload = this.sanitiseStaffForFirestore(syncedStaff);
    void this.upsertDoc('staffMembers', syncedStaff.uid || syncedStaff.id, payload, payload);
  }

  public upsertStaffAccount(account: StaffAccount): StaffAccount {
    const db = this.load();
    const list = this.getStaffAccounts();
    const cleanedEmail = account.email.trim().toLowerCase();
    const cleanedPin = account.quickPin?.trim() || undefined;
    const idx = list.findIndex(
      (s) => s.id === account.id || s.email.toLowerCase() === cleanedEmail
    );
    if (cleanedPin) {
      const collision = this.findStaffByQuickPin(cleanedPin, idx >= 0 ? list[idx].id : account.id);
      if (collision) {
        throw new Error(`Quick Lab PIN is already assigned to ${collision.displayName}. Choose a unique PIN.`);
      }
    }
    const normalized: StaffAccount = {
      ...account,
      email: cleanedEmail,
      displayName: account.displayName.trim() || cleanedEmail.split('@')[0],
      assignedClasses: Array.from(new Set(account.assignedClasses.map((c) => c.trim()).filter(Boolean))),
      ...(cleanedPin ? { quickPin: cleanedPin } : { quickPin: undefined }),
    };
    const prevStaff = idx >= 0 ? list[idx] : null;
    const savedStaff =
      idx >= 0
        ? {
            ...list[idx],
            ...normalized,
            isPrimarySuperAdmin: list[idx].isPrimarySuperAdmin ?? normalized.isPrimarySuperAdmin,
          }
        : normalized;
    const next =
      idx >= 0
        ? list.map((s, i) => (i === idx ? savedStaff : s))
        : [...list, savedStaff];
    this.persistSchedule({
      ...db.settings.schedule,
      staffAccounts: next,
    });
    const payload = this.sanitiseStaffForFirestore(savedStaff);
    void this.upsertDoc('staffMembers', savedStaff.uid || savedStaff.id, payload, payload);
    this.syncPinsToServer();
    this.logPlatformActivity({
      actorRole: 'teacher',
      actorName: normalized.createdBy || 'Admin',
      category: 'teacher',
      action: idx >= 0 ? `Updated staff account: ${normalized.displayName}` : `Added teacher account: ${normalized.displayName}`,
      detail: `${normalized.role} · Classes: ${normalized.assignedClasses.join(', ') || 'All KS2'}`,
    });
    this.recordGovernanceAuditEvent({
      action: idx >= 0 ? `Updated staff account: ${savedStaff.displayName}` : `Added staff account: ${savedStaff.displayName}`,
      category: 'staff',
      actorName: normalized.createdBy || 'Admin',
      actorRole: 'admin',
      targetId: savedStaff.id,
      beforeSummary: prevStaff
        ? `${prevStaff.role} · active:${prevStaff.active} · classes:${prevStaff.assignedClasses.join(',') || 'All KS2'}`
        : 'none',
      afterSummary: `${savedStaff.role} · active:${savedStaff.active} · classes:${savedStaff.assignedClasses.join(',') || 'All KS2'}`,
      detail: `${savedStaff.email} (${savedStaff.role})`,
    });
    return savedStaff;
  }

  public setStaffAccountRole(staffId: string, newRole: TeacherRole, actorName: string): boolean {
    const db = this.load();
    const list = this.getStaffAccounts();
    const target = list.find((s) => s.id === staffId);
    if (!target) return false;
    // Never demote the primary Super Admin
    if (target.isPrimarySuperAdmin && newRole !== 'super_admin') return false;
    const updated = { ...target, role: newRole };
    const next = list.map((s) => (s.id === staffId ? updated : s));
    this.persistSchedule({
      ...db.settings.schedule,
      staffAccounts: next,
    });
    const payload = this.sanitiseStaffForFirestore(updated);
    void this.upsertDoc('staffMembers', updated.uid || updated.id, payload, payload);
    this.syncPinsToServer();
    this.logPlatformActivity({
      actorRole: 'teacher',
      actorName,
      category: 'teacher',
      action: `Changed role for ${target.displayName} to ${newRole}`,
      detail: target.email,
    });
    this.recordGovernanceAuditEvent({
      action: `Changed staff role: ${target.displayName}`,
      category: 'staff',
      actorName,
      actorRole: 'admin',
      targetId: target.id,
      beforeSummary: target.role,
      afterSummary: newRole,
      detail: target.email,
    });
    return true;
  }

  public toggleStaffAccountActive(staffId: string, actorName: string): boolean {
    const db = this.load();
    const list = this.getStaffAccounts();
    const target = list.find((s) => s.id === staffId);
    if (!target || target.isPrimarySuperAdmin) return false;
    const updated = { ...target, active: !target.active };
    const next = list.map((s) => (s.id === staffId ? updated : s));
    this.persistSchedule({
      ...db.settings.schedule,
      staffAccounts: next,
    });
    const payload = this.sanitiseStaffForFirestore(updated);
    void this.upsertDoc('staffMembers', updated.uid || updated.id, payload, payload);
    this.syncPinsToServer();
    this.logPlatformActivity({
      actorRole: 'teacher',
      actorName,
      category: 'teacher',
      action: `${target.active ? 'Deactivated' : 'Reactivated'} teacher: ${target.displayName}`,
      detail: target.email,
    });
    this.recordGovernanceAuditEvent({
      action: `${target.active ? 'Deactivated' : 'Reactivated'} staff account: ${target.displayName}`,
      category: 'staff',
      actorName,
      actorRole: 'admin',
      targetId: target.id,
      beforeSummary: `active:${target.active}`,
      afterSummary: `active:${updated.active}`,
      detail: target.email,
    });
    return true;
  }

  public updateStaffAccountDetails(
    staffId: string,
    updates: {
      displayName?: string;
      role?: TeacherRole;
      assignedClasses?: string[];
      assignedYearGroups?: YearGroup[];
      quickPin?: string;
    },
    actorName: string
  ): StaffAccount | null {
    const db = this.load();
    const list = this.getStaffAccounts();
    const target = list.find((s) => s.id === staffId);
    if (!target) return null;

    const trimmedPin = updates.quickPin !== undefined ? updates.quickPin.trim() : undefined;
    if (trimmedPin) {
      const collision = this.findStaffByQuickPin(trimmedPin, staffId);
      if (collision) {
        throw new Error(`Quick Lab PIN is already assigned to ${collision.displayName}. Choose a unique PIN.`);
      }
    }

    const nextRole =
      target.isPrimarySuperAdmin
        ? 'super_admin'
        : updates.role ?? target.role;
    const isNextAdmin = nextRole === 'super_admin' || nextRole === 'admin';
    const nextClasses = isNextAdmin
      ? []
      : updates.assignedClasses !== undefined
        ? Array.from(new Set(updates.assignedClasses.map((c) => c.trim()).filter(Boolean)))
        : target.assignedClasses;
    const nextYears: YearGroup[] = isNextAdmin
      ? ['Year 3', 'Year 4', 'Year 5', 'Year 6']
      : updates.assignedYearGroups !== undefined
        ? updates.assignedYearGroups
        : target.assignedYearGroups;

    const updated: StaffAccount = {
      ...target,
      displayName:
        updates.displayName !== undefined && updates.displayName.trim()
          ? updates.displayName.trim()
          : target.displayName,
      role: nextRole,
      assignedClasses: nextClasses,
      assignedYearGroups: nextYears,
      ...(trimmedPin !== undefined
        ? trimmedPin
          ? { quickPin: trimmedPin }
          : { quickPin: undefined }
        : {}),
    };

    const next = list.map((s) => (s.id === staffId ? updated : s));
    this.persistSchedule({
      ...db.settings.schedule,
      staffAccounts: next,
    });
    const payload = this.sanitiseStaffForFirestore(updated);
    void this.upsertDoc('staffMembers', updated.uid || updated.id, payload, payload);
    this.syncPinsToServer();
    this.logPlatformActivity({
      actorRole: 'teacher',
      actorName,
      category: 'teacher',
      action: `Updated teacher account: ${updated.displayName}`,
      detail: `${updated.role} · Classes: ${updated.assignedClasses.join(', ') || 'All KS2'}`,
    });
    this.recordGovernanceAuditEvent({
      action: `Updated staff account details: ${updated.displayName}`,
      category: 'staff',
      actorName,
      actorRole: 'admin',
      targetId: updated.id,
      beforeSummary: `${target.displayName} · ${target.role} · classes:${target.assignedClasses.join(',') || 'All KS2'}`,
      afterSummary: `${updated.displayName} · ${updated.role} · classes:${updated.assignedClasses.join(',') || 'All KS2'}`,
      detail: updated.email,
    });
    return updated;
  }

  public deleteStaffAccount(staffId: string, actorName: string): boolean {
    const db = this.load();
    const list = this.getStaffAccounts();
    const target = list.find((s) => s.id === staffId);
    if (!target || target.isPrimarySuperAdmin) return false;
    const next = list.filter((s) => s.id !== staffId);
    const nextTimetables = { ...(db.settings.schedule.teacherTimetables ?? {}) };
    delete nextTimetables[target.id];
    if (target.uid) delete nextTimetables[target.uid];
    this.persistSchedule({
      ...db.settings.schedule,
      staffAccounts: next,
      teacherTimetables: nextTimetables,
    });
    const uid = this.schoolUid();
    if (this.isCloudActive() && uid) {
      void deleteDoc(doc(firestoreDb, 'schools', uid, 'staffMembers', target.uid || target.id)).catch(() => {});
      if (target.uid && target.uid !== target.id) {
        void deleteDoc(doc(firestoreDb, 'schools', uid, 'staffMembers', target.id)).catch(() => {});
      }
      void deleteDoc(doc(firestoreDb, 'schools', uid, 'teacherTimetables', target.id)).catch(() => {});
      if (target.uid) {
        void deleteDoc(doc(firestoreDb, 'schools', uid, 'teacherTimetables', target.uid)).catch(() => {});
      }
    }
    if (typeof fetch === 'function') {
      void apiClient.revokeStaffSession({ email: target.email, uid: target.uid || target.id }).catch(() => null);
    }
    this.syncPinsToServer();
    this.recordGovernanceAuditEvent({
      action: `Removed teacher account: ${target.displayName}`,
      category: 'staff',
      actorName,
      actorRole: 'admin',
      targetId: target.id,
      detail: `${target.email} — timetable cleaned and server session revoked.`,
    });
    this.logPlatformActivity({
      actorRole: 'teacher',
      actorName,
      category: 'teacher',
      action: `Removed teacher account: ${target.displayName}`,
      detail: target.email,
    });
    return true;
  }

  public saveBellSchedule(schedule: SchoolBellSchedule): void {
    const db = this.load();
    const prev = db.settings.schedule.schoolBellSchedule;
    const nextSchedule: SchoolBellSchedule = {
      ...schedule,
      updatedAt: new Date().toISOString(),
    };
    this.persistSchedule({
      ...db.settings.schedule,
      schoolBellSchedule: nextSchedule,
    });
    const changes: string[] = [];
    if (prev?.weatherBreakMode !== nextSchedule.weatherBreakMode) {
      changes.push(`Weather: ${prev?.weatherBreakMode ?? 'default'} → ${nextSchedule.weatherBreakMode ?? 'default'}`);
    }
    if (prev?.todayWeatherOverride?.mode !== nextSchedule.todayWeatherOverride?.mode ||
        prev?.todayWeatherOverride?.dateIso !== nextSchedule.todayWeatherOverride?.dateIso) {
      changes.push(
        `Today override: ${nextSchedule.todayWeatherOverride ? `${nextSchedule.todayWeatherOverride.mode} (${nextSchedule.todayWeatherOverride.dateIso})` : 'Cleared'}`
      );
    }
    if (Boolean(prev?.forceRamadanMode) !== Boolean(nextSchedule.forceRamadanMode)) {
      changes.push(`Ramadan Forced: ${nextSchedule.forceRamadanMode ? 'ON' : 'OFF'}`);
    }
    if (Boolean(prev?.lockDutyAllocationByAdmin) !== Boolean(nextSchedule.lockDutyAllocationByAdmin)) {
      changes.push(`Duty Lock: ${nextSchedule.lockDutyAllocationByAdmin ? 'LOCKED' : 'UNLOCKED'}`);
    }
    const detail = changes.length > 0 ? changes.join(' · ') : 'Period timings / outdoor zone labels updated';
    this.recordGovernanceAuditEvent({
      action: 'Updated school bell schedule & break policy',
      category: 'timetable',
      actorName: schedule.updatedBy || 'Admin',
      actorRole: 'admin',
      detail,
    });
    this.logPlatformActivity({
      actorRole: 'teacher',
      actorName: schedule.updatedBy || 'Admin',
      category: 'teacher',
      action: 'Updated school bell schedule & break policy',
      detail,
    });
  }

  public setForceRamadanMode(enabled: boolean, actorName: string): void {
    const db = this.load();
    const current: SchoolBellSchedule = db.settings.schedule.schoolBellSchedule ?? {
      normalPeriods: [
        { id: 'reg', label: 'Registration', kind: 'registration', startTime: '07:15', endTime: '07:30', order: 0 },
        { id: 'p1', label: 'Period 1', kind: 'lesson', startTime: '07:30', endTime: '08:20', order: 1 },
        { id: 'p2', label: 'Period 2', kind: 'lesson', startTime: '08:20', endTime: '09:10', order: 2 },
        { id: 'b1', label: 'Morning Break', kind: 'break', startTime: '09:10', endTime: '09:35', order: 3 },
        { id: 'p3', label: 'Period 3', kind: 'lesson', startTime: '09:35', endTime: '10:25', order: 4 },
        { id: 'p4', label: 'Period 4', kind: 'lesson', startTime: '10:25', endTime: '11:15', order: 5 },
        { id: 'b2', label: 'Lunch Break', kind: 'break', startTime: '11:15', endTime: '11:45', order: 6 },
        { id: 'p5', label: 'Period 5', kind: 'lesson', startTime: '11:45', endTime: '12:35', order: 7 },
        { id: 'p6', label: 'Period 6', kind: 'lesson', startTime: '12:35', endTime: '13:25', order: 8 },
        { id: 'p7', label: 'Period 7', kind: 'lesson', startTime: '13:25', endTime: '14:15', order: 9 },
      ],
      ramadanPeriods: [
        { id: 'r_reg', label: 'Registration (Ramadan)', kind: 'registration', startTime: '08:00', endTime: '08:15', order: 0 },
        { id: 'r_p1', label: 'Period 1 (Ramadan)', kind: 'lesson', startTime: '08:15', endTime: '08:50', order: 1 },
        { id: 'r_p2', label: 'Period 2 (Ramadan)', kind: 'lesson', startTime: '08:50', endTime: '09:25', order: 2 },
        { id: 'r_p3', label: 'Period 3 (Ramadan)', kind: 'lesson', startTime: '09:25', endTime: '10:00', order: 3 },
        { id: 'r_b1', label: 'Ramadan Break', kind: 'break', startTime: '10:00', endTime: '10:25', order: 4 },
        { id: 'r_p4', label: 'Period 4 (Ramadan)', kind: 'lesson', startTime: '10:25', endTime: '11:00', order: 5 },
        { id: 'r_p5', label: 'Period 5 (Ramadan)', kind: 'lesson', startTime: '11:00', endTime: '11:35', order: 6 },
        { id: 'r_p6', label: 'Period 6 (Ramadan)', kind: 'lesson', startTime: '11:35', endTime: '12:10', order: 7 },
      ],
      forceRamadanMode: enabled,
      ramadanStartDate: '2027-02-07',
      ramadanEndDate: '2027-03-09',
      timezone: 'Asia/Qatar',
    };
    this.persistSchedule({
      ...db.settings.schedule,
      schoolBellSchedule: {
        ...current,
        forceRamadanMode: enabled,
        updatedAt: new Date().toISOString(),
        updatedBy: actorName,
      },
    });
    this.recordGovernanceAuditEvent({
      action: enabled ? 'Enabled School-Wide Ramadan Timetable' : 'Switched to Normal Timetable',
      category: 'timetable',
      actorName,
      actorRole: 'admin',
      detail: 'Applies to live countdown timers & lesson pacing automatically.',
    });
    this.logPlatformActivity({
      actorRole: 'teacher',
      actorName,
      category: 'teacher',
      action: enabled ? 'Enabled School-Wide Ramadan Timetable' : 'Switched to Normal Timetable',
      detail: 'Applies to live countdown timers & lesson pacing automatically.',
    });
  }

  public async synchroniseWebsiteNow(actorName: string): Promise<{
    ok: boolean;
    cloudConnected: boolean;
    syncedAt: string;
    message: string;
  }> {
    const db = this.load();
    this.saveLocalOnly(db);
    const syncedAt = new Date().toISOString();
    const status = this.getCloudSyncStatus();
    if (status.connected && this.isCloudActive()) {
      await this.syncLocalSnapshotToCloud().catch(() => {});
      this.persistence.clearOfflineQueue();
      this.setSyncStatus({ lastSyncedAt: syncedAt, error: null });
    } else {
      this.persistSchedule({ ...db.settings.schedule });
      this.persistence.clearOfflineQueue();
    }
    this.logPlatformActivity({
      actorRole: 'teacher',
      actorName,
      category: 'teacher',
      action: 'Background Data Refresh',
      detail: 'Workspace records verified and saved.',
    });
    return {
      ok: true,
      cloudConnected: status.connected,
      syncedAt,
      message: 'Workspace data saved.',
    };
  }

  private syncSingleTeacherTimetable(timetable: TeacherTimetable): void {
    const uid = this.schoolUid();
    if (!this.isCloudActive() || !uid || !timetable.teacherId) return;
    const { updatedAt: _clientUpdatedAt, ...cleanPayload } = timetable;
    void this.upsertDoc('teacherTimetables', timetable.teacherId, cleanPayload, cleanPayload);
  }

  public saveTeacherTimetable(
    timetable: TeacherTimetable,
    actorName = 'Teacher',
    auditDetail?: string
  ): void {
    const db = this.load();
    const saved: TeacherTimetable = {
      ...timetable,
      updatedAt: new Date().toISOString(),
    };
    const all = { ...(db.settings.schedule.teacherTimetables ?? {}) };
    all[timetable.teacherId] = saved;
    this.saveLocalOnly({
      ...db,
      settings: {
        ...db.settings,
        schedule: { ...db.settings.schedule, teacherTimetables: all },
      },
    });
    this.syncSingleTeacherTimetable(saved);
    this.recordGovernanceAuditEvent({
      action: auditDetail
        ? `Updated break/gate duty rota (${auditDetail})`
        : 'Updated teacher timetable & duties',
      category: 'timetable',
      actorName,
      targetId: timetable.teacherId,
      detail: auditDetail || `Slots: ${timetable.slots?.length ?? 0}`,
    });
  }

  public setShowLiveTimer(teacherId: string, show: boolean): void {
    const db = this.load();
    const all = { ...(db.settings.schedule.teacherTimetables ?? {}) };
    const existing = all[teacherId] ?? { teacherId, slots: [], showLiveTimer: true };
    const saved: TeacherTimetable = {
      ...existing,
      showLiveTimer: show,
      updatedAt: new Date().toISOString(),
    };
    all[teacherId] = saved;
    this.saveLocalOnly({
      ...db,
      settings: {
        ...db.settings,
        schedule: { ...db.settings.schedule, teacherTimetables: all },
      },
    });
    this.syncSingleTeacherTimetable(saved);
  }

  public saveAcademicCalendarOverride(override: AcademicCalendarOverride, actorName = 'Admin'): void {
    const db = this.load();
    const next = { ...(db.settings.schedule.academicCalendarOverrides ?? {}) };
    next[override.weekId] = override;
    this.persistSchedule({
      ...db.settings.schedule,
      academicCalendarOverrides: next,
    });
    this.recordGovernanceAuditEvent({
      action: 'Updated academic calendar override',
      category: 'calendar',
      actorName,
      actorRole: 'admin',
      targetId: override.weekId,
    });
  }

  public resetAcademicCalendarOverrides(actorName = 'Admin'): void {
    const db = this.load();
    this.persistSchedule({
      ...db.settings.schedule,
      academicCalendarOverrides: {},
    });
    this.recordGovernanceAuditEvent({
      action: 'Reset academic calendar overrides',
      category: 'calendar',
      actorName,
      actorRole: 'admin',
    });
  }

  public saveExamPaper(exam: SavedExamPaper): void {
    const db = this.load();
    const existing = db.settings.schedule.savedExams ?? [];
    const idx = existing.findIndex((e) => e.id === exam.id);
    const next =
      idx >= 0
        ? existing.map((e, i) => (i === idx ? exam : e))
        : [exam, ...existing].slice(0, 80);
    this.persistSchedule({
      ...db.settings.schedule,
      savedExams: next,
    });
    const { createdAt: recordCreatedAt, ...examRest } = exam;
    void this.upsertDoc(
      'exams',
      exam.id,
      { ...examRest, recordCreatedAt },
      { ...examRest, recordCreatedAt }
    );
  }

  public deleteExamPaper(examId: string): void {
    const db = this.load();
    this.persistSchedule({
      ...db.settings.schedule,
      savedExams: (db.settings.schedule.savedExams ?? []).filter((e) => e.id !== examId),
    });
    void this.removeDoc('exams', examId);
  }

  public upsertActionPlan(plan: ActionPlanItem): void {
    const db = this.load();
    const existing = db.settings.schedule.actionPlans ?? [];
    const idx = existing.findIndex((p) => p.id === plan.id);
    const updated = { ...plan, updatedAt: new Date().toISOString() };
    const next =
      idx >= 0
        ? existing.map((p, i) => (i === idx ? updated : p))
        : [updated, ...existing].slice(0, 60);
    this.persistSchedule({
      ...db.settings.schedule,
      actionPlans: next,
    });
    const { createdAt: recordCreatedAt, updatedAt: _planUpd, ...planRest } = updated;
    void this.upsertDoc(
      'actionPlans',
      updated.id,
      { ...planRest, recordCreatedAt },
      { ...planRest, recordCreatedAt }
    );
  }

  public deleteActionPlan(planId: string): void {
    const db = this.load();
    this.persistSchedule({
      ...db.settings.schedule,
      actionPlans: (db.settings.schedule.actionPlans ?? []).filter((p) => p.id !== planId),
    });
    void this.removeDoc('actionPlans', planId);
  }

  public toggleActionPlanMilestone(planId: string, milestoneId: string): void {
    const db = this.load();
    const now = new Date().toISOString();
    let updatedPlan: ActionPlanItem | null = null;
    const next = (db.settings.schedule.actionPlans ?? []).map((p) => {
      if (p.id !== planId) return p;
      const milestones = p.milestones.map((m) =>
        m.id === milestoneId
          ? { ...m, done: !m.done, completedAt: !m.done ? now : undefined }
          : m
      );
      const allDone = milestones.length > 0 && milestones.every((m) => m.done);
      const anyDone = milestones.some((m) => m.done);
      const status: ActionPlanItem['status'] = allDone
        ? 'completed'
        : anyDone && p.status === 'planned'
          ? 'in-progress'
          : p.status;
      updatedPlan = { ...p, milestones, status, updatedAt: now };
      return updatedPlan;
    });
    this.persistSchedule({
      ...db.settings.schedule,
      actionPlans: next,
    });
    if (updatedPlan) {
      const plan = updatedPlan as ActionPlanItem;
      const { createdAt: recordCreatedAt, updatedAt: _planUpd, ...planRest } = plan;
      void this.upsertDoc(
        'actionPlans',
        plan.id,
        { ...planRest, recordCreatedAt },
        { ...planRest, recordCreatedAt }
      );
    }
  }

  public addActionPlanEvidence(planId: string, author: string, note: string): void {
    const trimmed = note.trim();
    if (!trimmed) return;
    const db = this.load();
    const now = new Date().toISOString();
    let updatedPlan: ActionPlanItem | null = null;
    const next = (db.settings.schedule.actionPlans ?? []).map((p) => {
      if (p.id !== planId) return p;
      updatedPlan = {
        ...p,
        evidenceLog: [
          {
            id: `ev_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            date: now.slice(0, 10),
            author,
            note: trimmed.slice(0, 320),
          },
          ...p.evidenceLog,
        ].slice(0, 30),
        updatedAt: now,
      };
      return updatedPlan;
    });
    this.persistSchedule({
      ...db.settings.schedule,
      actionPlans: next,
    });
    if (updatedPlan) {
      const plan = updatedPlan as ActionPlanItem;
      const { createdAt: recordCreatedAt, updatedAt: _planUpd, ...planRest } = plan;
      void this.upsertDoc(
        'actionPlans',
        plan.id,
        { ...planRest, recordCreatedAt },
        { ...planRest, recordCreatedAt }
      );
    }
  }

  public evaluateActionPlan(planId: string, evaluation: ActionPlanEvaluation): void {
    const db = this.load();
    const now = new Date().toISOString();
    let updatedPlan: ActionPlanItem | null = null;
    const next = (db.settings.schedule.actionPlans ?? []).map((p) => {
      if (p.id !== planId) return p;
      updatedPlan = { ...p, evaluation, status: 'completed' as const, updatedAt: now };
      return updatedPlan;
    });
    this.persistSchedule({
      ...db.settings.schedule,
      actionPlans: next,
    });
    if (updatedPlan) {
      const plan = updatedPlan as ActionPlanItem;
      const { createdAt: recordCreatedAt, updatedAt: _planUpd, ...planRest } = plan;
      void this.upsertDoc(
        'actionPlans',
        plan.id,
        { ...planRest, recordCreatedAt },
        { ...planRest, recordCreatedAt }
      );
    }
  }

  public recordDriveSavedFile(record: DriveSavedFileRecord): void {
    const db = this.load();
    const next = [record, ...(db.settings.schedule.driveSavedFiles ?? [])].slice(0, 120);
    this.persistSchedule({
      ...db.settings.schedule,
      driveSavedFiles: next,
    });
    void this.upsertDoc('driveFiles', record.id, { ...record }, { ...record });
  }

  public setSchoolDriveFolderId(folderId: string): void {
    const db = this.load();
    this.persistSchedule({
      ...db.settings.schedule,
      schoolDriveFolderId: folderId.trim(),
    });
  }

  public setClassExamLockdown(
    className: string,
    payload: { active: boolean; examTitle: string; endsAt?: string } | null
  ): void {
    const db = this.load();
    const next = { ...(db.settings.schedule.examLockdownClasses ?? {}) };
    if (!payload || !payload.active) {
      delete next[className];
    } else {
      next[className] = payload;
    }
    this.persistSchedule({
      ...db.settings.schedule,
      examLockdownClasses: next,
    });
  }

  public saveClassHandoverNote(note: ClassHandoverNote): void {
    const db = this.load();
    const next = { ...(db.settings.schedule.classHandoverNotes ?? {}) };
    next[note.className] = { ...note, updatedAt: new Date().toISOString() };
    this.persistSchedule({
      ...db.settings.schedule,
      classHandoverNotes: next,
    });
  }

  public addSchoolExtraResourceLink(link: SchoolExtraResourceLink): void {
    const db = this.load();
    const next = [link, ...(db.settings.schedule.schoolExtraResourceLinks ?? [])].slice(0, 200);
    this.persistSchedule({
      ...db.settings.schedule,
      schoolExtraResourceLinks: next,
    });
  }

  public updateSchoolExtraResourceLink(link: SchoolExtraResourceLink): void {
    const db = this.load();
    const next = (db.settings.schedule.schoolExtraResourceLinks ?? []).map((item) =>
      item.id === link.id ? link : item
    );
    this.persistSchedule({
      ...db.settings.schedule,
      schoolExtraResourceLinks: next,
    });
  }

  public removeSchoolExtraResourceLink(linkId: string): void {
    const db = this.load();
    const existing = db.settings.schedule.schoolExtraResourceLinks ?? [];
    const target = existing.find((item) => item.id === linkId);
    if (target) {
      this.moveToRecycleBin({
        itemType: 'resource',
        label: target.title,
        subtitle: `${target.yearGroup ?? 'Whole School'} · ${target.category}`,
        deletedBy: db.settings.teacherProfile?.displayName || 'Teacher',
        payload: target,
      });
    }
    const fresh = this.load();
    const next = (fresh.settings.schedule.schoolExtraResourceLinks ?? []).filter(
      (item) => item.id !== linkId
    );
    this.persistSchedule({
      ...fresh.settings.schedule,
      schoolExtraResourceLinks: next,
    });
  }

  public saveSchoolExamTemplate(template: UploadedSchoolTemplate | null): void {
    const db = this.load();
    this.persistSchedule({
      ...db.settings.schedule,
      schoolExamTemplate: template,
    });
  }

  public saveSchoolMarkSchemeTemplate(template: UploadedSchoolTemplate | null): void {
    const db = this.load();
    this.persistSchedule({
      ...db.settings.schedule,
      schoolMarkSchemeTemplate: template,
    });
  }

  public getHomeModeSettings(): HomeModeSettings {
    const saved = this.load().settings.schedule.homeModeSettings;
    return {
      autoAfterSchoolHours: saved?.autoAfterSchoolHours ?? true,
      forceHomeMode: saved?.forceHomeMode ?? false,
      requireESafetyPledge: saved?.requireESafetyPledge ?? true,
      pauseSocialTradingAtHome: saved?.pauseSocialTradingAtHome ?? true,
      showParentTipCard: saved?.showParentTipCard ?? true,
      outOfHoursMode: saved?.outOfHoursMode ?? 'independent-only',
      classOutOfHoursOverrides: saved?.classOutOfHoursOverrides ?? {},
    };
  }

  public saveHomeModeSettings(patch: Partial<HomeModeSettings>): HomeModeSettings {
    const db = this.load();
    const current = this.getHomeModeSettings();
    const next: HomeModeSettings = {
      ...current,
      ...patch,
      classOutOfHoursOverrides:
        patch.classOutOfHoursOverrides !== undefined
          ? patch.classOutOfHoursOverrides
          : current.classOutOfHoursOverrides,
    };
    this.persistSchedule({
      ...db.settings.schedule,
      homeModeSettings: next,
    });
    return next;
  }

  public setClassOutOfHoursOverride(
    className: string,
    override: ClassOutOfHoursOverride
  ): HomeModeSettings {
    const current = this.getHomeModeSettings();
    const nextOverrides: Record<string, ClassOutOfHoursOverride> = {
      ...(current.classOutOfHoursOverrides ?? {}),
    };
    if (override === 'inherit') {
      delete nextOverrides[className];
    } else {
      nextOverrides[className] = override;
    }
    return this.saveHomeModeSettings({ classOutOfHoursOverrides: nextOverrides });
  }

  public setGlobalOutOfHoursMode(mode: OutOfHoursAccessMode): HomeModeSettings {
    return this.saveHomeModeSettings({ outOfHoursMode: mode });
  }

  public getUiLayoutSettings(): UiLayoutSettings {
    const saved = this.load().settings.schedule.uiLayoutSettings;
    return {
      teacherLayout: saved?.teacherLayout ?? 'studio-sidebar',
      studentLayout: saved?.studentLayout ?? 'mission-control',
      sidebarCollapsed: saved?.sidebarCollapsed ?? false,
      quickRailOpen: saved?.quickRailOpen ?? true,
      designTheme: saved?.designTheme === 'classic' ? 'classic' : 'modern',
      studentDesignTheme:
        saved?.studentDesignTheme === 'modern' || saved?.studentDesignTheme === 'classic'
          ? saved.studentDesignTheme
          : 'inherit',
      teacherDesignTheme:
        saved?.teacherDesignTheme === 'modern' || saved?.teacherDesignTheme === 'classic'
          ? saved.teacherDesignTheme
          : 'inherit',
    };
  }

  public getEffectiveDesignTheme(
    portal: 'student' | 'teacher' | 'login' | 'parent'
  ): PlatformDesignTheme {
    const layout = this.getUiLayoutSettings();
    const globalTheme: PlatformDesignTheme =
      layout.designTheme === 'classic' ? 'classic' : 'modern';
    if (portal === 'student') {
      if (layout.studentDesignTheme === 'modern' || layout.studentDesignTheme === 'classic') {
        return layout.studentDesignTheme;
      }
      return globalTheme;
    }
    if (portal === 'teacher') {
      if (layout.teacherDesignTheme === 'modern' || layout.teacherDesignTheme === 'classic') {
        return layout.teacherDesignTheme;
      }
      return globalTheme;
    }
    return globalTheme;
  }

  public saveUiLayoutSettings(patch: Partial<UiLayoutSettings>): UiLayoutSettings {
    const db = this.load();
    const next: UiLayoutSettings = {
      ...this.getUiLayoutSettings(),
      ...patch,
    };
    this.persistSchedule({
      ...db.settings.schedule,
      uiLayoutSettings: next,
    });
    return next;
  }

  public logPupilActivity(params: {
    student: Pick<Student, 'code' | 'displayName' | 'className' | 'yearGroup'>;
    mode: 'school' | 'home';
    activityType: PupilActivityEventType;
    detail: string;
    unitId?: string;
    lessonId?: string;
    eSafetyConfirmed?: boolean;
    qatarTimeLabel: string;
  }): PupilActivityLogEntry {
    const db = this.load();
    const existing = db.settings.schedule.pupilActivityLogs ?? [];
    const nowIso = new Date().toISOString();
    // Avoid flooding duplicate identical events within 15 seconds
    const latest = existing[0];
    if (
      latest &&
      latest.studentCode === params.student.code &&
      latest.activityType === params.activityType &&
      latest.detail === params.detail &&
      Date.now() - new Date(latest.timestamp).getTime() < 15_000
    ) {
      return latest;
    }
    const entry: PupilActivityLogEntry = {
      id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      studentCode: params.student.code,
      studentName: params.student.displayName,
      className: params.student.className,
      yearGroup: params.student.yearGroup,
      mode: params.mode,
      activityType: params.activityType,
      detail: params.detail.slice(0, 220),
      unitId: params.unitId,
      lessonId: params.lessonId,
      eSafetyConfirmed: params.eSafetyConfirmed,
      timestamp: nowIso,
      qatarTimeLabel: params.qatarTimeLabel,
    };
    const nextLogs = [entry, ...existing].slice(0, 400);
    this.persistSchedule({
      ...db.settings.schedule,
      pupilActivityLogs: nextLogs,
    });
    this.syncExtendedScheduleDoc('pupilActivityLogs', nextLogs);
    return entry;
  }

  public clearPupilActivityLogs(): void {
    const db = this.load();
    this.persistSchedule({
      ...db.settings.schedule,
      pupilActivityLogs: [],
    });
    this.syncExtendedScheduleDoc('pupilActivityLogs', []);
  }

  public recordAgentActionLog(entry: Omit<AgentActionLogEntry, 'id' | 'executedAt'>): AgentActionLogEntry {
    const db = this.load();
    const record: AgentActionLogEntry = {
      ...entry,
      id: `agt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      executedAt: new Date().toISOString(),
    };
    const next = [record, ...(db.settings.schedule.agentActionLogs ?? [])].slice(0, 150);
    this.persistSchedule({
      ...db.settings.schedule,
      agentActionLogs: next,
    });
    this.syncExtendedScheduleDoc('agentActionLogs', next);
    return record;
  }

  // ===================== 1. HOMEWORK & ASSIGNMENT TRACKER =====================

  public createHomeworkAssignment(params: {
    title: string;
    instructions: string;
    className: string;
    yearGroup: YearGroup;
    unitId?: string;
    lessonId?: string;
    dueAt: string;
    createdBy?: string;
  }): HomeworkAssignment {
    const db = this.load();
    const hw: HomeworkAssignment = {
      id: `hw_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: params.title.trim().slice(0, 120) || 'Weekly Computing Homework',
      instructions: params.instructions.trim().slice(0, 600),
      className: params.className,
      yearGroup: params.yearGroup,
      ...(params.unitId ? { unitId: params.unitId } : {}),
      ...(params.lessonId ? { lessonId: params.lessonId } : {}),
      dueAt: params.dueAt,
      createdAt: new Date().toISOString(),
      createdBy: params.createdBy || db.settings.teacherProfile?.displayName || 'Mr. Mohammed Omar',
      submissions: {},
    };
    const next = [hw, ...(db.settings.schedule.homeworkAssignments ?? [])].slice(0, 120);
    this.saveLocalOnly({ ...db, settings: { ...db.settings, schedule: { ...db.settings.schedule, homeworkAssignments: next } } });
    this.syncExtendedScheduleDoc('homeworkAssignments', next);
    return hw;
  }

  public deleteHomeworkAssignment(homeworkId: string): void {
    const db = this.load();
    const existing = db.settings.schedule.homeworkAssignments ?? [];
    const target = existing.find((h) => h.id === homeworkId);
    if (target) {
      this.moveToRecycleBin({
        itemType: 'homework',
        label: target.title,
        subtitle: `Class ${target.className} · Due ${new Date(target.dueAt).toLocaleDateString()}`,
        deletedBy: db.settings.teacherProfile?.displayName || 'Teacher',
        payload: target,
      });
    }
    const fresh = this.load();
    const next = (fresh.settings.schedule.homeworkAssignments ?? []).filter(
      (h) => h.id !== homeworkId
    );
    this.saveLocalOnly({ ...fresh, settings: { ...fresh.settings, schedule: { ...fresh.settings.schedule, homeworkAssignments: next } } });
    this.syncExtendedScheduleDoc('homeworkAssignments', next);
  }

  public submitPupilHomework(params: {
    homeworkId: string;
    student: Student;
    note?: string;
    attachmentUrl?: string;
    snapshotDataUrl?: string;
  }): HomeworkSubmissionRecord | null {
    const db = this.load();
    const list = db.settings.schedule.homeworkAssignments ?? [];
    const target = list.find((h) => h.id === params.homeworkId);
    if (!target) return null;

    const nowIso = new Date().toISOString();
    const isLate = Date.parse(nowIso) > Date.parse(target.dueAt);
    const record: HomeworkSubmissionRecord = {
      studentCode: params.student.code,
      studentName: params.student.displayName,
      submittedAt: nowIso,
      ...(params.note?.trim() ? { note: params.note.trim().slice(0, 400) } : {}),
      ...(params.attachmentUrl?.trim() ? { attachmentUrl: params.attachmentUrl.trim().slice(0, 500) } : {}),
      ...(params.snapshotDataUrl ? { snapshotDataUrl: params.snapshotDataUrl } : {}),
      status: isLate ? 'late' : 'submitted',
    };

    const next = list.map((h) =>
      h.id === params.homeworkId
        ? { ...h, submissions: { ...h.submissions, [params.student.code]: record } }
        : h
    );
    this.persistSchedule({ ...db.settings.schedule, homeworkAssignments: next });
    this.syncExtendedScheduleDoc('homeworkAssignments', next);
    return record;
  }

  public verifyHomeworkSubmission(
    homeworkId: string,
    studentCode: string,
    teacherFeedback?: string
  ): void {
    const db = this.load();
    const next = (db.settings.schedule.homeworkAssignments ?? []).map((h) => {
      if (h.id !== homeworkId) return h;
      const existing = h.submissions[studentCode];
      if (!existing) return h;
      return {
        ...h,
        submissions: {
          ...h.submissions,
          [studentCode]: {
            ...existing,
            status: 'verified' as const,
            ...(teacherFeedback?.trim()
              ? { teacherFeedback: teacherFeedback.trim().slice(0, 300) }
              : {}),
          },
        },
      };
    });
    this.persistSchedule({ ...db.settings.schedule, homeworkAssignments: next });
    this.syncExtendedScheduleDoc('homeworkAssignments', next);
  }

  // ===================== 2. IN-APP ONLINE EXAM & BASELINE RUNNER =====================

  public publishOnlineExam(config: Omit<OnlineExamConfig, 'id' | 'publishedAt'>): OnlineExamConfig {
    const db = this.load();
    const created: OnlineExamConfig = {
      ...config,
      id: `oexam_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      publishedAt: new Date().toISOString(),
    };
    const next = [created, ...(db.settings.schedule.publishedOnlineExams ?? [])].slice(0, 80);
    this.persistSchedule({ ...db.settings.schedule, publishedOnlineExams: next });
    this.syncExtendedScheduleDoc('publishedOnlineExams', next);
    return created;
  }

  public toggleOnlineExamActive(examId: string, active: boolean): void {
    const db = this.load();
    const next = (db.settings.schedule.publishedOnlineExams ?? []).map((ex) =>
      ex.id === examId ? { ...ex, active } : ex
    );
    this.persistSchedule({ ...db.settings.schedule, publishedOnlineExams: next });
    this.syncExtendedScheduleDoc('publishedOnlineExams', next);
  }

  public recordOnlineExamAttempt(params: {
    exam: OnlineExamConfig;
    student: Student;
    answers: Record<string, number>;
    startedAt: string;
  }): OnlineExamAttempt {
    const db = this.load();
    const maxScore = Math.max(1, params.exam.questions.length);
    let score = 0;
    for (const q of params.exam.questions) {
      if (params.answers[q.id] === q.correctIndex) {
        score += 1;
      }
    }
    const scorePct = Math.round((score / maxScore) * 100);
    const termMarkOutOf25 = Math.round((scorePct / 100) * 25);
    const attempt: OnlineExamAttempt = {
      id: `oatt_${params.exam.id}_${params.student.code}_${Date.now()}`,
      examId: params.exam.id,
      examTitle: params.exam.title,
      examKind: params.exam.examKind,
      studentCode: params.student.code,
      studentName: params.student.displayName,
      className: params.student.className,
      yearGroup: params.student.yearGroup,
      unitId: params.exam.unitId,
      term: params.exam.term,
      score,
      maxScore,
      scorePct,
      termMarkOutOf25,
      answers: params.answers,
      startedAt: params.startedAt,
      submittedAt: new Date().toISOString(),
    };

    const nextAttempts = [attempt, ...(db.settings.schedule.onlineExamAttempts ?? [])].slice(0, 600);
    const nextOverrides = { ...(db.settings.schedule.termMarkOverrides ?? {}) };
    // Auto-feed End-of-Unit exam score directly into the 25-mark term gradebook
    if (params.exam.examKind === 'end-of-unit') {
      const overrideKey = `${params.student.code}::${params.exam.term}`;
      nextOverrides[overrideKey] = Math.max(nextOverrides[overrideKey] ?? 0, termMarkOutOf25);
    }

    this.persistSchedule({
      ...db.settings.schedule,
      onlineExamAttempts: nextAttempts,
      termMarkOverrides: nextOverrides,
    });
    this.syncExtendedScheduleDoc('onlineExamAttempts', nextAttempts);
    return attempt;
  }

  // ===================== 3. BILINGUAL PARENT PORTAL RECEIPTS =====================

  public recordParentReadReceipt(params: {
    studentCode: string;
    term: TermId;
    parentName?: string;
    parentNote?: string;
    language: 'en' | 'ar';
  }): ParentReadReceipt {
    const db = this.load();
    const receipt: ParentReadReceipt = {
      id: `pr_${params.studentCode}_${params.term}`,
      studentCode: params.studentCode,
      term: params.term,
      acknowledgedAt: new Date().toISOString(),
      ...(params.parentName?.trim() ? { parentName: params.parentName.trim().slice(0, 80) } : {}),
      ...(params.parentNote?.trim() ? { parentNote: params.parentNote.trim().slice(0, 400) } : {}),
      language: params.language,
    };
    const existing = (db.settings.schedule.parentReceipts ?? []).filter(
      (r) => r.id !== receipt.id
    );
    const next = [receipt, ...existing].slice(0, 600);
    this.persistSchedule({ ...db.settings.schedule, parentReceipts: next });
    this.syncExtendedScheduleDoc('parentReceipts', next);
    return receipt;
  }

  // ===================== 4. MODERATED CLASS STAR SHOWCASE WALL =====================

  public publishToClassShowcase(params: {
    submission?: PupilWorkSubmission;
    studentCode: string;
    studentFirstName: string;
    anonymous: boolean;
    className: string;
    yearGroup: YearGroup;
    unitId: string;
    lessonId: string;
    title: string;
    toolName: string;
    reflection: string;
    snapshotDataUrl?: string;
    publishedBy?: string;
  }): ClassShowcaseItem {
    const db = this.load();
    const item: ClassShowcaseItem = {
      id: `show_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ...(params.submission ? { submissionId: params.submission.id } : {}),
      studentCode: params.studentCode,
      displayLabel: params.anonymous ? 'Anonymous Star Coder' : params.studentFirstName,
      anonymous: params.anonymous,
      className: params.className,
      yearGroup: params.yearGroup,
      unitId: params.unitId,
      lessonId: params.lessonId,
      title: params.title.trim().slice(0, 120) || 'Star Computing Work',
      toolName: params.toolName.trim().slice(0, 60) || 'Computing Lab',
      reflection: params.reflection.trim().slice(0, 280),
      ...(params.snapshotDataUrl ? { snapshotDataUrl: params.snapshotDataUrl } : {}),
      publishedAt: new Date().toISOString(),
      publishedBy: params.publishedBy || db.settings.teacherProfile?.displayName || 'Teacher',
      stamps: {
        'clever-loop': [],
        'clear-design': [],
        'great-debugging': [],
        'creative-spark': [],
      },
    };
    const next = [item, ...(db.settings.schedule.showcaseItems ?? [])].slice(0, 120);
    this.saveLocalOnly({ ...db, settings: { ...db.settings, schedule: { ...db.settings.schedule, showcaseItems: next } } });
    this.syncExtendedScheduleDoc('showcaseItems', next);
    return item;
  }

  public removeFromClassShowcase(itemId: string): void {
    const db = this.load();
    const existing = db.settings.schedule.showcaseItems ?? [];
    const target = existing.find((i) => i.id === itemId);
    if (target) {
      this.moveToRecycleBin({
        itemType: 'showcase',
        label: target.title,
        subtitle: `Class ${target.className} Showcase`,
        deletedBy: db.settings.teacherProfile?.displayName || 'Teacher',
        payload: target,
      });
    }
    const fresh = this.load();
    const next = (fresh.settings.schedule.showcaseItems ?? []).filter((i) => i.id !== itemId);
    this.saveLocalOnly({ ...fresh, settings: { ...fresh.settings, schedule: { ...fresh.settings.schedule, showcaseItems: next } } });
    this.syncExtendedScheduleDoc('showcaseItems', next);
  }

  public toggleShowcaseStamp(itemId: string, stampId: ShowcaseStampId, studentCode: string): void {
    const db = this.load();
    const next = (db.settings.schedule.showcaseItems ?? []).map((item) => {
      if (item.id !== itemId) return item;
      const currentList = item.stamps[stampId] ?? [];
      const hasStamped = currentList.includes(studentCode);
      const updatedList = hasStamped
        ? currentList.filter((c) => c !== studentCode)
        : [...currentList, studentCode];
      return {
        ...item,
        stamps: {
          ...item.stamps,
          [stampId]: updatedList,
        },
      };
    });
    this.saveLocalOnly({ ...db, settings: { ...db.settings, schedule: { ...db.settings.schedule, showcaseItems: next } } });
    this.syncExtendedScheduleDoc('showcaseItems', next);
  }

  // ===================== 5. MULTI-YEAR LONGITUDINAL ARCHIVE =====================

  public captureLongitudinalSnapshot(academicYearLabel = '2026–2027'): LongitudinalYearSnapshot {
    const db = this.load();
    const activeStudents = db.students.filter(
      (s) => s.active && !SAMPLE_KS2_STUDENTS.some((smp) => smp.code === s.code)
    );
    const pool = activeStudents.length > 0 ? activeStudents : db.students.filter((s) => s.active);
    const unitPillarById = new Map<string, 'CS' | 'IT' | 'DL'>();
    for (const u of db.units) {
      const s = (u.strand ?? '').toLowerCase();
      if (s.includes('programming') || s.includes('algorithm')) unitPillarById.set(u.id, 'CS');
      else if (s.includes('safety') || s.includes('network') || s.includes('system'))
        unitPillarById.set(u.id, 'DL');
      else unitPillarById.set(u.id, 'IT');
    }

    const years: YearGroup[] = ['Year 3', 'Year 4', 'Year 5', 'Year 6'];
    const pupilHistory: Record<string, LongitudinalPupilRecord> = {};

    const cohorts: LongitudinalCohortMetrics[] = years.map((yr) => {
      const yrStudents = pool.filter((s) => s.yearGroup === yr);
      const codes = new Set(yrStudents.map((s) => s.code));
      const yrAssessments = db.assessments.filter((a) => codes.has(a.studentCode) && !a.absent);
      const yrScores = db.gameScores.filter((g) => codes.has(g.studentCode));

      let expectedPlus = 0;
      let greaterDepth = 0;
      for (const st of yrStudents) {
        const stAss = yrAssessments.filter((a) => a.studentCode === st.code && a.currentRating);
        const greens = stAss.filter((a) => a.currentRating === 'green').length;
        const greenPct = stAss.length > 0 ? Math.round((greens / stAss.length) * 100) : 0;
        const stScores = yrScores.filter((g) => g.studentCode === st.code);
        const quizPct =
          stScores.length > 0
            ? Math.round(stScores.reduce((acc, g) => acc + g.bestScorePct, 0) / stScores.length)
            : 0;
        const t1 = db.settings.schedule.termMarkOverrides?.[`${st.code}::Term 1`];
        const t2 = db.settings.schedule.termMarkOverrides?.[`${st.code}::Term 2`];
        const t3 = db.settings.schedule.termMarkOverrides?.[`${st.code}::Term 3`];
        const marks = [t1, t2, t3].filter((m): m is number => typeof m === 'number');
        const avgMark = marks.length > 0 ? Math.round((marks.reduce((a, b) => a + b, 0) / marks.length) * 10) / 10 : null;

        let band: LongitudinalPupilRecord['expectedBand'] = 'Unassessed';
        if (avgMark !== null) {
          band = avgMark >= 21 ? 'Greater Depth' : avgMark >= 15 ? 'Expected' : 'Working Towards';
        } else if (stAss.length > 0) {
          band = greenPct >= 80 ? 'Greater Depth' : greenPct >= 55 ? 'Expected' : 'Working Towards';
        }
        if (band === 'Expected' || band === 'Greater Depth') expectedPlus += 1;
        if (band === 'Greater Depth') greaterDepth += 1;

        pupilHistory[st.code] = {
          academicYear: academicYearLabel,
          yearGroup: yr,
          className: st.className,
          expectedBand: band,
          greenPct,
          quizPct,
          termAverageOutOf25: avgMark,
        };
      }

      const pillarGreenPct = (pillar: 'CS' | 'IT' | 'DL') => {
        const filtered = yrAssessments.filter(
          (a) => a.currentRating && unitPillarById.get(a.unitId) === pillar
        );
        if (filtered.length === 0) return 0;
        return Math.round(
          (filtered.filter((a) => a.currentRating === 'green').length / filtered.length) * 100
        );
      };

      return {
        yearGroup: yr,
        pupilCount: yrStudents.length,
        expectedPlusPct: yrStudents.length > 0 ? Math.round((expectedPlus / yrStudents.length) * 100) : 0,
        greaterDepthPct: yrStudents.length > 0 ? Math.round((greaterDepth / yrStudents.length) * 100) : 0,
        csGreenPct: pillarGreenPct('CS'),
        itGreenPct: pillarGreenPct('IT'),
        dlGreenPct: pillarGreenPct('DL'),
        meanQuizPct:
          yrScores.length > 0
            ? Math.round(yrScores.reduce((acc, g) => acc + g.bestScorePct, 0) / yrScores.length)
            : 0,
      };
    });

    const snapshot: LongitudinalYearSnapshot = {
      academicYear: academicYearLabel,
      capturedAt: new Date().toISOString(),
      cohorts,
      pupilHistory,
    };

    const remaining = (db.settings.schedule.longitudinalSnapshots ?? []).filter(
      (s) => s.academicYear !== academicYearLabel
    );
    const next = [snapshot, ...remaining].slice(0, 12);
    this.persistSchedule({ ...db.settings.schedule, longitudinalSnapshots: next });
    this.syncExtendedScheduleDoc('longitudinalSnapshots', next);
    return snapshot;
  }

  // ===================== 6. ABSENTEE CATCH-UP QUEUE =====================

  public markCatchUpCompleted(studentCode: string, lessonId: string): void {
    const db = this.load();
    const key = `${studentCode}::${lessonId}`;
    const existing = db.settings.schedule.catchUpCompletions ?? [];
    if (existing.some((c) => c.key === key)) return;
    const entry: CatchUpCompletion = {
      key,
      studentCode,
      lessonId,
      completedAt: new Date().toISOString(),
    };
    const next = [entry, ...existing].slice(0, 500);
    // Also clear the absent flag on the pupil's lesson assessments so attainment updates immediately
    const nextAssessments = db.assessments.map((a) =>
      a.studentCode === studentCode && a.lessonId === lessonId ? { ...a, absent: false } : a
    );
    this.saveLocalOnly({
      ...db,
      assessments: nextAssessments,
      settings: {
        ...db.settings,
        schedule: {
          ...db.settings.schedule,
          catchUpCompletions: next,
        },
      },
    });
    this.syncExtendedScheduleDoc('catchUpCompletions', next);
  }

  // ===================== 7. 30-DAY RECYCLE BIN & UNDO SAFETY NET =====================

  public moveToRecycleBin(params: {
    itemType: RecycleBinItemType;
    label: string;
    subtitle?: string;
    deletedBy?: string;
    payload: unknown;
  }): RecycleBinEntry {
    const db = this.load();
    const now = Date.now();
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
    const entry: RecycleBinEntry = {
      id: `bin_${now}_${Math.random().toString(36).slice(2, 6)}`,
      itemType: params.itemType,
      label: params.label.trim().slice(0, 120),
      ...(params.subtitle ? { subtitle: params.subtitle.trim().slice(0, 120) } : {}),
      deletedAt: new Date(now).toISOString(),
      expiresAt: new Date(now + thirtyDaysMs).toISOString(),
      deletedBy: params.deletedBy || db.settings.teacherProfile?.displayName || 'Teacher',
      payload: params.payload,
    };
    const activeExisting = (db.settings.schedule.recycleBin ?? []).filter(
      (item) => Date.parse(item.expiresAt) > now
    );
    const next = [entry, ...activeExisting].slice(0, 120);
    this.persistSchedule({ ...db.settings.schedule, recycleBin: next });
    this.syncExtendedScheduleDoc('recycleBin', next);
    return entry;
  }

  public restoreFromRecycleBin(entryId: string): { ok: boolean; message: string } {
    const db = this.load();
    const bin = db.settings.schedule.recycleBin ?? [];
    const target = bin.find((item) => item.id === entryId);
    if (!target) return { ok: false, message: 'Item was not found in the 30-day recovery bin.' };

    const remainingBin = bin.filter((item) => item.id !== entryId);
    let nextDb: AfLDatabase = {
      ...db,
      settings: {
        ...db.settings,
        schedule: {
          ...db.settings.schedule,
          recycleBin: remainingBin,
        },
      },
    };

    if (target.itemType === 'lesson' && target.payload && typeof target.payload === 'object') {
      const lesson = target.payload as Lesson;
      if (!nextDb.lessons.some((l) => l.id === lesson.id)) {
        nextDb = { ...nextDb, lessons: [...nextDb.lessons, lesson] };
      }
    } else if (target.itemType === 'resource' && target.payload && typeof target.payload === 'object') {
      const resLink = target.payload as SchoolExtraResourceLink;
      const existingLinks = nextDb.settings.schedule.schoolExtraResourceLinks ?? [];
      if (!existingLinks.some((l) => l.id === resLink.id)) {
        nextDb.settings.schedule.schoolExtraResourceLinks = [resLink, ...existingLinks];
      }
    } else if (target.itemType === 'homework' && target.payload && typeof target.payload === 'object') {
      const hw = target.payload as HomeworkAssignment;
      const existingHw = nextDb.settings.schedule.homeworkAssignments ?? [];
      if (!existingHw.some((h) => h.id === hw.id)) {
        nextDb.settings.schedule.homeworkAssignments = [hw, ...existingHw];
        this.syncExtendedScheduleDoc('homeworkAssignments', nextDb.settings.schedule.homeworkAssignments);
      }
    } else if (target.itemType === 'showcase' && target.payload && typeof target.payload === 'object') {
      const sc = target.payload as ClassShowcaseItem;
      const existingSc = nextDb.settings.schedule.showcaseItems ?? [];
      if (!existingSc.some((s) => s.id === sc.id)) {
        nextDb.settings.schedule.showcaseItems = [sc, ...existingSc];
        this.syncExtendedScheduleDoc('showcaseItems', nextDb.settings.schedule.showcaseItems);
      }
    } else if (target.itemType === 'student' && target.payload && typeof target.payload === 'object') {
      const student = target.payload as Student;
      nextDb = {
        ...nextDb,
        students: nextDb.students.map((s) =>
          s.code === student.code ? { ...s, active: true } : s
        ),
      };
    }

    this.saveLocalOnly(nextDb);
    this.syncExtendedScheduleDoc('recycleBin', remainingBin);
    return { ok: true, message: `Restored "${target.label}" successfully.` };
  }

  public purgeRecycleBinItem(entryId: string): void {
    const db = this.load();
    const bin = db.settings.schedule.recycleBin ?? [];
    const target = bin.find((item) => item.id === entryId);
    if (target?.itemType === 'resource' && target.payload && typeof target.payload === 'object') {
      const resLink = target.payload as SchoolExtraResourceLink;
      if (resLink.serverFileId) {
        void apiClient.deleteServerResourceFile(resLink.serverFileId).catch(() => null);
      }
    }
    const next = bin.filter((item) => item.id !== entryId);
    this.persistSchedule({ ...db.settings.schedule, recycleBin: next });
    this.syncExtendedScheduleDoc('recycleBin', next);
  }

  // ==================== BILINGUAL PARENT NOTICEBOARD ====================

  public createParentNotice(input: {
    titleEn: string;
    titleAr?: string;
    bodyEn: string;
    bodyAr?: string;
    audience: string;
    category: ParentNotice['category'];
    pinned?: boolean;
    publishedBy: string;
  }): ParentNotice {
    const db = this.load();
    const notice: ParentNotice = {
      id: `pnotice_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      titleEn: input.titleEn.trim(),
      titleAr: input.titleAr?.trim() || undefined,
      bodyEn: input.bodyEn.trim(),
      bodyAr: input.bodyAr?.trim() || undefined,
      audience: input.audience || 'ALL',
      category: input.category,
      pinned: Boolean(input.pinned),
      publishedAt: new Date().toISOString(),
      publishedBy: input.publishedBy.trim() || 'Computing Department',
    };
    const next = [notice, ...(db.settings.schedule.parentNotices ?? [])].slice(0, 60);
    this.persistSchedule({ ...db.settings.schedule, parentNotices: next });
    this.syncExtendedScheduleDoc('parentNotices', next);
    return notice;
  }

  public deleteParentNotice(noticeId: string): void {
    const db = this.load();
    const next = (db.settings.schedule.parentNotices ?? []).filter((n) => n.id !== noticeId);
    this.persistSchedule({ ...db.settings.schedule, parentNotices: next });
    this.syncExtendedScheduleDoc('parentNotices', next);
  }

  // ==================== INTERACTIVE KS2 E-SAFETY PLEDGE & LAB LICENSE ====================

  public signESafetyPledge(input: {
    studentCode: string;
    studentName: string;
    className: string;
    yearGroup: YearGroup;
    academicYear: string;
    signedName: string;
    quizScore: number;
    quizTotal: number;
  }): ESafetyPledgeRecord {
    const db = this.load();
    const id = `${input.studentCode}_${input.academicYear}`;
    const record: ESafetyPledgeRecord = {
      id,
      studentCode: input.studentCode,
      studentName: input.studentName,
      className: input.className,
      yearGroup: input.yearGroup,
      academicYear: input.academicYear,
      signedName: input.signedName.trim() || input.studentName,
      quizScore: Math.max(0, Math.min(input.quizTotal, input.quizScore)),
      quizTotal: Math.max(1, input.quizTotal),
      signedAt: new Date().toISOString(),
    };
    const existing = db.settings.schedule.esafetyPledges ?? [];
    const next = [record, ...existing.filter((r) => r.id !== id)].slice(0, 800);
    this.persistSchedule({ ...db.settings.schedule, esafetyPledges: next });
    this.syncExtendedScheduleDoc('esafetyPledges', next);
    return record;
  }

  // ==================== SUBJECT LEADER QUALITY ASSURANCE (QA) HUB ====================

  public addSubjectLeaderQaRecord(input: {
    qaType: SubjectLeaderQaType;
    date: string;
    yearGroup: YearGroup;
    className: string;
    strand: SubjectLeaderQaRecord['strand'];
    observerName: string;
    focusTitle: string;
    strengths: string;
    developmentArea: string;
    pupilQuote?: string;
    rating: SubjectLeaderQaRecord['rating'];
  }): SubjectLeaderQaRecord {
    const db = this.load();
    const record: SubjectLeaderQaRecord = {
      id: `qa_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      qaType: input.qaType,
      date: input.date || new Date().toISOString().slice(0, 10),
      yearGroup: input.yearGroup,
      className: input.className,
      strand: input.strand,
      observerName: input.observerName.trim() || 'Computing Lead',
      focusTitle: input.focusTitle.trim(),
      strengths: input.strengths.trim(),
      developmentArea: input.developmentArea.trim(),
      pupilQuote: input.pupilQuote?.trim() || undefined,
      rating: input.rating,
      followUpStatus: 'open',
      createdAt: new Date().toISOString(),
    };
    const next = [record, ...(db.settings.schedule.qaRecords ?? [])].slice(0, 160);
    this.persistSchedule({ ...db.settings.schedule, qaRecords: next });
    this.syncExtendedScheduleDoc('qaRecords', next);
    return record;
  }

  public updateSubjectLeaderQaStatus(
    qaId: string,
    followUpStatus: SubjectLeaderQaRecord['followUpStatus'],
    linkedActionPlanId?: string
  ): void {
    const db = this.load();
    const next = (db.settings.schedule.qaRecords ?? []).map((rec) =>
      rec.id === qaId
        ? {
            ...rec,
            followUpStatus,
            ...(linkedActionPlanId ? { linkedActionPlanId } : {}),
          }
        : rec
    );
    this.persistSchedule({ ...db.settings.schedule, qaRecords: next });
    this.syncExtendedScheduleDoc('qaRecords', next);
  }

  public deleteSubjectLeaderQaRecord(qaId: string): void {
    const db = this.load();
    const next = (db.settings.schedule.qaRecords ?? []).filter((r) => r.id !== qaId);
    this.persistSchedule({ ...db.settings.schedule, qaRecords: next });
    this.syncExtendedScheduleDoc('qaRecords', next);
  }

  // ==================== 15-SECOND VOICE FEEDBACK & PUPIL AUDIO REFLECTIONS ====================

  public saveVoiceNote(input: {
    studentCode: string;
    className: string;
    lessonId?: string;
    authorRole: 'teacher' | 'pupil';
    authorName: string;
    label: string;
    mimeType: string;
    durationSec: number;
    audioDataUrl: string;
    driveUrl?: string;
    driveFileId?: string;
    driveFolderName?: string;
  }): { ok: boolean; note?: VoiceNoteEntry; error?: string } {
    const allowedPrefixes = ['data:audio/webm', 'data:audio/mp4', 'data:audio/ogg', 'data:audio/mpeg', 'data:audio/wav'];
    const safeDriveUrl =
      input.driveUrl && /^https:\/\//.test(input.driveUrl.trim())
        ? input.driveUrl.trim().slice(0, 500)
        : undefined;
    const hasValidInlineAudio =
      Boolean(input.audioDataUrl) &&
      allowedPrefixes.some((p) => input.audioDataUrl.startsWith(p)) &&
      input.audioDataUrl.length <= 320_000;
    if (!hasValidInlineAudio && !safeDriveUrl) {
      if (input.audioDataUrl && input.audioDataUrl.length > 320_000) {
        return { ok: false, error: 'Voice clip exceeds 320 KB local limit. Please record a shorter clip.' };
      }
      return { ok: false, error: 'Unsupported audio clip format.' };
    }
    const db = this.load();
    const note: VoiceNoteEntry = {
      id: `vnote_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      studentCode: input.studentCode,
      className: input.className,
      lessonId: input.lessonId,
      authorRole: input.authorRole,
      authorName: input.authorName.trim() || (input.authorRole === 'teacher' ? 'Teacher' : 'Pupil'),
      label: input.label.trim() || (input.authorRole === 'teacher' ? 'Teacher Voice Praise' : 'Pupil Reflection'),
      mimeType: input.mimeType || 'audio/webm',
      durationSec: Math.max(1, Math.min(60, Math.round(input.durationSec))),
      audioDataUrl: hasValidInlineAudio ? input.audioDataUrl : '',
      ...(safeDriveUrl ? { driveUrl: safeDriveUrl } : {}),
      ...(input.driveFileId ? { driveFileId: input.driveFileId.trim().slice(0, 160) } : {}),
      ...(input.driveFolderName ? { driveFolderName: input.driveFolderName.trim().slice(0, 180) } : {}),
      createdAt: new Date().toISOString(),
    };
    // Store each voice note in its own per-note Firestore document (schools/{uid}/voiceNotes/{noteId})
    // to prevent 1 MiB single-document overflow when 20 × 320 KB clips are recorded.
    const next = [note, ...(db.settings.schedule.voiceNotes ?? [])].slice(0, 40);
    this.saveLocalOnly({ ...db, settings: { ...db.settings, schedule: { ...db.settings.schedule, voiceNotes: next } } });
    const { createdAt: recordedAt, ...noteBody } = note;
    const cloudPayload = {
      ...noteBody,
      recordedAt,
    };
    void this.upsertDoc('voiceNotes', note.id, cloudPayload, {
      label: note.label,
      ...(note.driveUrl !== undefined ? { driveUrl: note.driveUrl } : {}),
      ...(note.driveFileId !== undefined ? { driveFileId: note.driveFileId } : {}),
      ...(note.driveFolderName !== undefined ? { driveFolderName: note.driveFolderName } : {}),
    });
    return { ok: true, note };
  }

  public deleteVoiceNote(noteId: string): void {
    const db = this.load();
    const next = (db.settings.schedule.voiceNotes ?? []).filter((n) => n.id !== noteId);
    this.saveLocalOnly({ ...db, settings: { ...db.settings, schedule: { ...db.settings.schedule, voiceNotes: next } } });
    void this.removeDoc('voiceNotes', noteId);
  }

  // ==================== 1-CLICK LOCAL FULL-SCHOOL BACKUP & RESTORE ====================

  public exportFullSchoolBackupJson(): string {
    const db = this.load();
    const payload = {
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      schoolName: db.settings.teacherProfile?.schoolName || 'Newton International School West Bay',
      database: db,
    };
    return JSON.stringify(payload, null, 2);
  }

  public importFullSchoolBackupJson(rawJson: string): { ok: boolean; message: string } {
    try {
      const parsed = JSON.parse(rawJson) as Record<string, unknown>;
      const candidate =
        parsed && typeof parsed === 'object' && 'database' in parsed && parsed.database && typeof parsed.database === 'object'
          ? (parsed.database as Partial<AfLDatabase>)
          : (parsed as Partial<AfLDatabase>);

      if (
        !candidate ||
        !Array.isArray(candidate.students) ||
        !Array.isArray(candidate.units) ||
        !Array.isArray(candidate.lessons) ||
        !Array.isArray(candidate.assessments) ||
        !candidate.settings ||
        typeof candidate.settings !== 'object'
      ) {
        return {
          ok: false,
          message: 'Invalid school backup file: missing required students, units, lessons, assessments, or settings.',
        };
      }

      const current = this.load();
      const restored: AfLDatabase = {
        ...current,
        ...candidate,
        settings: {
          ...current.settings,
          ...candidate.settings,
          schedule: {
            ...current.settings.schedule,
            ...(candidate.settings.schedule ?? {}),
          },
        },
      };
      this.saveLocalOnly(restored);
      // Push restored workspace up to Firestore if cloud sync is connected
      void this.synchroniseWebsiteNow('Backup Restore').catch(() => {});
      return {
        ok: true,
        message: `Restored ${restored.students.length} pupils, ${restored.units.length} units, ${restored.lessons.length} lessons, and ${restored.assessments.length} assessments.`,
      };
    } catch {
      return { ok: false, message: 'Could not parse JSON backup file. Please verify the file is intact.' };
    }
  }

  // ==================== SEND / EAL PROVISION PASSPORTS (STAFF-ONLY) ====================

  public upsertSendPassport(passport: SendProvisionPassport): void {
    const db = this.load();
    const existing = db.settings.schedule.sendPassports?.[passport.studentCode];
    const nextMap: Record<string, SendProvisionPassport> = {
      ...(db.settings.schedule.sendPassports ?? {}),
      [passport.studentCode]: {
        ...passport,
        keyAdjustmentNote: passport.keyAdjustmentNote.trim().slice(0, 320),
        reviewedAt: passport.reviewedAt || new Date().toISOString(),
      },
    };
    const isEal =
      passport.category === 'EAL Stage A-B' || passport.category === 'EAL Stage C-E';
    const isExt = passport.category === 'More Able Extension';
    const nextStudents = db.students.map((s) =>
      s.code === passport.studentCode
        ? {
            ...s,
            supportFlags: {
              ...(s.supportFlags ?? {}),
              send: !isEal && !isExt,
              eal: isEal,
              greaterDepth: isExt || Boolean(s.supportFlags?.greaterDepth),
            },
          }
        : s
    );
    this.saveLocalOnly({
      ...db,
      students: nextStudents,
      settings: {
        ...db.settings,
        schedule: { ...db.settings.schedule, sendPassports: nextMap },
      },
    });
    if (this.canWriteSchoolExtendedSendPassports()) {
      this.syncExtendedScheduleDoc('sendPassports', nextMap);
    }
    const uid = this.schoolUid();
    if (this.isCloudActive() && uid) {
      const targetStudent = nextStudents.find((s) => s.code === passport.studentCode);
      const docPayload = {
        studentCode: passport.studentCode,
        ...(targetStudent?.className ? { className: targetStudent.className } : {}),
        category: passport.category.slice(0, 60),
        strategies: (passport.strategies ?? []).slice(0, 20),
        ...(passport.preferredPcRow ? { preferredPcRow: passport.preferredPcRow } : {}),
        ...(passport.readingOverlay ? { readingOverlay: passport.readingOverlay } : {}),
        keyAdjustmentNote: passport.keyAdjustmentNote.trim().slice(0, 800),
        reviewedAt: passport.reviewedAt || new Date().toISOString(),
        updatedBy: passport.updatedBy || 'Computing Specialist',
        ownerUid: uid,
        updatedAt: serverTimestamp(),
        ...(!existing ? { createdAt: serverTimestamp() } : {}),
      };
      void setDoc(
        doc(firestoreDb, 'schools', uid, 'sendPassports', passport.studentCode),
        docPayload,
        { merge: true }
      ).catch(() => {});
    }
    this.recordGovernanceAuditEvent({
      action: existing ? 'Updated SEND / EAL provision passport' : 'Created SEND / EAL provision passport',
      category: 'send',
      actorName: passport.updatedBy || 'Computing Specialist',
      actorRole: 'teacher',
      targetId: passport.studentCode,
      beforeSummary: existing ? `${existing.category} (${existing.strategies.length} strategies)` : 'None',
      afterSummary: `${passport.category} (${passport.strategies.length} strategies)`,
      detail: `Overlay: ${passport.readingOverlay ?? 'none'} · Seat: ${passport.preferredPcRow ?? 'any'}`,
    });
  }

  public deleteSendPassport(studentCode: string, actorName = 'Computing Specialist'): void {
    const db = this.load();
    const existing = db.settings.schedule.sendPassports?.[studentCode];
    const nextMap = { ...(db.settings.schedule.sendPassports ?? {}) };
    delete nextMap[studentCode];
    this.persistSchedule({ ...db.settings.schedule, sendPassports: nextMap });
    if (this.canWriteSchoolExtendedSendPassports()) {
      this.syncExtendedScheduleDoc('sendPassports', nextMap);
    }
    const uid = this.schoolUid();
    if (this.isCloudActive() && uid) {
      void deleteDoc(doc(firestoreDb, 'schools', uid, 'sendPassports', studentCode)).catch(() => {});
    }
    this.recordGovernanceAuditEvent({
      action: 'Removed SEND / EAL provision passport',
      category: 'send',
      actorName,
      actorRole: 'teacher',
      targetId: studentCode,
      beforeSummary: existing ? `${existing.category} (${existing.strategies.length} strategies)` : 'None',
      afterSummary: 'Removed',
    });
  }

  // ==================== KS2 TOUCH-TYPING LAB TUTOR ====================

  public recordTypingSession(input: {
    studentCode: string;
    drillId: string;
    tier: TypingTierId;
    wpm: number;
    accuracyPct: number;
  }): PupilTypingProgress {
    const db = this.load();
    const prev = db.settings.schedule.typingProgress?.[input.studentCode];
    const now = new Date().toISOString();
    const safeWpm = Math.max(0, Math.min(200, Math.round(input.wpm)));
    const safeAcc = Math.max(0, Math.min(100, Math.round(input.accuracyPct)));
    const prevTier = prev?.bestByTier?.[input.tier];
    const nextDrills = Array.from(
      new Set([...(prev?.completedDrillIds ?? []), input.drillId])
    ).slice(0, 40);
    const updated: PupilTypingProgress = {
      studentCode: input.studentCode,
      bestWpm: Math.max(prev?.bestWpm ?? 0, safeWpm),
      bestAccuracyPct: Math.max(prev?.bestAccuracyPct ?? 0, safeAcc),
      totalSessions: (prev?.totalSessions ?? 0) + 1,
      completedDrillIds: nextDrills,
      bestByTier: {
        ...(prev?.bestByTier ?? {}),
        [input.tier]:
          !prevTier || safeWpm >= prevTier.wpm
            ? { wpm: safeWpm, accuracyPct: safeAcc, completedAt: now }
            : prevTier,
      },
      updatedAt: now,
    };
    const nextMap = {
      ...(db.settings.schedule.typingProgress ?? {}),
      [input.studentCode]: updated,
    };
    this.persistSchedule({ ...db.settings.schedule, typingProgress: nextMap });
    this.syncExtendedScheduleDoc('typingProgress', nextMap);
    return updated;
  }

  // ==================== IT HELPDESK & LAB ASSET INVENTORY ====================

  public createItHelpdeskTicket(input: {
    assetTag: string;
    pcNumber?: number;
    category: LabAssetCategory;
    issue: string;
    priority: ItTicketPriority;
    reportedBy: string;
    notes?: string;
  }): ItHelpdeskTicket {
    const db = this.load();
    const now = new Date().toISOString();
    const ticket: ItHelpdeskTicket = {
      id: `it_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      assetTag: input.assetTag.trim() || (input.pcNumber ? `PC-${String(input.pcNumber).padStart(2, '0')}` : 'LAB-ASSET'),
      pcNumber: input.pcNumber,
      category: input.category,
      issue: input.issue.trim().slice(0, 160),
      priority: input.priority,
      status: 'open',
      reportedBy: input.reportedBy.trim() || 'Teacher',
      reportedAt: now,
      notes: input.notes?.trim().slice(0, 300) || undefined,
    };
    const nextTickets = [ticket, ...(db.settings.schedule.itHelpdeskTickets ?? [])].slice(0, 250);
    const nextFaults = { ...(db.settings.schedule.labPcFaults ?? {}) };
    if (ticket.pcNumber && ticket.pcNumber >= 1 && ticket.pcNumber <= 25) {
      nextFaults[String(ticket.pcNumber)] = {
        pcNumber: ticket.pcNumber,
        issue: ticket.issue,
        reportedAt: now,
        notes: ticket.notes,
      };
    }
    const nextAssets = (db.settings.schedule.labAssetInventory ?? []).map((a) =>
      a.assetTag.toLowerCase() === ticket.assetTag.toLowerCase()
        ? { ...a, condition: 'faulty' as const, lastCheckedAt: now.slice(0, 10) }
        : a
    );
    this.persistSchedule({
      ...db.settings.schedule,
      itHelpdeskTickets: nextTickets,
      labPcFaults: nextFaults,
      ...(nextAssets.length > 0 ? { labAssetInventory: nextAssets } : {}),
    });
    this.syncExtendedScheduleDoc('itHelpdeskTickets', nextTickets);
    if (nextAssets.length > 0) {
      this.syncExtendedScheduleDoc('labAssetInventory', nextAssets);
    }
    return ticket;
  }

  public updateItHelpdeskTicketStatus(
    ticketId: string,
    status: ItTicketStatus,
    resolutionNote?: string
  ): void {
    const db = this.load();
    const now = new Date().toISOString();
    let affectedPc: number | undefined;
    let affectedTag: string | undefined;
    const nextTickets = (db.settings.schedule.itHelpdeskTickets ?? []).map((t) => {
      if (t.id !== ticketId) return t;
      affectedPc = t.pcNumber;
      affectedTag = t.assetTag;
      return {
        ...t,
        status,
        ...(resolutionNote !== undefined ? { resolutionNote: resolutionNote.trim().slice(0, 280) } : {}),
        ...(status === 'resolved' ? { resolvedAt: now } : { resolvedAt: undefined }),
      };
    });
    const nextFaults = { ...(db.settings.schedule.labPcFaults ?? {}) };
    if (affectedPc && status === 'resolved') {
      const stillOpenForPc = nextTickets.some(
        (t) => t.pcNumber === affectedPc && t.status !== 'resolved'
      );
      if (!stillOpenForPc) {
        delete nextFaults[String(affectedPc)];
      }
    }
    const nextAssets = (db.settings.schedule.labAssetInventory ?? []).map((a) => {
      if (!affectedTag || a.assetTag.toLowerCase() !== affectedTag.toLowerCase()) return a;
      const newCondition =
        status === 'resolved'
          ? ('operational' as const)
          : status === 'in-progress'
            ? ('in-repair' as const)
            : ('faulty' as const);
      return { ...a, condition: newCondition, lastCheckedAt: now.slice(0, 10) };
    });
    this.persistSchedule({
      ...db.settings.schedule,
      itHelpdeskTickets: nextTickets,
      labPcFaults: nextFaults,
      ...(nextAssets.length > 0 ? { labAssetInventory: nextAssets } : {}),
    });
    this.syncExtendedScheduleDoc('itHelpdeskTickets', nextTickets);
    if (nextAssets.length > 0) {
      this.syncExtendedScheduleDoc('labAssetInventory', nextAssets);
    }
  }

  public deleteItHelpdeskTicket(ticketId: string): void {
    const db = this.load();
    const nextTickets = (db.settings.schedule.itHelpdeskTickets ?? []).filter(
      (t) => t.id !== ticketId
    );
    this.persistSchedule({ ...db.settings.schedule, itHelpdeskTickets: nextTickets });
    this.syncExtendedScheduleDoc('itHelpdeskTickets', nextTickets);
  }

  public saveLabAssetInventory(items: LabAssetItem[]): void {
    const db = this.load();
    const bounded = items.slice(0, 200);
    this.persistSchedule({ ...db.settings.schedule, labAssetInventory: bounded });
    this.syncExtendedScheduleDoc('labAssetInventory', bounded);
  }

  // ==================== GUIDED END-OF-YEAR COHORT ROLLOVER ====================

  public executeAcademicYearRollover(input: {
    fromAcademicYear: string;
    toAcademicYear: string;
    executedBy: string;
    classMappings: Record<string, string>; // sourceClass -> targetClass | 'ARCHIVE'
    newYear3Classes: string[];
    resetESafetyLicenses: boolean;
    clearedSeatingPlans: boolean;
    resetActiveTermToTerm1: boolean;
    resetShowcaseWall: boolean;
  }): RolloverAuditRecord {
    const db = this.load();
    // 1. Capture pre-rollover longitudinal snapshot so Year 3->6 history is permanently preserved
    try {
      this.captureLongitudinalSnapshot(input.fromAcademicYear);
    } catch {
      // Non-fatal if snapshot already captured
    }
    const freshDb = this.load();
    let archivedYear6Count = 0;
    let promotedCount = 0;

    const nextYearFor = (yg: Student['yearGroup']): Student['yearGroup'] | null => {
      if (yg === 'Year 3') return 'Year 4';
      if (yg === 'Year 4') return 'Year 5';
      if (yg === 'Year 5') return 'Year 6';
      return null;
    };

    const nextStudents = freshDb.students.map((s) => {
      if (!s.active) return s;
      const targetClass = input.classMappings[s.className];
      const nextYg = nextYearFor(s.yearGroup);
      if (!nextYg || targetClass === 'ARCHIVE') {
        archivedYear6Count += 1;
        return { ...s, active: false };
      }
      promotedCount += 1;
      return {
        ...s,
        yearGroup: nextYg,
        className: (targetClass && targetClass.trim()) || s.className,
      };
    });

    // Rebuild classStates for promoted classes + clean Year 3 intake classes
    const targetTerm: TermId = input.resetActiveTermToTerm1
      ? 'Term 1'
      : freshDb.settings.schedule.activeTerm;
    const findFirstUnitAndLesson = (yg: Student['yearGroup']) => {
      const unit =
        freshDb.units.find((u) => !u.isArchived && u.yearGroup === yg && u.term === targetTerm) ??
        freshDb.units.find((u) => !u.isArchived && u.yearGroup === yg);
      const lesson = unit
        ? freshDb.lessons
            .filter((l) => l.unitId === unit.id)
            .sort((a, b) => a.lessonNumber - b.lessonNumber)[0]
        : undefined;
      return {
        activeUnitId: unit?.id ?? '',
        activeLessonId: lesson?.id ?? '',
      };
    };

    const classYearMap = new Map<string, Student['yearGroup']>();
    for (const s of nextStudents) {
      if (s.active) classYearMap.set(s.className, s.yearGroup);
    }
    for (const y3Cls of input.newYear3Classes) {
      const trimmed = y3Cls.trim();
      if (trimmed && !classYearMap.has(trimmed)) {
        classYearMap.set(trimmed, 'Year 3');
      }
    }

    const nextClassStates: ClassState[] = Array.from(classYearMap.entries())
      .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
      .map(([className, yearGroup]) => ({
        className,
        yearGroup,
        ...findFirstUnitAndLesson(yearGroup),
      }));

    const audit: RolloverAuditRecord = {
      id: `rollover_${Date.now()}`,
      fromAcademicYear: input.fromAcademicYear,
      toAcademicYear: input.toAcademicYear,
      executedAt: new Date().toISOString(),
      executedBy: input.executedBy.trim() || 'Admin',
      archivedYear6Count,
      promotedCount,
      classesMapped: input.classMappings,
      resetESafetyLicenses: input.resetESafetyLicenses,
      clearedSeatingPlans: input.clearedSeatingPlans,
      resetActiveTermToTerm1: input.resetActiveTermToTerm1,
      resetShowcaseWall: input.resetShowcaseWall,
    };

    const nextRolloverHistory = [
      audit,
      ...(freshDb.settings.schedule.rolloverHistory ?? []),
    ].slice(0, 30);

    const nextSchedule: ScheduleSettings = {
      ...freshDb.settings.schedule,
      activeTerm: targetTerm,
      ...(input.clearedSeatingPlans ? { labSeatingPlans: {} } : {}),
      ...(input.resetESafetyLicenses ? { esafetyPledges: [] } : {}),
      ...(input.resetShowcaseWall ? { showcaseItems: [], showcaseCritiques: [] } : {}),
      longTermPlan: freshDb.settings.schedule.longTermPlan
        ? {
            ...freshDb.settings.schedule.longTermPlan,
            academicYearLabel: input.toAcademicYear,
          }
        : undefined,
      rolloverHistory: nextRolloverHistory,
    };

    this.saveLocalOnly({
      ...freshDb,
      students: nextStudents,
      classStates: nextClassStates,
      settings: {
        ...freshDb.settings,
        schedule: nextSchedule,
      },
    });
    this.syncExtendedScheduleDoc('rolloverHistory', nextRolloverHistory);
    if (input.resetESafetyLicenses) {
      this.syncExtendedScheduleDoc('esafetyPledges', []);
    }
    if (input.resetShowcaseWall) {
      this.syncExtendedScheduleDoc('showcaseItems', []);
      this.syncExtendedScheduleDoc('showcaseCritiques', []);
    }
    void this.synchroniseWebsiteNow(`Academic Rollover ${input.toAcademicYear}`).catch(() => {});
    return audit;
  }

  // ==================== GOVERNORS / PRINCIPAL BRIEFING DRAFTS ====================

  public saveGovernorBriefing(record: GovernorBriefingRecord): void {
    const db = this.load();
    const existing = db.settings.schedule.governorBriefings ?? [];
    const next = [record, ...existing.filter((b) => b.id !== record.id)].slice(0, 30);
    this.persistSchedule({ ...db.settings.schedule, governorBriefings: next });
    this.syncExtendedScheduleDoc('governorBriefings', next);
  }

  // ==================== GUIDED ZERO-FREE-TEXT SHOWCASE PEER CRITIQUES ====================

  public addShowcasePeerCritique(input: {
    showcaseItemId: string;
    fromStudentCode: string;
    fromFirstName: string;
    fromClassName: string;
    star1StemId: string;
    star2StemId: string;
    wishStemId?: string;
  }): { ok: boolean; error?: string; critique?: ShowcasePeerCritique } {
    const VALID_STARS = new Set([
      'star-clear-sequence',
      'star-smart-loop',
      'star-great-debugging',
      'star-creative-design',
      'star-accurate-vocab',
      'star-helpful-testing',
    ]);
    const VALID_WISHES = new Set([
      'wish-add-comment',
      'wish-try-stretch',
      'wish-use-repeat',
      'wish-check-contrast',
      'wish-add-sound-motion',
    ]);
    if (!VALID_STARS.has(input.star1StemId) || !VALID_STARS.has(input.star2StemId)) {
      return { ok: false, error: 'Please select two valid KS2 Star stems.' };
    }
    if (input.star1StemId === input.star2StemId) {
      return { ok: false, error: 'Please choose two different Star stems.' };
    }
    if (input.wishStemId && !VALID_WISHES.has(input.wishStemId)) {
      return { ok: false, error: 'Invalid Wish stem selected.' };
    }
    const db = this.load();
    const existing = db.settings.schedule.showcaseCritiques ?? [];
    const alreadySubmitted = existing.some(
      (c) =>
        c.showcaseItemId === input.showcaseItemId &&
        c.fromStudentCode === input.fromStudentCode
    );
    if (alreadySubmitted) {
      return { ok: false, error: 'You have already shared Two Stars & a Wish on this project!' };
    }
    const critique: ShowcasePeerCritique = {
      id: `crit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      showcaseItemId: input.showcaseItemId,
      fromStudentCode: input.fromStudentCode,
      fromFirstName: input.fromFirstName.trim().slice(0, 40) || 'Classmate',
      fromClassName: input.fromClassName,
      star1StemId: input.star1StemId,
      star2StemId: input.star2StemId,
      wishStemId: input.wishStemId || undefined,
      createdAt: new Date().toISOString(),
    };
    const next = [critique, ...existing].slice(0, 400);
    this.persistSchedule({ ...db.settings.schedule, showcaseCritiques: next });
    this.syncExtendedScheduleDoc('showcaseCritiques', next);
    return { ok: true, critique };
  }

  public deleteShowcasePeerCritique(critiqueId: string): void {
    const db = this.load();
    const next = (db.settings.schedule.showcaseCritiques ?? []).filter(
      (c) => c.id !== critiqueId
    );
    this.persistSchedule({ ...db.settings.schedule, showcaseCritiques: next });
    this.syncExtendedScheduleDoc('showcaseCritiques', next);
  }

  // ==================== PUPIL "REPORT A DIGITAL WORRY" (DIRECT TO DSL) ====================

  public submitPupilDigitalWorry(input: {
    studentCode: string;
    studentName: string;
    className: string;
    categoryLabel: string;
    optionalNote?: string;
  }): SafeguardingAlert {
    const cleanNote = (input.optionalNote ?? '').trim().slice(0, 320);
    const excerpt = cleanNote
      ? `${input.categoryLabel} — Pupil note: "${cleanNote}"`
      : `${input.categoryLabel} (reported via Pupil Digital Worry button)`;
    return this.recordSafeguardingAlert({
      studentCode: input.studentCode,
      studentName: input.studentName,
      className: input.className,
      source: 'pupil-worry',
      severity: 'tier2_dsl_urgent',
      reasons: ['Pupil-initiated Digital Worry report', input.categoryLabel],
      redactedExcerpt: excerpt,
    });
  }

  // ==================== UKCIS EDUCATION FOR A CONNECTED WORLD ====================

  public saveUkcisStrandRecord(record: UkcisStrandRecord): void {
    const db = this.load();
    const existing = db.settings.schedule.ukcisRecords ?? [];
    const next = [record, ...existing.filter((r) => r.id !== record.id)].slice(0, 80);
    this.persistSchedule({ ...db.settings.schedule, ukcisRecords: next });
    this.syncExtendedScheduleDoc('ukcisRecords', next);
  }

  // ==================== STAFF CPD & CONFIDENCE AUDIT ====================

  public saveStaffCpdRecord(record: StaffCpdRecord): void {
    const db = this.load();
    const existing = db.settings.schedule.staffCpdLogs ?? [];
    const next = [record, ...existing.filter((r) => r.id !== record.id)].slice(0, 250);
    this.persistSchedule({ ...db.settings.schedule, staffCpdLogs: next });
    this.syncExtendedScheduleDoc('staffCpdLogs', next);
  }

  public deleteStaffCpdRecord(recordId: string): void {
    const db = this.load();
    const next = (db.settings.schedule.staffCpdLogs ?? []).filter((r) => r.id !== recordId);
    this.persistSchedule({ ...db.settings.schedule, staffCpdLogs: next });
    this.syncExtendedScheduleDoc('staffCpdLogs', next);
  }

  // ==================== APPROVED EDTECH & AI GOVERNANCE REGISTER ====================

  public saveEdTechGovernanceEntry(entry: EdTechGovernanceEntry): void {
    const db = this.load();
    const existing = db.settings.schedule.edtechGovernanceRegister ?? [];
    const next = [entry, ...existing.filter((e) => e.id !== entry.id)].slice(0, 120);
    this.persistSchedule({ ...db.settings.schedule, edtechGovernanceRegister: next });
    this.syncExtendedScheduleDoc('edtechGovernanceRegister', next);
  }

  public deleteEdTechGovernanceEntry(entryId: string): void {
    const db = this.load();
    const next = (db.settings.schedule.edtechGovernanceRegister ?? []).filter(
      (e) => e.id !== entryId
    );
    this.persistSchedule({ ...db.settings.schedule, edtechGovernanceRegister: next });
    this.syncExtendedScheduleDoc('edtechGovernanceRegister', next);
  }

  // ==================== PUPIL DIGITAL LEADERS & MISSIONS ====================

  public appointDigitalLeader(input: {
    studentCode: string;
    studentName: string;
    className: string;
    yearGroup: YearGroup;
    roleTitle: string;
    appointedBy: string;
  }): DigitalLeaderRecord {
    const db = this.load();
    const existing = db.settings.schedule.digitalLeaders ?? [];
    const id = `dl_${input.studentCode}`;
    const record: DigitalLeaderRecord = {
      id,
      kind: 'leader',
      studentCode: input.studentCode,
      studentName: input.studentName,
      className: input.className,
      yearGroup: input.yearGroup,
      roleTitle: input.roleTitle.trim().slice(0, 60) || 'Digital Leader',
      appointedAt: new Date().toISOString(),
      appointedBy: input.appointedBy,
      active: true,
      createdAt: new Date().toISOString(),
    };
    const next = [record, ...existing.filter((r) => r.id !== id)].slice(0, 200);
    this.persistSchedule({ ...db.settings.schedule, digitalLeaders: next });
    this.syncExtendedScheduleDoc('digitalLeaders', next);
    return record;
  }

  public removeDigitalLeaderRecord(recordId: string): void {
    const db = this.load();
    const next = (db.settings.schedule.digitalLeaders ?? []).filter((r) => r.id !== recordId);
    this.persistSchedule({ ...db.settings.schedule, digitalLeaders: next });
    this.syncExtendedScheduleDoc('digitalLeaders', next);
  }

  public createDigitalLeaderMission(input: {
    missionTitle: string;
    missionDescription: string;
    assignedClassName?: string;
    assignedStudentCode?: string;
    pointsReward?: number;
  }): DigitalLeaderRecord {
    const db = this.load();
    const existing = db.settings.schedule.digitalLeaders ?? [];
    const record: DigitalLeaderRecord = {
      id: `dlm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      kind: 'mission',
      missionTitle: input.missionTitle.trim().slice(0, 90),
      missionDescription: input.missionDescription.trim().slice(0, 240),
      assignedClassName: input.assignedClassName || undefined,
      assignedStudentCode: input.assignedStudentCode || undefined,
      pointsReward: Math.max(5, Math.min(50, Number(input.pointsReward) || 15)),
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    const next = [record, ...existing].slice(0, 200);
    this.persistSchedule({ ...db.settings.schedule, digitalLeaders: next });
    this.syncExtendedScheduleDoc('digitalLeaders', next);
    return record;
  }

  public toggleDigitalLeaderMissionStatus(missionId: string): void {
    const db = this.load();
    const existing = db.settings.schedule.digitalLeaders ?? [];
    const next = existing.map((item) => {
      if (item.id !== missionId || item.kind !== 'mission') return item;
      const completing = item.status !== 'completed';
      return {
        ...item,
        status: completing ? ('completed' as const) : ('open' as const),
        completedAt: completing ? new Date().toISOString() : undefined,
      };
    });
    this.persistSchedule({ ...db.settings.schedule, digitalLeaders: next });
    this.syncExtendedScheduleDoc('digitalLeaders', next);
  }

  // ==================== BEBRAS CT, AI TRAINER & DATA LAB PROGRESS ====================

  private ensureBebrasProgress(
    db: AfLDatabase,
    studentCode: string
  ): PupilBebrasProgress {
    const existing = db.settings.schedule.bebrasProgress?.[studentCode];
    if (existing) {
      return {
        studentCode,
        solvedPuzzleIds: [...(existing.solvedPuzzleIds ?? [])],
        attemptsByPuzzleId: { ...(existing.attemptsByPuzzleId ?? {}) },
        aiMissionsCompleted: [...(existing.aiMissionsCompleted ?? [])],
        aiBiasDetectiveEarned: Boolean(existing.aiBiasDetectiveEarned),
        spreadsheetChallengesCompleted: [...(existing.spreadsheetChallengesCompleted ?? [])],
        databaseQuestsCompleted: [...(existing.databaseQuestsCompleted ?? [])],
        updatedAt: existing.updatedAt,
      };
    }
    return {
      studentCode,
      solvedPuzzleIds: [],
      attemptsByPuzzleId: {},
      aiMissionsCompleted: [],
      aiBiasDetectiveEarned: false,
      spreadsheetChallengesCompleted: [],
      databaseQuestsCompleted: [],
      updatedAt: new Date().toISOString(),
    };
  }

  public recordPupilBebrasAttempt(
    studentCode: string,
    puzzleId: string,
    solved: boolean
  ): PupilBebrasProgress {
    const db = this.load();
    const current = this.ensureBebrasProgress(db, studentCode);
    current.attemptsByPuzzleId[puzzleId] = (current.attemptsByPuzzleId[puzzleId] ?? 0) + 1;
    if (solved && !current.solvedPuzzleIds.includes(puzzleId)) {
      current.solvedPuzzleIds.push(puzzleId);
    }
    current.updatedAt = new Date().toISOString();
    const nextMap = { ...(db.settings.schedule.bebrasProgress ?? {}), [studentCode]: current };
    this.persistSchedule({ ...db.settings.schedule, bebrasProgress: nextMap });
    this.syncExtendedScheduleDoc('bebrasProgress', nextMap);
    return current;
  }

  public recordPupilAiLabMilestone(
    studentCode: string,
    missionId: string,
    biasDetectiveEarned?: boolean
  ): PupilBebrasProgress {
    const db = this.load();
    const current = this.ensureBebrasProgress(db, studentCode);
    if (missionId && !current.aiMissionsCompleted.includes(missionId)) {
      current.aiMissionsCompleted.push(missionId);
    }
    if (biasDetectiveEarned) {
      current.aiBiasDetectiveEarned = true;
    }
    current.updatedAt = new Date().toISOString();
    const nextMap = { ...(db.settings.schedule.bebrasProgress ?? {}), [studentCode]: current };
    this.persistSchedule({ ...db.settings.schedule, bebrasProgress: nextMap });
    this.syncExtendedScheduleDoc('bebrasProgress', nextMap);
    return current;
  }

  public recordPupilDataLabMilestone(
    studentCode: string,
    kind: 'spreadsheet' | 'database',
    challengeId: string
  ): PupilBebrasProgress {
    const db = this.load();
    const current = this.ensureBebrasProgress(db, studentCode);
    if (kind === 'spreadsheet') {
      if (!current.spreadsheetChallengesCompleted.includes(challengeId)) {
        current.spreadsheetChallengesCompleted.push(challengeId);
      }
    } else if (!current.databaseQuestsCompleted.includes(challengeId)) {
      current.databaseQuestsCompleted.push(challengeId);
    }
    current.updatedAt = new Date().toISOString();
    const nextMap = { ...(db.settings.schedule.bebrasProgress ?? {}), [studentCode]: current };
    this.persistSchedule({ ...db.settings.schedule, bebrasProgress: nextMap });
    this.syncExtendedScheduleDoc('bebrasProgress', nextMap);
    return current;
  }

  // ==================== CROSS-CURRICULAR COMPUTING MAPS ====================

  public saveUnitCrossCurricularMap(entry: UnitCrossCurricularMap): void {
    const db = this.load();
    const nextMap = {
      ...(db.settings.schedule.crossCurricularMaps ?? {}),
      [entry.unitId]: entry,
    };
    this.persistSchedule({ ...db.settings.schedule, crossCurricularMaps: nextMap });
    this.syncExtendedScheduleDoc('crossCurricularMaps', nextMap);
  }

  // ==================== PER-STAFF QUICK LINKS & RECENT CLASS PREFERENCES ====================

  private getStaffPrefsStorageKey(staffKey: string): string {
    const safe = (staffKey || 'primary').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 96);
    return `mycomputing_staff_prefs_v1_${safe}`;
  }

  private resolveEffectiveStaffKey(staffKey?: string): string {
    const authUid = this.currentUser?.uid;
    if (authUid && authUid.trim()) return authUid.trim();
    const clean = (staffKey || 'primary').trim();
    return clean || 'primary';
  }

  private notifyStaffPrefsListeners(): void {
    this.staffPrefsListeners.forEach((listener) => listener());
  }

  public subscribeStaffPreferences(listener: Listener): () => void {
    this.staffPrefsListeners.add(listener);
    return () => {
      this.staffPrefsListeners.delete(listener);
    };
  }

  public getStaffPreferencesSaveState(): 'idle' | 'saving' | 'saved' | 'local-only' {
    return this.staffPrefsSaveState;
  }

  public getStaffPreferences(staffKey: string, isAdmin: boolean): StaffPreferences {
    const effectiveKey = this.resolveEffectiveStaffKey(staffKey);
    const cacheKey = `${effectiveKey}::${isAdmin ? 'admin' : 'staff'}`;
    const cached = this.staffPrefsCache.get(cacheKey);
    if (cached) return cached;

    let loaded: StaffPreferences | null = null;
    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(this.getStaffPrefsStorageKey(effectiveKey));
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<StaffPreferences>;
          const history = sanitiseRecentMarkingHistory(parsed.recentMarkingHistory);
          const singleCtx = sanitiseRecentMarkingContext(parsed.recentMarkingContext);
          const mergedHistory =
            history.length > 0 ? history : singleCtx ? [singleCtx] : [];
          loaded = {
            staffId: effectiveKey,
            pinnedQuickLinks: sanitisePinnedQuickLinks(parsed.pinnedQuickLinks, isAdmin),
            recentMarkingContext: mergedHistory[0] ?? null,
            recentMarkingHistory: mergedHistory,
            updatedAt:
              typeof parsed.updatedAt === 'string' && parsed.updatedAt
                ? parsed.updatedAt
                : new Date().toISOString(),
          };
        }
      } catch {
        // Ignore storage read errors
      }
    }

    const finalPrefs = loaded ?? createDefaultStaffPreferences(effectiveKey, isAdmin);
    this.staffPrefsCache.set(cacheKey, finalPrefs);
    return finalPrefs;
  }

  private writeLocalStaffPreferences(
    effectiveKey: string,
    isAdmin: boolean,
    prefs: StaffPreferences
  ): void {
    const cacheKey = `${effectiveKey}::${isAdmin ? 'admin' : 'staff'}`;
    this.staffPrefsCache.set(cacheKey, prefs);
    // Keep alternate role cache invalidated if role toggled
    this.staffPrefsCache.delete(`${effectiveKey}::${isAdmin ? 'staff' : 'admin'}`);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(
          this.getStaffPrefsStorageKey(effectiveKey),
          JSON.stringify(prefs)
        );
      } catch {
        // Ignore storage quota errors
      }
    }
    this.notifyStaffPrefsListeners();
  }

  public async hydrateStaffPreferencesFromCloud(
    staffKey: string,
    isAdmin: boolean
  ): Promise<StaffPreferences> {
    const effectiveKey = this.resolveEffectiveStaffKey(staffKey);
    const localPrefs = this.getStaffPreferences(effectiveKey, isAdmin);
    if (!this.isCloudActive() || this.isBrowserOffline() || !this.currentUser?.uid) {
      return localPrefs;
    }
    const schoolUid = this.schoolUid();
    const authUid = this.currentUser.uid;
    if (!schoolUid) return localPrefs;

    const hydrateKey = `${schoolUid}::${authUid}::${isAdmin ? 'admin' : 'staff'}`;
    if (this.staffPrefsHydratedKeys.has(hydrateKey)) {
      return localPrefs;
    }
    this.staffPrefsHydratedKeys.add(hydrateKey);

    const path = `schools/${schoolUid}/staffPreferences/${authUid}`;
    try {
      const ref = doc(firestoreDb, 'schools', schoolUid, 'staffPreferences', authUid);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        return localPrefs;
      }
      this.knownCloudDocPaths.add(path);
      const raw = snap.data() as Record<string, unknown>;
      const cloudPins = sanitisePinnedQuickLinks(raw.pinnedQuickLinks, isAdmin);
      const cloudHistory = sanitiseRecentMarkingHistory(raw.recentMarkingHistory);
      const cloudSingle = sanitiseRecentMarkingContext(raw.recentMarkingContext);
      const mergedHistory = cloudHistory.length > 0 ? cloudHistory : cloudSingle ? [cloudSingle] : [];
      const rawUpd = raw.updatedAt as { toDate?: () => Date } | string | undefined;
      const cloudUpdatedAt =
        typeof rawUpd === 'string'
          ? rawUpd
          : rawUpd && typeof rawUpd.toDate === 'function'
            ? rawUpd.toDate().toISOString()
            : new Date().toISOString();

      const cloudPrefs: StaffPreferences = {
        staffId: authUid,
        pinnedQuickLinks: cloudPins,
        recentMarkingContext: mergedHistory[0] ?? null,
        recentMarkingHistory: mergedHistory,
        updatedAt: cloudUpdatedAt,
      };

      const cloudMs = Date.parse(cloudUpdatedAt);
      const localMs = Date.parse(localPrefs.updatedAt);
      const hasLocalStorage =
        typeof window !== 'undefined' &&
        Boolean(window.localStorage.getItem(this.getStaffPrefsStorageKey(effectiveKey)));

      if (!hasLocalStorage || (Number.isFinite(cloudMs) && (!Number.isFinite(localMs) || cloudMs >= localMs))) {
        const serialized = JSON.stringify({
          pinnedQuickLinks: cloudPrefs.pinnedQuickLinks,
          recentMarkingContext: cloudPrefs.recentMarkingContext,
          recentMarkingHistory: cloudPrefs.recentMarkingHistory,
        });
        this.lastSyncedStaffPrefsPayload.set(authUid, serialized);
        this.staffPrefsSaveState = 'saved';
        this.writeLocalStaffPreferences(effectiveKey, isAdmin, cloudPrefs);
        return cloudPrefs;
      }
      return localPrefs;
    } catch (error) {
      this.staffPrefsHydratedKeys.delete(hydrateKey);
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch {
        // Non-blocking hydration fallback
      }
      return localPrefs;
    }
  }

  private scheduleStaffPreferencesCloudSync(prefs: StaffPreferences): void {
    const serialized = JSON.stringify({
      pinnedQuickLinks: prefs.pinnedQuickLinks,
      recentMarkingContext: prefs.recentMarkingContext,
      recentMarkingHistory: prefs.recentMarkingHistory,
    });

    if (!this.isCloudActive() || this.isBrowserOffline() || !this.currentUser?.uid) {
      this.staffPrefsSaveState = 'local-only';
      this.notifyStaffPrefsListeners();
      return;
    }

    const authUid = this.currentUser.uid;
    if (this.lastSyncedStaffPrefsPayload.get(authUid) === serialized) {
      this.staffPrefsSaveState = 'saved';
      this.notifyStaffPrefsListeners();
      return;
    }

    this.staffPrefsSaveState = 'saving';
    this.notifyStaffPrefsListeners();

    if (this.staffPrefsSyncTimer !== null) {
      clearTimeout(this.staffPrefsSyncTimer);
    }

    this.staffPrefsSyncTimer = setTimeout(() => {
      this.staffPrefsSyncTimer = null;
      void this.flushStaffPreferencesToCloud(prefs, serialized);
    }, 1500);
  }

  private async flushStaffPreferencesToCloud(
    prefs: StaffPreferences,
    serializedPayload: string
  ): Promise<void> {
    if (!this.isCloudActive() || this.isBrowserOffline() || !this.currentUser?.uid) {
      this.staffPrefsSaveState = 'local-only';
      this.notifyStaffPrefsListeners();
      return;
    }
    const schoolUid = this.schoolUid();
    const authUid = this.currentUser.uid;
    if (!schoolUid) return;

    if (this.lastSyncedStaffPrefsPayload.get(authUid) === serializedPayload) {
      this.staffPrefsSaveState = 'saved';
      this.notifyStaffPrefsListeners();
      return;
    }

    const path = `schools/${schoolUid}/staffPreferences/${authUid}`;
    const ref = doc(firestoreDb, 'schools', schoolUid, 'staffPreferences', authUid);
    const mutableFields = {
      pinnedQuickLinks: prefs.pinnedQuickLinks.slice(0, 3),
      recentMarkingContext: prefs.recentMarkingContext ?? null,
      recentMarkingHistory: prefs.recentMarkingHistory.slice(0, 3),
      updatedAt: serverTimestamp(),
    };

    try {
      if (this.knownCloudDocPaths.has(path)) {
        try {
          await updateDoc(ref, mutableFields);
          this.lastSyncedStaffPrefsPayload.set(authUid, serializedPayload);
          this.staffPrefsSaveState = 'saved';
          this.setSyncStatus({ lastSyncedAt: new Date().toISOString(), error: null });
          this.notifyStaffPrefsListeners();
          return;
        } catch (updateErr) {
          const code = (updateErr as { code?: string })?.code ?? '';
          if (code !== 'not-found') throw updateErr;
          this.knownCloudDocPaths.delete(path);
        }
      }

      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, mutableFields);
      } else {
        await setDoc(ref, {
          staffId: authUid,
          ownerUid: authUid,
          ...mutableFields,
          createdAt: serverTimestamp(),
        });
      }
      this.knownCloudDocPaths.add(path);
      this.lastSyncedStaffPrefsPayload.set(authUid, serializedPayload);
      this.staffPrefsSaveState = 'saved';
      this.setSyncStatus({ lastSyncedAt: new Date().toISOString(), error: null });
      this.notifyStaffPrefsListeners();
    } catch (error) {
      this.staffPrefsSaveState = 'local-only';
      this.notifyStaffPrefsListeners();
      try {
        handleFirestoreError(error, OperationType.WRITE, path);
      } catch {
        // Never disrupt live teaching workflow
      }
    }
  }

  public savePinnedQuickLinks(
    staffKey: string,
    pinnedQuickLinks: TeacherQuickToolId[],
    isAdmin: boolean
  ): StaffPreferences {
    const effectiveKey = this.resolveEffectiveStaffKey(staffKey);
    const current = this.getStaffPreferences(effectiveKey, isAdmin);
    const cleanPins = sanitisePinnedQuickLinks(pinnedQuickLinks, isAdmin);
    const next: StaffPreferences = {
      ...current,
      staffId: effectiveKey,
      pinnedQuickLinks: cleanPins,
      updatedAt: new Date().toISOString(),
    };
    this.writeLocalStaffPreferences(effectiveKey, isAdmin, next);
    this.scheduleStaffPreferencesCloudSync(next);
    return next;
  }

  public resetPinnedQuickLinks(staffKey: string, isAdmin: boolean): StaffPreferences {
    return this.savePinnedQuickLinks(staffKey, getDefaultPinnedQuickLinks(isAdmin), isAdmin);
  }

  public recordRecentMarkingContext(
    staffKey: string,
    snapshot: Omit<RecentMarkingContext, 'updatedAt'> & { updatedAt?: string },
    isAdmin: boolean
  ): StaffPreferences {
    const effectiveKey = this.resolveEffectiveStaffKey(staffKey);
    const current = this.getStaffPreferences(effectiveKey, isAdmin);
    const incoming: RecentMarkingContext = {
      ...snapshot,
      tabTarget: (snapshot.tabTarget ?? 'heatmap') as RecentMarkingTabTarget,
      updatedAt: snapshot.updatedAt ?? new Date().toISOString(),
    };
    const nextHistory = recordRecentMarkingInHistory(current.recentMarkingHistory, incoming);
    const next: StaffPreferences = {
      ...current,
      staffId: effectiveKey,
      recentMarkingContext: nextHistory[0] ?? null,
      recentMarkingHistory: nextHistory,
      updatedAt: incoming.updatedAt,
    };
    this.writeLocalStaffPreferences(effectiveKey, isAdmin, next);
    this.scheduleStaffPreferencesCloudSync(next);
    return next;
  }
}

export const dataService = new AfLDataService();

const subscribeAfLStore = (listener: () => void) => dataService.subscribe(listener);
const getAfLSnapshot = () => dataService.getSnapshot();

export function useAfLDatabase(): AfLDatabase {
  return useSyncExternalStore(subscribeAfLStore, getAfLSnapshot, getAfLSnapshot);
}

export function useAfLSelector<T>(
  selector: (db: AfLDatabase) => T,
  isEqual: (a: T, b: T) => boolean = Object.is
): T {
  const selectorRef = useRef(selector);
  const isEqualRef = useRef(isEqual);
  selectorRef.current = selector;
  isEqualRef.current = isEqual;

  const cacheRef = useRef<{ hasValue: boolean; db: AfLDatabase | null; value: T }>({
    hasValue: false,
    db: null,
    value: undefined as unknown as T,
  });

  const getSlice = () => {
    const db = dataService.getSnapshot();
    if (cacheRef.current.hasValue && cacheRef.current.db === db) {
      return cacheRef.current.value;
    }
    const nextValue = selectorRef.current(db);
    if (cacheRef.current.hasValue && isEqualRef.current(cacheRef.current.value, nextValue)) {
      cacheRef.current.db = db;
      return cacheRef.current.value;
    }
    cacheRef.current = { hasValue: true, db, value: nextValue };
    return nextValue;
  };

  return useSyncExternalStore(subscribeAfLStore, getSlice, getSlice);
}

export function useCloudSyncStatus(): CloudSyncStatus {
  const [status, setStatus] = useState<CloudSyncStatus>(() => dataService.getCloudSyncStatus());

  useEffect(() => {
    return dataService.subscribeSyncStatus(() => {
      setStatus(dataService.getCloudSyncStatus());
    });
  }, []);

  return status;
}

export function useStaffPreferences(staffKey: string, isAdmin: boolean) {
  const cloudSync = useCloudSyncStatus();
  const [preferences, setPreferences] = useState<StaffPreferences>(() =>
    dataService.getStaffPreferences(staffKey, isAdmin)
  );
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'local-only'>(() =>
    dataService.getStaffPreferencesSaveState()
  );

  useEffect(() => {
    setPreferences(dataService.getStaffPreferences(staffKey, isAdmin));
    setSaveState(dataService.getStaffPreferencesSaveState());
    return dataService.subscribeStaffPreferences(() => {
      setPreferences(dataService.getStaffPreferences(staffKey, isAdmin));
      setSaveState(dataService.getStaffPreferencesSaveState());
    });
  }, [staffKey, isAdmin]);

  useEffect(() => {
    if (!cloudSync.connected) return;
    void dataService.hydrateStaffPreferencesFromCloud(staffKey, isAdmin);
  }, [cloudSync.connected, staffKey, isAdmin]);

  return {
    preferences,
    saveState,
    cloudSync,
    savePinnedQuickLinks: (pins: TeacherQuickToolId[]) =>
      dataService.savePinnedQuickLinks(staffKey, pins, isAdmin),
    resetPinnedQuickLinks: () => dataService.resetPinnedQuickLinks(staffKey, isAdmin),
    recordRecentMarkingContext: (
      snapshot: Omit<RecentMarkingContext, 'updatedAt'> & { updatedAt?: string }
    ) => dataService.recordRecentMarkingContext(staffKey, snapshot, isAdmin),
  };
}
