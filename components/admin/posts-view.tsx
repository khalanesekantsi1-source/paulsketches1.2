"use client";

import { FormEvent, useState } from "react";
import { Photo } from "@/components/site/photo";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { longDate } from "@/lib/dates";
import { authorOf, type Post } from "@/lib/community";
import { Empty } from "./admin-page";
import { SectionTabs } from "./section-tabs";
import { useSave } from "./use-save";

type ShownPost = Post & { picture: string | null };

export function PostsView({ posts, reviewer }: { posts: ShownPost[]; reviewer: string }) {
  const { save, isBusy, isSaving } = useSave();
  const [refusing, setRefusing] = useState<ShownPost | null>(null);

  function review(post: ShownPost, status: "approved" | "rejected", note: string | null) {
    const now = new Date().toISOString();
    return save({
      key: post.id,
      ask: (db) =>
        db.from("community_posts")
          .update({ status, review_note: note, reviewed_by: reviewer, reviewed_at: now, updated_at: now })
          // Someone else may have dealt with it in the meantime.
          .eq("id", post.id).eq("status", post.status)
          .select("id").maybeSingle(),
      done: status === "approved" ? "The post is approved" : post.status === "approved" ? "The post was taken down" : "The post was turned down",
      detail: status === "approved" ? undefined : "The artist can read your note on the Community page.",
      failed: "Your decision wasn’t saved",
    });
  }

  async function refuse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const note = String(new FormData(event.currentTarget).get("note")).trim();
    if (refusing && note && (await review(refusing, "rejected", note))) setRefusing(null);
  }

  const section = (status: Post["status"], label: string, title: string, empty: string) => {
    const own = posts.filter((post) => post.status === status);
    const content = own.length ? (
      <ul className="max-w-3xl space-y-4">
        {own.map((post) => {
          const author = authorOf(post);
          return (
            <li key={post.id} className="rounded-xl border bg-card p-4 sm:p-5">
              <p className="font-medium">{author.name}</p>
              <p className="text-sm text-muted-foreground">{[author.district, longDate(post.created_at)].filter(Boolean).join(", ")}</p>
              <p className="mt-3 max-w-prose leading-relaxed whitespace-pre-line wrap-anywhere">{post.body}</p>
              {post.picture && (
                <Photo src={post.picture} alt={`Shared by ${author.name}`} width={1080} height={810} sizes="(min-width: 48rem) 40rem, 100vw" className="mt-4 h-auto max-h-120 w-auto max-w-full rounded-lg" />
              )}
              {post.review_note && (
                <p className="mt-4 rounded-lg bg-ochre/10 px-4 py-3 text-sm"><span className="text-muted-foreground">Your note: </span>{post.review_note}</p>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                {status !== "approved" && (
                  <Button size="lg" disabled={isBusy} onClick={() => review(post, "approved", null)}>
                    {isSaving(post.id) ? "Saving…" : "Approve and publish"}
                  </Button>
                )}
                {status !== "rejected" && (
                  <Button size="lg" variant="outline" disabled={isBusy} onClick={() => setRefusing(post)}>
                    {status === "approved" ? "Take down" : "Turn down"}
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    ) : (
      <Empty title={title}>{empty}</Empty>
    );
    return { id: status, label, count: own.length, content };
  };

  return (
    <>
      <SectionTabs
        sections={[
          section("pending", "To read", "Nothing to read", "Posts from artists appear here before anyone else sees them."),
          section("approved", "Approved", "No approved posts", "Posts you approve are listed here."),
          section("rejected", "Turned down", "Nothing turned down", "Posts you turn down are kept here, in case you change your mind."),
        ]}
      />
      <AlertDialog open={Boolean(refusing)} onOpenChange={(open) => !open && !isBusy && setRefusing(null)}>
        <AlertDialogContent>
          <form onSubmit={refuse} className="grid gap-4">
            <AlertDialogHeader>
              <AlertDialogTitle>{refusing?.status === "approved" ? "Take this post down?" : "Turn this post down?"}</AlertDialogTitle>
              <AlertDialogDescription>Tell the artist why, so they know what to change.</AlertDialogDescription>
            </AlertDialogHeader>
            <Field>
              <FieldLabel htmlFor="review-note">Note to the artist</FieldLabel>
              <Textarea id="review-note" name="note" required maxLength={500} rows={3} />
            </Field>
            <AlertDialogFooter>
              <AlertDialogCancel type="button" disabled={isBusy}>Cancel</AlertDialogCancel>
              <Button type="submit" variant="destructive" disabled={isBusy}>{refusing?.status === "approved" ? "Take down" : "Turn down"}</Button>
            </AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
