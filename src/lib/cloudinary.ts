import "server-only";
import crypto from "node:crypto";
import { v2 as cloudinary } from "cloudinary";
import { AppError } from "@/lib/api-response";
import { getCloudinaryEnv } from "@/lib/env";

const AVATAR_ALLOWED_FORMATS = "jpg,jpeg,png,webp";
const AVATAR_TRANSFORMATION = "c_fill,w_256,h_256,g_face,q_auto,f_auto";
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;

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

/** Generate a server-enforced Cloudinary upload signature scoped to the user's avatar folder. */
export function signUserAvatarUpload(userId: string) {
  const { cloudName, apiKey, apiSecret } = getConfiguredCloudinary();
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = `ai-roast-battle/avatars/${userId}`;
  const publicId = `avatar-${timestamp}-${crypto.randomUUID().slice(0, 8)}`;

  const paramsToSign = {
    allowed_formats: AVATAR_ALLOWED_FORMATS,
    folder,
    public_id: publicId,
    timestamp,
    transformation: AVATAR_TRANSFORMATION,
  };

  const signature = cloudinary.utils.api_sign_request(paramsToSign, apiSecret);

  return {
    cloudName,
    apiKey,
    timestamp,
    signature,
    folder,
    publicId,
    allowedFormats: AVATAR_ALLOWED_FORMATS,
    transformation: AVATAR_TRANSFORMATION,
    maxBytes: AVATAR_MAX_BYTES,
  };
}

/** Verify that a submitted Cloudinary avatar belongs to the authenticated user and cloud. */
export function assertOwnedAvatarAsset(input: {
  userId: string;
  publicId: string;
  secureUrl: string;
}) {
  const { cloudName } = getCloudinaryEnv();
  const expectedPrefix = `ai-roast-battle/avatars/${input.userId}/`;

  if (!input.publicId.startsWith(expectedPrefix)) {
    throw new AppError(
      "INVALID_ASSET_OWNER",
      "Avatar asset does not belong to your account",
      403
    );
  }

  const expectedUrlPrefix = `https://res.cloudinary.com/${cloudName}/image/upload/`;
  if (!input.secureUrl.startsWith(expectedUrlPrefix)) {
    throw new AppError(
      "INVALID_ASSET_URL",
      "Avatar URL must originate from this application's Cloudinary bucket",
      400
    );
  }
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
