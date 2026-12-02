import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

/**
 * Resolves the recipient auth user ID for a Match conversation.
 *
 * ChatView calls this when `match.matched_user_id` is null (old-format
 * matches created before checkMutualMatch stored it). The function looks up
 * the matched person's DatingProfile server-side (bypassing RLS), extracts
 * their `created_by_id`, writes it back as `matched_user_id` so future opens
 * skip the lookup, and returns the recipient ID.
 *
 * Security: verifies the caller owns the match (created_by_id === user.id)
 * before resolving. If the matched profile was deleted, returns
 * { recipient_id: null } so the client can show the conversation read-only.
 */
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { match_id } = await req.json().catch(() => ({}));
    if (!match_id) return Response.json({ error: 'match_id is required' }, { status: 400 });

    // Fetch the match via service role (bypasses RLS) but verify ownership
    const match = await base44.asServiceRole.entities.Match
      .get(match_id)
      .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!match) return Response.json({ error: 'Match not found' }, { status: 404 });
    if (match.created_by_id !== user.id) return Response.json({ error: 'Forbidden' }, { status: 403 });

    // If already resolved, return immediately
    if (match.matched_user_id) {
      return Response.json({ recipient_id: match.matched_user_id });
    }

    // Resolve from the matched person's DatingProfile
    if (!match.matched_profile_id) {
      return Response.json({ recipient_id: null, reason: 'No matched profile' });
    }

    const profile = await base44.asServiceRole.entities.DatingProfile
      .get(match.matched_profile_id)
      .catch((e) => (e.status === 404 ? null : Promise.reject(e)));

    if (!profile || !profile.created_by_id) {
      // Profile deleted — conversation is read-only
      return Response.json({ recipient_id: null, reason: 'Profile no longer exists' });
    }

    // Persist for future opens
    await base44.asServiceRole.entities.Match.update(match.id, {
      matched_user_id: profile.created_by_id,
    }).catch(() => {});

    return Response.json({ recipient_id: profile.created_by_id });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}