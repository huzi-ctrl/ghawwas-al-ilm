// Single-page entry for the website and the standalone build (scripts/build-web.mjs): the
// same screens as the Next.js routes, switched in place. The address keeps a hash (#dive,
// #report) so the browser's back button and a reload return to the same screen.
import { StrictMode, useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { SheetProvider } from "@/components/chrome/Sheets";
import { GameProvider } from "@/components/GameProvider";
import { NavProvider, type Screen } from "@/components/Nav";
import { CrtOverlay } from "@/components/scene/Scenery";
import { GameScreen } from "@/components/screens/GameScreen";
import { HomeScreen } from "@/components/screens/HomeScreen";
import { ResultsScreen } from "@/components/screens/ResultsScreen";
import { RoomScreen } from "@/components/screens/RoomScreen";
import { DocumentLanguage, LanguageGate } from "@/i18n";

const HASHES: Record<Screen, string> = { home: "", game: "#dive", results: "#report", room: "#room" };

function screenFromHash(): Screen {
  const hash = window.location.hash;
  // A live room: #room, or #room/ABCD for a room's link.
  if (hash === HASHES.room || hash.startsWith("#room/")) return "room";
  return hash === HASHES.game ? "game" : hash === HASHES.results ? "results" : "home";
}

function App() {
  const [screen, setScreen] = useState<Screen>(screenFromHash);
  useEffect(() => {
    const follow = () => {
      setScreen(screenFromHash());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);
  const go = useCallback((next: Screen) => {
    setScreen(next);
    window.scrollTo(0, 0);
    const hash = HASHES[next];
    if (window.location.hash !== hash && !(next === "room" && window.location.hash.startsWith("#room/"))) {
      // A new history entry, so the back button returns to the previous screen.
      history.pushState(null, "", hash || window.location.pathname + window.location.search);
    }
  }, []);
  return (
    <GameProvider>
      <NavProvider value={go}>
        <SheetProvider>
          {screen === "home" && <HomeScreen />}
          {screen === "game" && <GameScreen />}
          {screen === "results" && <ResultsScreen />}
          {screen === "room" && <RoomScreen />}
          <CrtOverlay />
          <DocumentLanguage />
          <LanguageGate />
        </SheetProvider>
      </NavProvider>
    </GameProvider>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
