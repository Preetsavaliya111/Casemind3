import React, { useState } from 'react';
import {
  CopilotConversation,
  CopilotMessage,
  Incident,
  KnowledgeArticle,
} from '../types';
import {
  Sparkles,
  Plus,
  Send,
  Globe,
  BookOpen,
  ShieldCheck,
  MessageSquare,
  AlertCircle,
  Loader2,
  Trash2,
} from 'lucide-react';
import { Badge, Button, Card } from './ui';

interface CopilotViewProps {
  incidents: Incident[];
  activeIncident: Incident;
  onSelectIncidentContext: (id: string) => void;
  knowledgeArticles: KnowledgeArticle[];
  messages: CopilotMessage[];
  onSendMessage: (text: string, useSearchGrounding?: boolean) => void;
  onClearMessages?: () => void;
  isGenerating: boolean;
}

const SUGGESTED_QUESTIONS = [
  'Analyze probable root cause and distinguish verified facts from hypotheses.',
  'Which historical incidents or runbooks match this failure pattern?',
  'What are the safest immediate mitigation steps and verification gates?',
  'Draft an executive status update for stakeholders.',
];

function renderFormattedText(text: string) {
  // Lightweight safe renderer for code blocks and bold headings
  const segments = text.split(/(```[\s\S]*?```)/g);
  return segments.map((seg, idx) => {
    if (seg.startsWith('```') && seg.endsWith('```')) {
      const inner = seg.slice(3, -3).replace(/^[a-z]+\n/, '');
      return (
        <pre
          key={idx}
          className="my-2 p-3 rounded-lg bg-[#090D16] border border-[var(--cm-border)] text-[11px] font-mono text-[#38BDF8] overflow-x-auto"
        >
          {inner}
        </pre>
      );
    }
    return (
      <div key={idx} className="whitespace-pre-wrap leading-relaxed">
        {seg}
      </div>
    );
  });
}

export const CopilotView: React.FC<CopilotViewProps> = ({
  incidents,
  activeIncident,
  onSelectIncidentContext,
  knowledgeArticles,
  messages,
  onSendMessage,
  onClearMessages,
  isGenerating,
}) => {
  const [inputText, setInputText] = useState('');
  const [useSearchGrounding, setUseSearchGrounding] = useState(false);
  const [conversations, setConversations] = useState<CopilotConversation[]>([
    {
      id: 'conv-default',
      title: `${activeIncident.id} Investigation`,
      incidentId: activeIncident.id,
      updatedAt: 'Active',
      messages,
    },
  ]);
  const [activeConvId, setActiveConvId] = useState('conv-default');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || isGenerating) return;
    onSendMessage(inputText.trim(), useSearchGrounding);
    setInputText('');
  };

  const handleNewConversation = () => {
    const id = `conv-${Date.now()}`;
    setConversations((prev) => [
      {
        id,
        title: `New Thread (${activeIncident.id})`,
        incidentId: activeIncident.id,
        updatedAt: 'Just now',
        messages: [],
      },
      ...prev,
    ]);
    setActiveConvId(id);
  };

  const handleDeleteConversation = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setConversations((prev) => {
      const remaining = prev.filter((c) => c.id !== id);
      if (remaining.length === 0) {
        const freshId = `conv-${Date.now()}`;
        setActiveConvId(freshId);
        onClearMessages?.();
        return [
          {
            id: freshId,
            title: `${activeIncident.id} Investigation`,
            incidentId: activeIncident.id,
            updatedAt: 'New',
            messages: [],
          },
        ];
      }
      if (activeConvId === id) {
        setActiveConvId(remaining[0].id);
      }
      return remaining;
    });
  };

  const relatedKb = knowledgeArticles.filter(
    (k) =>
      k.relatedIncidents.includes(activeIncident.id) ||
      k.tags.some((t) => activeIncident.title.toLowerCase().includes(t.toLowerCase()))
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-5 h-[calc(100vh-8.5rem)] min-h-[560px]">
      {/* Conversation & Context Sidebar */}
      <Card className="p-4 flex flex-col gap-4 overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--cm-text-muted)] font-mono">
            Conversations
          </h2>
          <Button variant="secondary" size="sm" onClick={handleNewConversation}>
            <Plus className="w-3.5 h-3.5" />
            New
          </Button>
        </div>

        <div className="space-y-1.5">
          {conversations.map((conv) => (
            <div
              key={conv.id}
              onClick={() => setActiveConvId(conv.id)}
              className={`w-full text-left p-2.5 rounded-lg text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer group ${
                activeConvId === conv.id
                  ? 'bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/30'
                  : 'text-[var(--cm-text-secondary)] hover:bg-[var(--cm-bg-elevated)] border border-transparent'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold truncate">{conv.title}</div>
                  <div className="text-[10px] text-[var(--cm-text-muted)] font-mono">
                    {conv.updatedAt}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={(e) => handleDeleteConversation(conv.id, e)}
                title="Delete chat thread"
                aria-label={`Delete ${conv.title}`}
                className="p-1 rounded text-[var(--cm-text-muted)] hover:text-[#F87171] hover:bg-[#EF4444]/15 opacity-70 group-hover:opacity-100 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        {/* Incident Context Selector */}
        <div className="pt-3 border-t border-[var(--cm-border)] space-y-2" data-tour="copilot-context">
          <label className="block text-[10px] font-mono uppercase text-[var(--cm-text-muted)]">
            Active Incident Context
          </label>
          <select
            value={activeIncident.id}
            onChange={(e) => onSelectIncidentContext(e.target.value)}
            aria-label="Select incident context for Copilot"
            className="w-full rounded-lg bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)] px-2.5 py-2 text-xs text-[var(--cm-text-primary)]"
          >
            {incidents.map((inc) => (
              <option key={inc.id} value={inc.id}>
                {inc.id} · {inc.service}
              </option>
            ))}
          </select>
        </div>

        {/* Relevant Knowledge References */}
        <div className="pt-3 border-t border-[var(--cm-border)] space-y-2">
          <div className="text-[10px] font-mono uppercase text-[var(--cm-text-muted)] flex items-center gap-1.5">
            <BookOpen className="w-3 h-3 text-[#38BDF8]" />
            Grounded KB References ({relatedKb.length})
          </div>
          <div className="space-y-1.5">
            {(relatedKb.length > 0 ? relatedKb : knowledgeArticles.slice(0, 2)).map((kb) => (
              <div
                key={kb.id}
                className="p-2 rounded-lg bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)] text-[11px]"
              >
                <div className="font-semibold text-[var(--cm-text-primary)] truncate">
                  {kb.title}
                </div>
                <div className="text-[10px] font-mono text-[var(--cm-text-muted)]">
                  {kb.category}
                </div>
              </div>
            ))}
          </div>
        </div>
      </Card>

      {/* Main Chat Area */}
      <Card className="lg:col-span-3 flex flex-col overflow-hidden">
        {/* Top Bar */}
        <div className="px-5 py-3.5 border-b border-[var(--cm-border)] bg-[var(--cm-bg-secondary)] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#6366F1]/20 text-[#818CF8] flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-[var(--cm-text-primary)]">
                CaseMind AI SRE Copilot
              </h1>
              <p className="text-[11px] font-mono text-[var(--cm-text-muted)]">
                Context: {activeIncident.id} ({activeIncident.service}) · Evidence-Grounded RAG
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onClearMessages && (
              <Button variant="ghost" size="sm" onClick={onClearMessages} title="Clear chat messages" data-tour="copilot-clear">
                <Trash2 className="w-3.5 h-3.5 text-[#F87171]" />
                <span>Clear Chat</span>
              </Button>
            )}
            <Badge variant="success">
              <ShieldCheck className="w-3 h-3" />
              Prompt-Injection Guarded
            </Badge>
            <button
              onClick={() => setUseSearchGrounding(!useSearchGrounding)}
              data-tour="copilot-grounding"
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono border cursor-pointer transition-colors ${
                useSearchGrounding
                  ? 'bg-[#38BDF8]/15 text-[#38BDF8] border-[#38BDF8]/40'
                  : 'bg-[var(--cm-bg-card)] text-[var(--cm-text-secondary)] border-[var(--cm-border)]'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Web Grounding: {useSearchGrounding ? 'ON' : 'OFF'}</span>
            </button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-3xl rounded-2xl px-4 py-3 text-xs space-y-2 ${
                  msg.sender === 'user'
                    ? 'bg-[#6366F1] text-white'
                    : 'bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)] text-[var(--cm-text-primary)]'
                }`}
              >
                {renderFormattedText(msg.text)}

                {msg.citations && msg.citations.length > 0 && (
                  <div className="pt-2 border-t border-[var(--cm-border)] flex flex-wrap gap-1.5">
                    {msg.citations.map((c, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded bg-[var(--cm-bg-card)] border border-[var(--cm-border)] text-[10px] font-mono text-[#38BDF8]"
                      >
                        [{Math.round(c.confidence * 100)}%] {c.title}
                      </span>
                    ))}
                  </div>
                )}

                <div className="text-[10px] opacity-60 font-mono">{msg.timestamp}</div>
              </div>
            </div>
          ))}

          {isGenerating && (
            <div className="flex items-center gap-2 text-xs text-[var(--cm-text-secondary)] font-mono">
              <Loader2 className="w-4 h-4 animate-spin text-[#6366F1]" />
              <span>Synthesizing evidence from incident telemetry and knowledge base...</span>
            </div>
          )}
        </div>

        {/* Suggested Prompts + Input */}
        <div className="p-4 border-t border-[var(--cm-border)] bg-[var(--cm-bg-secondary)] space-y-3">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                onClick={() => onSendMessage(q, useSearchGrounding)}
                disabled={isGenerating}
                className="px-3 py-1.5 rounded-full bg-[var(--cm-bg-card)] hover:bg-[var(--cm-bg-elevated)] border border-[var(--cm-border)] text-[11px] text-[var(--cm-text-secondary)] whitespace-nowrap cursor-pointer transition-colors"
              >
                {q}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="flex gap-2">
            <input
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={`Ask Copilot about ${activeIncident.id} (${activeIncident.service})...`}
              className="flex-1 rounded-xl bg-[var(--cm-bg-card)] border border-[var(--cm-border)] px-4 py-2.5 text-xs text-[var(--cm-text-primary)] focus:outline-none focus:border-[#6366F1]"
            />
            <Button type="submit" variant="primary" size="md" loading={isGenerating}>
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </Button>
          </form>

          <div className="flex items-center gap-1.5 text-[10px] text-[var(--cm-text-muted)]">
            <AlertCircle className="w-3 h-3" />
            <span>
              AI Copilot cannot autonomously execute production mutations. All runbook changes require explicit human RBAC approval.
            </span>
          </div>
        </div>
      </Card>
    </div>
  );
};
