"use client";

import { useState } from "react";
import {
  Activity, ArrowDown, ArrowUp, AudioLines, Bot, BrainCircuit, ChevronDown,
  ChevronRight, CircleHelp, Code2, Command, Compass, FileText, FolderOpen,
  Globe2, History, Layers3, Menu, MessageSquare, MoreHorizontal, Paperclip,
  Plus, Search, Send, Settings2, ShieldCheck, Sparkles, WandSparkles, X,
  Zap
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
  const [model, setModel] = useState("Auto · Best available");
  const [modelOpen, setModelOpen] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [sent, setSent] = useState(false);

  const submit = () => {
    if (!prompt.trim()) return;
    setSent(true);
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

        <button className="new-chat" onClick={() => { setActive("Workspace"); setPrompt(""); setSent(false); setMobileNav(false); }}>
          <Plus size={17} /> <span>New conversation</span><kbd>⌘ K</kbd>
        </button>

        <div className="nav-scroll">
          {["MAIN", "WORKSPACE", "MANAGE"].map(section => (
            <div className="nav-group" key={section}>
              <p className="nav-label">{section}</p>
              {navigation.filter(item => item.section === section).map(item => {
                const Icon = item.icon;
                return <button key={item.label} className={`nav-item ${active === item.label ? "active" : ""}`} onClick={() => { setActive(item.label); setMobileNav(false); }}>
                  <Icon size={17} strokeWidth={1.8} /><span>{item.label}</span>
                  {item.label === "Model Hub" && <span className="nav-count">6</span>}
                </button>;
              })}
            </div>
          ))}
        </div>

        <div className="sidebar-bottom">
          <div className="plan-card">
            <div className="plan-top"><span className="plan-icon"><Zap size={14} /></span><span>SPARK ACCESS</span><span className="plan-live">ACTIVE</span></div>
            <p>Your workspace is ready.</p>
            <div className="plan-meter"><span /></div>
            <small>Free model access · Provider limits apply</small>
          </div>
          <button className="profile-row">
            <div className="avatar">P</div><span className="profile-copy"><strong>Workspace owner</strong><small>Personal workspace</small></span><MoreHorizontal size={18} />
          </button>
        </div>
      </aside>

      <section className="main-panel">
        <header className="topbar">
          <div className="top-left">
            <button className="icon-button mobile-menu" aria-label="Open navigation" onClick={() => setMobileNav(true)}><Menu size={19} /></button>
            <div className="breadcrumb"><span>Workspace</span><ChevronRight size={14} /><strong>{active}</strong></div>
          </div>
          <div className="top-actions">
            <div className="system-status"><span className="status-dot" /> Systems operational</div>
            <button className="icon-button help-button" aria-label="Help"><CircleHelp size={18} /></button>
            <div className="top-avatar">P</div>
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
              <div className="model-wrap">
                <button className={`model-select ${modelOpen ? "model-selected" : ""}`} onClick={() => setModelOpen(!modelOpen)}>
                  <span className="model-symbol"><Sparkles size={14} /></span><span className="model-text"><small>YOUR MODEL</small><strong>{model}</strong></span><ChevronDown size={15} />
                </button>
                {modelOpen && <div className="model-menu">
                  <p>MODEL ROUTING</p>
                  {["Auto · Best available", "Gemini · Google", "Llama · Groq", "Cloudflare · Open models"].map(name => <button key={name} onClick={() => { setModel(name); setModelOpen(false); }}><span className="model-option-dot" />{name}{model === name && <ShieldCheck size={14} />}</button>)}
                  <small>Provider access and quotas depend on your connected accounts.</small>
                </div>}
              </div>
              <span className="routing-note"><Zap size={13} /> Intelligent routing {model.startsWith("Auto") ? "on" : "manual"}</span>
            </div>

            <div className="composer-wrap">
              <div className="composer">
                <textarea value={prompt} onChange={e => setPrompt(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); } }} placeholder="Ask Spark anything. Explore an idea, solve a problem, or build something..." rows={3} aria-label="Message Spark AI" />
                <div className="composer-footer">
                  <div className="composer-tools">
                    <button className="tool-button"><Paperclip size={16} /><span>Attach</span></button>
                    <button className="tool-button"><Globe2 size={16} /><span>Web search</span></button>
                    <button className="tool-button"><AudioLines size={16} /><span>Voice</span></button>
                  </div>
                  <div className="send-group"><span className="enter-hint">↵ to send</span><button className="send-button" onClick={submit} disabled={!prompt.trim()} aria-label="Send message"><ArrowUp size={18} /></button></div>
                </div>
              </div>
              {sent && <div className="prototype-notice">This is the design prototype. AI provider connections will be added after visual approval.</div>}
            </div>

            <div className="quick-section">
              <div className="section-heading"><span>START WITH AN IDEA</span><span className="section-rule" /></div>
              <div className="prompt-grid">
                {prompts.map(item => { const Icon = item.icon; return <button className="prompt-card" key={item.title} onClick={() => setPrompt(item.text + ": ")}><span className="prompt-icon"><Icon size={18} /></span><span className="prompt-copy"><strong>{item.title}</strong><small>{item.text}</small></span><ArrowUp size={15} className="prompt-arrow" /></button>; })}
              </div>
            </div>
            <div className="workspace-foot"><span><ShieldCheck size={13} /> Your workspace. Your control.</span><span>SPARK AI <i>·</i> PREVIEW 0.1</span></div>
          </div>
        ) : (
          <div className="section-placeholder">
            <div className="placeholder-icon"><Sparkles size={22} /></div>
            <span className="eyebrow">SPARK AI WORKSPACE</span>
            <h1>{active}<span>.</span></h1>
            <p>This workspace is part of the approved design system. Its detailed interface is next in the design build.</p>
            <button className="back-workspace" onClick={() => setActive("Workspace")}>Return to Workspace <ArrowUp size={15} /></button>
          </div>
        )}
      </section>
    </main>
  );
}
