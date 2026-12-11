import { useCallback, useEffect, useState } from "react";
import { LanguageProvider } from "./context/LanguageContext";
import { PhaserGame } from "./PhaserGame";
import { RotateOverlay } from "./components/RotateOverlay";
import { MainMenu } from "./screens/MainMenu";
import type { PhaserLaunchConfig } from "./game/createPhaserGame";
import type { Difficulty } from "./types/GameTypes";

type ScreenState =
  | { view: "menu" }
  | { view: "phaser"; launchConfig: PhaserLaunchConfig };

export function App() {
  const [screen, setScreen] = useState<ScreenState>({ view: "menu" });

  useEffect(() => {
    const loader = document.getElementById("loading-overlay");
    if (!loader) return;

    loader.classList.add("is-hidden");
    const timer = window.setTimeout(() => loader.remove(), 300);
    return () => window.clearTimeout(timer);
  }, []);

  const handleStartGame = useCallback((difficulty: Difficulty) => {
    setScreen({ view: "phaser", launchConfig: { mode: "game", difficulty } });
  }, []);

  const handleStartTutorial = useCallback(() => {
    setScreen({ view: "phaser", launchConfig: { mode: "tutorial" } });
  }, []);

  const handleReturnToMenu = useCallback(() => {
    setScreen({ view: "menu" });
  }, []);

  return (
    <LanguageProvider>
      {screen.view === "menu" ? (
        <MainMenu
          onStartGame={handleStartGame}
          onStartTutorial={handleStartTutorial}
        />
      ) : (
        <PhaserGame
          launchConfig={screen.launchConfig}
          onReturnToMenu={handleReturnToMenu}
        />
      )}
      <RotateOverlay />
    </LanguageProvider>
  );
}
