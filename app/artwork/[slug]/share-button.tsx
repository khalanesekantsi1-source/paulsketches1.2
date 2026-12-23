"use client";

import { useState } from "react";

export default function ShareButton({ title }: { title: string }) {
  const [message, setMessage] = useState("");

  async function share() {
    const url = window.location.href;
    const shareData = { title: title + " | Pauls Sketches", text: "Discover this artwork on Pauls Sketches.", url };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
        setMessage("Share sheet opened.");
      } catch (error) {
        if (error instanceof Error && error.name !== "AbortError") {
          setMessage("Sharing is unavailable in this browser. Copy the page address to share it.");
        }
      }
      return;
    }

    try {
      await navigator.clipboard.writeText(url);
      setMessage("Artwork link copied. Paste it into a message to share.");
    } catch {
      setMessage("Copy the page address from your browser to share this artwork.");
    }
  }

  return (
    <div>
      <button type="button" className="button secondary" onClick={share}>Share artwork ↗</button>
      {message && <p className="form-message" role="status">{message}</p>}
    </div>
  );
}
