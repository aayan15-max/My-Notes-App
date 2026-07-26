export interface User {
  id: string;
  name: string;
  email: string;
  avatar: string;
  createdAt: string;
}

export interface Chat {
  id: string;
  userId: string;
  title: string;
  isPinned: boolean;
  isFavorite: boolean;
  createdAt: string;
  messageCount?: number;
  lastMessage?: string;
  lastMessageTime?: string;
}

export interface Message {
  id: string;
  chatId: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface UploadedFile {
  id: string;
  filename: string;
  filetype: string;
  size: number;
  createdAt: string;
}

export interface Statistics {
  name: string;
  email: string;
  createdAt: string;
  totalChats: number;
  totalMessages: number;
  totalFiles: number;
  pinnedChats: number;
  favoriteChats: number;
}
