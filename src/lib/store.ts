"use client";
import { useSyncExternalStore } from "react";
import { emptyProgress, type Profile, type Progress } from "./profile";

const PROFILE_KEY = "ammagpt.profile";
const PROGRESS_KEY = "ammagpt.progress";

type State = { ready: boolean; profile: Profile | null; progress: Progress };
const SERVER: State = { ready: false, profile: null, progress: emptyProgress };

let state: State | undefined;
const listeners = new Set<() => void>();

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function getSnapshot(): State {
  state ??= { ready: true, profile: read<Profile>(PROFILE_KEY), progress: read<Progress>(PROGRESS_KEY) ?? emptyProgress };
  return state;
}

function update(patch: Partial<Omit<State, "ready">>) {
  state = { ...getSnapshot(), ...patch };
  if (state.profile) localStorage.setItem(PROFILE_KEY, JSON.stringify(state.profile));
  else localStorage.removeItem(PROFILE_KEY);
  localStorage.setItem(PROGRESS_KEY, JSON.stringify(state.progress));
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

const setProfile = (profile: Profile | null) => update({ profile });

const addTopic = (topic: string) => {
  const p = getSnapshot().progress;
  const t = topic.slice(0, 80);
  update({ progress: { ...p, topics: [...p.topics.filter((x) => x.toLowerCase() !== t.toLowerCase()), t].slice(-50) } });
};

const addQuiz = (topic: string, score: number, total: number) => {
  const p = getSnapshot().progress;
  update({ progress: { ...p, quizzes: [...p.quizzes, { topic: topic.slice(0, 80), score, total }].slice(-50) } });
};

const reset = () => update({ profile: null, progress: emptyProgress });

/** Profile + learning history, kept only in this browser. */
export function useLearner() {
  const s = useSyncExternalStore(subscribe, getSnapshot, () => SERVER);
  return { ...s, setProfile, addTopic, addQuiz, reset };
}
