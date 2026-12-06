import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import StudioClient from "./studio-client";

export default async function StudioPage(){
  const supabase=await createClient();
  if(!supabase) return <section className="page-shell"><div className="page-intro"><div className="section-kicker">Artist studio</div><h1 className="page-heading">Your work,<br/>your space.</h1><p>Connect Supabase to enable secure artist accounts, portfolio uploads and private enquiries.</p><Link className="button" href="/sign-in">Account access ↗</Link></div></section>;
  const {data:{user}}=await supabase.auth.getUser();
  if(!user) redirect("/sign-in");
  const {data:profile}=await supabase.from("profiles").select("*").eq("id",user.id).maybeSingle();
  const {data:artworks}=await supabase.from("artworks").select("id,title,slug,status,published,image_path,created_at").eq("artist_id",user.id).order("created_at",{ascending:false});
  const {data:inquiries}=await supabase.from("inquiries").select("id,kind,name,email,message,state,created_at,artwork_id").eq("artist_id",user.id).order("created_at",{ascending:false}).limit(30);
  return <StudioClient user={{id:user.id,email:user.email||""}} initialProfile={profile} initialArtworks={artworks||[]} initialInquiries={inquiries||[]}/>;
}
