import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";

/**
 * Give the Realtime connection the signed-in player's token before any channel joins.
 *
 * A channel's join message carries whatever token the Realtime client holds at the moment
 * `subscribe()` is called. On a fresh page load the session is still being read from the
 * cookie, so without this the join goes out with the anon key: Postgres Changes then checks
 * RLS as `anon` and silently drops every row a policy reserves for `authenticated` (incoming
 * challenges, friend requests, queue matches), and private channels refuse the join.
 */
export async function authorizeRealtime(supabase: SupabaseClient): Promise<void> {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) await supabase.realtime.setAuth(token);
    else await supabase.realtime.setAuth();
  } catch {
    // Join anyway; supabase-js pushes the token to joined channels when the session arrives.
  }
}

/**
 * Open a channel once Realtime is authorized, for use in an effect. `open` builds and
 * subscribes the channel; the returned function is the effect's cleanup.
 */
export function openAuthorizedChannel(supabase: SupabaseClient, open: () => RealtimeChannel): () => void {
  let channel: RealtimeChannel | null = null;
  let closed = false;
  void authorizeRealtime(supabase).then(() => {
    if (!closed) channel = open();
  });
  return () => {
    closed = true;
    if (channel) void supabase.removeChannel(channel);
  };
}
