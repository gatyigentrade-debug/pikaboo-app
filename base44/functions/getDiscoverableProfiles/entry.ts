import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

/**
 * Returns all discoverable profiles with sensitive fields stripped.
 *
 * The DatingProfile read RLS is owner-or-admin, so regular users cannot list
 * other profiles directly. This function runs as asServiceRole (bypasses RLS),
 * filters to discoverable profiles, and returns ONLY public fields — never
 * date_of_birth, latitude, longitude, or verification_photo.
 */

import { toPublicProfile, isDiscoverable } from '../../shared/publicProfile.ts';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    // Get the current user's profile for distance calculation and self-exclusion
    const { items: myProfiles } = await base44.asServiceRole.entities.DatingProfile.filter(
      { created_by_id: user.id },
      { limit: 1, sort: '-created_date' }
    );
    const myProfile = myProfiles?.[0] || null;

    // List all profiles via service role (bypasses RLS)
    const all = await base44.asServiceRole.entities.DatingProfile.list('-created_date', 200);
    const profiles = Array.isArray(all) ? all : all?.items || [];

    // Filter to discoverable, exclude self, map to public shape
    const discoverable = profiles
      .filter((p) => p.created_by_id !== user.id)
      .filter(isDiscoverable)
      .map((p) => toPublicProfile(p, myProfile));

    return Response.json({ profiles: discoverable });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}