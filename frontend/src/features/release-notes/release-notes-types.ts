export type ReleaseNoteSectionType = "feature" | "improvement" | "fix";

export type ReleaseNoteSection = {
  type: ReleaseNoteSectionType;
  title: string;
  items: string[];
};

export type ReleaseNote = {
  version: string;
  releasedAt: string;
  title: string;
  summary: string;
  sections: ReleaseNoteSection[];
  commitRange?: {
    from: string | null;
    to: string | null;
  };
  relatedFeedbackIds?: string[];
};
