"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Post = { id:string; author_id:string; body:string; image_path:string|null; status:string; review_note:string|null; created_at:string; profiles:{display_name:string|null;district:string|null}[]|null };
export default function CommunityModerationClient({posts:initial,loadError}:{posts:Post[];loadError:string}) {
 const [posts,setPosts]=useState(initial); const [notes,setNotes]=useState<Record<string,string>>({}); const [busy,setBusy]=useState(""); const [message,setMessage]=useState("");
 const db=createClient();
 async function review(post:Post,status:"approved"|"rejected") {
  if(!db||busy)return;
  const note=(notes[post.id]||"").trim();
  if(status==="rejected"&&!note){setMessage("Add a short review note before rejecting a post.");return;}
  setBusy(post.id);setMessage("");
  const {data:{user}}=await db.auth.getUser();
  if(!user){setMessage("Your session has expired. Sign in again.");setBusy("");return;}
  const {data,error}=await db.from("community_posts").update({status,review_note:note||null,reviewed_by:user.id,reviewed_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",post.id).eq("status","pending").select("id").maybeSingle();
  if(error)setMessage("Review could not be saved: "+error.message);
  else if(!data)setMessage("No post was updated. Refresh the queue and try again.");
  else {setPosts(current=>current.filter(p=>p.id!==post.id));setMessage(status==="approved"?"Post approved and published in the Community feed.":"Post rejected. The author can see your note in their own Community view.");}
  setBusy("");
 }
 function imageUrl(path:string){return db?.storage.from("artworks").getPublicUrl(path).data.publicUrl||"";}
 return <div className="community-review-list">
  {loadError&&<p className="form-message" role="alert">{loadError}</p>}{message&&<p className="form-message" role="status">{message}</p>}
  <div className="community-feed-heading"><h2>Pending posts ({posts.length})</h2></div>
  {posts.length?posts.map(post=><article className="panel community-post" key={post.id}>
   <div className="community-post-head"><div><strong>{post.profiles?.[0]?.display_name||"Artist account"}</strong><small>{post.profiles?.[0]?.district||"District not provided"} · {new Date(post.created_at).toLocaleString()}</small></div><span className="community-status community-status-pending">Awaiting review</span></div>
   <p className="community-post-body">{post.body}</p>{post.image_path&&<img className="community-post-image" src={imageUrl(post.image_path)} alt="Image attached to pending community post"/>}
   <label className="form-field">Review note (required if rejecting)<textarea rows={2} maxLength={500} value={notes[post.id]||""} onChange={e=>setNotes(current=>({...current,[post.id]:e.target.value}))} placeholder="Optional feedback for the artist"/></label>
   <div className="hero-actions"><button className="button" disabled={Boolean(busy)} onClick={()=>review(post,"approved")}>{busy===post.id?"Saving…":"Approve and publish"}</button><button className="button secondary" disabled={Boolean(busy)} onClick={()=>review(post,"rejected")}>Reject post</button></div>
  </article>):<div className="panel community-empty"><h3>All caught up.</h3><p>There are no Community posts awaiting review.</p></div>}
 </div>;
}
