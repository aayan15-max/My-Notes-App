import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import ChatWindow from './components/ChatWindow';
import AuthPage from './components/AuthPage';
import ProfileModal from './components/ProfileModal';
import { Chat, Message, UploadedFile } from './types';
import { Bot, Sparkles } from 'lucide-react';

export default function App() {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<{ id: string; name: string; email: string; avatar: string } | null>(null);
  const [isDark, setIsDark] = useState(true);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);

  // Core Data States
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  
  // Loading states
  const [loadingChats, setLoadingChats] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [loadingAI, setLoadingAI] = useState(false);
  
  // Controller to abort AI streaming if clicked
  const abortControllerRef = useRef<AbortController | null>(null);

  // Initialize session state and preferences
  useEffect(() => {
    // Check local storage for existing session
    const storedToken = localStorage.getItem('chat_jwt_token');
    const storedUser = localStorage.getItem('chat_user_info');
    if (storedToken && storedUser) {
      setToken(storedToken);
      setUser(JSON.parse(storedUser));
    }

    // Theme initialization
    const storedTheme = localStorage.getItem('chat_theme') || 'dark';
    const isDarkTheme = storedTheme === 'dark';
    setIsDark(isDarkTheme);
    if (isDarkTheme) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, []);

  // Fetch data when token is loaded/changed
  useEffect(() => {
    if (token) {
      fetchChats();
      fetchFiles();
    }
  }, [token]);

  // Handle active chat message loading
  useEffect(() => {
    if (token && activeChatId) {
      fetchMessages(activeChatId);
    } else {
      setMessages([]);
    }
  }, [activeChatId, token]);

  // Keep global avatar ref up to date for chat bubble rendering
  useEffect(() => {
    if (user?.avatar) {
      (window as any).currentUserAvatar = user.avatar;
    }
  }, [user]);

  // Theme Toggler
  const toggleTheme = () => {
    const nextTheme = !isDark;
    setIsDark(nextTheme);
    if (nextTheme) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('chat_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('chat_theme', 'light');
    }
  };

  // Auth Success Callback
  const handleAuthSuccess = (newToken: string, newUser: { id: string; name: string; email: string; avatar: string }) => {
    setToken(newToken);
    setUser(newUser);
  };

  // Log Out Callback
  const handleLogout = () => {
    localStorage.removeItem('chat_jwt_token');
    localStorage.removeItem('chat_user_info');
    setToken(null);
    setUser(null);
    setChats([]);
    setActiveChatId(null);
    setMessages([]);
    setUploadedFiles([]);
  };

  // ==========================================
  // API INTEGRATIONS
  // ==========================================

  // Fetch Conversations List
  const fetchChats = async () => {
    setLoadingChats(true);
    try {
      const res = await fetch('/api/chats', {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        // Sort: Pinned first, then sorted by latest message or creation date descending
        const sorted = data.sort((a: Chat, b: Chat) => {
          if (a.isPinned && !b.isPinned) return -1;
          if (!a.isPinned && b.isPinned) return 1;
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        });
        setChats(sorted);
      }
    } catch (e) {
      console.error('Error fetching chats', e);
    } finally {
      setLoadingChats(false);
    }
  };

  // Fetch Message Logs for Chat
  const fetchMessages = async (chatId: string) => {
    setLoadingMessages(true);
    try {
      const res = await fetch(`/api/chats/${chatId}/messages`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setMessages(data);
      }
    } catch (e) {
      console.error('Error fetching messages', e);
    } finally {
      setLoadingMessages(false);
    }
  };

  // Fetch Uploaded Documents
  const fetchFiles = async () => {
    try {
      const res = await fetch('/api/files', {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setUploadedFiles(data);
      }
    } catch (e) {
      console.error('Error fetching files', e);
    }
  };

  // Create New Conversation
  const handleNewChat = async () => {
    try {
      const res = await fetch('/api/chats', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ title: 'New Chat' }),
      });
      if (res.ok) {
        const newChat = await res.json();
        setChats((prev) => [newChat, ...prev]);
        setActiveChatId(newChat.id);
      }
    } catch (e) {
      console.error('Failed to create chat', e);
    }
  };

  // Rename Conversation Title
  const handleRenameChat = async (id: string, newTitle: string) => {
    try {
      const res = await fetch(`/api/chats/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ title: newTitle }),
      });
      if (res.ok) {
        const updated = await res.json();
        setChats((prev) => prev.map((c) => (c.id === id ? updated : c)));
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Pin Conversation
  const handleTogglePinChat = async (id: string) => {
    const target = chats.find((c) => c.id === id);
    if (!target) return;
    try {
      const res = await fetch(`/api/chats/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ isPinned: !target.isPinned }),
      });
      if (res.ok) {
        await fetchChats(); // Refresh list to automatically apply sorting
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Favorite Conversation
  const handleToggleFavChat = async (id: string) => {
    const target = chats.find((c) => c.id === id);
    if (!target) return;
    try {
      const res = await fetch(`/api/chats/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ isFavorite: !target.isFavorite }),
      });
      if (res.ok) {
        await fetchChats();
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Delete Conversation Logs
  const handleDeleteChat = async (id: string) => {
    if (!confirm('Are you sure you want to delete this conversation?')) return;
    try {
      const res = await fetch(`/api/chats/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (res.ok) {
        setChats((prev) => prev.filter((c) => c.id !== id));
        if (activeChatId === id) {
          setActiveChatId(null);
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Clear All Conversation History
  const handleClearChats = async () => {
    if (!confirm('Are you absolutely sure you want to clear ALL conversations? This cannot be undone.')) return;
    try {
      const res = await fetch('/api/chats', {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (res.ok) {
        setChats([]);
        setActiveChatId(null);
        setMessages([]);
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Upload Document
  const handleUploadFile = async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);

    const res = await fetch('/api/files/upload', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}` },
      body: formData,
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Failed to upload document');
    }

    await fetchFiles(); // Reload files drawer
  };

  // Delete Document
  const handleDeleteFile = async (id: string) => {
    try {
      const res = await fetch(`/api/files/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (res.ok) {
        setUploadedFiles((prev) => prev.filter((f) => f.id !== id));
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Send Message with Token-Streaming
  const handleSendMessage = async (text: string) => {
    if (!activeChatId) return;

    // Instantly append user message to local logs for high responsiveness
    const localUserMsg: Message = {
      id: 'local_usr_' + Math.random().toString(36).substr(2, 9),
      chatId: activeChatId,
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, localUserMsg]);
    setLoadingAI(true);

    // Initialize abort controller
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const response = await fetch(`/api/chats/${activeChatId}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ content: text }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || 'Server error occurred during generation');
      }

      // Initialize local stream reply message
      const localStreamMsgId = 'stream_ai_' + Math.random().toString(36).substr(2, 9);
      let streamContent = '';

      setMessages((prev) => [
        ...prev,
        {
          id: localStreamMsgId,
          chatId: activeChatId,
          role: 'assistant',
          content: '',
          timestamp: new Date().toISOString(),
        },
      ]);

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      while (reader) {
        const { done, value } = await reader.read();
        if (done) break;

        const textChunk = decoder.decode(value);
        // Split chunk lines (server SSE writes: data: { ... }\n\n)
        const lines = textChunk.split('\n');
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const rawJSON = line.substring(6).trim();
            try {
              const parsed = JSON.parse(rawJSON);
              if (parsed.chunk) {
                streamContent += parsed.chunk;
                // Live typing update
                setMessages((prev) =>
                  prev.map((m) => (m.id === localStreamMsgId ? { ...m, content: streamContent } : m))
                );
              }
              if (parsed.done && parsed.id) {
                // Finalize local message with real server ID
                setMessages((prev) =>
                  prev.map((m) => (m.id === localStreamMsgId ? { ...m, id: parsed.id } : m))
                );
              }
            } catch (e) {
              // Parse error ignored
            }
          }
        }
      }

      // Refresh chats list to update recent items and auto title summary
      await fetchChats();
    } catch (err: any) {
      if (err.name === 'AbortError') {
        console.log('Stream generation aborted by user');
      } else {
        console.error('AI message stream failed', err);
        // Append visual error message inside chat
        setMessages((prev) => [
          ...prev,
          {
            id: 'err_ai_' + Math.random(),
            chatId: activeChatId,
            role: 'assistant',
            content: `*(Generation Error: ${err.message || 'Check your internet connection or Gemini API limits.'})*`,
            timestamp: new Date().toISOString(),
          },
        ]);
      }
    } finally {
      setLoadingAI(false);
      abortControllerRef.current = null;
    }
  };

  // Regenerate last AI response
  const handleRegenerateResponse = async () => {
    if (!activeChatId || messages.length === 0) return;

    setLoadingAI(true);
    const controller = new AbortController();
    abortControllerRef.current = controller;

    // Locally remove the last assistant message if it exists
    const lastMsg = messages[messages.length - 1];
    let localHistory = [...messages];
    if (lastMsg.role === 'assistant') {
      localHistory.pop();
      setMessages(localHistory);
    }

    try {
      const response = await fetch(`/api/chats/${activeChatId}/regenerate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error('Regeneration failed');
      }

      const localStreamMsgId = 'stream_ai_reg_' + Math.random();
      let streamContent = '';

      setMessages((prev) => [
        ...prev,
        {
          id: localStreamMsgId,
          chatId: activeChatId,
          role: 'assistant',
          content: '',
          timestamp: new Date().toISOString(),
        },
      ]);

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      while (reader) {
        const { done, value } = await reader.read();
        if (done) break;

        const textChunk = decoder.decode(value);
        const lines = textChunk.split('\n');
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const rawJSON = line.substring(6).trim();
            try {
              const parsed = JSON.parse(rawJSON);
              if (parsed.chunk) {
                streamContent += parsed.chunk;
                setMessages((prev) =>
                  prev.map((m) => (m.id === localStreamMsgId ? { ...m, content: streamContent } : m))
                );
              }
              if (parsed.done && parsed.id) {
                setMessages((prev) =>
                  prev.map((m) => (m.id === localStreamMsgId ? { ...m, id: parsed.id } : m))
                );
              }
            } catch (e) {}
          }
        }
      }
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        console.error(err);
      }
    } finally {
      setLoadingAI(false);
      abortControllerRef.current = null;
    }
  };

  // Cancel ongoing AI generation
  const handleStopGeneration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      setLoadingAI(false);
      abortControllerRef.current = null;
    }
  };

  // ==========================================
  // RENDER INTERFACES
  // ==========================================

  // If user is not authenticated, render auth view
  if (!token) {
    return (
      <AuthPage 
        onAuthSuccess={handleAuthSuccess} 
        isDark={isDark} 
        toggleTheme={toggleTheme} 
      />
    );
  }

  const activeChat = chats.find((c) => c.id === activeChatId) || null;

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 transition-colors duration-300">
      
      {/* Collapsible Sidebar */}
      <Sidebar
        token={token}
        chats={chats}
        activeChatId={activeChatId}
        uploadedFiles={uploadedFiles}
        onSelectChat={setActiveChatId}
        onNewChat={handleNewChat}
        onRenameChat={handleRenameChat}
        onTogglePinChat={handleTogglePinChat}
        onToggleFavChat={handleToggleFavChat}
        onDeleteChat={handleDeleteChat}
        onClearChats={handleClearChats}
        onUploadFile={handleUploadFile}
        onDeleteFile={handleDeleteFile}
        user={user}
        onOpenProfile={() => setShowProfileModal(true)}
        onLogout={handleLogout}
        isDark={isDark}
        toggleTheme={toggleTheme}
        isCollapsed={isSidebarCollapsed}
        setIsCollapsed={setIsSidebarCollapsed}
      />

      {/* Main ChatWindow Panel */}
      <ChatWindow
        token={token}
        activeChat={activeChat}
        messages={messages}
        loadingAI={loadingAI}
        onSendMessage={handleSendMessage}
        onRegenerateResponse={handleRegenerateResponse}
        onStopGeneration={handleStopGeneration}
        uploadedFiles={uploadedFiles}
      />

      {/* Profile & Analytics Settings Overlay */}
      {showProfileModal && (
        <ProfileModal
          token={token}
          onClose={() => setShowProfileModal(false)}
          onLogout={handleLogout}
          onAvatarUpdate={(newAvatar) => {
            if (user) setUser({ ...user, avatar: newAvatar });
          }}
          onNameUpdate={(newName) => {
            if (user) setUser({ ...user, name: newName });
          }}
        />
      )}
    </div>
  );
}

// Add simple useRef import if missing inside module scope
import { useRef } from 'react';
