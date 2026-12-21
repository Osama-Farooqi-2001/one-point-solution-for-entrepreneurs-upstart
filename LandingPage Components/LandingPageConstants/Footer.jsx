import React from "react";
import { Link } from "react-router-dom";
import AuthNavLink from "../../src/components/AuthNavLink";
import AppIcon from "../../src/components/ui/AppIcon";

function Footer() {
  return (
    <footer className="w-full bg-blue-950 py-12 px-6 sm:px-12 md:px-20 text-white">
      <div className="max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-8 mb-10">
        <div className="flex flex-col gap-4">
          <h2 className="text-2xl font-bold tracking-wide">Upstart</h2>
          <div className="flex flex-col gap-2.5 text-sm text-gray-300">
            <p className="inline-flex items-center gap-2">
              <AppIcon name="map-pin" size="sm" className="text-blue-300" />
              Karachi
            </p>
            <p className="inline-flex items-center gap-2">
              <AppIcon name="phone" size="sm" className="text-blue-300" />
              0342-2244545
            </p>
            <p className="inline-flex items-center gap-2">
              <AppIcon name="mail" size="sm" className="text-blue-300" />
              info@upstart.com
            </p>
            <a
              href="https://www.instagram.com/upstart.solutions?cnvx=cGRpOGNtYjA0dG1r"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Upstart on Instagram"
              className="inline-flex w-fit items-center gap-2 text-gray-300 transition hover:text-white"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4 shrink-0 text-blue-300"
                aria-hidden="true"
              >
                <rect x="2.5" y="2.5" width="19" height="19" rx="5" />
                <circle cx="12" cy="12" r="4.5" />
                <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
              </svg>
              Instagram
            </a>
          </div>
        </div>

        <div>
          <h3 className="font-bold text-base mb-4">Explore</h3>
          <ul className="flex flex-col gap-2 text-sm text-gray-300">
            <li><Link to="/marketplace" className="hover:text-white transition">Marketplace</Link></li>
            <li><Link to="/mentors" className="hover:text-white transition">Book Mentors</Link></li>
            <li><AuthNavLink to="/signup" className="hover:text-white transition">Join as Vendor</AuthNavLink></li>
          </ul>
        </div>

        <div>
          <h3 className="font-bold text-base mb-4">Support</h3>
          <ul className="flex flex-col gap-2 text-sm text-gray-300">
            <li><Link to="/contact" className="hover:text-white transition">Contact & Help</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="font-bold text-base mb-4">Account</h3>
          <ul className="flex flex-col gap-2 text-sm text-gray-300">
            <li><AuthNavLink to="/login" className="hover:text-white transition">Sign In</AuthNavLink></li>
            <li><AuthNavLink to="/signup" className="hover:text-white transition">Register</AuthNavLink></li>
          </ul>
        </div>
      </div>

      <hr className="border-t border-gray-700 max-w-7xl mx-auto my-6" />

      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-center text-sm text-gray-400 gap-4">
        <p>© {new Date().getFullYear()} Upstart. All rights reserved.</p>
        <p className="inline-flex items-center gap-1.5">
          Made with <AppIcon name="heart" size="xs" className="text-rose-400" /> for entrepreneurs
        </p>
      </div>
    </footer>
  );
}

export default Footer;
