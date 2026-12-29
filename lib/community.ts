type Profile = { display_name: string | null; district: string | null };

export type Post = {
  id: string;
  author_id: string;
  body: string;
  image_path: string | null;
  status: "pending" | "approved" | "rejected";
  review_note: string | null;
  created_at: string;
  profiles: Profile | Profile[] | null;
};

export const POST_FIELDS =
  "id,author_id,body,image_path,status,review_note,created_at,profiles!community_posts_author_id_fkey(display_name,district)";
export const LONGEST_POST = 3000;

export function authorOf({ profiles }: Pick<Post, "profiles">): { name: string; district: string | null } {
  const profile = Array.isArray(profiles) ? profiles[0] : profiles;
  return { name: profile?.display_name?.trim() || "Independent artist", district: profile?.district || null };
}
