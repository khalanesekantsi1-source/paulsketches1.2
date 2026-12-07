import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
export default async function ArtistPage({params}:{params:Promise<{id:string}>}){
 const {id}=await params;const db=await createClient();if(!db)notFound();
 const {data:artist}=await db.from("profiles").select("id,display_name,bio,district,mediums,website,instagram").eq("id",id).eq("approved",true).maybeSingle();if(!artist)notFound();
 const {data:works}=await db.from("artworks")..select("id,title,slug,medium,thumb_path,artist_credit").eq("credited_profile_id",id).eq("published",true).order("created_at",{ascending:false});
 return <section className="page-shell"><div className="page-intro"><div className="section-kicker">{artist.district||"Lesotho"} · ARTIST PROFILE</div><h1 className="page-heading">{artist.display_name}</h1><p>{artist.bio}</p><p className="mono">{(artist.mediums||[]).join(" · ")}</p>{artist.website&&<a className="text-link" href={artist.website} target="_blank" rel="noreferrer">Website ↗</a>} {artist.instagram&&<a className="text-link" href={artist.instagram} target="_blank" rel="noreferrer">Instagram ↗</a>}</div>
 <h2 style={{fontFamily:"Playfair Display",fontWeight:500}}>Selected works</h2>{works?.length?<div className="art-grid">{works.map(w=>{const image=w.thumb_path?db.storage.from("artworks").getPublicUrl(w.thumb_path).data.publicUrl:null;return <Link className="art-card" key={w.id} href={"/artwork/"+w.slug}><div className="art-image">{image?<img src={image} alt={w.title}/>:<div className="art-placeholder">Artwork</div>}</div><div className="art-meta"><div><h3>{w.title}</h3><p>{w.medium}</p></div></div></Link>})}</div>:<div className="empty-state">This artist has not published any artworks yet.</div>}</section>;
}
