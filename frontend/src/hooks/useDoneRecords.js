import { useEffect, useState } from "react";

import { apiRequest } from "../api.js";

const EMPTY = { letters: [], profiles: [] };

export function useDoneRecords({ enabled, track, token, refreshKey = 0 }) {
  const [records, setRecords] = useState({ key: "", letters: [], profiles: [] });
  const active = enabled && Boolean(token);
  const cacheKey = active ? `${track}:${token}:${refreshKey}` : "";

  useEffect(() => {
    if (!active) return;

    let cancelled = false;

    async function loadRecords() {
      try {
        const [letterData, profileData] = await Promise.all([
          apiRequest(
            `/api/cover-letters?track=${encodeURIComponent(track)}`,
            {},
            token
          ),
          apiRequest("/api/companies", {}, token)
        ]);

        if (!cancelled) {
          setRecords({
            key: cacheKey,
            letters: Array.isArray(letterData.drafts) ? letterData.drafts : [],
            profiles: Array.isArray(profileData.profiles)
              ? profileData.profiles
              : []
          });
        }
      } catch (error) {
        if (!cancelled) {
          setRecords({ key: cacheKey, letters: [], profiles: [] });
          console.error("Could not load done-job markers:", error);
        }
      }
    } // end loadRecords

    void loadRecords();

    return () => {
      cancelled = true;
    };
  }, [active, cacheKey, track, token]);

  return cacheKey && records.key === cacheKey
    ? { letters: records.letters, profiles: records.profiles }
    : EMPTY;
} // end useDoneRecords
