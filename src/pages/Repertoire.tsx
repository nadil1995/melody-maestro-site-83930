import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, Loader2, Music2, PlayCircle } from "lucide-react";
import Footer from "@/components/Footer";
import { usePageTracking } from "@/hooks/usePageTracking";
import { useSEO } from "@/hooks/useSEO";
import {
  REPERTOIRE_CATEGORIES,
  fetchRepertoire,
  useContentList,
  youTubeId,
  type RepertoireItem,
} from "@/lib/showcaseStorage";

const ALL = "All";

function RepertoireCard({ item }: { item: RepertoireItem }) {
  const ytId = item.link ? youTubeId(item.link) : null;
  const image = item.image || (ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : "");

  return (
    <div className="bg-card rounded-lg border border-border shadow-sm hover:shadow-md transition-shadow overflow-hidden flex flex-col">
      {image && (
        <a
          href={item.link || undefined}
          target="_blank"
          rel="noopener noreferrer"
          className="relative block aspect-video bg-muted overflow-hidden group"
          aria-label={item.link ? `Listen to ${item.title}` : undefined}
        >
          <img
            src={image}
            alt={item.title}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = "none";
            }}
          />
          {item.link && (
            <span className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/30 transition-colors">
              <PlayCircle className="w-14 h-14 text-white drop-shadow-lg opacity-90" />
            </span>
          )}
        </a>
      )}
      <div className="p-5 flex flex-col flex-1">
        <span className="text-xs font-medium uppercase tracking-wide text-accent mb-2">{item.category}</span>
        <h3 className="font-heading text-lg font-semibold text-foreground leading-snug">{item.title}</h3>
        {item.artist && <p className="text-sm text-muted-foreground mt-1">{item.artist}</p>}
        {item.description && <p className="text-sm text-foreground/75 mt-3 leading-relaxed">{item.description}</p>}
        {item.link && (
          <a
            href={item.link}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-primary hover:text-accent transition-colors font-medium text-sm mt-auto pt-4"
          >
            Listen <ExternalLink className="w-4 h-4" />
          </a>
        )}
      </div>
    </div>
  );
}

const Repertoire = () => {
  usePageTracking("Repertoire");
  useSEO({
    title: "Repertoire | Western, Indian Classical, Sri Lankan & Bollywood Flute | Lflauto",
    description:
      "Flute and bansuri repertoire performed by Lashikala Hettiarachchi: Western classical, Indian classical, Sri Lankan pop, Western pop and Bollywood songs.",
    path: "/repertoire",
  });

  const items = useContentList(fetchRepertoire);
  const [active, setActive] = useState<string>(ALL);

  // Known categories first, in a fixed order, then any others typed in the admin.
  const categories = useMemo(() => {
    const extra = [...new Set((items ?? []).map((i) => i.category).filter(Boolean))].filter(
      (c) => !(REPERTOIRE_CATEGORIES as readonly string[]).includes(c),
    );
    return [...REPERTOIRE_CATEGORIES, ...extra];
  }, [items]);

  const count = (c: string) => (items ?? []).filter((i) => i.category === c).length;
  const shown = (items ?? []).filter((i) => active === ALL || i.category === active);
  const groups = active === ALL ? categories.filter((c) => count(c) > 0) : [active];

  return (
    <div className="min-h-screen pt-16 bg-background">
      <section className="py-24">
        <div className="container mx-auto px-4">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-12">
              <h1 className="font-heading text-4xl md:text-5xl font-bold text-foreground mb-4">Repertoire</h1>
              <div className="w-24 h-1 bg-gradient-to-r from-primary to-accent mx-auto mb-6" />
              <p className="text-lg text-foreground/70 max-w-2xl mx-auto">
                From Bach to Bollywood: music I perform and teach on Western concert flute and Indian bansuri
              </p>
            </div>

            {/* Category filter */}
            <div className="flex flex-wrap justify-center gap-2 mb-12" role="tablist" aria-label="Repertoire categories">
              {[ALL, ...categories].map((c) => {
                const n = c === ALL ? items?.length ?? 0 : count(c);
                return (
                  <button
                    key={c}
                    role="tab"
                    aria-selected={active === c}
                    onClick={() => setActive(c)}
                    className={`px-4 py-2 rounded-full text-sm font-medium border transition-colors ${
                      active === c
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-card text-foreground/70 border-border hover:border-primary/50 hover:text-foreground"
                    }`}
                  >
                    {c}
                    {items && n > 0 && <span className="ml-1.5 opacity-70">{n}</span>}
                  </button>
                );
              })}
            </div>

            {items === null ? (
              <div className="flex items-center justify-center py-16 text-muted-foreground">
                <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading repertoire…
              </div>
            ) : shown.length === 0 ? (
              <div className="bg-card p-10 rounded-lg border border-border text-center">
                <Music2 className="w-8 h-8 text-accent mx-auto mb-3" />
                <p className="text-muted-foreground">
                  {active === ALL ? "The repertoire list is coming soon." : `${active} pieces are coming soon.`}
                </p>
              </div>
            ) : (
              <div className="space-y-14">
                {groups.map((group) => (
                  <div key={group}>
                    {active === ALL && (
                      <h2 className="font-heading text-2xl md:text-3xl font-bold text-foreground mb-6">{group}</h2>
                    )}
                    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                      {shown
                        .filter((i) => i.category === group)
                        .map((item, idx) => (
                          <RepertoireCard key={`${group}-${idx}`} item={item} />
                        ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="text-center mt-16">
              <p className="text-foreground/70 mb-4">Would you like to learn one of these pieces, or book it for your event?</p>
              <Link
                to="/contact"
                className="inline-flex items-center justify-center rounded-md bg-primary px-6 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
              >
                Get in touch
              </Link>
            </div>
          </div>
        </div>
      </section>
      <Footer />
    </div>
  );
};

export default Repertoire;
