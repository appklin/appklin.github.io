/**
 * Menu do administrador. Quem decide é o banco (is_admin() em cada função):
 * esconder a linha em Ajustes é só conveniência.
 */
import type { AccessEvent, UserUsage } from "./access";
import { UserFacingError } from "./records";
import { getSupabase } from "./supabase";

export const EVENTS_PAGE = 300;

function fail(error: { code?: string }): never {
  if (error.code === "42501") throw new UserFacingError("Só o administrador pode ver os acessos.");
  if (error.code === "PGRST202") throw new UserFacingError("Falta rodar o supabase/schema.sql no Supabase (acessos dos usuários).");
  throw new UserFacingError(`Não foi possível carregar os acessos (código ${error.code || "rede"}).`);
}

export async function isAdmin(): Promise<boolean> {
  const { data, error } = await getSupabase().rpc("is_admin");
  if (error) fail(error);
  return data === true;
}

export async function listUsers(user?: string): Promise<UserUsage[]> {
  const { data, error } = await getSupabase().rpc("admin_list_users", user ? { p_user: user } : {});
  if (error) fail(error);
  return (data ?? []) as UserUsage[];
}

export async function listEvents(user: string, before?: number): Promise<AccessEvent[]> {
  const { data, error } = await getSupabase().rpc("admin_user_events", { p_user: user, p_before: before ?? null, p_limit: EVENTS_PAGE });
  if (error) fail(error);
  return (data ?? []) as AccessEvent[];
}

export interface UserNavigation {
  user: UserUsage | null;
  screens: { screen: string; opens: number }[];
  events: AccessEvent[];
}

export async function getNavigation(id: string): Promise<UserNavigation> {
  const [users, screens, events] = await Promise.all([listUsers(id), getSupabase().rpc("admin_user_screens", { p_user: id }), listEvents(id)]);
  if (screens.error) fail(screens.error);
  return { user: users[0] ?? null, screens: (screens.data ?? []) as UserNavigation["screens"], events };
}
