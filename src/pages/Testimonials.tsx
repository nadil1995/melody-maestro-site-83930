import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, Loader2, MessageSquareQuote } from "lucide-react";
import Footer from "@/components/Footer";
import { ReviewCard, Stars } from "@/components/StudentReviews";
import { usePageTracking } from "@/hooks/usePageTracking";
import { useSEO } from "@/hooks/useSEO";
import { fetchReviews, reviewRating, useContentList } from "@/lib/showcaseStorage";

const Testimonials = () => {
  usePageTracking("Testimonials");
  useSEO({
    title: "Testimonials | Flute & Bansuri Lessons | Lflauto",
    description:
      "Read testimonials from students about flute and bansuri lessons with Lashikala Hettiarachchi, online and in Sri Lanka.",
    path: "/testimonials",
  });

  const reviews = useContentList(fetchReviews);
  const [params] = useSearchParams();
  const thanks = params.get("thanks") === "1";
  const average =
    reviews && reviews.length > 0 ? reviews.reduce((sum, r) => sum + reviewRating(r), 0) / reviews.length : 0;

  return (
    <div className="min-h-screen pt-16 bg-background">
      <section className="py-24">
        <div className="container mx-auto px-4">
          <div className="max-w-6xl mx-auto">
            {thanks && (
              <div className="max-w-2xl mx-auto mb-10 flex items-start gap-3 rounded-lg border border-primary/30 bg-primary/5 p-4" role="status">
                <CheckCircle2 className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                <p className="text-foreground">
                  <span className="font-semibold">Thank you for your testimonial!</span> It's now on this page with the others.
                </p>
              </div>
            )}
            <div className="text-center mb-14">
              <h1 className="font-heading text-4xl md:text-5xl font-bold text-foreground mb-4">Testimonials</h1>
              <div className="w-24 h-1 bg-gradient-to-r from-primary to-accent mx-auto mb-6" />
              <p className="text-lg text-foreground/70 max-w-2xl mx-auto">What my students say about learning with me</p>
              {reviews && reviews.length > 0 && (
                <div className="flex items-center justify-center gap-3 mt-6">
                  <Stars rating={Math.round(average)} />
                  <span className="text-sm text-muted-foreground">
                    {average.toFixed(1)} from {reviews.length} testimonial{reviews.length !== 1 ? "s" : ""}
                  </span>
                </div>
              )}
            </div>

            {reviews === null ? (
              <div className="flex items-center justify-center py-16 text-muted-foreground">
                <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading testimonials…
              </div>
            ) : reviews.length === 0 ? (
              <div className="bg-card p-10 rounded-lg border border-border text-center">
                <MessageSquareQuote className="w-8 h-8 text-accent mx-auto mb-3" />
                <p className="text-muted-foreground">Student testimonials are coming soon.</p>
              </div>
            ) : (
              <div className="columns-1 md:columns-2 lg:columns-3 gap-6 [&>*]:mb-6 [&>*]:break-inside-avoid">
                {reviews.map((r, i) => (
                  <ReviewCard key={i} review={r} />
                ))}
              </div>
            )}

            <div className="text-center mt-16">
              <p className="text-foreground/70 mb-4">Ready to start your own flute journey?</p>
              <Link
                to="/contact"
                className="inline-flex items-center justify-center rounded-md bg-primary px-6 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
              >
                Book a lesson
              </Link>
            </div>
          </div>
        </div>
      </section>
      <Footer />
    </div>
  );
};

export default Testimonials;
