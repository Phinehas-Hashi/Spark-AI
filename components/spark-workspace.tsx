"use client";

import { useEffect, useMemo, useState } from "react";
import { useSparkAuth } from "@/components/auth-provider";
import AuthScreen from "@/components/auth-screen";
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
  const { user, loading: authLoading, configurationError } = useSparkAuth();
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<Array<{id:string;title:string;last_message_at?:string}>>([]);
  const [workspaceLoading, setWorkspaceLoading] = useState(true);
  const transport = useMemo(() => new DefaultChatTransport({
    api: "/api/chat",
    headers: async () => ({ Authorization: user ? `Bearer ${await user.getIdToken()}` : "" }),
    body: () => ({ conversationId }),
  }), [user, conversationId]);
  const { messages, sendMessage, setMessages, status, error, stop } = useChat({ transport });

  useEffect(() => {
    let active = true;
    async function initializeWorkspace() {
      if (!user) { setConversationId(null); setWorkspaceLoading(false); return; }
      setWorkspaceLoading(true);
      try {
        const token = await user.getIdToken();
        const response = await fetch("/api/conversations", { headers: { Authorization: `Bearer ${token}` } });
        if (!response.ok) throw new Error("Could not load conversations.");
        const data = await response.json();
        const savedConversations = Array.isArray(data.conversations) ? data.conversations : [];
        if (!active) return;
        setConversations(savedConversations);
        const conversation = savedConversations[0];
        if (!conversation) { setConversationId(null); setMessages([]); return; }
        setConversationId(conversation.id);
        const detail = await fetch(`/api/conversations/${conversation.id}`, { headers: { Authorization: `Bearer ${token}` } });
        if (detail.ok) {
          const saved = await detail.json();
          setMessages((saved.messages ?? []).map((item: {id:string;role:"user"|"assistant";content:string}) => ({
            id: item.id, role: item.role, parts: [{ type: "text" as const, text: item.content }],
          })));
        }
      } catch (e) {
        console.error("Spark AI workspace initialization failed", e);
      } finally {
        if (active) setWorkspaceLoading(false);
      }
    }
    void initializeWorkspace();
    return () => { active = false; };
  }, [user, setMessages]);

  if (authLoading) return <main className="auth-shell"><div className="auth-loading">Loading secure workspace…</div></main>;
  if (configurationError) return <main className="auth-shell"><div className="auth-panel"><h1>Authentication setup required.</h1><p>{configurationError}</p></div></main>;
  if (!user) return <AuthScreen />;

  const submit = () => {
    const text = prompt.trim();
    if (!text || status !== "ready" || !conversationId) return;
    void sendMessage({ text });
    setPrompt("");
  };

  const openConversation = async (id:string) => {
    if (!user) return;
    const token = await user.getIdToken();
    const response = await fetch(`/api/conversations/${id}`, { headers: { Authorization: `Bearer ${token}` } });
    if (!response.ok) return;
    const saved = await response.json();
    setConversationId(id);
    setMessages((saved.messages ?? []).map((item: {id:string;role:"user"|"assistant";content:string}) => ({
      id:item.id, role:item.role, parts:[{type:"text" as const,text:item.content}],
    })));
    setActive("Workspace"); setMobileNav(false);
  };

  const newConversation = async () => {
    if (!user) return;
    stop(); setMessages([]); setPrompt(""); setActive("Workspace"); setMobileNav(false);
    const token = await user.getIdToken();
    const response = await fetch("/api/conversations", {
      method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ title: "New conversation" }),
    });
    if (response.ok) {
      const created = (await response.json()).conversation;
      setConversationId(created.id);
      setConversations(current => [created, ...current]);
    }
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
              {section === "WORKSPACE" && active === "History" && <div className="history-list">{conversations.length === 0 ? <p className="nav-label">No saved conversations yet</p> : conversations.map(item => <button key={item.id} className="nav-item" onClick={() => void openConversation(item.id)}><MessageSquare size={15}/><span>{item.title || "New conversation"}</span></button>)}</div>}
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
            <div className="avatar">S</div><span className="profile-copy"><strong>{user.displayName || user.email || "Spark account"}</strong><small>Signed in</small></span><MoreHorizontal size={18} />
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
            <div className="system-status"><span className="status-dot" /> Secure session</div>
            <button className="icon-button help-button" aria-label="Help"><CircleHelp size={18} /></button>
            <button className="top-avatar" title="Sign out" onClick={async () => { const { signOut } = await import("firebase/auth"); const { getFirebaseAuth } = await import("@/lib/firebase/client"); await signOut(getFirebaseAuth()); }}>S</button>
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
                      : <button className="send-button" onClick={submit} disabled={!prompt.trim() || status !== "ready" || !conversationId} aria-label="Send message"><Send size={16} /></button>}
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
            <div className="workspace-foot"><span><Zap size={13} /> {workspaceLoading ? "Loading workspace…" : "Private, authenticated workspace"}</span><span>SPARK AI <i>·</i> BUILD 0.3</span></div>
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
