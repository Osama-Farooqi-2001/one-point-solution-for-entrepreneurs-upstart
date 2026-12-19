import API from "./api";
import { getApiErrorMessage } from "./authApi";

function filenameFromDisposition(header, fallback) {
  const raw = String(header || "");
  const utf = raw.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf?.[1]) return decodeURIComponent(utf[1]);
  const plain = raw.match(/filename="?([^"]+)"?/i);
  return plain?.[1] || fallback;
}

function cleanParams(params = {}) {
  const next = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") return;
    next[key] = value;
  });
  return next;
}

export async function fetchReportCatalog() {
  const response = await API.get("/reports");
  return Array.isArray(response.data?.items) ? response.data.items : [];
}

export async function runReport(key, params) {
  const response = await API.get(`/reports/${encodeURIComponent(key)}`, {
    params: cleanParams(params),
  });
  return response.data;
}

export async function exportReportExcel(key, params) {
  try {
    const response = await API.get(`/reports/${encodeURIComponent(key)}/export`, {
      params: cleanParams(params),
      responseType: "blob",
    });

    const contentType = String(response.headers?.["content-type"] || "");
    if (contentType.includes("application/json")) {
      const text = await response.data.text?.();
      let message = "Unable to export report.";
      try {
        message = JSON.parse(text || "{}").message || message;
      } catch {
        /* ignore */
      }
      throw new Error(message);
    }

    const filename = filenameFromDisposition(
      response.headers?.["content-disposition"],
      `${key}.xlsx`
    );
    const blob =
      response.data instanceof Blob
        ? response.data
        : new Blob([response.data], {
            type:
              contentType ||
              "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename.endsWith(".xlsx") ? filename : `${filename}.xlsx`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    return { filename: link.download };
  } catch (err) {
    throw new Error(getApiErrorMessage(err, "Unable to export report."));
  }
}
