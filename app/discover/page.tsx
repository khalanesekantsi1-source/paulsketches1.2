import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

const categories=["Painting","Drawing","Sculpture","Ceramics & pottery","Textiles & weaving","Crafts & applied art","Photography","Digital art","Printmaking","Mixed media","Installation","Other"];

export default async function DiscoverPage({searchParams}:{searchParams:Promise<{q?:string;category?:string;medium?:string}>}){
 const params=await searchParams,query=(params.q||"").trim().slice(0,120),db=await createClient();let rows:any[]=[];
 if(db){
  if(query)await db.from("art_searches").insert({query,category:params.category||null});
  let q=db.from("artworks").select("id,title,slug,category,medium,description,image_path,thumb_path,status,artist_id,artist_credit").eq("published",true).order("created_at",{ascending:false}).limit(60);
  if(query)q=q.ilike("title","%"+query+"%");
  if(params.category)q=q.eq("category",params.category);
  if(params.medium)q=q.ilike("medium","%"+params.medium+"%");
  const {data}=await q;rows=data||[];
 }
 return <section className="page-shell"><div className="page-intro"><div className="section-kicker">Basotho visual arts & crafts</div><h1 className="page-heading">Discover the<br/><em>collection.</em></h1><p>Search paintings, drawing, sculpture, textiles, ceramics, photography, digital art and more.</p></div>
 <form className="discover-filters" action="/discover"><input name="q" placeholder="Search artwork titles" defaultValue={query}/><select name="category" defaultValue={params.category||""}><option value="">All art forms</option>{categories.map(x=><option key={x}>{x}</option>)}</select><input name="medium" placeholder="Material or medium" defaultValue={params.medium||""}/><button className="button">Search ↗</button></form>
 {rows.length?<div className="art-grid">{rows.map(x=>{const image=x.thumb_path&&db?db.storage.from("artworks").getPublicUrl(x.thumb_path).data.publicUrl:null;return <article className="art-card" key={x.id}><Link className="art-image" href={"/gallery#piece="+encodeURIComponent(x.slug)} aria-label={"View "+x.title+" in the 3D gallery"}>{image?<img src={image} alt={x.title}/>:<div className="art-placeholder">Original work</div>}</Link><div className="art-meta"><div><h3><Link href={"/artwork/"+x.slug}>{x.title}</Link></h3><p>{x.category}{x.medium?" · "+x.medium:""}{x.artist_credit?" · by "+x.artist_credit:""}</p></div><span className="art-price">{x.status==="sold"?"Sold":x.status==="reserved"?"Reserved":"View in 3D ↗"}</span></div></article>})}</div>:<div className="empty-state">{query||params.category||params.medium?"No approved artwork matches those filters. Try a broader search.":"Approved artist submissions will appear here and in the 3D gallery."}</div>}</section>;
}
