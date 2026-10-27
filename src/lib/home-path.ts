export function homePathForRole(role: string): string {
  if (role === "QA") return "/report";
  return "/dashboard";
}
