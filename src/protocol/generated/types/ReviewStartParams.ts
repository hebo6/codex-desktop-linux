// 此文件由 scripts/generate-protocol-code.mjs 自动生成，请勿手动修改
// Codex CLI 版本：codex-cli 0.180.0

export type ReviewDelivery = "inline";
export type ReviewTarget =
  UncommittedChangesReviewTarget | BaseBranchReviewTarget | CommitReviewTarget | CustomReviewTarget;
export type UncommittedChangesReviewTargetType = "uncommittedChanges";
export type BaseBranchReviewTargetType = "baseBranch";
export type CommitReviewTargetType = "commit";
export type CustomReviewTargetType = "custom";

export interface ReviewStartParams {
  /**
   * Reviews run inline on the supplied thread. Omit this field or pass `inline`. To review on a separate thread, start a thread first and use its id.
   */
  delivery?: ReviewDelivery | null;
  target: ReviewTarget;
  threadId: string;
  [k: string]: unknown | undefined;
}
/**
 * Review the working tree: staged, unstaged, and untracked files.
 */
export interface UncommittedChangesReviewTarget {
  type: UncommittedChangesReviewTargetType;
  [k: string]: unknown | undefined;
}
/**
 * Review changes between the current branch and the given base branch.
 */
export interface BaseBranchReviewTarget {
  branch: string;
  type: BaseBranchReviewTargetType;
  [k: string]: unknown | undefined;
}
/**
 * Review the changes introduced by a specific commit.
 */
export interface CommitReviewTarget {
  sha: string;
  /**
   * Optional human-readable label (e.g., commit subject) for UIs.
   */
  title?: string | null;
  type: CommitReviewTargetType;
  [k: string]: unknown | undefined;
}
/**
 * Arbitrary instructions, equivalent to the old free-form prompt.
 */
export interface CustomReviewTarget {
  instructions: string;
  type: CustomReviewTargetType;
  [k: string]: unknown | undefined;
}
