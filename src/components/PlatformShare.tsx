import { createElement } from "react";

/**
 * The Claude artifact viewer's own Share button. Rendered only in the standalone build
 * (published as an artifact); the Next.js app on Vercel never shows it.
 */
export function PlatformShare() {
  if (process.env.STANDALONE !== "1") return null;
  return createElement("claude-share", { class: "platform-share" });
}
