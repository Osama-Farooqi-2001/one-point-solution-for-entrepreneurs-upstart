import React, { useState } from "react";
import Slider from "react-slick";
import { useNavigate, useLocation } from "react-router-dom";
import VerifiedBadge from "../../../src/components/ui/VerifiedBadge";
import AppIcon from "../../../src/components/ui/AppIcon";
import { isUserVerified } from "../../../src/utils/profileUtils";
import { navigateToAuth } from "../../../src/utils/authReturn";

import "slick-carousel/slick/slick.css";
import "slick-carousel/slick/slick-theme.css";

const sliderSettings = {
  dots: false,
  infinite: true,
  speed: 700,
  slidesToShow: 2,
  slidesToScroll: 1,
  autoplay: true,
  autoplaySpeed: 3000,
  arrows: false,
  centerMode: false,
  // react-slick: settings apply when viewport width is BELOW the breakpoint.
  responsive: [
    {
      breakpoint: 1024,
      settings: {
        slidesToShow: 1,
        slidesToScroll: 1,
      },
    },
  ],
};

export default function MarketplaceGrid({ items }) {
  const [selectedCategory, setSelectedCategory] = useState("All");
  const navigate = useNavigate();
  const location = useLocation();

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

      <Slider {...sliderSettings} className="provider-card-slider -mx-2 sm:-mx-3">
        {filteredVendors.map((vendor) => (
          <div key={vendor.id} className="px-2 sm:px-3 h-full">
            <article className="flex h-full min-h-[280px] flex-col justify-between rounded-2xl border border-gray-200 bg-white p-4 shadow-sm transition duration-200 hover:border-gray-300 hover:shadow-md sm:p-6">
              <div className="min-w-0">
                <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                  <span className="rounded-md border border-blue-100 bg-blue-50/80 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-blue-600">
                    {vendor.category}
                  </span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-gray-900">
                    MOQ: {vendor.moq}
                  </span>
                </div>

                <h3 className="mb-1 flex min-w-0 items-center gap-2 text-base font-bold tracking-tight text-blue-950 sm:text-lg">
                  <span className="min-w-0 break-words">{vendor.company}</span>
                  {isUserVerified(vendor) ? (
                    <VerifiedBadge user={vendor} size="sm" />
                  ) : null}
                </h3>

                <p className="mb-3 flex items-start gap-1 text-xs text-gray-400">
                  <AppIcon
                    name="map-pin"
                    size="xs"
                    className="mt-0.5 shrink-0 text-slate-400"
                  />
                  <span className="min-w-0 break-words">{vendor.location}</span>
                </p>

                <p className="mb-4 text-xs leading-relaxed text-gray-600 italic sm:text-sm">
                  &ldquo;{vendor.description}&rdquo;
                </p>

                <div className="mb-5 flex flex-wrap gap-1.5">
                  {(vendor.tags ?? []).map((tag, idx) => (
                    <span
                      key={idx}
                      className="rounded bg-slate-100 px-2 py-0.5 text-[9px] font-medium text-slate-500"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-auto flex flex-col gap-3 border-t border-gray-100 pt-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                    Point of Contact
                  </p>
                  <p className="truncate text-xs font-bold text-gray-800">
                    {vendor.manager || "Upstart vendor"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleContact}
                  className="w-full shrink-0 rounded-lg bg-blue-950 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-900 sm:w-auto sm:py-2"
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
