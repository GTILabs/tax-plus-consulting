"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";

type Failure = { ok: false; error: string; fieldErrors?: Record<string, string> };
type Result<D> = ({ ok: true; doc?: D } & Record<string, unknown>) | Failure;
export type DraftApi<D, R extends Result<D> = Result<D>> = { save: (id: string, doc: D) => Promise<R>; publish: (id: string, doc: D) => Promise<R>; discard: (id: string) => Promise<R> };
export type Message = { kind: "ok" | "err"; text: string };

const SAVE_DELAY = 700;
const UNDO_STEPS = 50;

/**
 * A document that is kept as a draft shortly after each change, until it is published.
 * `onStored` runs when the server has something new to show.
 */
export function useDraft<D, R extends Result<D>>({ id, initial, hasDraft, api, onStored }: { id: string; initial: D; hasDraft: boolean; api: DraftApi<D, R>; onStored: () => void }) {
  const [doc, setDoc] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<"saved" | "dirty" | "saving" | "error">("saved");
  const [message, setMessage] = useState<Message | null>(null);
  const [pendingDraft, setPendingDraft] = useState(hasDraft);
  const [past, setPast] = useState<D[]>([]);
  const [busy, start] = useTransition();

  /* One save at a time, so an older one can't land last. */
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const latest = useRef(doc);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** Changes made in one go (typing a sentence) are one undo step. */
  const burst = useRef(false);

  const save = useCallback(
    (next: D) => {
      queue.current = queue.current.then(async () => {
        if (latest.current !== next) return;
        setStatus("saving");
        try {
          const r = await api.save(id, next);
          if (latest.current !== next) return;
          setErrors(r.ok ? {} : ((r as Failure).fieldErrors ?? {}));
          setStatus(r.ok ? "saved" : "error");
          if (!r.ok) setMessage({ kind: "err", text: (r as Failure).error });
          else {
            setPendingDraft(true);
            onStored();
          }
        } catch {
          setStatus("error");
          setMessage({ kind: "err", text: "Draf belum tersimpan. Periksa koneksi internet, lalu ubah sekali lagi." });
        }
      });
    },
    [api, id, onStored],
  );

  const put = useCallback(
    (next: D) => {
      latest.current = next;
      setDoc(next);
      setStatus("dirty");
      setMessage(null);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        burst.current = false;
        save(next);
      }, SAVE_DELAY);
    },
    [save],
  );
  const change = useCallback(
    (update: (d: D) => D) => {
      const before = latest.current;
      const next = update(before);
      if (next === before) return;
      if (!burst.current) setPast((p) => [...p.slice(1 - UNDO_STEPS), before]);
      burst.current = true;
      put(next);
    },
    [put],
  );
  const undo = () => {
    const before = past.at(-1);
    if (before === undefined) return;
    setPast(past.slice(0, -1));
    burst.current = false;
    put(before);
  };

  useEffect(() => {
    if (status === "saved") return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [status]);

  const publish = (done: (r: R) => void) =>
    start(async () => {
      clearTimeout(timer.current);
      burst.current = false;
      const sent = latest.current;
      await queue.current;
      const r = await api.publish(id, sent);
      setErrors(r.ok ? {} : ((r as Failure).fieldErrors ?? {}));
      setMessage(r.ok ? { kind: "ok", text: "Terbit dan tampil di situs." } : { kind: "err", text: (r as Failure).error });
      if (r.ok) {
        // Something typed while publishing is a new draft.
        if (latest.current === sent) {
          setStatus("saved");
          setPendingDraft(false);
        }
        onStored();
      } else if (!(r as Failure).fieldErrors) save(sent); // Publishing replaced the pending save; keep the changes as a draft anyway.
      done(r);
    });
  const discard = (done: () => void) =>
    start(async () => {
      clearTimeout(timer.current);
      burst.current = false;
      await queue.current;
      const r = await api.discard(id);
      done();
      if (!r.ok) return setMessage({ kind: "err", text: (r as Failure).error });
      const live = (r as { doc: D }).doc;
      setPast((p) => [...p.slice(1 - UNDO_STEPS), latest.current]);
      latest.current = live;
      setDoc(live);
      setErrors({});
      setStatus("saved");
      setPendingDraft(false);
      setMessage({ kind: "ok", text: "Perubahan yang belum terbit sudah dibuang." });
      onStored();
    });

  return { doc, change, errors, status, message, setMessage, pendingDraft, busy, publish, discard, undo: past.length ? undo : undefined };
}
