"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { recordPage } from "./journey";

/** Notes each public page the visitor opens (see ./journey.ts). Renders nothing. */
export function JourneyTracker() {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname) recordPage(pathname);
  }, [pathname]);
  return null;
}
