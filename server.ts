import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import { PDFParse } from 'pdf-parse';
import mammoth from 'mammoth';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { db, User, Chat, Message, UploadedFile } from './database.js';

dotenv.config();

// Initialize Express
const app = express();
const PORT = 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'chatgpt-clone-super-secret-jwt-key-2026';

// Initialize Gemini API
const geminiApiKey = process.env.GEMINI_API_KEY;
let ai: GoogleGenAI | null = null;
if (geminiApiKey) {
  ai = new GoogleGenAI({
    apiKey: geminiApiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
} else {
  console.warn('WARNING: GEMINI_API_KEY is not defined. AI features will operate in demo simulation mode.');
}

// Multer storage in memory
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
});

// Middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Auth Middleware
interface AuthRequest extends Request {
  user?: { id: string; email: string };
}

function authenticateToken(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    req.user = decoded as { id: string; email: string };
    next();
  });
}

// ==========================================
// AUTHENTICATION ENDPOINTS
// ==========================================

// Register
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password, confirmPassword } = req.body;

    if (!name || !email || !password || !confirmPassword) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long' });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match' });
    }

    const existingUser = db.getUserByEmail(email);
    if (existingUser) {
      return res.status(400).json({ error: 'Email already registered' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const id = 'user_' + Math.random().toString(36).substr(2, 9);
    
    // Default avatar using initial
    const avatar = `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(name)}&backgroundColor=0f172a,38bdf8,4f46e5`;

    const newUser: User = {
      id,
      name,
      email,
      passwordHash,
      avatar,
      createdAt: new Date().toISOString(),
    };

    db.createUser(newUser);

    const token = jwt.sign({ id: newUser.id, email: newUser.email }, JWT_SECRET, { expiresIn: '7d' });

    res.status(201).json({
      message: 'Registration successful',
      token,
      user: { id: newUser.id, name: newUser.name, email: newUser.email, avatar: newUser.avatar },
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Registration failed' });
  }
});

// Login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = db.getUserByEmail(email);
    if (!user) {
      return res.status(400).json({ error: 'Invalid email or password' });
    }

    const validPassword = await bcrypt.compare(password, user.passwordHash);
    if (!validPassword) {
      return res.status(400).json({ error: 'Invalid email or password' });
    }

    const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '30d' }); // Extended session

    res.json({
      message: 'Login successful',
      token,
      user: { id: user.id, name: user.name, email: user.email, avatar: user.avatar },
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Login failed' });
  }
});

// Get User Profile
app.get('/api/auth/me', authenticateToken as any, (req: AuthRequest, res) => {
  const userId = req.user!.id;
  const user = db.getUserById(userId);

  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  res.json({
    id: user.id,
    name: user.name,
    email: user.email,
    avatar: user.avatar,
    createdAt: user.createdAt,
  });
});

// Update Profile
app.put('/api/auth/profile', authenticateToken as any, (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    const { name, avatar } = req.body;

    const user = db.getUserById(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const updates: Partial<User> = {};
    if (name) updates.name = name;
    if (avatar) updates.avatar = avatar;

    const updatedUser = db.updateUser(userId, updates);

    res.json({
      message: 'Profile updated successfully',
      user: {
        id: updatedUser?.id,
        name: updatedUser?.name,
        email: updatedUser?.email,
        avatar: updatedUser?.avatar,
      },
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to update profile' });
  }
});

// Change Password
app.put('/api/auth/change-password', authenticateToken as any, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current and new password are required' });
    }

    const user = db.getUserById(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const validPassword = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!validPassword) {
      return res.status(400).json({ error: 'Incorrect current password' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters long' });
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    db.updateUser(userId, { passwordHash });

    res.json({ message: 'Password changed successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to change password' });
  }
});

// Delete Account
app.delete('/api/auth/delete-account', authenticateToken as any, (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    db.deleteUser(userId);
    res.json({ message: 'Account and all related data deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to delete account' });
  }
});

// ==========================================
// CHAT ENDPOINTS
// ==========================================

// Get All Chats for current user
app.get('/api/chats', authenticateToken as any, (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    const chats = db.getChatsByUserId(userId);
    
    // Enrich chats with message count and latest message preview if needed
    const enriched = chats.map((chat) => {
      const messages = db.getMessagesByChatId(chat.id);
      return {
        ...chat,
        messageCount: messages.length,
        lastMessage: messages[messages.length - 1]?.content || '',
        lastMessageTime: messages[messages.length - 1]?.timestamp || chat.createdAt,
      };
    });

    res.json(enriched);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch chats' });
  }
});

// Create New Chat
app.post('/api/chats', authenticateToken as any, (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    const { title } = req.body;

    const newChat: Chat = {
      id: 'chat_' + Math.random().toString(36).substr(2, 9),
      userId,
      title: title || 'New Chat',
      isPinned: false,
      isFavorite: false,
      createdAt: new Date().toISOString(),
    };

    const created = db.createChat(newChat);
    res.status(201).json(created);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to create chat' });
  }
});

// Update Chat (Rename, pin, favorite)
app.put('/api/chats/:id', authenticateToken as any, (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    const chatId = req.params.id;
    const { title, isPinned, isFavorite } = req.body;

    const chat = db.getChatById(chatId);
    if (!chat || chat.userId !== userId) {
      return res.status(404).json({ error: 'Chat not found' });
    }

    const updates: Partial<Chat> = {};
    if (title !== undefined) updates.title = title;
    if (isPinned !== undefined) updates.isPinned = isPinned;
    if (isFavorite !== undefined) updates.isFavorite = isFavorite;

    const updated = db.updateChat(chatId, updates);
    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to update chat' });
  }
});

// Delete Chat
app.delete('/api/chats/:id', authenticateToken as any, (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    const chatId = req.params.id;

    const chat = db.getChatById(chatId);
    if (!chat || chat.userId !== userId) {
      return res.status(404).json({ error: 'Chat not found' });
    }

    db.deleteChat(chatId);
    res.json({ message: 'Chat deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to delete chat' });
  }
});

// Clear All Chats
app.delete('/api/chats', authenticateToken as any, (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    db.clearChatsByUserId(userId);
    res.json({ message: 'All chats cleared' });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to clear chats' });
  }
});

// ==========================================
// MESSAGE & AI GEMINI ENDPOINTS
// ==========================================

// Get Messages for Chat
app.get('/api/chats/:id/messages', authenticateToken as any, (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    const chatId = req.params.id;

    const chat = db.getChatById(chatId);
    if (!chat || chat.userId !== userId) {
      return res.status(404).json({ error: 'Chat not found' });
    }

    const messages = db.getMessagesByChatId(chatId);
    res.json(messages);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch messages' });
  }
});

// Send Message and Stream AI Response
app.post('/api/chats/:id/messages', authenticateToken as any, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    const chatId = req.params.id;
    const { content } = req.body;

    if (!content || !content.trim()) {
      return res.status(400).json({ error: 'Message content is required' });
    }

    const chat = db.getChatById(chatId);
    if (!chat || chat.userId !== userId) {
      return res.status(404).json({ error: 'Chat not found' });
    }

    // Save User Message
    const userMessage: Message = {
      id: 'msg_' + Math.random().toString(36).substr(2, 9),
      chatId,
      role: 'user',
      content,
      timestamp: new Date().toISOString(),
    };
    db.createMessage(userMessage);

    // Auto generate chat title if it's currently 'New Chat' and this is the first real message
    const previousMessages = db.getMessagesByChatId(chatId);
    if (chat.title === 'New Chat' && previousMessages.length <= 1) {
      try {
        if (ai) {
          const titleGen = await ai.models.generateContent({
            model: 'gemini-3.5-flash',
            contents: `Generate a short, descriptive 3-5 word title for a chat starting with: "${content}". Strictly reply with ONLY the title. No quotes, no markdown, no explanation.`,
          });
          const title = titleGen.text?.trim().replace(/^["']|["']$/g, '') || 'New Chat';
          db.updateChat(chatId, { title });
        } else {
          // Truncate first message
          const words = content.split(' ');
          const title = words.slice(0, 4).join(' ') + (words.length > 4 ? '...' : '');
          db.updateChat(chatId, { title });
        }
      } catch (titleError) {
        console.error('Failed to auto-generate title', titleError);
      }
    }

    // Set up Server-Sent Events headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    // Context preparation: get recent file contents for this user, if they are mentioned or for overall RAG
    const userFiles = db.getFilesByUserId(userId);
    let systemInstruction = 'You are JARVIS, a highly advanced, modern, and intelligent conversational AI assistant. Respond warmly, provide clear structure, write complete and valid markdown, format code snippets elegantly with standard syntax highlighting, and offer thorough, helpful responses.';
    
    if (userFiles.length > 0) {
      systemInstruction += '\n\nYou have access to the user\'s uploaded files. Integrate this information naturally when asked about them. Here are the user\'s uploaded files:\n';
      userFiles.forEach((file) => {
        systemInstruction += `\n--- FILE: ${file.filename} (Type: ${file.filetype}) ---\n${file.content.substring(0, 10000)}\n------------------------\n`;
      });
    }

    let assistantReply = '';

    if (ai) {
      try {
        // Prepare context messages for Gemini API
        // Filter history to last 15 messages for keeping token sizes sane
        const lastMessages = previousMessages.slice(-15);
        const geminiContents = lastMessages.map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }],
        }));

        const responseStream = await ai.models.generateContentStream({
          model: 'gemini-3.5-flash',
          contents: geminiContents,
          config: {
            systemInstruction,
          },
        });

        for await (const chunk of responseStream) {
          const chunkText = chunk.text || '';
          assistantReply += chunkText;
          // Send to client
          res.write(`data: ${JSON.stringify({ chunk: chunkText })}\n\n`);
        }
      } catch (aiError: any) {
        console.error('Gemini Stream Error:', aiError);
        const errMessage = '\n\n*(Sorry, I encountered an error streaming my response. Please check your Gemini API configuration or network connection.)*';
        assistantReply += errMessage;
        res.write(`data: ${JSON.stringify({ chunk: errMessage })}\n\n`);
      }
    } else {
      // Demo Emulation Mode: stream mock text mimicking a high-quality AI response
      const demoResponse = `Hello! I am running in **Demo Mode** because no Gemini API key is configured.

Here is a structured overview of what I can help you with:
1. **Analyze Documents**: Upload PDF, TXT, or DOCX files and I can read and answer questions about them.
2. **Coding Support**: I can output beautiful code like this:
\`\`\`js
// Quick bubble sort helper
function bubbleSort(arr) {
  let len = arr.length;
  for (let i = 0; i < len; i++) {
    for (let j = 0; j < len - i - 1; j++) {
      if (arr[j] > arr[j + 1]) {
        let temp = arr[j];
        arr[j] = arr[j + 1];
        arr[j + 1] = temp;
      }
    }
  }
  return arr;
}
\`\`\`
3. **Voice Interaction**: Use the microphone button to dictate questions, and use the text-to-speech button to hear my responses read out loud!

Let me know if you would like to connect your real API key via the Secrets panel!`;

      // Stream the response out chunk by chunk to simulate typing animation
      const chunks = demoResponse.match(/.{1,8}/g) || [demoResponse];
      for (const chunk of chunks) {
        await new Promise((resolve) => setTimeout(resolve, 40));
        assistantReply += chunk;
        res.write(`data: ${JSON.stringify({ chunk })}\n\n`);
      }
    }

    // Save Assistant Response to database
    const assistantMessage: Message = {
      id: 'msg_' + Math.random().toString(36).substr(2, 9),
      chatId,
      role: 'assistant',
      content: assistantReply,
      timestamp: new Date().toISOString(),
    };
    db.createMessage(assistantMessage);

    // Finalize stream
    res.write(`data: ${JSON.stringify({ done: true, id: assistantMessage.id })}\n\n`);
    res.end();
  } catch (error: any) {
    console.error('Error generating response:', error);
    // If headers have not been sent, return error json. Otherwise, end stream.
    if (!res.headersSent) {
      res.status(500).json({ error: error.message || 'Internal server error during chat' });
    } else {
      res.write(`data: ${JSON.stringify({ error: 'Stream interrupted due to error' })}\n\n`);
      res.end();
    }
  }
});

// Regenerate response
app.post('/api/chats/:id/regenerate', authenticateToken as any, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    const chatId = req.params.id;

    const chat = db.getChatById(chatId);
    if (!chat || chat.userId !== userId) {
      return res.status(404).json({ error: 'Chat not found' });
    }

    const messages = db.getMessagesByChatId(chatId);
    if (messages.length === 0) {
      return res.status(400).json({ error: 'No message history to regenerate from' });
    }

    // If the last message is from the assistant, remove it to regenerate.
    if (messages[messages.length - 1].role === 'assistant') {
      const lastMsg = messages[messages.length - 1];
      // Filter out that last message in database arrays in memory, then call database write
      db.deleteMessagesByChatId(chatId);
      // Re-create all preceding messages
      const preceding = messages.slice(0, -1);
      preceding.forEach(m => db.createMessage(m));
    }

    // Re-trigger generation with the updated history
    const updatedMessages = db.getMessagesByChatId(chatId);
    const lastUserMsg = updatedMessages[updatedMessages.length - 1];

    if (!lastUserMsg || lastUserMsg.role !== 'user') {
      return res.status(400).json({ error: 'Preceding message is not a user query' });
    }

    // Set up SSE
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const userFiles = db.getFilesByUserId(userId);
    let systemInstruction = 'You are JARVIS, a highly advanced conversational AI. Formulate detailed, structured responses with markdown formatting.';
    if (userFiles.length > 0) {
      systemInstruction += '\n\nAccess user files:\n';
      userFiles.forEach((f) => {
        systemInstruction += `File ${f.filename}: ${f.content.substring(0, 5000)}\n`;
      });
    }

    let assistantReply = '';

    if (ai) {
      try {
        const geminiContents = updatedMessages.map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }],
        }));

        const responseStream = await ai.models.generateContentStream({
          model: 'gemini-3.5-flash',
          contents: geminiContents,
          config: { systemInstruction },
        });

        for await (const chunk of responseStream) {
          const chunkText = chunk.text || '';
          assistantReply += chunkText;
          res.write(`data: ${JSON.stringify({ chunk: chunkText })}\n\n`);
        }
      } catch (aiError: any) {
        const err = '\n\n*(Error regenerating response.)*';
        assistantReply += err;
        res.write(`data: ${JSON.stringify({ chunk: err })}\n\n`);
      }
    } else {
      const demoResponse = `Here is a regenerated response in Demo Mode! Let's explain something interesting:

Did you know that SQLite databases are local files? In this application, we use a custom typed schema system to serialize state dynamically, which ensures 100% stability.

Feel free to ask another query or supply an API key!`;
      const chunks = demoResponse.match(/.{1,8}/g) || [demoResponse];
      for (const chunk of chunks) {
        await new Promise((resolve) => setTimeout(resolve, 30));
        assistantReply += chunk;
        res.write(`data: ${JSON.stringify({ chunk })}\n\n`);
      }
    }

    // Save Assistant Response
    const assistantMessage: Message = {
      id: 'msg_' + Math.random().toString(36).substr(2, 9),
      chatId,
      role: 'assistant',
      content: assistantReply,
      timestamp: new Date().toISOString(),
    };
    db.createMessage(assistantMessage);

    res.write(`data: ${JSON.stringify({ done: true, id: assistantMessage.id })}\n\n`);
    res.end();
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to regenerate response' });
  }
});

// ==========================================
// FILE HANDLER ENDPOINTS
// ==========================================

// Upload file & extract text
app.post('/api/files/upload', authenticateToken as any, upload.single('file'), async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    const file = req.file;

    if (!file) {
      return res.status(400).json({ error: 'No file provided' });
    }

    const filename = file.originalname;
    const ext = path.extname(filename).toLowerCase();
    let filetype = 'text';
    let extractedText = '';

    if (ext === '.pdf') {
      filetype = 'pdf';
      try {
        const parser = new PDFParse({ data: file.buffer });
        const pdfData = await parser.getText();
        extractedText = pdfData.text || '';
      } catch (pdfErr: any) {
        return res.status(400).json({ error: 'Failed to parse PDF document: ' + pdfErr.message });
      }
    } else if (ext === '.docx') {
      filetype = 'docx';
      try {
        const docResult = await mammoth.extractRawText({ buffer: file.buffer });
        extractedText = docResult.value || '';
      } catch (docxErr: any) {
        return res.status(400).json({ error: 'Failed to parse DOCX document: ' + docxErr.message });
      }
    } else if (ext === '.txt') {
      filetype = 'txt';
      extractedText = file.buffer.toString('utf-8');
    } else {
      return res.status(400).json({ error: 'Unsupported file format. Please upload .pdf, .docx, or .txt' });
    }

    if (!extractedText.trim()) {
      return res.status(400).json({ error: 'Document appears to be empty or unscannable.' });
    }

    const newFile: UploadedFile = {
      id: 'file_' + Math.random().toString(36).substr(2, 9),
      userId,
      filename,
      filetype,
      content: extractedText,
      size: file.size,
      createdAt: new Date().toISOString(),
    };

    const saved = db.createFile(newFile);

    res.status(201).json({
      message: 'File processed and uploaded successfully',
      file: {
        id: saved.id,
        filename: saved.filename,
        filetype: saved.filetype,
        size: saved.size,
        createdAt: saved.createdAt,
      },
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'File upload failed' });
  }
});

// List Files for current user
app.get('/api/files', authenticateToken as any, (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    const files = db.getFilesByUserId(userId).map((f) => ({
      id: f.id,
      filename: f.filename,
      filetype: f.filetype,
      size: f.size,
      createdAt: f.createdAt,
    }));
    res.json(files);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to list files' });
  }
});

// Delete File
app.delete('/api/files/:id', authenticateToken as any, (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    const fileId = req.params.id;

    const file = db.getFileById(fileId);
    if (!file || file.userId !== userId) {
      return res.status(404).json({ error: 'File not found' });
    }

    db.deleteFile(fileId);
    res.json({ message: 'File deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to delete file' });
  }
});

// ==========================================
// STATISTICS & METRICS
// ==========================================

app.get('/api/statistics', authenticateToken as any, (req: AuthRequest, res) => {
  try {
    const userId = req.user!.id;
    const user = db.getUserById(userId);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const chats = db.getChatsByUserId(userId);
    const files = db.getFilesByUserId(userId);
    
    let totalMessages = 0;
    let pinnedChats = 0;
    let favoriteChats = 0;

    chats.forEach((c) => {
      totalMessages += db.getMessagesByChatId(c.id).length;
      if (c.isPinned) pinnedChats++;
      if (c.isFavorite) favoriteChats++;
    });

    res.json({
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
      totalChats: chats.length,
      totalMessages,
      totalFiles: files.length,
      pinnedChats,
      favoriteChats,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to retrieve statistics' });
  }
});


// ==========================================
// VITE SETUP & STATIC SERVER
// ==========================================

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
