import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

/**
 * Admin-only: approves or rejects a pending profile verification.
 * On approve: sets verification_status = "verified" and is_verified = true.
 * On reject: resets verification_status = "not_submitted" and clears the photo.
 */
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admin only' }, { status: 403 });

    const { profile_id, approved } = await req.json().catch(() => ({}));
    if (!profile_id) return Response.json({ error: 'profile_id is required' }, { status: 400 });

    const profile = await base44.asServiceRole.entities.DatingProfile
      .get(profile_id)
      .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!profile) return Response.json({ error: 'Profile not found' }, { status: 404 });

    const update = approved
      ? { verification_status: 'verified', is_verified: true }
      : { verification_status: 'not_submitted', is_verified: false, verification_photo: '' };

    const updated = await base44.asServiceRole.entities.DatingProfile.update(profile_id, update);
    return Response.json({ success: true, profile: updated });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}