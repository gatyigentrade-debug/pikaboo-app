import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { toPublicProfile } from '../../shared/publicProfile.ts';

/**
 * Returns public profile data for a list of DatingProfile IDs.
 *
 * Used by the Likes "Sent" tab, which previously called
 * DatingProfile.get(id) directly. Under the owner-or-admin read RLS,
 * that returns 403 for other users' profiles. This function runs as
 * asServiceRole (bypasses RLS) and returns only public fields via the
 * shared toPublicProfile helper — never date_of_birth, latitude,
 * longitude, verification_photo, or created_by_id.
 */
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { profile_ids } = await req.json().catch(() => ({}));
    if (!Array.isArray(profile_ids) || profile_ids.length === 0) {
      return Response.json({ profiles: [] });
    }
    const ids = profile_ids.slice(0, 50);

    const { items: profiles } = await base44.asServiceRole.entities.DatingProfile.filter(
      { id: { $in: ids } },
      { limit: 50 }
    );

    const publicProfiles = (profiles || []).map((p) => toPublicProfile(p));
    return Response.json({ profiles: publicProfiles });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}