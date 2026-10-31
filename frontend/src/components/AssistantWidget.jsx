import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bot, Send, X, Trash2, Sparkles } from 'lucide-react';
import { assistantAPI } from '../services/api';

const GREETING = {
  id: 'greeting',
  sender: 'assistant',
  text: 'Assalam o Alaikum! Main aap ke finance portal ka assistant hoon.\nMujh se expenses, budget, projects, revenue, payroll ya approvals ke baare mein poochein — Urdu (Roman) ya English mein.',
};

// Renders **bold** segments; everything else is plain text (never raw HTML).
const renderText = (text) =>
  text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**')
      ? <strong key={i}>{part.slice(2, -2)}</strong>
      : <React.Fragment key={i}>{part}</React.Fragment>
  );

export const AssistantWidget = () => {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([GREETING]);
  const [suggestions, setSuggestions] = useState([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    if (!open || loaded) return;
    (async () => {
      try {
        const data = await assistantAPI.history();
        setMessages([GREETING, ...(data.messages || [])]);
        setSuggestions(data.suggestions || []);
      } catch {
        /* history is a convenience; the chat still works without it */
      } finally {
        setLoaded(true);
      }
    })();
  }, [open, loaded]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, busy, open]);

  const send = useCallback(async (text) => {
    const message = (text ?? input).trim();
    if (!message || busy) return;
    setInput('');
    setBusy(true);
    setMessages(prev => [...prev, { id: `u-${Date.now()}`, sender: 'user', text: message }]);
    try {
      const res = await assistantAPI.chat(message);
      setMessages(prev => [...prev, { id: `a-${Date.now()}`, sender: 'assistant', text: res.reply }]);
      if (res.suggestions) setSuggestions(res.suggestions);
    } catch (err) {
      setMessages(prev => [...prev, {
        id: `e-${Date.now()}`, sender: 'assistant', error: true,
        text: err.message || 'Sorry, something went wrong. Please try again.',
      }]);
    } finally {
      setBusy(false);
    }
  }, [input, busy]);

  const clear = async () => {
    try {
      await assistantAPI.clear();
    } catch { /* ignore */ }
    setMessages([GREETING]);
  };

  return (
    <>
      {!open && (
        <button
          onClick={() => setOpen(true)}
          aria-label="Open finance assistant"
          className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-600/30 pl-4 pr-5 py-3 hover:scale-105 transition-transform"
        >
          <Bot className="w-5 h-5" />
          <span className="text-sm font-bold hidden sm:inline">Ask AI</span>
        </button>
      )}

      {open && (
        <div
          role="dialog"
          aria-label="Finance assistant"
          className="fixed z-50 bottom-0 right-0 sm:bottom-5 sm:right-5 w-full sm:w-[26rem] h-[85vh] sm:h-[34rem] max-h-screen flex flex-col bg-white sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
        >
          <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 text-white">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4" />
              <div>
                <p className="text-sm font-extrabold leading-tight">Finance Assistant</p>
                <p className="text-[10px] text-emerald-100">Answers from your portal data only</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button onClick={clear} title="Clear conversation" aria-label="Clear conversation"
                className="p-1.5 rounded-lg hover:bg-white/15"><Trash2 className="w-4 h-4" /></button>
              <button onClick={() => setOpen(false)} aria-label="Close assistant"
                className="p-1.5 rounded-lg hover:bg-white/15"><X className="w-4 h-4" /></button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3 bg-slate-50">
            {messages.map(m => (
              <div key={m.id} className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap break-words ${
                    m.sender === 'user'
                      ? 'bg-emerald-600 text-white rounded-br-md'
                      : m.error
                        ? 'bg-rose-50 text-rose-800 border border-rose-200 rounded-bl-md'
                        : 'bg-white text-slate-800 border border-slate-200 rounded-bl-md shadow-xs'
                  }`}
                >
                  {renderText(m.text)}
                </div>
              </div>
            ))}
            {busy && (
              <div className="flex justify-start">
                <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-md px-4 py-3 text-slate-400 text-xs">
                  Soch raha hoon…
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {suggestions.length > 0 && (
            <div className="flex gap-2 overflow-x-auto px-3 py-2 border-t border-slate-200 bg-white">
              {suggestions.map(s => (
                <button key={s} onClick={() => send(s)} disabled={busy}
                  className="shrink-0 text-[11px] font-semibold px-3 py-1.5 rounded-full border border-emerald-200 text-emerald-800 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50">
                  {s}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => { e.preventDefault(); send(); }}
            className="flex items-center gap-2 p-3 border-t border-slate-200 bg-white"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={500}
              placeholder="Kitna expense hua hai?"
              aria-label="Message"
              className="input-field flex-1"
              autoFocus
            />
            <button type="submit" disabled={busy || !input.trim()} aria-label="Send"
              className="p-2.5 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-40">
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
