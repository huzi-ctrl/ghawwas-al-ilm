"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { SheetProvider } from "@/components/chrome/Sheets";
import { GameProvider } from "@/components/GameProvider";
import { NavProvider, SCREEN_PATHS, type Screen } from "@/components/Nav";
import { CrtOverlay } from "@/components/scene/Scenery";
import { DocumentLanguage, LanguageGate } from "@/i18n";

export function Providers({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const go = useCallback(
    (screen: Screen) => {
      router.push(SCREEN_PATHS[screen]);
      window.scrollTo(0, 0);
    },
    [router]
  );
  return (
    <GameProvider>
      <NavProvider value={go}>
        <SheetProvider>
          {children}
          <CrtOverlay />
          <DocumentLanguage />
          <LanguageGate />
        </SheetProvider>
      </NavProvider>
    </GameProvider>
  );
}
