import AsyncStorage from '@react-native-async-storage/async-storage';
import { GeminiNanoService, GeminiNanoStatus } from './geminiNanoService';
import { ByokAiService } from './byokAiService';
import { rankSentencesBm25 } from '../search/bm25';

export interface AiTutorContext {
  courseId: string;
  courseTitle: string;
  courseCategory?: string;
  courseDescription?: string;
  moduleTitle: string;
  lessonId: string;
  lessonTitle: string;
  lessonSummary?: string;
  transcript?: string;
  studentNotes?: string[];
  instructorName: string;
  currentTimestamp?: string;
}

export interface TutorMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
}

export interface AiTutorResponse {
  available: boolean;
  text: string;
  source: 'byok' | 'gemini-nano' | 'lesson-search' | 'unavailable';
}

const STORAGE_KEY_PREFIX = '@thrivingskill_ai_tutor_';

export class AiTutorService {
  /**
   * Answers a lecture question honestly without fabricated cloud/template filler:
   * 1. Uses on-device Gemini Nano (AICore) when loaded on the device.
   * 2. Otherwise searches real lesson text with LiteRT semantic similarity when available.
   * 3. Otherwise returns an honest unavailable state so users are never fed canned filler.
   */
  static async askTutorDetailed(
    question: string,
    context: AiTutorContext,
    _conversationHistory: TutorMessage[] = [],
    isBangla: boolean = false
  ): Promise<AiTutorResponse> {
    const trimmed = question.trim();
    if (!trimmed) {
      return {
        available: false,
        source: 'unavailable',
        text: isBangla
          ? 'অনুগ্রহ করে লেকচার সংক্রান্ত একটি প্রশ্ন লিখুন।'
          : 'Please enter a question about this lecture.',
      };
    }

    // 1. Try user-provided BYOK API key(s) with automatic multi-key fallback
    const byokConfigs = await ByokAiService.getConfigs();
    const hasByokKeys = byokConfigs.length > 0;
    let byokErrorMsg: string | null = null;
    if (hasByokKeys) {
      try {
        const byokRes = await ByokAiService.askLectureQuestion({
          question: trimmed,
          courseTitle: context.courseTitle,
          courseCategory: context.courseCategory,
          courseDescription: context.courseDescription,
          moduleTitle: context.moduleTitle,
          lessonTitle: context.lessonTitle,
          lessonSummary: context.lessonSummary,
          transcript: context.transcript,
          studentNotes: context.studentNotes,
          instructorName: context.instructorName,
          history: _conversationHistory,
          isBangla,
        });
        if (byokRes?.text) {
          return {
            available: true,
            text: byokRes.text,
            source: 'byok',
          };
        }
      } catch (err: any) {
        byokErrorMsg = err?.message ? String(err.message) : 'API request failed';
      }
    }

    // 2. Try genuinely available On-Device Gemini Nano (AICore)
    if (await GeminiNanoService.isAvailable()) {
      try {
        const nanoRes = await GeminiNanoService.generateText(trimmed, {
          isBangla,
          context: {
            courseTitle: context.courseTitle,
            lessonTitle: context.lessonTitle,
            lessonSummary: context.lessonSummary,
            instructorName: context.instructorName,
          },
        });
        if (nanoRes?.text) {
          return {
            available: true,
            text: nanoRes.text,
            source: 'gemini-nano',
          };
        }
      } catch {
        // Fall through to honest local search / unavailable state
      }
    }

    // 2. Honest BM25 keyword search strictly over real written lesson notes
    const excerptMatch = this.findRelevantLessonExcerpt(trimmed, context.lessonSummary, isBangla);
    if (excerptMatch) {
      return {
        available: true,
        text: excerptMatch,
        source: 'lesson-search',
      };
    }

    // 3. Honest unavailable response when neither BYOK/on-device LLM nor matching lesson text exists
    if (hasByokKeys && byokErrorMsg) {
      const providerSummary =
        byokConfigs.length === 1
          ? byokConfigs[0].providerLabel
          : byokConfigs.map((c) => c.providerLabel).join(', ');
      return {
        available: false,
        source: 'unavailable',
        text: isBangla
          ? `আপনার সংযুক্ত ${providerSummary} Key দিয়ে উত্তর পাওয়া যায়নি (AI অনুপলব্ধ)।\n\nকারণ: ${byokErrorMsg}\n\nসমাধান:\n• উপরের 🔑 Key আইকনে ট্যাপ করে নতুন বা ব্যাকআপ API Key (যেমন Gemini বা Groq) যোগ করুন — একটি Key কাজ না করলে অ্যাপ স্বয়ংক্রিয়ভাবে পরের Key ব্যবহার করবে।\n• ফ্রি API Key পাবেন: aistudio.google.com/apikey (Gemini) অথবা console.groq.com/keys (Groq)।`
          : `AI response is unavailable from your connected ${providerSummary} ${byokConfigs.length === 1 ? 'key' : 'keys'}.\n\nReason: ${byokErrorMsg}\n\nHow to fix:\n• Tap the 🔑 Key icon above to update your key or add a backup key (e.g. Gemini + Groq) — Skill Assistant automatically falls back to your next key if one fails.\n• Get a free API key at aistudio.google.com/apikey (Gemini) or console.groq.com/keys (Groq).`,
      };
    }

    const topicLabel = context.courseTitle
      ? `"${context.lessonTitle}" (${context.courseTitle})`
      : `"${context.lessonTitle}"`;
    return {
      available: false,
      source: 'unavailable',
      text: isBangla
        ? `${topicLabel} সম্পর্কে AI উত্তর বর্তমানে অনুপলব্ধ (কোনো API Key যুক্ত করা নেই)।\n\nকোথায় ফ্রি Key পাবেন:\n• Google Gemini (ফ্রি): aistudio.google.com/apikey\n• Groq (ফ্রি ও দ্রুত): console.groq.com/keys\n• DeepSeek / OpenAI: platform.deepseek.com\n\nউপরের 🔑 Key আইকনে ট্যাপ করে ১টি বা একাধিক Key দিন — একটি কাজ না করলে পরেরটি স্বয়ংক্রিয়ভাবে কাজ করবে।`
        : `AI answers for ${topicLabel} are unavailable until you connect an API key (no key is connected yet).\n\nWhere to get a free API key:\n• Google Gemini (Free): aistudio.google.com/apikey\n• Groq (Free & fast): console.groq.com/keys\n• DeepSeek / OpenAI: platform.deepseek.com\n\nTap the 🔑 Key icon above to add one or multiple keys — if one hits a limit, Skill Assistant automatically falls back to the next key.`,
    };
  }

  /**
   * Backwards-compatible wrapper returning text output from askTutorDetailed.
   */
  static async askTutor(
    question: string,
    context: AiTutorContext,
    conversationHistory: TutorMessage[] = [],
    isBangla: boolean = false
  ): Promise<string> {
    const res = await this.askTutorDetailed(question, context, conversationHistory, isBangla);
    return res.text;
  }

  private static findRelevantLessonExcerpt(
    question: string,
    lessonSummary?: string,
    isBangla: boolean = false
  ): string | null {
    const clean = (lessonSummary || '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (clean.length < 30) {
      return null;
    }

    const sentences = clean
      .split(/(?<=[.!?।])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 20);
    if (sentences.length === 0) {
      return null;
    }

    const ranked = rankSentencesBm25(question, sentences);
    const best = ranked
      .filter((item) => item.matchedTerms.length >= 1 && item.score >= 0.35)
      .slice(0, 2);

    if (best.length === 0) {
      return null;
    }

    const header = isBangla
      ? '**লেকচার নোট থেকে পাওয়া অংশ (অফলাইন কীওয়ার্ড সার্চ):**\n\n'
      : '**Matching Excerpts From This Lesson (Keyword Search):**\n\n';
    return `${header}${best.map((b) => `• ${b.sentence}`).join('\n')}`;
  }

  /**
   * Summarizes real lecture text via Gemini Nano when ready, or extractive sentences when available.
   */
  static async summarizeLectureOnDevice(
    content: string,
    isBangla: boolean = false
  ): Promise<{ summary: string; isOffline: boolean; source: string }> {
    return GeminiNanoService.summarizeLecture(content, isBangla);
  }

  /**
   * Returns prompt chips only when on-device AI or searchable lesson content exists.
   */
  static async getSmartReplies(_lastMessage: string, isBangla: boolean = false): Promise<string[]> {
    const nanoReady = await GeminiNanoService.isAvailable();
    if (!nanoReady) {
      return [];
    }
    return GeminiNanoService.generateSmartReplies(_lastMessage, { isBangla });
  }

  /**
   * Check runtime status of on-device AI (AICore / Gemini Nano).
   */
  static async getExecutionStatus(): Promise<GeminiNanoStatus> {
    return GeminiNanoService.checkStatus();
  }

  /**
   * Retrieves persistent conversation history for a given lesson.
   */
  static async getStoredHistory(lessonId: string): Promise<TutorMessage[]> {
    try {
      const data = await AsyncStorage.getItem(`${STORAGE_KEY_PREFIX}${lessonId}`);
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  }

  /**
   * Saves conversation history for a given lesson.
   */
  static async saveHistory(lessonId: string, messages: TutorMessage[]): Promise<void> {
    try {
      await AsyncStorage.setItem(
        `${STORAGE_KEY_PREFIX}${lessonId}`,
        JSON.stringify(messages.slice(-20))
      );
    } catch {}
  }

  /**
   * Clears conversation history for a given lesson.
   */
  static async clearHistory(lessonId: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(`${STORAGE_KEY_PREFIX}${lessonId}`);
    } catch {}
  }
}
