export function createIssueFieldError(input: {
  scope: string;
  mediaCount: number;
  requireMedia: boolean;
}): "chooseScope" | "addMediaUrl" | null {
  if (!input.scope) return "chooseScope";
  if (input.requireMedia && input.mediaCount === 0) return "addMediaUrl";
  return null;
}
