"use client";

import { useState } from "react";

export default function ShareWebsiteButton() {
  const [message, setMessage] = useState("");

  async function shareWebsite() {
    const url = window.location.origin;
    const shareData = {
      title: "Pauls Sketches",
      text: "Discover Basotho artists and creative work on Pauls Sketches.",
      url,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
        setMessage("Thanks for sharing.");
        return;
      }
      await navigator.clipboard.writeText(url);
      setMessage("Website link copied.");
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      try {
        await navigator.clipboard.writeText(url);
        setMessage("Website link copied.");
      } catch {
        setMessage("Copy this link: " + url);
      }
    }
  }

  return (
    <div className="footer-share">
      <button type="button" className="footer-share-button" onClick={shareWebsite}>
        Share website <span aria-hidden="true">↗</span>
      </button>
      <span className="footer-share-message" role="status" aria-live="polite">{message}</span>
    </div>
  );
}
