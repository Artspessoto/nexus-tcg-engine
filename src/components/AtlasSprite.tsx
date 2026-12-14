import {
  getCachedAtlasFrame,
  loadAtlas,
  type AtlasKey,
  type SpriteFrame,
} from "@/lib/atlasLoader";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";

export interface AtlasSpriteProps {
  atlas: AtlasKey;
  frame: string;
  className?: string;
}

interface SpriteLoaded {
  key: string;
  sprite: SpriteFrame | null;
}

export function AtlasSprite({ atlas, frame, className }: AtlasSpriteProps) {
  //sync (loading from the cache)
  const cached = getCachedAtlasFrame(atlas, frame);

  //stores the loaded sprite + key (which sprite it belongs)
  const [loaded, setLoaded] = useState<SpriteLoaded | null>(null);

  const cacheKey = `${atlas}:${frame}`;

  //try to catch the sprite from cache then check load state
  const sprite = cached ?? (loaded?.key === cacheKey ? loaded.sprite : null);

  useEffect(() => {
    if (cached) return;

    //for cleanup
    let cancelled = false;

    void loadAtlas(atlas)
      .then((frames) => {
        if (!cancelled) {
          setLoaded({ key: cacheKey, sprite: frames.get(frame) ?? null });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoaded({ key: cacheKey, sprite: null });
        }
      });

    //if user close the window or change to other card (before fetch been done) set to true (killing old promise) to other card loading in useEffect just "reset" and create a new promise to no show wrong sprite on screen
    return () => {
      cancelled = true;
    };
  }, [atlas, frame, cached, cacheKey]);

  if (!sprite) {
    return (
      <div className={cn("h-full w-full", className)} aria-hidden="true" />
    );
  }

  const sizeX = (sprite.sheetW / sprite.w) * 100;
  const sizeY = (sprite.sheetH / sprite.h) * 100;
  const posX =
    sprite.sheetW === sprite.w
      ? 0
      : (sprite.x / (sprite.sheetW - sprite.w)) * 100;
  const posY =
    sprite.sheetH === sprite.h
      ? 0
      : (sprite.y / (sprite.sheetH - sprite.h)) * 100;

  return (
    <div
      aria-hidden="true"
      className={cn("h-full w-full bg-no-repeat", className)}
      style={{
        backgroundImage: `url(${sprite.imageUrl})`,
        backgroundSize: `${sizeX}% ${sizeY}%`,
        backgroundPosition: `${posX}% ${posY}%`,
      }}
    />
  );
}
