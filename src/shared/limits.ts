// Giới hạn an toàn dùng chung (QA/Security #13).
export const LIMITS = {
  AUDIO_SOFT_BYTES: 25 * 1024 * 1024,
  AUDIO_HARD_BYTES: 50 * 1024 * 1024,
  /** Giải mã PCM tối đa 12 phút; dài hơn → chặn (hoặc streaming do flow-audio quyết định). */
  AUDIO_MAX_DECODE_SEC: 720,
  AUDIO_EXTENSIONS: ['mp3', 'wav', 'ogg', 'm4a', 'webm'] as const,
  AUDIO_MIME: ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/wave', 'audio/ogg', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/webm'] as const,
  JSON_IMPORT_MAX_BYTES: 10 * 1024 * 1024,
  MAX_PROJECTS: 500,
  MAX_SECTIONS: 200,
  MAX_LINES_PER_SECTION: 500,
  MAX_LINE_CHARS: 2000,
  MAX_ADLIBS: 5000,
  MAX_FLOW_SESSIONS: 400,
  MAX_STEMS_PER_PROJECT: 8,
  MAX_KEY_VARIANTS: 10,
  MAX_KEY_CHARS: 32,
  MAX_STRING: 20000,
  AUTO_VERSIONS_PER_PROJECT: 30,
} as const;
