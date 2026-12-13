import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Loader2, Music2, PlayCircle } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import Footer from "@/components/Footer";
import { usePageTracking } from "@/hooks/usePageTracking";
import { useSEO } from "@/hooks/useSEO";
import {
  REPERTOIRE_CATEGORIES,
  fetchRepertoire,
  useContentList,
  type RepertoireItem,
} from "@/lib/showcaseStorage";

function RepertoireRow({ item, index }: { item: RepertoireItem; index: number }) {
  return (
    <li className="flex items-start gap-4 py-4">
      <span className="w-6 shrink-0 text-right text-sm text-muted-foreground tabular-nums pt-0.5">{index + 1}.</span>
      <div className="flex-1 min-w-0">
        <p className="font-medium text-foreground leading-snug">
          {item.title}
          {item.artist && <span className="font-normal text-muted-foreground"> · {item.artist}</span>}
        </p>
        {item.description && <p className="text-sm text-foreground/70 mt-1 leading-relaxed whitespace-pre-line">{item.description}</p>}
      </div>
      {item.link && (
        <a
          href={item.link}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:text-accent transition-colors"
          aria-label={`Listen to ${item.title}`}
        >
          <PlayCircle className="w-5 h-5" />
          <span className="hidden sm:inline">Listen</span>
        </a>
      )}
    </li>
  );
}

function PlainList({ pieces }: { pieces: RepertoireItem[] }) {
  return (
    <ol className="divide-y divide-border border-t border-border">
      {pieces.map((item, idx) => (
        <RepertoireRow key={idx} item={item} index={idx} />
      ))}
    </ol>
  );
}

/** Pieces of one category; grouped into expandable subtopics when they have one. */
function PieceList({ pieces }: { pieces: RepertoireItem[] }) {
  const groups: { name: string; pieces: RepertoireItem[] }[] = [];
  for (const piece of pieces) {
    const name = piece.subcategory?.trim() || "";
    let group = groups.find((g) => g.name === name);
    if (!group) groups.push((group = { name, pieces: [] }));
    group.pieces.push(piece);
  }
  if (groups.every((g) => !g.name)) return <PlainList pieces={pieces} />;

  const loose = groups.find((g) => !g.name);
  return (
    <div className="space-y-3">
      {loose && <PlainList pieces={loose.pieces} />}
      <Accordion type="multiple" className="space-y-2">
        {groups
          .filter((g) => g.name)
          .map((g) => (
            <AccordionItem key={g.name} value={g.name} className="border border-border rounded-md bg-background px-4">
              <AccordionTrigger className="hover:no-underline py-3.5 text-left">
                <span className="flex items-baseline gap-3">
                  <span className="font-semibold text-foreground">{g.name}</span>
                  <span className="text-xs font-normal text-muted-foreground">
                    {g.pieces.length} {g.pieces.length === 1 ? "piece" : "pieces"}
                  </span>
                </span>
              </AccordionTrigger>
              <AccordionContent>
                <PlainList pieces={g.pieces} />
              </AccordionContent>
            </AccordionItem>
          ))}
      </Accordion>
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

  // Known categories first, in a fixed order, then any others typed in the admin.
  const categories = useMemo(() => {
    const extra = [...new Set((items ?? []).map((i) => i.category).filter(Boolean))].filter(
      (c) => !(REPERTOIRE_CATEGORIES as readonly string[]).includes(c),
    );
    return [...REPERTOIRE_CATEGORIES, ...extra];
  }, [items]);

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

            {items === null ? (
              <div className="flex items-center justify-center py-16 text-muted-foreground">
                <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading repertoire…
              </div>
            ) : (
              <Accordion type="multiple" className="max-w-3xl mx-auto space-y-3">
                {categories.map((category) => {
                  const pieces = items.filter((i) => i.category === category);
                  return (
                    <AccordionItem
                      key={category}
                      value={category}
                      className="bg-card border border-border rounded-lg shadow-sm px-5"
                    >
                      <AccordionTrigger className="hover:no-underline py-5">
                        <span className="flex items-center gap-3 text-left">
                          <Music2 className="w-5 h-5 text-accent shrink-0" />
                          <span className="font-heading text-lg md:text-xl font-semibold text-foreground">{category}</span>
                          <span className="text-sm font-normal text-muted-foreground">
                            {pieces.length === 0 ? "coming soon" : `${pieces.length} ${pieces.length === 1 ? "piece" : "pieces"}`}
                          </span>
                        </span>
                      </AccordionTrigger>
                      <AccordionContent>
                        {pieces.length === 0 ? (
                          <p className="text-muted-foreground py-2">Pieces in this category are coming soon.</p>
                        ) : (
                          <PieceList pieces={pieces} />
                        )}
                      </AccordionContent>
                    </AccordionItem>
                  );
                })}
              </Accordion>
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
