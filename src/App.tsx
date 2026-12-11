import { LanguageProvider } from "./context/LanguageContext";
import { PhaserGame } from "./PhaserGame";
import { RotateOverlay } from "./components/RotateOverlay";

export function App() {
  return (
    <LanguageProvider>
      <PhaserGame />
      <RotateOverlay />
    </LanguageProvider>
  );
}
