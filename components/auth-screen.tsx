"use client";

import { useEffect, useState } from "react";
import { createUserWithEmailAndPassword, GoogleAuthProvider, signInWithEmailAndPassword, signInWithPopup } from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase/client";
import SparkMark from "@/components/spark-mark";
import { ArrowLeft, ArrowRight, LockKeyhole, Mail } from "lucide-react";

type AuthMode = "signin" | "signup" | null;
type IntroState = "checking" | "intro" | "ready";

export default function AuthScreen() {
  const [introState, setIntroState] = useState<IntroState>("checking");
  const [mode, setMode] = useState<AuthMode>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setIntroState(sessionStorage.getItem("sparkai:opening-sequence:v1") === "seen" ? "ready" : "intro");
  }, []);

  function finishIntro() {
    sessionStorage.setItem("sparkai:opening-sequence:v1", "seen");
    setIntroState("ready");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!mode) return;
    setBusy(true);
    setError("");
    try {
      const auth = getFirebaseAuth();
      if (mode === "signup") await createUserWithEmailAndPassword(auth, email.trim(), password);
      else await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (e) {
      setError(e instanceof Error ? e.message.replace("Firebase: ", "") : "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    setBusy(true);
    setError("");
    try {
      await signInWithPopup(getFirebaseAuth(), new GoogleAuthProvider());
    } catch (e) {
      setError(e instanceof Error ? e.message.replace("Firebase: ", "") : "Google sign-in failed.");
    } finally {
      setBusy(false);
    }
  }

  if (introState === "checking") {
    return <main className="spark-intro spark-intro-static"><div className="intro-static-mark"><SparkMark size={58} variant="light" /></div></main>;
  }

  if (introState === "intro") {
    return (
      <main className="spark-intro" onAnimationEnd={event => { if (event.currentTarget === event.target) finishIntro(); }}>
        <div className="intro-atmosphere" />
        <div className="intro-topline"><span>SPARK STACK INTERNATIONAL</span><span>INTELLIGENCE SYSTEMS</span></div>
        <div className="intro-heartbeat" aria-hidden="true">
          <svg viewBox="0 0 1200 220" preserveAspectRatio="none">
            <defs>
              <linearGradient id="heartbeat-gold" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#8E6A35" stopOpacity=".2" />
                <stop offset=".45" stopColor="#E7BD72" />
                <stop offset="1" stopColor="#FFF1CF" />
              </linearGradient>
              <filter id="heartbeat-glow" x="-20%" y="-100%" width="140%" height="300%">
                <feGaussianBlur stdDeviation="5" result="blur" />
                <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
              </filter>
            </defs>
            <path className="heartbeat-base" d="M0 110H160L190 110 215 82 235 135 260 30 286 190 310 110H390L420 110 445 72 465 142 490 15 516 200 540 110H640L670 110 695 86 715 132 740 42 766 176 790 110H1200" />
            <path className="heartbeat-trace" d="M0 110H160L190 110 215 82 235 135 260 30 286 190 310 110H390L420 110 445 72 465 142 490 15 516 200 540 110H640L670 110 695 86 715 132 740 42 766 176 790 110H1200" />
          </svg>
          <span className="energy-spark spark-one" /><span className="energy-spark spark-two" /><span className="energy-spark spark-three" />
        </div>
        <div className="intro-straight-line"><span /></div>
        <div className="intro-activation" aria-live="off">SYSTEM ACTIVATED</div>
        <div className="intro-identity">
          <div className="intro-logo"><SparkMark size={76} variant="light" /></div>
          <div className="intro-wordmark">SPARK <span>AI</span></div>
          <div className="intro-powered">POWERED BY SPARK STACK INTERNATIONAL</div>
          <div className="intro-tagline">INTELLIGENCE. CREATIVITY. POSSIBILITY.</div>
        </div>
        <button className="intro-skip" onClick={finishIntro}>Skip intro <ArrowRight size={13} /></button>
        <div className="intro-version">A NEW INTELLIGENCE WORKSPACE</div>
        <style jsx global>{`
          .spark-intro{position:fixed;inset:0;z-index:1000;overflow:hidden;display:grid;place-items:center;background:#09090e;color:#f5efe3;isolation:isolate;animation:intro-exit 5s linear forwards}
          .spark-intro-static{animation:none}
          .intro-atmosphere{position:absolute;inset:-20%;z-index:-1;background:radial-gradient(ellipse at 50% 48%,#9c83ef13 0%,transparent 38%),radial-gradient(ellipse at 50% 58%,#d6ad6311 0%,transparent 48%);animation:atmosphere-breathe 5s ease-in-out infinite alternate}
          .intro-topline{position:absolute;top:32px;left:5vw;right:5vw;display:flex;justify-content:space-between;color:#77727f;font-size:9px;font-weight:700;letter-spacing:2.2px}
          .intro-heartbeat{position:absolute;top:43%;left:0;width:100%;height:190px;transform:translateY(-50%);opacity:1;animation:heartbeat-clear .42s ease-out 2.78s forwards}
          .intro-heartbeat svg{width:100%;height:100%;overflow:visible}
          .heartbeat-base,.heartbeat-trace{fill:none;stroke-linecap:round;stroke-linejoin:round}
          .heartbeat-base{stroke:#8e713e;stroke-width:1.2;opacity:.16}
          .heartbeat-trace{stroke:url(#heartbeat-gold);stroke-width:2.1;filter:url(#heartbeat-glow);stroke-dasharray:3000;stroke-dashoffset:3000;animation:heartbeat-draw 2.85s cubic-bezier(.48,.02,.82,.62) forwards}
          .energy-spark{position:absolute;top:50%;width:4px;height:4px;border-radius:50%;background:#fff0c5;box-shadow:0 0 9px 3px #e7bd72aa,0 0 22px 7px #a78bfa55;opacity:0}
          .spark-one{animation:spark-run 1.65s linear .7s 1 forwards}.spark-two{animation:spark-run 1.1s linear 1.45s 1 forwards}.spark-three{animation:spark-run .72s linear 2.05s 1 forwards}
          .intro-straight-line{position:absolute;top:43%;left:8%;right:8%;height:1px;transform:translateY(-50%) scaleX(0);transform-origin:center;background:linear-gradient(90deg,transparent,#d6ad6366 15%,#fff1d0 50%,#d6ad6366 85%,transparent);box-shadow:0 0 12px #e7bd7266;animation:line-stabilize .42s cubic-bezier(.2,.8,.2,1) 2.72s forwards, line-clear .28s ease-out 3.82s forwards}
          .intro-straight-line span{position:absolute;inset:-10px 0;background:linear-gradient(90deg,transparent,transparent 43%,#fff7df 50%,transparent 57%,transparent);filter:blur(7px);opacity:0;animation:light-sweep .72s ease-out 3.28s forwards}
          .intro-activation{position:absolute;top:43%;left:0;right:0;transform:translateY(-50%);text-align:center;color:#e7bd72;font-size:10px;font-weight:800;letter-spacing:4px;text-shadow:0 0 18px #e7bd7270;opacity:0;animation:activation-reveal .42s ease-out 3.38s forwards,activation-clear .2s ease-in 3.96s forwards}
          .intro-identity{position:absolute;top:43%;left:0;right:0;display:flex;align-items:center;flex-direction:column;transform:translateY(56px);opacity:0;animation:identity-reveal .78s cubic-bezier(.2,.75,.2,1) 4.12s forwards}
          .intro-logo{width:94px;height:94px;display:grid;place-items:center;border:1px solid #d6ad6340;border-radius:29px;background:linear-gradient(145deg,#211d2a,#121117);box-shadow:0 0 55px #d6ad6320,0 0 90px #9c83ef12,inset 0 0 24px #fff1d00a}
          .intro-wordmark{margin-top:18px;font:800 clamp(34px,5vw,52px)/1 Manrope,Arial,sans-serif;letter-spacing:8px;color:#f5f0e7;text-shadow:0 0 25px #e7bd7220}
          .intro-wordmark span{color:#e7bd72}
          .intro-powered{margin-top:13px;color:#c9b58f;font-size:10px;font-weight:700;letter-spacing:3px;text-align:center}
          .intro-tagline{margin-top:11px;color:#827d8d;font-size:8px;letter-spacing:2.6px}
          .intro-skip{position:absolute;right:5vw;bottom:34px;display:flex;align-items:center;gap:7px;padding:8px 11px;border:1px solid #ffffff20;border-radius:20px;background:#ffffff08;color:#aaa4b2;font-size:10px}
          .intro-version{position:absolute;left:5vw;bottom:39px;color:#5d5966;font-size:8px;letter-spacing:2px}
          @keyframes heartbeat-draw{0%{stroke-dashoffset:3000;opacity:.25}30%{stroke-dashoffset:2450;opacity:.65}62%{stroke-dashoffset:1150;opacity:1}100%{stroke-dashoffset:0;opacity:1}}\n          @keyframes heartbeat-clear{to{opacity:0;visibility:hidden}}
          @keyframes spark-run{0%{left:0;opacity:0;transform:scale(.5)}8%{opacity:1;transform:scale(1.2)}90%{opacity:.8}100%{left:100%;opacity:0;transform:scale(.2)}}
          @keyframes line-stabilize{0%{transform:translateY(-50%) scaleX(0)}100%{transform:translateY(-50%) scaleX(1)}}\n          @keyframes line-clear{to{opacity:0;transform:translateY(-50%) scaleX(.94)}}
          @keyframes light-sweep{0%{opacity:0;transform:translateX(-55%)}20%{opacity:1}100%{opacity:0;transform:translateX(55%)}}
          @keyframes activation-reveal{0%{opacity:0;filter:blur(5px);letter-spacing:7px}100%{opacity:1;filter:blur(0);letter-spacing:4px}}
          @keyframes activation-clear{to{opacity:0;filter:blur(5px);transform:translateY(-58%)}}
          @keyframes identity-reveal{0%{opacity:0;transform:translateY(56px) scale(.97);filter:blur(9px)}100%{opacity:1;transform:translateY(0) scale(1);filter:blur(0)}}
          @keyframes intro-exit{0%,94%{opacity:1;visibility:visible}100%{opacity:0;visibility:hidden;pointer-events:none}}
          @keyframes atmosphere-breathe{from{transform:scale(.96);opacity:.65}to{transform:scale(1.05);opacity:1}}
          @media(max-width:600px){.intro-topline{top:22px;font-size:7px;letter-spacing:1.3px}.intro-heartbeat{height:130px;top:42%}.intro-identity{top:42%}.intro-logo{width:78px;height:78px;border-radius:24px}.intro-powered{font-size:8px;letter-spacing:1.8px;padding:0 20px}.intro-tagline{font-size:7px;letter-spacing:1.4px}.intro-version{font-size:7px;left:20px}.intro-skip{right:20px;bottom:24px}}
          @media(prefers-reduced-motion:reduce){.spark-intro:not(.spark-intro-static){animation-duration:.01ms}.heartbeat-trace,.energy-spark,.intro-straight-line,.intro-straight-line span,.intro-activation,.intro-identity{animation-duration:.01ms!important;animation-delay:0s!important}.intro-identity{opacity:1;transform:none}}
        `}</style>
      </main>
    );
  }

  return (
    <main className="auth-shell spark-gateway-shell">
      <div className="gateway-glow gateway-glow-gold" /><div className="gateway-glow gateway-glow-violet" />
      <div className="spark-gateway">
        <div className="gateway-brand">
          <div className="gateway-mark"><SparkMark size={58} variant="light" /></div>
          <div className="gateway-wordmark">SPARK <span>AI</span></div>
          <div className="gateway-powered">POWERED BY SPARK STACK INTERNATIONAL</div>
          <p className="gateway-tagline">Your space to think, create and build.</p>
        </div>

        {mode === null ? (
          <div className="gateway-actions">
            <button className="gateway-primary" onClick={() => setMode("signin")}>Sign in to Spark AI <ArrowRight size={17} /></button>
            <button className="gateway-secondary" onClick={() => setMode("signup")}>Create your account</button>
            <div className="gateway-divider"><span />SECURE WORKSPACE ACCESS<span /></div>
            <button className="gateway-google" onClick={google} disabled={busy}>Continue with Google</button>
          </div>
        ) : (
          <div className="auth-panel gateway-auth-panel">
            <button className="gateway-back" onClick={() => { setMode(null); setError(""); }}><ArrowLeft size={14} /> Back to welcome</button>
            <div className="auth-eyebrow">{mode === "signin" ? "WELCOME BACK" : "GET STARTED"}</div>
            <h1>{mode === "signin" ? "Sign in." : "Create your account."}</h1>
            <p className="auth-subtitle">Continue to your Spark AI intelligence workspace.</p>
            <form onSubmit={submit} className="auth-form">
              <label>Email address</label>
              <div className="auth-input"><Mail size={16} /><input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder="you@example.com" /></div>
              <label>Password</label>
              <div className="auth-input"><LockKeyhole size={16} /><input type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} value={password} onChange={e => setPassword(e.target.value)} minLength={6} required placeholder="At least 6 characters" /></div>
              {error && <p className="auth-error" role="alert">{error}</p>}
              <button className="auth-submit" disabled={busy}>{busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"} <ArrowRight size={16} /></button>
            </form>
            <div className="auth-divider"><span />OR<span /></div>
            <button className="google-signin" onClick={google} disabled={busy}>Continue with Google</button>
            <p className="auth-switch">{mode === "signin" ? "New to Spark AI?" : "Already have an account?"} <button onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setError(""); }}>{mode === "signin" ? "Create account" : "Sign in"}</button></p>
          </div>
        )}
        <p className="gateway-privacy">Secure identity · Free-model-first AI workspace · Built by Spark Stack International</p>
      </div>
      <style jsx global>{`
        .spark-gateway-shell{position:relative;overflow:hidden;min-height:100vh;background:#09090e;isolation:isolate}
        .gateway-glow{position:absolute;width:520px;height:520px;border-radius:50%;filter:blur(100px);pointer-events:none;z-index:-1}
        .gateway-glow-gold{top:-290px;left:calc(50% - 260px);background:#d6ad6314}
        .gateway-glow-violet{bottom:-390px;right:-180px;background:#9c83ef13}
        .spark-gateway{width:min(100% - 36px,470px);margin:auto;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:46px 0 28px}
        .gateway-brand{display:flex;flex-direction:column;align-items:center;text-align:center;margin-bottom:36px}
        .gateway-mark{width:88px;height:88px;border-radius:27px;display:grid;place-items:center;background:linear-gradient(145deg,#211d2a,#121117);border:1px solid #d6ad6340;box-shadow:0 0 48px #d6ad6318,0 0 85px #9c83ef12}
        .gateway-wordmark{margin-top:18px;font:800 35px/1 Manrope,Arial,sans-serif;letter-spacing:6px;color:#f5f0e7}.gateway-wordmark span{color:#e7bd72}
        .gateway-powered{margin-top:12px;font-size:9px;letter-spacing:2px;font-weight:700;color:#c9b58f}
        .gateway-tagline{margin:13px 0 0;color:#92909c;font-size:12px}
        .gateway-actions{width:100%;display:flex;flex-direction:column;gap:11px}
        .gateway-primary,.gateway-secondary,.gateway-google{height:49px;border-radius:10px;display:flex;align-items:center;justify-content:center;gap:10px;font-size:12px;font-weight:700;transition:transform .2s,border-color .2s,background .2s}
        .gateway-primary{background:linear-gradient(110deg,#f0d394,#c99b50);color:#1b150c;border:1px solid #f0d394;box-shadow:0 8px 28px #d6ad6322}
        .gateway-primary:hover{transform:translateY(-2px);box-shadow:0 12px 34px #d6ad6333}
        .gateway-secondary{background:#ffffff06;color:#e7e1d6;border:1px solid #ffffff20}
        .gateway-secondary:hover,.gateway-google:hover{border-color:#b99a62;background:#ffffff0c}
        .gateway-divider{display:flex;align-items:center;gap:12px;margin:12px 0 1px;color:#716b79;font-size:8px;letter-spacing:1.6px;white-space:nowrap}
        .gateway-divider span{height:1px;background:#ffffff17;flex:1}
        .gateway-google{width:100%;background:transparent;border:1px solid #ffffff20;color:#d8d2de}
        .gateway-privacy{margin-top:auto;padding-top:35px;color:#65616d;font-size:9px;letter-spacing:.4px;text-align:center}
        .gateway-auth-panel{width:100%;max-width:440px;margin:0;padding:24px;border-color:#ffffff18;background:#111117e8;box-shadow:0 20px 70px #0008}
        .gateway-back{display:flex;align-items:center;gap:7px;background:none;border:0;color:#aaa2b1;font-size:10px;margin:0 0 24px;padding:0}
        .gateway-auth-panel h1{font:700 29px Manrope,sans-serif;letter-spacing:-1.2px;margin:9px 0;color:#f1efe9}
        .gateway-auth-panel .auth-subtitle{font-size:11px;color:#9294a0;margin:0 0 22px}
        .gateway-auth-panel .auth-form label{display:block;color:#aaa6b0;font-size:10px;margin:13px 0 7px}
        .gateway-auth-panel .auth-input{height:44px;display:flex;align-items:center;gap:10px;padding:0 12px;border:1px solid #34323d;border-radius:9px;background:#0b0c11;color:#8e8998}
        .gateway-auth-panel .auth-input:focus-within{border-color:#a98a53;box-shadow:0 0 0 3px #d6ad6312}
        .gateway-auth-panel .auth-input input{width:100%;min-width:0;background:transparent;border:0;outline:0;color:#f1efe9;font:12px 'DM Sans',sans-serif}
        .gateway-auth-panel .auth-submit{width:100%;height:45px;margin-top:18px;border:1px solid #e5c17d;border-radius:9px;background:linear-gradient(110deg,#f0d394,#c99b50);color:#1b150c;display:flex;align-items:center;justify-content:center;gap:10px;font-size:11px;font-weight:700}
        .gateway-auth-panel .auth-submit:disabled,.gateway-google:disabled{opacity:.55;cursor:wait}
        .gateway-auth-panel .auth-divider{display:flex;align-items:center;gap:12px;margin:18px 0;color:#77717f;font-size:9px}
        .gateway-auth-panel .auth-divider span{height:1px;background:#ffffff18;flex:1}
        .gateway-auth-panel .google-signin{width:100%;height:42px;border:1px solid #ffffff20;border-radius:9px;background:transparent;color:#d8d2de;font-size:11px}
        .gateway-auth-panel .auth-switch{color:#8e8998;font-size:10px;text-align:center;margin:18px 0 0}
        .gateway-auth-panel .auth-switch button{border:0;background:none;color:#e3c27e;font-weight:700}
        .gateway-auth-panel .auth-error{color:#f0a2a2;font-size:10px;line-height:1.6}
        @media(max-width:520px){.gateway-wordmark{font-size:31px}.gateway-powered{font-size:7px;letter-spacing:1.3px}.gateway-auth-panel{padding:20px}}
        @media(prefers-reduced-motion:reduce){.gateway-primary,.gateway-secondary,.gateway-google{transition:none}}
      `}</style>
    </main>
  );
}
