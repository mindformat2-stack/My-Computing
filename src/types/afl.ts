export type YearGroup = 'Year 3' | 'Year 4' | 'Year 5' | 'Year 6';
export type TermId = 'Term 1' | 'Term 2' | 'Term 3';
export type RagRating = 'red' | 'amber' | 'green';
export type PracticalRubricLevel = 'emerging' | 'secure' | 'mastery';
export type GameType = 'quiz' | 'match' | 'bug' | 'sequence';
export type AidCategory =
  | 'starter-scaffold'
  | 'visual-walkthrough'
  | 'stretch-challenge'
  | 'parent-home-guide';

export interface ClassroomPointAward {
  id: string;
  points: number;
  reason: string;
  lessonId?: string;
  lessonTitle?: string;
  awardedAt: string;
}

export type TeacherRole = 'super_admin' | 'admin' | 'teacher' | 'cover' | 'slt';

export function isAdminRole(role?: TeacherRole): boolean {
  return role === 'super_admin' || role === 'admin';
}

export interface PupilAccessibilityPrefs {
  readingFriendly?: boolean;
  highContrast?: boolean;
  reducedMotion?: boolean;
  arabicGlossary?: boolean;
  calmFocusMode?: boolean;
  readingOverlay?: 'none' | 'cream' | 'soft-blue' | 'soft-mint';
  readingRuler?: boolean;
  extraTimeNoPressure?: boolean;
  speechRate?: 0.8 | 1 | 1.15;
}

export interface PeerKudosStamp {
  id: string;
  stampId: string;
  fromFirstName: string;
  fromClassName: string;
  sentAt: string;
}

export interface PupilEvidenceSnapshot {
  id: string;
  title: string;
  unitId?: string;
  lessonId?: string;
  kind: 'sadu' | 'simulator' | 'badge' | 'note';
  dataUrl?: string;
  summary: string;
  savedAt: string;
}

export interface PupilSupportFlags {
  send?: boolean;
  eal?: boolean;
  greaterDepth?: boolean;
  privateNote?: string;
}

export interface StudentProfile {
  preferredName?: string;
  houseTeam?: string;
  favouriteTopic?: string;
  favouriteTool?: string;
  codingGoal?: string;
  aboutMe?: string;
  avatarDataUrl?: string; // Compact 160x160 compressed square thumbnail (<= 45k chars)
  avatarPresetId?: string;
  profileThemeId?: string;
  textEffectId?: string;
  buttonEffectId?: string;
  frameEffectId?: string;
  seenUnlockIds?: string[];
  classroomPoints?: number;
  classroomPointHistory?: ClassroomPointAward[];
  accessibility?: PupilAccessibilityPrefs;
  saduBannerSvg?: string;
  codeDoctorStamps?: number;
  aiFactCheckerEarned?: boolean;
  cyberSafetyAmbassadorEarned?: boolean;
  binaryLabMastered?: boolean;
  onboardingTourSeen?: boolean;
  unearthedMinerals?: string[];
  kudosReceived?: PeerKudosStamp[];
  kudosSentDates?: string[];
  evidencePortfolio?: PupilEvidenceSnapshot[];
  updatedAt?: string;
}

export interface Student {
  code: string;
  firstName?: string;
  lastName?: string;
  displayName: string; // Full name for Teacher Command Centre & SLT Reports
  className: string;
  yearGroup: YearGroup;
  active: boolean;
  /** Optional MIS / Capita SIMS 7 Admission Number (AdNo) */
  admissionNumber?: string;
  /** Optional Unique Pupil Number (UPN) */
  upn?: string;
  profile?: StudentProfile;
  /** Strictly Teacher-only private SEND / EAL / Greater Depth flags (never shown to pupils) */
  supportFlags?: PupilSupportFlags;
}

export interface WordWallItem {
  term: string;
  definition: string;
}

export interface Unit {
  id: string;
  yearGroup: YearGroup;
  term: string;
  unitNumber?: number; // 1, 2 (Term 1), 3, 4 (Term 2) or 5, 6 (Term 3)
  displayOrder?: number; // Teacher-controlled display sequence within (yearGroup, term)
  strand?: string;
  softwareTool?: string;
  title: string;
  wordWall: WordWallItem[];
  isArchived: boolean;
}

export interface LessonObjective {
  id: string;
  text: string;
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  hint?: string;
  explanation: string;
}

export interface MatchPair {
  id: string;
  left: string;
  right: string;
}

export interface BugQuestion {
  id: string;
  prompt: string;
  codeLines: string[];
  bugLineIndex: number; // 0-based index into codeLines
  reasonOptions: string[];
  correctReasonIndex: number;
  hint?: string;
  explanation: string;
}

export interface SequenceQuestion {
  id: string;
  prompt: string;
  steps: string[]; // Canonical correct top-to-bottom order
  hint?: string;
  explanation: string;
}

export type GameDataItem = QuizQuestion | MatchPair | BugQuestion | SequenceQuestion;

export type VisualPreview =
  | {
      kind: 'logo';
      title: string;
      caption?: string;
      targetSides: number;
      actualAngle: number;
      repeatCount: number;
      stepLength?: number;
    }
  | {
      kind: 'scratch';
      title: string;
      caption?: string;
      blocks: Array<{
        label: string;
        category: 'event' | 'motion' | 'looks' | 'sound' | 'control' | 'variable' | 'sensing';
        indent?: number;
      }>;
    }
  | {
      kind: 'spreadsheet';
      title: string;
      caption?: string;
      columns: string[];
      rows: Array<{ rowNum: number; cells: string[]; highlightCol?: number }>;
      formulaBar?: { cellRef: string; formula: string };
    }
  | {
      kind: 'network';
      title: string;
      caption?: string;
      nodes: Array<{
        id: string;
        label: string;
        role: 'device' | 'switch' | 'router' | 'server' | 'wap';
      }>;
      highlightPacket?: string;
    }
  | {
      kind: 'html';
      title: string;
      caption?: string;
      codeLines: string[];
      renderedHeading: string;
      renderedBody: string;
      linkLabel?: string;
    }
  | {
      kind: 'microbit';
      title: string;
      caption?: string;
      /** 5x5 grid of 0/1 LED states */
      ledMatrix: number[][];
      sensorBadge: string;
      codeSnippet: string[];
    }
  | {
      kind: 'database';
      title: string;
      caption?: string;
      queryLabel: string;
      columns: string[];
      rows: Array<{ cells: string[]; matched?: boolean }>;
    }
  | {
      kind: 'media';
      title: string;
      caption?: string;
      mode: 'storyboard' | 'waveform' | 'vector' | 'cad3d' | 'layout';
      frames: Array<{ label: string; detail: string; badge?: string }>;
    };

export interface ExceedingChallenge {
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface LessonResourceLink {
  id: string;
  title: string;
  url: string;
  kind: 'slides' | 'worksheet' | 'video' | 'interactive' | 'other';
  note?: string;
}

export interface LessonHomePack {
  bigIdea: string;
  stepByStep: string[];
  workedExample: {
    title: string;
    walkthrough: string;
    takeaway: string;
  };
  tryAtHome: {
    title: string;
    instructions: string;
    toolName: string;
    toolUrl?: string;
  };
  quickRescue: Array<{
    problem: string;
    fix: string;
  }>;
  externalResources?: LessonResourceLink[];
}

export interface TeachingAidCard {
  id: string;
  category: AidCategory;
  title: string;
  targetAudience: string;
  summary: string;
  steps: string[];
  printableTip: string;
}

export interface LessonTeachingAids {
  liveDemoScript: string;
  commonMisconceptions: Array<{
    misconception: string;
    quickFix: string;
  }>;
  plenaryQuestion: string;
  assignableCards: TeachingAidCard[];
}

export interface Lesson {
  id: string;
  unitId: string;
  lessonNumber: number;
  title: string;
  learningObjective: string;
  objectives: LessonObjective[];
  gameType: GameType;
  gameData: GameDataItem[];
  visualPreview?: VisualPreview;
  exceedingChallenge: ExceedingChallenge;
  quickTip: string;
  homePack?: LessonHomePack;
  teachingAids?: LessonTeachingAids;
}

export interface AcademicCalendarWeek {
  id: string; // e.g., 'T2-W01'
  term: TermId;
  teachingWeekNumber: number | null; // 1..12 for teaching weeks, null for holiday breaks
  label: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  dateRangeLabel: string;
  isHoliday?: boolean;
  specialEvent?: string;
  isCompressedWeek?: boolean;
  teachingDays?: number;
  pacingGuidance?: string;
}

export type TeacherAwardKind =
  | 'star-of-the-week'
  | 'coding-buddy'
  | 'debugging-hero'
  | 'perseverance-star'
  | 'creative-designer'
  | 'digital-citizen';

export interface TeacherAward {
  id: string;
  studentCode: string;
  className: string;
  yearGroup: YearGroup;
  kind: TeacherAwardKind;
  title: string;
  citation: string;
  awardedBy: string;
  awardedAt: string; // ISO string
}

export type LabSeatingMode = 'differentiated' | 'paired' | 'custom';

export interface ShortTermPlanData {
  subject: string;
  topic: string;
  newtonValue: string;
  britishValue: string;
  qatarIdentityValue: string;
  characterEducationFocus: string;
  starterActivity: string;
  learningObjectiveWalt: string;
  successCriteriaWilf: string;
  mainActivity: string;
  differentiation: string;
  plenary: string;
  criticalThinking: string;
  professionalDevelopmentEvidence: string;
  keyVocabulary: string;
  resources: string;
  evaluationNotes: string;
}

export type ShortTermPlanOverride = Partial<ShortTermPlanData> & {
  updatedAt?: string;
};

export interface DirectMessage {
  id: string;
  studentCode: string; // Strictly 1-to-1 private thread between this student and the teacher
  studentName: string;
  className: string;
  yearGroup: YearGroup;
  sender: 'student' | 'teacher';
  body: string;
  unitId?: string;
  unitTitle?: string;
  lessonId?: string;
  lessonTitle?: string;
  ragSnapshot?: RagRating | null;
  isAutoReply?: boolean;
  suggestedReplyDraft?: string;
  createdAt: string;
  readByTeacher: boolean;
  readByStudent: boolean;
}

export type NotificationKind =
  | 'student-message'
  | 'teacher-reply'
  | 'help-pack'
  | 'award'
  | 'silent-hand'
  | 'safeguarding'
  | 'announcement';

export interface AppNotification {
  id: string;
  audience: 'teacher' | 'student' | 'class' | 'year' | 'all-students';
  targetId?: string; // studentCode, className, or yearGroup
  kind: NotificationKind;
  title: string;
  body: string;
  createdAt: string;
  lessonId?: string;
  studentCode?: string;
  readByIds: string[]; // 'teacher' or studentCode strings
}

export interface LessonReflectionNote {
  id: string; // "${className}::${lessonId}"
  className: string;
  lessonId: string;
  lessonTitle: string;
  note: string;
  labIssue?: string;
  labIssueResolved?: boolean;
  updatedAt: string;
}

export interface StarOfTheWeekRecord {
  id: string;
  weekKey: string;
  weekLabel: string;
  yearGroup: YearGroup;
  studentCode: string;
  studentName: string;
  className: string;
  score: number;
  breakdown: string;
  reason: string;
  awardedAt: string;
}

export interface TermPointsArchive {
  id: string;
  termLabel: string;
  archivedAt: string;
  totalPoints: number;
  topStudents: Array<{
    studentCode: string;
    studentName: string;
    className: string;
    points: number;
  }>;
}

export interface ProjectorExitPoll {
  id: string;
  className: string;
  lessonId: string;
  question: string;
  mode: 'thumbs' | 'abcd';
  options: string[];
  manualCounts: number[];
  studentVotes: Record<string, number>;
  isOpen: boolean;
  createdAt: string;
}

export type BirdRarity = 'normal' | 'rare' | 'super-rare' | 'legendary';

export type BirdBodyShape = 'round' | 'songbird' | 'owl' | 'phoenix' | 'swift';
export type BirdWingStyle = 'feather' | 'crystal' | 'star' | 'leaf' | 'cyber';
export type BirdCrestStyle = 'tuft' | 'crown' | 'halo' | 'antenna' | 'plume';
export type BirdTailStyle = 'fan' | 'ribbon' | 'flame' | 'comet';

export interface MagicalBird {
  id: string;
  name: string;
  speciesTitle: string;
  rarity: BirdRarity;
  bodyShape: BirdBodyShape;
  wingStyle: BirdWingStyle;
  crestStyle: BirdCrestStyle;
  tailStyle: BirdTailStyle;
  paletteId: string;
  coinValue: number;
  gemValue: number;
  hatchedAt: string;
  ecoFact?: string;
}

export interface PupilGameHighScores {
  treasureHunt: number;
  skyDash: number;
  bugBuster: number;
  vaultHeist: number;
  packetPost?: number;
  mazeRunner?: number;
  phishGuard?: number;
  binaryBlitz?: number;
  packetDash?: number;
  pixelRacer?: number;
}

export type AbilityTier = 'foundation' | 'core' | 'stretch';

export interface LessonUnlockProgress {
  guideStudied?: boolean;
  slidesViewed?: boolean;
  objectivesRated?: boolean;
  checkInDone?: boolean;
  checkedGuideSteps?: number[];
  proofOfMakingBuilt?: boolean;
  proofOfMakingTested?: boolean;
  teacherCheckInFlagged?: boolean;
  currentJourneyStep?: number;
  completedJourneySteps?: number[];
  journeyCompletedAt?: string;
}

export interface ActivityRewardLogEntry {
  id: string;
  label: string;
  coins: number;
  gems: number;
  xp: number;
  createdAt: string;
}

export interface PupilGamificationState {
  eggStage: 0 | 1 | 2 | 3 | 4; // 0: Intact, 1: Small Crack, 2: Glowing Cracks, 3: Intense Wobble, 4: Ready to Hatch!
  eggFragments: number; // 3 fragments craft an instant bonus egg ready to hatch
  coins: number;
  gems: number;
  streak: number;
  totalCorrectAnswers: number;
  hatchedBirds: MagicalBird[];
  equippedBirdId: string | null;
  gameHighScores: PupilGameHighScores;
  seenQuestionIds?: string[]; // Bounded last 100 seen question IDs so questions do not repeat
  abilityTier?: AbilityTier; // Adaptive KS2 difficulty level
  recentAccuracyWindow?: boolean[]; // Bounded last 8 answers to adjust difficulty cleanly
  lessonStepsCompleted?: Record<string, LessonUnlockProgress>; // key: lessonId -> unlock progress
  claimedActivityKeys?: string[]; // Bounded deduplication keys for one-time lesson/activity rewards
  claimedPathwayIds?: string[]; // Claimed Reward Pathway milestone IDs
  claimedClassChests?: string[]; // Claimed Class Cooperative Treasure Chest IDs
  claimedSetBonusIds?: string[]; // Claimed Collector Set Bonus IDs
  recentRewards?: ActivityRewardLogEntry[]; // Bounded last 16 earned rewards
  ownedMarketPerks?: string[]; // Purchased perch frames, certificate seals, badges
  equippedPerchFrame?: string | null; // Optional House-Style frame for companion bird
  tradesCompleted?: number; // Fair classmate trades completed in own class
  activityXpBonus?: number; // Stored XP earned across reflections, polls, pathway claims, mini-games & trades
  integrityHash?: string; // Anti-cheat salted integrity signature preventing DevTools/localStorage tampering
  dailyRewardDate?: string; // YYYY-MM-DD for anti-script daily reward quota
  dailyRewardCount?: number; // Repeatable rewards earned today
  lastRewardAtMs?: number; // Timestamp of last reward grant (anti-replay cooldown)
  tamperResetCount?: number; // Count of blocked client-side tamper attempts
  updatedAt: string;
}

export interface BirdTradeOffer {
  code: string; // 4-digit class-only trade code
  fromStudentCode: string;
  fromStudentFirstName: string;
  className: string;
  bird: MagicalBird;
  wantedRarity?: BirdRarity | 'any';
  note?: string;
  status: 'open' | 'completed' | 'cancelled';
  createdAt: string;
}

export interface TeacherPlatformControls {
  allowGames: boolean;
  requireLessonBeforeGames: boolean;
  allowMagicalEgg: boolean;
  allowBirdTrading: boolean;
  allowMarketShop: boolean;
  allowStudentMessages: boolean;
  allowPrintingCertificates: boolean;
  allowPastLearning: boolean;
  allowWordWallAndTools: boolean;
  allowAbilityTierSwitch: boolean;
  lockedAbilityTier: 'auto' | AbilityTier;
  /** null or undefined = show all resources; 0 = hide extra resources; 1..20 = cap visible resources per section */
  maxPupilResources?: number | null;
  /** School-mode live lesson step pacing; Home Mode is always self-paced */
  guidedStepPacing?: 'self-paced' | 'step-1' | 'step-2' | 'step-3' | 'step-4' | 'step-5' | 'all-unlocked';
  /** Require pupils to complete each sequenced learning screen before advancing */
  requireStepOrder?: boolean;
  /** Enable Arabic vocabulary help by default for EAL pupils */
  showArabicSupportDefault?: boolean;
  /** Lab quiet mode: automatically mutes student sound effects */
  quietModeEnabled?: boolean;
  /** Progressive 1-by-1 arcade unlock (2 active initially, remaining 4 unlock with practice) */
  progressiveGameUnlock?: boolean;
  /** Prevent students from opening 2+ student codes on one device or sharing active codes */
  preventCodeSharing?: boolean;
  /** Same-device lock duration mode: 'auto' uses 45 min Normal / 30 min Ramadan timetable */
  deviceLockMode?: 'auto' | '30' | '45' | '60' | 'until_unlock' | 'off';
  /** Teacher-toggleable PRIMM Predict-Before-Run gate inside coding sandboxes */
  requirePredictBeforeRun?: boolean;
  classOverrides?: Record<
    string,
    Partial<Omit<TeacherPlatformControls, 'classOverrides'>>
  >;
}

export interface ForcedLessonAssignment {
  lessonId: string;
  unitId: string;
  lockedToLesson: boolean;
  teacherNote?: string;
  setAt: string;
}

export type PlatformActivityCategory =
  | 'lesson'
  | 'game'
  | 'birds'
  | 'market'
  | 'certificate'
  | 'teacher'
  | 'auth';

export interface PlatformActivityLogEntry {
  id: string;
  timestamp: string;
  actorRole: 'student' | 'teacher';
  actorName: string;
  actorCode?: string;
  className?: string;
  yearGroup?: YearGroup;
  category: PlatformActivityCategory;
  action: string;
  detail?: string;
}

export interface UnitBirdScarcityConfig {
  maxSuperRarePerClassPerUnit: number;
  maxLegendaryPerClassPerUnit: number;
  superRareClaimedByUnitClass: Record<string, string[]>; // key: `${unitId}::${className}` -> studentCodes
  legendaryClaimedByUnitClass: Record<string, string[]>; // key: `${unitId}::${className}` -> studentCodes
  grantedSparksByUnitClass: Record<
    string,
    Record<string, 'super-rare' | 'legendary'>
  >; // key: `${unitId}::${className}` -> { [studentCode]: tier }
}

export type VirtualPushActivityKind =
  | 'simulator'
  | 'slides'
  | 'guide'
  | 'checkin'
  | 'studio'
  | 'visual-aid';

export interface VirtualLivePoll {
  id: string;
  question: string;
  options: string[];
  correctIndex?: number | null;
  pushedAt: string;
  closed?: boolean;
  responses: Record<
    string,
    { optionIndex: number; answeredAt: string; displayName: string }
  >;
}

export interface VirtualPushedActivity {
  id: string;
  kind: VirtualPushActivityKind;
  title: string;
  instruction: string;
  unitId?: string;
  lessonId?: string;
  visualAidId?: string;
  pushedAt: string;
}

export interface VirtualPupilStatus {
  studentCode: string;
  displayName: string;
  className: string;
  status: 'ready' | 'working' | 'needs-hint';
  updatedAt: string;
}

export interface LiveInkStroke {
  id: string;
  color: string;
  width: number;
  isHighlighter?: boolean;
  points: Array<{ x: number; y: number }>;
}

export interface VirtualClassroomSession {
  active: boolean;
  sessionId: string;
  title: string;
  targetScope: 'all' | 'year' | 'class';
  targetYearGroup?: YearGroup;
  targetClassName?: string;
  meetingUrl?: string;
  whiteboardNote: string;
  whiteboardChecklist: string[];
  whiteboardInkStrokes?: LiveInkStroke[];
  pushedActivity?: VirtualPushedActivity | null;
  livePoll?: VirtualLivePoll | null;
  pupilStatuses: Record<string, VirtualPupilStatus>;
  startedAt?: string;
  updatedAt: string;
}

export interface LabPcFault {
  pcNumber: number;
  issue: string;
  reportedAt: string;
  notes?: string;
}

export interface CustomTeacherQuestion {
  id: string;
  lessonId: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  bloomLevel: 'Remember' | 'Understand' | 'Apply' | 'Analyse' | 'Create';
  misconceptionTag?: string;
  active: boolean;
  createdAt: string;
}

export type SchoolHouseId = 'Bell' | 'Wright' | 'Edison' | 'Curie';

export interface ClassPointAward {
  id: string;
  className: string;
  points: number;
  reason: string;
  awardedBy: string;
  lessonId?: string;
  lessonTitle?: string;
  awardedAt: string;
}

export interface LivePlenaryRace {
  id: string;
  title: string;
  active: boolean;
  startedAt: string;
  targetScope?: 'all' | 'year' | 'class';
  targetYearGroup?: YearGroup;
  targetClassName?: string;
  questionTimeLimitSec?: number;
  currentQuestionIdx: number;
  questions: Array<{ prompt: string; options: string[]; correctIndex: number }>;
  houseScores: Record<SchoolHouseId, number>;
  answeredByStudent: Record<string, { score: number; house: SchoolHouseId }>;
}

export type BehaviourLevel = 'exemplary' | 'good' | 'reminder' | 'concern';

export interface BehaviourRecord {
  id: string;
  studentCode: string;
  studentName: string;
  className: string;
  yearGroup: YearGroup;
  level: BehaviourLevel;
  category: string;
  comment: string;
  lessonId?: string;
  lessonTitle?: string;
  term?: TermId;
  recordedAt: string;
  recordedBy: string;
  parentNotifiedAt?: string;
  parentChannel?: 'outlook' | 'classdojo';
}

export interface LessonFeedbackEntry {
  id: string;
  studentCode: string;
  studentName: string;
  className: string;
  unitId: string;
  lessonId: string;
  lessonTitle: string;
  www: string; // What Went Well
  ebi: string; // Even Better If
  createdAt: string;
  createdBy: string;
  acknowledgedByPupilAt?: string;
  pupilResponseNote?: string;
  pupilImprovedAt?: string;
}

export interface AdaptiveRagPack {
  id: string; // `rag_${studentCode}_${lessonId}`
  studentCode: string;
  unitId: string;
  lessonId: string;
  rag: RagRating;
  explanation: string;
  activityTitle: string;
  activitySteps: string[];
  recommendedAction: 'simulator' | 'wordwall' | 'studio';
  createdAt: string;
  completedByPupil?: boolean;
  completedAt?: string;
}

export interface BugJournalEntry {
  id: string;
  studentCode: string;
  className?: string;
  unitId: string;
  lessonId: string;
  lessonTitle: string;
  questionPrompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  missedAt: string;
  fixedAt?: string;
}

export interface StarterWarmupRecord {
  lastDate: string; // YYYY-MM-DD
  streak: number;
  totalCompleted: number;
}

export interface PupilWorkSubmission {
  id: string;
  studentCode: string;
  studentName: string;
  className: string;
  yearGroup: YearGroup;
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
  submittedAt: string;
  verifiedByTeacher?: boolean;
  teacherStarAwarded?: boolean;
  teacherFeedbackSent?: boolean;
}

export interface LabObservationEntry {
  id: string;
  studentCode: string;
  studentName: string;
  className: string;
  pcNumber?: number;
  tag: string;
  note: string;
  recordedAt: string;
  recordedBy: string;
}

export type SafeguardingSeverity = 'none' | 'pii_redacted' | 'tier1_redirect' | 'tier2_dsl_urgent';

export interface SafeguardingAlert {
  id: string;
  studentCode: string;
  studentName: string;
  className: string;
  source: 'message' | 'reflection' | 'ai-coach' | 'submission' | 'bug-journal' | 'pupil-worry';
  severity: Exclude<SafeguardingSeverity, 'none'>;
  reasons: string[];
  redactedExcerpt: string;
  createdAt: string;
  reviewedByDslAt?: string;
  dslNote?: string;
}

export interface WeeklyBossQuest {
  id: string;
  gameId: string;
  gameLabel: string;
  title: string;
  targetScore: number;
  houseBonusPoints: number;
  yearGroup?: YearGroup | 'All';
  active: boolean;
  createdAt: string;
}

export type SchoolWeekday = 'Sun' | 'Mon' | 'Tue' | 'Wed' | 'Thu';

export interface StaffAccount {
  id: string; // Firebase UID or stable staff id
  uid?: string;
  email: string;
  displayName: string;
  role: TeacherRole;
  assignedClasses: string[]; // Empty for super_admin / admin = all classes
  assignedYearGroups: YearGroup[];
  quickPin?: string; // Optional 4-6 digit lab quick PIN (never persisted to localStorage or Firestore)
  hasQuickPin?: boolean; // Safe boolean indicator that a server-hashed quick PIN is configured
  active: boolean;
  isPrimarySuperAdmin?: boolean;
  createdBy: string;
  createdAt: string;
  lastLoginAt?: string;
}

export interface TimetablePeriod {
  id: string;
  label: string; // e.g., "Period 1", "Morning Break", "Period 4"
  kind: 'lesson' | 'break' | 'assembly' | 'registration';
  startTime: string; // "HH:MM" 24-hour Qatar local time
  endTime: string; // "HH:MM"
  order: number;
}

export interface TimetableSlot {
  day: SchoolWeekday;
  periodId: string;
  className: string;
  room?: string;
  note?: string;
}

export type WeatherBreakMode =
  | 'both-inside'
  | 'first-outside-second-inside'
  | 'both-outside';

export type AfterSchoolDutyLocation = 'none' | 'villa-1-gate' | 'villa-3-gate';

export type AfterSchoolClubRoom = 'computer-lab' | 'science-lab';

export interface DailyBreakDuty {
  break1Zone?: number | null; // 1..7 when outdoor, null = No Duty
  break2Zone?: number | null; // 1..7 when outdoor, null = No Duty
  break1IndoorArea?: string; // e.g., "Classroom", "Main Hall", "No Duty"
  break2IndoorArea?: string;
}

export interface DailyAfterSchoolDuty {
  location: AfterSchoolDutyLocation;
  note?: string;
}

export interface AfterSchoolClubConfig {
  enabled: boolean;
  day: SchoolWeekday;
  room: AfterSchoolClubRoom;
  clubName?: string;
  startTime?: string; // default "13:40"
  endTime?: string; // default "14:20"
  note?: string;
}

export interface SchoolBellSchedule {
  normalPeriods: TimetablePeriod[];
  ramadanPeriods: TimetablePeriod[];
  forceRamadanMode: boolean;
  ramadanStartDate?: string; // YYYY-MM-DD
  ramadanEndDate?: string; // YYYY-MM-DD
  timezone: 'Asia/Qatar';
  /** Admin-forced school-wide weather break mode */
  weatherBreakMode?: WeatherBreakMode;
  /** Optional single-day Qatar weather override (auto-expires next day) */
  todayWeatherOverride?: { dateIso: string; mode: WeatherBreakMode } | null;
  /** When true, only Admins can modify Break Duty / Gate Duty / Club allocations */
  lockDutyAllocationByAdmin?: boolean;
  /** Optional custom labels for the 7 outdoor school zones (keys 1..7) */
  outdoorZoneLabels?: Record<number, string>;
  /** Customizable indoor duty locations shown when a break is indoor */
  indoorDutyAreas?: string[];
  /** Default daily After-School Duty window (13:30–13:45) */
  afterSchoolDutyWindow?: { startTime: string; endTime: string };
  /** Default weekly After-School Club window (13:40–14:20) */
  afterSchoolClubWindow?: { startTime: string; endTime: string };
  /** Whether to pause After-School Duty & Club automatically when Ramadan timings are active */
  pauseAfterSchoolInRamadan?: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

export interface TeacherTimetable {
  teacherId: string;
  slots: TimetableSlot[];
  showLiveTimer: boolean;
  breakDuties?: Partial<Record<SchoolWeekday, DailyBreakDuty>>;
  afterSchoolDuties?: Partial<Record<SchoolWeekday, DailyAfterSchoolDuty>>;
  afterSchoolClub?: AfterSchoolClubConfig;
  updatedAt?: string;
}

export interface AcademicCalendarOverride {
  weekId: string;
  label?: string;
  startDate?: string;
  endDate?: string;
  dateRangeLabel?: string;
  isHoliday?: boolean;
  specialEvent?: string;
}

export type ExamQuestionSection =
  | 'mcq'
  | 'matching'
  | 'fill-blank'
  | 'short-answer'
  | 'sequence'
  | 'trace-debug'
  | 'scenario';

export interface ExamQuestionTypesSelection {
  mcq: boolean;
  matching: boolean;
  fillBlank: boolean;
  shortAnswer: boolean;
  sequence: boolean;
  debugging: boolean;
  scenario: boolean;
}

export interface ExamQuestion {
  id: string;
  section: ExamQuestionSection;
  prompt: string;
  options?: string[];
  correctIndex?: number;
  matchingPairs?: Array<{ left: string; right: string }>;
  sequenceItems?: string[];
  modelAnswer: string;
  acceptedVariants?: string[];
  misconceptionNote?: string;
  marks: number;
  topicTag: string;
  bloomLevel: 'Remember' | 'Understand' | 'Apply' | 'Analyse';
  codeSnippet?: string;
}

export interface UploadedSchoolTemplate {
  kind: 'exam-paper' | 'mark-scheme';
  fileName: string;
  fileFormat: 'html' | 'docx' | 'pdf' | 'txt';
  schoolHeaderTitle: string;
  departmentLabel: string;
  academicYearLabel: string;
  candidateFields: string[];
  instructions: string[];
  footerText: string;
  accentColorHex: string;
  customHtmlTemplate?: string;
  extractedPreviewLines?: string[];
  uploadedBy: string;
  uploadedAt: string;
}

export type OutOfHoursAccessMode = 'independent-only' | 'full-lesson-pack';
export type ClassOutOfHoursOverride = 'inherit' | OutOfHoursAccessMode;

export interface HomeModeSettings {
  autoAfterSchoolHours: boolean;
  forceHomeMode: boolean;
  requireESafetyPledge: boolean;
  pauseSocialTradingAtHome: boolean;
  showParentTipCard: boolean;
  /** Global out-of-school-hours policy: focused Independent Work only vs Full Lesson Pack */
  outOfHoursMode?: OutOfHoursAccessMode;
  /** Optional per-class override for out-of-school-hours access */
  classOutOfHoursOverrides?: Record<string, ClassOutOfHoursOverride>;
}

export interface PushedFocusSignal {
  mode: 'eyes-front' | 'quiet-coding' | 'save-logoff' | 'wrap-up' | 'stretch-break';
  className?: string; // undefined = all active classes
  pushedAt: string;
  /** Auto-clear ISO timestamp synced to the active period end so signals never linger at home */
  expiresAt?: string;
  /** Explicit teacher opt-in required to show focus banner during Home Mode / outside school hours */
  allowAtHome?: boolean;
}

export type TeacherLayoutMode = 'studio-sidebar' | 'classic';
export type StudentLayoutMode = 'mission-control' | 'classic';
export type PlatformDesignTheme = 'modern' | 'classic';

export interface UiLayoutSettings {
  teacherLayout: TeacherLayoutMode;
  studentLayout: StudentLayoutMode;
  sidebarCollapsed?: boolean;
  quickRailOpen?: boolean;
  /** Global platform design switcher: 'modern' (New 2026 Bento Glass) vs 'classic' (preserved original) */
  designTheme?: PlatformDesignTheme;
  /** Optional independent Student Portal design override */
  studentDesignTheme?: 'inherit' | PlatformDesignTheme;
  /** Optional independent Teacher Portal design override */
  teacherDesignTheme?: 'inherit' | PlatformDesignTheme;
}

export interface UnitBaselineCheckRecord {
  id: string;
  studentCode: string;
  unitId: string;
  preScorePct: number;
  preCorrect: number;
  preTotal: number;
  completedAt: string;
}

export type PupilActivityEventType =
  | 'login'
  | 'esafety-pledge'
  | 'lesson-view'
  | 'slides-view'
  | 'simulator-use'
  | 'quiz-complete'
  | 'game-complete'
  | 'independent-task'
  | 'external-link';

export interface PupilActivityLogEntry {
  id: string;
  studentCode: string;
  studentName: string;
  className: string;
  yearGroup: YearGroup;
  mode: 'school' | 'home';
  activityType: PupilActivityEventType;
  detail: string;
  unitId?: string;
  lessonId?: string;
  eSafetyConfirmed?: boolean;
  timestamp: string;
  qatarTimeLabel: string;
}

export interface AgentActionLogEntry {
  id: string;
  requestedBy: string;
  prompt: string;
  actionType: string;
  summary: string;
  status: 'executed' | 'dismissed' | 'analysis';
  affectedCount?: number;
  executedAt: string;
}

export interface PracticalRubricCriterion {
  id: string;
  criterion: string;
  maxMarks: number;
  emerging: string;
  expected: string;
  greaterDepth: string;
}

export interface SavedExamPaper {
  id: string;
  title: string;
  examType: 'theoretical' | 'practical' | 'combined';
  scope: 'unit' | 'term' | 'year';
  yearGroup: YearGroup;
  term?: TermId;
  unitIds: string[];
  tier: 'foundation' | 'core' | 'stretch' | 'mixed';
  durationMinutes: number;
  totalMarks: number;
  theoreticalQuestions: ExamQuestion[];
  practicalBrief?: {
    scenarioTitle: string;
    softwareTool: string;
    instructions: string[];
    checklist: string[];
    extensionChallenge: string;
    rubric: PracticalRubricCriterion[];
    totalPracticalMarks: number;
  };
  createdBy: string;
  createdAt: string;
  driveWebViewLink?: string;
}

export interface ActionPlanMilestone {
  id: string;
  title: string;
  dueDate: string;
  done: boolean;
  completedAt?: string;
}

export interface ActionPlanEvidence {
  id: string;
  date: string;
  author: string;
  note: string;
}

export interface ActionPlanEvaluation {
  finalKpiValue: number;
  impactRating: 'Outstanding' | 'Good' | 'Developing' | 'Needs Focus';
  reflection: string;
  nextSteps: string;
  evaluatedBy: string;
  evaluatedAt: string;
}

export interface ActionPlanItem {
  id: string;
  title: string;
  scope: 'unit' | 'term' | 'year';
  yearGroup: YearGroup | 'All KS2';
  linkedKpiKey: string;
  linkedKpiLabel: string;
  baselineKpiValue: number;
  targetKpiValue: number;
  unitSuffix: '%' | '/25' | 'pts';
  ownerName: string;
  ownerId?: string;
  /** UK Ofsted / BSO School Development Plan (SDP) alignment */
  sdpPriority?: string;
  ofstedArea?:
    | 'Quality of Education (Intent)'
    | 'Quality of Education (Implementation)'
    | 'Quality of Education (Impact)'
    | 'Behaviour & Attitudes'
    | 'Personal Development & E-Safety'
    | 'Leadership & Management';
  startingPointEvidence?: string;
  monitoringMethods?: Array<
    'Lesson Observation' | 'Work Scrutiny' | 'Pupil Voice' | 'AfL Data Review' | 'Book/Portfolio Look' | 'Parent Feedback'
  >;
  cpdAndBudget?: string;
  halfTermReview1?: string;
  halfTermReview2?: string;
  sltSignOff?: string;
  successCriteria: string;
  resourcesRequired: string;
  startDate: string;
  targetDate: string;
  status: 'planned' | 'in-progress' | 'on-track' | 'at-risk' | 'completed';
  milestones: ActionPlanMilestone[];
  evidenceLog: ActionPlanEvidence[];
  evaluation?: ActionPlanEvaluation;
  createdAt: string;
  updatedAt: string;
}

export type PlanLevel = 'ltp' | 'mtp' | 'stp' | 'resource';

export interface LongTermPlanUnitOverride {
  unitId: string;
  overview?: string;
  keyObjectives?: string;
  assessmentFocus?: string;
  crossCurricular?: string;
  weeksAllocated?: number;
  updatedAt?: string;
}

export interface LongTermPlanConfig {
  academicYearLabel: string;
  curriculumIntent: string;
  implementationSummary: string;
  impactSummary: string;
  termFocusNotes: Record<TermId, string>;
  unitOverrides: Record<string, LongTermPlanUnitOverride>;
  updatedAt?: string;
  updatedBy?: string;
}

export interface MediumTermPlanOverride {
  unitId: string;
  unitOverview?: string;
  ncObjectives?: string;
  priorLearning?: string;
  nextSteps?: string;
  assessmentCriteria?: string;
  differentiationStrategy?: string;
  crossCurricularLinks?: string;
  keyResourcesNote?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface DriveSavedFileRecord {
  id: string;
  fileName: string;
  category:
    | 'ltp'
    | 'mtp'
    | 'exam'
    | 'kpi'
    | 'action-plan'
    | 'lesson-plan'
    | 'export'
    | 'certificate'
    | 'activity-log'
    | 'backup'
    | 'template';
  driveTarget: 'school' | 'personal' | 'both' | 'local';
  schoolDriveLink?: string;
  personalDriveLink?: string;
  savedAt: string;
  savedBy: string;
}

export interface SchoolExtraResourceLink {
  id: string;
  title: string;
  url: string;
  category:
    | 'slides'
    | 'worksheet'
    | 'video'
    | 'audio'
    | 'image'
    | 'code'
    | 'document'
    | 'interactive'
    | 'extension'
    | 'plan'
    | 'other';
  planLevel?: PlanLevel;
  scope: 'school' | 'year' | 'term' | 'unit' | 'lesson';
  yearGroup?: YearGroup | 'All KS2';
  term?: TermId | 'All Terms';
  unitId?: string;
  lessonId?: string;
  note?: string;
  uploadedFileName?: string;
  uploadedMimeType?: string;
  uploadedSizeBytes?: number;
  storageBackend?: 'drive' | 'server' | 'link';
  driveFileId?: string;
  serverFileId?: string;
  extractedSummary?: string;
  integrateIntoPlans?: boolean;
  visibleToPupils: boolean;
  createdBy: string;
  createdAt: string;
}

export interface ClassHandoverNote {
  className: string;
  lastStoppedAt: string;
  followUpPupils: string;
  labHardwareNotes: string;
  updatedBy: string;
  updatedAt: string;
}

export interface HomeworkSubmissionRecord {
  studentCode: string;
  studentName: string;
  submittedAt: string;
  note?: string;
  attachmentUrl?: string;
  snapshotDataUrl?: string;
  status: 'submitted' | 'late' | 'verified';
  teacherFeedback?: string;
}

export interface HomeworkAssignment {
  id: string;
  title: string;
  instructions: string;
  className: string;
  yearGroup: YearGroup;
  unitId?: string;
  lessonId?: string;
  dueAt: string; // ISO datetime string
  createdAt: string;
  createdBy: string;
  submissions: Record<string, HomeworkSubmissionRecord>; // key: studentCode
}

export interface OnlineExamQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
  pillar?: 'CS' | 'IT' | 'DL';
}

export interface OnlineExamConfig {
  id: string;
  title: string;
  examKind: 'baseline' | 'end-of-unit';
  yearGroup: YearGroup;
  className?: string; // undefined = all classes in yearGroup
  term: TermId;
  unitId: string;
  timeLimitMinutes: number;
  questions: OnlineExamQuestion[];
  publishedAt: string;
  publishedBy: string;
  active: boolean;
}

export interface OnlineExamAttempt {
  id: string;
  examId: string;
  examTitle: string;
  examKind: 'baseline' | 'end-of-unit';
  studentCode: string;
  studentName: string;
  className: string;
  yearGroup: YearGroup;
  unitId: string;
  term: TermId;
  score: number;
  maxScore: number;
  scorePct: number;
  termMarkOutOf25: number;
  answers: Record<string, number>;
  startedAt: string;
  submittedAt: string;
}

export interface ParentReadReceipt {
  id: string;
  studentCode: string;
  term: TermId;
  acknowledgedAt: string;
  parentName?: string;
  parentNote?: string;
  language: 'en' | 'ar';
}

export type ShowcaseStampId =
  | 'clever-loop'
  | 'clear-design'
  | 'great-debugging'
  | 'creative-spark';

export interface ClassShowcaseItem {
  id: string;
  submissionId?: string;
  studentCode: string;
  displayLabel: string; // Either first name or "Anonymous Star Coder"
  anonymous: boolean;
  className: string;
  yearGroup: YearGroup;
  unitId: string;
  lessonId: string;
  title: string;
  toolName: string;
  reflection: string;
  snapshotDataUrl?: string;
  publishedAt: string;
  publishedBy: string;
  stamps: Record<ShowcaseStampId, string[]>; // array of studentCodes who tapped each stamp
}

export interface LongitudinalCohortMetrics {
  yearGroup: YearGroup;
  pupilCount: number;
  expectedPlusPct: number;
  greaterDepthPct: number;
  csGreenPct: number;
  itGreenPct: number;
  dlGreenPct: number;
  meanQuizPct: number;
}

export interface LongitudinalPupilRecord {
  academicYear: string;
  yearGroup: YearGroup;
  className: string;
  expectedBand: 'Working Towards' | 'Expected' | 'Greater Depth' | 'Unassessed';
  greenPct: number;
  quizPct: number;
  termAverageOutOf25: number | null;
}

export interface LongitudinalYearSnapshot {
  academicYear: string; // e.g. '2026-2027'
  capturedAt: string;
  cohorts: LongitudinalCohortMetrics[];
  pupilHistory: Record<string, LongitudinalPupilRecord>; // key: studentCode
}

export type RecycleBinItemType = 'lesson' | 'resource' | 'student' | 'homework' | 'showcase';

export interface RecycleBinEntry {
  id: string;
  itemType: RecycleBinItemType;
  label: string;
  subtitle?: string;
  deletedAt: string;
  expiresAt: string; // deletedAt + 30 days
  deletedBy: string;
  payload: unknown;
}

export interface CatchUpCompletion {
  key: string; // `${studentCode}::${lessonId}`
  studentCode: string;
  lessonId: string;
  completedAt: string;
}

export interface ParentNotice {
  id: string;
  titleEn: string;
  titleAr?: string;
  bodyEn: string;
  bodyAr?: string;
  audience: 'ALL' | YearGroup | string; // 'ALL', 'Year 3'..'Year 6', or className e.g. '4E'
  category: 'announcement' | 'assessment' | 'esafety' | 'celebration';
  pinned?: boolean;
  publishedAt: string;
  publishedBy: string;
}

export interface ESafetyPledgeRecord {
  id: string; // `${studentCode}_${academicYear}`
  studentCode: string;
  studentName: string;
  className: string;
  yearGroup: YearGroup;
  academicYear: string;
  signedName: string;
  quizScore: number;
  quizTotal: number;
  signedAt: string;
}

export type SubjectLeaderQaType = 'learning-walk' | 'work-scrutiny' | 'pupil-voice';

export interface SubjectLeaderQaRecord {
  id: string;
  qaType: SubjectLeaderQaType;
  date: string; // YYYY-MM-DD
  yearGroup: YearGroup;
  className: string;
  strand: 'CS' | 'IT' | 'DL' | 'All';
  observerName: string;
  focusTitle: string;
  strengths: string;
  developmentArea: string;
  pupilQuote?: string;
  rating: 'Exemplary' | 'Strong' | 'Developing' | 'Priority Support';
  followUpStatus: 'open' | 'in-action-plan' | 'resolved';
  linkedActionPlanId?: string;
  createdAt: string;
}

export interface VoiceNoteEntry {
  id: string;
  studentCode: string;
  className: string;
  lessonId?: string;
  authorRole: 'teacher' | 'pupil';
  authorName: string;
  label: string;
  mimeType: string;
  durationSec: number;
  audioDataUrl: string; // Strict <= 320 KB data:audio/...;base64,...
  driveUrl?: string;
  driveFileId?: string;
  driveFolderName?: string;
  createdAt: string;
}

export interface LiveQuizArenaQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
}

export type LiveQuizArenaPhase = 'lobby' | 'question' | 'reveal' | 'podium';

export interface LiveQuizArenaLeaderboardEntry {
  studentCode: string;
  studentName: string;
  className: string;
  score: number;
  correctCount: number;
}

export interface LiveQuizArenaState {
  arenaId: string;
  title: string;
  targetScope: string; // 'ALL', YearGroup, or className
  hostName: string;
  phase: LiveQuizArenaPhase;
  questionIndex: number;
  totalQuestions: number;
  currentQuestion: {
    id: string;
    prompt: string;
    options: string[];
    correctIndex?: number; // Only exposed during 'reveal' or 'podium'
    explanation?: string;
  } | null;
  optionCounts: number[];
  answeredCount: number;
  answeredStudentCodes: string[];
  leaderboard: LiveQuizArenaLeaderboardEntry[];
  startedAt: string;
  updatedAt: string;
}

export type SendSupportCategory =
  | 'SEND Support'
  | 'EHCP'
  | 'EAL Stage A-B'
  | 'EAL Stage C-E'
  | 'Visual / Hearing'
  | 'Motor / Physical'
  | 'More Able Extension';

export type SendStrategyKey =
  | 'dyslexia-overlay'
  | 'front-row-seat'
  | 'bilingual-vocab'
  | 'chunked-steps'
  | 'extra-time'
  | 'ta-checkin'
  | 'larger-font'
  | 'quiet-headphones'
  | 'pair-buddy';

export interface SendProvisionPassport {
  studentCode: string;
  category: SendSupportCategory;
  strategies: SendStrategyKey[];
  preferredPcRow?: 'front' | 'any' | 'quiet-corner';
  readingOverlay?: 'none' | 'cream' | 'soft-blue' | 'soft-mint';
  keyAdjustmentNote: string;
  reviewedAt: string;
  updatedBy: string;
}

export type TypingTierId = 'y3-homerow' | 'y4-vocab' | 'y5-sentences' | 'y6-python';

export interface PupilTypingProgress {
  studentCode: string;
  bestWpm: number;
  bestAccuracyPct: number;
  totalSessions: number;
  completedDrillIds: string[];
  bestByTier: Partial<
    Record<TypingTierId, { wpm: number; accuracyPct: number; completedAt: string }>
  >;
  updatedAt: string;
}

export type ItTicketStatus = 'open' | 'in-progress' | 'resolved';
export type ItTicketPriority = 'low' | 'medium' | 'urgent';
export type LabAssetCategory =
  | 'Lab PC'
  | 'Headset'
  | 'micro:bit'
  | 'Tablet / iPad'
  | 'Projector / Board'
  | 'Network / Wi-Fi';

export interface ItHelpdeskTicket {
  id: string;
  assetTag: string;
  pcNumber?: number;
  category: LabAssetCategory;
  issue: string;
  priority: ItTicketPriority;
  status: ItTicketStatus;
  reportedBy: string;
  reportedAt: string;
  notes?: string;
  resolutionNote?: string;
  resolvedAt?: string;
}

export type LabAssetCondition = 'operational' | 'faulty' | 'in-repair' | 'retired';

export interface LabAssetItem {
  id: string;
  assetTag: string;
  name: string;
  category: LabAssetCategory;
  quantity: number;
  location: string;
  condition: LabAssetCondition;
  lastCheckedAt: string;
  notes?: string;
}

export interface RolloverAuditRecord {
  id: string;
  fromAcademicYear: string;
  toAcademicYear: string;
  executedAt: string;
  executedBy: string;
  archivedYear6Count: number;
  promotedCount: number;
  classesMapped: Record<string, string>;
  resetESafetyLicenses: boolean;
  clearedSeatingPlans: boolean;
  resetActiveTermToTerm1: boolean;
  resetShowcaseWall: boolean;
}

export interface GovernorBriefingRecord {
  id: string;
  academicYear: string;
  term: TermId;
  principalCommentary: string;
  subjectLeaderCommentary: string;
  preparedBy: string;
  updatedAt: string;
}

export interface ShowcasePeerCritique {
  id: string;
  showcaseItemId: string;
  fromStudentCode: string;
  fromFirstName: string;
  fromClassName: string;
  star1StemId: string;
  star2StemId: string;
  wishStemId?: string;
  createdAt: string;
}

export type UkcisStrandId =
  | 'self-image'
  | 'online-relationships'
  | 'online-reputation'
  | 'online-bullying'
  | 'managing-info'
  | 'health-wellbeing'
  | 'privacy-security'
  | 'copyright-ownership';

export type UkcisCoverageStatus = 'not-started' | 'planned' | 'taught' | 'evidenced';

export interface UkcisStrandRecord {
  id: string; // `${yearGroup}::${strandId}`
  yearGroup: YearGroup;
  strandId: UkcisStrandId;
  status: UkcisCoverageStatus;
  baselineConfidencePct?: number; // 0..100 class check-in before teaching
  endpointConfidencePct?: number; // 0..100 class check-in after teaching
  linkedUnitTitle?: string;
  evidenceNote?: string;
  updatedBy: string;
  updatedAt: string;
}

export type StaffConfidenceArea =
  | 'programming'
  | 'physical-computing'
  | 'online-safety'
  | 'data-handling'
  | 'ai-literacy';

export interface StaffCpdRecord {
  id: string;
  kind: 'cpd' | 'confidence';
  staffName: string;
  roleLabel?: string;
  // CPD fields (when kind === 'cpd')
  courseTitle?: string;
  provider?: string;
  completedDate?: string;
  hours?: number;
  category?: StaffConfidenceArea | 'leadership-inspection';
  impactNote?: string;
  // Confidence audit fields (when kind === 'confidence')
  ratings?: Partial<Record<StaffConfidenceArea, 1 | 2 | 3 | 4 | 5>>;
  supportRequest?: string;
  updatedAt: string;
}

export type EdTechApprovalStatus = 'approved' | 'trial' | 'restricted' | 'review-due';

export interface EdTechGovernanceEntry {
  id: string;
  toolName: string;
  vendor: string;
  category: 'coding' | 'productivity' | 'ai-tool' | 'assessment' | 'hardware' | 'safeguarding';
  status: EdTechApprovalStatus;
  ageRating: string;
  dataProcessingNote: string;
  gdprDpiaCompleted: boolean;
  aiUsesPupilData: boolean;
  nextReviewDate: string;
  approvedBy: string;
  updatedAt: string;
}

export interface DigitalLeaderRecord {
  id: string;
  kind: 'leader' | 'mission';
  // Leader appointment fields
  studentCode?: string;
  studentName?: string;
  className?: string;
  yearGroup?: YearGroup;
  roleTitle?: string;
  appointedAt?: string;
  appointedBy?: string;
  active?: boolean;
  // Weekly mission fields
  missionTitle?: string;
  missionDescription?: string;
  assignedClassName?: string;
  assignedStudentCode?: string;
  pointsReward?: number;
  status?: 'open' | 'completed';
  completedAt?: string;
  createdAt: string;
}

export interface PupilBebrasProgress {
  studentCode: string;
  solvedPuzzleIds: string[];
  attemptsByPuzzleId: Record<string, number>;
  aiMissionsCompleted: string[];
  aiBiasDetectiveEarned?: boolean;
  spreadsheetChallengesCompleted: string[];
  databaseQuestsCompleted: string[];
  updatedAt: string;
}

export type CrossCurricularSubjectId =
  | 'maths'
  | 'science'
  | 'english'
  | 'rshe'
  | 'art-dt'
  | 'humanities';

export interface UnitCrossCurricularMap {
  unitId: string;
  subjects: CrossCurricularSubjectId[];
  linkSummary: string;
  updatedBy: string;
  updatedAt: string;
}

export interface ScheduleSettings {
  activeTerm: TermId;
  unlockMode: 'calendar-auto' | 'manual';
  simulatedDate: string | null; // YYYY-MM-DD or null for live clock with Term 2 W1 floor
  manualUnlockedWeekByTerm: Record<string, number>; // key: `${yearGroup}::${term}` -> max week unlocked (1..12)
  weekOverrides: Record<string, 'unlocked' | 'locked'>; // key: `${yearGroup}::${weekId}`
  weeklyLessonOrder: Record<string, string[]>; // key: `${yearGroup}::${term}` -> ordered lessonIds (length 12)
  teacherAwards?: TeacherAward[]; // Persisted Teacher Custom Star Awards & Shout-Outs
  labSeatingPlans?: Record<string, string[]>; // key: className -> 25-PC array of studentCode | ''
  labPcFaults?: Record<string, LabPcFault>; // key: String(pcNumber 1..25) -> active IT hardware fault
  longTermPlan?: LongTermPlanConfig; // Whole-year KS2 Long Term Plan configuration & per-unit notes
  mediumTermPlans?: Record<string, MediumTermPlanOverride>; // key: unitId -> teacher-edited Medium Term Plan fields
  shortTermPlans?: Record<string, ShortTermPlanOverride>; // key: lessonId -> teacher-edited NIS Short Term Plan fields
  termMarkOverrides?: Record<string, number>; // key: `${studentCode}::${term}` -> teacher-moderated practical term mark (0..25, no written exams)
  termAchievementOverrides?: Record<string, SchoolAchievementCode>; // key: `${studentCode}::${term}` -> official school M/WD/P/C/D grade override
  termEffortOverrides?: Record<string, SchoolEffortCode>; // key: `${studentCode}::${term}` -> official school Effort 1..5 override
  directMessages?: DirectMessage[]; // Private 1-to-1 Student <-> Teacher messages only (never peer-to-peer)
  notifications?: AppNotification[]; // Role-scoped notifications for teacher & individual students
  dismissedNotificationIds?: string[]; // Tombstoned notification IDs so cloud sync never resurrects dismissed notices
  allowStudentMessages?: boolean; // Defaults to true; teacher can pause/enable student messaging anytime
  lessonReflections?: Record<string, LessonReflectionNote>; // Private teacher lesson notes & lab hardware issues
  starOfTheWeekHistory?: StarOfTheWeekRecord[]; // Official Computing Star of the Week winners per year group
  termPointsArchives?: TermPointsArchive[]; // Archived classroom points leaderboards per term
  activeExitPoll?: ProjectorExitPoll | null; // Live anonymous Exit Ticket poll for Projector Mode
  pupilGamification?: Record<string, PupilGamificationState>; // key: studentCode -> Magical Egg, Aviary, Coins, Gems, Game High Scores
  birdTradeOffers?: BirdTradeOffer[]; // Classroom-safe 4-digit bird trade codes
  allowBirdTrading?: boolean; // Teacher toggle to lock/unlock bird trading during lessons (defaults to true)
  teacherControls?: TeacherPlatformControls; // Full global & per-class teacher controls
  forcedLessonsByClass?: Record<string, ForcedLessonAssignment>; // key: className -> forced lesson
  forcedLessonsByYear?: Record<string, ForcedLessonAssignment>; // key: yearGroup -> forced lesson
  platformActivityLog?: PlatformActivityLogEntry[]; // Bounded recent platform activity audit log (max 180)
  unitBirdScarcity?: UnitBirdScarcityConfig; // Unit-wide scarce Super Rare & Legendary bird rules + Golden Sparks
  teacherAutoLockMinutes?: 5 | 10 | 15; // Configurable Teacher inactivity auto-lock (default 10 min)
  classroomFocusLight?: 'green' | 'amber' | 'red'; // Teacher/projector lab status (never passively pushed to pupil home pages)
  pushedFocusSignal?: PushedFocusSignal | null; // Explicit teacher-pushed focus banner with auto-expiry & home gate
  uiLayoutSettings?: UiLayoutSettings; // Reversible Teacher & Student portal layout preferences
  /** Pre-Unit Baseline diagnostic checks keyed by `${studentCode}::${unitId}` */
  unitBaselines?: Record<string, UnitBaselineCheckRecord>;
  virtualClassroom?: VirtualClassroomSession | null; // Live Online Virtual Classroom session, whiteboard & pushed assessments
  plenaryRace?: LivePlenaryRace | null; // Live House-Team Plenary Race synced across 25-PC Lab
  customQuestionsByLesson?: Record<string, CustomTeacherQuestion[]>; // Teacher Question Bank custom questions
  coverPin?: string; // Optional RBAC Cover Teacher PIN (default '2468')
  sltPin?: string; // Optional RBAC SLT Observer PIN (default '7890')
  autoReplyToMessages?: boolean; // Auto-send context-aware lesson Socratic reply when pupils message teacher (default true)
  autoRagAdaptivePacks?: boolean; // Auto-deliver RAG-tailored explanation & activity pack on Red/Amber/Green check-in (default true)
  behaviourRecords?: BehaviourRecord[]; // Teacher-logged Behaviour Level (L1-L4) commendations & pastoral concerns
  lessonFeedback?: LessonFeedbackEntry[]; // Structured WWW / EBI lesson feedback with pupil acknowledgement
  adaptiveRagPacks?: AdaptiveRagPack[]; // Auto-generated RAG adaptive explanations & activities per pupil/lesson
  classPointsByClass?: Record<string, number>; // Running Class Points awarded by teacher per class (e.g. 3B, 4E, 5G)
  classPointHistory?: ClassPointAward[]; // Bounded audit history of teacher-awarded Class Points (max 150)
  houseBonusPoints?: Partial<Record<SchoolHouseId, number>>; // Teacher-awarded House Bonus Points (Bell, Wright, Edison, Curie)
  bugJournalEntries?: BugJournalEntry[]; // Pupil Mistake-to-Mastery Fix-It Journal (bounded <= 300)
  starterStreaksByStudent?: Record<string, StarterWarmupRecord>; // 60-second Lab Starter daily streaks per studentCode
  pupilSubmissions?: PupilWorkSubmission[]; // 1-click Simulator & Creative Studio work submissions for Teacher Marking Gallery
  labObservations?: LabObservationEntry[]; // Walk-around tablet desk observation chips & voice notes
  safeguardingAlerts?: SafeguardingAlert[]; // Private DSL Safeguarding Alert Audit Log (bounded <= 150)
  mutePupilAudio?: boolean; // Teacher Silent Lab Mode switch — mutes all arcade/study Web Audio across all PCs
  weeklyBossQuest?: WeeklyBossQuest | null; // Teacher-pinned weekly arcade quest feeding 4-House Cup
  arcadeHouseClaimsByDay?: Record<string, number>; // key: `${studentCode}_${YYYY-MM-DD}` -> daily capped House Cup points earned
  staffAccounts?: StaffAccount[]; // Multi-teacher accounts (Super Admin, Co-Admins, Class Teachers, Cover, SLT)
  schoolBellSchedule?: SchoolBellSchedule; // Admin-editable Normal & Ramadan timings with breaks + Force Ramadan flag
  teacherTimetables?: Record<string, TeacherTimetable>; // key: teacherId -> weekly Sun-Thu schedule + Live Timer toggle
  academicCalendarOverrides?: Record<string, AcademicCalendarOverride>; // Admin overrides for calendar dates, breaks & events
  savedExams?: SavedExamPaper[]; // Standalone Practical & Theoretical exams saved to department bank
  actionPlans?: ActionPlanItem[]; // Computing Department Action Plan items (Develop -> Execute -> Evaluate)
  driveSavedFiles?: DriveSavedFileRecord[]; // History & links for all files saved to School / Personal Google Drive
  schoolDriveFolderId?: string; // Admin-configured Central School Google Drive Folder ID
  examLockdownClasses?: Record<string, { active: boolean; examTitle: string; endsAt?: string }>; // Exam Focus / Lockdown Mode per class
  classHandoverNotes?: Record<string, ClassHandoverNote>; // Shared teacher handover notes per class
  schoolExtraResourceLinks?: SchoolExtraResourceLink[]; // Teacher-managed extra resource links (Add / Edit / Remove)
  schoolExamTemplate?: UploadedSchoolTemplate | null; // Uploaded Whole-School Exam Paper Template (.docx / .html / .pdf)
  schoolMarkSchemeTemplate?: UploadedSchoolTemplate | null; // Uploaded Whole-School Mark Scheme Template (.docx / .html / .pdf)
  homeModeSettings?: HomeModeSettings; // Automatic After-School Home Mode & E-Safety enforcement settings
  pupilActivityLogs?: PupilActivityLogEntry[]; // Saved pupil activity logs across School & Home modes (bounded <= 400)
  agentActionLogs?: AgentActionLogEntry[]; // Audited history of Teacher AI Assistant & Maintenance Agent runs (bounded <= 150)
  homeworkAssignments?: HomeworkAssignment[]; // Formal Homework & Assignment tracker with due dates
  publishedOnlineExams?: OnlineExamConfig[]; // Live auto-graded online Baseline & End-of-Unit assessments
  onlineExamAttempts?: OnlineExamAttempt[]; // Pupil online exam submissions feeding term gradebook & progress delta
  parentReceipts?: ParentReadReceipt[]; // Bilingual Parent Portal report read receipts & family notes
  showcaseItems?: ClassShowcaseItem[]; // Teacher-moderated safe Class Star Showcase Wall items
  longitudinalSnapshots?: LongitudinalYearSnapshot[]; // Multi-year Year 3 -> Year 6 longitudinal cohort archives
  recycleBin?: RecycleBinEntry[]; // 30-day soft-delete recovery bin for lessons, resources, pupils & tasks
  catchUpCompletions?: CatchUpCompletion[]; // Completed absentee catch-up missions
  parentNotices?: ParentNotice[]; // Bilingual English + Arabic school & computing notices for parents
  esafetyPledges?: ESafetyPledgeRecord[]; // Annual KS2 E-Safety Pledge & Computing Lab Licenses
  qaRecords?: SubjectLeaderQaRecord[]; // Subject Leader Quality Assurance (Learning Walks, Work Scrutinies, Pupil Voice)
  voiceNotes?: VoiceNoteEntry[]; // Short 15-second teacher feedback & pupil audio reflections (<=320KB each)
  sendPassports?: Record<string, SendProvisionPassport>; // Staff-only SEND/EAL provision passports (never exposed to pupils/parents)
  typingProgress?: Record<string, PupilTypingProgress>; // KS2 Touch-Typing Lab Tutor personal bests per pupil
  itHelpdeskTickets?: ItHelpdeskTicket[]; // Computing Lab IT Helpdesk tickets (Open -> In Progress -> Resolved)
  labAssetInventory?: LabAssetItem[]; // Full Computing Lab hardware & peripheral asset register
  rolloverHistory?: RolloverAuditRecord[]; // Audited End-of-Year Cohort Rollover records
  governorBriefings?: GovernorBriefingRecord[]; // Termly Governors / Principal Executive Briefing drafts
  showcaseCritiques?: ShowcasePeerCritique[]; // Guided zero-free-text "Two Stars & a Wish" KS2 peer critiques
  ukcisRecords?: UkcisStrandRecord[]; // UKCIS Education for a Connected World 8-strand tracker & check-ins
  staffCpdLogs?: StaffCpdRecord[]; // Staff Computing CPD Log & Staff Confidence Audit entries
  edtechGovernanceRegister?: EdTechGovernanceEntry[]; // Approved EdTech & AI tools GDPR/risk register
  digitalLeaders?: DigitalLeaderRecord[]; // Appointed Pupil Digital Leaders & weekly school missions
  bebrasProgress?: Record<string, PupilBebrasProgress>; // Per-pupil Bebras CT, AI Trainer & Data Lab completions
  crossCurricularMaps?: Record<string, UnitCrossCurricularMap>; // Cross-curricular subject mappings per computing unit
  livePupilNudges?: Record<
    string,
    { id: string; studentCode: string; message: string; sentAtMs: number; expiresAtMs: number }
  >; // Per-pupil live classroom nudges (auto-expire after 60s on PupilPortal login)
  liveStarAwards?: Record<
    string,
    {
      id: string;
      studentCode: string;
      xpDelta: number;
      previousXp: number;
      newTotalXp: number;
      reason: string;
      awardedAtMs: number;
      expiresAtMs: number;
    }
  >; // Per-pupil live "+10 XP" Star Award popups (auto-expire after 60s)
  liveSpotlightLocks?: Record<
    string,
    {
      className: string;
      lockedStage: 1 | 2 | 3 | 4 | 5;
      lockedAtMs: number;
      expiresAtMs: number;
      mode: 'spotlight' | 'wrap-up';
    }
  >; // Per-class synced Spotlight Lock expiry timestamps for cross-device countdown & auto-unlock
  guardianPdpplConsents?: Record<
    string,
    {
      studentCode: string;
      familyCode: string;
      acknowledgedAt: string;
      lang: 'en' | 'ar';
      policyVersion: string;
      guardianConfirmed: boolean;
    }
  >; // Qatar PDPPL (Law No. 13 of 2016) bilingual guardian privacy acknowledgement records keyed by studentCode
}

export interface AssignedAid {
  id: string;
  lessonId: string;
  aidId: string;
  aidTitle: string;
  category: AidCategory;
  targetType: 'pupil' | 'class';
  targetId: string; // studentCode or className
  className: string;
  teacherNote: string;
  assignedAt: string;
  openedByPupil?: boolean;
}

export interface ClassState {
  className: string;
  yearGroup: YearGroup;
  activeUnitId: string;
  activeLessonId: string;
}

export interface Assessment {
  id: string; // "${studentCode}_${objectiveId}"
  studentCode: string;
  className: string;
  unitId: string;
  lessonId: string;
  objectiveId: string;
  initialRating: RagRating;
  currentRating: RagRating;
  verifiedGreen: boolean;
  needsHelp: boolean;
  absent: boolean;
  reflection: string;
  updatedAt: string;
}

export interface GameScore {
  id: string; // "${studentCode}_${lessonId}"
  studentCode: string;
  className: string;
  unitId: string;
  term: string;
  lessonId: string;
  firstScorePct: number;
  bestScorePct: number;
  attempts: number;
  exceedingComplete: boolean;
  updatedAt: string;
}

export interface SprintScore {
  id: string; // "${studentCode}_${unitId}"
  studentCode: string;
  displayName: string;
  className: string;
  unitId: string;
  bestSprintScore: number;
  bestStreak: number;
  attempts: number;
  updatedAt: string;
}

export interface TeacherNote {
  id: string; // "${studentCode}_${unitId}"
  studentCode: string;
  unitId: string;
  className?: string;
  note: string;
  practicalLevel?: PracticalRubricLevel;
  updatedAt: string;
}

export interface TeacherProfile {
  displayName: string;
  roleTitle: string;
  schoolName: string;
  email: string;
  roomNumber: string;
  officeHours: string;
  bio: string;
  welcomeMessage: string;
  avatarDataUrl?: string; // Compact 160x160 compressed square thumbnail (<= 45k chars)
  avatarPresetId?: string;
  updatedAt?: string;
}

export interface AppSettings {
  teacherPin: string;
  schedule: ScheduleSettings;
  teacherProfile?: TeacherProfile;
}

export interface AfLDatabase {
  students: Student[];
  units: Unit[];
  lessons: Lesson[];
  classStates: ClassState[];
  assessments: Assessment[];
  gameScores: GameScore[];
  sprintScores: SprintScore[];
  teacherNotes: TeacherNote[];
  assignedAids: AssignedAid[];
  settings: AppSettings;
}

export type TrendDirection = 'rising' | 'steady' | 'dipping' | 'new';
export type AttainmentBand = 'Greater Depth' | 'Expected' | 'Working Towards' | 'Unassessed';
/** Official School Report Academic Achievement and Development codes */
export type SchoolAchievementCode = 'M' | 'WD' | 'P' | 'C' | 'D' | 'Unassessed';
/** Official School Report Effort grades (1 = Excellent ... 5 = Cause for Concern) */
export type SchoolEffortCode = 1 | 2 | 3 | 4 | 5;

export interface MisconceptionStatus {
  flagged: boolean;
  reason: 'overconfident' | 'underconfident' | null;
  label: string;
}

export interface ImportUnitBundle {
  unit: Omit<Unit, 'id' | 'isArchived'> & { id?: string; isArchived?: boolean };
  lessons: Array<Omit<Lesson, 'id' | 'unitId'> & { id?: string; unitId?: string }>;
}

export interface CloudSyncStatus {
  connected: boolean;
  syncing: boolean;
  userEmail: string | null;
  lastSyncedAt: string | null;
  error: string | null;
}

export interface PlenaryInsights {
  hardestObjective: {
    number: number;
    text: string;
    redAndAmberPct: number;
    redCount: number;
    amberCount: number;
  } | null;
  overconfidentCount: number;
  underconfidentCount: number;
  averageFirstPct: number | null;
  averageBestPct: number | null;
  reflections: Array<{ studentCode: string; displayName: string; text: string }>;
  talkingPoint: string;
}

export interface SmartLabPairingPlan {
  mentorPairs: Array<{
    mentor: Student;
    mentee: Student;
    focusReason: string;
  }>;
  guidedTable: Array<{
    student: Student;
    reason: string;
  }>;
  independentStretch: Student[];
}

export type TeacherQuickToolHub =
  | 'Teach Live'
  | 'Assess & Markbook'
  | 'Timetable & Duties'
  | 'Reports & Admin';

export type TeacherQuickToolId =
  | 'spotlight-lock'
  | 'class-stretch'
  | 'live-heatmap'
  | 'projector-board'
  | 'lab-magic'
  | 'speed-mark'
  | 'marking-gallery'
  | 'pupil-profiles'
  | 'exam-bank'
  | 'todays-duties'
  | 'my-timetable'
  | 'master-duty-rota'
  | 'sims-csv-export'
  | 'slt-reports'
  | 'safeguarding-controls'
  | 'staff-pins';

export type RecentMarkingTabTarget = 'heatmap' | 'speed-mark' | 'marking';

export interface RecentMarkingContext {
  className: string;
  yearGroup: YearGroup;
  unitId: string;
  unitTitle: string;
  tabTarget: RecentMarkingTabTarget;
  updatedAt: string;
}

export interface StaffPreferences {
  staffId: string;
  pinnedQuickLinks: TeacherQuickToolId[];
  recentMarkingContext: RecentMarkingContext | null;
  recentMarkingHistory: RecentMarkingContext[];
  updatedAt: string;
}

