export type SocialPlatformId = "youtube" | "instagram" | "facebook" | "x" | "snapchat";

export const SOCIAL_PLATFORM_OPTIONS: Array<{
  id: SocialPlatformId;
  label: string;
  placeholder: string;
}> = [
  {
    id: "youtube",
    label: "YouTube",
    placeholder: "https://youtube.com/@yourchannel",
  },
  {
    id: "instagram",
    label: "Instagram",
    placeholder: "https://instagram.com/yourhandle",
  },
  {
    id: "facebook",
    label: "Facebook",
    placeholder: "https://facebook.com/yourpage",
  },
  {
    id: "x",
    label: "X (Twitter)",
    placeholder: "https://x.com/yourhandle",
  },
  {
    id: "snapchat",
    label: "Snapchat",
    placeholder: "https://snapchat.com/add/yourhandle",
  },
];

export function normalizeSocialPlatform(raw: string): SocialPlatformId {
  const clean = raw.trim().toLowerCase();
  if (clean.includes("youtube") || clean === "yt") return "youtube";
  if (clean.includes("instagram") || clean === "ig") return "instagram";
  if (clean.includes("facebook") || clean === "fb") return "facebook";
  if (clean === "x" || clean.includes("twitter")) return "x";
  if (clean.includes("snap")) return "snapchat";
  return "instagram";
}

export function SocialBrandIcon({
  platform,
  className = "h-4 w-4",
}: {
  platform: string;
  className?: string;
}) {
  const id = normalizeSocialPlatform(platform);

  switch (id) {
    case "youtube":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="currentColor">
          <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
        </svg>
      );

    case "instagram":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="currentColor">
          <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
        </svg>
      );

    case "facebook":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="currentColor">
          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
        </svg>
      );

    case "x":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="currentColor">
          <path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z" />
        </svg>
      );

    case "snapchat":
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="currentColor">
          <path d="M12.04 2c2.99.04 5.29 2.02 5.48 5.24.05.92-.05 1.85-.14 2.47.34.14.84.12 1.17-.02.27-.11.6-.07.83.1.33.24.42.68.21 1.02-.17.28-.56.45-.94.59-.35.13-.77.26-.88.53-.08.2.02.45.14.66.68 1.15 1.81 2.03 3.16 2.38.45.12.76.54.7.99-.07.51-.59.89-1.25.99-.6.09-1.15.22-1.36.47-.14.17-.15.46-.18.77-.04.46-.43.82-.89.82-.28 0-.62-.12-.97-.24-.42-.14-.89-.29-1.4-.24-.59.06-1.08.42-1.61.81-.67.49-1.43 1.05-2.55 1.05h-.11c-1.11 0-1.88-.56-2.55-1.05-.53-.39-1.02-.75-1.61-.81-.51-.05-.98.1-1.4.24-.35.12-.69.24-.97.24-.46 0-.85-.36-.89-.82-.03-.31-.04-.6-.18-.77-.21-.25-.76-.38-1.36-.47-.66-.1-1.18-.48-1.25-.99-.06-.45.25-.87.7-.99 1.35-.35 2.48-1.23 3.16-2.38.12-.21.22-.46.14-.66-.11-.27-.53-.4-.88-.53-.38-.14-.77-.31-.94-.59-.21-.34-.12-.78.21-1.02.23-.17.56-.21.83-.1.33.14.83.16 1.17.02-.09-.62-.19-1.55-.14-2.47C6.69 4.02 9 2.04 12.04 2Z" />
        </svg>
      );
  }
}
