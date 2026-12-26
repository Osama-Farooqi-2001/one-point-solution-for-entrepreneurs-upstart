import React, { useEffect, useState } from "react";
import Slider from "react-slick";
import { useNavigate, useLocation } from "react-router-dom";
import VerifiedBadge from "../../../src/components/ui/VerifiedBadge";
import AppIcon from "../../../src/components/ui/AppIcon";
import { isUserVerified } from "../../../src/utils/profileUtils";
import { navigateToAuth } from "../../../src/utils/authReturn";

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

export default function MarketplaceGrid({ items }) {
  const [selectedCategory, setSelectedCategory] = useState("All");
  const navigate = useNavigate();
  const location = useLocation();

  const slidesToShow = useCardSlidesToShow();
  const categories = ["All", ...new Set(items.map((i) => i.category))];

  const filteredVendors =
    selectedCategory === "All"
      ? items
      : items.filter((vendor) => vendor.category === selectedCategory);

  const handleContact = () => {
    navigateToAuth(navigate, "/login", location.pathname);
  };

  return (
    <div className="w-full mt-6">
      <div className="mb-8 w-full border-b border-gray-200 pb-4">
        <div className="no-scrollbar -mx-2 flex max-w-full items-center gap-2 overflow-x-auto scroll-smooth px-2 pb-2 pt-1">
          <span className="mr-1 hidden shrink-0 text-[11px] font-bold uppercase tracking-wider text-gray-400 sm:inline">
            Sectors:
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
        {filteredVendors.map((vendor) => (
          <div key={vendor.id} className="h-full px-1.5 sm:px-3">
            <article className="provider-square-card flex aspect-square w-full flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white p-3 shadow-sm transition duration-200 hover:border-gray-300 hover:shadow-md sm:p-4 md:p-5">
              <div className="min-h-0 min-w-0 flex-1 overflow-hidden">
                <div className="mb-2 flex flex-wrap items-start justify-between gap-1.5 sm:mb-3 sm:gap-2">
                  <span className="rounded-md border border-blue-100 bg-blue-50/80 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-blue-600 sm:px-2.5 sm:py-1 sm:text-[10px]">
                    {vendor.category}
                  </span>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-gray-900 sm:px-2 sm:text-xs">
                    MOQ: {vendor.moq}
                  </span>
                </div>

                <h3 className="mb-1 flex min-w-0 items-start gap-1.5 text-sm font-bold tracking-tight text-blue-950 sm:items-center sm:text-base md:text-lg">
                  <span className="line-clamp-2 min-w-0 break-words">{vendor.company}</span>
                  {isUserVerified(vendor) ? (
                    <VerifiedBadge user={vendor} size="sm" />
                  ) : null}
                </h3>

                <p className="mb-2 flex items-start gap-1 text-[11px] text-gray-400 sm:mb-3 sm:text-xs">
                  <AppIcon
                    name="map-pin"
                    size="xs"
                    className="mt-0.5 shrink-0 text-slate-400"
                  />
                  <span className="line-clamp-2 min-w-0 break-words">{vendor.location}</span>
                </p>

                <p className="mb-2 line-clamp-3 text-[11px] leading-relaxed text-gray-600 italic sm:mb-3 sm:line-clamp-4 sm:text-xs md:text-sm">
                  &ldquo;{vendor.description}&rdquo;
                </p>

                <div className="flex max-h-[2.6rem] flex-wrap gap-1 overflow-hidden sm:max-h-[3rem] sm:gap-1.5">
                  {(vendor.tags ?? []).map((tag, idx) => (
                    <span
                      key={idx}
                      className="rounded bg-slate-100 px-1.5 py-0.5 text-[8px] font-medium text-slate-500 sm:px-2 sm:text-[9px]"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-2 flex shrink-0 flex-col gap-2 border-t border-gray-100 pt-2 sm:mt-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:pt-3">
                <div className="min-w-0">
                  <p className="text-[9px] font-semibold uppercase tracking-wider text-gray-400 sm:text-[10px]">
                    Point of Contact
                  </p>
                  <p className="truncate text-[11px] font-bold text-gray-800 sm:text-xs">
                    {vendor.manager || "Upstart vendor"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleContact}
                  className="w-full shrink-0 rounded-lg bg-blue-950 px-3 py-2 text-[11px] font-semibold text-white shadow-sm transition hover:bg-blue-900 sm:w-auto sm:px-4 sm:text-xs"
                >
                  Contact Unit
                </button>
              </div>
            </article>
          </div>
        ))}
      </Slider>
    </div>
  );
}
