import { ASSUMED_DEF_WHEN_IS_FACEDOWN } from "../../../constants/AIConfig";
import type { IBattleContext } from "../../../interfaces/IBattleContext";
import { Card } from "../../../objects/Card";
import type { GameSide } from "../../../types/GameTypes";

export class FieldAnalyzer {
  public static getPlayableCards(hand: Card[], currentMana: number): Card[] {
    return hand.filter((card) => card.getCardData().manaCost <= currentMana);
  }

  public static getBestSupportOption(
    hand: Card[],
    currentMana: number,
  ): Card | null {
    const supports = this.getPlayableCards(hand, currentMana).filter(
      (c) => c.getType() === "SPELL" || c.getType() === "TRAP",
    );

    if (supports.length === 0) return null;

    return [...supports].sort(
      (a, b) => b.getCardData().manaCost - a.getCardData().manaCost,
    )[0];
  }

  public static getMostEfficientMonster(
    hand: Card[],
    currentMana: number,
  ): Card | null {
    const playableOptions = this.getPlayableCards(hand, currentMana);

    return (
      [...playableOptions].sort((a, b) => {
        const x =
          ((a.getCardData().atk || 0) + (a.getCardData().def || 0)) /
          (a.getCardData().manaCost + 1);
        const y =
          ((b.getCardData().atk || 0) + (b.getCardData().def || 0)) /
          (b.getCardData().manaCost + 1);

        return y - x;
      })[0] || null
    );
  }

  public static getStrongestMonsterOptionOnHand(
    hand: Card[],
    currentMana: number,
    option: "ATK" | "DEF",
  ): Card | void {
    const monsters = this.getPlayableCards(hand, currentMana).filter((card) =>
      card.getType().includes("MONSTER"),
    );

    if (monsters.length == 0) return;

    if (option == "ATK") {
      return [...monsters].sort(
        (a, b) => (b.getCardData().atk || 0) - (a.getCardData().atk || 0),
      )[0];
    } else {
      return [...monsters].sort(
        (a, b) => (b.getCardData().def || 0) - (a.getCardData().def || 0),
      )[0];
    }
  }

  public static getValidFieldCards(fieldList: (Card | null)[]): Card[] {
    return fieldList.filter((card): card is Card => card !== null);
  }

  public static getValidTriggerCards(
    side: GameSide,
    context: IBattleContext,
  ): Card[] {
    const effectMonsters = context.field.monsterSlots[side].filter(
      (c): c is Card => c?.getType() == "EFFECT_MONSTER",
    );
    const supports = context.field.spellSlots[side].filter(
      (c): c is Card => c?.getType() == "TRAP",
    );

    const validResponse = [...effectMonsters, ...supports];

    return validResponse;
  }

  public static getWeaknessPlayerTarget(
    playerMonsters: (Card | null)[],
  ): Card | null {
    const activeMonsters = playerMonsters.filter(
      (monster): monster is Card => monster !== null && !monster.isFaceDown,
    );

    if (activeMonsters.length == 0) return null;

    return [...activeMonsters].sort(
      (a, b) => (a.getCardData().atk || 0) - (b.getCardData().atk || 0),
    )[0];
  }

  public static getStrongestMonsterTarget(
    monsterList: (Card | null)[],
    option: "ATK" | "DEF" = "ATK",
  ): Card | null {
    const activeMonsters = monsterList.filter(
      (monster): monster is Card => monster !== null && !monster.isFaceDown,
    );

    if (activeMonsters.length == 0) return null;

    return [...activeMonsters].sort((a, b) => {
      const valA =
        option === "ATK" ? a.getCardData().atk || 0 : a.getCardData().def || 0;
      const valB =
        option === "ATK" ? b.getCardData().atk || 0 : b.getCardData().def || 0;
      return valB - valA;
    })[0];
  }

  public static getPlayerMonstersField(
    playerMonsters: (Card | null)[],
  ): Card[] | null {
    const activeMonsters = playerMonsters.filter(
      (monster): monster is Card => monster !== null && !monster.isFaceDown,
    );

    if (activeMonsters.length == 0) return null;

    return activeMonsters;
  }

  public static getSimpleFieldSideAdvantage(context: IBattleContext): number {
    const npcAtk = context.field.monsterSlots.OPPONENT.reduce(
      (acc, card) => acc + (card?.getCardData().atk || 0),
      0,
    );
    const playerAtk = context.field.monsterSlots.PLAYER.reduce(
      (acc, card) => acc + (card?.getCardData().atk || 0),
      0,
    );

    return npcAtk - playerAtk;
  }

  public static getInvincibleMonsters(
    context: IBattleContext,
    side: GameSide,
  ): Card[] {
    const myMonsters = this.getValidFieldCards(
      context.field.monsterSlots[side],
    );
    const opponentSide = side == "PLAYER" ? "OPPONENT" : "PLAYER";
    const opponentMonsters = this.getValidFieldCards(
      context.field.monsterSlots[opponentSide],
    );

    const opponentMaxAtk = opponentMonsters.reduce((max, card) => {
      if (card.hasAttacked) return max;

      const canFightInAtk =
        card.isAtkMode ||
        (!card.hasChangedPosition &&
          context.gameState.currentTurn > card.setTurn);

      if (!canFightInAtk) return max;

      const atk = card.getCardData().atk || 0;
      return atk > max ? atk : max;
    }, 0);

    return myMonsters.filter((monster) => {
      if (monster.isFaceDown) {
        return ASSUMED_DEF_WHEN_IS_FACEDOWN > opponentMaxAtk;
      }

      if (monster.isDefMode)
        return (monster.getCardData().def || 0) >= opponentMaxAtk;

      return (monster.getCardData().atk || 0) > opponentMaxAtk;
    });
  }

  //it does no focus on cards quality in hand
  public static simpleHandAdvantage(context: IBattleContext): number {
    const npcHand = context.getHand("OPPONENT").hand.length;
    const playerHand = context.getHand("PLAYER").hand.length;

    return npcHand - playerHand;
  }

  public static getDefensiveAdvantageLevel(context: IBattleContext): number {
    const npcMonsters = this.getValidFieldCards(
      context.field.monsterSlots.OPPONENT,
    );
    const playerMonsters = this.getValidFieldCards(
      context.field.monsterSlots.PLAYER,
    );

    // AI knows the DEF of its own monsters even when set face-down in DEF mode
    const npcDef = npcMonsters.reduce(
      (max, card) => Math.max(max, card.getCardData().def || 0),
      0,
    );
    const playerAtk =
      this.getStrongestMonsterTarget(playerMonsters, "ATK")?.getCardData()
        .atk || 0;

    return npcDef - playerAtk;
  }

  public static hasNumericMonstersAdvantage(context: IBattleContext): boolean {
    const npcCount = this.getValidFieldCards(
      context.field.monsterSlots.OPPONENT,
    ).length;
    const playerCount = this.getValidFieldCards(
      context.field.monsterSlots.PLAYER,
    ).length;

    return npcCount > playerCount;
  }

  public static hasNumericSupportAdvantage(context: IBattleContext): number {
    const npcCount = this.getValidFieldCards(
      context.field.spellSlots.OPPONENT,
    ).length;
    const playerCount = this.getValidFieldCards(
      context.field.spellSlots.PLAYER,
    ).length;

    return npcCount - playerCount;
  }

  public static getGraveyardCards(context: IBattleContext, side: GameSide) {
    return this.getValidFieldCards(context.field.graveyardSlot[side]);
  }

  public static continueWithAdvantageAfterCombatTrade(
    context: IBattleContext,
    isTargetInDefense: boolean,
  ) {
    const npcMonsters = this.getValidFieldCards(
      context.field.monsterSlots.OPPONENT,
    );
    const playerMonsters = this.getValidFieldCards(
      context.field.monsterSlots.PLAYER,
    );

    // equal monsters atk x atk (destroy both => NPC and player lost 1)
    // equal monsters atk x def (destroy attacker => NPC lost 1)
    const npcCountAfter = npcMonsters.length - 1;
    const playerCountAfter = isTargetInDefense
      ? playerMonsters.length
      : playerMonsters.length - 1;

    return {
      hasDisadvantage: npcCountAfter === 0 && playerCountAfter > 0,
      hasAdvantage: npcCountAfter >= playerCountAfter,
    };
  }
}
