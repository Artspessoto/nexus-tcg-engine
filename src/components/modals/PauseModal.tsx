import { useState } from "react";
import { ArrowLeft, Flag, Keyboard, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useLanguage } from "@/hooks/useLanguage";

export interface PauseModalProps {
  open: boolean;
  onResume: () => void;
  onForfeit: () => void;
}

function parseControlLine(line: string): { shortcut: string; action: string } {
  const cleaned = line.replace(/^[•\-\s]+/, "");
  const colonIdx = cleaned.indexOf(":");
  if (colonIdx === -1) {
    return { shortcut: "", action: cleaned };
  }
  return {
    shortcut: cleaned.slice(0, colonIdx).trim(),
    action: cleaned.slice(colonIdx + 1).trim(),
  };
}

export function PauseModal({ open, onResume, onForfeit }: PauseModalProps) {
  const { t } = useLanguage();
  const [showControls, setShowControls] = useState(false);

  const pauseText = t.pause_scene;

  const handleClose = () => {
    setShowControls(false);
    onResume();
  };

  const handleForfeit = () => {
    setShowControls(false);
    onForfeit();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) handleClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        onEscapeKeyDown={(event) => {
          if (showControls) {
            event.preventDefault();
            setShowControls(false);
          }
        }}
        className="max-h-[90dvh] max-w-md overflow-y-auto px-6 py-5 tall:px-8 tall:py-7"
      >
        {!showControls ? (
          <div className="flex flex-col items-center gap-5 tall:gap-6">
            <DialogHeader>
              <DialogTitle>{pauseText.paused}</DialogTitle>
              <DialogDescription className="sr-only">
                {pauseText.paused}
              </DialogDescription>
            </DialogHeader>

            <div className="flex w-full flex-col items-center gap-2.5 tall:gap-3">
              <Button
                type="button"
                onClick={handleClose}
                className="font-heading h-11 w-60 cursor-pointer gap-2 rounded-xl border-2 border-[#0c0907] bg-toon-gold text-lg font-normal tracking-wider text-[#14110f] shadow-[0_5px_0_#996600,0_10px_22px_rgba(0,0,0,0.6)] transition hover:bg-[#ffd633] active:translate-y-0.5 tall:h-12 tall:w-64 tall:text-xl"
              >
                <Play className="h-4 w-4 fill-current" />
                {pauseText.resume}
              </Button>

              <Button
                type="button"
                variant="secondary"
                onClick={() => setShowControls(true)}
                className="font-heading h-10 w-60 cursor-pointer gap-2 rounded-xl border-2 border-toon-metal bg-[#151210]/92 text-base font-normal tracking-wider text-foreground shadow-[0_4px_0_#090705,0_8px_16px_rgba(0,0,0,0.5)] transition hover:border-toon-gold hover:bg-[#241f1b] hover:text-white active:translate-y-0.5 tall:h-11 tall:w-64 tall:text-lg"
              >
                <Keyboard className="h-4 w-4 text-toon-gold" />
                {pauseText.controls_btn}
              </Button>

              <Button
                type="button"
                variant="secondary"
                onClick={handleForfeit}
                className="font-heading h-10 w-60 cursor-pointer gap-2 rounded-xl border-2 border-red-500/45 bg-[#1a1111]/92 text-base font-normal tracking-wider text-red-200 shadow-[0_4px_0_#090705,0_8px_16px_rgba(0,0,0,0.5)] transition hover:border-red-400 hover:bg-red-950/70 hover:text-white active:translate-y-0.5 tall:h-11 tall:w-64 tall:text-lg"
              >
                <Flag className="h-4 w-4 text-red-400" />
                {pauseText.forfeit}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4 tall:gap-5">
            <DialogHeader>
              <DialogTitle className="text-xl tall:text-2xl">
                {pauseText.controls_title}
              </DialogTitle>
              <DialogDescription className="sr-only">
                {pauseText.controls_title}
              </DialogDescription>
            </DialogHeader>

            <ul className="flex w-full flex-col gap-2">
              {pauseText.controls.map((line) => {
                const { shortcut, action } = parseControlLine(line);
                return (
                  <li
                    key={line}
                    className="flex items-center justify-between gap-3 rounded-xl border border-toon-metal/35 bg-[#0e0b09]/85 px-3 py-2 text-left text-xs tall:text-sm"
                  >
                    {shortcut && (
                      <kbd className="shrink-0 rounded-md border border-toon-metal/70 bg-[#211c17] px-2 py-0.5 font-sans text-[11px] font-extrabold text-toon-glow shadow-xs tall:text-xs">
                        {shortcut}
                      </kbd>
                    )}
                    <span className="flex-1 text-right font-bold text-[#e5dccb]">
                      {action}
                    </span>
                  </li>
                );
              })}
            </ul>

            <Button
              type="button"
              variant="secondary"
              onClick={() => setShowControls(false)}
              className="font-heading h-10 w-44 cursor-pointer gap-2 rounded-xl border-2 border-toon-metal bg-[#151210]/92 text-base font-normal tracking-wider text-foreground shadow-[0_4px_0_#090705] transition hover:border-toon-gold hover:bg-[#241f1b] hover:text-white active:translate-y-0.5 tall:h-11 tall:w-48 tall:text-lg"
            >
              <ArrowLeft className="h-4 w-4" />
              {pauseText.back}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
