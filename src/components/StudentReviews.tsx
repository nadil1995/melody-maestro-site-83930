import { Link } from "react-router-dom";
import { ArrowRight, Quote, Star } from "lucide-react";
import { fetchReviews, reviewRating, useContentList, type Review } from "@/lib/showcaseStorage";

export function Stars({ rating }: { rating: number }) {
  return (
    <div className="flex gap-0.5" aria-label={`${rating} out of 5 stars`} role="img">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={`w-4 h-4 ${i <= rating ? "fill-primary text-primary" : "text-muted-foreground/30"}`} />
      ))}
    </div>
  );
}

export function ReviewCard({ review }: { review: Review }) {
  return (
    <figure className="relative bg-card rounded-lg border border-border shadow-sm hover:shadow-md transition-shadow p-6 flex flex-col h-full">
      <Quote className="absolute top-5 right-5 w-8 h-8 text-accent/20" aria-hidden="true" />
      <Stars rating={reviewRating(review)} />
      <blockquote className="text-foreground/85 leading-relaxed mt-4 mb-6 whitespace-pre-line">{review.review}</blockquote>
      <figcaption className="flex items-center gap-3 mt-auto">
        {review.image ? (
          <img
            src={review.image}
            alt={review.name}
            loading="lazy"
            className="w-11 h-11 rounded-full object-cover"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = "none";
            }}
          />
        ) : (
          <span className="w-11 h-11 rounded-full bg-primary/10 text-primary font-semibold flex items-center justify-center">
            {(review.name || "?").trim().charAt(0).toUpperCase()}
          </span>
        )}
        <div>
          <p className="font-semibold text-foreground">{review.name || "Student"}</p>
          {(review.detail || review.date) && (
            <p className="text-sm text-muted-foreground">{[review.detail, review.date].filter(Boolean).join(" · ")}</p>
          )}
        </div>
      </figcaption>
    </figure>
  );
}

/** Home page Testimonials section: the first few, hidden until there are any. */
const StudentReviews = ({ limit = 3 }: { limit?: number }) => {
  const reviews = useContentList(fetchReviews);
  if (!reviews || reviews.length === 0) return null;

  return (
    <section className="py-24 bg-muted/30" aria-labelledby="testimonials-heading">
      <div className="container mx-auto px-4">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-14">
            <h2 id="testimonials-heading" className="font-heading text-4xl md:text-5xl font-bold text-foreground mb-4">
              Testimonials
            </h2>
            <p className="text-xl text-muted-foreground">What my students say</p>
            <div className="w-24 h-1 bg-gradient-to-r from-primary to-accent mx-auto mt-6" />
          </div>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {reviews.slice(0, limit).map((r, i) => (
              <ReviewCard key={i} review={r} />
            ))}
          </div>
          {reviews.length > limit && (
            <div className="text-center mt-10">
              <Link
                to="/testimonials"
                className="inline-flex items-center gap-2 text-primary hover:text-accent transition-colors font-medium"
              >
                Read all {reviews.length} testimonials <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default StudentReviews;
