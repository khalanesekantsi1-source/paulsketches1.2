import { AdminPage } from "@/components/admin/admin-page";
import { PostsView } from "@/components/admin/posts-view";
import { requireAdmin } from "@/lib/admin/session";
import { POST } from "@/lib/community";
import { dated } from "@/lib/dates";
import { db } from "@/lib/db";
import { privatePage } from "@/lib/seo";
import { createClient } from "@/lib/supabase/server";

export const metadata = privatePage("Community posts");

export default async function CommunityPostsPage() {
  await requireAdmin();
  const [waiting, others, files] = await Promise.all([
    db().community_posts.findMany({ where: { status: "pending" }, select: POST, orderBy: { created_at: "asc" }, take: 100 }),
    db().community_posts.findMany({ where: { status: { not: "pending" } }, select: POST, orderBy: { created_at: "desc" }, take: 200 }),
    createClient(),
  ]);
  return (
    <AdminPage title="Community" description="Read what artists have written before it appears on the Community page.">
      <PostsView
        posts={[...waiting, ...others].map(dated).map((post) => ({ ...post, picture: post.image_path && files ? files.storage.from("artworks").getPublicUrl(post.image_path).data.publicUrl : null }))}
      />
    </AdminPage>
  );
}
