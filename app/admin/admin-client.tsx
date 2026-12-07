"use client";
import {useState} from "react";
import {createClient} from "@/lib/supabase/client";
type Artist={id:string;display_name:string;bio:string;district:string|null;mediums:string[];art_forms:string[];approved:boolean;created_at:string};
type Work={id:string;title:string;slug:string;artist_id:string;category:string;medium:string|null;published:boolean;status:string;created_at:string};
export default function AdminClient({artists:initialArtists,artworks:initialWorks}:{artists:Artist[];artworks:Work[]}){
 const [artists,setArtists]=useState(initialArtists);const [works,setWorks]=useState(initialWorks);const [message,setMessage]=useState("");
 async function approve(id:string,value:boolean){const db=createClient();if(!db)return;const {error}=await db.from("profiles").update({approved:value}).eq("id",id);if(error)setMessage(error.message);else{setArtists(a=>a.map(x=>x.id===id?{...x,approved:value}:x));setMessage(value?"Artist approved.":"Approval withdrawn.");}}
 async function publish(id:string,value:boolean){const db=createClient();if(!db)return;const {error}=await db.from("artworks").update({published:value}).eq("id",id);if(error)setMessage(error.message);else{setWorks(w=>w.map(x=>x.id===id?{...x,published:value}:x));setMessage(value?"Artwork published.":"Artwork unpublished.");}}
 return <section className="page-shell"><div className="page-intro"><div className="section-kicker">Platform administration</div><h1 className="page-heading">Gallery<br/><em>control room.</em></h1><p>Review artist applications and moderate published artwork.</p></div>{message&&<p className="form-message" role="status">{message}</p>}
 <div className="panel"><h2>Artist applications ({artists.length})</h2>{artists.map(a=><div className="art-row" key={a.id}><div style={{flex:1}}><b>{a.display_name||"Unnamed artist"}</b><small>{a.district||"District not set"} · {[...(a.art_forms||[]),...(a.mediums||[])].join(", ")}</small><small>{a.bio||"No biography yet"}</small></div><button className="button secondary" onClick={()=>approve(a.id,!a.approved)}>{a.approved?"Revoke approval":"Approve artist"}</button></div>)}</div>
 <div className="panel" style={{marginTop:24}}><h2>Artwork moderation ({works.length})</h2>{works.map(w=><div className="art-row" key={w.id}><div style={{flex:1}}><b>{w.title}</b><small>{w.category}{w.medium?" · "+w.medium:""} · {w.status} · {w.published?"Published":"Pending approval"}</small></div><button className="button secondary" onClick={()=>publish(w.id,!w.published)}>{w.published?"Unpublish":"Publish"}</button></div>)}</div></section>;
}
