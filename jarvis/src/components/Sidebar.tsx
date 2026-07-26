import React, { useState, useRef } from 'react';
import { 
  Plus, MessageSquare, Search, LogOut, User, FolderOpen, 
  Trash2, Pin, Star, Edit3, Check, X, FileText, Upload, 
  Sparkles, Sun, Moon, ChevronLeft, ChevronRight, AlertCircle, RefreshCw
} from 'lucide-react';
import { Chat, UploadedFile } from '../types';

interface SidebarProps {
  token: string;
  chats: Chat[];
  activeChatId: string | null;
  uploadedFiles: UploadedFile[];
  onSelectChat: (id: string) => void;
  onNewChat: () => void;
  onRenameChat: (id: string, newTitle: string) => void;
  onTogglePinChat: (id: string) => void;
  onToggleFavChat: (id: string) => void;
  onDeleteChat: (id: string) => void;
  onClearChats: () => void;
  onUploadFile: (file: File) => Promise<void>;
  onDeleteFile: (id: string) => void;
  user: { name: string; email: string; avatar: string } | null;
  onOpenProfile: () => void;
  onLogout: () => void;
  isDark: boolean;
  toggleTheme: () => void;
  isCollapsed: boolean;
  setIsCollapsed: (collapsed: boolean) => void;
}

export default function Sidebar({
  token,
  chats,
  activeChatId,
  uploadedFiles,
  onSelectChat,
  onNewChat,
  onRenameChat,
  onTogglePinChat,
  onToggleFavChat,
  onDeleteChat,
  onClearChats,
  onUploadFile,
  onDeleteFile,
  user,
  onOpenProfile,
  onLogout,
  isDark,
  toggleTheme,
  isCollapsed,
  setIsCollapsed
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingChatId, setEditingChatId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Filter and search chats
  const filteredChats = chats.filter((chat) => 
    chat.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const pinnedChats = filteredChats.filter((chat) => chat.isPinned);
  const favoriteChats = filteredChats.filter((chat) => chat.isFavorite && !chat.isPinned);
  const recentChats = filteredChats.filter((chat) => !chat.isPinned && !chat.isFavorite);

  // Handle renaming submit
  const handleRenameSubmit = (chatId: string) => {
    if (editTitle.trim()) {
      onRenameChat(chatId, editTitle.trim());
    }
    setEditingChatId(null);
    setEditTitle('');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setUploadError('');
    try {
      await onUploadFile(file);
    } catch (err: any) {
      setUploadError(err.message || 'Upload failed');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Drag and drop events for file uploads
  const [dragOver, setDragOver] = useState(false);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = () => {
    setDragOver(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      setUploading(true);
      setUploadError('');
      try {
        await onUploadFile(file);
      } catch (err: any) {
        setUploadError(err.message || 'Upload failed');
      } finally {
        setUploading(false);
      }
    }
  };

  if (isCollapsed) {
    return (
      <div className="h-full w-14 flex flex-col justify-between items-center bg-slate-950 border-r border-slate-900/60 py-4 text-slate-400 z-10 transition-all duration-300">
        <div className="flex flex-col items-center gap-4 w-full">
          {/* Logo / Expand trigger */}
          <button
            onClick={() => setIsCollapsed(false)}
            className="p-2.5 rounded-xl bg-slate-900 text-emerald-500 hover:text-emerald-400 hover:bg-slate-800 border border-slate-850 transition flex items-center justify-center cursor-pointer"
            title="Expand Sidebar"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          {/* Direct actions */}
          <button
            onClick={onNewChat}
            className="p-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white shadow-md hover:scale-105 transition flex items-center justify-center cursor-pointer"
            title="New Chat"
          >
            <Plus className="w-5 h-5" />
          </button>
        </div>

        {/* Bottom compact controls */}
        <div className="flex flex-col items-center gap-3 w-full">
          <button
            onClick={toggleTheme}
            className="p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 transition flex items-center justify-center cursor-pointer text-slate-300"
            title={isDark ? "Light Mode" : "Dark Mode"}
          >
            {isDark ? <Sun className="w-4.5 h-4.5 text-amber-500" /> : <Moon className="w-4.5 h-4.5 text-indigo-400" />}
          </button>

          <button
            onClick={onOpenProfile}
            className="w-9 h-9 rounded-xl overflow-hidden border border-slate-800 hover:border-emerald-500 hover:scale-105 transition cursor-pointer"
            title="Open Profile"
          >
            <img src={user?.avatar} alt="Profile" className="w-full h-full object-cover" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full w-72 flex flex-col bg-slate-950 text-slate-100 border-r border-slate-900/60 z-10 transition-all duration-300 select-none relative">
      
      {/* Sidebar Header */}
      <div className="p-4 flex items-center justify-between border-b border-slate-900">
        <h2 className="text-md font-bold tracking-tight text-white flex items-center gap-1.5 font-sans">
          <span className="p-1 rounded-lg bg-emerald-500 text-white flex items-center justify-center">
            <Sparkles className="w-3.5 h-3.5 fill-white" />
          </span>
          JARVIS
        </h2>
        <button
          onClick={() => setIsCollapsed(true)}
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-900 border border-slate-900 transition cursor-pointer"
          title="Collapse Sidebar"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>

      {/* New Chat Button */}
      <div className="p-3">
        <button
          id="btn-sidebar-new-chat"
          onClick={onNewChat}
          className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 hover:-translate-y-0.5 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/10 cursor-pointer transition-all duration-200"
        >
          <Plus className="w-4 h-4" />
          New Conversation
        </button>
      </div>

      {/* Conversation Search */}
      <div className="px-3 mb-2.5">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            id="input-sidebar-search"
            type="text"
            placeholder="Search conversations..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-900/60 border border-slate-900 hover:border-slate-850 focus:border-emerald-500 rounded-xl text-slate-200 placeholder-slate-500 focus:outline-none text-xs transition"
          />
        </div>
      </div>

      {/* Conversations List (Scrollable Area) */}
      <div className="flex-1 overflow-y-auto px-2 space-y-4 py-2">
        {/* Pinned Chats */}
        {pinnedChats.length > 0 && (
          <div className="space-y-1">
            <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider px-2.5 flex items-center gap-1">
              <Pin className="w-3 h-3 text-emerald-500" /> Pinned
            </h4>
            {pinnedChats.map((chat) => renderChatRow(chat))}
          </div>
        )}

        {/* Favorite Chats */}
        {favoriteChats.length > 0 && (
          <div className="space-y-1">
            <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider px-2.5 flex items-center gap-1">
              <Star className="w-3 h-3 text-amber-500 fill-amber-500/20" /> Favorites
            </h4>
            {favoriteChats.map((chat) => renderChatRow(chat))}
          </div>
        )}

        {/* Recent Chats */}
        <div className="space-y-1">
          {chats.length > 0 && (pinnedChats.length > 0 || favoriteChats.length > 0) && (
            <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider px-2.5">
              Recent Conversations
            </h4>
          )}
          {chats.length === 0 ? (
            <div className="p-4 text-center text-xs text-slate-500">
              No chat logs found. Click New Conversation to get started!
            </div>
          ) : recentChats.length > 0 ? (
            recentChats.map((chat) => renderChatRow(chat))
          ) : (
            filteredChats.length === 0 && (
              <div className="p-4 text-center text-xs text-slate-500">
                No conversations match your search.
              </div>
            )
          )}
        </div>
      </div>

      {/* Document Drawer / File Section */}
      <div 
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`p-3 border-t border-slate-900 bg-slate-950/60 transition-colors ${
          dragOver ? 'bg-emerald-500/5 border-emerald-500/25' : ''
        }`}
      >
        <div className="flex items-center justify-between mb-2">
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
            <FolderOpen className="w-3.5 h-3.5 text-blue-400" />
            Uploaded Documents ({uploadedFiles.length})
          </h4>
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-900 border border-slate-900 transition-colors cursor-pointer"
            title="Upload Document"
          >
            {uploading ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-500" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
          </button>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".pdf,.docx,.txt"
            className="hidden"
          />
        </div>

        {uploadError && (
          <div className="mb-2 text-[10px] text-rose-500 flex items-center gap-1 bg-rose-500/10 p-1.5 rounded-lg border border-rose-500/10">
            <AlertCircle className="w-3 h-3 flex-shrink-0" />
            <span>{uploadError}</span>
          </div>
        )}

        {/* Files Mini List */}
        {uploadedFiles.length > 0 ? (
          <div className="max-h-24 overflow-y-auto space-y-1">
            {uploadedFiles.map((file) => (
              <div 
                key={file.id} 
                className="group flex items-center justify-between p-2 rounded-lg bg-slate-900/60 border border-slate-900 hover:border-slate-850 text-slate-300"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <FileText className="w-3.5 h-3.5 text-blue-400 flex-shrink-0" />
                  <span className="text-[10px] truncate max-w-[150px] font-medium" title={file.filename}>
                    {file.filename}
                  </span>
                </div>
                <button
                  onClick={() => onDeleteFile(file.id)}
                  className="p-1 rounded-md text-slate-500 hover:text-rose-400 opacity-0 group-hover:opacity-100 hover:bg-rose-500/10 transition-all cursor-pointer"
                  title="Remove Document"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-3 border border-dashed border-slate-900 rounded-xl text-center">
            <p className="text-[9px] text-slate-500">
              Drag & Drop PDF/TXT/DOCX files here to enable Document Chat & Q&A.
            </p>
          </div>
        )}
      </div>

      {/* Footer / Account Section */}
      <div className="p-3 border-t border-slate-900 bg-slate-950 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-1.5">
          <button
            onClick={toggleTheme}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-900 border border-slate-900 cursor-pointer transition flex-1 flex justify-center"
            title={isDark ? "Light Mode" : "Dark Mode"}
          >
            {isDark ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4 text-indigo-400" />}
          </button>
          
          <button
            onClick={onClearChats}
            className="p-2 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 border border-slate-900 hover:border-rose-500/10 cursor-pointer transition flex-1 flex justify-center"
            title="Clear All Conversations"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-between p-2 rounded-xl bg-slate-900/50 border border-slate-900/80">
          <button 
            onClick={onOpenProfile}
            className="flex items-center gap-2 min-w-0 group cursor-pointer text-left flex-1"
          >
            <div className="w-8.5 h-8.5 rounded-lg overflow-hidden border border-slate-800 group-hover:border-emerald-500 transition-colors">
              <img src={user?.avatar} alt="Avatar" className="w-full h-full object-cover" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-white truncate leading-tight group-hover:text-emerald-400 transition-colors">{user?.name}</p>
              <p className="text-[10px] text-slate-500 truncate leading-none mt-0.5">{user?.email}</p>
            </div>
          </button>
          
          <button
            onClick={onLogout}
            className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-all cursor-pointer"
            title="Log Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  // Helper renderer for chat rows
  function renderChatRow(chat: Chat) {
    const isActive = activeChatId === chat.id;
    const isEditing = editingChatId === chat.id;

    return (
      <div
        key={chat.id}
        className={`group relative flex items-center justify-between p-2.5 rounded-xl border transition-all ${
          isActive 
            ? 'bg-slate-900 border-slate-800 text-white font-medium' 
            : 'border-transparent text-slate-400 hover:bg-slate-900/40 hover:text-slate-200'
        }`}
      >
        <button
          onClick={() => !isEditing && onSelectChat(chat.id)}
          className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
          disabled={isEditing}
        >
          <MessageSquare className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-emerald-500' : 'text-slate-500'}`} />
          {isEditing ? (
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleRenameSubmit(chat.id);
                if (e.key === 'Escape') setEditingChatId(null);
              }}
              autoFocus
              className="w-full bg-slate-950 border border-emerald-500/50 rounded px-1 text-xs py-0.5 text-white focus:outline-none"
            />
          ) : (
            <div className="truncate text-xs leading-normal">
              {chat.title}
            </div>
          )}
        </button>

        {/* Action Controls */}
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          {isEditing ? (
            <>
              <button
                onClick={() => handleRenameSubmit(chat.id)}
                className="p-0.5 hover:text-emerald-500 transition cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setEditingChatId(null)}
                className="p-0.5 hover:text-rose-400 transition cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => {
                  setEditingChatId(chat.id);
                  setEditTitle(chat.title);
                }}
                className="p-0.5 hover:text-white transition cursor-pointer"
                title="Rename Conversation"
              >
                <Edit3 className="w-3 h-3" />
              </button>
              <button
                onClick={() => onTogglePinChat(chat.id)}
                className={`p-0.5 transition cursor-pointer ${chat.isPinned ? 'text-emerald-400 hover:text-emerald-300' : 'hover:text-white'}`}
                title={chat.isPinned ? "Unpin Conversation" : "Pin Conversation"}
              >
                <Pin className="w-3 h-3" />
              </button>
              <button
                onClick={() => onToggleFavChat(chat.id)}
                className={`p-0.5 transition cursor-pointer ${chat.isFavorite ? 'text-amber-400 hover:text-amber-300' : 'hover:text-white'}`}
                title={chat.isFavorite ? "Remove from Favorites" : "Mark as Favorite"}
              >
                <Star className={`w-3 h-3 ${chat.isFavorite ? 'fill-amber-400' : ''}`} />
              </button>
              <button
                onClick={() => onDeleteChat(chat.id)}
                className="p-0.5 hover:text-rose-400 transition cursor-pointer"
                title="Delete Conversation"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </>
          )}
        </div>
      </div>
    );
  }
}
