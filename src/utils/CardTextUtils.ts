import type { CardType } from "../types/CardTypes";

export interface ParsedCardDescription {
  lore: string;
  effectTrigger: string;
  effectBody: string;
}

export function parseCardDescription(
  rawDescription: string | undefined,
  cardType: CardType,
): ParsedCardDescription {
  const clean = (rawDescription || "").trim();
  if (!clean) {
    return { lore: "", effectTrigger: "", effectBody: "" };
  }

  let lore = "";
  let effectRaw = "";

  if (clean.includes("\n\n")) {
    const [lorePart, ...restParts] = clean.split("\n\n");
    lore = lorePart.trim();
    effectRaw = restParts.join("\n\n").trim();
  } else if (cardType === "SPELL" || cardType === "TRAP") {
    effectRaw = clean;
  } else {
    lore = clean;
  }

  let effectTrigger = "";
  let effectBody = effectRaw;

  const colonIdx = effectRaw.indexOf(":");
  if (colonIdx > 0 && colonIdx <= 28) {
    effectTrigger = effectRaw.slice(0, colonIdx).trim();
    effectBody = effectRaw.slice(colonIdx + 1).trim();
  }

  return { lore, effectTrigger, effectBody };
}
