import React, { useEffect, useRef, useState } from 'react';
import { HelpCircle, Send, Sparkles, X } from 'lucide-react';
import type { AnalysisResults, ChatAction, ChatMessage } from '../types';
import { generateChatbotAnalysisSummary } from '../reports/narrativeEngine';

interface ChatbotWidgetProps {
  lastResults: AnalysisResults | null;
  onExecuteAction: (action: ChatAction) => void;
}

const QUICK_PROMPTS = [
  { label: 'Jelaskan Hasil Terakhir', query: 'jelaskan hasil terakhir' },
  { label: 'Import Excel', query: 'cara import excel' },
  { label: 'Mode QC 1 Sampel', query: 'cara uji qc 1 sampel' },
  { label: 'Uji Statistik & Rumus', query: 'daftar rumus statistik spss' },
];

export const ChatbotWidget: React.FC<ChatbotWidgetProps> = ({
  lastResults,
  onExecuteAction,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'model',
      text: 'Halo! Saya Panduan Lokal WebSPSS (bebas kuota AI). Tanyakan cara import Excel, arti p-value / Duncan / Friedman / Joint T2B, atau klik "Jelaskan Hasil Terakhir" untuk membaca kesimpulan analisis Anda.',
      actions: [
        { label: 'Jelaskan Hasil Terakhir', action: 'explain_last', variant: 'primary' },
        { label: 'Import Excel', action: 'open_import', variant: 'emerald' },
      ],
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isOpen]);

  const appendUserAndModel = async (userText: string) => {
    const trimmed = userText.trim();
    if (!trimmed) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');

    // Handle "Jelaskan Hasil Terakhir" directly with latest live AnalysisResults!
    const low = trimmed.toLowerCase();
    if (
      low.includes('hasil terakhir') ||
      low.includes('jelaskan hasil') ||
      low.includes('baca hasil') ||
      low.includes('ringkas hasil')
    ) {
      setMessages((prev) => [
        ...prev,
        {
          id: `m_${Date.now()}`,
          role: 'model',
          text: generateChatbotAnalysisSummary(lastResults),
          actions: lastResults
            ? [
                { label: 'Download Excel', action: 'export_excel', variant: 'emerald' },
                { label: 'Summary PDF', action: 'export_summary_pdf', variant: 'primary' },
              ]
            : [{ label: 'Jalankan Profesional', action: 'run_pro', variant: 'primary' }],
        },
      ]);
      return;
    }

    setLoading(true);
    try {
      const resp = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: trimmed }),
      });
      if (!resp.ok) throw new Error('HTTP error');
      const data = (await resp.json()) as { text?: string; actions?: ChatAction[] };
      setMessages((prev) => [
        ...prev,
        {
          id: `m_${Date.now()}`,
          role: 'model',
          text: data.text || 'Maaf, panduan belum menemukan jawaban yang cocok.',
          actions: Array.isArray(data.actions) ? data.actions : undefined,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `m_${Date.now()}`,
          role: 'model',
          text: 'Server panduan lokal sedang memuat ulang. Anda tetap bisa klik "Jelaskan Hasil Terakhir" atau tombol aksi langsung di toolbar.',
          actions: [{ label: 'Jelaskan Hasil Terakhir', action: 'explain_last', variant: 'primary' }],
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleActionClick = (act: ChatAction) => {
    if (act.action === 'explain_last') {
      void appendUserAndModel('Jelaskan Hasil Terakhir');
      return;
    }
    if (act.action === 'quick_reply' && act.payload) {
      void appendUserAndModel(act.payload);
      return;
    }
    onExecuteAction(act);
  };

  return (
    <div id="chatbotWidget" className="fixed bottom-4 right-4 z-40">
      {isOpen ? (
        <div className="w-[calc(100vw-24px)] sm:w-96 h-[470px] max-h-[78vh] flex flex-col rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
          {/* Header */}
          <div className="px-3.5 py-2.5 bg-slate-900 dark:bg-slate-950 text-white flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-blue-400" />
              <div>
                <div className="text-xs font-bold leading-tight">Panduan WebSPSS</div>
                <div className="text-[10px] text-slate-400">Asisten Lokal &middot; Tanpa Kuota AI</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Tutup Panduan"
              className="p-1 rounded hover:bg-slate-800 text-slate-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Quick Chips */}
          <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 flex gap-1.5 overflow-x-auto shrink-0">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q.label}
                type="button"
                onClick={() => void appendUserAndModel(q.query)}
                className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[10px] font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {q.label}
              </button>
            ))}
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-2.5 text-xs">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-lg px-3 py-2 whitespace-pre-line leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {m.text}
                </div>

                {m.actions && m.actions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-1.5 max-w-[92%]">
                    {m.actions.map((act, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleActionClick(act)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                          act.variant === 'emerald'
                            ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                            : act.variant === 'amber'
                              ? 'bg-amber-500 text-slate-950 hover:bg-amber-600'
                              : act.variant === 'primary'
                                ? 'bg-blue-600 text-white hover:bg-blue-700'
                                : 'bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        {act.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {loading && (
              <div className="text-[11px] text-slate-400 italic">Mencari panduan...</div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void appendUserAndModel(input);
            }}
            className="p-2 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-1.5 shrink-0"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Tanya rumus, import, atau hasil..."
              className="flex-1 h-8 px-2.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              aria-label="Kirim pesan"
              className="h-8 w-8 rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Buka Panduan WebSPSS"
          className="h-10 px-3.5 rounded-full bg-slate-900 dark:bg-blue-600 text-white shadow-lg hover:bg-slate-800 dark:hover:bg-blue-700 flex items-center gap-2 text-xs font-semibold transition-all cursor-pointer border border-white/10"
        >
          <HelpCircle className="w-4 h-4" />
          <span>Panduan</span>
        </button>
      )}
    </div>
  );
};
