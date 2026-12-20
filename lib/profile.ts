export const MAX_DISPLAY_NAME_LENGTH = 80;
const MAX_SYSTEM_INSTRUCTION_LENGTH = 4000;

export type UserProfile = {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string;
  systemInstruction: string;
};

// `avatar_url` is populated by OAuth providers, so keep custom avatars in
// an app-owned metadata field that provider sign-ins do not replace.
export const CUSTOM_AVATAR_METADATA_KEY = 'custom_avatar_url';

export type ProfileInput = {
  displayName: string;
  avatarUrl?: string;
  systemInstruction: string;
};

export function getProfileMetadata(input: ProfileInput) {
  const displayName = input.displayName.trim();
  const systemInstruction = input.systemInstruction.trim();

  if (displayName.length > MAX_DISPLAY_NAME_LENGTH) {
    throw new Error(`Name must be ${MAX_DISPLAY_NAME_LENGTH} characters or fewer.`);
  }

  if (systemInstruction.length > MAX_SYSTEM_INSTRUCTION_LENGTH) {
    throw new Error(`Custom instructions must be ${MAX_SYSTEM_INSTRUCTION_LENGTH} characters or fewer.`);
  }

  return {
    display_name: displayName,
    [CUSTOM_AVATAR_METADATA_KEY]: input.avatarUrl?.trim() ?? '',
    system_instruction: systemInstruction,
  };
}

export function getUserProfile(user: {
  id: string;
  email?: string;
  user_metadata?: Record<string, unknown>;
}): UserProfile {
  const metadata = user.user_metadata ?? {};

  return {
    id: user.id,
    email: user.email ?? 'user@example.com',
    displayName: typeof metadata.display_name === 'string' ? metadata.display_name : '',
    avatarUrl: typeof metadata[CUSTOM_AVATAR_METADATA_KEY] === 'string'
      ? metadata[CUSTOM_AVATAR_METADATA_KEY]
      : typeof metadata.avatar_url === 'string'
        ? metadata.avatar_url
        : '',
    systemInstruction: typeof metadata.system_instruction === 'string' ? metadata.system_instruction : '',
  };
}
