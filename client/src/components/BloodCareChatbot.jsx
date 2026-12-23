import React, { useState, useRef, useEffect } from 'react';

const API_BASE =
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_API_URL ||
  'http://localhost:5000/api/v1';

const QUICK_PROMPTS = [
  'O+ blood compatibility?',
  'Donor eligibility rules',
  'STAT emergency protocol',
  'Post-donation care tips',
];

function BloodCareAIEmblem({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="bcRing" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fb7185" />
          <stop offset="50%" stopColor="#ef4444" />
          <stop offset="100%" stopColor="#14b8a6" />
        </linearGradient>
        <linearGradient id="bcDrop" x1="20" y1="10" x2="20" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fda4af" />
          <stop offset="100%" stopColor="#e11d48" />
        </linearGradient>
      </defs>
      {/* Meta-style segmented glowing outer ring */}
      <circle
        cx="20"
        cy="20"
        r="16.5"
        stroke="url(#bcRing)"
        strokeWidth="3.2"
        strokeDasharray="18 5 10 5 16 5"
        strokeLinecap="round"
      />
      {/* Blood drop */}
      <path
        d="M20 10.5C20 10.5 13.5 17.6 13.5 22.3C13.5 25.9 16.4 28.8 20 28.8C23.6 28.8 26.5 25.9 26.5 22.3C26.5 17.6 20 10.5 20 10.5Z"
        fill="url(#bcDrop)"
      />
      {/* AI sparkle */}
      <path
        d="M28.5 9.5L29.4 11.8L31.7 12.7L29.4 13.6L28.5 15.9L27.6 13.6L25.3 12.7L27.6 11.8L28.5 9.5Z"
        fill="#5eead4"
      />
    </svg>
  );
}

function formatMessage(text) {
  return String(text)
    .split(/(\*\*.*?\*\*)/g)
    .map((part, i) =>
      part.startsWith('**') && part.endsWith('**') ? (
        <strong key={i} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      ) : (
        part
      )
    );
}

export default function BloodCareChatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content:
        'Hi! Main **BloodCare AI** hoon 🩸\nBlood compatibility, donor eligibility, ya STAT emergency workflow ke baare mein kuch bhi poochho.',
    },
  ]);

  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading, isOpen]);

  const sendMessage = async (textOverride) => {
    const text = (textOverride ?? input).trim();
    if (!text || loading) return;

    const userMsg = { role: 'user', content: text };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch(`${API_BASE}/ai/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          message: text,
          history: nextMessages.slice(-6),
        }),
      });

      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content:
            data?.reply ||
            'Sorry, abhi response nahi aa paya. Thodi der baad dubara try karo.',
        },
      ]);
    } catch (_err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content:
            '⚠️ Backend se connect nahi ho paya. Check karo Express server port 5000 par chal raha hai.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3 font-sans">
      {/* Chat Window */}
      {isOpen && (
        <div className="w-[360px] sm:w-[390px] h-[510px] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
          {/* Header */}
          <div className="bg-[#0f1f38] text-white px-4 py-3.5 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-slate-900/80 border border-white/10 flex items-center justify-center">
                <BloodCareAIEmblem size={26} />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-sm tracking-tight">BloodCare AI</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-teal-500/20 text-teal-300 font-medium">
                    Advisory
                  </span>
                </div>
                <p className="text-[11px] text-slate-300">
                  Clinical &amp; Donor Guidance
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-slate-300 hover:text-white transition cursor-pointer"
              aria-label="Close BloodCare AI"
            >
              ✕
            </button>
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50"
          >
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[84%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-line shadow-xs ${
                    msg.role === 'user'
                      ? 'bg-[#0f1f38] text-white rounded-br-sm'
                      : 'bg-white text-slate-800 border border-slate-200 rounded-bl-sm'
                  }`}
                >
                  {msg.role === 'user' ? msg.content : formatMessage(msg.content)}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-xs text-slate-500 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-bounce" />
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-bounce [animation-delay:150ms]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-bounce [animation-delay:300ms]" />
                </div>
              </div>
            )}
          </div>

          {/* Quick Prompt Chips */}
          <div className="px-3 py-2 bg-white border-t border-slate-100 flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendMessage(q)}
                disabled={loading}
                className="text-[11px] px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200/70 transition cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-3 bg-white border-t border-slate-200 flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask BloodCare AI..."
              className="flex-1 text-sm px-3.5 py-2 rounded-xl bg-slate-100 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/40"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-sm font-medium transition cursor-pointer"
            >
              Send
            </button>
          </form>
        </div>
      )}

      {/* Meta-AI Style Floating Launcher Button */}
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        title="Ask BloodCare AI"
        aria-label="Open BloodCare AI Advisory"
        className="group relative w-14 h-14 rounded-2xl bg-[#111c30] hover:bg-[#162540] border border-white/15 shadow-[0_8px_28px_rgba(225,29,72,0.35)] flex items-center justify-center transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer"
      >
        <span className="transition-transform duration-300 group-hover:rotate-12">
          <BloodCareAIEmblem size={34} />
        </span>
        {/* Subtle online indicator dot */}
        <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-teal-400 border-2 border-white" />
      </button>
    </div>
  );
}