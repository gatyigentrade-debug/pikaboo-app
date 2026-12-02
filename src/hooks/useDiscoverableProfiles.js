import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { useMyProfile } from "@/hooks/useMyProfile";
import { profileIssues } from "@/utils/profile";

/**
 * Admin-only: fetches ALL raw profiles directly (admin RLS allows full read).
 * Used by the AdminDataQuality page.
 */
export async function fetchAllProfiles() {
  const res = await base44.entities.DatingProfile.list("-created_date", 200);
  return Array.isArray(res) ? res : res?.items || [];
}

/**
 * Regular users: fetches discoverable profiles via the getDiscoverableProfiles
 * backend function, which strips sensitive fields (date_of_birth, latitude,
 * longitude, verification_photo) before returning.
 */
async function fetchDiscoverableProfiles() {
  const res = await base44.functions.invoke("getDiscoverableProfiles", {});
  return res?.data?.profiles || [];
}

/**
 * Single source for every profile feed. The backend function handles
 * filtering (complete, adult, real photo), self-exclusion, and field stripping.
 * myProfile and myIssues come from useMyProfile (the user can read their own
 * profile under the owner-or-admin read RLS).
 */
export default function useDiscoverableProfiles() {
  const { profile: myProfile, isLoading: myProfileLoading, refetch: refetchMine } = useMyProfile();

  const { data: discoverable = [], isLoading, refetch } = useQuery({
    queryKey: ["discoverableProfiles"],
    queryFn: fetchDiscoverableProfiles,
    staleTime: 60_000,
  });

  const eligibleIds = useMemo(() => new Set(discoverable.map((p) => p.id)), [discoverable]);
  const myIssues = useMemo(() => (myProfile ? profileIssues(myProfile) : []), [myProfile]);

  const refresh = async () => {
    await Promise.all([refetch(), refetchMine()]);
  };

  return {
    myProfile,
    myIssues,
    isLoading: isLoading || myProfileLoading,
    discoverable,
    eligibleIds,
    refresh,
  };
}