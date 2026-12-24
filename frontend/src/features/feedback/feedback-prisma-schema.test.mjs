import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const schema = readFileSync(new URL("../../../prisma/schema.prisma", import.meta.url), "utf8");

test("schema defines feedback enums and models", () => {
  assert.match(schema, /enum FeedbackType\s+{[\s\S]*BUG[\s\S]*FEATURE_REQUEST[\s\S]*OTHER[\s\S]*}/);
  assert.match(schema, /enum FeedbackStatus\s+{[\s\S]*NEW[\s\S]*REVIEWING[\s\S]*RESOLVED[\s\S]*ON_HOLD[\s\S]*}/);
  assert.match(schema, /enum FeedbackSeverity\s+{[\s\S]*LOW[\s\S]*MEDIUM[\s\S]*HIGH[\s\S]*URGENT[\s\S]*}/);
  assert.match(schema, /enum FeedbackAttachmentKind\s+{[\s\S]*IMAGE[\s\S]*}/);
  assert.match(schema, /model Feedback\s+{/);
  assert.match(schema, /model FeedbackAttachment\s+{/);
});

test("feedback models keep author snapshot, status timestamps, and attachment cleanup metadata", () => {
  assert.match(schema, /authorNameSnapshot\s+String/);
  assert.match(schema, /pageTitle\s+String\?/);
  assert.match(schema, /tableId\s+String\?/);
  assert.match(schema, /reviewedAt\s+DateTime\?/);
  assert.match(schema, /resolvedAt\s+DateTime\?/);
  assert.match(schema, /deletedAt\s+DateTime\?/);
  assert.match(schema, /deleteReason\s+String\?/);
  assert.match(schema, /@@index\(\[status, createdAt\]\)/);
  assert.match(schema, /@@index\(\[tableId\]\)/);
  assert.match(schema, /@@index\(\[feedbackId\]\)/);
});

test("schema defines feedback review rounds, permissions, approval status, and cli lock fields", () => {
  assert.match(schema, /enum FeedbackReviewStatus\s+{[\s\S]*REQUESTED[\s\S]*NEEDS_SCOPE_DOCUMENT[\s\S]*RUNNING[\s\S]*REVIEWED[\s\S]*CODE_UPDATED[\s\S]*FAILED[\s\S]*BRANCH_DELETE_REQUIRED[\s\S]*}/);
  assert.match(schema, /enum FeedbackReviewApprovalStatus\s+{[\s\S]*PENDING[\s\S]*APPROVED[\s\S]*REJECTED[\s\S]*}/);
  assert.match(schema, /enum FeedbackReviewScopeDocumentSource\s+{[\s\S]*USER[\s\S]*AUTO[\s\S]*}/);
  assert.match(schema, /model FeedbackReview\s+{[\s\S]*round\s+Int[\s\S]*scopeDocumentResolvedBy\s+FeedbackReviewScopeDocumentSource\?[\s\S]*scopeDocumentCandidates\s+Json\?[\s\S]*lockOwner\s+String\?[\s\S]*lockedAt\s+DateTime\?[\s\S]*lockExpiresAt\s+DateTime\?[\s\S]*progressCompletedAt\s+DateTime\?[\s\S]*approvalStatus\s+FeedbackReviewApprovalStatus\s+@default\(PENDING\)[\s\S]*@@unique\(\[feedbackId, round\]\)/);
  assert.match(schema, /model FeedbackReviewerPermission\s+{[\s\S]*userId\s+String\s+@unique[\s\S]*canViewReview\s+Boolean\s+@default\(false\)[\s\S]*canApproveReviewResult\s+Boolean\s+@default\(false\)/);
  assert.doesNotMatch(schema, /model FeedbackReviewComment\s+{/);
  assert.doesNotMatch(schema, /feedbackReviewComments\s+FeedbackReviewComment\[\]/);
  assert.doesNotMatch(schema, /comments\s+FeedbackReviewComment\[\]/);
});

test("feedback review records answer authors and AI identity metadata", () => {
  assert.match(schema, /model FeedbackReview\s+{[\s\S]*responseAuthorKind\s+String\s+@default\("AI"\)[\s\S]*responseAuthorProvider\s+String\?[\s\S]*responseAuthorModel\s+String\?[\s\S]*responseAuthorNameSnapshot\s+String\?/);
  assert.match(schema, /model FeedbackReviewEntry\s+{[\s\S]*authorKind\s+String\s+@default\("USER"\)[\s\S]*authorNameSnapshot\s+String\?/);
});

test("feedback review entries store timeline records for AI, user, and system events", () => {
  assert.match(schema, /model FeedbackReview\s+{[\s\S]*entries\s+FeedbackReviewEntry\[\]/);
  assert.match(schema, /model FeedbackReviewEntry\s+{[\s\S]*reviewId\s+String[\s\S]*stage\s+String\s+@default\("REVIEW"\)[\s\S]*type\s+String[\s\S]*authorKind\s+String\s+@default\("USER"\)/);
  assert.match(schema, /model FeedbackReviewEntry\s+{[\s\S]*content\s+String[\s\S]*metadata\s+Json\?[\s\S]*deletedAt\s+DateTime\?[\s\S]*createdAt\s+DateTime\s+@default\(now\(\)\)[\s\S]*updatedAt\s+DateTime\s+@updatedAt/);
  assert.match(schema, /model FeedbackReviewEntry\s+{[\s\S]*@@index\(\[reviewId, stage, createdAt\]\)[\s\S]*@@index\(\[reviewId, type, createdAt\]\)/);
});
