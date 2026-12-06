import "server-only";
import { AppError } from "@/lib/api-response";
import {
  assertOwnedAvatarAsset,
  destroyCloudinaryAsset,
} from "@/lib/cloudinary";
import { followRepository } from "@/repositories/follow.repository";
import { moderationRepository } from "@/repositories/moderation.repository";
import {
  profileRepository,
  type ProfileDTO,
} from "@/repositories/profile.repository";
import type {
  UpdateAvatarInput,
  UpdateProfileInput,
} from "@/validators/profile";

export interface PublicProfileViewDTO {
  profile: Omit<ProfileDTO, "avatarPublicId">;
  isOwner: boolean;
  isRestricted: boolean;
  isBlockedByViewer: boolean;
  social: {
    followerCount: number;
    followingCount: number;
    isFollowing: boolean;
  };
}

function sanitizePublicProfile(
  profile: ProfileDTO,
  isOwner: boolean,
  social: { followerCount: number; followingCount: number; isFollowing: boolean }
): PublicProfileViewDTO {
  const { avatarPublicId: _hidden, ...safeProfile } = profile;
  void _hidden;

  const isRestricted =
    !isOwner &&
    !social.isFollowing &&
    profile.privacy.profileVisibility === "followers_only";

  if (isRestricted) {
    return {
      isOwner: false,
      isRestricted: true,
      isBlockedByViewer: false,
      social,
      profile: {
        ...safeProfile,
        bio: "",
        stats: {
          totalRoastsReceived: 0,
          totalRoastsCreated: 0,
          battleWins: 0,
          battleLosses: 0,
          battleDraws: 0,
          winRate: 0,
          currentStreak: 0,
          bestStreak: 0,
          allTimePoints: 0,
          seasonPoints: 0,
        },
        badges: [],
      },
    };
  }

  return {
    isOwner,
    isRestricted: false,
    isBlockedByViewer: false,
    social,
    profile: safeProfile,
  };
}

export async function getMyProfile(userId: string): Promise<ProfileDTO> {
  const profile = await profileRepository.findByUserId(userId);
  if (!profile) {
    throw new AppError("PROFILE_NOT_FOUND", "Profile not found", 404);
  }
  return profile;
}

export async function getPublicProfile(
  username: string,
  viewerUserId?: string | null
): Promise<PublicProfileViewDTO | null> {
  const profile = await profileRepository.findByUsername(username);
  if (!profile) return null;

  const isOwner = Boolean(viewerUserId && viewerUserId === profile.userId);
  if (!isOwner && viewerUserId) {
    const blocked = await moderationRepository.isBlockedPair(
      viewerUserId,
      profile.userId
    );
    if (blocked) {
      return null;
    }
  }

  const [counts, isFollowing] = await Promise.all([
    followRepository.getFollowCounts(profile.userId),
    viewerUserId && !isOwner
      ? followRepository.isFollowing(viewerUserId, profile.userId)
      : Promise.resolve(false),
  ]);

  return sanitizePublicProfile(profile, isOwner, {
    ...counts,
    isFollowing,
  });
}

export async function updateMyProfile(
  userId: string,
  input: UpdateProfileInput
): Promise<ProfileDTO> {
  const updated = await profileRepository.updateByUserId(userId, input);
  if (!updated) {
    throw new AppError("PROFILE_NOT_FOUND", "Profile not found", 404);
  }
  return updated;
}

export async function updateMyAvatar(
  userId: string,
  input: UpdateAvatarInput
): Promise<ProfileDTO> {
  assertOwnedAvatarAsset({
    userId,
    publicId: input.publicId,
    secureUrl: input.secureUrl,
  });

  const { profile, previousPublicId } =
    await profileRepository.swapAvatarByUserId(userId, {
      avatarUrl: input.secureUrl,
      avatarPublicId: input.publicId,
    });

  if (!profile) {
    throw new AppError("PROFILE_NOT_FOUND", "Profile not found", 404);
  }

  if (previousPublicId && previousPublicId !== input.publicId) {
    await destroyCloudinaryAsset(previousPublicId);
  }

  return profile;
}

export async function removeMyAvatar(userId: string): Promise<ProfileDTO> {
  const { profile, previousPublicId } =
    await profileRepository.swapAvatarByUserId(userId, {
      avatarUrl: null,
      avatarPublicId: null,
    });

  if (!profile) {
    throw new AppError("PROFILE_NOT_FOUND", "Profile not found", 404);
  }

  if (previousPublicId) {
    await destroyCloudinaryAsset(previousPublicId);
  }

  return profile;
}
