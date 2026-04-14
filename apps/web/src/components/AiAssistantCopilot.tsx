'use client';
import React, { useState, useEffect, useRef } from 'react';
import { X, Send, Bot, Zap } from 'lucide-react';
import './AiAssistantCopilot.css';

interface AiMessage {
  id: string;
  sender: 'ai' | 'user';
  text: string;
  action?: string;
  data?: any;
  ts: string;
}

const QUICK_PROMPTS = [
  { label: '🚦 Traffic Status',       text: 'How is traffic in Bangalore right now?' },
  { label: '🚨 Emergency Route',      text: 'Trigger an emergency ambulance route' },
  { label: '⛈️ Flood Check',          text: 'Are there any active floods?' },
  { label: '🚰 Pipe Burst Alert',     text: 'Check for underground pipe bursts' },
  { label: '♻️ Waste Status',         text: 'Waste collection status' },
  { label: '📊 City Overview',        text: 'Give me a full city overview' },
];

function formatText(text: string) {
  // Bold **text**, preserve newlines
  const parts = text.split(/(\*\*[^*]+\*\*|\n)/g);
  return parts.map((p, i) => {
    if (p.startsWith('**') && p.endsWith('**'))
      return <strong key={i}>{p.slice(2, -2)}</strong>;
    if (p === '\n') return <br key={i} />;
    return p;
  });
}

export default function AiAssistantCopilot() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput]   = useState('');
  const [messages, setMessages] = useState<AiMessage[]>([{
    id: '0', sender: 'ai', ts: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    text: '🏙️ **Bangalore Smart City Copilot online.**\n\nI have live situational awareness across traffic, emergencies, floods, water infrastructure, and waste management. Ask me anything or pick a quick action below.'
  }]);
  const [isLoading, setIsLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const time = () => new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const sendMessage = async (text: string) => {
    if (!text.trim()) return;
    const userMsg: AiMessage = { id: Date.now().toString(), sender: 'user', text, ts: time() };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);
    try {
      const res = await fetch('http://localhost:4000/api/v1/ai/chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text })
      });
      const data = await res.json();
      setMessages(prev => [...prev, { id: (Date.now()+1).toString(), sender: 'ai', text: data.reply, action: data.action, data: data.data, ts: time() }]);
      if (data.action === 'DRAW_ROUTE' && data.data) {
        window.dispatchEvent(new CustomEvent('ai_draw_route', { detail: data.data }));
      }
    } catch {
      setMessages(prev => [...prev, { id: (Date.now()+1).toString(), sender: 'ai', text: '⚠️ Connection to AI engine lost. Ensure the API is running on port 4000.', ts: time() }]);
    } finally { setIsLoading(false); }
  };

  return (
    <>
      {/* FAB trigger button */}
      <button
        onClick={() => setIsOpen(true)}
        className={`ai-copilot-btn ${isOpen ? 'hidden' : ''}`}
        title="Open AI Copilot"
      >
        <Bot size={24} />
        <span className="ai-fab-label">Copilot</span>
        <span className="ai-fab-pulse" />
      </button>

      {/* Chat panel */}
      <div className={`ai-copilot-panel ${isOpen ? 'open' : ''}`}>

        {/* Header */}
        <div className="ai-header">
          <div className="ai-header-left">
            <div className="ai-avatar">
              <Zap size={16} color="#06b6d4" strokeWidth={2.5} />
            </div>
            <div>
              <h3 className="ai-title">Smart City Copilot</h3>
              <p className="ai-status"><span className="ai-pulse" />Live — Bangalore Grid</p>
            </div>
          </div>
          <button onClick={() => setIsOpen(false)} className="ai-close-btn" title="Close">
            <X size={18} />
          </button>
        </div>

        {/* Messages */}
        <div className="ai-messages">
          {messages.map(m => (
            <div key={m.id} className={`ai-message-row ${m.sender}`}>
              {m.sender === 'ai' && (
                <div className="ai-msg-avatar"><Bot size={13} /></div>
              )}
              <div className="ai-bubble">
                <div className="ai-bubble-text">{formatText(m.text)}</div>
                {m.action === 'DRAW_ROUTE' && (
                  <div className="ai-action-box">
                    📍 Route injected to city map
                  </div>
                )}
                <div className="ai-bubble-ts">{m.ts}</div>
              </div>
            </div>
          ))}

          {isLoading && (
            <div className="ai-message-row ai">
              <div className="ai-msg-avatar"><Bot size={13} /></div>
              <div className="ai-bubble">
                <div className="ai-typing"><span /><span /><span /></div>
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Quick prompts */}
        <div className="ai-quick-prompts">
          {QUICK_PROMPTS.map(p => (
            <button key={p.text} onClick={() => sendMessage(p.text)} className="ai-quick-btn" disabled={isLoading}>
              {p.label}
            </button>
          ))}
        </div>

        {/* Input */}
        <div className="ai-input-area">
          <form onSubmit={e => { e.preventDefault(); sendMessage(input); }} className="ai-form">
            <input
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder="Ask about traffic, emergencies, floods…"
              className="ai-input"
              disabled={isLoading}
            />
            <button type="submit" disabled={!input.trim() || isLoading} className="ai-submit">
              <Send size={15} />
            </button>
          </form>
        </div>
      </div>
    </>
  );
}
