import { useRef, useState } from "react";
import { Icon } from "../../Components/Icon/Icon";
import { etsyReviewsLink, reviewTexts } from "../../utils/HelpfulText";

// Longer reviews start cut to a few lines, so one long review doesn't stretch every card.
const LONG_REVIEW = 180;

const ReviewCard = ({ review }: { review: (typeof reviewTexts)[number] }) => {
  const [expanded, setExpanded] = useState(false);
  const isLong = review.review.length > LONG_REVIEW;

  return (
    <figure className="review">
      <div>
        <blockquote>
          <p className={isLong && !expanded ? "review__text--short" : undefined}>{review.review}</p>
        </blockquote>
        {isLong && (
          <button
            type="button"
            className="text-link review__toggle"
            aria-expanded={expanded}
            aria-label={`${expanded ? "Show less" : "Read more"} of the review from ${review.name}`}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? "Show less" : "Read more"}
          </button>
        )}
      </div>
      <figcaption>
        <span className="review__name">{review.name}</span>
        <span className="review__date">
          {review.date} on {review.source}
        </span>
        <span className="review__item">{review.item}</span>
      </figcaption>
    </figure>
  );
};

// Moves only when the shopper swipes, scrolls or presses an arrow.
export const Reviews = () => {
  const trackRef = useRef<HTMLUListElement>(null);

  const move = (direction: 1 | -1) => {
    const track = trackRef.current;
    if (!track) return;
    const end = track.scrollWidth - track.clientWidth;
    const step = track.clientWidth + parseFloat(getComputedStyle(track).columnGap);
    const atEdge = direction === 1 ? track.scrollLeft >= end - 2 : track.scrollLeft <= 2;
    // Past either end, wrap round to the other.
    if (atEdge) track.scrollTo({ left: direction === 1 ? 0 : end });
    else track.scrollBy({ left: direction * step });
  };

  return (
    <section className="reviews container" aria-labelledby="reviews-title">
      <p className="eyebrow">Reviews</p>
      <h2 id="reviews-title" className="section-title">
        From collectors who ordered
      </h2>
      <ul className="reviews__track" ref={trackRef}>
        {reviewTexts.map((review) => (
          <li key={review.id}>
            <ReviewCard review={review} />
          </li>
        ))}
      </ul>
      <div className="reviews__footer">
        <a href={etsyReviewsLink} className="text-link" target="_blank" rel="noopener noreferrer">
          Read all our reviews on Etsy
        </a>
        <div className="reviews__controls">
          <button type="button" className="reviews__arrow" onClick={() => move(-1)} aria-label="Previous reviews">
            <Icon name="previous" size="24px" />
          </button>
          <button type="button" className="reviews__arrow" onClick={() => move(1)} aria-label="Next reviews">
            <Icon name="next" size="24px" />
          </button>
        </div>
      </div>
    </section>
  );
};
