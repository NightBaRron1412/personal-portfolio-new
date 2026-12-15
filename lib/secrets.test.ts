import { describe, it, expect, beforeEach, vi } from "vitest";

// a tiny window with localStorage and events, for the node test environment
function fakeWindow() {
  const store = new Map<string, string>();
  const target = new EventTarget();
  return Object.assign(target, {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    },
  });
}

describe("secrets", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubGlobal("window", fakeWindow());
    if (typeof CustomEvent === "undefined")
      vi.stubGlobal(
        "CustomEvent",
        class<T> extends Event {
          detail: T;
          constructor(type: string, init?: { detail: T }) {
            super(type);
            this.detail = init?.detail as T;
          }
        }
      );
  });

  it("counts each secret once and announces it", async () => {
    const { findSecret, foundSecrets, SECRETS } = await import("./secrets");
    const seen: unknown[] = [];
    window.addEventListener("secret:found", (e) => seen.push((e as CustomEvent).detail));
    expect(findSecret("bench")).toBe(true);
    expect(findSecret("bench")).toBe(false);
    expect(foundSecrets()).toEqual(["bench"]);
    expect(seen).toEqual([{ id: "bench", label: "Benchmark", count: 1, total: SECRETS.length }]);
  });

  it("fires secrets:complete on the last one", async () => {
    const { findSecret, SECRETS } = await import("./secrets");
    let done = 0;
    window.addEventListener("secrets:complete", () => done++);
    SECRETS.forEach((s) => findSecret(s.id));
    expect(done).toBe(1);
  });

  it("ignores junk in storage", async () => {
    window.localStorage.setItem("as:secrets", JSON.stringify(["bench", "nope", 3]));
    const { foundSecrets } = await import("./secrets");
    expect(foundSecrets()).toEqual(["bench"]);
  });

  it("keeps finds for the visit when storage throws", async () => {
    const fail = () => {
      throw new Error("blocked");
    };
    Object.assign(window.localStorage, { getItem: fail, setItem: fail, removeItem: fail });
    const { findSecret, foundSecrets, resetSecrets, SECRETS } = await import("./secrets");
    const counts: number[] = [];
    let done = 0;
    window.addEventListener("secret:found", (e) => counts.push((e as CustomEvent).detail.count));
    window.addEventListener("secrets:complete", () => done++);
    SECRETS.forEach((s) => findSecret(s.id));
    expect(counts).toEqual(SECRETS.map((_, i) => i + 1));
    expect(done).toBe(1);
    expect(findSecret("bench")).toBe(false);
    resetSecrets();
    expect(foundSecrets()).toEqual([]);
  });
});
