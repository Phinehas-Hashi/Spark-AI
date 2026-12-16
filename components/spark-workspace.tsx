"use client";

import { useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import {
  Activity, ArrowUp, AudioLines, Bot, BrainCircuit, ChevronRight, CircleHelp,
  Code2, FileText, FolderOpen, Globe2, History, Layers3, Menu, MessageSquare,
  MoreHorizontal, Paperclip, Plus, Send, Settings2, Sparkles, WandSparkles,
  X, Zap
} from "lucide-react";

const navigation = [
  { label: "Workspace", icon: MessageSquare, section: "MAIN" },
  { label: "Model Hub", icon: Layers3, section: "MAIN" },
  { label: "AI Studio", icon: WandSparkles, section: "MAIN" },
  { label: "Knowledge Base", icon: FolderOpen, section: "WORKSPACE" },
  { label: "AI Agents", icon: Bot, section: "WORKSPACE" },
  { label: "History", icon: History, section: "WORKSPACE" },
  { label: "Usage", icon: Activity, section: "MANAGE" },
  { label: "Settings", icon: Settings2, section: "MANAGE" }
];

const prompts = [
  { icon: Code2, title: "Build something", text: "Write, debug and improve code" },
  { icon: FileText, title: "Write anything", text: "Create clear, polished content" },
  { icon: Globe2, title: "Explore a topic", text: "Research and understand ideas" },
  { icon: BrainCircuit, title: "Think it through", text: "Plan, reason and solve problems" }
];

export default function SparkWorkspace() {
  const [active, setActive] = useState("Workspace");
  const [mobileNav, setMobileNav] = useState(false);
  const [prompt, setPrompt] = useState("");
  const { messages, sendMessage, setMessages, status, error, stop } = useChat({
    transport: new DefaultChatTransport({ api: "/api/chat" })
  });

  const submit = () => {
    const text = prompt.trim();
    if (!text || status !== "ready") return;
    void sendMessage({ text });
    setPrompt("");
  };

  const newConversation = () => {
    stop();
    setMessages([]);
    setPrompt("");
    setActive("Workspace");
    setMobileNav(false);
  };

  return (
    <main className="app-shell">
      {mobileNav && <button aria-label="Close navigation" className="mobile-scrim" onClick={() => setMobileNav(false)} />}
      <aside className={`sidebar ${mobileNav ? "sidebar-open" : ""}`}>
        <div className="brand-row">
          <div className="brand-mark"><Sparkles size={19} strokeWidth={1.8} /></div>
          <div className="brand-name">spark<span>ai</span><small>BY SPARK STACK</small></div>
          <button className="icon-button sidebar-close" aria-label="Close menu" onClick={() => setMobileNav(false)}><X size={17} /></button>
        </div>

        <button className="new-chat" onClick={newConversation}>
          <Plus size={17} /> <span>New conversation</span>
        </button>

        <div className="nav-scroll">
          {["MAIN", "WORKSPACE", "MANAGE"].map(section => (
            <div className="nav-group" key={section}>
              <p className="nav-label">{section}</p>
              {navigation.filter(item => item.section === section).map(item => {
                const Icon = item.icon;
                return <button key={item.label} className={`nav-item ${active === item.label ? "active" : ""}`} onClick={() => { setActive(item.label); setMobileNav(false); }}>
                  <Icon size={17} strokeWidth={1.8} /><span>{item.label}</span>
                </button>;
              })}
            </div>
          ))}
        </div>

        <div className="sidebar-bottom">
          <div className="plan-card">
            <div className="plan-top"><span className="plan-icon"><Zap size={14} /></span><span>SPARK AI</span><span className="plan-live">PREVIEW</span></div>
            <p>Core workspace foundation</p>
            <div className="plan-meter"><span /></div>
            <small>Provider access is configured by the workspace owner.</small>
          </div>
          <div className="profile-row">
            <div className="avatar">S</div><span className="profile-copy"><strong>Private workspace</strong><small>Account setup pending</small></span><MoreHorizontal size={18} />
          </div>
        </div>
      </aside>

      <section className="main-panel">
        <header className="topbar">
          <div className="top-left">
            <button className="icon-button mobile-menu" aria-label="Open navigation" onClick={() => setMobileNav(true)}><Menu size={19} /></button>
            <div className="breadcrumb"><span>Workspace</span><ChevronRight size={14} /><strong>{active}</strong></div>
          </div>
          <div className="top-actions">
            <div className="system-status"><span className="status-dot" /> Preview environment</div>
            <button className="icon-button help-button" aria-label="Help"><CircleHelp size={18} /></button>
            <div className="top-avatar">S</div>
          </div>
        </header>

        {active === "Workspace" ? (
          <div className="workspace-content">
            <div className="welcome-row">
              <div className="eyebrow"><span className="eyebrow-line" /> YOUR INTELLIGENT WORKSPACE</div>
              <div className="welcome-orb"><div className="orb-core"><Sparkles size={25} /></div><span className="orb-ring ring-one" /><span className="orb-ring ring-two" /></div>
            </div>
            <div className="hero-copy">
              <h1>Think beyond<span>.</span></h1>
              <p>One workspace. Many minds. What will you create today?</p>
            </div>

            <div className="model-row">
              <div className="model-select model-static">
                <span className="model-symbol"><Sparkles size={14} /></span>
                <span className="model-text"><small>MODEL ROUTING</small><strong>Workspace default</strong></span>
              </div>
              <span className="routing-note"><Zap size={13} /> Server-side model configuration</span>
            </div>

            {messages.length > 0 && (
              <div className="conversation-feed" aria-live="polite">
                {messages.map(message => (
                  <article className={`message-row message-${message.role}`} key={message.id}>
                    <span className="message-role">{message.role === "user" ? "YOU" : "SPARK AI"}</span>
                    <div className="message-content">
                      {message.parts.map((part, index) => part.type === "text"
                        ? <p key={`${message.id}-${index}`}>{part.text}</p>
                        : null)}
                    </div>
                  </article>
                ))}
                {status === "submitted" && <div className="message-pending">Spark AI is preparing a response…</div>}
                {status === "streaming" && <div className="message-pending">Spark AI is responding…</div>}
              </div>
            )}

            <div className="composer-wrap">
              <div className="composer">
                <textarea value={prompt} onChange={e => setPrompt(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); } }} placeholder="Ask Spark anything. Explore an idea, solve a problem, or build something..." rows={3} aria-label="Message Spark AI" />
                <div className="composer-footer">
                  <div className="composer-tools">
                    <button className="tool-button" disabled title="File uploads are being implemented"><Paperclip size={16} /><span>Attach</span></button>
                    <button className="tool-button" disabled title="Web search is being implemented"><Globe2 size={16} /><span>Web search</span></button>
                    <button className="tool-button" disabled title="Voice is being implemented"><AudioLines size={16} /><span>Voice</span></button>
                  </div>
                  <div className="send-group">
                    <span className="enter-hint">{status === "streaming" ? "Generating…" : "↵ to send"}</span>
                    {status === "streaming"
                      ? <button className="send-button stop-button" onClick={stop} aria-label="Stop response"><X size={17} /></button>
                      : <button className="send-button" onClick={submit} disabled={!prompt.trim() || status !== "ready"} aria-label="Send message"><Send size={16} /></button>}
                  </div>
                </div>
              </div>
              {error && <div className="chat-error" role="alert">{error.message || "Spark AI could not complete this request. Check provider configuration and try again."}</div>}
            </div>

            {messages.length === 0 && (
              <div className="quick-section">
                <div className="section-heading"><span>START WITH AN IDEA</span><span className="section-rule" /></div>
                <div className="prompt-grid">
                  {prompts.map(item => { const Icon = item.icon; return <button className="prompt-card" key={item.title} onClick={() => setPrompt(item.text + ": ")}><span className="prompt-icon"><Icon size={18} /></span><span className="prompt-copy"><strong>{item.title}</strong><small>{item.text}</small></span><ArrowUp size={15} className="prompt-arrow" /></button>; })}
                </div>
              </div>
            )}
            <div className="workspace-foot"><span><Zap size={13} /> Private workspace foundation</span><span>SPARK AI <i>·</i> BUILD 0.2</span></div>
          </div>
        ) : (
          <div className="section-placeholder">
            <div className="placeholder-icon"><Sparkles size={22} /></div>
            <span className="eyebrow">SPARK AI WORKSPACE</span>
            <h1>{active}<span>.</span></h1>
            <p>This section is scheduled for the next implementation milestone. The approved design direction remains unchanged.</p>
            <button className="back-workspace" onClick={() => setActive("Workspace")}>Return to Workspace <ArrowUp size={15} /></button>
          </div>
        )}
      </section>
    </main>
  );
}
