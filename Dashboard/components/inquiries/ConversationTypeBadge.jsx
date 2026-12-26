import React from "react";
import {
  MessageCircle,
  Briefcase,
  DollarSign,
  Calendar,
  HelpCircle,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

const iconMap = {
  message: MessageCircle,
  bulk_order: Briefcase,
  pricing_request: DollarSign,
  booking: Calendar,
  support: HelpCircle,
  deal: Briefcase,
  chat: MessageCircle,
};

const colorMap = {
  message: "text-slate-600 bg-slate-100 border-slate-200",
  bulk_order: "text-amber-700 bg-amber-50 border-amber-200",
  pricing_request: "text-green-700 bg-green-50 border-green-200",
  booking: "text-blue-700 bg-blue-50 border-blue-200",
  support: "text-blue-700 bg-blue-50 border-blue-200",
  deal: "text-amber-700 bg-amber-50 border-amber-200",
  chat: "text-slate-600 bg-slate-100 border-slate-200",
};

const labelMap = {
  message: "Message",
  bulk_order: "Bulk Order",
  pricing_request: "Pricing",
  booking: "Booking",
  support: "Support",
  deal: "Deal",
  chat: "Chat",
};

export function ConversationTypeBadge({ type, variant = "default" }) {
  const Icon = iconMap[type] || MessageCircle;
  const colorClass = colorMap[type] || colorMap.message;
  const label = labelMap[type] || "Message";

  if (variant === "compact") {
    return (
      <Icon className={`h-4 w-4 ${colorMap[type]?.split(" ")[0] || "text-slate-600"}`} />
    );
  }

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${colorClass}`}>
      <Icon className="h-3 w-3" />
      {label}
    </span>
  );
}

export function ConversationStatusBadge({ status }) {
  const statusConfig = {
    open: { label: "Open", icon: AlertCircle, color: "text-amber-700 bg-amber-50 border-amber-200" },
    replied: { label: "Replied", icon: CheckCircle2, color: "text-green-700 bg-green-50 border-green-200" },
    closed: { label: "Closed", icon: CheckCircle2, color: "text-slate-600 bg-slate-100 border-slate-200" },
  };

  const config = statusConfig[status] || statusConfig.open;
  const Icon = config.icon;

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${config.color}`}>
      <Icon className="h-3 w-3" />
      {config.label}
    </span>
  );
}

export function ConnectedBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[9px] font-bold text-emerald-700 uppercase tracking-wide">
      <CheckCircle2 className="h-3 w-3" />
      Connected
    </span>
  );
}
