"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useRef, useState } from "react";
import { toast } from "sonner";
import { submitPost } from "@/app/actions/posts";
import { approveUpload } from "@/app/actions/studio";
import { ArtistInitials } from "@/components/site/artist-initials";
import { Photo } from "@/components/site/photo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ask } from "@/lib/ask";
import { longDate } from "@/lib/dates";
import { authorOf, LONGEST_POST, type Post } from "@/lib/community";
import { PICTURE_TYPES, pictureProblem } from "@/lib/pictures";
import { sendFile } from "@/lib/upload";

/** Where approved artists write. An administrator reads each post before it appears. */
function Composer() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const body = String(data.get("body")).trim();
    const file = data.get("picture");
    const picture = file instanceof File && file.size ? file : null;
    if (!body) return;
    const problem = picture && pictureProblem(picture);
    if (problem) return void toast.error("That picture can’t be used", { description: problem });

    setBusy(true);
    try {
      let path: string | null = null;
      if (picture) {
        const approved = await ask(approveUpload({ type: picture.type, size: picture.size }, "community/"));
        if (!approved.ok) return void toast.error("The picture didn’t upload", { description: approved.error });
        if (!(await sendFile(approved.data, picture))) return void toast.error("The picture didn’t upload", { description: "Check your connection and try again." });
        path = approved.data.path;
      }
      const answer = await ask(submitPost({ body, path }));
      if (!answer.ok) return void toast.error("Your post wasn’t sent", { description: answer.error });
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
          <Input id="post-picture" name="picture" type="file" accept={PICTURE_TYPES.join(",")} className="h-auto bg-background py-2" />
          <FieldDescription>JPG, PNG, WebP or AVIF, up to 12 MB.</FieldDescription>
        </Field>
        <Button type="submit" size="lg" disabled={busy} className="self-start">{busy ? "Sending…" : "Send for review"}</Button>
      </FieldGroup>
    </form>
  );
}

type ShownPost = Post & { picture: string | null };

export function CommunityPosts({ posts, canPost }: { posts: ShownPost[]; canPost: boolean }) {
  return (
    <div className="space-y-6">
      {canPost && <Composer />}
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
