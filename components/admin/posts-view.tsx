"use client";

import { useState } from "react";
import { reviewPost } from "@/app/actions/admin";
import { Photo } from "@/components/site/photo";
import { Button } from "@/components/ui/button";
import { longDate } from "@/lib/dates";
import { authorOf, type Post } from "@/lib/community";
import { Empty } from "./admin-page";
import { SectionTabs } from "./section-tabs";
import { EarlierNote, TurnDown } from "./turn-down";
import { useSave } from "./use-save";

type ShownPost = Post & { picture: string | null };

export function PostsView({ posts }: { posts: ShownPost[] }) {
  const { save, isBusy, isSaving } = useSave();
  const [refusing, setRefusing] = useState<ShownPost | null>(null);

  function review(post: ShownPost, status: "approved" | "rejected", note: string | null) {
    return save({
      key: post.id,
      ask: () => reviewPost({ id: post.id, from: post.status, status, note }),
      done: status === "approved" ? "The post is approved" : post.status === "approved" ? "The post was taken down" : "The post was turned down",
      detail: status === "approved" ? undefined : "The artist can read your note on the Community page.",
      failed: "Your decision wasn’t saved",
    });
  }

  async function refuse(note: string) {
    if (refusing && (await review(refusing, "rejected", note))) setRefusing(null);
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
              {post.review_note && <EarlierNote>{post.review_note}</EarlierNote>}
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
      <TurnDown
        open={Boolean(refusing)}
        title={refusing?.status === "approved" ? "Take this post down?" : "Turn this post down?"}
        action={refusing?.status === "approved" ? "Take down" : "Turn down"}
        isBusy={isBusy}
        onConfirm={refuse}
        onClose={() => setRefusing(null)}
      >
        Tell the artist why, so they know what to change.
      </TurnDown>
    </>
  );
}
