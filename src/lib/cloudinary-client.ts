"use client";

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export interface SignedCloudinaryPayload {
  purpose: "avatar" | "selfie";
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
  publicId: string;
  allowedFormats: string;
  transformation: string;
  maxBytes: number;
}

export interface UploadedCloudinaryImage {
  publicId: string;
  secureUrl: string;
}

/** Validate client file, obtain server upload signature, and upload directly to Cloudinary. */
export async function uploadSignedCloudinaryImage(input: {
  file: File;
  purpose: "avatar" | "selfie";
  maxBytes: number;
}): Promise<UploadedCloudinaryImage> {
  if (!ALLOWED_IMAGE_MIME_TYPES.has(input.file.type)) {
    throw new Error("Image must be a JPG, PNG, or WebP file.");
  }
  if (input.file.size > input.maxBytes) {
    const maxMb = Math.round(input.maxBytes / (1024 * 1024));
    throw new Error(`Image file must be ${maxMb} MB or smaller.`);
  }

  const signRes = await fetch("/api/uploads/sign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      purpose: input.purpose,
      mimeType: input.file.type,
      fileSizeBytes: input.file.size,
    }),
  });

  const signJson = (await signRes.json()) as {
    data?: SignedCloudinaryPayload;
    error?: { message?: string };
  };

  if (!signRes.ok || !signJson.data) {
    throw new Error(
      signJson.error?.message || `Failed to authorize ${input.purpose} upload.`
    );
  }

  const params = signJson.data;
  const formData = new FormData();
  formData.append("file", input.file);
  formData.append("api_key", params.apiKey);
  formData.append("timestamp", String(params.timestamp));
  formData.append("signature", params.signature);
  formData.append("folder", params.folder);
  formData.append("public_id", params.publicId);
  formData.append("allowed_formats", params.allowedFormats);
  formData.append("transformation", params.transformation);

  const uploadRes = await fetch(
    `https://api.cloudinary.com/v1_1/${params.cloudName}/image/upload`,
    {
      method: "POST",
      body: formData,
    }
  );

  const uploadData = (await uploadRes.json()) as {
    secure_url?: string;
    public_id?: string;
    error?: { message?: string };
  };

  if (!uploadRes.ok || !uploadData.secure_url || !uploadData.public_id) {
    throw new Error(uploadData.error?.message || "Cloudinary upload failed.");
  }

  return {
    secureUrl: uploadData.secure_url,
    publicId: uploadData.public_id,
  };
}

/** Delete an authenticated user's uploaded Cloudinary image via server authorization. */
export async function deleteOwnedCloudinaryUpload(publicId: string): Promise<void> {
  const res = await fetch(`/api/uploads/${encodeURIComponent(publicId)}`, {
    method: "DELETE",
  });
  const json = (await res.json()) as { error?: { message?: string } };
  if (!res.ok) {
    throw new Error(json.error?.message || "Failed to delete uploaded image.");
  }
}
