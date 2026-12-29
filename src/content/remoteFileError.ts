const MISSING_REMOTE_FILE_PATTERN =
  /no such file or directory|the system cannot find the (?:file|path) specified|entity not found|\benoent\b|\(os error 2\)/iu;

export const MISSING_REMOTE_FILE_MESSAGE = "原文件已不存在";

function extractErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof (error as { readonly message?: unknown }).message === "string"
  ) {
    return (error as { readonly message: string }).message;
  }
  return "";
}

export function isMissingRemoteFileError(error: unknown): boolean {
  const message = extractErrorMessage(error);
  return message.length > 0 && MISSING_REMOTE_FILE_PATTERN.test(message);
}
