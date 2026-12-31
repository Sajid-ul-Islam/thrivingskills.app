import { requireOptionalNativeModule } from 'expo-modules-core';

export interface LiteRtNativeModuleType {
  initializeRuntime(enableGpu: boolean): Promise<{
    isInitialized: boolean;
    isGpuEnabled: boolean;
    runtimeSource: string;
  }>;
  getRuntimeStatus(): Promise<{
    isInitialized: boolean;
    isGpuEnabled: boolean;
    runtimeSource: string;
    lastError?: string | null;
  }>;
  computeSimilarity(vectorA: number[], vectorB: number[]): Promise<number>;
}

export interface GeminiNanoNativeModuleType {
  checkStatus(): Promise<{
    isSupported: boolean;
    isAvailable: boolean;
    isAiCoreServicePresent: boolean;
    sdkVersion: number;
    status: string;
    modelName: string;
    executionType: string;
  }>;
  generateText(
    prompt: string,
    options?: Record<string, unknown>
  ): Promise<{ text: string; source: string; isOffline: boolean }>;
  summarizeLecture(
    lectureNotesOrTranscript: string,
    isBangla: boolean
  ): Promise<{ summary: string; source: string; isOffline: boolean }>;
  generateSmartReplies(lastMessage: string, context?: Record<string, unknown>): Promise<string[]>;
  enhanceSearchQuery(rawQuery: string): Promise<{
    original: string;
    enhanced: string;
    isExpanded: boolean;
  }>;
}

export const LiteRtNativeModule =
  requireOptionalNativeModule<LiteRtNativeModuleType>('LiteRtModule');

export const GeminiNanoNativeModule =
  requireOptionalNativeModule<GeminiNanoNativeModuleType>('GeminiNanoModule');
