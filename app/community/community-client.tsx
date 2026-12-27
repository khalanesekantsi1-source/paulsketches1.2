"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type Post = {
  id: string; author_id: string; body: string; image_path: string | null;
  status: "pending" | "approved" | "rejected"; review_note: string | null; created_at: string;
  profiles: { display_name: string | null; district: string | null }[] | null;
};
type Props = { posts: Post[]; user: { id: string | null; role: string; approved: boolean; displayName: string }; loadError: string };

export default function CommunityClient({ posts: initialPosts, user, loadError }: Props) {
  const [posts, setPosts] = useState(initialPosts);
  const [body, setBody] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const db = createClient();
  // Administrators can publish submissions too; artist accounts still need approval.
  const canPost = Boolean(user.id && (user.role === "admin" || (user.role === "artist" && user.approved)));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!db || !user.id || !canPost || busy) return;
    const clean = body.trim();
    if (!clean || clean.length > 3000) { setNotice("Write a post between 1 and 3,000 characters."); return; }
    if (file && (!["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type) || file.size > 12 * 1024 * 1024)) {
      setNotice("Choose a JPG, PNG, WebP or AVIF image smaller than 12 MB."); return;
    }
    setBusy(true); setNotice("");
    let imagePath: string | null = null;
    try {
      if (file) {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "") || "community-image";
        imagePath = user.id + "/community/" + crypto.randomUUID() + "-" + safeName;
        const upload = await db.storage.from("artworks").upload(imagePath, file, { contentType: file.type, upsert: false });
        if (upload.error) { setNotice("Image upload failed: " + upload.error.message); setBusy(false); return; }
      }
      const { data, error } = await db.from("community_posts")
        .insert({ author_id: user.id, body: clean, image_path: imagePath, status: "pending" })
        .select("id,author_id,body,image_path,status,review_note,created_at,profiles!community_posts_author_id_fkey(display_name,district)")
        .single();
      if (error || !data) {
        if (imagePath) await db.storage.from("artworks").remove([imagePath]);
        setNotice("Your post could not be submitted: " + (error?.message || "Please try again."));
      } else {
        setPosts(current => [data as Post, ...current]);
        setBody(""); setFile(null);
        const input = document.getElementById("community-image") as HTMLInputElement | null;
        if (input) input.value = "";
        setNotice("Submitted. Your post is now awaiting administrator review and will appear publicly after approval.");
      }
    } catch {
      if (imagePath) await db.storage.from("artworks").remove([imagePath]);
      setNotice("Something interrupted the submission. Please try again.");
    } finally { setBusy(false); }
  }

  function imageUrl(path: string) {
    return db?.storage.from("artworks").getPublicUrl(path).data.publicUrl || "";
  }

  return <section className="page-shell community-page">
    <div className="page-intro community-intro">
      <div className="section-kicker">The Basotho creative community</div>
      <h1 className="page-heading">Made here.<br /><em>Connected everywhere.</em></h1>
      <p>A shared space for artists to share progress, ideas and news from their creative practice.</p>
    </div>
    <div className="community-layout">
      <main className="community-main">
        {canPost ? <section className="panel community-composer">
          <div className="section-kicker">{user.role === "admin" ? "Administrator update" : "Artist update"}</div><h2>Share something with the community.</h2>
          <form onSubmit={submit}>
            <label className="form-field" htmlFor="community-body">Your update
              <textarea id="community-body" value={body} onChange={e => setBody(e.target.value)} rows={5} maxLength={3000} placeholder="What are you working on, learning or sharing?" required />
            </label>
            <div className="form-field"><label htmlFor="community-image">Add an image (optional · max 12 MB)</label>
              <input id="community-image" type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={e => setFile(e.target.files?.[0] || null)} />
            </div>
            <div className="community-compose-footer"><small>{body.length}/3,000 · Posts are reviewed before publication.</small>
              <button className="button" disabled={busy || !body.trim()}>{busy ? "Submitting…" : "Submit for review ↗"}</button>
            </div>
          </form>
        </section> : <section className="panel community-join">
          <div className="section-kicker">Join the conversation</div><h2>Community posts are shared by approved artists.</h2>
          <p className="prose">{user.id ? "Your artist account is not approved yet. You can browse the community while your application is reviewed." : "Sign in with an approved artist account to share updates. Visitors can browse published posts."}</p>
          {!user.id && <Link className="button" href="/sign-in">Sign in to Artist Studio ↗</Link>}
          {user.id && <Link className="button secondary" href="/studio">Open Artist Studio ↗</Link>}
        </section>}

        {notice && <p className="form-message" role="status">{notice}</p>}
        <div className="community-feed-heading"><div><div className="section-kicker">Community feed</div><h2>Updates from artists</h2></div><span>{posts.filter(p => p.status === "approved").length} published</span></div>
        {loadError && <p className="form-message" role="alert">The feed could not be loaded: {loadError}</p>}
        {posts.length ? posts.map(post => <article className="panel community-post" key={post.id}>
          <div className="community-post-head"><div><strong>{post.profiles?.[0]?.display_name || "Basotho artist"}</strong><small>{post.profiles?.[0]?.district || "Lesotho"} · {new Date(post.created_at).toLocaleDateString()}</small></div>
            {post.status !== "approved" && <span className={"community-status community-status-" + post.status}>{post.status === "pending" ? "Awaiting review" : "Not approved"}</span>}
          </div>
          <p className="community-post-body">{post.body}</p>
          {post.image_path && <img className="community-post-image" src={imageUrl(post.image_path)} alt="Image shared with this community update" />}
          {post.status === "rejected" && post.review_note && <p className="community-review-note">Administrator note: {post.review_note}</p>}
        </article>) : <div className="panel community-empty"><h3>The conversation starts here.</h3><p>Approved artist updates will appear here after administrator review. We do not fill this space with invented profiles or activity.</p></div>}
      </main>
      <aside className="community-aside"><div className="panel"><div className="section-kicker">A shared platform</div><h3>Made in Lesotho.</h3><p className="prose">A place for visual artists, makers and creative professionals to connect through the work they do.</p><Link className="text-link" href="/artists">Explore artists ↗</Link><Link className="text-link" href="/discover">Discover artwork ↗</Link><Link className="text-link" href="/gallery">Visit the 3D gallery ↗</Link></div>
        {user.role === "admin" && <div className="panel"><h3>Administrator</h3><p className="prose">Review community submissions before they are published.</p><Link className="button secondary" href="/admin/community">Open moderation ↗</Link></div>}
      </aside>
    </div>
  </section>;
}
