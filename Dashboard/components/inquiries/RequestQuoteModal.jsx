import React, { useEffect, useState } from "react";
import { requestQuote } from "../../../src/api/inquiriesApi";

export default function RequestQuoteModal({
  open,
  onClose,
  provider,
  initialSubject = "",
  initialMessage = "",
  initialCategory = "BulkQuote",
  intent = "vendor",
  onSent,
}) {
  const isVendorDeal = intent === "vendor";
  const defaultCategory = isVendorDeal ? initialCategory || "BulkQuote" : "Pricing";
  const [category, setCategory] = useState(defaultCategory);
  const [subject, setSubject] = useState(initialSubject);
  const [message, setMessage] = useState(initialMessage);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!open) return;
    setCategory(isVendorDeal ? initialCategory || "BulkQuote" : "Pricing");
    setSubject(initialSubject || "");
    setMessage(initialMessage || "");
    setError("");
    setSuccess("");
  }, [open, initialCategory, initialSubject, initialMessage, isVendorDeal]);

  if (!open) {
    return null;
  }

  const providerName = provider?.displayName ?? provider?.username ?? "provider";
  const title = isVendorDeal ? "Direct inquiry" : "Request a quote";
  const helper = isVendorDeal
    ? `Negotiate bulk stock or pricing directly with ${providerName}.`
    : `Ask ${providerName} for a pricing quote.`;

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      const created = await requestQuote({
        toUserId: provider?.userId ?? provider?.id,
        category: isVendorDeal ? category : "Pricing",
        subject:
          subject.trim() ||
          (isVendorDeal
            ? `Bulk inquiry for ${providerName}`
            : `Pricing quote for ${providerName}`),
        message: message.trim(),
      });
      if (onSent) {
        onSent(created);
        onClose?.();
        setSubject("");
        setMessage("");
        setCategory(defaultCategory);
        return;
      }
      setSuccess(isVendorDeal ? "Inquiry sent." : "Quote request sent.");
      setTimeout(() => {
        onClose?.();
        setSuccess("");
        setSubject("");
        setMessage("");
        setCategory(defaultCategory);
      }, 700);
    } catch (err) {
      setError(
        err?.response?.data?.message || err?.message || "Could not send this inquiry."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700"
            aria-label="Close"
          >
            ✕
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <p className="text-sm text-slate-500">{helper}</p>
          {error ? (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {error}
            </div>
          ) : null}
          {success ? (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
              {success}
            </div>
          ) : null}
          {isVendorDeal ? (
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                <option value="BulkQuote">Bulk quote</option>
                <option value="Pricing">Pricing</option>
                <option value="BulkOrder">Bulk order</option>
              </select>
            </div>
          ) : null}
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Subject</label>
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
              placeholder={
                isVendorDeal
                  ? `Bulk inquiry for ${providerName}`
                  : `Pricing quote for ${providerName}`
              }
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Message</label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              required
              minLength={5}
              rows={4}
              className="w-full resize-none rounded-lg border border-slate-300 px-3 py-2"
              placeholder={
                isVendorDeal
                  ? "Quantity, target price, city, and timeline…"
                  : "What pricing do you need quoted?"
              }
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-[#0a66c2] px-4 py-2 font-semibold text-white hover:bg-[#004182] disabled:opacity-60"
            >
              {submitting ? "Sending…" : "Send"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
