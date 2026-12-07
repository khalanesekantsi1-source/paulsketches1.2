"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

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
  category: string;
  medium: string | null;
  published: boolean;
  status: string;
  created_at: string;
};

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
  inquiries,
  recentSearches,
  recentViews,
  loadError,
}: {
  artists: Artist[];
  artworks: Work[];
  inquiries: Inquiry[];
  recentSearches: string[];
  recentViews: number;
  loadError: string | null;
}) {
  const [artists, setArtists] = useState(initialArtists);
  const [works, setWorks] = useState(initialWorks);
  const [message, setMessage] = useState("");
  const [pendingAction, setPendingAction] = useState("");

  async function approve(id: string, value: boolean) {
    const db = createClient();
    if (!db) {
      setMessage("The database connection is unavailable. Refresh the page and try again.");
      return;
    }

    setPendingAction("artist:" + id);
    setMessage("");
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

  async function publish(id: string) {
    const db = createClient();
    if (!db) {
      setMessage("The database connection is unavailable. Refresh the page and try again.");
      return;
    }

    setPendingAction("artwork:" + id);
    setMessage("");
    const { data, error } = await db.from("artworks")
      .update({ published: true })
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) {
      setMessage("Artwork could not be published: " + error.message);
    } else if (!data) {
      setMessage("No artwork record was updated. Check that this account has administrator access, then refresh.");
    } else {
      setWorks((current) => current.filter((work) => work.id !== id));
      setMessage("Artwork approved and published to the 3D gallery.");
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
      setMessage("Artwork removed from the public gallery.");
    }
    setPendingAction("");
  }

  return (
    <section className="page-shell">
      <div className="page-intro">
        <div className="section-kicker">Platform administration</div>
        <h1 className="page-heading">Gallery<br /><em>control room.</em></h1>
        <p>Review Basotho artist applications, artwork submissions and collection activity.</p>
      </div>
      {loadError && <p className="form-message" role="alert">Some review information could not load: {loadError}</p>}
      {message && <p className="form-message" role="status">{message}</p>}
      <div className="activity-strip">
        <div><b>{artists.length}</b><span>Artist applications awaiting review</span></div>
        <div><b>{works.length}</b><span>Artwork awaiting review</span></div>
        <div><b>{inquiries.length}</b><span>Recent enquiries</span></div>
        <div><b>{recentViews}</b><span>Artwork views · 30 days</span></div>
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
              <small>{work.category}{work.medium ? " · " + work.medium : ""} · {work.status} · Pending approval</small>
            </div>
            <button
              className="button secondary"
              disabled={Boolean(pendingAction)}
              onClick={() => publish(work.id)}
            >
              {pendingAction === "artwork:" + work.id ? "Publishing…" : "Approve and publish"}
            </button>
          </div>
        )) : <p className="prose">No artwork is waiting for review.</p>}
      </div>
      <div className="dashboard-grid" style={{ marginTop: 24 }}>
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
