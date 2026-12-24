export type ConventionalCommit = {
  raw: string;
  branchName?: string | null;
  type: string;
  scope: string | null;
  summary: string;
};

export type FeedbackItem = {
  id: string;
  title: string;
  type?: string;
  routeLabel?: string | null;
  status?: string | null;
  resolvedAt?: string | Date | null;
};

export type ReleaseSectionType = "feature" | "improvement" | "fix";

export type ReleaseSection = {
  type: ReleaseSectionType;
  title: string;
  items: string[];
};

export type GeneratedRelease = {
  version: string;
  releasedAt: string;
  title: string;
  summary: string;
  sections: ReleaseSection[];
  relatedFeedbackIds: string[];
};

export declare function parseConventionalCommit(raw: string): ConventionalCommit | null;

export declare function buildReleaseFromCommits(args: {
  branchName?: string | null;
  commits: Array<string | ConventionalCommit>;
  feedbackItems?: FeedbackItem[];
  releasedAt: string;
  version: string;
}): GeneratedRelease;

export declare function connectFeedbackToCommits(args: {
  commits: Array<string | ConventionalCommit>;
  feedbackItems?: FeedbackItem[];
}): Map<string, FeedbackItem[]>;

export declare function sanitizeReleaseItemText(value: unknown): string;
