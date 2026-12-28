"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { useSession } from "@/components/auth/session-provider";
import { screenOf } from "@/lib/access";
import { logScreen, touchAccess } from "@/lib/access-log";

/** Dentro do LockGate: só conta a tela que a pessoa realmente viu (app desbloqueado). */
export function AccessTracker() {
  const user = useSession().session?.user.id;
  const screen = screenOf(usePathname() ?? "");

  useEffect(() => {
    if (!user || !screen) return;
    if (document.visibilityState === "visible") logScreen(user, screen);
    const onVisibility = () => (document.visibilityState === "visible" ? logScreen(user, screen) : touchAccess());
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [user, screen]);

  return null;
}
