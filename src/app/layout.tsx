import type { Metadata, Viewport } from "next";
import "@fontsource/silkscreen/400.css";
import "@fontsource/silkscreen/700.css";
import "@fontsource-variable/pixelify-sans";
import "@fontsource-variable/readex-pro";
import "@fontsource-variable/reem-kufi";
import "@fontsource-variable/baloo-bhaijaan-2";
import "@fontsource-variable/noto-nastaliq-urdu";
import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: { default: "Ghawwas al-Ilm · غوّاص العلم", template: "%s · Ghawwas al-Ilm" },
  description:
    "Ghawwas al-Ilm (غوّاص العلم), a pearl-diving game of Islamic knowledge: seven questions with many right answers. The rarer your answer, the deeper you dive and the finer the pearl you bring up.",
  applicationName: "Ghawwas al-Ilm",
  openGraph: {
    title: "Ghawwas al-Ilm · غوّاص العلم",
    description: "Dive for rare answers about the Qur'an, hadith, scholars, history and Arabic, and bring up a pearl.",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#120c35",
  // On Android the page shrinks above the on-screen keyboard, so the answer box stays visible.
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
