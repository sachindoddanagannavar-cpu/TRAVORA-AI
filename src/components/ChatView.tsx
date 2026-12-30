import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  MapPin,
  Mic,
  MicOff,
  Paperclip,
  Plus,
  Send,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { ChatMessageDTO, ChatSessionDTO } from '../types/travel.ts';

interface ChatViewProps {
  sessions: ChatSessionDTO[];
  activeSessionId: number | null;
  preferredLanguage: string;
  onSelectSession: (sessionId: number | null) => void;
  onSessionsChanged: () => void;
}

interface PendingAttachment {
  fileName: string;
  mimeType: string;
  base64Data: string;
  kind: 'image' | 'document';
}

const LANGUAGES = ['English', 'Hindi', 'Kannada', 'Tamil', 'Spanish', 'French', 'Japanese', 'German'];

const QUICK_PROMPTS = [
  'Plan a 5-day trip to Manali from Bengaluru with a budget of ₹25,000',
  'Check current weather in Kyoto and suggest indoor rain backup activities',
  'Find top authentic restaurants and quiet stays near Old Manali',
  'Compare train vs overnight bus vs flight options from Bengaluru to Hampi',
];

export function ChatView({
  sessions,
  activeSessionId,
  preferredLanguage,
  onSelectSession,
  onSessionsChanged,
}: ChatViewProps) {
  const [messages, setMessages] = useState<ChatMessageDTO[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [input, setInput] = useState('');
  const [language, setLanguage] = useState(preferredLanguage || 'English');
  const [useMapsGrounding, setUseMapsGrounding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const [listening, setListening] = useState(false);
  const [speakingId, setSpeakingId] = useState<number | null>(null);
  const [expandedTraceId, setExpandedTraceId] = useState<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    setLanguage(preferredLanguage || 'English');
  }, [preferredLanguage]);

  useEffect(() => {
    if (!activeSessionId) {
      setMessages([]);
      return;
    }
    let cancelled = false;
    setLoadingMessages(true);
    setError(null);
    authFetch(`/api/v1/chat/sessions/${activeSessionId}/messages`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not load conversation.');
        if (!cancelled) setMessages(data.messages ?? []);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load messages.');
      })
      .finally(() => {
        if (!cancelled) setLoadingMessages(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeSessionId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      setError('Please choose an image or document smaller than 6 MB.');
      return;
    }
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'text/plain'];
    if (!allowed.includes(file.type)) {
      setError('Supported formats: JPG, PNG, WEBP, PDF, or TXT.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64Data = result.includes(',') ? result.split(',')[1] : result;
      setAttachments((prev) => [
        ...prev.slice(0, 1),
        {
          fileName: file.name,
          mimeType: file.type,
          base64Data,
          kind: file.type.startsWith('image/') ? 'image' : 'document',
        },
      ]);
      setError(null);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  function toggleVoiceInput() {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setError('Voice input is not supported in this browser.');
      return;
    }
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const rec = new SpeechRec();
    rec.lang = language === 'Hindi' ? 'hi-IN' : language === 'Japanese' ? 'ja-JP' : 'en-US';
    rec.interimResults = false;
    rec.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  }

  function toggleSpeak(msg: ChatMessageDTO) {
    if (!('speechSynthesis' in window)) return;
    if (speakingId === msg.id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const cleaned = msg.content.replace(/[#*_`>|]/g, ' ').slice(0, 1500);
    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    setSpeakingId(msg.id);
    window.speechSynthesis.speak(utterance);
  }

  async function handleDeleteSession(id: number) {
    try {
      const res = await authFetch(`/api/v1/chat/sessions/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete conversation.');
      if (activeSessionId === id) onSelectSession(null);
      onSessionsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete session.');
    }
  }

  async function sendMessage(overrideText?: string) {
    const text = (overrideText ?? input).trim();
    if (!text || sending) return;
    setSending(true);
    setError(null);
    const sendingAttachments = [...attachments];
    setInput('');
    setAttachments([]);

    try {
      const res = await authFetch('/api/v1/chat', {
        method: 'POST',
        body: JSON.stringify({
          sessionId: activeSessionId ?? undefined,
          message: text,
          language,
          useMapsGrounding,
          attachments: sendingAttachments.length > 0 ? sendingAttachments : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not process your request.');
      }
      if (!activeSessionId && data.session?.id) {
        onSelectSession(data.session.id);
      }
      setMessages((prev) => [...prev, data.userMessage, data.assistantMessage]);
      onSessionsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Message failed to send.');
      setInput(text);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="grid lg:grid-cols-12 gap-5 h-[calc(100vh-8rem)] min-h-[600px]">
      {/* Sessions List */}
      <aside className="lg:col-span-3 bg-[#111827] border border-[#1E293B] rounded-xl flex flex-col overflow-hidden">
        <div className="p-4 border-b border-[#1E293B] flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold text-white">Conversations</h2>
          <button
            type="button"
            onClick={() => onSelectSession(null)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-md transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#1E293B]">
          {sessions.length === 0 ? (
            <p className="p-5 text-xs text-[#64748B] leading-relaxed">
              Your saved travel threads appear here once you send your first message.
            </p>
          ) : (
            sessions.map((s) => {
              const active = s.id === activeSessionId;
              return (
                <div
                  key={s.id}
                  className={`flex items-center gap-2 px-3 py-3 transition-colors ${
                    active ? 'bg-[#161F33] text-white' : 'text-[#CBD5E1] hover:bg-[#161F33]/60'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectSession(s.id)}
                    className="flex-1 text-left min-w-0 cursor-pointer"
                  >
                    <p className="text-xs font-medium truncate">{s.title}</p>
                    <p className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                      {new Date(s.updatedAt).toLocaleDateString()}
                    </p>
                  </button>
                  <button
                    type="button"
                    aria-label="Delete conversation"
                    onClick={() => handleDeleteSession(s.id)}
                    className="p-1.5 text-[#64748B] hover:text-red-400 transition-colors shrink-0 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* Main Chat Canvas */}
      <section className="lg:col-span-9 bg-[#111827] border border-[#1E293B] rounded-xl flex flex-col overflow-hidden">
        {/* Toolbar */}
        <div className="px-5 py-3 border-b border-[#1E293B] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-sm font-semibold text-white">
              TRAVORA AI Coordinator
            </h1>
            <p className="text-xs text-[#64748B]">
              Multi-turn travel planning with cited web &amp; place sources
            </p>
          </div>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-xs text-[#CBD5E1] cursor-pointer">
              <input
                type="checkbox"
                checked={useMapsGrounding}
                onChange={(e) => setUseMapsGrounding(e.target.checked)}
                className="rounded border-[#334155] accent-[#3B82F6]"
              />
              <span>Places focus</span>
            </label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              aria-label="Response language"
              className="bg-[#0B1120] border border-[#1E293B] rounded-md px-2.5 py-1.5 text-xs text-[#E2E8F0] focus:outline-none focus:border-[#3B82F6]"
            >
              {LANGUAGES.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {loadingMessages && (
            <div className="flex items-center justify-center py-12 text-sm text-[#94A3B8] gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-[#3B82F6]" />
              <span>Loading conversation history…</span>
            </div>
          )}

          {!loadingMessages && messages.length === 0 && !sending && (
            <div className="max-w-xl mx-auto py-8">
              <h2 className="font-display text-xl font-semibold text-white mb-2 text-center">
                Where would you like to go next?
              </h2>
              <p className="text-sm text-[#94A3B8] text-center mb-6">
                Ask for an itinerary, compare budgets, check live weather, or attach a ticket or destination photo.
              </p>
              <div className="grid sm:grid-cols-2 gap-3">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => sendMessage(q)}
                    className="text-left p-3.5 text-xs text-[#CBD5E1] hover:text-white bg-[#0B1120] hover:bg-[#161F33] border border-[#1E293B] rounded-lg transition-colors cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[88%] rounded-xl px-4 py-3 ${
                  msg.role === 'user'
                    ? 'bg-[#1D4ED8]/25 border border-[#3B82F6]/35 text-white'
                    : 'bg-[#0F172A] border border-[#1E293B] text-[#E2E8F0]'
                }`}
              >
                {msg.attachments?.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-2 text-[11px] text-[#93C5FD]">
                    {msg.attachments.map((att, idx) => (
                      <span key={`${att.fileName}-${idx}`} className="inline-flex items-center gap-1">
                        {att.kind === 'image' ? (
                          <ImageIcon className="h-3 w-3" />
                        ) : (
                          <Paperclip className="h-3 w-3" />
                        )}
                        <span>{att.fileName}</span>
                      </span>
                    ))}
                  </div>
                )}

                {msg.role === 'assistant' ? (
                  <div className="travora-prose">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
                  </div>
                ) : (
                  <p className="text-sm whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                )}

                {msg.role === 'assistant' && msg.sources?.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-[#1E293B]">
                    <p className="text-[11px] text-[#94A3B8] mb-2">Verified links &amp; citations</p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                      {msg.sources.map((src) => (
                        <a
                          key={src.url}
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-[#60A5FA] hover:text-[#93C5FD] underline underline-offset-2"
                        >
                          {src.kind === 'maps' && <MapPin className="h-3 w-3 shrink-0" />}
                          <span className="truncate max-w-[210px]">{src.title || src.url}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {msg.role === 'assistant' && (
                  <div className="mt-3 pt-2 border-t border-[#1E293B]/70 flex items-center justify-between gap-4 text-[11px] text-[#64748B]">
                    <button
                      type="button"
                      onClick={() => toggleSpeak(msg)}
                      className="inline-flex items-center gap-1.5 hover:text-[#E2E8F0] transition-colors cursor-pointer"
                    >
                      {speakingId === msg.id ? (
                        <>
                          <VolumeX className="h-3.5 w-3.5 text-[#3B82F6]" />
                          <span>Stop audio</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3.5 w-3.5" />
                          <span>Listen</span>
                        </>
                      )}
                    </button>

                    {msg.agentTrace?.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedTraceId((prev) => (prev === msg.id ? null : msg.id))
                        }
                        className="inline-flex items-center gap-1 hover:text-[#E2E8F0] transition-colors cursor-pointer"
                      >
                        <span>Agents consulted ({msg.agentTrace.length})</span>
                        {expandedTraceId === msg.id ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                )}

                {expandedTraceId === msg.id && msg.agentTrace?.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-[#1E293B] space-y-1 text-[11px] text-[#94A3B8]">
                    {msg.agentTrace.map((t, i) => (
                      <p key={`${t.agent}-${i}`}>
                        <span className="text-[#CBD5E1] font-medium">{t.agent}</span> — {t.note}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}

          {sending && (
            <div className="flex items-center gap-2.5 text-xs text-[#94A3B8] px-2">
              <Loader2 className="h-4 w-4 animate-spin text-[#3B82F6]" />
              <span>Coordinating response across travel specialists…</span>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Error banner */}
        {error && (
          <div className="mx-5 mb-2 px-4 py-2.5 rounded-lg border border-red-900/60 bg-red-950/35 text-xs text-red-200 flex items-center justify-between gap-2">
            <span>{error}</span>
            <button type="button" onClick={() => setError(null)} className="cursor-pointer">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="p-4 border-t border-[#1E293B] bg-[#0B1120] space-y-2"
        >
          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {attachments.map((att, idx) => (
                <div
                  key={`${att.fileName}-${idx}`}
                  className="inline-flex items-center gap-2 px-2.5 py-1 bg-[#161F33] border border-[#1E293B] rounded text-xs text-[#E2E8F0]"
                >
                  <span className="truncate max-w-[180px]">{att.fileName}</span>
                  <button
                    type="button"
                    onClick={() => setAttachments((p) => p.filter((_, i) => i !== idx))}
                    className="text-[#94A3B8] hover:text-white cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf,text/plain"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Attach image or travel document"
              className="p-2.5 text-[#94A3B8] hover:text-white bg-[#111827] border border-[#1E293B] rounded-lg transition-colors cursor-pointer shrink-0"
            >
              <Paperclip className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={toggleVoiceInput}
              title={listening ? 'Stop voice input' : 'Start voice input'}
              className={`p-2.5 border rounded-lg transition-colors cursor-pointer shrink-0 ${
                listening
                  ? 'text-white bg-red-600 border-red-500'
                  : 'text-[#94A3B8] hover:text-white bg-[#111827] border-[#1E293B]'
              }`}
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask TRAVORA AI about routes, itineraries, hotels, weather, or budgets…"
              className="flex-1 bg-[#111827] border border-[#1E293B] focus:border-[#3B82F6] focus:outline-none rounded-lg px-4 py-2.5 text-sm text-white placeholder-[#64748B]"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
