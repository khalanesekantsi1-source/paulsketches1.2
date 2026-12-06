"use client";
import {FormEvent,useState} from "react";
import {createClient} from "@/lib/supabase/client";
export default function InquiryForm({artworkId,artistId,title}:{artworkId:string;artistId:string|null;title:string}){
 const [message,setMessage]=useState("");const [busy,setBusy]=useState(false);
 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();setBusy(true);setMessage("");const f=new FormData(e.currentTarget),db=createClient();if(!db){setMessage("Enquiries are temporarily unavailable.");setBusy(false);return;}
 const {error}=await db.from("inquiries").insert({kind:"artwork",artwork_id:artworkId,artist_id:artistId,name:String(f.get("name")),email:String(f.get("email")),message:String(f.get("message")||""),state:"new"});
 setMessage(error?.message||"Your enquiry has been sent.");if(!error)(e.target as HTMLFormElement).reset();setBusy(false);}
 return <form onSubmit={submit}><h2>Ask about this artwork</h2><div className="form-field"><label>Your name</label><input name="name" required maxLength={100}/></div><div className="form-field"><label>Email</label><input name="email" type="email" required maxLength={254}/></div><div className="form-field"><label>Message</label><textarea name="message" rows={4} placeholder={"I'm interested in "+title+"…"} maxLength={2000}/></div><button className="button" disabled={busy}>{busy?"Sending…":"Send enquiry ↗"}</button>{message&&<p className="form-message" role="status">{message}</p>}</form>;
}
