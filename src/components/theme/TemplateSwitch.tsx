"use client";

import { usePathname } from "next/navigation";
import { pickTemplate, type Matcher } from "@/modules/theme/match";

/** Shows the header or footer that applies to the current page. Rendered here because a layout doesn't know the path. */
export function TemplateSwitch({ matchers, templates, base }: { matchers: Matcher[]; templates: React.ReactNode[]; base: React.ReactNode }) {
  const i = pickTemplate(matchers, usePathname());
  return i < 0 ? base : templates[i];
}
