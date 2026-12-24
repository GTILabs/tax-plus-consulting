import { Icon, SolidStar } from "@/components/ui/icons";
import { getSite } from "@/modules/content/data";

/** "10+" with the plus in yellow. */
function StatValue({ value }: { value: string }) {
  return value.endsWith("+") ? (
    <span className="st-num">
      {value.slice(0, -1)}
      <i>+</i>
    </span>
  ) : (
    value
  );
}

/** Years, clients and Google rating; overlaps the hero above it. */
export async function StatsRow() {
  const site = await getSite();
  return (
    <div className="in">
      <div className="stats">
        <div className="stat">
          <span className="st-ic">
            <Icon name="calendar" size={18} />
          </span>
          <b>
            <StatValue value={site.stats.years} />
          </b>
          <span className="st-lbl">tahun pengalaman pimpinan</span>
        </div>
        <div className="stat">
          <span className="st-ic">
            <Icon name="team" size={18} />
          </span>
          <b>
            <StatValue value={site.stats.clients} />
          </b>
          <span className="st-lbl">klien dilayani</span>
        </div>
        <div className="stat">
          <span className="st-ic">
            <Icon name="star" size={18} />
          </span>
          <b>
            {site.rating.score}
            <span className="st-stars" aria-label="5 dari 5 bintang">
              {[1, 2, 3, 4, 5].map((n) => (
                <SolidStar key={n} />
              ))}
            </span>
          </b>
          <span className="st-lbl">rating Google dari {site.rating.count} ulasan</span>
        </div>
      </div>
    </div>
  );
}
