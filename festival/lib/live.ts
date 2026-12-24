"use client";
import { useCallback, useState, useEffect, useRef } from "react";
import { createClient } from "@supabase/supabase-js";
import type { Guest, Admin, Screen, Pulse } from "./model";

export async function post(body: object) {
  const response = await fetch("/api/live", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(11000),
  }).catch(() => null);
  if (!response?.ok)
    throw new Error(
      (await response?.json().catch(() => null))?.error ||
        "연결을 확인한 후 다시 시도해 주세요.",
    );
}
type Views = { guest: Guest; admin: Admin; screen: Screen };
export function useLive<V extends keyof Views>(view: V) {
  const [value, setValue] = useState<Views[V] & { local: boolean }>();
  const [error, setError] = useState("");
  const [login, setLogin] = useState(false);
  const [pulse, setPulse] = useState<Pulse>();
  const [stream, setStream] = useState(false);
  const last = useRef("");
  const seq = useRef(0),
    applied = useRef(0);
  const refresh = useCallback(async () => {
    const ticket = ++seq.current;
    const start = performance.now();
    try {
      const res = await fetch("/api/live?view=" + view, {
        cache: "no-store",
        signal: AbortSignal.timeout(9500),
      });
      const data = await res.json();
      if (ticket < applied.current) return;
      applied.current = ticket;
      if (res.status === 401) {
        setLogin(true);
        setValue(undefined);
        setError("");
        return;
      }
      if (!res.ok) throw new Error(data.error);
      if (data.pulse && (data.local || !stream)) {
        if (last.current && last.current !== data.pulse.stamp)
          setPulse(data.pulse);
        last.current = data.pulse.stamp;
      }
      if (data.film) data.received = (start + performance.now()) / 2;
      setValue(data);
      setLogin(false);
      setError("");
    } catch (e) {
      if (ticket === seq.current)
        setError(
          e instanceof Error && /[가-힣]/.test(e.message)
            ? e.message
            : "다시 연결하고 있어요.",
        );
    }
  }, [view, stream]);
  const refreshRef = useRef(refresh);
  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);
  const local = value?.local;
  useEffect(() => {
    if (login) return;
    let stop = false,
      timer: ReturnType<typeof setTimeout>;
    async function loop() {
      await refresh();
      if (!stop)
        timer = setTimeout(
          loop,
          local
            ? view === "guest"
              ? 2500
              : 850
            : stream
              ? view === "guest"
                ? 60000
                : 10000
              : view === "guest"
                ? 15000
                : 2200,
        );
    }
    void loop();
    const wake = () => {
      if (!document.hidden) void refresh();
    };
    window.addEventListener("online", wake);
    document.addEventListener("visibilitychange", wake);
    return () => {
      stop = true;
      clearTimeout(timer);
      window.removeEventListener("online", wake);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [local, stream, refresh, view, login]);
  useEffect(() => {
    if (local !== false || login) return;
    const client = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      },
    );
    const topics = {
      guest: ["stage"],
      admin: ["stage", "inbox", "wall"],
      screen: ["stage", "wall", "reaction"],
    }[view];
    let timer: ReturnType<typeof setTimeout> | undefined,
      closed = false;
    const channel = client
      .channel("namu-live-" + view)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "nx_pulse",
          filter: "topic=in.(" + topics.join(",") + ")",
        },
        (event) => {
          if (event.new.topic === "reaction") {
            setPulse(event.new as Pulse);
            return;
          }
          if (!timer)
            timer = setTimeout(
              () => {
                timer = undefined;
                void refreshRef.current();
              },
              view === "admin" ? 400 : 150,
            );
        },
      )
      .subscribe((status) => {
        if (!closed) setStream(status === "SUBSCRIBED");
      });
    return () => {
      closed = true;
      clearTimeout(timer);
      void client.removeChannel(channel);
    };
  }, [local, login, view]);
  return { value, error, login, pulse, refresh, stream };
}
