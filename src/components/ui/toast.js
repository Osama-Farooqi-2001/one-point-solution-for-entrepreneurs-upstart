/**
 * Imperative toast API (shadcn / Base UI style).
 *
 *   import { toast } from "@/components/ui/toast"
 *
 *   const id = toast.add({
 *     title: "Event created",
 *     description: "Sunday, December 3 at 9:00 AM",
 *     actionProps: {
 *       children: "Undo",
 *       onClick() {
 *         toast.close(id)
 *       },
 *     },
 *   })
 */

let bridge = null;

export function registerToastBridge(next) {
  bridge = next;
  return () => {
    if (bridge === next) bridge = null;
  };
}

function normalizeOptions(options = {}) {
  if (typeof options === "string") {
    return { title: options };
  }
  return options || {};
}

export const toast = {
  add(options = {}) {
    if (!bridge?.add) {
      if (typeof console !== "undefined") {
        console.info(
          "[toast]",
          options?.title || options?.description || options
        );
      }
      return null;
    }
    return bridge.add(normalizeOptions(options));
  },
  close(id) {
    bridge?.close?.(id);
  },
  success(title, options = {}) {
    return this.add({
      ...normalizeOptions(typeof title === "object" ? title : { title, ...options }),
      type: "success",
    });
  },
  error(title, options = {}) {
    return this.add({
      ...normalizeOptions(typeof title === "object" ? title : { title, ...options }),
      type: "error",
    });
  },
  warning(title, options = {}) {
    return this.add({
      ...normalizeOptions(typeof title === "object" ? title : { title, ...options }),
      type: "warning",
    });
  },
  info(title, options = {}) {
    return this.add({
      ...normalizeOptions(typeof title === "object" ? title : { title, ...options }),
      type: "info",
    });
  },
};

export default toast;
