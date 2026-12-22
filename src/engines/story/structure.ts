// Defaults & prompt templates cho Story Structure; hoàn toàn local và không sinh lyrics.
import type { StoryBeat, StoryBeatType, TransitionPrompt } from '../../shared/types/story';

export const STORY_BEAT_DEFAULTS: Array<Pick<StoryBeat, 'type' | 'label' | 'description' | 'enabled' | 'order' | 'promptNote' | 'linkedSectionIds'>> = [
  { type: 'opening', label: 'Mở đầu', description: 'Móc câu hoặc mở ra khung cảnh đầu tiên.', enabled: true, order: 0, promptNote: '', linkedSectionIds: [] },
  { type: 'character', label: 'Nhân vật', description: 'Giới thiệu người kể hoặc đối tượng của câu chuyện.', enabled: true, order: 1, promptNote: '', linkedSectionIds: [] },
  { type: 'context', label: 'Bối cảnh', description: 'Thời gian, không gian và đời sống xung quanh.', enabled: true, order: 2, promptNote: '', linkedSectionIds: [] },
  { type: 'conflict', label: 'Xung đột', description: 'Mâu thuẫn, biến cố hoặc điều chưa thể giải quyết.', enabled: true, order: 3, promptNote: '', linkedSectionIds: [] },
  { type: 'development', label: 'Phát triển', description: 'Đào sâu hệ quả, nội tâm hoặc lựa chọn.', enabled: true, order: 4, promptNote: '', linkedSectionIds: [] },
  { type: 'turning_point', label: 'Bước ngoặt', description: 'Một nhận thức hay sự kiện làm đổi hướng câu chuyện.', enabled: true, order: 5, promptNote: '', linkedSectionIds: [] },
  { type: 'climax', label: 'Cao trào', description: 'Đỉnh cảm xúc hoặc thông điệp mạnh nhất.', enabled: true, order: 6, promptNote: '', linkedSectionIds: [] },
  { type: 'resolution', label: 'Kết / Giải tỏa', description: 'Dư âm, câu hỏi mở hoặc điều còn đọng lại.', enabled: true, order: 7, promptNote: '', linkedSectionIds: [] },
];

const TRANSITIONS: TransitionPrompt[] = [
  { id: 'opening-character', fromBeat: 'opening', toBeat: 'character', prompt: 'Từ hình ảnh mở đầu, hé lộ ai đang nhìn hoặc trải qua cảnh này.', connectorExamples: ['ở đó có tôi', 'người đứng bên kia'] },
  { id: 'character-context', fromBeat: 'character', toBeat: 'context', prompt: 'Đặt nhân vật vào thời gian, địa điểm hoặc thói quen cụ thể.', connectorExamples: ['mỗi chiều', 'trong căn phòng ấy'] },
  { id: 'context-conflict', fromBeat: 'context', toBeat: 'conflict', prompt: 'Dùng một chi tiết bình thường làm lộ ra điều bất ổn.', connectorExamples: ['cho đến khi', 'nhưng rồi'] },
  { id: 'conflict-development', fromBeat: 'conflict', toBeat: 'development', prompt: 'Cho thấy mâu thuẫn để lại hệ quả nào trong hành động hoặc suy nghĩ.', connectorExamples: ['từ hôm đó', 'càng về sau'] },
  { id: 'development-turning', fromBeat: 'development', toBeat: 'turning_point', prompt: 'Nhặt lại một chi tiết cũ nhưng đổi góc nhìn về nó.', connectorExamples: ['mãi đến khi', 'cũng chính lúc ấy'] },
  { id: 'turning-climax', fromBeat: 'turning_point', toBeat: 'climax', prompt: 'Đẩy lựa chọn mới đến hệ quả hoặc lời khẳng định mạnh nhất.', connectorExamples: ['vậy nên', 'lần này'] },
  { id: 'climax-resolution', fromBeat: 'climax', toBeat: 'resolution', prompt: 'Sau cao trào, hạ nhịp và để lại một hình ảnh hoặc câu hỏi.', connectorExamples: ['rồi im lặng', 'đến cuối cùng'] },
];

export function getTransitionPrompts(fromBeat: StoryBeatType, toBeat?: StoryBeatType): TransitionPrompt[] {
  return TRANSITIONS.filter((item) => item.fromBeat === fromBeat && (!toBeat || item.toBeat === toBeat));
}

export function createStoryBeats(ids: () => string, now = Date.now()): StoryBeat[] {
  return STORY_BEAT_DEFAULTS.map((item) => ({ id: ids(), ...item, moodTag: undefined }));
}
