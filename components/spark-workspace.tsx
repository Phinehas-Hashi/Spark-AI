"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useSparkAuth } from "@/components/auth-provider";
import SparkMark from "@/components/spark-mark";
import AuthScreen from "@/components/auth-screen";
import KnowledgeBase from "@/components/knowledge-base";
import SettingsCenter, { defaultPersonalization } from "@/components/settings-center";
import AIStudio from "@/components/ai-studio";
import AIAgents from "@/components/ai-agents";
import SavedItems from "@/components/saved-items";
import SupportCenter from "@/components/support-center";
import VerificationCenter from "@/components/verification-center";
import ModerationCenter from "@/components/moderation-center";
import SharedKnowledgeLibrary from "@/components/shared-knowledge-library";
import {extractChatAttachment,type ChatAttachment} from "@/lib/knowledge/chat-attachment";
import {DEFAULT_FREE_CHAT_MODEL,isFreeChatModel,FREE_CHAT_MODELS} from "@/lib/spark-ai/models";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import type { LucideIcon } from "lucide-react";
import {
  Activity, ArrowUp, Bot, BookOpen, BrainCircuit, ChevronRight,
  Code2, FileText, FolderOpen, Globe2, History, Layers3, Menu, MessageSquare,
  Paperclip, Plus, Send, Settings2, Sparkles, WandSparkles, LogOut, UserRound, Mic,
  Bookmark, ShieldCheck, Flag, X, Zap, Copy
} from "lucide-react";

const navigation: Array<{label:string;icon:LucideIcon;section:string}> = [
  { label: "Workspace", icon: MessageSquare, section: "MAIN" },
  { label: "Model Hub", icon: Layers3, section: "MAIN" },
  { label: "AI Studio", icon: WandSparkles, section: "MAIN" },
  { label: "Knowledge Base", icon: FolderOpen, section: "WORKSPACE" },
  { label: "Shared Library", icon: BookOpen, section: "WORKSPACE" },
  { label: "AI Agents", icon: Bot, section: "WORKSPACE" },
  { label: "Saved Items", icon: Bookmark, section: "WORKSPACE" },
  { label: "History", icon: History, section: "WORKSPACE" },
  { label: "Usage", icon: Activity, section: "MANAGE" },
  { label: "Settings", icon: Settings2, section: "MANAGE" },
  { label: "Verification", icon: ShieldCheck, section: "MANAGE" },
  { label: "Support", icon: ShieldCheck, section: "MANAGE" },
  { label: "Report a concern", icon: Flag, section: "MANAGE" }
];

const prompts = [
  { icon: Code2, title: "Build something", text: "Plan or debug a website, app or script", prompt: "Help me build a project. First clarify the goal, then propose a practical step-by-step plan and starter code." },
  { icon: FileText, title: "Write anything", text: "Draft, refine or organise your ideas", prompt: "Help me write something clear and polished. Ask only for essential context, then create a strong first draft." },
  { icon: Globe2, title: "Explore a topic", text: "Understand a subject from the basics", prompt: "Explain a topic to me from first principles, with examples, important context and reliable ways to learn more." },
  { icon: BrainCircuit, title: "Think it through", text: "Compare options and make a sound plan", prompt: "Help me think through a decision. Identify the options, trade-offs, risks and a practical next step." }
];

export default function SparkWorkspace() {
  const [active, setActive] = useState("Workspace");
  const [selectedModel, setSelectedModel] = useState<string>(DEFAULT_FREE_CHAT_MODEL);
  const [profileDisplayName, setProfileDisplayName] = useState("");
  const [personalization, setPersonalization] = useState(defaultPersonalization);
  const [usageSummary, setUsageSummary] = useState<{today:{requests:number;inputTokens:number;outputTokens:number};last30Days:{requests:number;inputTokens:number;outputTokens:number};month?:{requests:number;inputTokens:number;outputTokens:number};modelUsage?:Array<{model:string;requests:number}>;plan?:"free"|"premium"|"founder"|"admin";aiEnabled?:boolean;limits?:{dailyRequests:number|null;monthlyRequests:number|null;maxInputTokens:number;maxOutputTokens:number};remaining?:{dailyRequests:number|null;monthlyRequests:number|null}}|null>(null);
  const [usageLoading, setUsageLoading] = useState(false);
  const [usageError, setUsageError] = useState("");
  const [usageRefreshKey, setUsageRefreshKey] = useState(0);
  const [modelHub, setModelHub] = useState<Array<{id:string;name:string;provider:string;note:string;capabilities?:string[];contextWindow?:number;maxOutputTokens?:number;dataNotice?:string;blockReason?:string;priceStatus:"available-free-tier"|"blocked";pricingVerifiedAt:string;inputPrice:number|string|null;outputPrice:number|string|null}>>([]);
  const [modelHubLoading, setModelHubLoading] = useState(false);
  const [modelHubError, setModelHubError] = useState("");
  const [modelHubCheckedAt, setModelHubCheckedAt] = useState("");
  const [modelHubNotice,setModelHubNotice]=useState("");
  const [modelFilter,setModelFilter]=useState("All Models");
  const [modelHubRefreshKey, setModelHubRefreshKey] = useState(0);
  const filteredModelHub=modelFilter==="All Models"?modelHub:modelHub.filter(model=>{const caps=(model.capabilities||[]).map(value=>value.toLowerCase());if(modelFilter==="Coding")return caps.includes("coding");if(modelFilter==="Reasoning")return caps.includes("reasoning");if(modelFilter==="Vision & Files")return caps.includes("vision")||caps.includes("files");if(modelFilter==="Tool Use")return caps.includes("tools")||caps.includes("tool-use");return true;});
  const [mobileNav, setMobileNav] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [voiceListening,setVoiceListening]=useState(false);
  const [voiceNotice,setVoiceNotice]=useState("");
  const [chatAvailable,setChatAvailable]=useState(false);
  const [chatStatusLoading,setChatStatusLoading]=useState(true);
  const [chatStatusMessage,setChatStatusMessage]=useState("Checking chat availability…");
  const [useKnowledgeBaseContext,setUseKnowledgeBaseContext]=useState(false);
  const [attachedFile,setAttachedFile]=useState<ChatAttachment|null>(null);
  const [attachmentLoading,setAttachmentLoading]=useState(false);
  const [attachmentError,setAttachmentError]=useState("");
  const [workspaceError,setWorkspaceError]=useState("");
  const [savedNotice,setSavedNotice]=useState("");
  const [savedError,setSavedError]=useState("");
  const [copiedMessageId,setCopiedMessageId]=useState<string|null>(null);
  const { user, loading: authLoading, configurationError } = useSparkAuth();
  const router = useRouter();
  const [privilegedCheckDone, setPrivilegedCheckDone] = useState(false);
  const [workspaceAccessError,setWorkspaceAccessError]=useState("");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<Array<{id:string;title:string;last_message_at?:string;created_at?:string;updated_at?:string}>>([]);
  const [historyQuery, setHistoryQuery] = useState("");
  const [archivedConversations,setArchivedConversations]=useState<Array<{id:string;title:string;last_message_at?:string;created_at?:string;updated_at?:string}>>([]);
  const [historyFilter,setHistoryFilter]=useState<"active"|"archived">("active");
  const [renamingId,setRenamingId]=useState<string|null>(null);
  const [deleteConfirmId,setDeleteConfirmId]=useState<string|null>(null);
  const [renameValue,setRenameValue]=useState("");
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [workspaceLoading, setWorkspaceLoading] = useState(true);
  const transport = useMemo(() => new DefaultChatTransport({
    api: "/api/chat",
    headers: async () => ({ Authorization: user ? `Bearer ${await user.getIdToken()}` : "" }),
    body: () => ({ conversationId, model: selectedModel, personalization, useKnowledgeBase: useKnowledgeBaseContext }),
  }), [user, conversationId, selectedModel, personalization, useKnowledgeBaseContext]);
  const { messages, sendMessage, setMessages, status, error, stop } = useChat({ transport });

  useEffect(() => {
    if (!user) { setPrivilegedCheckDone(false);setWorkspaceAccessError("");return; }
    let live = true;
    setPrivilegedCheckDone(false);setWorkspaceAccessError("");
    async function checkPrivilegedRoute() {
      try {
        const token = await user!.getIdToken();
        const response = await fetch("/api/usage", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
        if (!live) return;
        if (!response.ok) throw new Error("Your Spark AI workspace membership could not be verified.");
        {
          const data = await response.json();
          const role = data.plan;
          if (role === "founder" || role === "admin") {
            router.replace("/private-access");
            return;
          }
          if(role!=="free"&&role!=="premium")throw new Error("This account does not have an active Standard or Premium User Portal entitlement.");
        }
      } catch (error) { if(live)setWorkspaceAccessError(error instanceof Error?error.message:"User Portal access could not be verified."); }
      if (live) setPrivilegedCheckDone(true);
    }
    void checkPrivilegedRoute();
    return () => { live = false; };
  }, [user, router]);

  useEffect(() => {
    let active = true;
    async function initializeWorkspace() {
      if (!user) { setConversationId(null); setMessages([]); setWorkspaceError(""); setWorkspaceLoading(false); return; }
      setWorkspaceLoading(true);setWorkspaceError("");
      try {
        const token = await user.getIdToken();
        const response = await fetch("/api/conversations", { headers: { Authorization: `Bearer ${token}` } });
        if (!response.ok) throw new Error("Could not load conversations.");
        const data = await response.json();
        const savedConversations = Array.isArray(data.conversations) ? data.conversations : [];
        if (!active) return;
        setConversations(savedConversations);
        let conversation = savedConversations[0];
        if (!conversation) {
          const createdResponse=await fetch("/api/conversations",{method:"POST",headers:{Authorization:`Bearer ${token}`,"Content-Type":"application/json"},body:JSON.stringify({title:"New conversation"})});
          const createdData=await createdResponse.json();
          if(!createdResponse.ok||!createdData.conversation)throw new Error(createdData.error||"Could not create your first conversation.");
          if(!active)return;
          conversation=createdData.conversation;
          setConversations([conversation]);
        }
        setConversationId(conversation.id);
        const detail = await fetch(`/api/conversations/${conversation.id}`, { headers: { Authorization: `Bearer ${token}` } });
        if (detail.ok) {
          const saved = await detail.json();
          setMessages((saved.messages ?? []).map((item: {id:string;role:"user"|"assistant";content:string}) => ({
            id: item.id, role: item.role, parts: [{ type: "text" as const, text: item.content }],
          })));
        }
      } catch (e) {
        setWorkspaceError(e instanceof Error ? e.message : "Could not load your Spark AI workspace.");
        console.error("Spark AI workspace initialization failed", e);
      } finally {
        if (active) setWorkspaceLoading(false);
      }
    }
    void initializeWorkspace();
    return () => { active = false; };
  }, [user, setMessages]);


  useEffect(() => {
    if (!user) { setProfileDisplayName(""); setPersonalization(defaultPersonalization); return; }
    let cancelled=false;
    async function loadAccountPreferences(){try{const token=await user!.getIdToken();const response=await fetch("/api/settings",{headers:{Authorization:"Bearer "+token},cache:"no-store"});const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not load account preferences.");if(!cancelled){setProfileDisplayName(typeof data.profile?.displayName==="string"?data.profile.displayName:"");setPersonalization({...defaultPersonalization,...(data.personalization||{})});if(isFreeChatModel(data.settings?.default_model))setSelectedModel(data.settings.default_model)}}catch(error){console.error("Spark AI account preferences could not be loaded",error);if(!cancelled)setPersonalization(defaultPersonalization)}}
    void loadAccountPreferences();return()=>{cancelled=true};
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    async function loadUsage() {
      setUsageLoading(true); setUsageError("");
      try {
        const token = await user!.getIdToken();
        const response = await fetch("/api/usage", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "Could not load usage information.");
        if (!cancelled) setUsageSummary(data);
      } catch (e) {
        if (!cancelled) setUsageError(e instanceof Error ? e.message : "Could not load usage information.");
      } finally { if (!cancelled) setUsageLoading(false); }
    }
    void loadUsage();
    return () => { cancelled = true; };
  }, [user, usageRefreshKey]);

  useEffect(()=>{
    if(!user){setChatAvailable(false);setChatStatusLoading(false);setChatStatusMessage("Sign in to check chat availability.");return;}
    let cancelled=false;
    async function loadChatStatus(){
      setChatStatusLoading(true);
      try{
        const token=await user!.getIdToken();
        const response=await fetch("/api/chat/status",{headers:{Authorization:`Bearer ${token}`},cache:"no-store"});
        const data=await response.json();
        if(!response.ok)throw new Error(data.error||"Chat availability could not be verified.");
        if(!cancelled){setChatAvailable(data.chatEnabled===true);setChatStatusMessage(typeof data.message==="string"?data.message:"Chat availability verified.");}
      }catch(error){if(!cancelled){setChatAvailable(false);setChatStatusMessage(error instanceof Error?error.message:"Chat availability could not be verified. Chat remains disabled.");}}
      finally{if(!cancelled)setChatStatusLoading(false);}
    }
    void loadChatStatus();return()=>{cancelled=true;};
  },[user]);

  useEffect(() => {
    if (!user || !["Model Hub","Workspace","Settings"].includes(active)) return;
    let cancelled = false;
    async function loadModelHub() {
      setModelHubLoading(true); setModelHubError("");
      try {
        const token = await user!.getIdToken();
        const response = await fetch("/api/models", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "Direct provider availability could not be verified.");
        if (!cancelled) { const models=Array.isArray(data.models)?data.models:[];setModelHub(models);setModelHubCheckedAt(data.catalogueCheckedAt||"");setModelHubNotice(typeof data.providerNotice==="string"?data.providerNotice:"");setSelectedModel(current=>models.some((model:{id:string;priceStatus:string})=>model.id===current&&model.priceStatus==="available-free-tier")?current:(data.defaultModel||DEFAULT_FREE_CHAT_MODEL)); }
      } catch (e) {
        if (!cancelled) { setModelHub([]); setModelHubNotice(""); setModelHubError(e instanceof Error ? e.message : "Could not load the model catalogue."); }
      } finally { if (!cancelled) setModelHubLoading(false); }
    }
    void loadModelHub();
    return () => { cancelled = true; };
  }, [user, active, modelHubRefreshKey]);

  if (authLoading || (user && !privilegedCheckDone)) return <main className="auth-shell"><div className="auth-loading">Checking secure workspace access…</div></main>;
  if(configurationError)return <main className="auth-shell"><div className="auth-panel"><h1>Workspace access needs attention</h1><p>{configurationError}</p><button className="auth-submit" onClick={()=>window.location.reload()}>Retry access check</button></div></main>;
  if(workspaceAccessError)return <main className="auth-shell"><div className="auth-panel"><div className="auth-eyebrow">USER PORTAL ACCESS</div><h1>Access not verified.</h1><p className="auth-subtitle">{workspaceAccessError} Reload this page to retry. Privileged accounts must use their separate private portal.</p><button className="auth-submit" onClick={()=>window.location.reload()}>Retry access check</button></div></main>;
  if (configurationError) return <main className="auth-shell"><div className="auth-panel"><h1>Authentication setup required.</h1><p>{configurationError}</p></div></main>;
  if (!user) return <AuthScreen />;

  const startVoiceInput = () => {
    const speechWindow = window as Window & { SpeechRecognition?: new () => {
      lang:string; interimResults:boolean; continuous:boolean;
      onresult:((event:{results:ArrayLike<ArrayLike<{transcript:string}>>;resultIndex:number})=>void)|null;
      onerror:((event:{error:string})=>void)|null; onend:(()=>void)|null; start:()=>void; stop:()=>void;
    }; webkitSpeechRecognition?: new () => {
      lang:string; interimResults:boolean; continuous:boolean;
      onresult:((event:{results:ArrayLike<ArrayLike<{transcript:string}>>;resultIndex:number})=>void)|null;
      onerror:((event:{error:string})=>void)|null; onend:(()=>void)|null; start:()=>void; stop:()=>void;
    }};
    const Recognition=speechWindow.SpeechRecognition||speechWindow.webkitSpeechRecognition;
    if(!Recognition){setVoiceNotice("Voice input is not supported by this browser. You can continue typing.");return;}
    setVoiceNotice("");
    const recognition=new Recognition();
    recognition.lang=personalization.language==="sw"?"sw-KE":"en-US";
    recognition.interimResults=true;recognition.continuous=false;
    recognition.onresult=(event)=>{
      const transcript=Array.from(event.results).slice(event.resultIndex).map(result=>result[0]?.transcript||"").join(" ").trim();
      if(transcript)setPrompt(current=>(current?current+" ":"")+transcript);
    };
    recognition.onerror=(event)=>{setVoiceNotice(event.error==="not-allowed"?"Microphone permission was not granted. Allow microphone access in your browser settings, or type your message.":"Voice input ended. You can try again or continue typing.");setVoiceListening(false);};
    recognition.onend=()=>setVoiceListening(false);
    try{recognition.start();setVoiceListening(true);}catch{setVoiceListening(false);setVoiceNotice("Voice input could not start. Check microphone access and try again.");}
  };
  const submit = () => {
    const text = prompt.trim();
    if ((!text&&!attachedFile) || status !== "ready" || !conversationId || !chatAvailable) return;
    const messageText=attachedFile?`${text}${text?"\n\n":""}[Attached file: ${attachedFile.name}]\n${attachedFile.text}`:text;
    if(messageText.length>12000){setAttachmentError("The message and attachment together exceed the 12,000-character limit.");return;}
    void sendMessage({text:messageText});setPrompt("");setAttachedFile(null);setAttachmentError("");
  };
  const copyAssistantMessage=async(message:typeof messages[number])=>{
    const content=message.parts.flatMap(part=>part.type==="text"?[part.text]:[]).join("\n").trim();
    if(!content)return;
    try{await navigator.clipboard.writeText(content);setCopiedMessageId(message.id);window.setTimeout(()=>setCopiedMessageId(current=>current===message.id?null:current),1800);}
    catch{setSavedError("Clipboard access is unavailable in this browser. Select the response text and copy it manually.");}
  };
  const saveAssistantMessage=async(message:typeof messages[number])=>{
    if(!user||!conversationId||message.role!=="assistant")return;
    const content=message.parts.flatMap(part=>part.type==="text"?[part.text]:[]).join("\n").trim();
    if(!content)return;
    setSavedNotice("");setSavedError("");
    try{
      const token=await user.getIdToken(),title=content.split("\n").find(line=>line.trim())?.slice(0,120)||"Saved response";
      const response=await fetch("/api/saved-items",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({conversationId,title,content})});
      const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not save this response.");
      setSavedNotice("Response saved to your Saved Items library.");
    }catch(error){setSavedError(error instanceof Error?error.message:"Could not save this response.");}
  };
  const handleAttachment=async(file?:File)=>{
    if(!file)return;setAttachmentLoading(true);setAttachmentError("");
    try{setAttachedFile(await extractChatAttachment(file));}
    catch(error){setAttachedFile(null);setAttachmentError(error instanceof Error?error.message:"This attachment could not be read.");}
    finally{setAttachmentLoading(false);}
  };

  const refreshHistory = async () => {
    if(!user)return;setHistoryLoading(true);setHistoryError("");
    try{
      const token=await user.getIdToken();
      const [activeResponse,archivedResponse]=await Promise.all([
        fetch("/api/conversations?status=active",{headers:{Authorization:`Bearer ${token}`},cache:"no-store"}),
        fetch("/api/conversations?status=archived",{headers:{Authorization:`Bearer ${token}`},cache:"no-store"})
      ]);
      const [activeData,archivedData]=await Promise.all([activeResponse.json(),archivedResponse.json()]);
      if(!activeResponse.ok||!archivedResponse.ok)throw new Error(activeData.error||archivedData.error||"Could not refresh conversation history.");
      setConversations(Array.isArray(activeData.conversations)?activeData.conversations:[]);
      setArchivedConversations(Array.isArray(archivedData.conversations)?archivedData.conversations:[]);
    }catch(error){setHistoryError(error instanceof Error?error.message:"Could not refresh conversation history.");}
    finally{setHistoryLoading(false);}
  };
  const archiveConversation = async (id:string) => {
    if(!user)return;setHistoryError("");
    try{
      const token=await user.getIdToken(),response=await fetch(`/api/conversations/${id}`,{method:"DELETE",headers:{Authorization:`Bearer ${token}`}});
      const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not archive this conversation.");
      if(conversationId===id){setConversationId(null);setMessages([]);}
      await refreshHistory();
    }catch(error){setHistoryError(error instanceof Error?error.message:"Could not archive this conversation.");}
  };
  const deleteConversation = async (id:string) => {
    if(!user)return;setHistoryError("");
    try{
      const token=await user.getIdToken(),response=await fetch(`/api/conversations/${id}?permanent=true`,{method:"DELETE",headers:{Authorization:`Bearer ${token}`}});
      const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not delete this conversation.");
      setDeleteConfirmId(null);setArchivedConversations(current=>current.filter(item=>item.id!==id));
      if(conversationId===id){setConversationId(null);setMessages([]);}
      await refreshHistory();
    }catch(error){setHistoryError(error instanceof Error?error.message:"Could not delete this conversation.");}
  };
  const exportConversation = async (id:string) => {
    if(!user)return;setHistoryError("");
    try{
      const token=await user.getIdToken(),response=await fetch(`/api/conversations/${id}?includeArchived=true`,{headers:{Authorization:`Bearer ${token}`},cache:"no-store"});
      const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not export this conversation.");
      const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});
      const url=URL.createObjectURL(blob),link=document.createElement("a");
      link.href=url;link.download=`spark-ai-conversation-${id}.json`;link.click();URL.revokeObjectURL(url);
    }catch(error){setHistoryError(error instanceof Error?error.message:"Could not export this conversation.");}
  };

  const restoreConversation = async (id:string) => {
    if(!user)return;setHistoryError("");
    try{
      const token=await user.getIdToken(),response=await fetch(`/api/conversations/${id}`,{method:"PATCH",headers:{Authorization:`Bearer ${token}`,"Content-Type":"application/json"},body:JSON.stringify({action:"restore"})});
      const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not restore this conversation.");
      await refreshHistory();
    }catch(error){setHistoryError(error instanceof Error?error.message:"Could not restore this conversation.");}
  };
  const renameConversation = async (id:string) => {
    if(!user)return;const title=renameValue.trim().slice(0,120);if(!title){setHistoryError("Enter a conversation title.");return;}
    setHistoryError("");
    try{
      const token=await user.getIdToken(),response=await fetch(`/api/conversations/${id}`,{method:"PATCH",headers:{Authorization:`Bearer ${token}`,"Content-Type":"application/json"},body:JSON.stringify({action:"rename",title})});
      const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not rename this conversation.");
      setRenamingId(null);setRenameValue("");await refreshHistory();
    }catch(error){setHistoryError(error instanceof Error?error.message:"Could not rename this conversation.");}
  };
  const openConversation = async (id:string) => {
    if(!user)return;const token=await user.getIdToken();
    if(archivedConversations.some(item=>item.id===id)){
      const restored=await fetch(`/api/conversations/${id}`,{method:"PATCH",headers:{Authorization:`Bearer ${token}`,"Content-Type":"application/json"},body:JSON.stringify({action:"restore"})});
      if(!restored.ok){setHistoryError("Could not restore this archived conversation.");return;}
      await refreshHistory();
    }
    const response=await fetch(`/api/conversations/${id}`,{headers:{Authorization:`Bearer ${token}`}});
    if(!response.ok){setHistoryError("Could not open this conversation.");return;}
    const saved=await response.json();setConversationId(id);
    setUseKnowledgeBaseContext(false);
    setMessages((saved.messages??[]).map((item:{id:string;role:"user"|"assistant";content:string})=>({id:item.id,role:item.role,parts:[{type:"text" as const,text:item.content}]})));
    setActive("Workspace");setMobileNav(false);
  };
  const newConversation = async ():Promise<boolean> => {
    if(!user)return false;stop();setMessages([]);setPrompt("");setAttachedFile(null);setAttachmentError("");setWorkspaceError("");setUseKnowledgeBaseContext(false);setActive("Workspace");setMobileNav(false);
    try{
      const token=await user.getIdToken(),response=await fetch("/api/conversations",{method:"POST",headers:{Authorization:`Bearer ${token}`,"Content-Type":"application/json"},body:JSON.stringify({title:"New conversation"})});
      const data=await response.json();if(!response.ok||!data.conversation)throw new Error(data.error||"Could not create a new conversation.");
      setConversationId(data.conversation.id);setConversations(current=>[data.conversation,...current]);return true;
    }catch(error){setWorkspaceError(error instanceof Error?error.message:"Could not create a new conversation.");return false;}
  };
  const historySource=historyFilter==="archived"?archivedConversations:conversations;
  const filteredConversations=historySource.filter(item=>(item.title||"New conversation").toLowerCase().includes(historyQuery.trim().toLowerCase()));
  const accountLabel = profileDisplayName || user.displayName || user.email || "Spark account";

  return (
    <main className="app-shell" data-density={personalization.density}>
      {mobileNav && <button aria-label="Close navigation" className="mobile-scrim" onClick={() => setMobileNav(false)} />}
      <aside className={`sidebar ${mobileNav ? "sidebar-open" : ""}`}>
        <div className="brand-row">
          <div className="brand-mark"><SparkMark size={19} /></div>
          <div className="brand-name">spark<span>ai</span><small>BY SPARK STACK</small></div>
          <button className="icon-button sidebar-close" aria-label="Close menu" onClick={() => setMobileNav(false)}><X size={17} /></button>
        </div>

        <button className="new-chat" onClick={newConversation}>
          <Plus size={17} /> <span>New conversation</span>
        </button>

        <div className="nav-scroll">
          {["MAIN", "WORKSPACE", "MANAGE"].map(section => {
            const visibleItems = navigation.filter(item => item.section === section);
            if (visibleItems.length === 0) return null;
            return <div className="nav-group" key={section}>
              <p className="nav-label">{section}</p>
              {visibleItems.map(item => {
                const Icon = item.icon;
                return <button key={item.label} className={`nav-item ${active === item.label ? "active" : ""}`} onClick={() => { setActive(item.label); setMobileNav(false); }}>
                  <Icon size={17} strokeWidth={1.8} /><span>{item.label}</span>
                </button>;
              })}
              {section === "WORKSPACE" && active === "History" && <div className="history-list">{conversations.length === 0 ? <p className="nav-label">No saved conversations yet</p> : conversations.map(item => <button key={item.id} className="nav-item" onClick={() => void openConversation(item.id)}><MessageSquare size={15}/><span>{item.title || "New conversation"}</span></button>)}</div>}
            </div>;
          })}
        </div>

        <div className="sidebar-bottom">
          <div className="plan-card">
            <div className="plan-top"><span className="plan-icon"><Zap size={14} /></span><span>SPARK AI</span><span className="plan-live">{usageSummary?.plan==="premium"?"PREMIUM":"STANDARD"}</span></div>
            <p>{usageSummary?.plan==="premium"?"Premium membership":"Standard membership"}</p>
            <small>{usageLoading?"Loading account usage…":usageSummary?.remaining?.dailyRequests===null?"Unlimited personal request quota":`${usageSummary?.remaining?.dailyRequests??"—"} requests remaining today`}</small>
          </div>
          <button className="profile-row" onClick={() => { setActive("Settings"); setMobileNav(false); }} aria-label="Open profile and personalization settings">
            <div className="avatar">{(accountLabel || "S").slice(0,1).toUpperCase()}</div><span className="profile-copy"><strong>{accountLabel}</strong><small>Profile & personalization</small></span><UserRound size={16} />
          </button>
          <button className="sidebar-logout" onClick={async () => { const { signOut } = await import("firebase/auth"); const { getFirebaseAuth } = await import("@/lib/firebase/client"); await signOut(getFirebaseAuth()); }}><LogOut size={15}/><span>Log out</span></button>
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
            
            <button className="top-avatar" title="Profile settings" onClick={() => setActive("Settings")}>{(accountLabel || "S").slice(0,1).toUpperCase()}</button>
          </div>
        </header>

        {active === "Workspace" ? (
          <div className={`workspace-content${messages.length>0?" has-conversation":""}`}>
            <style jsx>{`
              .workspace-layout{display:grid;grid-template-columns:minmax(0,1fr) 255px;gap:17px;align-items:start;width:100%}
              .workspace-primary{min-width:0}
              .workspace-side-panel{display:flex;flex-direction:column;gap:11px;position:sticky;top:18px;min-width:0}
              .workspace-side-card{padding:15px;border:1px solid #302f37;border-radius:11px;background:linear-gradient(145deg,#191a22,#121319)}
              .workspace-side-title{font-size:9px;font-weight:750;letter-spacing:1.3px;color:#a99b80;margin:0 0 12px}
              .side-model{display:flex;align-items:center;gap:10px}.side-model-icon{width:34px;height:34px;display:grid;place-items:center;border:1px solid #665236;border-radius:9px;background:#d6ad6310;color:#e5c77f;flex:none}.side-model strong{display:block;font:650 11px Manrope,sans-serif;color:#eeeae1}.side-model small{display:block;font-size:9px;color:#9294a0;margin-top:4px}
              .side-status{display:flex;align-items:center;gap:7px;margin-top:13px;padding:8px 9px;border-radius:7px;background:#101116;color:#b9b5ac;font-size:9px}.side-status-dot{width:6px;height:6px;border-radius:50%;background:#d6ad63;flex:none}.side-link{width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 0;border-top:1px solid #2c2d35;background:transparent;color:#c7c4bc;text-align:left;font-size:10px}.side-link:first-of-type{border-top:0}
              .side-usage{display:flex;justify-content:space-between;gap:10px;padding:9px 0;border-top:1px solid #2c2d35;color:#9c9aa2;font-size:10px}.side-usage strong{color:#eeeae1;font-weight:650}
              .side-footnote{font-size:9px;color:#858794;line-height:1.65;margin:0}
              @media(max-width:1050px){.workspace-layout{grid-template-columns:minmax(0,1fr) 225px;gap:12px}}
              @media(max-width:850px){.workspace-layout{grid-template-columns:1fr}.workspace-side-panel{position:static;display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}.workspace-side-card:last-child{grid-column:1/-1}}
              @media(max-width:560px){.workspace-content{padding:26px 16px 20px}.workspace-side-panel{grid-template-columns:1fr}.workspace-side-card:last-child{grid-column:auto}}
            `}</style>
            <div className="workspace-layout">
             <section className="workspace-primary">
            <div className="welcome-row">
              <div className="eyebrow"><span className="eyebrow-line" /> YOUR INTELLIGENT WORKSPACE</div>
              <div className="welcome-orb"><div className="orb-core"><Bot size={25} /></div><span className="orb-ring ring-one" /><span className="orb-ring ring-two" /></div>
            </div>
            <div className="hero-copy">
              <h1>Welcome to Spark AI<span>.</span></h1>
              <p>Your space to learn, think, build and create. What would you like to work on today?</p>
            </div>

            <div className="model-row">
              <label className="model-select model-static" style={{display:"flex",alignItems:"center",gap:10}}>
                <span className="model-symbol"><Sparkles size={14} /></span>
                <span className="model-text"><small>SELECTED MODEL</small><strong><select aria-label="Choose approved free AI model" value={selectedModel} disabled={modelHubLoading||!modelHub.some(model=>model.priceStatus==="available-free-tier")} onChange={e=>setSelectedModel(e.target.value)} style={{maxWidth:220,background:"transparent",border:0,color:"inherit",font:"inherit",outline:"none"}}>{modelHub.filter(model=>model.priceStatus==="available-free-tier").map(model=><option key={model.id} value={model.id}>{model.name}</option>)}{!modelHub.length&&<option value={selectedModel}>Checking approved models…</option>}</select></strong></span>
              </label>
              <span className="routing-note"><Zap size={13} /> Direct Groq provider only</span>
            </div>
            {modelHubError&&<div role="alert" style={{padding:"9px 11px",margin:"-8px 0 14px",border:"1px solid #754b4b",borderRadius:8,background:"#241819",color:"#e7b4b4",fontSize:10}}>Approved provider connection could not be checked: {modelHubError}. Open Model Hub to retry.</div>}
            <p style={{margin:"-12px 0 18px",fontSize:10,lineHeight:1.6,color:"#9294a0"}}>Only directly connected models with verified provider availability and workspace approval appear here. A quick privacy note: provider data-handling practices vary, so keep passwords, personal records and confidential business information out of prompts.</p>
            <div role="status" style={{padding:"10px 12px",margin:"0 0 12px",border:"1px solid #51452f",borderRadius:8,background:"#d6ad630b",color:"#d7bd84",fontSize:10,lineHeight:1.6}}>{chatStatusLoading?"Checking chat availability…":chatStatusMessage}</div>
            {useKnowledgeBaseContext&&<div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,padding:"9px 12px",margin:"0 0 10px",border:"1px solid #51452f",borderRadius:8,background:"#d6ad630b",color:"#e3c47f",fontSize:10}}><span><BookOpen size={13} style={{display:"inline",verticalAlign:"middle",marginRight:6}}/>Private Knowledge Base context is enabled for this conversation.</span><button onClick={()=>setUseKnowledgeBaseContext(false)} style={{border:"1px solid #51452f",borderRadius:6,padding:"5px 8px",background:"#17181f",color:"#d8c18d"}}>Turn off</button></div>}
            {workspaceError&&<div className="chat-error" role="alert">{workspaceError}</div>}
            {savedNotice&&<div role="status" style={{padding:"9px 11px",margin:"0 0 10px",border:"1px solid #3d664b",borderRadius:8,background:"#14251a",color:"#b8e0c3",fontSize:10}}>{savedNotice} <button onClick={()=>setActive("Saved Items")} style={{marginLeft:8,textDecoration:"underline"}}>Open Saved Items</button></div>}{savedError&&<div className="chat-error" role="alert">{savedError}</div>}
            {attachedFile&&<div style={{display:"flex",alignItems:"center",gap:8,padding:"9px 11px",margin:"0 0 10px",border:"1px solid #51452f",borderRadius:8,color:"#e3c47f",fontSize:10}}><Paperclip size={13}/><span style={{overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:"45%"}}>{attachedFile.name}</span><small style={{color:"#9a968d",flex:1}}>{attachedFile.text.length.toLocaleString()} characters extracted locally</small><button onClick={()=>setAttachedFile(null)} aria-label="Remove attachment"><X size={13}/></button></div>}
            {attachmentError&&<div className="chat-error" role="alert">{attachmentError}</div>}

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
                    {message.role==="assistant"&&conversationId&&status==="ready"&&message.parts.some(part=>part.type==="text")&&<div className="message-actions"><button className="save-response" onClick={()=>void copyAssistantMessage(message)}><Copy size={12}/>{copiedMessageId===message.id?"Copied":"Copy"}</button><button className="save-response" onClick={()=>void saveAssistantMessage(message)}><Bookmark size={12}/> Save response</button></div>}
                  </article>
                ))}
                {status === "submitted" && <div className="message-pending">Spark AI is preparing a response…</div>}
                {status === "streaming" && <div className="message-pending">Spark AI is responding…</div>}
              </div>
            )}

            <div className="composer-wrap">
              <div className="composer">
                <textarea value={prompt} onChange={e => setPrompt(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); } }} placeholder={chatAvailable?"Ask Spark anything. Explore an idea, solve a problem, or build something…":"Chat is temporarily unavailable while workspace checks are completed. You can still prepare your message here."} rows={3} aria-label="Message Spark AI" />
                <div className="composer-footer">
                  <div className="composer-tools">
                    <label className="tool-button composer-tool" style={{position:"relative",overflow:"hidden",cursor:"pointer"}} aria-label="Attach a PDF, text, Markdown or CSV file" title="Attach a document"><Paperclip size={16}/><span>{attachmentLoading?"Reading…":"Upload"}</span><input type="file" style={{position:"absolute",inset:0,opacity:0,width:"100%",height:"100%",cursor:"pointer"}} accept=".pdf,.txt,.md,.csv,application/pdf,text/plain,text/markdown,text/csv" disabled={attachmentLoading} onChange={event=>{const file=event.currentTarget.files?.[0];event.currentTarget.value="";if(file)void handleAttachment(file);}}/></label>
                    <button type="button" className="tool-button composer-tool" disabled title="Web search is not connected in this preview"><Globe2 size={16}/><span>Web search · soon</span></button>
                    <button type="button" className={"tool-button composer-tool"+(voiceListening?" voice-active":"")} onClick={startVoiceInput} disabled={voiceListening} aria-label="Dictate a message" title="Speak your message"><Mic size={16}/><span>{voiceListening?"Listening…":"Voice"}</span></button>
                  </div>
                  <div className="send-group">
                    <span className="enter-hint">{status === "streaming" ? "Generating…" : "↵ to send"}</span>
                    {status === "streaming"
                      ? <button className="send-button stop-button" onClick={stop} aria-label="Stop response"><X size={17} /></button>
                      : <button className="send-button" onClick={submit} disabled={(!prompt.trim()&&!attachedFile) || status !== "ready" || !conversationId || !chatAvailable} aria-label="Send message"><Send size={16} /></button>}
                  </div>
                </div>
              </div>
              {error && <div className="chat-error" role="alert">{error.message || "Spark AI could not complete this request. Check provider configuration and try again."}</div>}
            </div>

            {messages.length === 0 && (
              <div className="quick-section">
                <div className="section-heading"><span>START WITH AN IDEA</span><span className="section-rule" /></div>
                <div className="prompt-grid">
                  {prompts.map(item => { const Icon = item.icon; return <button className="prompt-card" key={item.title} onClick={() => setPrompt(item.prompt)}><span className="prompt-icon"><Icon size={18} /></span><span className="prompt-copy"><strong>{item.title}</strong><small>{item.text}</small></span><ArrowUp size={15} className="prompt-arrow" /></button>; })}
                </div>
              </div>
            )}
            <div className="workspace-foot"><span><Zap size={13} /> {workspaceLoading ? "Loading workspace…" : "Private, authenticated workspace"}</span><span>SPARK AI <i>·</i> BUILD 0.3</span></div>
             </section>
             <aside className="workspace-side-panel">
              <section className="workspace-side-card">
               <p className="workspace-side-title">ACTIVE MODEL</p>
               <div className="side-model"><span className="side-model-icon"><Sparkles size={16}/></span><span><strong>{FREE_CHAT_MODELS.find(model=>model.id===selectedModel)?.name||"Spark AI Model"}</strong><small>{FREE_CHAT_MODELS.find(model=>model.id===selectedModel)?.provider||"Approved catalogue"}</small></span></div>
               <div className="side-status"><span className="side-status-dot"/>{chatAvailable?"Chat available":"Chat paused · safeguards active"}</div>
               <button className="side-link" onClick={()=>setActive("Model Hub")}>Explore all five models <ChevronRight size={13}/></button>
              </section>
              <section className="workspace-side-card">
               <p className="workspace-side-title">YOUR USAGE</p>
               <div className="side-usage"><span>Daily remaining</span><strong>{usageSummary?.remaining?.dailyRequests===null?"Unlimited":usageSummary?.remaining?.dailyRequests??"—"}</strong></div>
               <div className="side-usage"><span>Monthly remaining</span><strong>{usageSummary?.remaining?.monthlyRequests===null?"Unlimited":usageSummary?.remaining?.monthlyRequests??"—"}</strong></div>
               <button className="side-link" onClick={()=>setActive("Usage")}>View usage details <ChevronRight size={13}/></button>
              </section>
              <section className="workspace-side-card">
               <p className="workspace-side-title">QUICK ACCESS</p>
               <button className="side-link" onClick={()=>setActive("AI Studio")}>AI Studio <ChevronRight size={13}/></button>
               <button className="side-link" onClick={()=>setActive("Knowledge Base")}>Knowledge Base <ChevronRight size={13}/></button>
               <button className="side-link" onClick={()=>setActive("AI Agents")}>Specialist agents <ChevronRight size={13}/></button>
               <button className="side-link" onClick={()=>setActive("Saved Items")}>Saved Items <ChevronRight size={13}/></button>
              </section>
              <section className="workspace-side-card">
               <p className="workspace-side-title"><ShieldCheck size={11} style={{display:"inline",verticalAlign:"middle",marginRight:5}}/> PRIVACY & SAFETY</p>
               <p className="side-footnote">Your conversations and files are tied to your account, and saved memory is optional. The available model providers do not currently guarantee both zero data retention and no training. For sensitive work, avoid sharing confidential details.</p>
               <button className="side-link" onClick={()=>setActive("Settings")}>Privacy controls <ChevronRight size={13}/></button>
              </section>
             </aside>
            </div>
          </div>
        ) : active === "Model Hub" ? (
          <div className="model-hub-page">
            <style jsx>{`
              .model-hub-page{width:min(100%,1120px);margin:0 auto;padding:42px 42px 30px;flex:1}
              .hub-head{display:flex;justify-content:space-between;align-items:flex-start;gap:18px;margin-bottom:22px}
              .hub-head h1{font:700 clamp(34px,4vw,48px) Manrope,sans-serif;letter-spacing:-2px;color:#f1efe9;margin:10px 0 7px}
              .hub-head h1 span{color:var(--gold)}.hub-head p{font-size:12px;color:#9294a0;line-height:1.7;margin:0;max-width:580px}
              .hub-refresh{display:flex;align-items:center;gap:8px;padding:10px 13px;border:1px solid #51452f;border-radius:8px;background:#d6ad6312;color:#e2c17e;font-size:10px;white-space:nowrap}
              .hub-policy{padding:15px 17px;border:1px solid #51452f;border-radius:10px;background:#d6ad630b;color:#b9b1a0;font-size:10px;line-height:1.8;margin-bottom:18px}
              .hub-policy strong{color:#e5c27e}.hub-meta{display:flex;justify-content:space-between;gap:10px;color:#858794;font-size:9px;letter-spacing:1px;margin:0 0 12px}
              .hub-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
              .hub-filters{display:flex;gap:7px;flex-wrap:wrap;margin:0 0 16px}.hub-filter{padding:8px 11px;border:1px solid #34343d;border-radius:7px;background:#14151b;color:#a7a5ad;font-size:10px}.hub-filter.active{border-color:#705b3b;background:#d6ad6312;color:#e4c47f}.hub-manual-note{font-size:10px;color:#96949d;line-height:1.6;margin:0 0 15px}.hub-card.selected{border-color:#856b42;background:linear-gradient(145deg,#1b1a1e,#15161b)}
              .hub-card{position:relative;overflow:hidden;padding:0;border:1px solid #302f37;border-radius:15px;background:linear-gradient(145deg,#1b1c24,#111218 72%);min-width:0;isolation:isolate;transition:transform .28s ease,border-color .28s ease,box-shadow .28s ease}
              .hub-card:before{content:"";position:absolute;inset:0;z-index:-1;opacity:0;background:radial-gradient(ellipse at 50% 0%,#d6ad6328,transparent 68%);transition:opacity .3s ease}
              .hub-card:hover,.hub-card:focus-within{transform:translateY(-5px);border-color:#927445;box-shadow:0 16px 38px #0008,0 0 24px #d6ad6312}
              .hub-card:hover:before,.hub-card:focus-within:before{opacity:1}
              .hub-art{height:150px;position:relative;overflow:hidden;display:grid;place-items:center;border-bottom:1px solid #ffffff10;background:#151720}
              .hub-art:before,.hub-art:after{content:"";position:absolute;border-radius:50%;filter:blur(1px);transition:transform .45s ease}
              .hub-card:hover .hub-art:before{transform:scale(1.12) rotate(12deg)}.hub-card:hover .hub-art:after{transform:scale(1.18) translate(8px,-5px)}
              .hub-art-mark{position:relative;z-index:1;width:82px;height:82px;display:grid;place-items:center;border:1px solid #ffffff38;border-radius:25px;background:#101116a8;backdrop-filter:blur(8px);box-shadow:0 12px 35px #0008;color:#f3d18c;font:800 30px Manrope,sans-serif;letter-spacing:-2px;transition:transform .35s ease}
              .hub-card:hover .hub-art-mark{transform:translateY(-4px) scale(1.06)}
              .hub-art-caption{position:absolute;left:16px;bottom:13px;color:#ffffffa8;font-size:8px;letter-spacing:2px;text-transform:uppercase}
              .hub-art-nvidia{background:radial-gradient(ellipse at 70% 10%,#76b90055,transparent 52%),linear-gradient(135deg,#1b2517,#10151a 70%)}
              .hub-art-nvidia:before{width:190px;height:190px;right:-35px;top:-100px;border:1px solid #9bd43d70;box-shadow:0 0 0 18px #9bd43d0b,0 0 0 38px #9bd43d0a}
              .hub-art-nvidia:after{width:90px;height:90px;left:10%;bottom:-60px;background:#8dc63f35}
              .hub-art-recursive{background:radial-gradient(ellipse at 25% 30%,#9b70ff50,transparent 50%),linear-gradient(135deg,#211a32,#11131c 72%)}
              .hub-art-recursive:before{width:175px;height:175px;left:-55px;top:-95px;border:1px solid #b18bff88;box-shadow:0 0 0 17px #9b70ff12,0 0 0 35px #9b70ff0c}
              .hub-art-recursive:after{width:115px;height:115px;right:12%;bottom:-75px;border:1px solid #b18bff66}
              .hub-art-reflection{background:radial-gradient(ellipse at 75% 20%,#56b9c855,transparent 52%),linear-gradient(135deg,#14272c,#11151d 72%)}
              .hub-art-reflection:before{width:170px;height:170px;right:-55px;top:-90px;border:1px solid #72d4db88;box-shadow:0 0 0 18px #56b9c812,0 0 0 38px #56b9c80b}
              .hub-art-reflection:after{width:100px;height:100px;left:12%;bottom:-68px;background:#56b9c833}
              .hub-art-stealth{background:radial-gradient(ellipse at 50% 0%,#b18bff3d,transparent 58%),linear-gradient(135deg,#211c2d,#101116 75%)}
              .hub-art-stealth:before{width:190px;height:190px;left:calc(50% - 95px);top:-135px;border:1px solid #c5a4ff88;box-shadow:0 0 0 18px #b18bff12,0 0 0 38px #b18bff0a}
              .hub-art-stealth:after{width:70px;height:70px;right:14%;bottom:-48px;border:1px solid #c5a4ff66}
              .hub-art-subquadratic{background:radial-gradient(ellipse at 30% 20%,#d6ad6344,transparent 54%),linear-gradient(135deg,#2b2418,#11141a 72%)}
              .hub-art-subquadratic:before{width:180px;height:180px;left:-55px;top:-110px;border:1px solid #e3bd7188;box-shadow:0 0 0 18px #d6ad6312,0 0 0 38px #d6ad630a}
              .hub-art-subquadratic:after{width:105px;height:105px;right:12%;bottom:-70px;border:1px solid #e3bd7166}
              .hub-card-content{padding:17px 18px 18px}
              .hub-card-top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
              .hub-card h2{font:650 16px Manrope,sans-serif;color:#eeeae1;margin:0 0 5px}
              .hub-provider{font-size:9px;letter-spacing:1px;color:#a5a2a0;text-transform:uppercase}
              .hub-status{padding:5px 8px;border-radius:20px;font-size:8px;letter-spacing:.7px;white-space:nowrap}
              .hub-status.ok{border:1px solid #5b5039;background:#d6ad6315;color:#e5c27e}
              .hub-status.blocked{border:1px solid #624545;background:#6c30301a;color:#d7a2a2}
              .hub-note{font-size:10px;color:#a6a5ad;line-height:1.7;margin:13px 0}
              .hub-model-id{font:10px ui-monospace,monospace;color:#777b89;overflow-wrap:anywhere;padding:9px 10px;background:#101116;border-radius:7px}
              .hub-card-bottom{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:14px}
              .hub-price{font-size:9px;color:#8f9099;line-height:1.6}
              .hub-use{padding:9px 12px;border:1px solid #78623b;border-radius:7px;background:#d6ad6318;color:#e7c781;font-size:9px;transition:background .2s ease,border-color .2s ease}
              .hub-use:not(:disabled):hover{background:#d6ad6330;border-color:#d6ad63}
              .hub-use:disabled{opacity:.4;cursor:not-allowed}
              @media(max-width:1050px){.hub-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
               @media(prefers-reduced-motion:reduce){.hub-card,.hub-card:before,.hub-art:before,.hub-art:after,.hub-art-mark,.hub-use{transition:none}.hub-card:hover,.hub-card:focus-within{transform:none}}
              .hub-error,.hub-empty{padding:16px;border:1px solid #624545;border-radius:9px;background:#241819;color:#e1b4b4;font-size:10px;line-height:1.7;margin-bottom:14px}
              .hub-foot{margin-top:15px;color:#777985;font-size:9px;line-height:1.7}
              @media(max-width:760px){.model-hub-page{padding:30px 18px 22px}.hub-art{height:132px}.hub-grid{grid-template-columns:1fr}.hub-head{align-items:flex-start}.hub-head p{max-width:250px}.hub-refresh{padding:9px}}
            `}</style>
            <div className="hub-head">
              <div><div className="eyebrow"><span className="eyebrow-line" /> MODEL DIRECTORY</div><h1>Model Hub<span>.</span></h1><p>Review the chat models available to this workspace. Direct provider availability and workspace approval are checked before a model can be used.</p></div>
              <button className="hub-refresh" onClick={() => setModelHubRefreshKey(v => v + 1)} disabled={modelHubLoading}><Activity size={14}/>{modelHubLoading ? "Checking…" : "Recheck providers"}</button>
            </div>
            <div className="hub-policy"><strong>Direct-provider policy.</strong> Only a provider with a verified direct connection and workspace approval can be selected. Groq chat stays blocked until the Preview environment explicitly confirms the organisation is on Groq Free. A Groq Developer plan is billed; Spark AI does not enable paid fallbacks.<br/><strong>Provider data notice.</strong> {modelHubNotice||"Provider retention and training policies vary. Zero-data-retention and no-training protections are not guaranteed. Do not submit sensitive or confidential information."}</div>
            {modelHubError && <div className="hub-error" role="alert">{modelHubError}</div>}
            <div className="hub-meta"><span>{modelHubLoading ? "CHECKING DIRECT PROVIDERS…" : `${modelHub.length} MODELS IN THE CHAT DIRECTORY`}</span><span>{modelHubCheckedAt ? `CHECKED ${new Date(modelHubCheckedAt).toLocaleTimeString()}` : "PROVIDER CHECK REQUIRED"}</span></div>
            {modelHub.length > 0 ? <><div className="hub-filters">{["All Models","Coding","Reasoning","Vision & Files","Tool Use"].map(filter=><button key={filter} className={"hub-filter"+(modelFilter===filter?" active":"")} onClick={()=>setModelFilter(filter)}>{filter}</button>)}</div><p className="hub-manual-note">Model selection is manual in this release. Automatic routing and paid-model fallback are disabled.</p>{filteredModelHub.length>0?<div className="hub-grid">{filteredModelHub.map(model => {
              const verified = model.priceStatus === "available-free-tier";
              const art = model.id.split("/")[0];
              const mark = art === "nvidia" ? "N" : art === "recursive" ? "R" : art === "reflection" ? "B" : art === "groq" ? "G" : "S";
              return <article className={"hub-card"+(model.id===selectedModel?" selected":"")} key={model.id}>
                <div className={`hub-art hub-art-${art}`} aria-hidden="true"><span className="hub-art-mark">{mark}</span><span className="hub-art-caption">{model.provider} · MODEL VISUAL</span></div>
                <div className="hub-card-content">
                  <div className="hub-card-top"><div><h2>{model.name}</h2><span className="hub-provider">{model.provider}</span></div><span className={`hub-status ${verified ? "ok" : "blocked"}`}>{verified ? "FREE PLAN CONFIRMED" : "BLOCKED"}</span></div>
                  <p className="hub-note">{model.note}</p>
                  {model.capabilities?.length ? <p className="hub-note">Capabilities: {model.capabilities.join(" · ")}</p> : null}
                  {model.dataNotice ? <p className="hub-note">{model.dataNotice}</p> : null}
                   {model.blockReason ? <p className="hub-note">{model.blockReason}</p> : null}
                  <div className="hub-model-id">{model.id}</div>
                  <div className="hub-card-bottom"><span className="hub-price">{verified ? "Groq Free plan · rate-limited" : "Direct free-tier access unavailable"}<br/>Context: {model.contextWindow?new Intl.NumberFormat().format(model.contextWindow):"—"} · Max output: {model.maxOutputTokens?new Intl.NumberFormat().format(model.maxOutputTokens):"—"}</span><button className="hub-use" disabled={!verified} onClick={() => {setSelectedModel(model.id);setActive("Workspace");setMobileNav(false);}}>Use in Workspace</button></div>
                </div>
              </article>;
            })}</div>:<div className="hub-empty">No models match this capability filter. Choose All Models to view the full catalogue.</div>}</> : !modelHubLoading && !modelHubError ? <div className="hub-empty">No models are selectable until direct provider availability and Free-plan confirmation succeed. Refresh to retry.</div> : null}
            <p className="hub-foot">Model descriptions are concise directory labels, not independent benchmark claims. Provider health is checked when a request is attempted; uptime is not guaranteed. Provider maximum output is not the Spark AI per-request cap: Standard is capped at 768 output tokens and Premium at 1,500. Model access remains subject to account quotas and workspace activation settings.</p>
          </div>
        ) : active === "AI Studio" ? (
          <AIStudio chatAvailable={chatAvailable} onUsePrompt={value=>{void newConversation().then(created=>{if(created)setPrompt(value);});}} />
        ) : active === "AI Agents" ? (
          <AIAgents chatAvailable={chatAvailable} onUsePrompt={value=>{void newConversation().then(created=>{if(created)setPrompt(value);});}} />
        ) : active === "Knowledge Base" ? (
          <KnowledgeBase chatAvailable={chatAvailable} onUsePrompt={value=>{void newConversation().then(created=>{if(created){setUseKnowledgeBaseContext(true);setPrompt(value);}});}} />
        ) : active === "Shared Library" ? (
          <SharedKnowledgeLibrary />
        ) : active === "Usage" ? (
          <div className="usage-page">
            <style jsx>{`
              .usage-page{width:min(100%,1050px);margin:0 auto;padding:42px 42px 30px;flex:1}
              .usage-head{display:flex;justify-content:space-between;align-items:flex-start;gap:18px;margin-bottom:27px}
              .usage-head h1{font:700 clamp(34px,4vw,48px) Manrope,sans-serif;letter-spacing:-2px;color:#f1efe9;margin:10px 0 7px}
              .usage-head h1 span{color:var(--gold)}.usage-head p{font-size:12px;color:#9294a0;line-height:1.6;margin:0}
              .usage-refresh{display:flex;align-items:center;gap:8px;padding:10px 13px;border:1px solid #51452f;border-radius:8px;background:#d6ad6312;color:#e2c17e;font-size:10px}
              .usage-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-bottom:20px}
              .usage-card{padding:20px;border:1px solid #302f37;border-radius:11px;background:linear-gradient(125deg,#191a20,#13141a)}
              .usage-card small{display:block;color:#9294a0;font-size:9px;letter-spacing:1.2px;margin-bottom:12px}
              .usage-card strong{display:block;color:#f0ece4;font:700 28px Manrope,sans-serif;letter-spacing:-1px}
              .usage-card span{display:block;color:#858794;font-size:10px;margin-top:6px}
              .usage-plan{padding:19px 20px;border:1px solid #51452f;border-radius:11px;background:#d6ad630b;margin-bottom:13px}
              .usage-models{padding:18px 20px;border:1px solid #302f37;border-radius:11px;background:#14151b;margin:0 0 14px}.usage-models h2{font:650 14px Manrope,sans-serif;margin:0 0 12px}.usage-model-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 0;border-top:1px solid #292a32;font-size:10px}.usage-model-row:first-of-type{border-top:0}.usage-model-row small{display:block;color:#858794;font-size:9px;margin-top:4px}
              .usage-plan-top{display:flex;justify-content:space-between;gap:12px;align-items:center}.usage-plan strong{color:#e6c27d;font-size:12px}
              .usage-plan em{font-style:normal;font-size:9px;letter-spacing:1px;color:#c9a86a}.usage-plan p{color:#a4a2a2;font-size:10px;line-height:1.7;margin:10px 0 0}
              .usage-note{padding:14px 16px;border:1px solid #34323a;border-radius:9px;background:#15161c;color:#9697a1;font-size:10px;line-height:1.7}
              .usage-error{padding:10px 12px;margin-bottom:12px;border:1px solid #754b4b;border-radius:8px;background:#241819;color:#e7b4b4;font-size:10px}
              @media(max-width:760px){.usage-page{padding:30px 18px 22px}.usage-grid{gap:8px}.usage-card{padding:15px}.usage-card strong{font-size:23px}.usage-head p{max-width:250px}.usage-refresh{padding:9px}}
            `}</style>
            <div className="usage-head"><div><div className="eyebrow"><span className="eyebrow-line" /> ACCOUNT & CONSUMPTION</div><h1>Usage<span>.</span></h1><p>Review recorded Spark AI activity and account consumption.</p></div><button className="usage-refresh" onClick={() => setUsageRefreshKey(v => v + 1)} disabled={usageLoading}><Activity size={14} /> {usageLoading ? "Refreshing…" : "Refresh"}</button></div>
            {usageError && <div className="usage-error" role="alert">{usageError}</div>}
            <div className="usage-plan"><div className="usage-plan-top"><strong>{!usageSummary?"Loading account plan…":usageSummary.plan==="premium"?"Premium account":"Standard account"}</strong><em>{usageSummary?.aiEnabled===false?"AI SUSPENDED":usageSummary?.plan==="premium"?"PREMIUM":usageSummary?.plan==="founder"?"FOUNDER":usageSummary?.plan==="admin"?"ADMIN":"STANDARD"}</em></div><p>Daily allowance: {usageSummary?.limits?.dailyRequests===null?"Unlimited":usageSummary?.limits?.dailyRequests??"—"} requests · Monthly allowance: {usageSummary?.limits?.monthlyRequests===null?"Unlimited":usageSummary?.limits?.monthlyRequests??"—"} requests. Per-request caps: {usageSummary?.limits?.maxInputTokens??"—"} input / {usageSummary?.limits?.maxOutputTokens??"—"} output tokens. Only server-approved Groq access is permitted. Chat remains blocked until the Groq organisation is explicitly confirmed on its Free plan. Developer plan usage is billed; paid fallback is disabled.</p><p style={{marginTop:8}}>Remaining today: {usageSummary?.remaining?.dailyRequests===null?"Unlimited":usageSummary?.remaining?.dailyRequests??"—"} · Remaining this month: {usageSummary?.remaining?.monthlyRequests===null?"Unlimited":usageSummary?.remaining?.monthlyRequests??"—"}</p></div>
            <div className="usage-grid">
              <div className="usage-card"><small>TODAY · REQUESTS</small><strong>{usageLoading || !usageSummary ? "—" : usageSummary.today.requests.toLocaleString()}</strong><span>Successful requests today (UTC)</span></div>
              <div className="usage-card"><small>TODAY · TOKENS</small><strong>{usageLoading || !usageSummary ? "—" : (usageSummary.today.inputTokens+usageSummary.today.outputTokens).toLocaleString()}</strong><span>Input and output tokens recorded</span></div>
              <div className="usage-card"><small>LAST 30 DAYS · REQUESTS</small><strong>{usageLoading || !usageSummary ? "—" : usageSummary.last30Days.requests.toLocaleString()}</strong><span>Recorded request activity</span></div>
              <div className="usage-card"><small>LAST 30 DAYS · TOKENS</small><strong>{usageLoading || !usageSummary ? "—" : (usageSummary.last30Days.inputTokens+usageSummary.last30Days.outputTokens).toLocaleString()}</strong><span>Input and output tokens recorded</span></div>
              <div className="usage-card"><small>THIS MONTH · REQUESTS</small><strong>{usageLoading || !usageSummary ? "—" : (usageSummary.month?.requests ?? 0).toLocaleString()}</strong><span>Requests recorded this month</span></div>
              <div className="usage-card"><small>THIS MONTH · TOKENS</small><strong>{usageLoading || !usageSummary ? "—" : ((usageSummary.month?.inputTokens ?? 0)+(usageSummary.month?.outputTokens ?? 0)).toLocaleString()}</strong><span>Input and output tokens this month</span></div>
            </div>
            <section className="usage-models"><h2>Model usage · last 30 days</h2>{usageLoading?<p className="muted">Loading model usage…</p>:usageSummary?.modelUsage?.length?usageSummary.modelUsage.map(item=>{const model=FREE_CHAT_MODELS.find(candidate=>candidate.id===item.model);return <div className="usage-model-row" key={item.model}><span><strong>{model?.name||item.model}</strong><small>{model?.provider||item.model.split("/")[0]}</small></span><strong>{item.requests.toLocaleString()} requests</strong></div>}):<p className="muted">No assistant responses have been recorded in the last 30 days.</p>}</section>
            <div className="usage-note">{usageLoading ? "Loading usage records…" : "Usage reporting reads private daily records. Daily and monthly limits are enforced before provider calls. Provider availability and plan terms can change; paid-model fallback is blocked."}</div>
          </div>
         ) : active === "Verification" ? (
          <VerificationCenter />
         ) : active === "Support" ? (
          <SupportCenter />
        ) : active === "Report a concern" ? (
          <ModerationCenter />
        ) : active === "Settings" ? (
          <SettingsCenter onDefaultModelChange={setSelectedModel} userId={user.uid} userEmail={user.email || ""} onProfileNameChange={setProfileDisplayName} onPersonalizationChange={setPersonalization} onOpenHistory={()=>setActive("History")} onOpenKnowledgeBase={()=>setActive("Knowledge Base")} onOpenModelHub={()=>setActive("Model Hub")} onOpenUsage={()=>setActive("Usage")} usageSummary={usageSummary} usageLoading={usageLoading} availableModelIds={modelHub.filter(model=>model.priceStatus==="available-free-tier").map(model=>model.id)} modelHubLoading={modelHubLoading} />
        ) : active === "Saved Items" ? (<SavedItems onOpenConversation={id=>{void openConversation(id);}} />) : active === "History" ? (
          <div className="history-page">
            <style jsx>{`
              .history-page{width:min(100%,1050px);margin:0 auto;padding:42px 42px 30px;flex:1}
              .history-heading{display:flex;justify-content:space-between;align-items:flex-start;gap:18px;margin-bottom:25px}
              .history-heading h1{font:700 clamp(34px,4vw,48px) Manrope,sans-serif;letter-spacing:-2px;color:#f1efe9;margin:10px 0 7px}
              .history-heading h1 span{color:var(--gold)}
              .history-heading p{font-size:12px;color:#9294a0;line-height:1.6;margin:0}
              .history-refresh{display:flex;align-items:center;gap:8px;padding:10px 13px;border:1px solid #51452f;border-radius:8px;background:#d6ad6312;color:#e2c17e;font-size:10px}
              .history-refresh:disabled{opacity:.55;cursor:wait}
              .history-search{display:flex;align-items:center;gap:10px;padding:0 14px;height:46px;border:1px solid #33313a;border-radius:9px;background:#14151b;margin-bottom:17px;color:#8c8e9a}
              .history-search input{flex:1;min-width:0;background:transparent;border:0;outline:0;color:#eeeae1;font:inherit;font-size:12px}
              .history-meta{font-size:9px;letter-spacing:1.2px;color:#858794;margin:0 0 10px}
              .history-cards{display:flex;flex-direction:column;gap:8px}
              .history-card{display:flex;align-items:center;gap:8px;border:1px solid #292a33;border-radius:10px;background:linear-gradient(110deg,#17181e,#121319);padding:5px 8px 5px 5px}
              .history-open{display:flex;align-items:center;gap:12px;flex:1;min-width:0;padding:10px;border:0;background:transparent;text-align:left;color:#e8e4dc}
              .history-icon{width:34px;height:34px;flex:none;display:grid;place-items:center;border-radius:9px;background:#d6ad6315;color:var(--gold)}
              .history-copy{display:flex;flex-direction:column;gap:5px;min-width:0;flex:1}
              .history-copy strong{font-size:11px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
              .history-copy small{font-size:9px;color:#858794}
              .history-open>svg{color:#777987;flex:none}
              .history-archive{padding:8px 10px;border:1px solid #39313a;border-radius:7px;background:#20191c;color:#c99c9c;font-size:9px}
              .history-empty{padding:35px 18px;text-align:center;border:1px dashed #38343b;border-radius:11px;color:#9294a0;font-size:11px;line-height:1.7}
              .history-error{padding:10px 12px;margin-bottom:12px;border:1px solid #754b4b;border-radius:8px;background:#241819;color:#e7b4b4;font-size:10px}
              @media(max-width:760px){.history-page{padding:30px 18px 22px}.history-heading{align-items:flex-start}.history-heading p{max-width:250px}.history-refresh{padding:9px}.history-archive{padding:8px}.history-copy strong{max-width:190px}}
            `}</style>
            <div className="history-heading">
              <div><div className="eyebrow"><span className="eyebrow-line" /> YOUR CONVERSATION LIBRARY</div><h1>History<span>.</span></h1><p>Search, rename, archive and restore your saved conversations.</p></div>
              <button className="history-refresh" onClick={() => void refreshHistory()} disabled={historyLoading}><Activity size={14} /> {historyLoading ? "Refreshing…" : "Refresh"}</button>
            </div>
            <div className="history-search"><Globe2 size={15}/><input value={historyQuery} onChange={e=>setHistoryQuery(e.target.value)} placeholder="Search conversations by title…" aria-label="Search conversation history"/></div>
            <div style={{display:"flex",gap:8,marginBottom:16}}>
              <button className="history-archive" style={historyFilter==="active"?{borderColor:"#8c7146",color:"#e5c27e"}:{}} onClick={()=>setHistoryFilter("active")}>Active · {conversations.length}</button>
              <button className="history-archive" style={historyFilter==="archived"?{borderColor:"#8c7146",color:"#e5c27e"}:{}} onClick={()=>setHistoryFilter("archived")}>Archived · {archivedConversations.length}</button>
            </div>
            {historyError && <div className="history-error" role="alert">{historyError}</div>}
            <p className="history-meta">{filteredConversations.length} {historyFilter.toUpperCase()} {filteredConversations.length===1?"CONVERSATION":"CONVERSATIONS"}</p>
            <div className="history-cards">
              {historyLoading?<div className="history-empty"><Activity size={17}/> Loading conversations…</div>:historyError?<div className="history-empty">Conversation history could not be loaded. Use Refresh to try again.</div>:filteredConversations.length===0?<div className="history-empty">{historyFilter==="archived"?"No archived conversations.":"No saved conversations yet. Start a new conversation to create your history."}</div>:filteredConversations.map(item=><article className="history-card" key={item.id}>
                {renamingId===item.id?<div style={{display:"flex",gap:7,flex:1,padding:8}}><input value={renameValue} maxLength={120} onChange={event=>setRenameValue(event.target.value)} aria-label="New conversation title" style={{flex:1,minWidth:0,background:"#101116",border:"1px solid #51452f",borderRadius:6,color:"#eeeae1",padding:"8px 10px"}}/><button className="history-archive" onClick={()=>void renameConversation(item.id)}>Save</button><button className="history-archive" onClick={()=>setRenamingId(null)}>Cancel</button></div>:<button className="history-open" onClick={()=>void openConversation(item.id)}><span className="history-icon"><MessageSquare size={16}/></span><span className="history-copy"><strong>{item.title||"New conversation"}</strong><small>{new Date(item.last_message_at||item.updated_at||item.created_at||Date.now()).toLocaleString()}</small></span><ChevronRight size={16}/></button>}
                {historyFilter==="active"?<><button className="history-archive" onClick={()=>{setRenamingId(item.id);setRenameValue(item.title||"New conversation");}}>Rename</button><button className="history-archive" onClick={()=>void archiveConversation(item.id)}>Archive</button><button className="history-archive" onClick={()=>void exportConversation(item.id)}>Export</button></>:<><button className="history-archive" onClick={()=>void restoreConversation(item.id)}>Restore</button><button className="history-archive" onClick={()=>void exportConversation(item.id)}>Export</button><button className="history-archive" onClick={()=>setDeleteConfirmId(item.id)}>Delete</button></>}
              </article>)}
            </div>
            {deleteConfirmId&&<div className="spark-dialog-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setDeleteConfirmId(null)}}><section className="spark-confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="history-delete-title"><div className="spark-dialog-icon"><History size={19}/></div><p className="spark-dialog-kicker">ARCHIVED CONVERSATION</p><h2 id="history-delete-title">Permanently delete this conversation?</h2><p>“{archivedConversations.find(item=>item.id===deleteConfirmId)?.title||"This conversation"}” and its saved messages will be permanently removed. Export it first if you may need a copy later.</p><div className="spark-dialog-actions"><button className="spark-dialog-secondary" onClick={()=>setDeleteConfirmId(null)}>Keep conversation</button><button className="spark-dialog-danger" onClick={()=>void deleteConversation(deleteConfirmId)}>Delete permanently</button></div></section></div>}
          </div>
        ) : (
          <div className="section-placeholder">
            <div className="placeholder-icon"><Sparkles size={22} /></div>
            <span className="eyebrow">SPARK AI WORKSPACE</span>
            <h1>{active}<span>.</span></h1>
            <p role="status">This section is not available in the User Portal. Return to Workspace and choose one of the available sections.</p>
            <button className="back-workspace" onClick={() => setActive("Workspace")}>Return to Workspace <ArrowUp size={15} /></button>
          </div>
        )}
      </section>
    </main>
  );
}
