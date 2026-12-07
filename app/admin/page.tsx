import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import AdminClient from "./admin-client";
export default async function AdminPage(){
 const db=await createClient();if(!db)redirect("/sign-in");
 const {data:{user}}=await db.auth.getUser();if(!user)redirect("/sign-in");
 const {data:profile}=await db.from("profiles").select("role").eq("id",user.id).maybeSingle();
 if(profile?.role!=="admin")redirect("/studio");
 const {data:artists}=await db.from("profiles").select("id,display_name,bio,district,mediums,art_forms,approved,created_at").order("created_at",{ascending:false});
 const {data:works}=await db.from("artworks").select("id,title,slug,artist_id,category,medium,published,status,created_at").order("created_at",{ascending:false}).limit(100);
 return <AdminClient artists={artists||[]} artworks={works||[]}/>;
}
