"use client";
import { useCallback, useMemo, useSyncExternalStore } from "react";
import { emptyProgress, normalizeProfile, type Note, type Profile, type Progress } from "./profile";

/** Where notes are saved: only this browser, being saved to the account, saved, or failing to save (will retry). */
export type NotesSync = "local" | "syncing" | "saved" | "error";
type State = { ready: boolean; profile: Profile | null; progress: Progress; notes: Note[]; notesSync: NotesSync };
const SERVER: State = { ready: false, profile: null, progress: emptyProgress, notes: [], notesSync: "local" };

// One profile, history and notebook per signed-in user, kept in this browser.
const cache = new Map<string, State>();
const listeners = new Set<() => void>();
const keys = (uid: string) => ({
  profile: `ammagpt.${uid}.profile`,
  progress: `ammagpt.${uid}.progress`,
  notes: `ammagpt.${uid}.notes`,
  /** Notes changed or deleted here that the account hasn't got yet. */
  pending: `ammagpt.${uid}.notes-pending`,
  /** Set once this browser's notes have been merged into the account. */
  synced: `ammagpt.${uid}.notes-synced`,
  /** When the profile and progress last changed here, to decide which copy is newer. */
  meta: `ammagpt.${uid}.meta`,
});

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function get(uid: string): State {
  let s = cache.get(uid);
  if (!s) {
    const k = keys(uid);
    const profile = read<Profile>(k.profile);
    s = {
      ready: true,
      profile: profile ? normalizeProfile(profile) : null,
      progress: read<Progress>(k.progress) ?? emptyProgress,
      notes: read<Note[]>(k.notes) ?? [],
      notesSync: "local",
    };
    cache.set(uid, s);
    void startSync(uid);
    void startProfileSync(uid);
  }
  return s;
}

function update(uid: string, patch: Partial<Omit<State, "ready">>, silent = false) {
  if (typeof window === "undefined") return;
  const s = { ...get(uid), ...patch };
  cache.set(uid, s);
  const k = keys(uid);
  if ("profile" in patch) {
    if (s.profile) localStorage.setItem(k.profile, JSON.stringify(s.profile));
    else localStorage.removeItem(k.profile);
  }
  if ("progress" in patch) localStorage.setItem(k.progress, JSON.stringify(s.progress));
  if (!silent && ("profile" in patch || "progress" in patch)) {
    const m = metaOf(uid);
    if ("profile" in patch) m.profileAt = Date.now();
    if ("progress" in patch) m.progressAt = Date.now();
    localStorage.setItem(k.meta, JSON.stringify(m));
    scheduleProfilePush(uid);
  }
  if ("notes" in patch) localStorage.setItem(k.notes, JSON.stringify(s.notes));
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}


// ---- Saving notes to the account ----
// The browser keeps a copy so notes open instantly and work offline; the account (database) is the
// source of truth across devices. Edits are queued in `pending` and sent shortly after typing stops.

type Pending = { upsert: string[]; remove: string[] };
const pendingOf = (uid: string): Pending => read<Pending>(keys(uid).pending) ?? { upsert: [], remove: [] };
const savePending = (uid: string, p: Pending) => localStorage.setItem(keys(uid).pending, JSON.stringify(p));
const accountOn = new Set<string>(); // users whose account storage is available
const timers = new Map<string, ReturnType<typeof setTimeout>>();
const flushing = new Set<string>();

function markPending(uid: string, change: { upsert?: string; remove?: string }) {
  const p = pendingOf(uid);
  if (change.upsert && !p.upsert.includes(change.upsert)) p.upsert.push(change.upsert);
  if (change.remove) {
    p.upsert = p.upsert.filter((id) => id !== change.remove);
    if (!p.remove.includes(change.remove)) p.remove.push(change.remove);
  }
  savePending(uid, p);
  scheduleFlush(uid, 800);
}

function scheduleFlush(uid: string, ms: number) {
  if (!accountOn.has(uid)) return;
  clearTimeout(timers.get(uid));
  timers.set(uid, setTimeout(() => void flush(uid), ms));
}

const send = (method: string, body: unknown) =>
  fetch("/api/notes", { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) => {
    if (!r.ok) throw new Error(`notes ${method} ${r.status}`);
  });

async function flush(uid: string) {
  if (flushing.has(uid)) return scheduleFlush(uid, 500);
  const p = pendingOf(uid);
  if (!p.upsert.length && !p.remove.length) return update(uid, { notesSync: "saved" });
  flushing.add(uid);
  update(uid, { notesSync: "syncing" });
  const notes = get(uid).notes;
  const sent = p.upsert.map((id) => notes.find((n) => n.id === id)).filter((n): n is Note => Boolean(n));
  try {
    if (sent.length) await send("PUT", { notes: sent });
    if (p.remove.length) await send("DELETE", { ids: p.remove });
    // Keep anything edited again while we were sending.
    const now = pendingOf(uid);
    const current = get(uid).notes;
    savePending(uid, {
      upsert: now.upsert.filter((id) => {
        const was = sent.find((n) => n.id === id);
        const cur = current.find((n) => n.id === id);
        return !was || (cur && cur.updatedAt !== was.updatedAt);
      }),
      remove: now.remove.filter((id) => !p.remove.includes(id)),
    });
    const left = pendingOf(uid);
    update(uid, { notesSync: left.upsert.length || left.remove.length ? "syncing" : "saved" });
    if (left.upsert.length || left.remove.length) scheduleFlush(uid, 300);
  } catch (e) {
    console.error(e);
    update(uid, { notesSync: "error" });
    scheduleFlush(uid, 10_000);
  } finally {
    flushing.delete(uid);
  }
}

/** On first load: fetch the account's notes and merge them with this browser's copy. */
async function startSync(uid: string) {
  if (typeof window === "undefined") return;
  try {
    const r = await fetch("/api/notes", { cache: "no-store" });
    if (!r.ok) throw new Error(`notes GET ${r.status}`);
    const data = (await r.json()) as { enabled: boolean; notes: Note[] };
    if (!data.enabled) return; // no database configured: notes stay in this browser
    accountOn.add(uid);
    const k = keys(uid);
    const local = get(uid).notes;
    const server = new Map(data.notes.map((n) => [n.id, n]));
    const p = pendingOf(uid);
    let merged: Note[];
    if (!localStorage.getItem(k.synced)) {
      // First time on this browser: keep both, newest copy of each note wins, then upload what the account lacks.
      for (const n of local) {
        const s = server.get(n.id);
        if (!s || n.updatedAt > s.updatedAt) {
          server.set(n.id, n);
          if (!p.upsert.includes(n.id)) p.upsert.push(n.id);
        }
      }
      merged = [...server.values()];
      localStorage.setItem(k.synced, "1");
    } else {
      // The account is the truth; only edits not yet sent from here override it.
      for (const id of p.upsert) {
        const n = local.find((x) => x.id === id);
        if (n && (!server.get(id) || n.updatedAt >= server.get(id)!.updatedAt)) server.set(id, n);
      }
      for (const id of p.remove) server.delete(id);
      merged = [...server.values()];
    }
    savePending(uid, p);
    update(uid, { notes: merged.sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 200), notesSync: "saved" });
    scheduleFlush(uid, 0);
  } catch (e) {
    console.error(e);
    update(uid, { notesSync: "error" });
    setTimeout(() => void startSync(uid), 15_000);
  }
}

// ---- Saving the profile and progress to the account ----
type Meta = { profileAt: number; progressAt: number };
const metaOf = (uid: string): Meta => ({ profileAt: 0, progressAt: 0, ...(read<Meta>(keys(uid).meta) ?? {}) });
const profileOn = new Set<string>();
const profileTimers = new Map<string, ReturnType<typeof setTimeout>>();

function scheduleProfilePush(uid: string, ms = 800) {
  if (!profileOn.has(uid)) return;
  clearTimeout(profileTimers.get(uid));
  profileTimers.set(uid, setTimeout(() => void pushProfile(uid), ms));
}

async function pushProfile(uid: string) {
  const s = get(uid);
  const m = metaOf(uid);
  try {
    const r = await fetch("/api/profile", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ profile: s.profile, profileAt: m.profileAt, progress: s.progress, progressAt: m.progressAt }),
    });
    if (!r.ok) throw new Error(`profile PUT ${r.status}`);
  } catch (e) {
    console.error(e);
    scheduleProfilePush(uid, 10_000);
  }
}

/** On first load: take whichever copy (this browser or the account) is newer, for profile and progress separately. */
async function startProfileSync(uid: string) {
  if (typeof window === "undefined") return;
  try {
    const r = await fetch("/api/profile", { cache: "no-store" });
    if (!r.ok) throw new Error(`profile GET ${r.status}`);
    const d = (await r.json()) as { enabled: boolean; profile: Profile | null; profileAt: number; progress: Progress | null; progressAt: number };
    if (!d.enabled) return;
    profileOn.add(uid);
    const m = metaOf(uid);
    const local = get(uid);
    const patch: Partial<Omit<State, "ready">> = {};
    let push = false;
    if (d.profile && (d.profileAt > m.profileAt || !local.profile)) {
      patch.profile = normalizeProfile(d.profile);
      m.profileAt = d.profileAt;
    } else if (local.profile && (m.profileAt > d.profileAt || !d.profile)) push = true;
    if (d.progress && (d.progressAt > m.progressAt || (!local.progress.topics.length && !local.progress.quizzes.length))) {
      patch.progress = d.progress;
      m.progressAt = d.progressAt;
    } else if (m.progressAt > d.progressAt || (!d.progress && (local.progress.topics.length || local.progress.quizzes.length))) push = true;
    localStorage.setItem(keys(uid).meta, JSON.stringify(m));
    if (Object.keys(patch).length) update(uid, patch, true);
    if (push) {
      // First sync from a browser that had data before accounts stored it: give it a timestamp so it uploads.
      if (!m.profileAt && get(uid).profile) m.profileAt = Date.now();
      if (!m.progressAt) m.progressAt = Date.now();
      localStorage.setItem(keys(uid).meta, JSON.stringify(m));
      scheduleProfilePush(uid, 0);
    }
  } catch (e) {
    console.error(e);
    setTimeout(() => void startProfileSync(uid), 15_000);
  }
}

const newId = () => (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`).slice(0, 36);

export function useLearner(uid: string) {
  const getSnapshot = useCallback(() => get(uid), [uid]);
  const s = useSyncExternalStore(subscribe, getSnapshot, () => SERVER);

  const actions = useMemo(
    () => ({
      setProfile: (profile: Profile | null) => update(uid, { profile }),
      addTopic: (topic: string) => {
        const p = get(uid).progress;
        const t = topic.slice(0, 80);
        update(uid, {
          progress: {
            ...p,
            topics: [...p.topics.filter((x) => x.toLowerCase() !== t.toLowerCase()), t].slice(-50),
            log: [...(p.log ?? []), { topic: t, at: Date.now() }].slice(-200),
          },
        });
      },
      addQuiz: (topic: string, score: number, total: number) => {
        const p = get(uid).progress;
        update(uid, { progress: { ...p, quizzes: [...p.quizzes, { topic: topic.slice(0, 80), score, total, at: Date.now() }].slice(-50) } });
      },
      /** Creates an empty note and returns its id. */
      addNote: (subject = "") => {
        const note: Note = { id: newId(), title: "", subject, body: "", updatedAt: Date.now() };
        update(uid, { notes: [note, ...get(uid).notes].slice(0, 200) });
        markPending(uid, { upsert: note.id });
        return note.id;
      },
      updateNote: (id: string, patch: Partial<Omit<Note, "id">>) => {
        update(uid, { notes: get(uid).notes.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: Date.now() } : n)) });
        markPending(uid, { upsert: id });
      },
      deleteNote: (id: string) => {
        update(uid, { notes: get(uid).notes.filter((n) => n.id !== id) });
        markPending(uid, { remove: id });
      },
      /** Erases the learning history but keeps notes and settings. */
      resetProgress: () => update(uid, { progress: emptyProgress }),
      /** Erases everything for this account: this browser's copy and the notes saved in the account. */
      eraseAll: () => {
        update(uid, { profile: null, progress: emptyProgress, notes: [] });
        savePending(uid, { upsert: [], remove: [] });
        if (accountOn.has(uid)) void send("DELETE", { all: true }).catch((e) => console.error(e));
        localStorage.removeItem(keys(uid).meta);
        if (profileOn.has(uid)) {
          clearTimeout(profileTimers.get(uid));
          void fetch("/api/profile", { method: "DELETE" }).catch((e) => console.error(e));
          void fetch("/api/connectors", { method: "DELETE" }).catch((e) => console.error(e));
        }
        for (const kind of ["chats", "mun"])
          void fetch(`/api/saved/${kind}`, { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ all: true }) }).catch((e) =>
            console.error(e),
          );
      },
    }),
    [uid],
  );

  return { ...s, ...actions };
}
