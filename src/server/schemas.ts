import { z } from 'zod';

/**
 * High-level Zod request schemas shared by Express API endpoints in server.ts.
 * Replaces repetitive low-level cleanString / Array.isArray validation boilerplate
 * with declarative, type-safe runtime contracts.
 */

const boundedString = (max: number, fallback = '') =>
  z
    .unknown()
    .optional()
    .transform((v) => (typeof v === 'string' ? v.trim().slice(0, max) : fallback));

const wordWallItemSchema = z
  .unknown()
  .optional()
  .transform((w) => {
    if (!w || typeof w !== 'object') return null;
    const obj = w as Record<string, unknown>;
    const term = typeof obj.term === 'string' ? obj.term.trim().slice(0, 60) : '';
    const definition =
      typeof obj.definition === 'string' ? obj.definition.trim().slice(0, 220) : '';
    return term && definition ? { term, definition } : null;
  });

const normaliseDigits = (raw: string): string =>
  raw
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/\s+/g, '')
    .trim();

export const VerifyPinRequestSchema = z.object({
  pin: z
    .unknown()
    .optional()
    .transform((v) => (typeof v === 'string' ? normaliseDigits(v).slice(0, 12) : ''))
    .refine((s) => s.length > 0, { message: 'PIN is required.' }),
  role: z
    .unknown()
    .optional()
    .transform((v): 'admin' | 'cover' | 'slt' =>
      v === 'cover' || v === 'slt' ? v : 'admin'
    ),
});

export const LessonSlidesRequestSchema = z.object({
  yearGroup: boundedString(20).transform((s) => s || 'Year 4'),
  unitTitle: boundedString(140),
  lessonTitle: boundedString(160).refine((s) => s.length > 0, {
    message: 'Lesson title is required to generate slides.',
  }),
  learningObjective: boundedString(360),
  bigIdea: boundedString(600),
  softwareTool: boundedString(100),
  steps: z
    .unknown()
    .optional()
    .transform((v) =>
      Array.isArray(v)
        ? v
            .filter((item): item is string => typeof item === 'string')
            .map((item) => item.trim().slice(0, 220))
            .filter(Boolean)
            .slice(0, 8)
        : []
    ),
  wordWall: z
    .unknown()
    .optional()
    .transform((v) =>
      Array.isArray(v)
        ? v
            .slice(0, 8)
            .map((w) => wordWallItemSchema.parse(w))
            .filter((item): item is { term: string; definition: string } => item !== null)
            .map((item) => `${item.term}: ${item.definition}`)
        : []
    ),
  forceRefresh: z
    .unknown()
    .optional()
    .transform((v) => v === true),
});

export const WordQuestRequestSchema = z.object({
  yearGroup: boundedString(20).transform((s) => s || 'Year 4'),
  unitTitle: boundedString(140),
  wordWall: z
    .unknown()
    .optional()
    .transform((v) =>
      Array.isArray(v)
        ? v
            .slice(0, 10)
            .map((w) => wordWallItemSchema.parse(w))
            .filter((item): item is { term: string; definition: string } => item !== null)
        : []
    )
    .refine((items) => items.length >= 2, {
      message: 'At least 2 vocabulary words are needed for a Word Quest.',
    }),
  forceRefresh: z
    .unknown()
    .optional()
    .transform((v) => v === true),
});

export const StudyCoachRequestSchema = z
  .object({
    mode: z.enum(['explain', 'analogy', 'practice', 'mnemonic', 'ask'], {
      message: 'Invalid coach mode requested.',
    }),
    yearGroup: boundedString(20).transform((s) => s || 'Year 4'),
    unitTitle: boundedString(140),
    lessonTitle: boundedString(160),
    learningObjective: boundedString(360),
    bigIdea: boundedString(600),
    question: boundedString(240),
  })
  .refine((data) => data.mode !== 'ask' || data.question.length > 0, {
    message: 'Please type a short question about this lesson first.',
  });

const ALLOWED_VOICES = ['Kore', 'Puck', 'Zephyr', 'Charon', 'Fenrir'] as const;
const ALLOWED_LANGUAGES = ['en-GB', 'en-US', 'ar-SA', 'ar-EG', 'ar-XA'] as const;

export const TtsRequestSchema = z.object({
  text: boundedString(1400).refine((s) => s.length > 0, {
    message: 'Text is required for voice narration.',
  }),
  voice: z
    .unknown()
    .optional()
    .transform((v): (typeof ALLOWED_VOICES)[number] =>
      typeof v === 'string' && (ALLOWED_VOICES as readonly string[]).includes(v.trim())
        ? (v.trim() as (typeof ALLOWED_VOICES)[number])
        : 'Kore'
    ),
  language: z
    .unknown()
    .optional()
    .transform((v): (typeof ALLOWED_LANGUAGES)[number] => {
      if (typeof v !== 'string') return 'en-GB';
      const trimmed = v.trim();
      if (trimmed.toLowerCase().startsWith('ar')) return 'ar-SA';
      if ((ALLOWED_LANGUAGES as readonly string[]).includes(trimmed)) {
        return trimmed as (typeof ALLOWED_LANGUAGES)[number];
      }
      return 'en-GB';
    }),
  style: boundedString(180).transform(
    (s) =>
      s ||
      'Warm, natural, expressive British primary school teacher speaking conversationally with gentle pauses and friendly human intonation for ages 7 to 11'
  ),
});

export const SmartReplyRequestSchema = z.object({
  studentName: boundedString(80).transform((s) => s || 'Pupil'),
  yearGroup: boundedString(20).transform((s) => s || 'Year 4'),
  unitTitle: boundedString(120).transform((s) => s || 'KS2 Computing'),
  lessonTitle: boundedString(120).transform((s) => s || 'Current Lesson'),
  ragSnapshot: boundedString(20),
  pupilMessage: boundedString(400).refine((s) => s.length > 0, {
    message: 'Pupil message is required.',
  }),
  fallbackDraft: boundedString(600),
});

export type VerifyPinInput = z.infer<typeof VerifyPinRequestSchema>;
export type LessonSlidesInput = z.infer<typeof LessonSlidesRequestSchema>;
export type WordQuestInput = z.infer<typeof WordQuestRequestSchema>;
export type StudyCoachInput = z.infer<typeof StudyCoachRequestSchema>;
export type TtsInput = z.infer<typeof TtsRequestSchema>;
export type SmartReplyInput = z.infer<typeof SmartReplyRequestSchema>;
