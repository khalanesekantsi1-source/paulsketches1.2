export type Post = {
  id: string;
  author_id: string;
  body: string;
  image_path: string | null;
  status: string;
  review_note: string | null;
  created_at: string;
  author: { display_name: string; district: string | null };
};

/** What a page needs to show a post. */
export const POST = {
  id: true, author_id: true, body: true, image_path: true, status: true, review_note: true, created_at: true, author: { select: { display_name: true, district: true } },
} as const;
export const LONGEST_POST = 3000;

export const authorOf = ({ author }: Pick<Post, "author">) => ({ name: author.display_name.trim() || "Independent artist", district: author.district || null });
