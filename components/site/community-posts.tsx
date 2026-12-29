"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useRef, useState } from "react";
import { toast } from "sonner";
import { ArtistInitials } from "@/components/site/artist-initials";
import { Photo } from "@/components/site/photo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { longDate } from "@/lib/dates";
import { authorOf, LONGEST_POST, type Post } from "@/lib/community";
import { createClient } from "@/lib/supabase/client";

const PICTURES = ["image/jpeg", "image/png", "image/webp", "image/avif"];
const MOST_BYTES = 12 * 1024 * 1024;

/** Where approved artists write. An administrator reads each post before it appears. */
function Composer({ authorId }: { authorId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const body = String(data.get("body")).trim();
    const file = data.get("picture");
    const picture = file instanceof File && file.size ? file : null;
    const db = createClient();
    if (!db || !body) return;
    if (picture && !PICTURES.includes(picture.type)) return void toast.error("That picture can’t be used", { description: "Use a JPG, PNG, WebP or AVIF image." });
    if (picture && picture.size > MOST_BYTES) return void toast.error("That picture is too large", { description: "Use one smaller than 12 MB." });

    setBusy(true);
    let path: string | null = null;
    try {
      if (picture) {
        path = `${authorId}/community/${crypto.randomUUID()}.${picture.type.split("/")[1]}`;
        const { error } = await db.storage.from("artworks").upload(path, picture, { contentType: picture.type });
        if (error) return void toast.error("The picture didn’t upload", { description: error.message });
      }
      const { error } = await db.from("community_posts").insert({ author_id: authorId, body, image_path: path, status: "pending" });
      if (error) {
        if (path) await db.storage.from("artworks").remove([path]);
        return void toast.error("Your post wasn’t sent", { description: error.message });
      }
      form.current?.reset();
      toast.success("Post sent", { description: "It appears here for everyone once the gallery has read it." });
      router.refresh();
    } catch {
      toast.error("Your post wasn’t sent", { description: "Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form ref={form} onSubmit={send} className="rounded-xl border bg-card p-4 sm:p-6">
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="post-body">Share an update</FieldLabel>
          <Textarea id="post-body" name="body" required rows={4} maxLength={LONGEST_POST} placeholder="What are you working on?" className="bg-background" />
        </Field>
        <Field>
          <FieldLabel htmlFor="post-picture">Picture (optional)</FieldLabel>
          <Input id="post-picture" name="picture" type="file" accept={PICTURES.join(",")} className="h-auto bg-background py-2" />
          <FieldDescription>JPG, PNG, WebP or AVIF, up to 12 MB.</FieldDescription>
        </Field>
        <Button type="submit" size="lg" disabled={busy} className="self-start">{busy ? "Sending…" : "Send for review"}</Button>
      </FieldGroup>
    </form>
  );
}

type ShownPost = Post & { picture: string | null };

export function CommunityPosts({ posts, authorId }: { posts: ShownPost[]; authorId: string | null }) {
  return (
    <div className="space-y-6">
      {authorId && <Composer authorId={authorId} />}
      {posts.length > 0 && (
        <ul className="space-y-6">
          {posts.map((post) => {
            const author = authorOf(post);
            return (
              <li key={post.id} className="rounded-xl border bg-card p-4 sm:p-6">
                <div className="flex items-center gap-3">
                  <ArtistInitials name={author.name} className="size-10 text-base" />
                  <div className="min-w-0 flex-1">
                    <Link href={"/artists/" + post.author_id} className="font-medium hover:text-ochre-deep">{author.name}</Link>
                    <p className="text-sm text-muted-foreground">{[author.district, longDate(post.created_at)].filter(Boolean).join(", ")}</p>
                  </div>
                  {post.status !== "approved" && <Badge variant="secondary">{post.status === "pending" ? "Waiting to be read" : "Turned down"}</Badge>}
                </div>
                <p className="mt-4 max-w-prose leading-relaxed whitespace-pre-line wrap-anywhere">{post.body}</p>
                {post.picture && (
                  <Photo src={post.picture} alt={`Shared by ${author.name}`} width={1080} height={810} sizes="(min-width: 64rem) 44rem, 100vw" className="mt-4 h-auto max-h-160 w-auto max-w-full rounded-lg" />
                )}
                {post.status === "rejected" && post.review_note && (
                  <p className="mt-4 rounded-lg bg-ochre/10 px-4 py-3 text-sm"><span className="text-muted-foreground">From the gallery: </span>{post.review_note}</p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
