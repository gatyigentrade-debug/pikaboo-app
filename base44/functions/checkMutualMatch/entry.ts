import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

/**
 * Checks whether a like is mutual and, if so, creates Match records for BOTH
 * users. The client can only create records with its own created_by_id (RLS),
 * so the mirror record for the other person must be created server-side via
 * asServiceRole.
 *
 * Called from Home.jsx after a SwipeLike is persisted. Returns { matched: true,
 * match } when the other person already liked the current user.
 */
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { liked_profile_id } = await req.json().catch(() => ({}));
    if (!liked_profile_id) return Response.json({ error: 'liked_profile_id is required' }, { status: 400 });

    // Get the current user's dating profile
    const { items: myProfiles } = await base44.asServiceRole.entities.DatingProfile.filter(
      { created_by_id: user.id },
      { limit: 1, sort: '-created_date' }
    );
    const myProfile = myProfiles?.[0];
    if (!myProfile) return Response.json({ matched: false, reason: 'No profile' });

    // Check if a match already exists between these two profiles (idempotency)
    // Check if a match already exists (idempotency). The third condition
    // catches old-format matches where user_profile_id was an auth user ID
    // rather than a DatingProfile ID — created_by_id is always the owner's
    // auth user ID in both formats.
    const existingMatches = await base44.asServiceRole.entities.Match.filter({
      $or: [
        { user_profile_id: myProfile.id, matched_profile_id: liked_profile_id },
        { user_profile_id: liked_profile_id, matched_profile_id: myProfile.id },
        { created_by_id: user.id, matched_profile_id: liked_profile_id },
      ],
      status: 'matched',
    });
    if (existingMatches && existingMatches.length > 0) {
      const myMatch = existingMatches.find((m) => m.created_by_id === user.id) || existingMatches[0];
      return Response.json({ matched: true, match: myMatch });
    }

    // Check for a reverse like (the other person already liked me)
    const reverseLikes = await base44.asServiceRole.entities.SwipeLike.filter({
      liker_profile_id: liked_profile_id,
      liked_profile_id: myProfile.id,
    });

    if (!reverseLikes || reverseLikes.length === 0) {
      return Response.json({ matched: false });
    }

    // Mutual match! Get the matched person's profile for their name/photo
    const matchedProfile = await base44.asServiceRole.entities.DatingProfile
      .get(liked_profile_id)
      .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!matchedProfile) return Response.json({ matched: false, reason: 'Matched profile not found' });

    // Create the liker's match record (current user's perspective)
    const myMatch = await base44.asServiceRole.entities.Match.create({
      user_profile_id: myProfile.id,
      matched_profile_id: liked_profile_id,
      matched_user_id: matchedProfile.created_by_id,
      matched_name: matchedProfile.name,
      matched_photo: matchedProfile.photos?.[0] || '',
      status: 'matched',
      created_by_id: user.id,
    });

    // Create the mirror match record for the matched person (their perspective)
    await base44.asServiceRole.entities.Match.create({
      user_profile_id: liked_profile_id,
      matched_profile_id: myProfile.id,
      matched_user_id: user.id,
      matched_name: myProfile.name,
      matched_photo: myProfile.photos?.[0] || '',
      status: 'matched',
      created_by_id: matchedProfile.created_by_id,
    });

    return Response.json({ matched: true, match: myMatch });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}