import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, Star } from "lucide-react";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePageTracking } from "@/hooks/usePageTracking";
import { useSEO } from "@/hooks/useSEO";
import { submitTestimonial } from "@/lib/contentApi";

const MAX_REVIEW = 1500;

/**
 * Public form behind the share link (/share-testimonial). Not in the nav.
 * Submissions go to the site API, which publishes them to the Testimonials
 * page straight away; the admin can edit, hide or delete them later.
 */
const ShareTestimonial = () => {
  usePageTracking("Share Testimonial");
  useSEO({
    title: "Share Your Testimonial | Lflauto",
    description: "Tell others about your flute or bansuri lessons with Lashikala Hettiarachchi.",
    path: "/share-testimonial",
  });

  const navigate = useNavigate();
  const openedAt = useRef(Date.now());
  const [name, setName] = useState("");
  const [detail, setDetail] = useState("");
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [review, setReview] = useState("");
  const [website, setWebsite] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!name.trim()) return setError("Please enter your name.");
    if (!rating) return setError("Please choose a star rating.");
    if (review.trim().length < 10) return setError("Please write a few words about your lessons.");
    setSending(true);
    try {
      await submitTestimonial({ name, detail, rating, review, website, elapsedMs: Date.now() - openedAt.current });
      navigate("/testimonials?thanks=1");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      setSending(false);
    }
  };

  const shown = hover || rating;

  return (
    <div className="min-h-screen pt-16 bg-background">
      <section className="py-24">
        <div className="container mx-auto px-4">
          <div className="max-w-xl mx-auto">
            <div className="text-center mb-10">
              <h1 className="font-heading text-4xl md:text-5xl font-bold text-foreground mb-4">Share Your Testimonial</h1>
              <div className="w-24 h-1 bg-gradient-to-r from-primary to-accent mx-auto mb-6" />
              <p className="text-lg text-foreground/70">
                Thank you for learning with me! A few words about your lessons help others start their own flute journey.
              </p>
            </div>

            <form onSubmit={submit} className="bg-card border border-border rounded-lg shadow-sm p-6 md:p-8 space-y-5" noValidate>
              <div className="space-y-1.5">
                <label htmlFor="t-name" className="text-sm font-medium text-foreground">Your name</label>
                <Input id="t-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} autoComplete="name" />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="t-detail" className="text-sm font-medium text-foreground">
                  About you <span className="font-normal text-muted-foreground">(optional)</span>
                </label>
                <Input
                  id="t-detail"
                  value={detail}
                  maxLength={80}
                  placeholder="e.g. Online bansuri student, Canada"
                  onChange={(e) => setDetail(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <span id="t-rating" className="text-sm font-medium text-foreground block">Your rating</span>
                <div className="flex gap-1" role="radiogroup" aria-labelledby="t-rating" onMouseLeave={() => setHover(0)}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={rating === n}
                      aria-label={`${n} star${n > 1 ? "s" : ""}`}
                      onClick={() => setRating(n)}
                      onMouseEnter={() => setHover(n)}
                      className="p-1 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <Star className={`w-8 h-8 transition-colors ${n <= shown ? "fill-primary text-primary" : "text-muted-foreground/40"}`} />
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="t-review" className="text-sm font-medium text-foreground">Your testimonial</label>
                <textarea
                  id="t-review"
                  rows={6}
                  maxLength={MAX_REVIEW}
                  value={review}
                  onChange={(e) => setReview(e.target.value)}
                  placeholder="What has learning with Lashikala been like?"
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                />
                <p className="text-xs text-muted-foreground text-right">{review.length}/{MAX_REVIEW}</p>
              </div>

              {/* Honeypot: hidden from people, filled in by bots. */}
              <div className="absolute -left-[9999px] w-px h-px overflow-hidden" aria-hidden="true">
                <label htmlFor="t-website">Website</label>
                <input id="t-website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
              </div>

              {error && <p className="text-sm text-destructive" role="alert">{error}</p>}

              <Button type="submit" size="lg" className="w-full" disabled={sending}>
                {sending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Submit testimonial
              </Button>
              <p className="text-xs text-muted-foreground text-center">
                Your name, rating and testimonial will be shown on this website.
              </p>
            </form>
          </div>
        </div>
      </section>
      <Footer />
    </div>
  );
};

export default ShareTestimonial;
