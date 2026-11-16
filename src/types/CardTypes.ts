import type { CardEffect } from "./EffectTypes";

export type CardType = "MONSTER" | "EFFECT_MONSTER" | "SPELL" | "TRAP";
export type CardLocation = "HAND" | "FIELD" | "GRAVEYARD" | "DECK";

export type PassiveEffect =
  | "LIFESTEAL" //damage dealt (amount exceeding <atk x atk> resolution) heals the owner card 
  | "PIERCING" //damage exceeding the defense hits the opponent's LP
  | "TAUNT" //opponents cannot target other monsters for attacks (protect allies)
  | "IMMUNE_SPELLS"; //build immunity against the effects of spells
  //TODO: add other passives

export interface CardData {
  id: string;
  type: CardType;
  nameKey?: string; //optional since spells and traps don't yet have translations
  descriptionKey?: string; //optional since spells and traps don't yet have translations
  atk?: number;
  def?: number;
  effects?: CardEffect;
  passive?: PassiveEffect[];
  manaCost: number;
  imageKey: string;
  atlasKey?: string;
  width?: number;
  height?: number;
}
