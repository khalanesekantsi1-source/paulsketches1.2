"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import CommunityModerationClient from "./community/moderation-client";
import AnalyticsPanel from "./analytics-panel";

type Artist = {
  id: string;
  display_name: string;
  bio: string;
  district: string | null;
  mediums: string[];
  art_forms: string[];
  approved: boolean;
  created_at: string;
};

type Work = {
  id: string;
  title: string;
  slug: string;
  artist_id: string;
  artist_credit: string | null;
  credited_profile_id: string | null;
  room: number;
  slot: number | null;
  category: string;
  medium: string | null;
  published: boolean;
  status: string;
  created_at: string;
};

type CommunityPost = { id:string; author_id:string; body:string; image_path:string|null; status:string; review_note:string|null; created_at:string; profiles:{display_name:string|null;district:string|null}[]|null };

type Inquiry = {
  id: string;
  kind: string;
  name: string;
  email: string;
  message: string | null;
  details: Record<string, unknown> | null;
  state: string;
  created_at: string;
  artwork_id: string | null;
};

export default function AdminClient({
  artists: initialArtists,
  artworks: initialWorks,
  publishedArtworks: initialPublishedWorks,
  stats,
  inquiries,
  recentSearches,
  recentViews,
  loadError,
  creditedArtists,
  communityPosts,
  engagement,
  engagementReady,
  recordedViews,
  siteVisitStats,
}: {
  artists: Artist[];
  artworks: Work[];
  publishedArtworks: Work[];
  stats: { publishedArtworks: number; approvedArtists: number };
  creditedArtists: { id: string; display_name: string }[];
  communityPosts: CommunityPost[];
  engagement: { artwork_id: string; title: string; opens: number; averageSeconds: number; totalSeconds: number }[];
  engagementReady: boolean;
  recordedViews: { artwork_id: string; title: string; count: number }[];
  siteVisitStats: { visits: number; uniqueVisitors: number; ready: boolean };
  inquiries: Inquiry[];
  recentSearches: string[];
  recentViews: number;
  loadError: string | null;
}) {
  const [artists, setArtists] = useState(initialArtists);
  const [works, setWorks] = useState(initialWorks);
  const [publishedWorks, setPublishedWorks] = useState(initialPublishedWorks);
  const [publishedNotice, setPublishedNotice] = useState<Work | null>(null);
  const [message, setMessage] = useState("");
  const [pendingAction, setPendingAction] = useState("");
  const [placements, setPlacements] = useState<Record<string, string>>({});
  const [credits, setCredits] = useState<Record<string, string>>({});
  const [creditedProfiles, setCreditedProfiles] = useState<Record<string, string>>({});

  async function approve(id: string, value: boolean) {
    const db = createClient();
    if (!db) {
      setMessage("The database connection is unavailable. Refresh the page and try again.");
      return;
    }

    setPendingAction("artist:" + id);
    setMessage("");
    setPublishedNotice(null);
    const { data, error } = await db.from("profiles")
      .update({ approved: value })
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) {
      setMessage("Artist approval could not be saved: " + error.message);
    } else if (!data) {
      setMessage("No artist record was updated. Check that this account has administrator access, then refresh.");
    } else {
      setArtists((current) => current.filter((artist) => artist.id !== id));
      setMessage(value ? "Artist approved and removed from the pending list." : "Artist approval withdrawn.");
    }
    setPendingAction("");
  }

  async function publish(work: Work) {
    const placement = placements[work.id];
    const credit = (credits[work.id] ?? work.artist_credit ?? "").trim();
    if (!placement) {
      setMessage("Choose the corridor or a room for this artwork.");
      return;
    }
    if (!credit) {
      setMessage("Enter the artist or studio name to credit.");
      return;
    }
    const db = createClient();
    if (!db) {
      setMessage("The database connection is unavailable. Refresh the page and try again.");
      return;
    }

    setPendingAction("artwork:" + work.id);
    setMessage("");
    setPublishedNotice(null);
    const { data, error } = await db.rpc("admin_publish_artwork", {
      p_artwork_id: work.id,
      p_room: Number(placement),
      p_artist_credit: credit,
      p_credited_profile_id: creditedProfiles[work.id] || null,
    });

    if (error) {
      setMessage("Artwork could not be published: " + error.message);
    } else if (!data?.id) {
      setMessage("No artwork was published. Refresh the review page and try again.");
    } else {
      setWorks((current) => current.filter((item) => item.id !== work.id));
      const published = { ...work, published: true, room: Number(data.room ?? placement), slot: Number.isInteger(data.slot) ? data.slot : null, artist_credit: data.artist_credit || credit };
      setPublishedWorks((current) => [published, ...current.filter((item) => item.id !== work.id)].slice(0, 10));
      setPublishedNotice(published);
      const location = Number(published.room) === 0 ? "the corridor" : "Room " + ["", "I", "II", "III"][Number(published.room)];
      setMessage(work.title + " was published in " + location + (published.slot === null ? "." : " at frame " + (published.slot + 1) + "."));
    }
    setPendingAction("");
  }

  async function unpublish(id: string) {
    const db = createClient();
    if (!db) {
      setMessage("The database connection is unavailable. Refresh the page and try again.");
      return;
    }

    setPendingAction("artwork:" + id);
    setMessage("");
    setPublishedNotice(null);
    const { data, error } = await db.from("artworks")
      .update({ published: false })
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) {
      setMessage("Artwork could not be unpublished: " + error.message);
    } else if (!data) {
      setMessage("No artwork record was updated. Check that this account has administrator access, then refresh.");
    } else {
      setPublishedWorks((current) => current.filter((work) => work.id !== id));
      setMessage("Artwork removed from the public gallery.");
    }
    setPendingAction("");
  }

  return (
    <section className="page-shell admin-workspace">
      <div className="admin-command-head"><div><div className="section-kicker">Pauls Sketches · secure operations</div><h1 className="page-heading">Admin <em>control room.</em></h1><p>Governance, publishing and platform oversight. Changes here affect the public experience.</p></div><div className="admin-secure-mark"><span className="admin-secure-dot"/> ADMINISTRATOR ACCESS <small>RESTRICTED WORKSPACE</small></div></div>
      {loadError && <p className="form-message" role="alert">Some review information could not load: {loadError}</p>}
      {message && <p className="form-message" role="status">{message}</p>}
      {publishedNotice && <p className="form-message" role="status">{publishedNotice.title} is in {publishedNotice.room === 0 ? "the corridor" : "Room " + ["", "I", "II", "III"][publishedNotice.room]}, frame {publishedNotice.slot === null ? "—" : publishedNotice.slot + 1}. <Link className="text-link" href={"/gallery#piece=" + encodeURIComponent(publishedNotice.slug)}>Open this piece in the 3D gallery ↗</Link></p>}
      <div className="admin-section-label">Platform overview</div>
      <div className="activity-strip">
        <div><b>{stats.publishedArtworks}</b><span>Published artworks</span></div>
        <div><b>{stats.approvedArtists}</b><span>Approved artists</span></div>
        <div><b>{artists.length}</b><span>Artist applications awaiting review</span></div>
        <div><b>{works.length}</b><span>Artwork awaiting review</span></div>
      </div>
      <div className="panel">
        <h2>Artist applications awaiting review ({artists.length})</h2>
        {artists.length ? artists.map((artist) => (
          <div className="art-row" key={artist.id}>
            <div style={{ flex: 1 }}>
              <b>{artist.display_name || "Unnamed artist"}</b>
              <small>{artist.district || "District not set"} · {[...(artist.art_forms || []), ...(artist.mediums || [])].join(", ")}</small>
              <small>{artist.bio || "No biography yet"}</small>
            </div>
            <button
              className="button secondary"
              disabled={Boolean(pendingAction)}
              onClick={() => approve(artist.id, true)}
            >
              {pendingAction === "artist:" + artist.id ? "Approving…" : "Approve artist"}
            </button>
          </div>
        )) : <p className="prose">No artist applications are waiting for review.</p>}
      </div>
      <div className="panel" style={{ marginTop: 24 }}>
        <h2>Artwork awaiting review ({works.length})</h2>
        {works.length ? works.map((work) => (
          <div className="art-row" key={work.id}>
            <div style={{ flex: 1 }}>
              <b>{work.title}</b>
              <small>{work.artist_credit || "Artist/studio credit needed"} · {work.category}{work.medium ? " · " + work.medium : ""} · {work.status} · Pending approval</small>
              <div className="field-pair" style={{ marginTop: 12 }}>
                <label className="form-field">Artist or studio name
                  <input
                    value={credits[work.id] ?? work.artist_credit ?? ""}
                    maxLength={120}
                    onChange={(event) => setCredits((current) => ({ ...current, [work.id]: event.target.value }))}
                    placeholder="Name to show in the gallery"
                  />
                </label>
                <label className="form-field">Link to an approved artist profile (optional)
                  <select
                    value={creditedProfiles[work.id] ?? work.credited_profile_id ?? ""}
                    onChange={(event) => setCreditedProfiles((current) => ({ ...current, [work.id]: event.target.value }))}
                  >
                    <option value="">Credit by name only</option>
                    {creditedArtists.map((artist) => <option key={artist.id} value={artist.id}>{artist.display_name}</option>)}
                  </select>
                </label>
              </div>
            </div>
            <div style={{ minWidth: 210 }}>
              <label className="form-field">Publish in
                <select
                  value={placements[work.id] ?? ""}
                  onChange={(event) => setPlacements((current) => ({ ...current, [work.id]: event.target.value }))}
                >
                  <option value="">Choose location</option>
                  <option value="0">Main corridor · 20 frames</option>
                  <option value="1">Room I · 24 frames</option>
                  <option value="2">Room II · 24 frames</option>
                  <option value="3">Room III · 24 frames</option>
                </select>
              </label>
              <button
                className="button secondary"
                disabled={Boolean(pendingAction) || !(placements[work.id] ?? "") || !(credits[work.id] ?? work.artist_credit ?? "").trim()}
                onClick={() => publish(work)}
              >
                {pendingAction === "artwork:" + work.id ? "Publishing…" : "Approve and publish"}
              </button>
            </div>
          </div>
        )) : <p className="prose">No artwork is waiting for review.</p>}
      </div>
      <div className="panel" style={{ marginTop: 24 }}>
        <h2>Recently published artwork</h2>
        {publishedWorks.length ? publishedWorks.map((work) => (
          <div className="art-row" key={work.id}>
            <div style={{ flex: 1 }}><b>{work.title}</b><small>{work.artist_credit || "Artist credit"} · {work.room === 0 ? "Main corridor" : "Room " + ["", "I", "II", "III"][work.room]} · Frame {work.slot === null ? "—" : work.slot + 1}</small></div>
            <Link className="text-link" href={"/gallery#piece=" + encodeURIComponent(work.slug)}>Open in 3D gallery ↗</Link>
          </div>
        )) : <p className="prose">Published artworks will appear here with a direct link to their gallery location.</p>}
      </div>
      <AnalyticsPanel engagement={engagement} setupReady={engagementReady} recordedViews={recordedViews} siteVisitStats={siteVisitStats} />
      <div id="community-review" className="admin-review-section"><div className="admin-section-label">Community submissions · moderation queue</div><CommunityModerationClient posts={communityPosts} loadError="" /></div>
      <div className="dashboard-grid admin-lower-grid">
        <div className="panel">
          <h2>Enquiries from the gallery ({inquiries.length})</h2>
          {inquiries.length ? inquiries.map((inquiry) => (
            <div className="art-row" key={inquiry.id}>
              <div>
                <b>{inquiry.kind} · {inquiry.name}</b>
                <small><a href={"mailto:" + inquiry.email}>{inquiry.email}</a> · {new Date(inquiry.created_at).toLocaleDateString()}</small>
                <p className="prose">{inquiry.message || "No additional message."}</p>
                {inquiry.details && <small>{Object.entries(inquiry.details).map(([key, value]) => String(value) ? key + ": " + String(value) : "").filter(Boolean).join(" · ")}</small>}
              </div>
            </div>
          )) : <p className="prose">No enquiries yet.</p>}
        </div>
        <div className="panel">
          <h2>Recent searches</h2>
          {recentSearches.length
            ? <ul className="search-activity">{recentSearches.map((query, i) => <li key={query + "-" + i}>{query}</li>)}</ul>
            : <p className="prose">Collection searches will appear here as visitors browse.</p>}
        </div>
      </div>
    </section>
  );
}
