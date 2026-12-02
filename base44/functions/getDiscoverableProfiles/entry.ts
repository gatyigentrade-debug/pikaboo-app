import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

/**
 * Returns all discoverable profiles with sensitive fields stripped.
 *
 * The DatingProfile read RLS is owner-or-admin, so regular users cannot list
 * other profiles directly. This function runs as asServiceRole (bypasses RLS),
 * filters to discoverable profiles, and returns ONLY public fields — never
 * date_of_birth, latitude, longitude, or verification_photo.
 */

const MIN_AGE = 18;

function firstName(name) {
  return (name || '').trim().split(/\s+/)[0] || '';
}

function ageFromDob(dateOfBirth) {
  if (!dateOfBirth) return null;
  const parts = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(dateOfBirth));
  const birth = parts
    ? new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]))
    : new Date(dateOfBirth);
  if (Number.isNaN(birth.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const monthDiff = now.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < birth.getDate())) age -= 1;
  return age >= 0 && age < 120 ? age : null;
}

function isAdult(dateOfBirth) {
  const age = ageFromDob(dateOfBirth);
  return age !== null && age >= MIN_AGE;
}

function realPhotos(profile) {
  return (profile?.photos || []).filter((url) => typeof url === 'string' && url.trim());
}

function hasSavedLocation(profile) {
  const lat = Number(profile?.latitude);
  const lng = Number(profile?.longitude);
  return Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0);
}

function isDiscoverable(profile) {
  if (!realPhotos(profile).length) return false;
  if (!firstName(profile?.name)) return false;
  if (!profile?.date_of_birth) return false;
  if (!isAdult(profile.date_of_birth)) return false;
  if (!profile?.gender) return false;
  if (!(profile?.city || '').trim() && !hasSavedLocation(profile)) return false;
  return true;
}

function isVerifiedProfile(profile) {
  return profile?.is_verified === true && profile?.verification_status === 'verified';
}

function distanceBetween(from, to) {
  if (!hasSavedLocation(from) || !hasSavedLocation(to)) return null;
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(Number(to.latitude) - Number(from.latitude));
  const dLng = toRad(Number(to.longitude) - Number(from.longitude));
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(Number(from.latitude))) * Math.cos(toRad(Number(to.latitude))) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(a)));
}

function toPublicProfile(profile, viewer) {
  return {
    id: profile.id,
    created_by_id: profile.created_by_id,
    name: firstName(profile.name),
    age: ageFromDob(profile.date_of_birth),
    gender: profile.gender,
    photos: realPhotos(profile),
    bio: profile.bio || '',
    interests: profile.interests || [],
    city: profile.city || '',
    braai_starter: profile.braai_starter || '',
    home_language: profile.home_language || '',
    favorite_kota_spot: profile.favorite_kota_spot || '',
    sports_team: profile.sports_team || '',
    braai_role: profile.braai_role || '',
    dream_date_location: profile.dream_date_location || '',
    cant_live_without: profile.cant_live_without || '',
    spirit_animal: profile.spirit_animal || '',
    looking_for: profile.looking_for || '',
    is_verified: isVerifiedProfile(profile),
    verification_status: profile.verification_status || 'not_submitted',
    is_online: profile.is_online || false,
    distanceKm: viewer ? distanceBetween(viewer, profile) : null,
  };
}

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