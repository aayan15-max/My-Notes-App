import fs from 'fs';
import path from 'path';

export interface User {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  avatar?: string;
  createdAt: string;
}

export interface Chat {
  id: string;
  userId: string;
  title: string;
  isPinned: boolean;
  isFavorite: boolean;
  createdAt: string;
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
  userId: string;
  filename: string;
  filetype: string;
  content: string; // extracted text content
  size: number;
  createdAt: string;
}

interface DBStructure {
  users: User[];
  chats: Chat[];
  messages: Message[];
  files: UploadedFile[];
}

const DB_DIR = path.join(process.cwd(), 'database');
const DB_FILE = path.join(DB_DIR, 'db.json');

class Database {
  private data: DBStructure = {
    users: [],
    chats: [],
    messages: [],
    files: [],
  };

  constructor() {
    this.init();
  }

  private init() {
    if (!fs.existsSync(DB_DIR)) {
      fs.mkdirSync(DB_DIR, { recursive: true });
    }
    if (fs.existsSync(DB_FILE)) {
      try {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        this.data = JSON.parse(raw);
        // Ensure arrays exist
        this.data.users = this.data.users || [];
        this.data.chats = this.data.chats || [];
        this.data.messages = this.data.messages || [];
        this.data.files = this.data.files || [];
      } catch (e) {
        console.error('Error reading database file, initializing empty', e);
        this.save();
      }
    } else {
      this.save();
    }
  }

  private save() {
    try {
      fs.writeFileSync(DB_FILE, JSON.stringify(this.data, null, 2), 'utf-8');
    } catch (e) {
      console.error('Error writing database file', e);
    }
  }

  // --- Users ---
  getUsers(): User[] {
    return this.data.users;
  }

  getUserById(id: string): User | undefined {
    return this.data.users.find((u) => u.id === id);
  }

  getUserByEmail(email: string): User | undefined {
    return this.data.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  }

  createUser(user: User): User {
    this.data.users.push(user);
    this.save();
    return user;
  }

  updateUser(id: string, updates: Partial<Omit<User, 'id' | 'createdAt'>>): User | undefined {
    const user = this.getUserById(id);
    if (!user) return undefined;
    Object.assign(user, updates);
    this.save();
    return user;
  }

  deleteUser(id: string) {
    this.data.users = this.data.users.filter((u) => u.id !== id);
    this.data.chats = this.data.chats.filter((c) => c.userId !== id);
    this.data.files = this.data.files.filter((f) => f.userId !== id);
    // Messages are deleted via chat cascading, but let's clean them up by finding remaining chatIds
    const remainingChatIds = new Set(this.data.chats.map((c) => c.id));
    this.data.messages = this.data.messages.filter((m) => remainingChatIds.has(m.chatId));
    this.save();
  }

  // --- Chats ---
  getChatsByUserId(userId: string): Chat[] {
    return this.data.chats.filter((c) => c.userId === userId);
  }

  getChatById(id: string): Chat | undefined {
    return this.data.chats.find((c) => c.id === id);
  }

  createChat(chat: Chat): Chat {
    this.data.chats.push(chat);
    this.save();
    return chat;
  }

  updateChat(id: string, updates: Partial<Omit<Chat, 'id' | 'userId' | 'createdAt'>>): Chat | undefined {
    const chat = this.getChatById(id);
    if (!chat) return undefined;
    Object.assign(chat, updates);
    this.save();
    return chat;
  }

  deleteChat(id: string) {
    this.data.chats = this.data.chats.filter((c) => c.id !== id);
    this.data.messages = this.data.messages.filter((m) => m.chatId !== id);
    this.save();
  }

  clearChatsByUserId(userId: string) {
    const userChatIds = new Set(this.data.chats.filter((c) => c.userId === userId).map((c) => c.id));
    this.data.chats = this.data.chats.filter((c) => c.userId !== userId);
    this.data.messages = this.data.messages.filter((m) => !userChatIds.has(m.chatId));
    this.save();
  }

  // --- Messages ---
  getMessagesByChatId(chatId: string): Message[] {
    return this.data.messages.filter((m) => m.chatId === chatId);
  }

  createMessage(message: Message): Message {
    this.data.messages.push(message);
    this.save();
    return message;
  }

  deleteMessagesByChatId(chatId: string) {
    this.data.messages = this.data.messages.filter((m) => m.chatId !== chatId);
    this.save();
  }

  // --- Files ---
  getFilesByUserId(userId: string): UploadedFile[] {
    return this.data.files.filter((f) => f.userId === userId);
  }

  getFileById(id: string): UploadedFile | undefined {
    return this.data.files.find((f) => f.id === id);
  }

  createFile(file: UploadedFile): UploadedFile {
    this.data.files.push(file);
    this.save();
    return file;
  }

  deleteFile(id: string) {
    this.data.files = this.data.files.filter((f) => f.id !== id);
    this.save();
  }
}

export const db = new Database();
