"use client";
import { FormEvent,useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type Profile={id:string;display_name:string|null;bio:string|null;district:string|null;mediums:string[]|null;art_forms:string[]|null;website:string|null;instagram:string|null;avatar_path:string|null;profile_theme?:string|null;role:string;approved:boolean}|null;
type Artwork={id:string;title:string;slug:string;category:string;medium:string|null;status:string;published:boolean;image_path:string|null;thumb_path:string|null;artist_credit:string|null;room:number;slot:number|null;created_at:string};
type Inquiry={id:string;kind:string;name:string;email:string;message:string|null;details:Record<string,unknown>|null;state:string;created_at:string;artwork_id:string|null};
type Props={user:{id:string;email:string;role:string;approved:boolean};initialProfile:Profile;initialArtworks:Artwork[];initialInquiries:Inquiry[];viewCounts:Record<string,number>;recentSearches:string[]};
const categories=["Painting","Drawing","Sculpture","Ceramics & pottery","Textiles & weaving","Crafts & applied art","Photography","Digital art","Printmaking","Mixed media","Installation","Other"];
export default function StudioClient({user,initialProfile,initialArtworks,initialInquiries,viewCounts,recentSearches}:Props){
 const [profile,setProfile]=useState<Profile>(initialProfile); const [artworks,setArtworks]=useState(initialArtworks); const [inquiries]=useState(initialInquiries);
 const [tab,setTab]=useState("works"); const [message,setMessage]=useState(""); const [busy,setBusy]=useState(false); const canUpload=user.role==="admin"||user.approved;
 async function saveProfile(e:FormEvent<HTMLFormElement>){e.preventDefault();setBusy(true);setMessage("");const f=new FormData(e.currentTarget),db=createClient();if(!db){setBusy(false);return;}
 const row={id:user.id,display_name:String(f.get("display_name")||""),bio:String(f.get("bio")||""),district:String(f.get("district")||""),mediums:String(f.get("mediums")||"").split(",").map(x=>x.trim()).filter(Boolean),art_forms:String(f.get("art_forms")||"").split(",").map(x=>x.trim()).filter(Boolean),website:String(f.get("website")||""),instagram:String(f.get("instagram")||""),profile_theme:String(f.get("profile_theme")||"violet")};
 const {error}=await db.from("profiles").upsert(row);setMessage(error?.message||"Profile saved.");if(!error)setProfile({...profile,...row,avatar_path:profile?.avatar_path??null,role:profile?.role||"artist",approved:profile?.approved||false});setBusy(false);}
 async function upload(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(user.role!=="admin"&&!user.approved){setMessage("Your artist application must be approved before you can upload artwork. Please complete your profile and wait for the administrator.");setTab("profile");return;}
  const form=e.currentTarget;
  setBusy(true);setMessage("");
  const f=new FormData(form),file=f.get("image"),db=createClient();
  if(!db||!(file instanceof File)||!file.size){setMessage("Choose an artwork image first.");setBusy(false);return;}
  const allowedTypes=["image/jpeg","image/png","image/webp","image/avif"];
  if(!allowedTypes.includes(file.type)){setMessage("Please use a JPG, PNG, WebP or AVIF image. These are the formats supported by the artwork storage.");setBusy(false);return;}
  if(file.size>12*1024*1024){setMessage("Image must be smaller than 12 MB.");setBusy(false);return;}
  const title=String(f.get("title")||"").trim(),artistCredit=String(f.get("artist_credit")||"").trim(),category=String(f.get("category")||"Other"),medium=String(f.get("medium")||"").trim();
  if(!title){setMessage("Add a title for the artwork.");setBusy(false);return;}
  if(!artistCredit){setMessage("Add the artist or studio name to credit.");setBusy(false);return;}
  const widthText=String(f.get("width_cm")||""),heightText=String(f.get("height_cm")||""),priceText=String(f.get("price_amount")||"");
  const width=widthText?Number(widthText):null,height=heightText?Number(heightText):null,price=priceText?Number(priceText):null;
  if((widthText&&(!Number.isFinite(width)||Number(width)<1))||(heightText&&(!Number.isFinite(height)||Number(height)<1))||(priceText&&(!Number.isFinite(price)||Number(price)<0))){setMessage("Check the dimensions and price. Enter valid positive dimensions and a price of zero or more.");setBusy(false);return;}
  const base=title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/(^-|-$)/g,"")||"artwork";
  const slug=base+"-"+Date.now().toString(36),safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,"")||"artwork-image";
  const path=user.id+"/"+crypto.randomUUID()+"-"+safeName;
  try{
   const up=await db.storage.from("artworks").upload(path,file,{contentType:file.type,upsert:false});
   if(up.error){setMessage("Image upload failed: "+up.error.message);setBusy(false);return;}
   const {data:created,error}=await db.from("artworks").insert({
    artist_id:user.id,title,slug,category,medium:medium||category,
    description:String(f.get("description")||"").trim(),artist_credit:artistCredit,
    credited_profile_id:user.role==="admin"?null:user.id,image_path:path,thumb_path:path,
    width_cm:width,height_cm:height,price_amount:price,currency:"LSL",
    status:"available",published:false,room:0,slot:null
   }).select("id,title,slug,category,medium,status,published,image_path,thumb_path,artist_credit,room,slot,created_at").single();
   if(error||!created){
    await db.storage.from("artworks").remove([path]);
    setMessage("The artwork details could not be saved: "+(error?.message||"Please try again."));
   }else{
    setArtworks(current=>[created as Artwork,...current]);setTab("works");form.reset();
    setMessage("Artwork submitted successfully. It is waiting for administrator review and will appear in the gallery only after approval.");
   }
  }catch(error){
   setMessage(error instanceof Error?error.message:"Something interrupted the upload. Please try again.");
  }finally{setBusy(false);}
 }
 async function changeStatus(id:string,status:string){const db=createClient();if(!db)return;const {error}=await db.from("artworks").update({status}).eq("id",id);if(error)setMessage(error.message);else setArtworks(a=>a.map(x=>x.id===id?{...x,status}:x));}
 async function deleteArtwork(artwork:Artwork){
  if(busy)return;
  const confirmed=window.confirm('Delete "'+artwork.title+'" permanently? This will remove it from your studio and, if published, from the public gallery.');
  if(!confirmed)return;
  setBusy(true);setMessage("");
  try{
   const db=createClient();
   if(!db){setMessage("Connect your Supabase project before deleting artwork.");return;}
   // Supabase RLS independently restricts this delete to the owner or an admin.
   const {data:deleted,error}=await db.from("artworks").delete().eq("id",artwork.id).select("id").maybeSingle();
   if(error){setMessage("The artwork could not be deleted: "+error.message);return;}
   if(!deleted){setMessage("This artwork was not found or you do not have permission to delete it.");return;}
   setArtworks(current=>current.filter(item=>item.id!==artwork.id));
   const paths=Array.from(new Set([artwork.image_path,artwork.thumb_path].filter((path):path is string=>Boolean(path))));
   if(paths.length){
    const {error:storageError}=await db.storage.from("artworks").remove(paths);
    if(storageError)setMessage("Artwork removed from the gallery, but its stored image could not be cleaned up. Please contact the site administrator.");
    else setMessage("Artwork deleted successfully.");
   }else setMessage("Artwork deleted successfully.");
  }catch{
   setMessage("Something went wrong while deleting the artwork. Please refresh and check your collection.");
  }finally{setBusy(false);}
 }
 async function togglePublished(id:string){const db=createClient();if(!db)return;const {error}=await db.from("artworks").update({published:false}).eq("id",id);if(error)setMessage(error.message);else setArtworks(a=>a.map(x=>x.id===id?{...x,published:false}:x));}
 async function signOut(){const db=createClient();await db?.auth.signOut();window.location.href="/";}
 const monthViews=Object.values(viewCounts).reduce((sum,count)=>sum+count,0);
 return <section className="page-shell"><div className="dashboard-top"><div><div className="section-kicker">Private workspace · Basotho artists</div><h1 className="page-heading">Artist studio.</h1><p className="prose">{profile?.display_name||user.email} · {user.approved||user.role==="admin"?"Artist studio":"Artist profile awaiting review"}</p></div><div className="hero-actions"><Link className="button secondary" href="/gallery">Open the 3D gallery ↗</Link><Link className="button secondary" href="/community">Community ↗</Link>{user.role==="admin"&&<Link className="button secondary" href="/admin">Admin dashboard ↗</Link>}<button className="button secondary" onClick={signOut}>Sign out</button></div></div>
 <div className="activity-strip"><div><b>{artworks.length}</b><span>Your artworks</span></div><div><b>{monthViews}</b><span>Views · 30 days</span></div><div><b>{inquiries.length}</b><span>Enquiries</span></div><div><b>{recentSearches.length}</b><span>Recent searches</span></div></div>
 {!canUpload&&<p className="form-message" role="status">Your artist application is awaiting administrator approval. Complete your profile and save it here. The Add artwork area will unlock as soon as your account is approved.</p>}{canUpload&&user.role!=="admin"&&<p className="form-message" role="status">Your artist account is approved. You can now submit artwork; every submission remains unpublished until the administrator reviews and publishes it.</p>}
 <div className="hero-actions" style={{margin:"0 0 30px"}}>{[["works","My artworks"],...(canUpload?[["upload","Add artwork"]]:[]),...(user.role==="artist"&&user.approved?[["public-profile","Artist profile"]]:[]),["profile","Profile"],["inquiries","Enquiries"]].map(([id,label])=><button key={id} className={"button "+(tab===id?"":"secondary")} onClick={()=>setTab(id)}>{label}</button>)}</div>
 {message&&<p className="form-message" role="status">{message}</p>}
 {tab==="works"&&<div className="dashboard-grid"><div className="panel"><h2>Your collection</h2>{artworks.length?artworks.map(a=><div className="art-row" key={a.id}><div style={{flex:1}}><b>{a.title}</b><small>{a.artist_credit||profile?.display_name||"Artist credit needed"} · {a.category}{a.medium?" · "+a.medium:""} · {a.status} · {a.published?(a.room===0?"Corridor":"Room "+["","I","II","III"][a.room]):"Pending admin review"} · {viewCounts[a.id]||0} views</small><small>{a.published?<Link href={"/gallery#piece="+encodeURIComponent(a.slug)}>Open in 3D gallery ↗</Link>:"Not public yet"}</small></div><select aria-label={"Status for "+a.title} value={a.status} onChange={e=>changeStatus(a.id,e.target.value)}><option value="available">Available</option><option value="reserved">Reserved</option><option value="sold">Sold</option><option value="not_for_sale">Not for sale</option></select>{user.role==="admin"&&(a.published?<button className="text-link" onClick={()=>togglePublished(a.id)}>Hide</button>:<Link className="text-link" href="/admin">Assign placement in Admin review ↗</Link>)}<button type="button" className="text-link" disabled={busy} onClick={()=>deleteArtwork(a)}>Delete artwork</button></div>):<p className="prose">{canUpload?"Your first artwork will appear here. Add a piece to begin building your collection.":"Your upload area will appear after your artist account is approved."}</p>}</div><div className="panel"><h2>Recent searches</h2>{recentSearches.length?<ul className="search-activity">{recentSearches.map((q,i)=><li key={q+"-"+i}>{q}</li>)}</ul>:<p className="prose">Collection searches will appear here as visitors explore.</p>}<Link className="text-link" href="/discover">Explore the public search ↗</Link></div></div>}
 {tab==="upload"&&canUpload&&<div className="panel"><h2>Add an artwork</h2><p className="prose">Add the artwork details and image. Your submission will be marked as awaiting admin review and stays out of the public gallery until approved.</p><form onSubmit={upload}><div className="form-field"><label>Artwork title</label><input name="title" required maxLength={120}/></div><div className="form-field"><label>Artist or studio name to credit</label><input name="artist_credit" required maxLength={120} defaultValue={user.role==="admin"?"":profile?.display_name||""} placeholder="Name shown with the artwork"/></div><div className="form-field"><label>Art form</label><select name="category">{categories.map(value=><option key={value}>{value}</option>)}</select></div><div className="form-field"><label>Material or medium</label><input name="medium" placeholder="For example: wool, clay, oil paint, digital illustration"/></div><div className="field-pair"><div className="form-field"><label>Width (cm, optional)</label><input name="width_cm" type="number" min="1" max="1000" step="0.1"/></div><div className="form-field"><label>Height (cm, optional)</label><input name="height_cm" type="number" min="1" max="1000" step="0.1"/></div></div><div className="form-field"><label>Price in LSL (optional)</label><input name="price_amount" type="number" min="0" step="0.01"/></div><div className="form-field"><label>About this work</label><textarea name="description" rows={4}/></div><div className="form-field"><label>Artwork image (max 12 MB)</label><input name="image" type="file" accept="image/jpeg,image/png,image/webp,image/avif" required/></div><button className="button" disabled={busy}>{busy?"Uploading…":user.role==="admin"?"Add artwork to review queue ↗":"Submit for admin review ↗"}</button></form></div>}
 {tab==="public-profile"&&user.role==="artist"&&user.approved&&<div className="panel"><h2>Your public artist profile</h2><p className="prose">This is the profile visitors see when they explore the approved artists directory. Keep your biography, district, art forms and social links up to date in the Profile tab.</p><div className="hero-actions"><Link className="button" href={"/artists/"+user.id}>View public artist profile ↗</Link><button className="button secondary" onClick={()=>setTab("profile")}>Edit profile details</button></div></div>}
 {tab==="profile"&&<div className="panel"><h2>Your artist profile</h2><p className="prose">Personalise your public page with a curated theme. Your changes affect presentation only; your approval and artwork review status cannot be changed here.</p><form onSubmit={saveProfile}><div className="form-field"><label>Artist or studio name</label><input name="display_name" defaultValue={profile?.display_name||""} required maxLength={80}/></div><div className="form-field"><label>Biography</label><textarea name="bio" rows={5} defaultValue={profile?.bio||""} maxLength={1200}/></div><div className="form-field"><label>District</label><select name="district" defaultValue={profile?.district||"Maseru"}>{["Berea","Butha-Buthe","Leribe","Mafeteng","Maseru","Mohale's Hoek","Mokhotlong","Qacha's Nek","Quthing","Thaba-Tseka"].map(d=><option key={d}>{d}</option>)}</select></div><div className="form-field"><label>Art forms and crafts (comma separated)</label><input name="art_forms" defaultValue={(profile?.art_forms||[]).join(", ")}/></div><div className="form-field"><label>Materials or mediums (comma separated)</label><input name="mediums" defaultValue={(profile?.mediums||[]).join(", ")}/></div><div className="form-field"><label>Website</label><input name="website" type="url" defaultValue={profile?.website||""}/></div><div className="form-field"><label>Instagram URL</label><input name="instagram" type="url" defaultValue={profile?.instagram||""}/></div><div className="form-field"><label>Profile theme</label><select name="profile_theme" defaultValue={profile?.profile_theme||"violet"}><option value="violet">Electric violet · signature</option><option value="midnight">Midnight charcoal</option><option value="paper">Warm gallery paper</option><option value="forest">Basotho earth · forest</option></select><small className="prose">Choose a professionally designed colour palette. Your artwork and profile information stay unchanged.</small></div><button className="button" disabled={busy}>{busy?"Saving…":"Save profile ↗"}</button></form></div>}
 {tab==="inquiries"&&<div className="panel"><h2>Enquiries from the gallery</h2>{inquiries.length?inquiries.map(i=><div className="art-row" key={i.id}><div><b>{i.kind} · {i.name}</b><small><a href={"mailto:"+i.email}>{i.email}</a> · {new Date(i.created_at).toLocaleDateString()}</small><p className="prose">{i.message||"No additional message."}</p>{i.details&&<small>{Object.entries(i.details).map(([key,value])=>String(value)?key+": "+String(value):"").filter(Boolean).join(" · ")}</small>}</div></div>):<p className="prose">No enquiries yet.</p>}</div>}
 </section>;
}
