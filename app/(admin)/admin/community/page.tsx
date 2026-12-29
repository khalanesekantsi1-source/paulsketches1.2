import { AdminPage, LoadProblem } from "@/components/admin/admin-page";
import { PostsView } from "@/components/admin/posts-view";
import { requireAdmin } from "@/lib/admin/session";
import { POST_FIELDS, type Post } from "@/lib/community";
import { privatePage } from "@/lib/seo";

export const metadata = privatePage("Community posts");

export default async function CommunityPostsPage() {
  const { db, user } = await requireAdmin();
  const [waiting, others] = await Promise.all([
    db.from("community_posts").select(POST_FIELDS).eq("status", "pending").order("created_at").limit(100),
    db.from("community_posts").select(POST_FIELDS).neq("status", "pending").order("created_at", { ascending: false }).limit(200),
  ]);
  const posts = [...(waiting.data ?? []), ...(others.data ?? [])] as unknown as Post[];
  return (
    <AdminPage title="Community" description="Read what artists have written before it appears on the Community page.">
      <LoadProblem errors={[waiting, others].flatMap((answer) => answer.error?.message ?? [])} />
      <PostsView
        reviewer={user.id}
        posts={posts.map((post) => ({ ...post, picture: post.image_path ? db.storage.from("artworks").getPublicUrl(post.image_path).data.publicUrl : null }))}
      />
    </AdminPage>
  );
}
