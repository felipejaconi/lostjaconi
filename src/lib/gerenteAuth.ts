export const GERENTE_GERAL_EMAIL = "gerente@lostwind.com";

export function isGerenteGeralUser(user: any): boolean {
  if (!user) return false;
  return String(user.email || "").trim().toLowerCase() === GERENTE_GERAL_EMAIL;
}

export function getEffectiveRole(user: any): string {
  if (isGerenteGeralUser(user)) return "gerente";
  return String(user?.role || "");
}
