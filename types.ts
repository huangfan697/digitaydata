export enum MessageType {
  TEXT = 'TEXT',
  AUDIO = 'AUDIO',
  EVENT = 'EVENT'
}

export interface TextMessage {
  type: MessageType.TEXT;
  role: 'asr' | 'llm' | 'user'; // 'asr' from backend, 'user' for local optimistic UI
  text: string;
  emotion?: string;
}

export interface AudioMessage {
  type: MessageType.AUDIO;
  audio: string; // base64 string
}

export interface EventMessage {
  type: MessageType.EVENT;
  event: 'tts_complete' | 'tts_start';
}

export type WSMessage = TextMessage | AudioMessage | EventMessage;

export interface ChatMessage {
  id: string;
  role: 'user' | 'llm';
  text: string;
}

export interface AudioState {
  isPlaying: boolean;
  isConnected: boolean;
  hasInteracted: boolean; // For browser autoplay policy
}