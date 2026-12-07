"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function SignInPage() {
  const [mode,setMode]=useState<"signin"|"signup">("signin");
  const [email,setEmail]=useState(""); const [password,setPassword]=useState("");
  const [name,setName]=useState(""); const [message,setMessage]=useState(""); const [busy,setBusy]=useState(false);
  async function resendConfirmation(){
    setBusy(true); setMessage("");
    const supabase=createClient();
    if(!supabase){setMessage("Connect your Supabase project to enable artist accounts.");setBusy(false);return;}
    const {error}=await supabase.auth.resend({type:"signup",email,options:{emailRedirectTo:`${window.location.origin}/auth/callback`}});
    setMessage(error?.message||"Confirmation email sent. Check your inbox and spam folder.");
    setBusy(false);
  }
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault(); setBusy(true); setMessage("");
    const supabase=createClient();
    if(!supabase){setMessage("Connect your Supabase project to enable artist accounts. Add the two NEXT_PUBLIC_SUPABASE values in Vercel.");setBusy(false);return;}
    const result=mode==="signup"
      ? await supabase.auth.signUp({email,password,options:{data:{display_name:name},emailRedirectTo:`${window.location.origin}/auth/callback`}})
      : await supabase.auth.signInWithPassword({email,password});
    if(result.error) setMessage(result.error.message);
    else if(mode==="signup"&&!result.data.session) setMessage("Account created. Check your email for the confirmation link, then sign in.");
    else window.location.href="/studio";
    setBusy(false);
  }
  return <section className="page-shell"><div className="form-card"><div className="section-kicker">Basotho artist access</div><h1>{mode==="signin"?"Welcome back.":"Make a space for your work."}</h1><p>{mode==="signin"?"Sign in to manage your artworks, artist profile and enquiries.":"Create an account for your visual art or craft practice. Public profiles and artworks require gallery admin approval."}</p>
    <form onSubmit={submit}>
      {mode==="signup"&&<div className="form-field"><label htmlFor="name">Artist or studio name</label><input id="name" value={name} onChange={e=>setName(e.target.value)} required minLength={2}/></div>}
      <div className="form-field"><label htmlFor="email">Email address</label><input id="email" type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} required/></div>
      <div className="form-field"><label htmlFor="password">Password</label><input id="password" type="password" autoComplete={mode==="signin"?"current-password":"new-password"} minLength={8} value={password} onChange={e=>setPassword(e.target.value)} required/></div>
      {message&&<p className="form-message" role="status">{message}</p>}
      <button className="button form-submit" disabled={busy}>{busy?"Please wait…":mode==="signin"?"Sign in ↗":"Create account ↗"}</button>
      {mode==="signup"&&<button type="button" className="text-link" disabled={busy||!email} onClick={resendConfirmation}>Resend confirmation email</button>}
    </form>
    <p>{mode==="signin"?"New to Paulssketches?":"Already have an account?"} <button className="text-link" style={{background:"none",border:0,cursor:"pointer"}} onClick={()=>{setMode(mode==="signin"?"signup":"signin");setMessage("");}}>{mode==="signin"?"Create an account":"Sign in"}</button></p>
    <p className="mono">For Basotho artists and craftspeople across disciplines. Your email stays private.</p>
  </div></section>;
}
