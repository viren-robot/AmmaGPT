"use client";
import { useCallback, useMemo, useSyncExternalStore } from "react";
import { emptyProgress, type Profile, type Progress } from "./profile";

type State = { ready: boolean; profile: Profile | null; progress: Progress };
const SERVER: State = { ready: false, profile: null, progress: emptyProgress };

// One profile + history per signed-in user, kept only in this browser.
const cache = new Map<string, State>();
const listeners = new Set<() => void>();
const keys = (uid: string) => ({ profile: `ammagpt.${uid}.profile`, progress: `ammagpt.${uid}.progress` });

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
    s = { ready: true, profile: read<Profile>(k.profile), progress: read<Progress>(k.progress) ?? emptyProgress };
    cache.set(uid, s);
  }
  return s;
}

function update(uid: string, patch: Partial<Omit<State, "ready">>) {
  const s = { ...get(uid), ...patch };
  cache.set(uid, s);
  const k = keys(uid);
  if (s.profile) localStorage.setItem(k.profile, JSON.stringify(s.profile));
  else localStorage.removeItem(k.profile);
  localStorage.setItem(k.progress, JSON.stringify(s.progress));
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function useLearner(uid: string | null | undefined) {
  const getSnapshot = useCallback(() => (uid ? get(uid) : SERVER), [uid]);
  const s = useSyncExternalStore(subscribe, getSnapshot, () => SERVER);

  const actions = useMemo(() => {
    const u = uid ?? "";
    return {
      setProfile: (profile: Profile | null) => u && update(u, { profile }),
      addTopic: (topic: string) => {
        if (!u) return;
        const p = get(u).progress;
        const t = topic.slice(0, 80);
        update(u, { progress: { ...p, topics: [...p.topics.filter((x) => x.toLowerCase() !== t.toLowerCase()), t].slice(-50) } });
      },
      addQuiz: (topic: string, score: number, total: number) => {
        if (!u) return;
        const p = get(u).progress;
        update(u, { progress: { ...p, quizzes: [...p.quizzes, { topic: topic.slice(0, 80), score, total }].slice(-50) } });
      },
      reset: () => u && update(u, { profile: null, progress: emptyProgress }),
    };
  }, [uid]);

  return { ...s, ...actions };
}
