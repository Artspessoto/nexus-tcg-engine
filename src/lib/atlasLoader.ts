export type AtlasKey = "battle_ui" | "monsters" | "supports";

export interface SpriteFrame {
  imageUrl: string;
  sheetW: number;
  sheetH: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface AtlasConfig {
  jsonUrl: string;
  basePath: string;
  imageUrl?: string;
}

interface RawAtlasFrame {
  filename: string;
  frame: { x: number; y: number; w: number; h: number };
}

interface RawAtlasTexture {
  image: string;
  size: { w: number; h: number };
  frames: RawAtlasFrame[];
}

interface RawAtlasJson {
  textures: RawAtlasTexture[];
}

const ATLAS_CONFIGS: Record<AtlasKey, AtlasConfig> = {
  battle_ui: {
    jsonUrl: "/assets/battle/texture.json",
    basePath: "/assets/battle",
    imageUrl: "/assets/battle/texture.webp",
  },
  monsters: {
    jsonUrl: "/assets/battle/illustrations/monsters.json",
    basePath: "/assets/battle/illustrations",
    imageUrl: "/assets/battle/illustrations/monsters.webp",
  },
  supports: {
    jsonUrl: "/assets/battle/illustrations/supports.json",
    basePath: "/assets/battle/illustrations",
  },
};

//store frames already loaded in memory (sync access)
const atlasCache = new Map<AtlasKey, Map<string, SpriteFrame>>();

//deduplicate key (to prevent 20 or more fetchs with loadAtlas method -- all atlas saved from 1 promise)
const pendingLoads = new Map<AtlasKey, Promise<Map<string, SpriteFrame>>>();

//loading for the cache the atlas frame (dont need to do fetch again)
export function getCachedAtlasFrame(
  atlas: AtlasKey,
  frame: string,
): SpriteFrame | undefined {
  return atlasCache.get(atlas)?.get(frame);
}

export async function loadAtlas(
  atlas: AtlasKey,
): Promise<Map<string, SpriteFrame>> {
  const cached = atlasCache.get(atlas);
  if (cached) return cached;

  const inflight = pendingLoads.get(atlas);
  if (inflight) return inflight;

  const config = ATLAS_CONFIGS[atlas];

  const promise = fetch(config.jsonUrl)
    .then((response) => {
      if (!response.ok) {
        throw new Error(`Failed to load atlas "${atlas}": ${response.status}`);
      }
      return response.json() as Promise<RawAtlasJson>;
    })
    .then((data) => {
      const frames = new Map<string, SpriteFrame>();

      for (const texture of data.textures) {
        const imageUrl =
          config.imageUrl ?? `${config.basePath}/${texture.image}`;

        for (const item of texture.frames) {
          frames.set(item.filename, {
            imageUrl,
            sheetW: texture.size.w,
            sheetH: texture.size.h,
            x: item.frame.x,
            y: item.frame.y,
            w: item.frame.w,
            h: item.frame.h,
          });
        }
      }

      atlasCache.set(atlas, frames);
      return frames;
    })
    .finally(() => {
      pendingLoads.delete(atlas);
    });

  pendingLoads.set(atlas, promise);
  return promise;
}
