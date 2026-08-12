export function homePathForRole(role: string): string {
  return role === "QA" ? "/report" : "/dashboard";
}
