import type { CardType } from "./CardTypes";

export type EffectTargetSide = "OWNER" | "OPPONENT" | "BOTH";
export type EffectTrigger =
  | "ON_SUMMON" //effect actives on summon
  | "NEXT_TURN" //effect actives in next turn
  | "ON_DESTROY" //effect actives when card is destroyed
  | "ON_ATTACK" //effect actives when card declared attack
  | "ON_DAMAGE_DEALT"; //effect actives after attack resolution
  //TODO: add other trigger effects and update effect manager

export interface NumericEffect {
  type:
    | "BURN"
    | "HEAL"
    | "BOOST_ATK"
    | "NERF_ATK"
    | "GAIN_MANA"
    | "BOOST_DEF"
    | "NERF_DEF";
  value: number;
  targetSide: EffectTargetSide;
  trigger?: EffectTrigger; //optional for spell and trap, required for effect monster
}

export interface ActionEffect {
  //"BOUNCE" return card to card owner hand
  type: "DESTROY" | "CHANGE_POS" | "REVIVE" | "BOUNCE";
  targetSide: EffectTargetSide;
  value?: number;
  targetType?: CardType;
  trigger?: EffectTrigger;
}

interface UtilityEffect {
  type: "PROTECT" | "NEGATE" | "DRAW_CARD";
  value?: number;
  targetSide?: EffectTargetSide;
  targetType?: CardType;
  trigger?: EffectTrigger;
}

export type CardEffect = ActionEffect | NumericEffect | UtilityEffect;

export type EffectTypes = CardEffect["type"];
