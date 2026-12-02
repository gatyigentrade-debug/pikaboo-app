import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

/**
 * One-time migration: populates `matched_user_id` on existing Match records
 * that were created before the checkMutualMatch enhancement.
 *
 * Old-format matches store an auth user ID in `user_profile_id` and have no
 * `matched_user_id`. This function resolves the matched person's auth user ID
 * from their DatingProfile (matched_profile_id → created_by_id) and writes it
 * back so ChatView can resolve the recipient without reading the other
 * person's profile (which RLS now blocks).
 *
 * Admin-only. Non-destructive: only adds the field where it is missing; never
 * deletes or recreates records, never changes existing IDs or timestamps.
 */
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admin only' }, { status: 403 });

    // Fetch all matched records via service role
    const allMatches = await base44.asServiceRole.entities.Match.filter({ status: 'matched' });
    const matches = Array.isArray(allMatches) ? allMatches : allMatches?.items || [];

    let total = matches.length;
    let alreadySet = 0;
    let updated = 0;
    let skipped = 0;
    let notFound = 0;
    const updates = [];

    for (const match of matches) {
      if (match.matched_user_id) {
        alreadySet++;
        continue;
      }
      if (!match.matched_profile_id) {
        skipped++;
        continue;
      }
      // Look up the matched person's DatingProfile to get their auth user ID
      const profile = await base44.asServiceRole.entities.DatingProfile
        .get(match.matched_profile_id)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!profile || !profile.created_by_id) {
        notFound++;
        continue;
      }
      updates.push({ id: match.id, matched_user_id: profile.created_by_id });
      updated++;
    }

    // Apply updates in batches of 50
    for (let i = 0; i < updates.length; i += 50) {
      const batch = updates.slice(i, i + 50);
      await base44.asServiceRole.entities.Match.bulkUpdate(batch);
    }

    return Response.json({
      success: true,
      summary: { total, alreadySet, updated, skipped, notFound },
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}