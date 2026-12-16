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

function preloadImage(url: string): Promise<void> {
  if (typeof Image === "undefined") return Promise.resolve();

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      if (typeof img.decode === "function") {
        void img.decode().catch(() => {}).finally(resolve);
      } else {
        resolve();
      }
    };
    img.onerror = () => resolve();
    img.src = url;
  });
}

//loading for the cache the atlas frame (dont need to do fetch again)
export function getCachedAtlasFrame(
  atlas: AtlasKey,
  frame: string,
): SpriteFrame | undefined {
  return atlasCache.get(atlas)?.get(frame);
}

export function preloadAllAtlases(): Promise<void> {
  const keys: AtlasKey[] = ["battle_ui", "monsters", "supports"];
  return Promise.allSettled(keys.map((key) => loadAtlas(key))).then(() => {});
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
    .then(async (data) => {
      const frames = new Map<string, SpriteFrame>();
      const imageUrls = new Set<string>();

      for (const texture of data.textures) {
        const imageUrl =
          config.imageUrl ?? `${config.basePath}/${texture.image}`;
        imageUrls.add(imageUrl);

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

      //wait for the backing webp sheet(s) to decode so sprites render atomically with card text
      await Promise.all(Array.from(imageUrls, preloadImage));

      atlasCache.set(atlas, frames);
      return frames;
    })
    .finally(() => {
      pendingLoads.delete(atlas);
    });

  pendingLoads.set(atlas, promise);
  return promise;
}
