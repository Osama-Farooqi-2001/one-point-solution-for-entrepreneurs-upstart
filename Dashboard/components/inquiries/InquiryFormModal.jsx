import React, { useState } from "react";
import { X } from "lucide-react";
import { useToast } from "../../../src/components/ui/ToastProvider";
import { createInquiry } from "../../../src/api/inquiriesApi";

export default function InquiryFormModal({ toUserId, toName, onClose, onInquiryCreated }) {
  const { showToast } = useToast();
  const [inquiryType, setInquiryType] = useState("bulk_order");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const inquiryTypes = [
    {
      id: "bulk_order",
      label: "Bulk Order",
      description: "Request pricing for bulk order quantities",
    },
    {
      id: "pricing_request",
      label: "Pricing Request",
      description: "Ask about pricing and quotations",
    },
    {
      id: "general",
      label: "General Question",
      description: "Ask a general question",
    },
  ];

  const getSubject = () => {
    const type = inquiryTypes.find((t) => t.id === inquiryType);
    return type?.label || "Inquiry";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!message.trim()) {
      setError("Message is required");
      return;
    }

    setSending(true);
    setError("");

    try {
      const payload = {
        toUserId,
        subject: getSubject(),
        message: message.trim(),
        category: inquiryType,
      };

      const inquiry = await createInquiry(payload);

      showToast({
        title: "Inquiry sent",
        description: `Your ${getSubject().toLowerCase()} inquiry has been sent to ${toName}.`,
        tone: "success",
      });

      if (onInquiryCreated) {
        onInquiryCreated(inquiry);
      }

      onClose();
    } catch (err) {
      const errorMsg = err?.message || "Failed to send inquiry. Please try again.";
      setError(errorMsg);
      showToast({
        title: "Error",
        description: errorMsg,
        tone: "error",
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white shadow-lg">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900">Ask an Inquiry</h2>
          <button
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-slate-100"
            aria-label="Close"
          >
            <X className="h-5 w-5 text-slate-500" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {/* Recipient Info */}
          <div className="rounded-lg bg-slate-50 px-3 py-2">
            <p className="text-sm text-slate-600">
              Inquiry to: <span className="font-semibold text-slate-900">{toName}</span>
            </p>
          </div>

          {/* Inquiry Type */}
          <div>
            <label className="block text-sm font-semibold text-slate-900 mb-3">
              What would you like to inquire about?
            </label>
            <div className="space-y-2">
              {inquiryTypes.map((type) => (
                <label
                  key={type.id}
                  className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 p-3 hover:bg-slate-50 has-[:checked]:border-blue-300 has-[:checked]:bg-blue-50"
                >
                  <input
                    type="radio"
                    name="inquiryType"
                    value={type.id}
                    checked={inquiryType === type.id}
                    onChange={(e) => setInquiryType(e.target.value)}
                    className="mt-0.5"
                  />
                  <div>
                    <p className="text-sm font-medium text-slate-900">{type.label}</p>
                    <p className="text-xs text-slate-500">{type.description}</p>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Message */}
          <div>
            <label htmlFor="inquiry-message" className="block text-sm font-semibold text-slate-900 mb-2">
              Your Message
            </label>
            <textarea
              id="inquiry-message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Describe your inquiry in detail..."
              rows={4}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <p className="mt-1 text-right text-xs text-slate-400">
              {message.length} / 2000
            </p>
          </div>

          {/* Error */}
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={sending}
              className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={sending || !message.trim()}
              className="flex-1 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {sending ? "Sending..." : "Send Inquiry"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
