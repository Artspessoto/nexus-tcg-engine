import {
  AI_CONFIG,
  ASSUMED_DEF_WHEN_IS_FACEDOWN,
  DEFENSIVE_EFFECTS,
  EFFECTS_REQUIRING_TARGET,
  OFFENSIVE_EFFECTS,
} from "../../../constants/AIConfig";
import { LAYOUT_CONFIG } from "../../../constants/LayoutConfig";
import type { IBattleContext } from "../../../interfaces/IBattleContext";
import type { Card } from "../../../objects/Card";
import type { CardData } from "../../../types/CardTypes";
import type {
  ActionEffect,
  CardEffect,
  EffectTypes,
  NumericEffect,
} from "../../../types/EffectTypes";
import type {
  FieldSnapshot,
  SupportScorer,
} from "../../../types/StrategyTypes";
import { EffectAnalyzer } from "../analyzers/EffectAnalyzer";
import { FieldAnalyzer } from "../analyzers/FieldAnalyzer";
import { BaseEvaluator } from "../core/BaseEvaluator";
import { ActionScorer } from "../scorers/ActionScorer";
import { CombatScorer } from "../scorers/CombatScorer";
import { ResourceScorer } from "../scorers/ResourceScorer";

export class MediumEvaluator extends BaseEvaluator {
  private actionScorer: ActionScorer;
  private resourceScorer: ResourceScorer;
  private combatScorer: CombatScorer;

  private readonly supportScorers: Partial<Record<EffectTypes, SupportScorer>>;

  constructor(context: IBattleContext) {
    super(context);

    this.actionScorer = new ActionScorer(context);
    this.resourceScorer = new ResourceScorer(context);
    this.combatScorer = new CombatScorer(context);

    this.supportScorers = {
      BURN: (val) => this.resourceScorer.scoreBurnEffect(val),
      HEAL: () => this.resourceScorer.scoreHealEffect(),
      DRAW_CARD: () => this.resourceScorer.scoreDrawEffect(),
      GAIN_MANA: (val) => this.resourceScorer.scoreManaEffect(val),

      DESTROY: (_, eff, snap, p) =>
        this.actionScorer.scoreDestroyEffect(
          eff as ActionEffect,
          snap,
          p?.target,
        ),
      REVIVE: (_, eff, snap) =>
        this.actionScorer.scoreReviveEffect(
          eff as ActionEffect,
          snap,
          (supportCard: Card) => this.evaluateSupportPlay(supportCard, snap),
        ),
      BOUNCE: (_, __, snap, p) =>
        this.actionScorer.scoreBounceEffect(snap, p?.target),

      CHANGE_POS: (_, __, snap, p) =>
        this.combatScorer.scoreChangePosEffect(snap, p?.target),
      BOOST_ATK: (_, eff, snap, p) =>
        this.combatScorer.scoreAtkShift(eff as NumericEffect, snap, p?.target),
      NERF_ATK: (_, eff, snap, p) =>
        this.combatScorer.scoreAtkShift(eff as NumericEffect, snap, p?.target),
      BOOST_DEF: (_, eff, snap, p) =>
        this.combatScorer.scoreDefShift(eff as NumericEffect, snap, p?.target),
      NERF_DEF: (_, eff, snap, p) =>
        this.combatScorer.scoreDefShift(eff as NumericEffect, snap, p?.target),
    };
  }

  public override getBestTarget(
    effect: CardEffect,
    snapshot: FieldSnapshot,
  ): Card | null {
    const { npcMonsters } = snapshot;

    const category = this.getEffectCategory(effect.type);

    switch (category) {
      case "OFFENSIVE":
        return this.getOffensiveTarget(effect, snapshot);
      case "DEFENSIVE":
        return this.getDefensiveTarget(npcMonsters, effect);
      case "REVIVE":
        return this.getReviveTarget(effect as ActionEffect, snapshot);
      default:
        return null;
    }
  }

  private getEffectCategory(
    type: EffectTypes,
  ): "OFFENSIVE" | "DEFENSIVE" | "REVIVE" | "NONE" {
    if (OFFENSIVE_EFFECTS.includes(type)) return "OFFENSIVE";
    if (DEFENSIVE_EFFECTS.includes(type)) return "DEFENSIVE";
    if (type == "REVIVE") return "REVIVE";
    return "NONE";
  }

  private getOffensiveTarget(
    effect: CardEffect,
    snapshot: FieldSnapshot,
  ): Card | null {
    const { playerMonsters, playerSupports, npcMonsters, advantage } = snapshot;

    if (
      (effect.type == "DESTROY" || effect.type == "BOUNCE") &&
      (effect.targetType == "SPELL" || effect.targetType == "TRAP")
    ) {
      const validOptions = playerSupports.filter(
        (s) => s !== null && s.getType() == effect.targetType,
      );

      if (validOptions.length == 0) return null;

      //priorize face down cards
      return validOptions.sort(
        (a, b) => (b.isFaceDown ? 1 : 0) - (a.isFaceDown ? 1 : 0),
      )[0];
    }

    if (playerMonsters.length == 0) return null;

    //npc best attacker
    const npcBestMonster = FieldAnalyzer.getStrongestMonsterTarget(
      npcMonsters,
      "ATK",
    );
    const npcMaxAtk = npcBestMonster?.getCardData().atk || 0;
    const effectValue = effect.value || 0;

    const getEffectiveStat = (card: Card) => {
      if (card.isFaceDown) return ASSUMED_DEF_WHEN_IS_FACEDOWN;
      return card.isDefMode
        ? card.getCardData().def || 0
        : card.getCardData().atk || 0;
    };

    // enemy danger
    const sortedEnemies = [...playerMonsters].sort(
      (a, b) => getEffectiveStat(b) - getEffectiveStat(a),
    );

    if (
      (effect.type == "DESTROY" || effect.type == "BOUNCE") &&
      effect.targetType?.includes("MONSTER")
    ) {
      const invincibles = FieldAnalyzer.getInvincibleMonsters(
        this.context,
        "PLAYER",
      );
      if (invincibles.length > 0) {
        return invincibles.sort(
          (a, b) => getEffectiveStat(b) - getEffectiveStat(a),
        )[0];
      }
      return sortedEnemies[0] || null;
    }

    if (effect.type == "CHANGE_POS") {
      for (const target of sortedEnemies) {
        //NPC with advantage and strong monster in field (proative action)
        if (target.isFaceDown && advantage.isWinning && npcMaxAtk >= 55) {
          return target;
        }

        //Enemy monster strong in attack but weak in def
        if (target.isAtkMode && (target.getCardData().def || 0) < npcMaxAtk) {
          return target;
        }

        //Enemy monster strong in def but weak in atk
        if (
          target.isDefMode &&
          !target.isFaceDown &&
          (target.getCardData().atk || 0) < npcMaxAtk
        ) {
          return target;
        }
      }
    }

    //filtered monster to apply nerf effect
    const candidates =
      effect.type === "NERF_ATK"
        ? sortedEnemies.filter((m) => !m.isFaceDown && m.isAtkMode)
        : effect.type === "NERF_DEF"
          ? sortedEnemies.filter((m) => !m.isFaceDown && m.isDefMode)
          : sortedEnemies;

    if (candidates.length === 0) return null;

    for (const target of candidates) {
      const targetPowerStat = getEffectiveStat(target);

      if (
        targetPowerStat > npcMaxAtk &&
        targetPowerStat - effectValue < npcMaxAtk
      ) {
        return target;
      }
    }

    return candidates[0];
  }

  private getDefensiveTarget(npcMonsters: Card[], effect: CardEffect) {
    if (effect.type == "BOOST_DEF") {
      //priority for monster in def position; if there're none, selects the one with higher def
      const defMonsters = npcMonsters.filter(
        (m) => m.isDefMode && !m.isFaceDown,
      );
      if (defMonsters.length > 0) {
        return FieldAnalyzer.getStrongestMonsterTarget(defMonsters, "DEF");
      }
      return FieldAnalyzer.getStrongestMonsterTarget(npcMonsters, "DEF");
    }

    if (effect.type === "BOOST_ATK") {
      const atkMonsters = npcMonsters.filter(
        (m) => m.isAtkMode && !m.isFaceDown,
      );
      return (
        FieldAnalyzer.getStrongestMonsterTarget(atkMonsters, "ATK") || null
      );
    }

    return FieldAnalyzer.getStrongestMonsterTarget(npcMonsters, "ATK") || null;
  }

  private getReviveTarget(
    effect: ActionEffect,
    snapshot: FieldSnapshot,
  ): Card | null {
    const targetType = effect.targetType;
    const advantage = snapshot.advantage;

    const validTargets = EffectAnalyzer.analyzeRevivePotential(
      this.context,
      effect.targetSide || "OWNER",
      targetType,
    );

    if (!validTargets) return null;

    if (targetType?.includes("MONSTER")) {
      return EffectAnalyzer.getBestMonsterToRevive(validTargets, advantage);
    } else {
      let bestTarget: Card | null = null;
      let bestScore = -99999;

      for (const support of validTargets) {
        if (support.getType().includes("MONSTER")) continue;
        const score = this.evaluateSupportPlay(support, snapshot);

        if (score > bestScore) {
          bestScore = score;
          bestTarget = support;
        }
      }

      return bestScore > 0 ? bestTarget : null;
    }
  }

  protected evaluateMonsterPlay(
    card: Card,
    snapshot: FieldSnapshot,
    mode: "ATK" | "DEF" = "ATK",
  ): number {
    const cardData = card.getCardData();
    const monsterStat: "ATK" | "DEF" = mode;

    //monster power
    const powerValue =
      monsterStat == "ATK" ? cardData.atk || 0 : cardData.def || 0;

    let actionScore = 15 + powerValue * 0.6;

    if (snapshot.npcMonsters.length < 2)
      actionScore += this.getHandFullRelief(snapshot);

    actionScore += this.evaluateSlotManagement(card, snapshot);
    actionScore += this.evaluateTacticalSynergy(card, snapshot, monsterStat);
    actionScore += this.evaluateThreatResponse(card, snapshot, monsterStat);
    actionScore += this.evaluateFirstTurnMonsterSetup(
      cardData,
      snapshot,
      monsterStat,
    );

    //agressive potential
    if (monsterStat == "ATK" && snapshot.playerMonsters.length > 0) {
      const strongestEnemy = FieldAnalyzer.getStrongestMonsterTarget(
        snapshot.playerMonsters,
        "ATK",
      );
      if (
        strongestEnemy &&
        cardData.atk! > (strongestEnemy.getCardData().atk || 0)
      ) {
        const overPower =
          (cardData.atk || 0) - (strongestEnemy.getCardData().atk || 0);

        //treatment to prevent overkill play
        if (overPower > 30) {
          actionScore += 15;
        } else {
          actionScore += 35;
        }
      }
    }

    if (monsterStat === "ATK" && cardData.effects?.trigger === "ON_SUMMON") {
      const effect = cardData.effects;
      const target = this.getBestTarget(effect, snapshot);
      const hasValidTarget =
        !EFFECTS_REQUIRING_TARGET.includes(effect.type) || target !== null;

      if (hasValidTarget) {
        const scorer = this.supportScorers[effect.type];
        const effectScore = scorer
          ? scorer(effect.value || 0, effect, snapshot, { target })
          : 0;

        if (effectScore > 0) {
          actionScore += Math.min(effectScore * 0.7, 70);
        }
      }
    }

    actionScore += this.evaluateManaEfficiency(cardData, snapshot, actionScore);
    actionScore -= this.getCardCost(card, snapshot);

    return actionScore;
  }

  private evaluateManaEfficiency(
    data: CardData,
    snapshot: FieldSnapshot,
    currentScore: number,
  ): number {
    const { currentMana, synergies, advantage, npcMonsters, npcHandCards } =
      snapshot;

    if (currentMana <= 0 || npcMonsters.length === 0) return 0;

    const ratio = data.manaCost / currentMana;
    const remainingMana = currentMana - data.manaCost;
    let value = 0;

    const isSafe = !advantage.isThreatened || synergies.hasKillTraps;

    //reactive priority: if AI is not under threat, save mana resources
    if (isSafe) {
      //check available mana to use strong card in next turn
      const nextTurnGoal = npcHandCards.find((c) => {
        const cost = c.getCardData().manaCost;
        return cost > currentMana && cost <= currentMana + 2;
      });

      if (nextTurnGoal) {
        const goalCost = nextTurnGoal.getCardData().manaCost;
        if (remainingMana + 2 < goalCost) {
          value -= 35;
        }
      } else if (ratio >= 0.5 && advantage.isWinning) {
        value -= 25;
      }

      if (advantage.isWinning) {
        value -= 15;
      } else if (ratio > 0.8 && currentScore < 40) {
        value -= 10;
      }
    }

    if (remainingMana >= 2 && synergies.hasKillTraps) value += 15;

    return value;
  }

  private evaluateSlotManagement(
    cardToPlay: Card,
    snapshot: FieldSnapshot,
  ): number {
    const { npcMonsters, currentLP: npcLP, advantage, playerLP } = snapshot;
    const cardAtk = cardToPlay.getCardData().atk || 0;
    const criticalLP = LAYOUT_CONFIG.GAME_STATE.BASE_LP / 3;

    //if all slots are available (encourages to play)
    if (npcMonsters.length == 0) return 25;

    if (npcMonsters.length == 3) return -50;

    //last slot available
    const isBoardLocking = npcMonsters.length === 2;

    //lethal analysis
    if (playerLP <= criticalLP) return isBoardLocking ? 20 : 10;

    //check stronger option into hand
    const hasStrongerMonsterInHand = snapshot.npcHandCards.some(
      (c) =>
        c !== cardToPlay &&
        c.getType().includes("MONSTER") &&
        (c.getCardData().atk || 0) >= cardAtk + 15,
    );

    if (isBoardLocking && hasStrongerMonsterInHand && !advantage.isThreatened) {
      return -80;
    }

    //overkill: player has <= 1 monster e npc has advantage
    if (
      snapshot.playerMonsters.length <= 1 &&
      !advantage.isThreatened &&
      npcMonsters.length >= 2 &&
      cardAtk < 45
    ) {
      return -60;
    }

    const isWeakCard = cardAtk < 38;

    //if AI is winning and try play weak card (prevents this case)
    if (advantage.isWinning && isWeakCard) {
      //prevent fill the last slot with weak card
      if (isBoardLocking) return -80;

      //if is second or first monster, medium penality
      return -30;
    }

    //defense urgency (AI with low LP or is under threat)
    if (advantage.isThreatened || npcLP <= criticalLP) {
      return isWeakCard && isBoardLocking ? -15 : 15;
    }

    //default management to prevents all monster slots from being filled
    return isBoardLocking && isWeakCard ? -50 : 0;
  }

  private evaluateThreatResponse(
    card: Card,
    snapshot: FieldSnapshot,
    mode: "ATK" | "DEF",
  ): number {
    const { advantage, playerMonsters, npcMonsters } = snapshot;
    const cardData = card.getCardData();

    if (!advantage.isThreatened) return 0;

    if (mode === "DEF") {
      const strongestEnemyAtk = this.getStrongestEnemyAtk(snapshot);
      const isSolidDefense = cardData.def! > strongestEnemyAtk;

      if (isSolidDefense) return 40;

      const hasDefense = npcMonsters.length > 0;
      return hasDefense ? -15 : 15;
    }

    //if mode is "ATK" verify if AI monster can destroy threat
    const strongestEnemy = FieldAnalyzer.getStrongestMonsterTarget(
      playerMonsters,
      "ATK",
    );
    const enemyAtk = strongestEnemy?.getCardData().atk || 0;

    if ((cardData.atk ?? 0) > enemyAtk) {
      return 50;
    }

    return -25;
  }

  private evaluateTacticalSynergy(
    card: Card,
    snapshot: FieldSnapshot,
    mode: "ATK" | "DEF",
  ): number {
    const { synergies, playerMonsters } = snapshot;
    const cardData = card.getCardData();
    let finalScore = 0;

    //logic bait (try to bait player with weakness monster)
    if (synergies.hasKillTraps && mode === "ATK" && (cardData.atk || 0) < 35) {
      finalScore += 20;
    }

    if (mode !== "ATK") return finalScore;

    const strongestEnemy = FieldAnalyzer.getStrongestMonsterTarget(
      playerMonsters,
      "ATK",
    );

    if (!strongestEnemy || strongestEnemy.isFaceDown) return finalScore;

    const enemyAtk = strongestEnemy.getCardData().atk || 0;
    const enemyDef = strongestEnemy.getCardData().def || 0;
    const myAtk = cardData.atk || 0;

    // synergy with buffs and nerfs (atk)
    if (synergies.atkModifiers.length > 0) {
      const bestMod = Math.max(
        ...synergies.atkModifiers.map(
          (m) => m.getCardData().effects?.value || 0,
        ),
      );
      //if npc monster is weak against other card (but wins with buff/nerf)
      if (myAtk <= enemyAtk && myAtk + bestMod > enemyAtk) {
        finalScore += 45;
      }
    }

    //change position
    if (synergies.posModifiers.length > 0) {
      //npc monster is weak against player's monster DEF, but wins with change pos
      if (myAtk <= enemyAtk && myAtk > enemyDef) {
        finalScore += 50;
      }
    }

    return finalScore;
  }

  protected evaluateSupportPlay(
    card: Card,
    snapshot: FieldSnapshot,
    params?: { target?: Card | null },
  ): number {
    const effect = card.getCardData().effects;
    if (!effect) return 0;

    const cardCost = this.getCardCost(card, snapshot);
    const handRelief =
      card.location === "HAND" ? this.getHandFullRelief(snapshot) : 0;

    if (card.getType() === "TRAP" && card.location === "HAND") {
      if (snapshot.npcSupports.length >= 3) return -50;
      const baseTrapSet = 30;
      const firstTurnTrapBonus =
        this.isFirstTurn() && snapshot.npcSupports.length === 0 ? 15 : 0;
      return baseTrapSet + firstTurnTrapBonus - cardCost + handRelief;
    }

    //no battle phase on turn 1, avoid wasting offensive attack buffs before combat is possible
    if (this.isFirstTurn() && effect.type === "BOOST_ATK") {
      return 0;
    }

    //dont apply effects in wrong situations
    if (EFFECTS_REQUIRING_TARGET.includes(effect.type) && !params?.target)
      return 0;

    const effectValue = effect.value || 0;

    const scorer = this.supportScorers[effect.type];

    const baseScore = scorer
      ? scorer(effectValue, effect, snapshot, params)
      : AI_CONFIG.SCORES.BASE_MOVE;

    if (baseScore <= 0) {
      if (handRelief > 0) {
        const isSafeUtility = ["HEAL", "GAIN_MANA", "BOOST_DEF"].includes(
          effect.type,
        );
        if (isSafeUtility) return handRelief;
      }
      return 0;
    }

    return baseScore - cardCost + handRelief;
  }

  protected evaluateAttack(
    attacker: Card,
    snapshot: FieldSnapshot,
    target?: Card | null,
  ): number {
    //direct attack
    if (!target) return AI_CONFIG.SCORES.GAME_CHANGER;

    const attackerValue = attacker.getCardData().atk || 0;
    const targetData = target.getCardData();

    const targetDef = target.isFaceDown
      ? ASSUMED_DEF_WHEN_IS_FACEDOWN
      : (targetData.def ?? 0);

    const targetValue = (target.isAtkMode ? targetData.atk : targetDef) ?? 0;

    if (target.isFaceDown) {
      const availableAttackers = snapshot.npcMonsters.filter(
        (m) => !m.isFaceDown && m.isAtkMode && !m.hasAttacked,
      );
      const isWeakestAttacker = availableAttackers.every(
        (m) => (m.getCardData().atk || 0) >= attackerValue,
      );

      if (availableAttackers.length > 1) {
        //use the weakest monster to test enemy def
        if (isWeakestAttacker) return 120;
        //attack with strongest monster is a high risk (target with effect or high defense)
        else return -30;
      } else {
        //if npc has a unique monster in field, safe attack priority
        if (attackerValue < ASSUMED_DEF_WHEN_IS_FACEDOWN + 15) {
          return -20;
        }
      }
    }

    const hasUnknownThreats = snapshot.playerSupports.length > 0;
    const trapFear = hasUnknownThreats && attackerValue >= 55 ? -40 : 0;

    //NPC monster with advantage against the player's monster (atk > atk || atk > def) and prevents overkill
    if (attackerValue > targetValue) {
      let score = 200;

      const overKillLimit = 40;
      if (attackerValue - targetValue > overKillLimit) {
        score -= 50;
      }

      return score + trapFear;
    }

    //equal 1x1
    else if (attackerValue == targetValue) {
      //prevent unnecessary attack
      if (target.isDefMode) {
        return -50;
      }

      if (snapshot.synergies.hasKillTraps) {
        return 60;
      }

      //prevents attack if player has any support in field
      if (hasUnknownThreats) {
        return -90;
      }

      const finalPrediction =
        FieldAnalyzer.continueWithAdvantageAfterCombatTrade(
          this.context,
          target.isDefMode,
        );

      if (finalPrediction.hasAdvantage) {
        return 40;
      } else if (finalPrediction.hasDisadvantage) {
        return -70;
      } else {
        return -25;
      }
    }

    return -100;
  }

  protected override evaluateEffectActivation(
    card: Card,
    snapshot: FieldSnapshot,
    target?: Card | null,
  ): number {
    return this.evaluateSupportPlay(card, snapshot, { target });
  }

  protected override evaluatePositionChange(
    card: Card,
    _snapshot: FieldSnapshot,
  ): number {
    if (card.isAtkMode) return 45;
    return 85;
  }

  private isFirstTurn(): boolean {
    return this.context.gameState.currentTurn === 1;
  }

  private evaluateFirstTurnMonsterSetup(
    cardData: CardData,
    snapshot: FieldSnapshot,
    mode: "ATK" | "DEF",
  ): number {
    if (!this.isFirstTurn()) return 0;

    const isOnSummon = cardData.effects?.trigger === "ON_SUMMON";
    const atk = cardData.atk || 0;
    const def = cardData.def || 0;

    //there is no battle phase on first turn: favor solid defenders and avoid exposing fragile attack monsters
    if (mode === "DEF" && !isOnSummon && def >= 30) {
      return 15;
    }

    if (
      mode === "ATK" &&
      !isOnSummon &&
      atk < 35 &&
      !snapshot.synergies.hasKillTraps
    ) {
      return -20;
    }

    return 0;
  }

  private getHandFullRelief(snapshot: FieldSnapshot): number {
    const maxHand = this.context.getHand("OPPONENT").maxHandSize;
    return snapshot.npcHandCards.length >= maxHand
      ? AI_CONFIG.FIELD.HAND_FULL_RELIEF
      : 0;
  }

  private getCardCost(card: Card, snapshot: FieldSnapshot): number {
    if (card.location !== "HAND") return 0;
    const maxHand = this.context.getHand("OPPONENT").maxHandSize;
    //full hand condition resets card cost to unlock hand
    if (snapshot.npcHandCards.length >= maxHand) return 0;
    return AI_CONFIG.SCORES.CARD_COST;
  }
}
