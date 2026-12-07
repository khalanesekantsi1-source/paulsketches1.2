import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import StudioClient from "./studio-client";

export default async function StudioPage(){
  const supabase=await createClient();
  if(!supabase) return <section className="page-shell"><div className="page-intro"><div className="section-kicker">Artist studio</div><h1 className="page-heading">Your work,<br/>your space.</h1><p>Connect Supabase to enable secure artist accounts, portfolio uploads and private enquiries.</p><Link className="button" href="/sign-in">Account access ↗</Link></div></section>;
  const {data:{user}}=await supabase.auth.getUser();
  if(!user) redirect("/sign-in");
  const {data:profile}=await supabase.from("profiles").select("id,display_name,bio,district,mediums,art_forms,website,instagram,avatar_path,role,approved").eq("id",user.id).maybeSingle();
  const {data:artworks}=await supabase.from("artworks").select("id,title,slug,category,medium,status,published,image_path,created_at").eq("artist_id",user.id).order("created_at",{ascending:false});
  const ids=(artworks||[]).map(x=>x.id);
  const {data:views}=ids.length?await supabase.from("art_views").select("artwork_id").in("artwork_id",ids).gte("created_at",new Date(Date.now()-30*86400000).toISOString()):{data:[]};
  const viewCounts:Record<string,number>={};
  (views||[]).forEach(row=>{viewCounts[row.artwork_id]=(viewCounts[row.artwork_id]||0)+1});
  const {data:inquiries}=await supabase.from("inquiries").select("id,kind,name,email,message,details,state,created_at,artwork_id").eq("artist_id",user.id).order("created_at",{ascending:false}).limit(30);
  const {data:searches}=await supabase.from("art_searches").select("query,created_at").order("created_at",{ascending:false}).limit(8);
  return <StudioClient user={{id:user.id,email:user.email||"",role:profile?.role||"artist",approved:profile?.approved||false}} initialProfile={profile} initialArtworks={artworks||[]} initialInquiries={inquiries||[]} viewCounts={viewCounts} recentSearches={(searches||[]).map(x=>x.query)}/>;
}
