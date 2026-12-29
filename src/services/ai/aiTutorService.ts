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

    // 1. Try user-provided BYOK API key (Gemini, Claude, GPT, DeepSeek, Groq, OpenRouter)
    const byokConfig = await ByokAiService.getConfig();
    let byokErrorMsg: string | null = null;
    if (byokConfig) {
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
    if (byokConfig && byokErrorMsg) {
      return {
        available: false,
        source: 'unavailable',
        text: isBangla
          ? `আপনার ${byokConfig.provider} API Key থেকে উত্তর পাওয়া যায়নি:\n${byokErrorMsg}\n\nউপরের 🔑 Key আইকনে ট্যাপ করে Key বা ইন্টারনেট সংযোগ পরীক্ষা করুন।`
          : `Your ${byokConfig.provider} key returned an error:\n${byokErrorMsg}\n\nTap the 🔑 Key icon above to check your API key or internet connection.`,
      };
    }

    const topicLabel = context.courseTitle
      ? `"${context.lessonTitle}" (${context.courseTitle})`
      : `"${context.lessonTitle}"`;
    return {
      available: false,
      source: 'unavailable',
      text: isBangla
        ? `${topicLabel} সম্পর্কে উত্তর পেতে উপরের 🔑 Key আইকনে ট্যাপ করে আপনার Gemini, Groq, DeepSeek বা OpenAI API Key যুক্ত করুন (এটি কোর্স ও লেকচারের শিরোনাম কনটেক্সট হিসেবে ব্যবহার করবে)।\n\nঅথবা নিচের কুইজ, ফ্ল্যাশকার্ড বা নোটস ট্যাব ব্যবহার করুন।`
        : `To get AI answers for ${topicLabel}, tap the 🔑 Key icon above to connect your Gemini, Groq, DeepSeek, or OpenAI API key — Skill Assistant will use the course & lesson title as context.\n\nYou can also use the Quiz, Flashcards, or Notes tools below.`,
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
