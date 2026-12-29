import AsyncStorage from '@react-native-async-storage/async-storage';
import { SecureStorageService } from '../storage/secureStorage';

export type ByokProvider =
  | 'gemini'
  | 'claude'
  | 'openai'
  | 'deepseek'
  | 'groq'
  | 'openrouter'
  | 'grok'
  | 'qwen'
  | 'zai'
  | 'meta'
  | 'mistral'
  | 'cohere'
  | 'together';

export interface ByokPublicConfig {
  provider: ByokProvider;
  providerLabel: string;
  model: string;
  maskedKey: string;
  updatedAt: string;
}

const BYOK_SECRET_KEY = 'thriving_skill_byok_api_key';
const BYOK_META_STORAGE_KEY = '@thrivingskill_byok_meta_v1';
const BYOK_KEYS_META_STORAGE_KEY = '@thrivingskill_byok_keys_v1';

function getSecretKeyForProvider(provider: ByokProvider): string {
  return `${BYOK_SECRET_KEY}_${provider}`;
}

const PROVIDER_LABELS: Record<ByokProvider, string> = {
  gemini: 'Google Gemini',
  claude: 'Anthropic Claude',
  openai: 'OpenAI GPT',
  deepseek: 'DeepSeek',
  groq: 'Groq',
  openrouter: 'OpenRouter',
  grok: 'xAI Grok',
  qwen: 'Alibaba Qwen',
  zai: 'Z.ai (GLM)',
  meta: 'Meta Llama',
  mistral: 'Mistral AI',
  cohere: 'Cohere',
  together: 'Together AI',
};

export const BYOK_PROVIDER_OPTIONS: readonly { id: ByokProvider; shortLabel: string }[] = [
  { id: 'gemini', shortLabel: 'Gemini' },
  { id: 'groq', shortLabel: 'Groq' },
  { id: 'openai', shortLabel: 'GPT' },
  { id: 'claude', shortLabel: 'Claude' },
  { id: 'deepseek', shortLabel: 'DeepSeek' },
  { id: 'grok', shortLabel: 'Grok' },
  { id: 'qwen', shortLabel: 'Qwen' },
  { id: 'zai', shortLabel: 'Z.ai' },
  { id: 'meta', shortLabel: 'Meta' },
  { id: 'mistral', shortLabel: 'Mistral' },
  { id: 'cohere', shortLabel: 'Cohere' },
  { id: 'together', shortLabel: 'Together' },
  { id: 'openrouter', shortLabel: 'OpenRouter' },
];

const DEFAULT_MODELS: Record<ByokProvider, string> = {
  gemini: 'gemini-2.5-flash',
  claude: 'claude-3-5-sonnet-latest',
  openai: 'gpt-4o-mini',
  deepseek: 'deepseek-chat',
  groq: 'llama-3.3-70b-versatile',
  openrouter: 'openai/gpt-4o-mini',
  grok: 'grok-3-mini',
  qwen: 'qwen-plus',
  zai: 'glm-4-flash',
  meta: 'Llama-3.3-70B-Instruct',
  mistral: 'mistral-small-latest',
  cohere: 'command-a-03-2025',
  together: 'meta-llama/Llama-3.3-70B-Instruct-Turbo',
};

let cachedConfigs: ByokPublicConfig[] | undefined = undefined;

function maskApiKey(key: string): string {
  const trimmed = key.trim();
  if (trimmed.length <= 10) return '••••••••';
  return `${trimmed.slice(0, 6)}••••${trimmed.slice(-4)}`;
}

/**
 * Infers the likely AI provider from an API key's prefix.
 * Returns null when ambiguous or unknown.
 */
export function detectProviderFromKey(rawKey: string): ByokProvider | null {
  const key = rawKey.trim();
  if (!key) return null;
  if (key.startsWith('AIza')) return 'gemini';
  if (key.startsWith('sk-ant-')) return 'claude';
  if (key.startsWith('sk-or-v1-') || key.startsWith('sk-or-')) return 'openrouter';
  if (key.startsWith('gsk_')) return 'groq';
  if (key.startsWith('xai-')) return 'grok';
  if (key.startsWith('LLM|')) return 'meta';
  if (key.startsWith('sk-proj-')) return 'openai';
  if (key.startsWith('sk-')) return 'openai';
  return null;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number = 12000
): Promise<Response> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    return await fetch(url, {
      ...init,
      signal: controller?.signal,
    });
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function pickBestGeminiModel(models: any[]): string {
  const names = models
    .filter(
      (m) =>
        typeof m?.name === 'string' &&
        Array.isArray(m?.supportedGenerationMethods) &&
        m.supportedGenerationMethods.includes('generateContent')
    )
    .map((m) => String(m.name).replace(/^models\//, ''))
    .filter(
      (n) =>
        !n.includes('-tts') &&
        !n.includes('image') &&
        !n.includes('audio') &&
        !n.includes('embedding') &&
        !n.includes('aqa')
    );

  const preferred = [
    'gemini-2.5-flash',
    'gemini-2.5-pro',
    'gemini-2.0-flash',
    'gemini-1.5-flash',
    'gemini-1.5-pro',
  ];
  for (const p of preferred) {
    const exact = names.find((n) => n === p);
    if (exact) return exact;
  }
  for (const p of preferred) {
    const match = names.find((n) => n.startsWith(`${p}-`));
    if (match) return match;
  }
  return names[0] || DEFAULT_MODELS.gemini;
}

function pickBestOpenAiModel(models: any[], provider: ByokProvider): string {
  const ids = models
    .map((m) => String(m?.id || ''))
    .filter(
      (id) =>
        Boolean(id) &&
        !id.includes('tts') &&
        !id.includes('whisper') &&
        !id.includes('dall-e') &&
        !id.includes('embedding') &&
        !id.includes('moderation') &&
        !id.includes('realtime') &&
        !id.includes('audio') &&
        !id.includes('image') &&
        !id.includes('transcribe') &&
        !id.includes('sora')
    );
  if (provider === 'openai') {
    for (const p of ['gpt-4o-mini', 'gpt-4.1-mini', 'gpt-4o', 'gpt-4-turbo']) {
      if (ids.includes(p)) return p;
    }
    return ids.find((id) => id.startsWith('gpt-4')) || DEFAULT_MODELS.openai;
  }
  if (provider === 'deepseek') {
    if (ids.includes('deepseek-chat')) return 'deepseek-chat';
    if (ids.includes('deepseek-reasoner')) return 'deepseek-reasoner';
    return ids[0] || DEFAULT_MODELS.deepseek;
  }
  if (provider === 'groq') {
    for (const p of ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'mixtral-8x7b-32768']) {
      if (ids.includes(p)) return p;
    }
    return ids[0] || DEFAULT_MODELS.groq;
  }
  return DEFAULT_MODELS[provider];
}

async function probeProviderModels(
  provider: ByokProvider,
  apiKey: string
): Promise<{ ok: boolean; model: string; error?: string }> {
  try {
    if (provider === 'gemini') {
      const res = await fetchWithTimeout(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
        { method: 'GET' }
      );
      if (!res.ok) {
        return { ok: false, model: DEFAULT_MODELS.gemini, error: `HTTP ${res.status}` };
      }
      const data = await res.json();
      const model = pickBestGeminiModel(Array.isArray(data?.models) ? data.models : []);
      return { ok: true, model };
    }

    if (provider === 'claude') {
      const res = await fetchWithTimeout('https://api.anthropic.com/v1/models', {
        method: 'GET',
        headers: {
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
        },
      });
      if (!res.ok) {
        return { ok: false, model: DEFAULT_MODELS.claude, error: `HTTP ${res.status}` };
      }
      const data = await res.json();
      const ids = Array.isArray(data?.data) ? data.data.map((m: any) => String(m?.id || '')) : [];
      const chosen =
        ids.find((id: string) => id.includes('claude-3-5-sonnet')) ||
        ids.find((id: string) => id.includes('claude-3-5-haiku')) ||
        ids.find((id: string) => id.includes('claude')) ||
        DEFAULT_MODELS.claude;
      return { ok: true, model: chosen };
    }

    const endpointMap: Record<
      | 'openai'
      | 'deepseek'
      | 'groq'
      | 'openrouter'
      | 'grok'
      | 'qwen'
      | 'zai'
      | 'meta'
      | 'mistral'
      | 'cohere'
      | 'together',
      string
    > = {
      openai: 'https://api.openai.com/v1/models',
      deepseek: 'https://api.deepseek.com/models',
      groq: 'https://api.groq.com/openai/v1/models',
      openrouter: 'https://openrouter.ai/api/v1/models',
      grok: 'https://api.x.ai/v1/models',
      qwen: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1/models',
      zai: 'https://api.z.ai/api/paas/v4/models',
      meta: 'https://api.llama.com/compat/v1/models',
      mistral: 'https://api.mistral.ai/v1/models',
      cohere: 'https://api.cohere.com/compatibility/v1/models',
      together: 'https://api.together.xyz/v1/models',
    };

    const res = await fetchWithTimeout(endpointMap[provider], {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    });
    if (!res.ok) {
      return { ok: false, model: DEFAULT_MODELS[provider], error: `HTTP ${res.status}` };
    }
    const data = await res.json();
    const list = Array.isArray(data?.data) ? data.data : [];
    const model = pickBestOpenAiModel(list, provider);
    return { ok: true, model };
  } catch (err: any) {
    return {
      ok: false,
      model: DEFAULT_MODELS[provider],
      error: err?.message || 'Network error',
    };
  }
}

export class ByokAiService {
  static getProviderLabel(provider: ByokProvider): string {
    return PROVIDER_LABELS[provider];
  }

  static async getConfigs(): Promise<ByokPublicConfig[]> {
    if (cachedConfigs !== undefined) {
      return cachedConfigs;
    }
    try {
      const rawList = await AsyncStorage.getItem(BYOK_KEYS_META_STORAGE_KEY);
      if (rawList) {
        const parsedList = JSON.parse(rawList);
        if (Array.isArray(parsedList) && parsedList.length > 0) {
          const valid: ByokPublicConfig[] = [];
          for (const item of parsedList) {
            if (item?.provider && item?.model) {
              const sec = await SecureStorageService.getSecretItem(
                getSecretKeyForProvider(item.provider)
              );
              if (sec) valid.push(item);
            }
          }
          cachedConfigs = valid;
          return valid;
        }
      }

      // Migrate legacy single-key storage if present
      const raw = await AsyncStorage.getItem(BYOK_META_STORAGE_KEY);
      if (!raw) {
        cachedConfigs = [];
        return [];
      }
      const parsed = JSON.parse(raw) as ByokPublicConfig;
      const secret = await SecureStorageService.getSecretItem(BYOK_SECRET_KEY);
      if (!secret || !parsed?.provider || !parsed?.model) {
        cachedConfigs = [];
        return [];
      }
      await SecureStorageService.setSecretItem(getSecretKeyForProvider(parsed.provider), secret);
      cachedConfigs = [parsed];
      await AsyncStorage.setItem(BYOK_KEYS_META_STORAGE_KEY, JSON.stringify(cachedConfigs));
      return cachedConfigs;
    } catch {
      cachedConfigs = [];
      return [];
    }
  }

  static async getConfig(): Promise<ByokPublicConfig | null> {
    const configs = await this.getConfigs();
    return configs[0] || null;
  }

  /**
   * Auto-detects the provider & best available model from the user's API key,
   * validates it against the provider's /models endpoint, and stores the key in SecureStore.
   */
  static async detectAndSaveKey(
    rawKey: string,
    providerOverride?: ByokProvider | 'auto'
  ): Promise<ByokPublicConfig> {
    const apiKey = rawKey.trim();
    if (apiKey.length < 16) {
      throw new Error('Please enter a valid API key.');
    }

    const candidates: ByokProvider[] = [];
    if (providerOverride && providerOverride !== 'auto') {
      candidates.push(providerOverride);
    } else {
      const guessed = detectProviderFromKey(apiKey);
      if (guessed) candidates.push(guessed);
      // OpenAI, DeepSeek, and Alibaba Qwen all use `sk-` prefixes; probe automatically if OpenAI rejects `sk-`
      if (
        apiKey.startsWith('sk-') &&
        !apiKey.startsWith('sk-proj-') &&
        !apiKey.startsWith('sk-ant-')
      ) {
        if (!candidates.includes('deepseek')) candidates.push('deepseek');
        if (!candidates.includes('qwen')) candidates.push('qwen');
      }
      if (candidates.length === 0) {
        candidates.push(
          'gemini',
          'groq',
          'openai',
          'claude',
          'deepseek',
          'grok',
          'qwen',
          'zai',
          'meta',
          'mistral',
          'cohere',
          'together',
          'openrouter'
        );
      }
    }

    let matchedProvider: ByokProvider | null = null;
    let matchedModel = '';
    let lastError = '';

    for (const candidate of candidates) {
      const probe = await probeProviderModels(candidate, apiKey);
      if (probe.ok) {
        matchedProvider = candidate;
        matchedModel = probe.model;
        break;
      }
      lastError = probe.error || 'Invalid key';
    }

    if (!matchedProvider) {
      throw new Error(
        `Could not verify API key (${lastError || 'unauthorized'}). Check your key or select the provider manually.`
      );
    }

    await SecureStorageService.setSecretItem(getSecretKeyForProvider(matchedProvider), apiKey);
    await SecureStorageService.setSecretItem(BYOK_SECRET_KEY, apiKey);
    const config: ByokPublicConfig = {
      provider: matchedProvider,
      providerLabel: PROVIDER_LABELS[matchedProvider],
      model: matchedModel,
      maskedKey: maskApiKey(apiKey),
      updatedAt: new Date().toISOString(),
    };
    const existing = await this.getConfigs();
    const nextConfigs = [config, ...existing.filter((c) => c.provider !== matchedProvider)];
    cachedConfigs = nextConfigs;
    await Promise.all([
      AsyncStorage.setItem(BYOK_META_STORAGE_KEY, JSON.stringify(config)),
      AsyncStorage.setItem(BYOK_KEYS_META_STORAGE_KEY, JSON.stringify(nextConfigs)),
    ]);
    return config;
  }

  static async removeKey(provider: ByokProvider): Promise<ByokPublicConfig[]> {
    const existing = await this.getConfigs();
    const nextConfigs = existing.filter((c) => c.provider !== provider);
    cachedConfigs = nextConfigs;
    await SecureStorageService.removeSecretItem(getSecretKeyForProvider(provider));
    await AsyncStorage.setItem(BYOK_KEYS_META_STORAGE_KEY, JSON.stringify(nextConfigs));
    if (nextConfigs[0]) {
      await AsyncStorage.setItem(BYOK_META_STORAGE_KEY, JSON.stringify(nextConfigs[0]));
    } else {
      await Promise.all([
        SecureStorageService.removeSecretItem(BYOK_SECRET_KEY),
        AsyncStorage.removeItem(BYOK_META_STORAGE_KEY).catch(() => {}),
      ]);
    }
    return nextConfigs;
  }

  static async clearKey(): Promise<void> {
    const existing = await this.getConfigs();
    cachedConfigs = [];
    await Promise.all([
      ...existing.map((c) =>
        SecureStorageService.removeSecretItem(getSecretKeyForProvider(c.provider))
      ),
      SecureStorageService.removeSecretItem(BYOK_SECRET_KEY),
      AsyncStorage.removeItem(BYOK_META_STORAGE_KEY).catch(() => {}),
      AsyncStorage.removeItem(BYOK_KEYS_META_STORAGE_KEY).catch(() => {}),
    ]);
  }

  static async askLectureQuestion(params: {
    question: string;
    courseTitle: string;
    courseCategory?: string;
    courseDescription?: string;
    moduleTitle?: string;
    lessonTitle: string;
    lessonSummary?: string;
    transcript?: string;
    studentNotes?: string[];
    instructorName: string;
    history: { role: 'user' | 'assistant' | 'system'; content: string }[];
    isBangla: boolean;
  }): Promise<{ text: string; providerLabel: string; model: string }> {
    const configs = await this.getConfigs();
    if (configs.length === 0) {
      throw new Error('NO_BYOK_KEY');
    }

    const errors: string[] = [];
    let lastError: Error | null = null;
    for (const config of configs) {
      const apiKey = await SecureStorageService.getSecretItem(
        getSecretKeyForProvider(config.provider)
      );
      if (!apiKey) continue;
      try {
        return await this.executeProviderQuestion(config, apiKey, params);
      } catch (err: any) {
        const msg = err instanceof Error ? err.message : String(err?.message || 'API error');
        lastError = err instanceof Error ? err : new Error(msg);
        errors.push(
          msg.toLowerCase().includes(config.providerLabel.toLowerCase())
            ? msg
            : `${config.providerLabel}: ${msg}`
        );
      }
    }

    if (errors.length > 1) {
      throw new Error(errors.join(' | '));
    }
    throw lastError || new Error('NO_BYOK_KEY');
  }

  private static async executeProviderQuestion(
    config: ByokPublicConfig,
    apiKey: string,
    params: {
      question: string;
      courseTitle: string;
      courseCategory?: string;
      courseDescription?: string;
      moduleTitle?: string;
      lessonTitle: string;
      lessonSummary?: string;
      transcript?: string;
      studentNotes?: string[];
      instructorName: string;
      history: { role: 'user' | 'assistant' | 'system'; content: string }[];
      isBangla: boolean;
    }
  ): Promise<{ text: string; providerLabel: string; model: string }> {
    const cleanSummary = (params.lessonSummary || '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 3500);

    const cleanCourseDesc = (params.courseDescription || '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 1000);

    const cleanTranscript = (params.transcript || '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 4500);

    const notesBlock =
      params.studentNotes && params.studentNotes.length > 0
        ? `Student's personal notes:\n${params.studentNotes
            .slice(0, 8)
            .map((n) => `- ${n}`)
            .join('\n')}`
        : '';

    const systemPrompt = [
      `You are the Thriving Skills Skill Assistant helping a student master "${params.lessonTitle}"${params.moduleTitle ? ` (${params.moduleTitle})` : ''} in the course "${params.courseTitle}"${params.courseCategory ? ` [${params.courseCategory}]` : ''} by ${params.instructorName}.`,
      params.isBangla
        ? 'Respond clearly and concisely in Bengali (Bangla), using practical, job-ready examples.'
        : 'Respond clearly and concisely in English with practical, job-ready examples.',
      cleanCourseDesc ? `Course overview:\n${cleanCourseDesc}` : '',
      cleanSummary ? `Lesson notes & content:\n${cleanSummary}` : '',
      cleanTranscript
        ? `Video/Audio transcript (cite timestamps if present):\n${cleanTranscript}`
        : '',
      notesBlock,
    ]
      .filter(Boolean)
      .join('\n\n');

    const recentTurns = params.history
      .filter((m) => m.role === 'user' || m.role === 'assistant')
      .slice(-6)
      .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }));

    if (config.provider === 'gemini') {
      const safeGeminiModel =
        config.model.includes('-tts') ||
        config.model.includes('image') ||
        config.model.includes('audio')
          ? DEFAULT_MODELS.gemini
          : config.model;
      const contents = [
        ...recentTurns.map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }],
        })),
        { role: 'user', parts: [{ text: params.question }] },
      ];
      const res = await fetchWithTimeout(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(safeGeminiModel)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: { temperature: 0.4, maxOutputTokens: 700 },
          }),
        },
        20000
      );
      if (!res.ok) {
        let errDetail = `HTTP ${res.status}`;
        try {
          const errJson = await res.json();
          if (errJson?.error?.message) {
            errDetail = `${errDetail}: ${String(errJson.error.message)}`;
          }
        } catch {}
        throw new Error(`Gemini API returned ${errDetail}`);
      }
      const data = await res.json();
      const text =
        data?.candidates?.[0]?.content?.parts
          ?.map((p: any) => p?.text || '')
          .join('')
          .trim() || '';
      if (!text) throw new Error('Empty Gemini response');
      return { text, providerLabel: config.providerLabel, model: config.model };
    }

    if (config.provider === 'claude') {
      const res = await fetchWithTimeout(
        'https://api.anthropic.com/v1/messages',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
          },
          body: JSON.stringify({
            model: config.model,
            max_tokens: 700,
            system: systemPrompt,
            messages: [...recentTurns, { role: 'user', content: params.question }],
          }),
        },
        20000
      );
      if (!res.ok) {
        throw new Error(`Claude API returned HTTP ${res.status}`);
      }
      const data = await res.json();
      const text = Array.isArray(data?.content)
        ? data.content
            .map((c: any) => (c?.type === 'text' ? c.text : ''))
            .join('')
            .trim()
        : '';
      if (!text) throw new Error('Empty Claude response');
      return { text, providerLabel: config.providerLabel, model: config.model };
    }

    const chatEndpoints: Record<
      | 'openai'
      | 'deepseek'
      | 'groq'
      | 'openrouter'
      | 'grok'
      | 'qwen'
      | 'zai'
      | 'meta'
      | 'mistral'
      | 'cohere'
      | 'together',
      string
    > = {
      openai: 'https://api.openai.com/v1/chat/completions',
      deepseek: 'https://api.deepseek.com/chat/completions',
      groq: 'https://api.groq.com/openai/v1/chat/completions',
      openrouter: 'https://openrouter.ai/api/v1/chat/completions',
      grok: 'https://api.x.ai/v1/chat/completions',
      qwen: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1/chat/completions',
      zai: 'https://api.z.ai/api/paas/v4/chat/completions',
      meta: 'https://api.llama.com/compat/v1/chat/completions',
      mistral: 'https://api.mistral.ai/v1/chat/completions',
      cohere: 'https://api.cohere.com/compatibility/v1/chat/completions',
      together: 'https://api.together.xyz/v1/chat/completions',
    };

    const res = await fetchWithTimeout(
      chatEndpoints[config.provider],
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: config.model,
          temperature: 0.4,
          max_tokens: 700,
          messages: [
            { role: 'system', content: systemPrompt },
            ...recentTurns,
            { role: 'user', content: params.question },
          ],
        }),
      },
      20000
    );
    if (!res.ok) {
      throw new Error(`${config.providerLabel} API returned HTTP ${res.status}`);
    }
    const data = await res.json();
    const text = String(data?.choices?.[0]?.message?.content || '').trim();
    if (!text) throw new Error('Empty AI response');
    return { text, providerLabel: config.providerLabel, model: config.model };
  }
}
