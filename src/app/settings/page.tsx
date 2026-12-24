"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { api, errorMessage } from "@/client/api";
import { deviceTimezone, sameTimezone } from "@/client/format";
import { sendTest, unsubscribeQuietly } from "@/client/push";
import { usePush } from "@/client/usePush";
import type { Settings } from "@/client/types";
import {
  Button,
  FieldRow,
  IconCheck,
  ListGroup,
  ListRow,
  NavBar,
  Sheet,
  ToggleRow,
  useConfirm,
} from "@/components/ui";
import "./settings.css";

/* ---------- helpers ---------- */

function supportedTimezones(): string[] {
  const intl = Intl as typeof Intl & { supportedValuesOf?: (k: string) => string[] };
  try {
    return intl.supportedValuesOf ? intl.supportedValuesOf("timeZone") : [];
  } catch {
    return [];
  }
}

/** What PUT /api/settings takes. All fields are always sent (the API requires them). */
type SettingsBody = { sleepStart: string; sleepEnd: string; timezone: string; dueDate: string | null };
type Group = "sleep" | "timezone" | "due";
type Status = { kind: "saving" } | { kind: "saved" } | { kind: "error"; text: string } | null;
type Msg = { ok: boolean; text: string } | null;

const SAVE_DELAY_MS = 600;

/** A small line in a group footer: "Saving…", sage "✓ Saved", or the API's error. */
function StatusLine({ status }: { status: Status | Msg }) {
  if (!status) return null;
  if ("kind" in status) {
    if (status.kind === "saving") return <span className="settings-status settings-status--muted">Saving…</span>;
    if (status.kind === "saved")
      return (
        <span className="settings-status settings-status--ok">
          <IconCheck size={14} strokeWidth={2.4} aria-hidden="true" /> Saved
        </span>
      );
    return (
      <span className="settings-status settings-status--error" role="alert">
        {status.text}
      </span>
    );
  }
  return (
    <span className={`settings-status settings-status--${status.ok ? "ok" : "error"}`} role={status.ok ? undefined : "alert"}>
      {status.text}
    </span>
  );
}

/** Group footer: the explanatory sentence, then a live status line. */
function Footer({ text, status }: { text?: ReactNode; status?: Status | Msg }) {
  return (
    <>
      {text}
      <span className="settings-status-slot" aria-live="polite">
        {status ? <StatusLine status={status} /> : null}
      </span>
    </>
  );
}

/* ---------- page ---------- */

export default function SettingsPage() {
  const confirm = useConfirm();
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sleepStart, setSleepStart] = useState("23:30");
  const [sleepEnd, setSleepEnd] = useState("07:30");
  const [timezone, setTimezone] = useState("");
  const [dueDate, setDueDate] = useState(""); // "YYYY-MM-DD" or "" for none
  const [zones, setZones] = useState<string[]>([]);
  const [status, setStatus] = useState<Record<Group, Status>>({ sleep: null, timezone: null, due: null });
  const [restartMsg, setRestartMsg] = useState<Msg>(null);
  const [restarting, setRestarting] = useState(false);

  /** Last values the server confirmed; the base for every save so one bad field never blocks another. */
  const saved = useRef<SettingsBody | null>(null);
  /** Current field values, read by debounced saves. */
  const draft = useRef<SettingsBody>({ sleepStart, sleepEnd, timezone, dueDate: null });
  draft.current = { sleepStart, sleepEnd, timezone, dueDate: dueDate || null };
  /** Saves run one after another so each starts from the previous result. */
  const chain = useRef<Promise<void>>(Promise.resolve());
  const timers = useRef<Partial<Record<Group, ReturnType<typeof setTimeout>>>>({});
  const savedFade = useRef<Partial<Record<Group, ReturnType<typeof setTimeout>>>>({});

  const applyServer = useCallback((s: Settings) => {
    saved.current = { sleepStart: s.sleepStart, sleepEnd: s.sleepEnd, timezone: s.timezone, dueDate: s.dueDate ?? null };
  }, []);

  useEffect(() => {
    setZones(supportedTimezones());
    (async () => {
      try {
        const r = await api<{ settings: Settings }>("/api/settings");
        applyServer(r.settings);
        setSleepStart(r.settings.sleepStart);
        setSleepEnd(r.settings.sleepEnd);
        setTimezone(r.settings.timezone || deviceTimezone());
        setDueDate(r.settings.dueDate ?? "");
        setLoaded(true);
      } catch (e) {
        setLoadError(errorMessage(e));
      }
    })();
    const t = timers.current;
    const f = savedFade.current;
    return () => {
      Object.values(t).forEach(clearTimeout);
      Object.values(f).forEach(clearTimeout);
    };
  }, [applyServer]);

  const setGroupStatus = useCallback((g: Group, s: Status) => {
    clearTimeout(savedFade.current[g]);
    setStatus((prev) => ({ ...prev, [g]: s }));
    if (s?.kind === "saved") {
      savedFade.current[g] = setTimeout(() => setStatus((prev) => (prev[g]?.kind === "saved" ? { ...prev, [g]: null } : prev)), 2500);
    }
  }, []);

  /** Save one group's current values (from `draft`) on top of the last confirmed settings. */
  const save = useCallback(
    (g: Group) => {
      clearTimeout(timers.current[g]);
      delete timers.current[g];
      const run = async () => {
        const base = saved.current;
        if (!base) return;
        const d = draft.current;
        const body: SettingsBody = { ...base, timezone: base.timezone || deviceTimezone() };
        if (g === "sleep") Object.assign(body, { sleepStart: d.sleepStart, sleepEnd: d.sleepEnd });
        if (g === "timezone") body.timezone = d.timezone.trim();
        if (g === "due") body.dueDate = d.dueDate;
        const same =
          body.sleepStart === base.sleepStart &&
          body.sleepEnd === base.sleepEnd &&
          body.timezone === base.timezone &&
          body.dueDate === base.dueDate;
        if (same) {
          setGroupStatus(g, null); // back to what's stored (e.g. an earlier error was undone)
          return;
        }
        setGroupStatus(g, { kind: "saving" });
        try {
          const r = await api<{ settings: Settings }>("/api/settings", { method: "PUT", body });
          applyServer(r.settings);
          // Show the stored spelling unless the user has typed on since.
          if (g === "timezone" && draft.current.timezone.trim() === body.timezone) setTimezone(r.settings.timezone);
          setGroupStatus(g, { kind: "saved" });
        } catch (e) {
          setGroupStatus(g, { kind: "error", text: errorMessage(e) });
        }
      };
      chain.current = chain.current.then(run, run);
      return chain.current;
    },
    [applyServer, setGroupStatus],
  );

  const saveSoon = useCallback(
    (g: Group) => {
      clearTimeout(timers.current[g]);
      timers.current[g] = setTimeout(() => void save(g), SAVE_DELAY_MS);
    },
    [save],
  );

  /** Run any pending debounced saves now and wait for the queue to drain. */
  const flush = useCallback(async () => {
    for (const g of Object.keys(timers.current) as Group[]) void save(g);
    await chain.current;
  }, [save]);

  const devTz = useMemo(() => (loaded ? deviceTimezone() : ""), [loaded]);
  const tzIsDevice = !devTz || sameTimezone(devTz, timezone);

  const onTimezoneInput = (v: string) => {
    setTimezone(v);
    // Picking from the list (or typing a full known name) saves straight away; otherwise on blur.
    if (zones.includes(v.trim())) {
      draft.current = { ...draft.current, timezone: v };
      void save("timezone");
    }
  };

  const restart = async () => {
    await flush();
    const tz = timezone.trim();
    const ok = await confirm({
      title: "Restart tracking from now?",
      message: (
        <>
          Hours before now that haven&apos;t been logged will be dropped and you won&apos;t be asked about them.
          Entries you&apos;ve already saved are kept.{tz ? ` Timezone: ${tz}.` : ""}
        </>
      ),
      confirmLabel: "Restart tracking",
    });
    if (!ok) return;
    setRestarting(true);
    setRestartMsg(null);
    try {
      const r = await api<{ settings: Settings }>("/api/setup", { method: "POST", body: { timezone: tz } });
      applyServer(r.settings);
      setSleepStart(r.settings.sleepStart);
      setSleepEnd(r.settings.sleepEnd);
      setTimezone(r.settings.timezone);
      setDueDate(r.settings.dueDate ?? "");
      setStatus({ sleep: null, timezone: null, due: null });
      setRestartMsg({ ok: true, text: "Tracking restarted from now" });
    } catch (e) {
      setRestartMsg({ ok: false, text: errorMessage(e) });
    } finally {
      setRestarting(false);
    }
  };

  const disabled = !loaded;

  return (
    <>
      <NavBar title="Settings" />

      {loadError && <p className="error">{loadError}</p>}

      <ListGroup
        header="Sleep window"
        footer={<Footer text="The whole sleep window is logged as one entry." status={status.sleep} />}
      >
        <FieldRow
          label="Goes to sleep"
          type="time"
          required
          value={sleepStart}
          disabled={disabled}
          error={status.sleep?.kind === "error"}
          onChange={(e) => {
            setSleepStart(e.target.value);
            saveSoon("sleep");
          }}
          onBlur={() => timers.current.sleep && void save("sleep")}
        />
        <FieldRow
          label="Wakes up"
          type="time"
          required
          value={sleepEnd}
          disabled={disabled}
          error={status.sleep?.kind === "error"}
          onChange={(e) => {
            setSleepEnd(e.target.value);
            saveSoon("sleep");
          }}
          onBlur={() => timers.current.sleep && void save("sleep")}
        />
      </ListGroup>

      <RemindersGroup />

      <ListGroup
        header="Pregnancy"
        footer={<Footer text="Shows the pregnancy week on Insights and the doctor summary." status={status.due} />}
      >
        <FieldRow
          label="Due date"
          type="date"
          className="settings-due"
          onClick={(e) => {
            // Narrow screens hide WebKit's calendar icon (see settings.css); open the picker on tap instead.
            try {
              e.currentTarget.showPicker?.();
            } catch {
              /* not allowed here (e.g. not a user gesture); typing still works */
            }
          }}
          value={dueDate}
          disabled={disabled}
          error={status.due?.kind === "error"}
          placeholder="Not set"
          onChange={(e) => {
            setDueDate(e.target.value);
            saveSoon("due");
          }}
          onBlur={() => timers.current.due && void save("due")}
          accessory={
            dueDate ? (
              <Button
                variant="plain"
                small
                disabled={disabled}
                onClick={() => {
                  setDueDate("");
                  draft.current = { ...draft.current, dueDate: null };
                  void save("due");
                }}
              >
                Clear
              </Button>
            ) : null
          }
        />
      </ListGroup>

      <ListGroup
        aria-label="Timezone and tracking"
        footer={
<Footer status={status.timezone ?? restartMsg} />
        }
      >
        <FieldRow
          label="Timezone"
          type="text"
          list="tz-list"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="done"
          required
          value={timezone}
          disabled={disabled}
          error={status.timezone?.kind === "error"}
          onChange={(e) => onTimezoneInput(e.target.value)}
          onBlur={() => void save("timezone")}
          onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
            if (e.key === "Enter") {
              e.preventDefault();
              e.currentTarget.blur();
            }
          }}
        />
        {loaded && !tzIsDevice && (
          <ListRow
            title="Use this device's timezone"
            value={devTz}
            onClick={() => {
              setTimezone(devTz);
              draft.current = { ...draft.current, timezone: devTz };
              void save("timezone");
            }}
          />
        )}
        <ListRow
          title={restarting ? "Restarting…" : "Restart tracking from now"}
          destructive
          disabled={disabled || restarting}
          onClick={() => void restart()}
        />
      </ListGroup>
      <datalist id="tz-list">
        {zones.map((z) => (
          <option key={z} value={z} />
        ))}
      </datalist>

      <LogoutGroup />

      <ResetGroup />
    </>
  );
}

/* ---------- Reminders ---------- */

function RemindersGroup() {
  const { status, busy, error, enable, disable } = usePush();
  const [testing, setTesting] = useState(false);
  const [testMsg, setTestMsg] = useState<Msg>(null);

  const test = async () => {
    setTesting(true);
    setTestMsg(null);
    try {
      const n = await sendTest();
      setTestMsg({ ok: n > 0, text: n > 0 ? `Sent to ${n} device${n === 1 ? "" : "s"}` : "No subscribed devices" });
    } catch (e) {
      setTestMsg({ ok: false, text: errorMessage(e) });
    } finally {
      setTesting(false);
    }
  };

  const statusText: Record<string, string> = {
    subscribed: "On for this device.",
    "not-subscribed": "Off for this device.",
    denied: "Notifications are blocked. Allow them for this app in system settings.",
    unsupported: "This browser can't show notifications.",
    "needs-install": "Add to Home Screen first, then open the app from there to turn on reminders.",
  };
  const canToggle = status === "subscribed" || status === "not-subscribed";

  return (
    <ListGroup
      header="Reminders"
      footer={
        <Footer
          text={status === null ? "Checking…" : statusText[status]}
          status={error ? { ok: false, text: error } : testMsg}
        />
      }
    >
      <ToggleRow
        title="Hourly reminders"
        subtitle={busy ? (status === "subscribed" ? "Turning off…" : "Turning on…") : undefined}
        checked={status === "subscribed"}
        disabled={!canToggle || busy}
        onChange={(on) => {
          setTestMsg(null);
          void (on ? enable() : disable());
        }}
      />
      <ListRow
        title={testing ? "Sending…" : "Send a test notification"}
        disabled={testing}
        onClick={() => void test()}
      />
    </ListGroup>
  );
}

/* ---------- Log out ---------- */

function LogoutGroup() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const logout = async () => {
    setBusy(true);
    setError(null);
    try {
      // Stop reminders on this device first (needs the session for the API call).
      await unsubscribeQuietly();
      await api("/api/logout", { method: "POST" });
      window.location.replace("/login");
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <ListGroup aria-label="Log out" footer={error ?? undefined} footerError={!!error}>
      <ListRow title={busy ? "Logging out…" : "Log out"} disabled={busy} onClick={() => void logout()} />
    </ListGroup>
  );
}

/* ---------- Reset all data (laptop only) ---------- */

/**
 * Laptop-only (CSS: .desktop-only) "erase all data" with two confirmations.
 * Step 1 is a confirmation dialog; step 2 is a sheet that needs the word RESET typed.
 * The final action downloads a CSV backup first and only erases once the backup has downloaded.
 */
function ResetGroup() {
  const confirm = useConfirm();
  const [open, setOpen] = useState(false);
  const [phrase, setPhrase] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);

  const close = () => {
    if (busy) return;
    setOpen(false);
    setPhrase("");
  };

  const start = async () => {
    setMsg(null);
    const ok = await confirm({
      title: "Are you sure?",
      message: "This permanently deletes all movement history. It can't be undone.",
      confirmLabel: "Yes, continue",
    });
    if (ok) setOpen(true);
  };

  const eraseAll = async () => {
    if (phrase !== "RESET" || busy) return;
    setBusy(true);
    setMsg(null);
    try {
      // 1) Backup: download the full CSV before touching anything.
      const res = await fetch("/api/export.csv", { cache: "no-store" });
      if (res.status === 401) {
        window.location.replace("/login");
        return;
      }
      if (!res.ok) throw new Error("Couldn't download the backup, nothing was erased");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `baby-movement-backup-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      // 2) Erase.
      await api("/api/reset", { method: "POST", body: { confirm: "RESET" } });
      setOpen(false);
      setPhrase("");
      setMsg({ ok: true, text: "All data erased. A backup CSV was downloaded. Tracking starts from now." });
    } catch (e) {
      setMsg({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="desktop-only settings-reset" aria-label="Reset all data">
      <ListGroup
        header="Reset all data"
        footer={
          <Footer
            text="Erases every logged hour and every tap, and starts tracking again from now. Settings, login and reminders are kept. Only shown on a laptop or desktop."
            status={open ? null : msg}
          />
        }
      >
        <ListRow title="Reset all data…" destructive onClick={() => void start()} />
      </ListGroup>

      <Sheet
        open={open}
        onClose={close}
        title="Final check"
        description={
          <>
            A CSV backup will download first, then everything is erased. Type <strong>RESET</strong> to confirm.
          </>
        }
        actions={
          <>
            <Button variant="destructive" block disabled={busy || phrase !== "RESET"} onClick={() => void eraseAll()}>
              {busy ? "Erasing…" : "Download backup and erase everything"}
            </Button>
            <Button variant="gray" block disabled={busy} onClick={close}>
              Cancel
            </Button>
          </>
        }
      >
        <input
          className="settings-reset__input"
          value={phrase}
          onChange={(e) => setPhrase(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void eraseAll();
            }
          }}
          placeholder="RESET"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          aria-label="Type RESET to confirm"
          data-autofocus
        />
        {msg && !msg.ok && (
          <p className="error" role="alert">
            {msg.text}
          </p>
        )}
      </Sheet>
    </section>
  );
}
