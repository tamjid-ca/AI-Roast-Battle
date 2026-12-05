"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StatusBanner } from "@/components/ui/feedback";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { UserAvatar } from "@/components/features/profile/user-avatar";
import { ROAST_STYLES, type RoastStyle } from "@/lib/scoring";
import type { ProfileDTO } from "@/repositories/profile.repository";

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const ALLOWED_AVATAR_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

interface ProfileEditorProps {
  initialProfile: ProfileDTO;
}

/** Interactive profile, avatar, roast preference, and privacy editor. */
export function ProfileEditor({ initialProfile }: ProfileEditorProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [displayName, setDisplayName] = React.useState(
    initialProfile.displayName
  );
  const [bio, setBio] = React.useState(initialProfile.bio);
  const [roastPreference, setRoastPreference] = React.useState<RoastStyle>(
    initialProfile.roastPreference
  );
  const [profileVisibility, setProfileVisibility] = React.useState<
    "public" | "followers_only"
  >(initialProfile.privacy.profileVisibility);
  const [allowRandomBattles, setAllowRandomBattles] = React.useState(
    initialProfile.privacy.allowRandomBattles
  );
  const [allowFriendChallenges, setAllowFriendChallenges] = React.useState(
    initialProfile.privacy.allowFriendChallenges
  );
  const [showBattleHistory, setShowBattleHistory] = React.useState(
    initialProfile.privacy.showBattleHistory
  );
  const [avatarUrl, setAvatarUrl] = React.useState<string | null>(
    initialProfile.avatarUrl
  );

  const [savingProfile, setSavingProfile] = React.useState(false);
  const [uploadingAvatar, setUploadingAvatar] = React.useState(false);
  const [statusError, setStatusError] = React.useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const handleSaveProfile = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setStatusError(null);
    setSavingProfile(true);

    try {
      const res = await fetch("/api/profiles/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName,
          bio,
          roastPreference,
          privacy: {
            profileVisibility,
            allowRandomBattles,
            allowFriendChallenges,
            showBattleHistory,
          },
        }),
      });

      const payload = (await res.json()) as {
        error?: { message?: string };
      };

      if (!res.ok) {
        setStatusError(payload.error?.message || "Could not update profile.");
        return;
      }

      toast({
        title: "Profile saved",
        description: "Your preferences and privacy settings are updated.",
        variant: "success",
      });
      router.refresh();
    } catch {
      setStatusError("Network error while saving settings.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setStatusError(null);

    if (!ALLOWED_AVATAR_TYPES.has(file.type)) {
      setStatusError("Avatar must be a JPG, PNG, or WebP image.");
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setStatusError("Avatar file must be 2 MB or smaller.");
      return;
    }

    setUploadingAvatar(true);
    try {
      const signRes = await fetch("/api/uploads/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          purpose: "avatar",
          mimeType: file.type,
          fileSizeBytes: file.size,
        }),
      });

      const signJson = (await signRes.json()) as {
        data?: {
          cloudName: string;
          apiKey: string;
          timestamp: number;
          signature: string;
          folder: string;
          publicId: string;
          allowedFormats: string;
          transformation: string;
        };
        error?: { message?: string };
      };

      if (!signRes.ok || !signJson.data) {
        setStatusError(
          signJson.error?.message || "Failed to authorize avatar upload."
        );
        return;
      }

      const params = signJson.data;
      const formData = new FormData();
      formData.append("file", file);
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
        setStatusError(
          uploadData.error?.message || "Cloudinary upload failed."
        );
        return;
      }

      const saveRes = await fetch("/api/profiles/me/avatar", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          secureUrl: uploadData.secure_url,
          publicId: uploadData.public_id,
        }),
      });

      const saveJson = (await saveRes.json()) as {
        data?: ProfileDTO;
        error?: { message?: string };
      };

      if (!saveRes.ok || !saveJson.data) {
        setStatusError(
          saveJson.error?.message || "Could not persist uploaded avatar."
        );
        return;
      }

      setAvatarUrl(saveJson.data.avatarUrl);
      toast({
        title: "Avatar updated",
        description: "New profile photo saved.",
        variant: "success",
      });
      router.refresh();
    } catch {
      setStatusError("Unexpected error while uploading avatar.");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setStatusError(null);
    setUploadingAvatar(true);
    try {
      const res = await fetch("/api/profiles/me/avatar", {
        method: "DELETE",
      });
      if (!res.ok) {
        setStatusError("Could not remove avatar.");
        return;
      }
      setAvatarUrl(null);
      toast({
        title: "Avatar removed",
        variant: "success",
      });
      router.refresh();
    } catch {
      setStatusError("Network error while removing avatar.");
    } finally {
      setUploadingAvatar(false);
    }
  };

  return (
    <div className="space-y-6">
      {statusError && <StatusBanner variant="error" title={statusError} />}

      {/* Avatar card */}
      <Card className="bg-card">
        <CardHeader>
          <CardTitle>Avatar</CardTitle>
          <CardDescription>
            Upload a JPG, PNG, or WebP image up to 2 MB via signed Cloudinary
            storage.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <UserAvatar
              src={avatarUrl}
              displayName={displayName || initialProfile.username}
              size="lg"
            />
            <div className="space-y-1">
              <p className="font-medium text-foreground">
                @{initialProfile.username}
              </p>
              <p className="text-xs text-muted-foreground">
                Old avatars are automatically destroyed on replacement.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleAvatarSelected}
              className="hidden"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={uploadingAvatar}
              onClick={() => fileInputRef.current?.click()}
            >
              {uploadingAvatar ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Upload className="size-3.5" aria-hidden="true" />
              )}
              Upload Avatar
            </Button>

            {avatarUrl && (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={uploadingAvatar}
                onClick={handleRemoveAvatar}
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
                Remove
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Profile & Privacy form */}
      <form onSubmit={handleSaveProfile} className="space-y-6">
        <Card className="bg-card">
          <CardHeader>
            <CardTitle>Identity & Roast Style</CardTitle>
            <CardDescription>
              Customize how you appear across feeds, leaderboards, and battles.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="profile-display-name">Display Name</Label>
              <Input
                id="profile-display-name"
                required
                maxLength={40}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="profile-bio">Bio</Label>
                <span className="font-mono text-xs text-muted-foreground">
                  {bio.length}/150
                </span>
              </div>
              <Textarea
                id="profile-bio"
                maxLength={150}
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Give the AI and rivals something to work with..."
              />
            </div>

            <div className="space-y-2">
              <Label>Preferred Roast Style</Label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {ROAST_STYLES.map((style) => {
                  const selected = roastPreference === style;
                  return (
                    <button
                      key={style}
                      type="button"
                      onClick={() => setRoastPreference(style)}
                      aria-pressed={selected}
                      className={`rounded-lg border px-3 py-2 text-sm font-medium capitalize transition-colors ${
                        selected
                          ? "border-orange-500/50 bg-orange-500/15 text-orange-300"
                          : "border-border bg-secondary/45 text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {style}
                    </button>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card">
          <CardHeader>
            <CardTitle>Privacy & Challenge Controls</CardTitle>
            <CardDescription>
              Decide who can view your stats and send battle invites.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Profile Visibility</Label>
              <div className="grid grid-cols-2 gap-2 sm:max-w-sm">
                {(["public", "followers_only"] as const).map((vis) => (
                  <button
                    key={vis}
                    type="button"
                    onClick={() => setProfileVisibility(vis)}
                    aria-pressed={profileVisibility === vis}
                    className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                      profileVisibility === vis
                        ? "border-orange-500/50 bg-orange-500/15 text-orange-300"
                        : "border-border bg-secondary/45 text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {vis === "public" ? "Public" : "Followers Only"}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-border bg-secondary/35 p-3">
              <div>
                <p className="text-sm font-medium text-foreground">
                  Allow Random 1v1 Battles
                </p>
                <p className="text-xs text-muted-foreground">
                  Match with open challengers in the arena queue.
                </p>
              </div>
              <input
                type="checkbox"
                checked={allowRandomBattles}
                onChange={(e) => setAllowRandomBattles(e.target.checked)}
                className="size-4 accent-orange-500"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-border bg-secondary/35 p-3">
              <div>
                <p className="text-sm font-medium text-foreground">
                  Allow Friend Challenges
                </p>
                <p className="text-xs text-muted-foreground">
                  Let users send direct 1v1 roast invitations.
                </p>
              </div>
              <input
                type="checkbox"
                checked={allowFriendChallenges}
                onChange={(e) => setAllowFriendChallenges(e.target.checked)}
                className="size-4 accent-orange-500"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-border bg-secondary/35 p-3">
              <div>
                <p className="text-sm font-medium text-foreground">
                  Show Battle History
                </p>
                <p className="text-xs text-muted-foreground">
                  Display past 1v1 outcomes on your public profile.
                </p>
              </div>
              <input
                type="checkbox"
                checked={showBattleHistory}
                onChange={(e) => setShowBattleHistory(e.target.checked)}
                className="size-4 accent-orange-500"
              />
            </label>

            <div className="flex justify-end pt-2">
              <Button
                type="submit"
                variant="flame"
                disabled={savingProfile}
              >
                {savingProfile && (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                )}
                Save Changes
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
