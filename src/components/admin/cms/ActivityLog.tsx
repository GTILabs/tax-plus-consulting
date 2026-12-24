import type { Activity } from "@/modules/cms/activity";
import type { Field } from "@/modules/cms/fields";

const timeFmt = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });

const LABELS: Record<Activity["action"], string> = {
  created: "Dibuat",
  created_published: "Dibuat dan diterbitkan",
  updated: "Diedit",
  published: "Diterbitkan",
  unpublished: "Dijadikan draf",
};

/** "Riwayat aktivitas" of an entry: the last edit at a glance, the rest when opened. */
export function ActivityLog({ items, fields }: { items: Activity[]; fields: readonly Field[] }) {
  const labelOf = (name: string) => fields.find((f) => f.name === name)?.label ?? name;
  const last = items[0];
  return (
    <details className="adm-card adm-log">
      <summary>
        <b>Riwayat aktivitas</b>
        <span className="adm-muted">
          {last ? `${LABELS[last.action]} ${timeFmt.format(last.createdAt)}${last.by ? ` oleh ${last.by}` : ""}` : "Belum ada aktivitas tercatat"}
        </span>
        {last && <span className="more">Lihat semua</span>}
      </summary>
      {last && (
        <ol>
          {items.map((item) => (
            <li key={item.id}>
              <b>{LABELS[item.action]}</b>
              {item.by && ` oleh ${item.by}`} <span className="adm-muted">&middot; {timeFmt.format(item.createdAt)}</span>
              {!!item.fields?.length && <small>Yang diubah: {item.fields.map(labelOf).join(", ")}</small>}
            </li>
          ))}
        </ol>
      )}
    </details>
  );
}
