import { LIMITS } from '../../shared/limits';

export interface AudioValidationResult {
  ok: boolean;
  warning?: string;
  error?: string;
}

export function validateAudioFile(file: {
  name: string;
  type: string;
  size: number;
}): AudioValidationResult {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const validExt = (LIMITS.AUDIO_EXTENSIONS as readonly string[]).includes(ext);
  const validMime =
    !file.type || (LIMITS.AUDIO_MIME as readonly string[]).includes(file.type.toLowerCase());

  if (!validExt && !validMime) {
    return {
      ok: false,
      error: `Định dạng không hỗ trợ (${ext || file.type}). Chỉ chấp nhận MP3, WAV, OGG hoặc M4A.`,
    };
  }

  if (file.size <= 0) {
    return {
      ok: false,
      error: 'File âm thanh rỗng hoặc không hợp lệ.',
    };
  }

  if (file.size > LIMITS.AUDIO_HARD_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    return {
      ok: false,
      error: `File quá lớn (${mb} MB). Giới hạn tối đa là 50 MB để bảo vệ bộ nhớ trình duyệt.`,
    };
  }

  if (file.size > LIMITS.AUDIO_SOFT_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    return {
      ok: true,
      warning: `File khá lớn (${mb} MB), có thể tốn RAM khi giải mã.`,
    };
  }

  return { ok: true };
}

export async function computeSha256(blob: Blob): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buffer = await blob.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback cho môi trường test không có crypto.subtle
  return `fallback-${blob.size}-${Date.now()}`;
}
