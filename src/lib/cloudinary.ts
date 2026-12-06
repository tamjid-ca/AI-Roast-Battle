import "server-only";
import crypto from "node:crypto";
import { v2 as cloudinary } from "cloudinary";
import { AppError } from "@/lib/api-response";
import { getCloudinaryEnv } from "@/lib/env";

export const UPLOAD_ALLOWED_FORMATS = "jpg,jpeg,png,webp";
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export const SELFIE_MAX_BYTES = 5 * 1024 * 1024;

const AVATAR_TRANSFORMATION = "c_fill,w_256,h_256,g_face,q_auto,f_auto";
const SELFIE_TRANSFORMATION = "c_limit,w_1024,h_1024,q_auto,f_auto";

export type UploadPurpose = "avatar" | "selfie";

function getConfiguredCloudinary() {
  const { cloudName, apiKey, apiSecret } = getCloudinaryEnv();
  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });
  return { cloudName, apiKey, apiSecret };
}

function getUploadPreset(purpose: UploadPurpose) {
  if (purpose === "selfie") {
    return {
      folderGroup: "selfies",
      prefix: "selfie",
      transformation: SELFIE_TRANSFORMATION,
      maxBytes: SELFIE_MAX_BYTES,
    } as const;
  }

  return {
    folderGroup: "avatars",
    prefix: "avatar",
    transformation: AVATAR_TRANSFORMATION,
    maxBytes: AVATAR_MAX_BYTES,
  } as const;
}

/** Generate a server-enforced Cloudinary upload signature scoped to userId and upload purpose. */
export function signUserImageUpload(userId: string, purpose: UploadPurpose) {
  const { cloudName, apiKey, apiSecret } = getConfiguredCloudinary();
  const preset = getUploadPreset(purpose);
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = `ai-roast-battle/${preset.folderGroup}/${userId}`;
  const publicId = `${preset.prefix}-${timestamp}-${crypto.randomUUID().slice(0, 8)}`;

  const paramsToSign = {
    allowed_formats: UPLOAD_ALLOWED_FORMATS,
    folder,
    public_id: publicId,
    timestamp,
    transformation: preset.transformation,
  };

  const signature = cloudinary.utils.api_sign_request(paramsToSign, apiSecret);

  return {
    purpose,
    cloudName,
    apiKey,
    timestamp,
    signature,
    folder,
    publicId,
    allowedFormats: UPLOAD_ALLOWED_FORMATS,
    transformation: preset.transformation,
    maxBytes: preset.maxBytes,
  };
}

/** Backwards-compatible helper for avatar uploads. */
export function signUserAvatarUpload(userId: string) {
  return signUserImageUpload(userId, "avatar");
}

/** Generate a server-enforced Cloudinary upload signature scoped to the user's selfie folder. */
export function signUserSelfieUpload(userId: string) {
  return signUserImageUpload(userId, "selfie");
}

/** Verify that a submitted Cloudinary upload belongs to the authenticated user and bucket. */
export function assertOwnedUploadAsset(input: {
  userId: string;
  purpose: UploadPurpose;
  publicId: string;
  secureUrl: string;
}) {
  const { cloudName } = getCloudinaryEnv();
  const folderGroup = input.purpose === "selfie" ? "selfies" : "avatars";
  const expectedPrefix = `ai-roast-battle/${folderGroup}/${input.userId}/`;
  const label = input.purpose === "selfie" ? "Selfie" : "Avatar";

  if (
    input.publicId.includes("..") ||
    input.publicId.includes("\\") ||
    input.publicId.includes("?") ||
    input.publicId.includes("#") ||
    !input.publicId.startsWith(expectedPrefix)
  ) {
    throw new AppError(
      "INVALID_ASSET_OWNER",
      `${label} asset does not belong to your account`,
      403
    );
  }

  const expectedUrlPrefix = `https://res.cloudinary.com/${cloudName}/image/upload/`;
  if (
    !input.secureUrl.startsWith(expectedUrlPrefix) ||
    !input.secureUrl.includes(`/${input.publicId}`)
  ) {
    throw new AppError(
      "INVALID_ASSET_URL",
      `${label} URL must originate from your account folder in this application's Cloudinary bucket`,
      400
    );
  }
}

/** Verify that a submitted Cloudinary avatar belongs to the authenticated user and cloud. */
export function assertOwnedAvatarAsset(input: {
  userId: string;
  publicId: string;
  secureUrl: string;
}) {
  assertOwnedUploadAsset({ ...input, purpose: "avatar" });
}

/** Verify that a submitted Cloudinary selfie belongs to the authenticated user and cloud. */
export function assertOwnedSelfieAsset(input: {
  userId: string;
  publicId: string;
  secureUrl: string;
}) {
  assertOwnedUploadAsset({ ...input, purpose: "selfie" });
}

/** Validate ownership of a Cloudinary publicId requested for deletion. */
export function assertDeletableUserAsset(
  userId: string,
  rawPublicId: string
): string {
  let decoded: string;
  try {
    decoded = decodeURIComponent(rawPublicId).trim();
  } catch {
    throw new AppError("INVALID_ASSET_ID", "Malformed asset identifier", 400);
  }

  const allowedAvatarPrefix = `ai-roast-battle/avatars/${userId}/`;
  const allowedSelfiePrefix = `ai-roast-battle/selfies/${userId}/`;

  if (
    !decoded ||
    decoded.includes("..") ||
    (!decoded.startsWith(allowedAvatarPrefix) &&
      !decoded.startsWith(allowedSelfiePrefix))
  ) {
    throw new AppError(
      "INVALID_ASSET_OWNER",
      "You are only authorized to delete your own uploaded assets",
      403
    );
  }

  return decoded;
}

/** Delete an obsolete or removed Cloudinary image safely on the server. */
export async function destroyCloudinaryAsset(publicId: string): Promise<void> {
  if (!publicId) return;
  try {
    getConfiguredCloudinary();
    await cloudinary.uploader.destroy(publicId, {
      resource_type: "image",
      invalidate: true,
    });
  } catch (error) {
    console.error("Failed to destroy Cloudinary asset:", publicId, error);
  }
}
