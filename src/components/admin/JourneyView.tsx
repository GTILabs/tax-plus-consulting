import { journeySource } from "@/modules/journey/source";
import type { Journey } from "@/modules/journey/types";

const timeFmt = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });

/** "Perjalanan pengunjung": where a lead came from and the pages they opened before sending the form. */
export function JourneyView({ journey }: { journey: Journey | null }) {
  if (!journey) {
    return (
      <p className="adm-muted">
        Tidak tercatat. Permintaan ini dikirim sebelum fitur ini ada, atau browser pengunjung memblokir penyimpanan lokal.
      </p>
    );
  }
  return (
    <>
      <dl className="adm-dl">
        <div>
          <dt>Sumber</dt>
          <dd>{journeySource(journey)}</dd>
        </div>
        {journey.referrer && (
          <div>
            <dt>Dari situs</dt>
            <dd>{journey.referrer}</dd>
          </div>
        )}
        <div>
          <dt>Halaman pertama</dt>
          <dd>
            <a href={journey.landing} target="_blank" rel="noopener noreferrer">
              {journey.landing}
            </a>
          </dd>
        </div>
        <div>
          <dt>Kunjungan pertama</dt>
          <dd>{timeFmt.format(new Date(journey.startedAt))}</dd>
        </div>
      </dl>
      <h3 style={{ margin: "18px 0 8px", fontSize: 15 }}>Halaman yang dibuka ({journey.pages.length})</h3>
      <ol className="adm-journey">
        {journey.pages.map((p, i) => (
          <li key={`${p.path}-${i}`}>
            <a href={p.path} target="_blank" rel="noopener noreferrer">
              {p.path}
            </a>
            <span className="adm-muted">{timeFmt.format(new Date(p.at))}</span>
          </li>
        ))}
      </ol>
    </>
  );
}
