import { useState, useEffect, useCallback } from "react";
import {
  fetchMyProfile,
  updateMyProfile,
  uploadProfileDocument,
  uploadProfilePicture,
  uploadBannerImage,
  removeProfilePicture,
  submitProfileVerification,
  fetchMyPricing,
  updateMyPricing,
} from "../../src/api/profilesApi";
import { buildProfileUpdatePayload } from "../../src/utils/profileUtils";
import { getApiErrorMessage, getApiFieldErrors } from "../../src/api/authApi";
import { notifyProfileImageUpdated } from "./useDashboardAuth";

function toProfileError(err, fallback) {
  const msg = getApiErrorMessage(err, fallback);
  const error = new Error(msg);
  error.cause = err;
  error.response = err?.response;
  error.fieldErrors = getApiFieldErrors(err);
  return error;
}

export function getFriendlyUploadError(err, fallback = "Upload failed.") {
  const status = err?.response?.status ?? err?.status;
  const raw = getApiErrorMessage(err, "");
  const lower = String(raw).toLowerCase();

  if (status === 413 || /too large|file size|max size/i.test(lower)) {
    return "File is too large. Choose a smaller file and try again.";
  }
  if (/invalid.*(type|format|file|document)|not supported|only pdf|image/i.test(lower)) {
    return "Invalid file type. Please upload a supported document.";
  }
  if (/required|missing/i.test(lower) && /document|file|cnic|ntn|picture/i.test(lower)) {
    return "This document is required.";
  }
  if (/invalid document/i.test(lower)) {
    return "Invalid document. Please upload a clearer file.";
  }
  if (status >= 500) {
    return "Upload failed. Please try again in a moment.";
  }
  if (raw && !/exception|stack|sql|internal server/i.test(raw)) {
    return raw;
  }
  return fallback;
}

export function useProfile() {
  const [profile, setProfile] = useState(null);
  const [pricing, setPricing] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  /**
   * @param {{ soft?: boolean }} [options]
   * soft=true: refresh data without flipping loading (keeps forms mounted / typed text).
   */
  const refresh = useCallback(async (options = {}) => {
    const soft = Boolean(options?.soft);
    if (!soft) setLoading(true);
    setError("");
    try {
      const [profileData, pricingData] = await Promise.all([
        fetchMyProfile(),
        fetchMyPricing().catch(() => []),
      ]);
      setProfile(profileData);
      setPricing(pricingData);
      return profileData;
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to load profile."));
      return null;
    } finally {
      if (!soft) setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const saveProfile = useCallback(async (formOrPayload) => {
    setSaving(true);
    setError("");
    const payload =
      formOrPayload?.firstName !== undefined || formOrPayload?.email !== undefined
        ? buildProfileUpdatePayload(formOrPayload)
        : formOrPayload;
    try {
      const updated = await updateMyProfile(payload);
      setProfile(updated);
      return updated;
    } catch (err) {
      const wrapped = toProfileError(err, "Unable to save profile.");
      setError(wrapped.message);
      throw wrapped;
    } finally {
      setSaving(false);
    }
  }, []);

  const uploadDocument = useCallback(async (file, documentType) => {
    setSaving(true);
    setError("");
    try {
      const result = await uploadProfileDocument(file, documentType);
      const mapped =
        result &&
        (result.userId ||
          result.cnicBackUrl ||
          result.cnicFrontUrl ||
          result.ntnDocumentUrl ||
          result.hasNtnDocument ||
          result.email)
          ? result
          : null;
      if (mapped) {
        setProfile((prev) => ({ ...(prev || {}), ...mapped }));
      }
      await refresh({ soft: true });
      return result;
    } catch (err) {
      const msg = getFriendlyUploadError(err, "Upload failed.");
      const wrapped = toProfileError(err, msg);
      wrapped.message = msg;
      setError(msg);
      throw wrapped;
    } finally {
      setSaving(false);
    }
  }, [refresh]);

  const uploadAvatar = useCallback(async (file) => {
    setSaving(true);
    setError("");
    try {
      const updated = await uploadProfilePicture(file);
      if (updated?.userId || updated?.profileImageUrl || updated?.avatarUrl) {
        setProfile((prev) => ({ ...(prev || {}), ...updated }));
      } else {
        await refresh({ soft: true });
      }
      notifyProfileImageUpdated(
        updated?.profileImageUrl || updated?.avatarUrl || updated?.profilePictureUrl || ""
      );
      return updated;
    } catch (err) {
      const msg = getFriendlyUploadError(err, "Profile picture upload failed.");
      const wrapped = toProfileError(err, msg);
      wrapped.message = msg;
      setError(msg);
      throw wrapped;
    } finally {
      setSaving(false);
    }
  }, [refresh]);

  const uploadBanner = useCallback(async (file) => {
    try {
      const { bannerImageUrl } = await uploadBannerImage(file);
      setProfile((prev) => ({ ...(prev || {}), bannerImageUrl }));
    } catch (err) {
      throw toProfileError(err, "Banner upload is not available right now.");
    }
  }, []);

  const removeAvatar = useCallback(async () => {
    setSaving(true);
    setError("");
    try {
      const updated = await removeProfilePicture();
      if (updated) {
        setProfile((prev) => ({
          ...(prev || {}),
          ...updated,
          profileImageUrl: updated.profileImageUrl ?? null,
          avatarUrl: updated.avatarUrl ?? null,
        }));
      } else {
        await refresh({ soft: true });
      }
      notifyProfileImageUpdated(updated?.profileImageUrl || updated?.avatarUrl || "");
      return updated;
    } catch (err) {
      const msg = getFriendlyUploadError(err, "Unable to remove profile picture.");
      const wrapped = toProfileError(err, msg);
      wrapped.message = msg;
      setError(msg);
      throw wrapped;
    } finally {
      setSaving(false);
    }
  }, [refresh]);

  const savePricing = useCallback(async (items, options = {}) => {
    setSaving(true);
    setError("");
    try {
      const updated = await updateMyPricing(items, options);
      const echoed = Array.isArray(updated?.items) ? updated.items : null;
      // Prefer API echo, but fall back to the payload we just sent (keeps sessions).
      const nextPricing =
        echoed?.map((row, index) => {
          const sent = items[index] || {};
          const sessions =
            Number(row?.sessions ?? row?.deliveryDays ?? 0) ||
            Number(sent?.sessions ?? sent?.deliveryDays ?? 0) ||
            0;
          return {
            ...sent,
            ...row,
            sessions,
            deliveryDays: sessions,
          };
        }) ?? items;
      setPricing(nextPricing);
      return { ...updated, items: nextPricing };
    } catch (err) {
      const wrapped = toProfileError(err, "Unable to save pricing.");
      setError(wrapped.message);
      throw wrapped;
    } finally {
      setSaving(false);
    }
  }, []);

  const submitVerification = useCallback(async () => {
    setSaving(true);
    setError("");
    try {
      const result = await submitProfileVerification();
      await refresh({ soft: true });
      return result;
    } catch (err) {
      const wrapped = toProfileError(err, "Unable to submit for verification.");
      setError(wrapped.message);
      throw wrapped;
    } finally {
      setSaving(false);
    }
  }, [refresh]);

  return {
    profile,
    pricing,
    loading,
    saving,
    error,
    refresh,
    saveProfile,
    uploadDocument,
    uploadAvatar,
    uploadBanner,
    removeAvatar,
    submitVerification,
    savePricing,
  };
}
