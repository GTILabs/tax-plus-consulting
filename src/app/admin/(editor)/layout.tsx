import { IdleLogout } from "@/components/admin/IdleLogout";
import { IDLE_MINUTES, requireAdmin } from "@/modules/admin/session";

/** Full-screen editors: no side menu. */
export default async function EditorLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin("pages");
  return (
    <>
      {children}
      <IdleLogout minutes={IDLE_MINUTES} />
    </>
  );
}
