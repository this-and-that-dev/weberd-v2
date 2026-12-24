"use client";

import { useEffect } from "react";
import { dbmsLabel } from "@/lib/format/domain";

const RECENT_SHARED_PROJECTS_KEY = "weberd.recentSharedProjects.v1";
const MAX_RECENT_SHARED_PROJECT_COUNT = 8;

type SharedProjectVisit = {
  shareToken: string;
  projectId: string;
  name: string;
  dbmsType: keyof typeof dbmsLabel;
  viewedAt: string;
};

export function SharedProjectVisitRecorder({
  dbmsType,
  name,
  projectId,
  shareToken,
}: {
  dbmsType: keyof typeof dbmsLabel;
  name: string;
  projectId: string;
  shareToken: string;
}) {
  useEffect(() => {
    const nextVisit: SharedProjectVisit = {
      dbmsType,
      name,
      projectId,
      shareToken,
      viewedAt: new Date().toISOString(),
    };

    try {
      const rawValue = window.localStorage.getItem(RECENT_SHARED_PROJECTS_KEY);
      const parsed = rawValue ? JSON.parse(rawValue) : [];
      const currentVisits = Array.isArray(parsed) ? parsed : [];
      const nextVisits = [
        nextVisit,
        ...currentVisits.filter((visit) => visit?.shareToken !== shareToken),
      ].slice(0, MAX_RECENT_SHARED_PROJECT_COUNT);

      window.localStorage.setItem(RECENT_SHARED_PROJECTS_KEY, JSON.stringify(nextVisits));
    } catch {}
  }, [dbmsType, name, projectId, shareToken]);

  return null;
}
