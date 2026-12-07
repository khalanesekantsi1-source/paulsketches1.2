import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import AdminClient from "./admin-client";
export default async function AdminPage(){
 const db=await createClient();if(!db)redirect("/sign-in");
 const {data:{user}}=await db.auth.getUser();if(!user)redirect("/sign-in");
 const {data:profile}=await db.from("profiles").select("role").eq("id",user.id).maybeSingle();
 if(profile?.role!=="admin")redirect("/studio");
 const [{data:artists},{data:works},{data:inquiries},{data:searches},{data:views}]=await Promise.all([
  db.from("profiles").select("id,display_name,bio,district,mediums,art_forms,approved,created_at").order("created_at",{ascending:false}),
  db.from("artworks").select("id,title,slug,artist_id,category,medium,published,status,created_at").order("created_at",{ascending:false}).limit(100),
  db.from("inquiries").select("id,kind,name,email,message,details,state,created_at,artwork_id").order("created_at",{ascending:false}).limit(50),
  db.from("art_searches").select("query,created_at").order("created_at",{ascending:false}).limit(20),
  db.from("art_views").select("artwork_id").gte("created_at",new Date(Date.now()-30*86400000).toISOString()),
 ]);
 return <AdminClient artists={artists||[]} artworks={works||[]} inquiries={inquiries||[]} recentSearches={(searches||[]).map(x=>x.query)} recentViews={(views||[]).length}/>;
}
