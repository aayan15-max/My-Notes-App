import React, { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import { 
  Bot, Send, Sparkles, Mic, MicOff, Volume2, Copy, 
  RefreshCw, Check, StopCircle, ArrowDown, FileText, Download, 
  HelpCircle, VolumeX, Pause, Play, AlertCircle
} from 'lucide-react';
import { Message, Chat, UploadedFile } from '../types';

interface ChatWindowProps {
  token: string;
  activeChat: Chat | null;
  messages: Message[];
  loadingAI: boolean;
  onSendMessage: (text: string) => Promise<void>;
  onRegenerateResponse: () => void;
  onStopGeneration: () => void;
  uploadedFiles: UploadedFile[];
}

export default function ChatWindow({
  token,
  activeChat,
  messages,
  loadingAI,
  onSendMessage,
  onRegenerateResponse,
  onStopGeneration,
  uploadedFiles
}: ChatWindowProps) {
  const [inputText, setInputText] = useState('');
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  
  // Voice Input States
  const [isListening, setIsListening] = useState(false);
  const [recognition, setRecognition] = useState<any>(null);
  
  // Voice Output States
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Initialize browser speech recognition if supported
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      const rec = new SpeechRecognition();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = 'en-US';

      rec.onresult = (event: any) => {
        let interimTranscript = '';
        let finalTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript;
          } else {
            interimTranscript += event.results[i][0].transcript;
          }
        }

        if (finalTranscript) {
          setInputText((prev) => prev + (prev ? ' ' : '') + finalTranscript);
        }
      };

      rec.onerror = (e: any) => {
        console.error('Speech recognition error', e);
        setIsListening(false);
      };

      rec.onend = () => {
        setIsListening(false);
      };

      setRecognition(rec);
    }
  }, []);

  // Scroll logic
  useEffect(() => {
    scrollToBottom();
  }, [messages, loadingAI]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleScroll = () => {
    if (!scrollContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current;
    // Show scroll down button if we are scrolled up more than 300px
    setShowScrollBtn(scrollHeight - scrollTop - clientHeight > 300);
  };

  // Submit message
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || loadingAI) return;
    onSendMessage(inputText.trim());
    setInputText('');
  };

  // Speech Recognition toggler
  const toggleListening = () => {
    if (!recognition) {
      alert('Speech Recognition is not supported or permitted in this browser.');
      return;
    }

    if (isListening) {
      recognition.stop();
      setIsListening(false);
    } else {
      try {
        recognition.start();
        setIsListening(true);
      } catch (err) {
        console.error('Error starting recognition', err);
      }
    }
  };

  // Speech Synthesis: Read response
  const speakResponse = (messageId: string, text: string) => {
    if (!('speechSynthesis' in window)) {
      alert('Text to speech is not supported in this browser.');
      return;
    }

    // If currently speaking this message, toggle pause/play
    if (speakingMessageId === messageId) {
      if (window.speechSynthesis.speaking) {
        if (isPaused) {
          window.speechSynthesis.resume();
          setIsPaused(false);
        } else {
          window.speechSynthesis.pause();
          setIsPaused(true);
        }
        return;
      }
    }

    // Cancel current speaking
    window.speechSynthesis.cancel();
    
    // Clean markdown syntax for cleaner speaking
    const cleanText = text
      .replace(/[\#\*\_`\[\]]/g, '') // remove markdown characters
      .substring(0, 1000); // chunk to reasonable length

    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.onend = () => {
      setSpeakingMessageId(null);
      setIsPaused(false);
    };
    utterance.onerror = () => {
      setSpeakingMessageId(null);
      setIsPaused(false);
    };

    setSpeakingMessageId(messageId);
    setIsPaused(false);
    window.speechSynthesis.speak(utterance);
  };

  const stopSpeaking = () => {
    window.speechSynthesis.cancel();
    setSpeakingMessageId(null);
    setIsPaused(false);
  };

  // Copy code / message helper
  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedMessageId(id);
    setTimeout(() => setCopiedMessageId(null), 2000);
  };

  // CHAT EXPORTS
  const exportChat = (format: 'txt' | 'md' | 'pdf') => {
    if (!activeChat || messages.length === 0) return;

    let content = '';
    const filename = `${activeChat.title.toLowerCase().replace(/\s+/g, '_')}_export`;

    if (format === 'txt') {
      content = `CONVERSATION: ${activeChat.title}\n`;
      content += `EXPORT DATE: ${new Date().toLocaleDateString()}\n`;
      content += `==========================================\n\n`;
      messages.forEach((m) => {
        const role = m.role === 'user' ? 'USER' : 'ASSISTANT';
        content += `[${new Date(m.timestamp).toLocaleTimeString()}] ${role}:\n${m.content}\n\n`;
      });
      downloadFile(content, 'text/plain', `${filename}.txt`);
    } else if (format === 'md') {
      content = `# ${activeChat.title}\n\n`;
      content += `*Exported on ${new Date().toLocaleDateString()}*\n\n`;
      messages.forEach((m) => {
        const role = m.role === 'user' ? 'User' : 'Assistant';
        content += `### **${role}** *(${new Date(m.timestamp).toLocaleTimeString()})*\n\n${m.content}\n\n---\n\n`;
      });
      downloadFile(content, 'text/markdown', `${filename}.md`);
    } else if (format === 'pdf') {
      // Create a gorgeous printable HTML viewport, which browsers can print or print-to-PDF flawlessly!
      const html = `
        <!DOCTYPE html>
        <html>
        <head>
          <title>${activeChat.title}</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 40px; color: #1e293b; max-width: 800px; margin: 0 auto; line-height: 1.6; }
            h1 { font-size: 28px; border-bottom: 2px solid #e2e8f0; padding-bottom: 12px; margin-bottom: 24px; color: #0f172a; }
            .meta { font-size: 13px; color: #64748b; margin-bottom: 30px; }
            .msg { margin-bottom: 24px; padding: 15px; border-radius: 12px; background: #f8fafc; }
            .user { border-left: 4px solid #10b981; background: #f0fdf4; }
            .assistant { border-left: 4px solid #3b82f6; }
            .role { font-weight: bold; font-size: 14px; margin-bottom: 6px; text-transform: uppercase; }
            .role-user { color: #047857; }
            .role-assistant { color: #1d4ed8; }
            .time { font-size: 11px; color: #94a3b8; font-weight: normal; margin-left: 10px; }
            .content { font-size: 15px; white-space: pre-wrap; }
          </style>
        </head>
        <body>
          <h1>${activeChat.title}</h1>
          <div class="meta">Exported from JARVIS on ${new Date().toLocaleDateString()}</div>
          ${messages.map(m => `
            <div class="msg ${m.role}">
              <div class="role role-${m.role}">
                ${m.role === 'user' ? 'User' : 'Assistant'}
                <span class="time">${new Date(m.timestamp).toLocaleTimeString()}</span>
              </div>
              <div class="content">${m.content.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</div>
            </div>
          `).join('')}
          <script>window.print();</script>
        </body>
        </html>
      `;
      downloadFile(html, 'text/html', `${filename}_print.html`);
    }
  };

  const downloadFile = (content: string, mimeType: string, filename: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-50 dark:bg-slate-950 transition-colors duration-300 relative">
      
      {/* Header */}
      <div className="h-16 border-b border-slate-200 dark:border-slate-900 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md px-6 flex items-center justify-between z-10">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-10 h-10 bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 rounded-xl flex items-center justify-center flex-shrink-0 border border-emerald-500/10">
            <Bot className="w-5.5 h-5.5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-800 dark:text-white truncate" id="chat-header-title">
              {activeChat ? activeChat.title : 'Select or Start a Conversation'}
            </h3>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
              <Sparkles className="w-3 h-3 text-emerald-500 fill-emerald-500/15" />
              Gemini 3.5 Turbo Active
            </p>
          </div>
        </div>

        {/* Exporter Controls */}
        {activeChat && messages.length > 0 && (
          <div className="flex items-center gap-2" id="exporter-controls-container">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider hidden sm:inline">Export:</span>
            <button
              onClick={() => exportChat('md')}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 flex items-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-850 cursor-pointer transition"
              title="Export as Markdown"
            >
              <FileText className="w-3.5 h-3.5" />
              MD
            </button>
            <button
              onClick={() => exportChat('txt')}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 flex items-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-850 cursor-pointer transition"
              title="Export as TXT"
            >
              <FileText className="w-3.5 h-3.5" />
              TXT
            </button>
            <button
              onClick={() => exportChat('pdf')}
              className="px-2.5 py-1.5 rounded-lg border border-emerald-500/20 dark:border-emerald-500/20 hover:border-emerald-500 text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/5 flex items-center gap-1 cursor-pointer transition"
              title="Print / Save PDF"
            >
              <Download className="w-3.5 h-3.5" />
              PDF
            </button>
          </div>
        )}
      </div>

      {/* Messages Scroll View */}
      <div 
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-4 md:px-8 py-6 space-y-6"
        id="messages-scroll-container"
      >
        {!activeChat ? (
          /* Blank Slate Welcome */
          <div className="h-full flex flex-col justify-center items-center max-w-xl mx-auto text-center space-y-6 px-4 animate-fade-in">
            <div className="w-16 h-16 bg-emerald-500/10 rounded-3xl flex items-center justify-center text-emerald-500 border border-emerald-500/15 shadow-inner">
              <Bot className="w-10 h-10" />
            </div>
            <div className="space-y-2">
              <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">How can I help you today?</h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Start a private chat, upload documents for context scanning, or dictate using the audio dictates panel!
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
              <div className="p-4 rounded-2xl border border-slate-200/60 dark:border-slate-850 bg-white dark:bg-slate-900 text-left space-y-1">
                <h4 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-blue-500" /> Document Q&A
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Upload TXT, PDF, or Word files. Ask me to summarize or extract key metrics easily.
                </p>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200/60 dark:border-slate-850 bg-white dark:bg-slate-900 text-left space-y-1">
                <h4 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                  <Mic className="w-3.5 h-3.5 text-emerald-500" /> Dictation Ready
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Use the dictation bar to speak your queries directly, with auto-generating text.
                </p>
              </div>
            </div>
          </div>
        ) : messages.length === 0 ? (
          /* Empty Chat Welcome */
          <div className="h-full flex flex-col justify-center items-center max-w-lg mx-auto text-center space-y-4 py-12">
            <div className="w-12 h-12 bg-emerald-500/5 dark:bg-emerald-500/10 rounded-2xl flex items-center justify-center text-emerald-500">
              <Sparkles className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">This conversation is empty</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Send a query below. If you have uploaded documents, I will naturally scan them to tailor my answers.
            </p>
          </div>
        ) : (
          /* Message List */
          <div className="max-w-3xl mx-auto space-y-6">
            {messages.map((m) => {
              const isUser = m.role === 'user';
              const isSpeaking = speakingMessageId === m.id;

              return (
                <div 
                  key={m.id} 
                  className={`flex gap-4 items-start ${
                    isUser ? 'justify-end' : 'justify-start'
                  } animate-fade-in`}
                >
                  {/* Bot Avatar (only for Assistant) */}
                  {!isUser && (
                    <div className="w-8.5 h-8.5 rounded-xl bg-emerald-500 flex items-center justify-center text-white flex-shrink-0 shadow-md shadow-emerald-500/10">
                      <Bot className="w-5 h-5" />
                    </div>
                  )}

                  {/* Message Bubble */}
                  <div className={`relative max-w-[85%] group ${
                    isUser 
                      ? 'bg-emerald-600 dark:bg-emerald-700 text-white rounded-2xl rounded-tr-none px-4.5 py-3 shadow-md' 
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 rounded-2xl rounded-tl-none px-5 py-4 shadow-sm'
                  }`}>
                    
                    {/* Role Tag & Time */}
                    <div className="flex items-center gap-2 mb-1 text-[10px] font-bold uppercase tracking-wider opacity-60">
                      <span>{isUser ? 'User' : 'Assistant'}</span>
                      <span>•</span>
                      <span>{new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>

                    {/* Content */}
                    <div className={`markdown-body ${isUser ? 'text-white' : ''}`}>
                      {isUser ? (
                        <p className="whitespace-pre-wrap">{m.content}</p>
                      ) : (
                        <ReactMarkdown>{m.content}</ReactMarkdown>
                      )}
                    </div>

                    {/* Action Panel for message */}
                    <div className="mt-3.5 pt-2 border-t border-slate-100 dark:border-slate-800/60 flex items-center gap-3 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => handleCopy(m.content, m.id)}
                        className={`p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 transition flex items-center gap-1 text-[10px] font-semibold cursor-pointer`}
                        title="Copy text"
                      >
                        {copiedMessageId === m.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                            <span className="text-emerald-500">Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>

                      {!isUser && (
                        <button
                          onClick={() => speakResponse(m.id, m.content)}
                          className={`p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 transition flex items-center gap-1 text-[10px] font-semibold cursor-pointer`}
                          title="Read out loud"
                        >
                          {isSpeaking ? (
                            isPaused ? (
                              <>
                                <Play className="w-3.5 h-3.5 text-emerald-500 animate-pulse" />
                                <span className="text-emerald-500">Resume</span>
                              </>
                            ) : (
                              <>
                                <Pause className="w-3.5 h-3.5 text-rose-500 animate-pulse" />
                                <span className="text-rose-500">Pause</span>
                              </>
                            )
                          ) : (
                            <>
                              <Volume2 className="w-3.5 h-3.5" />
                              <span>Speak</span>
                            </>
                          )}
                        </button>
                      )}

                      {isSpeaking && (
                        <button
                          onClick={stopSpeaking}
                          className="p-1 rounded hover:bg-rose-50 dark:hover:bg-rose-950/20 text-rose-500 hover:text-rose-600 transition flex items-center gap-1 text-[10px] font-bold cursor-pointer"
                        >
                          <VolumeX className="w-3.5 h-3.5" />
                          Stop TTS
                        </button>
                      )}
                    </div>
                  </div>

                  {/* User Avatar (only for User) */}
                  {isUser && (
                    <div className="w-8.5 h-8.5 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 flex-shrink-0">
                      <img src={(window as any).currentUserAvatar || 'https://api.dicebear.com/7.x/initials/svg?seed=User'} alt="User" className="w-full h-full object-cover" />
                    </div>
                  )}
                </div>
              );
            })}

            {/* Typing Dots / AI Generating Loader */}
            {loadingAI && (
              <div className="flex gap-4 items-start animate-pulse">
                <div className="w-8.5 h-8.5 rounded-xl bg-emerald-500 flex items-center justify-center text-white flex-shrink-0">
                  <Bot className="w-5 h-5" />
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl rounded-tl-none px-5 py-4 shadow-sm flex flex-col gap-2">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">JARVIS is thinking...</span>
                  <div className="flex gap-1.5 items-center py-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 typing-dot" />
                    <span className="w-2 h-2 rounded-full bg-emerald-500 typing-dot" />
                    <span className="w-2 h-2 rounded-full bg-emerald-500 typing-dot" />
                  </div>
                  <button
                    onClick={onStopGeneration}
                    className="flex items-center gap-1 self-start px-2.5 py-1 rounded bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 text-[10px] font-bold transition mt-1"
                  >
                    <StopCircle className="w-3.5 h-3.5 animate-spin" />
                    Stop Stream Generation
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Floating Scroll to Bottom trigger */}
      {showScrollBtn && (
        <button
          onClick={scrollToBottom}
          className="absolute bottom-28 right-8 p-3 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xl text-slate-600 dark:text-slate-300 hover:text-emerald-500 transition-all hover:scale-105 hover:-translate-y-0.5 z-20 cursor-pointer animate-bounce"
        >
          <ArrowDown className="w-5 h-5" />
        </button>
      )}

      {/* User Input & Audio Controls area */}
      {activeChat && (
        <div className="p-4 border-t border-slate-200 dark:border-slate-900 bg-white dark:bg-slate-900/60 backdrop-blur-md">
          {/* Audio waveforms if listening */}
          {isListening && (
            <div className="flex items-center justify-center gap-2 mb-3 bg-emerald-500/5 py-2.5 px-4 rounded-xl border border-emerald-500/10 animate-pulse">
              <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">Listening to voice dictate... Speak now.</span>
              <div className="flex items-center gap-0.5 h-4">
                <span className="w-0.75 h-3 bg-emerald-500 rounded audio-bar" />
                <span className="w-0.75 h-4 bg-emerald-500 rounded audio-bar" />
                <span className="w-0.75 h-2.5 bg-emerald-500 rounded audio-bar" />
                <span className="w-0.75 h-4 bg-emerald-500 rounded audio-bar" />
              </div>
            </div>
          )}

          <div className="max-w-3xl mx-auto flex flex-col gap-2.5">
            <form onSubmit={handleSubmit} className="flex gap-2.5 items-center">
              {/* Voice dictation button */}
              <button
                type="button"
                onClick={toggleListening}
                className={`p-3.5 rounded-xl border cursor-pointer transition ${
                  isListening
                    ? 'bg-rose-500/15 border-rose-500 text-rose-500'
                    : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-500 hover:text-slate-800 hover:border-slate-300 dark:hover:border-slate-700 dark:hover:text-white'
                }`}
                title={isListening ? "Stop Listening" : "Start Voice Listening / Dictate"}
              >
                {isListening ? <MicOff className="w-5 h-5 animate-pulse" /> : <Mic className="w-5 h-5" />}
              </button>

              <div className="flex-1 relative">
                <input
                  id="input-chat-query"
                  type="text"
                  placeholder={
                    uploadedFiles.length > 0 
                      ? "Ask a question about your uploaded documents..." 
                      : "Type a query, code question, or speak your request..."
                  }
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  className="w-full pl-4 pr-12 py-3.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 text-sm focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                />
                
                <button
                  type="submit"
                  disabled={!inputText.trim() || loadingAI}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-40 disabled:hover:bg-emerald-600 hover:scale-105 transition cursor-pointer flex items-center justify-center"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </form>

            {/* Quick Action controls (Regenerate, Stop, Clear) */}
            {messages.length > 0 && (
              <div className="flex items-center justify-center gap-4 text-xs">
                <button
                  onClick={onRegenerateResponse}
                  disabled={loadingAI}
                  className="flex items-center gap-1.5 font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white transition disabled:opacity-50"
                  id="btn-chat-regenerate"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Regenerate Last Response
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
