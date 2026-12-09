'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Send, Trash2, Loader2, Zap, Flame, WifiOff } from 'lucide-react';

type ChatMessage = {
  role: 'user' | 'assistant';
  content: string;
  pending?: boolean;
  id?: string;
};

const STORAGE_KEY = 'femi-chat-v1';
const QUEUE_KEY = 'femi-queue-v1';

const STARTER_MESSAGES: ChatMessage[] = [
  {
    role: 'assistant',
    content:
      "Ah, you finally show face. You think say you fit drag me for argument? Abeg choose any topic sharp sharp make I finish you. I no dey fear anybody for this life. Talk now!",
  },
];

const QUICK_TOPICS = [
  'Who is the GOAT in football?',
  'Is university overrated?',
  'Phone or laptop for studying?',
  'Morning person vs night owl',
  'Naija jollof is the best',
];

function loadMessages(): ChatMessage[] {
  if (typeof window === 'undefined') return STARTER_MESSAGES;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return STARTER_MESSAGES;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    /* ignore */
  }
  return STARTER_MESSAGES;
}

function saveMessages(msgs: ChatMessage[]) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(msgs.filter((m) => !m.pending).slice(-40))
    );
  } catch {
    /* ignore quota */
  }
}

function loadQueue(): string[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveQueue(q: string[]) {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(q));
  } catch {
    /* ignore */
  }
}

export function ArgueChat() {
  const [messages, setMessages] = useState<ChatMessage[]>(STARTER_MESSAGES);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [online, setOnline] = useState(true);
  const [hydrated, setHydrated] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const processingRef = useRef(false);

  useEffect(() => {
    setMessages(loadMessages());
    setOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
    setHydrated(true);

    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    if (hydrated) saveMessages(messages);
  }, [messages, hydrated]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const callFemi = useCallback(async (text: string, history: ChatMessage[]) => {
    const res = await fetch('/api/argue-with-femi', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: text,
        history: history
          .filter((m) => !m.pending)
          .map(({ role, content }) => ({ role, content })),
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to get a reply from Femi.');
    return data.reply as string;
  }, []);

  const processQueue = useCallback(async () => {
    if (processingRef.current || !navigator.onLine) return;
    processingRef.current = true;

    try {
      let queue = loadQueue();
      while (queue.length > 0 && navigator.onLine) {
        const text = queue[0];
        setLoading(true);
        setError(null);

        try {
          const history = loadMessages();
          const reply = await callFemi(text, history);

          setMessages((prev) => {
            const withoutPending = prev.filter(
              (m) => !(m.pending && m.content === text)
            );
            const next = [
              ...withoutPending,
              { role: 'assistant' as const, content: reply },
            ];
            saveMessages(next);
            return next;
          });

          queue = queue.slice(1);
          saveQueue(queue);
        } catch (err) {
          const msg =
            err instanceof Error
              ? err.message
              : 'Something went wrong. Try again.';
          setError(msg);
          break;
        }
      }
    } finally {
      setLoading(false);
      processingRef.current = false;
    }
  }, [callFemi]);

  useEffect(() => {
    if (online && hydrated) {
      processQueue();
    }
  }, [online, hydrated, processQueue]);

  async function sendMessage(textOverride?: string) {
    const text = (textOverride ?? input).trim();
    if (!text || loading) return;

    setError(null);
    setInput('');
    if (inputRef.current) inputRef.current.style.height = 'auto';

    const userMsg: ChatMessage = {
      role: 'user',
      content: text,
      pending: !navigator.onLine,
      id: `${Date.now()}`,
    };

    const historySnapshot = messages;
    setMessages((prev) => [...prev, userMsg]);

    if (!navigator.onLine) {
      const q = loadQueue();
      q.push(text);
      saveQueue(q);
      setError('You are offline. Message queued — Femi will reply when you reconnect.');
      return;
    }

    setLoading(true);
    try {
      const reply = await callFemi(text, historySnapshot);
      setMessages((prev) => [
        ...prev.map((m) =>
          m.id === userMsg.id ? { ...m, pending: false } : m
        ),
        { role: 'assistant', content: reply },
      ]);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Something went wrong. Try again.';
      // queue for retry
      const q = loadQueue();
      q.push(text);
      saveQueue(q);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === userMsg.id ? { ...m, pending: true } : m
        )
      );
      setError(`${msg} Message saved — will retry when possible.`);
    } finally {
      setLoading(false);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  function clearChat() {
    setMessages(STARTER_MESSAGES);
    setError(null);
    setInput('');
    saveQueue([]);
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(QUEUE_KEY);
    } catch {
      /* ignore */
    }
    if (inputRef.current) inputRef.current.style.height = 'auto';
  }

  const showQuickTopics = messages.length <= 1 && !loading;
  const canSend = !loading && input.trim().length > 0;

  return (
    <div className="femi-chat">
      <div className="femi-chat-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
          <div className="femi-avatar">
            <Flame size={18} strokeWidth={2.2} />
            <span className="femi-online" />
          </div>
          <div>
            <div
              style={{
                fontWeight: 800,
                fontSize: 15,
                fontFamily: 'Manrope, sans-serif',
                letterSpacing: '-0.02em',
                color: '#24213a',
              }}
            >
              Femi
            </div>
            <div
              style={{
                fontSize: 11.5,
                color: online ? '#8b879e' : '#c2410c',
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                marginTop: 1,
              }}
            >
              {online ? (
                <>
                  <Zap size={11} color="#7857e8" />
                  Aggressive · Never backs down
                </>
              ) : (
                <>
                  <WifiOff size={11} />
                  Offline · messages will queue
                </>
              )}
            </div>
          </div>
        </div>

        <button
          onClick={clearChat}
          type="button"
          className="femi-reset-btn"
          title="Start a new argument"
        >
          <Trash2 size={13} />
          <span>New fight</span>
        </button>
      </div>

      <div className="femi-chat-messages">
        {messages.map((m, i) => {
          const isUser = m.role === 'user';
          return (
            <div
              key={m.id ?? i}
              className={`femi-bubble-wrap ${isUser ? 'user' : 'assistant'}`}
            >
              <div className="femi-bubble-label">
                {isUser ? (m.pending ? 'You · queued' : 'You') : 'Femi'}
              </div>
              <div
                className={`femi-bubble ${isUser ? 'user' : 'assistant'}`}
                style={m.pending ? { opacity: 0.72 } : undefined}
              >
                {m.content}
              </div>
            </div>
          );
        })}

        {loading && (
          <div className="femi-bubble-wrap assistant">
            <div className="femi-bubble-label">Femi</div>
            <div className="femi-typing">
              <Loader2
                size={15}
                className="animate-spin"
                style={{ color: '#7857e8' }}
              />
              Femi dey cook reply...
            </div>
          </div>
        )}

        {showQuickTopics && (
          <div className="femi-topics">
            <div className="femi-topics-label">Quick topics</div>
            {QUICK_TOPICS.map((topic) => (
              <button
                key={topic}
                type="button"
                className="femi-topic-chip"
                onClick={() => sendMessage(topic)}
                disabled={loading}
              >
                {topic}
              </button>
            ))}
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {error && <div className="femi-error">{error}</div>}

      <div className="femi-input-area">
        <div className="femi-input-row">
          <textarea
            ref={inputRef}
            className="femi-textarea"
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              e.target.style.height = 'auto';
              e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
            }}
            onKeyDown={handleKeyDown}
            placeholder={
              online
                ? 'Drop your point... Femi ready to fight'
                : 'Offline — type anyway, it will queue'
            }
            rows={1}
            disabled={loading && online}
            enterKeyHint="send"
            autoComplete="off"
          />
          <button
            onClick={() => sendMessage()}
            disabled={!canSend}
            type="button"
            aria-label="Send message"
            className={`femi-send ${canSend ? 'enabled' : 'disabled'}`}
          >
            {loading ? (
              <Loader2 size={17} className="animate-spin" />
            ) : (
              <Send size={17} />
            )}
          </button>
        </div>
        <div className="femi-hint">Enter to send · Shift+Enter for new line</div>
      </div>
    </div>
  );
}
