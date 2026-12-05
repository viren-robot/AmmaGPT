"use client";
import { useCallback, useMemo, useSyncExternalStore } from "react";
import { emptyProgress, normalizeProfile, type Note, type Profile, type Progress } from "./profile";

type State = { ready: boolean; profile: Profile | null; progress: Progress; notes: Note[] };
const SERVER: State = { ready: false, profile: null, progress: emptyProgress, notes: [] };

// One profile, history and notebook per signed-in user, kept in this browser.
const cache = new Map<string, State>();
const listeners = new Set<() => void>();
const keys = (uid: string) => ({
  profile: `ammagpt.${uid}.profile`,
  progress: `ammagpt.${uid}.progress`,
  notes: `ammagpt.${uid}.notes`,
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
    };
    cache.set(uid, s);
  }
  return s;
}

function update(uid: string, patch: Partial<Omit<State, "ready">>) {
  const s = { ...get(uid), ...patch };
  cache.set(uid, s);
  const k = keys(uid);
  if ("profile" in patch) {
    if (s.profile) localStorage.setItem(k.profile, JSON.stringify(s.profile));
    else localStorage.removeItem(k.profile);
  }
  if ("progress" in patch) localStorage.setItem(k.progress, JSON.stringify(s.progress));
  if ("notes" in patch) localStorage.setItem(k.notes, JSON.stringify(s.notes));
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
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
        update(uid, { progress: { ...p, topics: [...p.topics.filter((x) => x.toLowerCase() !== t.toLowerCase()), t].slice(-50) } });
      },
      addQuiz: (topic: string, score: number, total: number) => {
        const p = get(uid).progress;
        update(uid, { progress: { ...p, quizzes: [...p.quizzes, { topic: topic.slice(0, 80), score, total }].slice(-50) } });
      },
      /** Creates an empty note and returns its id. */
      addNote: (subject = "") => {
        const note: Note = { id: newId(), title: "", subject, body: "", updatedAt: Date.now() };
        update(uid, { notes: [note, ...get(uid).notes].slice(0, 200) });
        return note.id;
      },
      updateNote: (id: string, patch: Partial<Omit<Note, "id">>) =>
        update(uid, { notes: get(uid).notes.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: Date.now() } : n)) }),
      deleteNote: (id: string) => update(uid, { notes: get(uid).notes.filter((n) => n.id !== id) }),
      /** Erases the learning history but keeps notes and settings. */
      resetProgress: () => update(uid, { progress: emptyProgress }),
      /** Erases everything for this account in this browser. */
      eraseAll: () => update(uid, { profile: null, progress: emptyProgress, notes: [] }),
    }),
    [uid],
  );

  return { ...s, ...actions };
}
