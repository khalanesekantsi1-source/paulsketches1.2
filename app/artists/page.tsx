import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
export default async function ArtistsPage(){
 const db=await createClient();let artists:any[]=[];
 if(db){const {data}=await db.from("profiles").select("id,display_name,bio,district,mediums,art_forms,instagram,website").eq("approved",true).order("display_name");artists=data||[];}
 return <section className="page-shell"><div className="page-intro"><div className="section-kicker">People & process</div><h1 className="page-heading">Meet the<br/><em>artists.</em></h1><p>Meet Basotho artists and craftspeople working across many materials, forms and traditions.</p></div>
 {artists.length?<div className="art-grid">{artists.map(a=><Link className="artist-card" key={a.id} href={"/artists/"+a.id}><span className="mono">{a.district||"Lesotho"} · ARTIST</span><h3>{a.display_name||"Independent artist"}</h3><p className="prose">{a.bio||"A creative voice on Paulssketches."}</p><span className="mono">{[...(a.art_forms||[]),...(a.mediums||[])].join(" · ")}</span></Link>)}</div>:<div className="empty-state">Approved Basotho artist profiles will appear here as the community grows.</div>}</section>;
}
