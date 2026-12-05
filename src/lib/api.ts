/** POSTs JSON and returns the parsed response, throwing the server's friendly error message on failure. */
export async function postJSON<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || res.statusText);
  return res.json() as Promise<T>;
}

/** A request to build a quiz or flashcards from one of the learner's notes. */
export type Seed = { key: number; topic: string; source: string };
