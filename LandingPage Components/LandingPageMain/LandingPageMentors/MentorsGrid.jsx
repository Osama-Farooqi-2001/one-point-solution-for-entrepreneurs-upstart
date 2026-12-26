import React, { useEffect, useState } from "react";
import Slider from "react-slick";
import { useNavigate, useLocation } from "react-router-dom";
import { navigateToAuth } from "../../../src/utils/authReturn";
import VerifiedBadge from "../../../src/components/ui/VerifiedBadge";
import AppIcon from "../../../src/components/ui/AppIcon";
import { isUserVerified } from "../../../src/utils/profileUtils";

import "slick-carousel/slick/slick.css";
import "slick-carousel/slick/slick-theme.css";

function slidesForWidth(width) {
  if (width < 640) return 1;
  if (width < 1024) return 2;
  return 3;
}

function useCardSlidesToShow() {
  const [slidesToShow, setSlidesToShow] = useState(() =>
    typeof window !== "undefined" ? slidesForWidth(window.innerWidth) : 2
  );

  useEffect(() => {
    const update = () => setSlidesToShow(slidesForWidth(window.innerWidth));
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  return slidesToShow;
}

const sliderSettings = {
  dots: false,
  infinite: true,
  speed: 700,
  slidesToScroll: 1,
  autoplay: true,
  autoplaySpeed: 3000,
  arrows: false,
  centerMode: false,
};

export default function MentorsGrid({ items }) {
  const [selectedCategory, setSelectedCategory] = useState("All");
  const navigate = useNavigate();
  const location = useLocation();

  const slidesToShow = useCardSlidesToShow();
  const categories = ["All", ...new Set(items.map((i) => i.specialty))];

  const filteredMentors =
    selectedCategory === "All"
      ? items
      : items.filter((mentor) => mentor.specialty === selectedCategory);

  const handleBookSession = () => {
    navigateToAuth(navigate, "/login", location.pathname);
  };

  return (
    <div className="w-full mt-6">
      <div className="mb-8 w-full border-b border-gray-200 pb-4">
        <div className="no-scrollbar -mx-2 flex max-w-full items-center gap-2 overflow-x-auto px-2 pb-2 pt-1">
          <span className="mr-1 hidden shrink-0 text-[11px] font-bold uppercase tracking-wider text-gray-400 sm:inline">
            Expertise:
          </span>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`shrink-0 rounded-full border px-4 py-1.5 text-xs font-semibold transition duration-150 focus:outline-none ${
                selectedCategory === cat
                  ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                  : "border-gray-200 bg-white text-gray-600 hover:border-gray-300"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <Slider
        key={slidesToShow}
        {...sliderSettings}
        slidesToShow={slidesToShow}
        className="provider-card-slider -mx-2 sm:-mx-3"
      >
        {filteredMentors.map((mentor) => (
          <div key={mentor.id} className="h-full px-1.5 sm:px-3">
            <article className="provider-square-card flex aspect-square w-full flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white p-3 shadow-sm transition duration-200 hover:border-gray-300 hover:shadow-md sm:p-4 md:p-5">
              <div className="min-h-0 min-w-0 flex-1 overflow-hidden">
                <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                  <span className="rounded-md border border-blue-100 bg-blue-50/80 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-blue-600">
                    {mentor.specialty}
                  </span>
                  <span className="inline-flex max-w-full items-start gap-1 font-mono text-xs font-medium text-gray-500">
                    <AppIcon
                      name="map-pin"
                      size="xs"
                      className="mt-0.5 shrink-0 text-slate-400"
                    />
                    <span className="min-w-0 break-words">{mentor.location}</span>
                  </span>
                </div>

                <h3 className="flex min-w-0 items-center gap-2 text-base font-bold tracking-tight text-blue-950 sm:text-lg">
                  <span className="min-w-0 break-words">{mentor.name}</span>
                  {isUserVerified(mentor) ? (
                    <VerifiedBadge user={mentor} size="sm" />
                  ) : null}
                </h3>

                <p className="mb-3 text-xs font-medium text-gray-400">
                  {mentor.role}
                </p>

                <p className="mb-2 line-clamp-3 text-xs leading-relaxed text-gray-600 sm:mb-3 sm:line-clamp-4 sm:text-sm">
                  {mentor.bio}
                </p>

                <div className="flex max-h-[2.6rem] flex-wrap gap-1 overflow-hidden sm:max-h-[3rem] sm:gap-1.5">
                  {(mentor.tags ?? []).map((tag, idx) => (
                    <span
                      key={idx}
                      className="rounded bg-slate-100 px-2 py-0.5 text-[9px] font-medium text-slate-500"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-2 flex shrink-0 flex-col gap-2 border-t border-gray-100 pt-2 sm:mt-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:pt-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                    Affiliation
                  </p>
                  <p className="truncate text-xs font-bold text-gray-800">
                    {mentor.company || "Upstart mentor"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleBookSession}
                  className="w-full shrink-0 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-500 sm:w-auto sm:py-2"
                >
                  Book Session
                </button>
              </div>
            </article>
          </div>
        ))}
      </Slider>
    </div>
  );
}
