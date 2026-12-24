"use client";

import { usePush } from "@/client/usePush";
import { Banner, Button, Card } from "@/components/ui";

/** Reminder prompt on the Log screen; renders nothing once subscribed or unsupported. */
export default function NotificationCard() {
  const { status, busy, error, enable } = usePush();

  if (status === null || status === "subscribed" || status === "unsupported") return null;

  // Nothing to tap here: a plain note in the page flow.
  if (status === "needs-install") {
    return (
      <Banner variant="info" title="Add to Home Screen first">
        To get hourly reminders on iPhone, tap Share, then Add to Home Screen, and open Kicks from
        your home screen.
      </Banner>
    );
  }

  if (status === "denied") {
    return (
      <Banner variant="info" title="Notifications are blocked">
        To get hourly reminders, allow notifications for Kicks in your phone&apos;s settings.
      </Banner>
    );
  }

  // The Log screen's filled button belongs to Save hour, so this one is secondary.
  return (
    <Card title="Hourly reminders">
      <p className="muted">Get a reminder when an hour is ready to log.</p>
      <Button variant="secondary" block disabled={busy} onClick={enable}>
        {busy ? "Turning on…" : "Turn on reminders"}
      </Button>
      {error && <p className="error">{error}</p>}
    </Card>
  );
}
