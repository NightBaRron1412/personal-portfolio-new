/**
 * The site's secrets: each easter egg reports itself here once found. The
 * count survives reloads (localStorage), every new find fires `secret:found`,
 * and the last one fires `secrets:complete`.
 */
export const SECRETS = [
  { id: "sharingan", label: "Sharingan", hint: "Look someone in the eye with the X-ray." },
  { id: "tsukuyomi", label: "Tsukuyomi", hint: "Hold their gaze. Don't blink." },
  { id: "fullbody", label: "Full-body scan", hint: "Two quick clicks on the portrait." },
  { id: "shell", label: "Shell access", hint: "Every driver engineer lives in one." },
  { id: "bench", label: "Benchmark", hint: "Put your own GPU to work." },
  { id: "hang", label: "GPU hang", hint: "Make the ring time out." },
  { id: "panic", label: "Kernel panic", hint: "The command nobody should run." },
  { id: "console", label: "DevTools", hint: "Read the console." },
] as const;

export type SecretId = (typeof SECRETS)[number]["id"];
export type SecretFound = { id: SecretId; label: string; count: number; total: number };

const KEY = "as:secrets";
const IDS = new Set<string>(SECRETS.map((s) => s.id));
// finds from this visit, kept even when storage is blocked or full
const memory = new Set<SecretId>();

function stored(): SecretId[] {
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(raw)
      ? (raw.filter((x) => typeof x === "string" && IDS.has(x)) as SecretId[])
      : [];
  } catch {
    return [];
  }
}

export function foundSecrets(): SecretId[] {
  if (typeof window === "undefined") return [];
  const list = stored();
  memory.forEach((id) => {
    if (!list.includes(id)) list.push(id);
  });
  return list;
}

/** Record a find. Returns true the first time, false if it was already found. */
export function findSecret(id: SecretId): boolean {
  if (typeof window === "undefined") return false;
  const found = foundSecrets();
  if (found.includes(id)) return false;
  found.push(id);
  memory.add(id);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(found));
  } catch {
    // private mode: the find still counts for this visit
  }
  const s = SECRETS.find((x) => x.id === id)!;
  const detail: SecretFound = { id, label: s.label, count: found.length, total: SECRETS.length };
  window.dispatchEvent(new CustomEvent<SecretFound>("secret:found", { detail }));
  if (found.length === SECRETS.length) window.dispatchEvent(new CustomEvent("secrets:complete"));
  return true;
}

export function resetSecrets() {
  memory.clear();
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // nothing stored
  }
  window.dispatchEvent(new CustomEvent("secrets:reset"));
}
