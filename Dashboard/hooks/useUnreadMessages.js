import { useCallback, useEffect, useState } from "react";
import { fetchUnreadMessageCount } from "../../src/api/messagesApi";
import { fetchInquiryUnreadCount } from "../../src/api/inquiriesApi";

export function useUnreadMessages() {
  const [unreadMessages, setUnreadMessages] = useState(0);

  const refresh = useCallback(async () => {
    const [messages, inquiries] = await Promise.all([
      fetchUnreadMessageCount(),
      fetchInquiryUnreadCount(),
    ]);
    setUnreadMessages((Number(messages) || 0) + (Number(inquiries) || 0));
  }, []);

  useEffect(() => {
    refresh();
    const timer = window.setInterval(refresh, 60000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  return { unreadMessages, refresh };
}
