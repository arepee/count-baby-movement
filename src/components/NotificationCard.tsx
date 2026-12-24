"use client";

import { usePush } from "@/client/usePush";

/** Prompt card on the Log screen; renders nothing once subscribed or unsupported. */
export default function NotificationCard() {
  const { status, busy, error, enable } = usePush();

  if (status === null || status === "subscribed" || status === "unsupported") return null;

  if (status === "needs-install") {
    return (
      <div className="lk-card lk-card--hint">
        <strong className="lk-card__heading">Add to Home Screen first</strong>
        <p>
          To get hourly reminders on iPhone, tap Share → Add to Home Screen, then open Kicks
          from your home screen.
        </p>
      </div>
    );
  }

  if (status === "denied") {
    return (
      <div className="lk-card lk-card--hint">
        <strong className="lk-card__heading">Reminders are blocked</strong>
        <p>Allow notifications for this app in system settings.</p>
      </div>
    );
  }

  return (
    <div className="lk-card lk-card--hint">
      <strong className="lk-card__heading">Get hourly reminders</strong>
      <p>We&apos;ll nudge you when an hour is ready to log.</p>
      <button type="button" className="lk-button lk-button--block" disabled={busy} onClick={enable}>
        {busy ? "Enabling…" : "Enable notifications"}
      </button>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
