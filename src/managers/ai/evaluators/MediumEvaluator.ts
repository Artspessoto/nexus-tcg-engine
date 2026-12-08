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
      BURN: (val, _, snap) => this.resourceScorer.scoreBurnEffect(val, snap),
      HEAL: () => this.resourceScorer.scoreHealEffect(),
      DRAW_CARD: (val) => this.resourceScorer.scoreDrawEffect(val || 1),
      GAIN_MANA: (val, _, snap) => this.resourceScorer.scoreManaEffect(val, snap),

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
    if (type === "REVIVE") return "REVIVE";
    return "NONE";
  }

  private getOffensiveTarget(
    effect: CardEffect,
    snapshot: FieldSnapshot,
  ): Card | null {
    const { playerMonsters, playerSupports, npcMonsters, advantage } = snapshot;

    if (
      (effect.type === "DESTROY" || effect.type === "BOUNCE") &&
      (effect.targetType === "SPELL" || effect.targetType === "TRAP")
    ) {
      const validOptions = playerSupports.filter(
        (s) => s !== null && s.getType() === effect.targetType,
      );

      if (validOptions.length === 0) return null;

      //prioritize face down cards
      return validOptions.sort(
        (a, b) => (b.isFaceDown ? 1 : 0) - (a.isFaceDown ? 1 : 0),
      )[0];
    }

    if (playerMonsters.length === 0) return null;

    // Ready NPC best attacker
    const readyNpcAttackers = npcMonsters.filter(
      (m) => !m.isFaceDown && m.isAtkMode && !m.hasAttacked,
    );
    const npcMaxAtk =
      readyNpcAttackers.length > 0
        ? Math.max(...readyNpcAttackers.map((m) => m.getCardData().atk || 0))
        : 0;
    const effectValue = effect.value || 0;

    const getEffectiveStat = (card: Card) => {
      if (card.isFaceDown) return ASSUMED_DEF_WHEN_IS_FACEDOWN;
      return card.isDefMode
        ? card.getCardData().def || 0
        : card.getCardData().atk || 0;
    };

    const sortedEnemies = [...playerMonsters].sort(
      (a, b) => getEffectiveStat(b) - getEffectiveStat(a),
    );

    if (
      (effect.type === "DESTROY" || effect.type === "BOUNCE") &&
      effect.targetType?.includes("MONSTER")
    ) {
      // 1. Prioritize face-up TAUNT blocking a lethal line
      const tauntBlocker = sortedEnemies.find(
        (m) => !m.isFaceDown && m.getCardData().passive?.includes("TAUNT"),
      );
      if (tauntBlocker) {
        const remaining = playerMonsters.filter((m) => m !== tauntBlocker);
        const totalAtk = readyNpcAttackers.reduce(
          (sum, m) => sum + (m.getCardData().atk || 0),
          0,
        );
        if (remaining.length === 0 && totalAtk >= snapshot.playerLP) {
          return tauntBlocker;
        }
      }

      // 2. Prioritize invincible monsters (with LIFESTEAL tie-break)
      const invincibles = FieldAnalyzer.getInvincibleMonsters(
        this.context,
        "PLAYER",
      );
      if (invincibles.length > 0) {
        return invincibles.sort((a, b) => {
          const lsA = a.getCardData().passive?.includes("LIFESTEAL") ? 15 : 0;
          const lsB = b.getCardData().passive?.includes("LIFESTEAL") ? 15 : 0;
          return getEffectiveStat(b) + lsB - (getEffectiveStat(a) + lsA);
        })[0];
      }
      return sortedEnemies[0] || null;
    }

    if (effect.type === "CHANGE_POS") {
      if (this.isFirstTurn() || npcMaxAtk === 0) return null;

      for (const target of sortedEnemies) {
        // NPC with advantage and strong monster in field (proactive flip on face-down)
        if (target.isFaceDown && advantage.isWinning && npcMaxAtk >= 55) {
          return target;
        }

        // Enemy monster strong in attack, weak in def -> flip to DEF to destroy it
        if (
          target.isAtkMode &&
          !target.isFaceDown &&
          (target.getCardData().atk || 0) >= npcMaxAtk &&
          (target.getCardData().def || 0) < npcMaxAtk
        ) {
          return target;
        }

        // Enemy monster strong in def, weak in atk -> flip to ATK to destroy it
        if (
          target.isDefMode &&
          !target.isFaceDown &&
          (target.getCardData().def || 0) >= npcMaxAtk &&
          (target.getCardData().atk || 0) < npcMaxAtk
        ) {
          return target;
        }
      }

      // Explicit null prevents falling through and wasting CHANGE_POS on unkillable targets
      return null;
    }

    // Filter monsters for NERF_ATK / NERF_DEF
    const candidates =
      effect.type === "NERF_ATK"
        ? sortedEnemies.filter((m) => !m.isFaceDown && m.isAtkMode)
        : effect.type === "NERF_DEF"
          ? sortedEnemies.filter((m) => !m.isFaceDown && m.isDefMode)
          : sortedEnemies;

    if (candidates.length === 0) return null;

    // 1. Prefer target where nerf flips combat from loss/draw into a win
    for (const target of candidates) {
      const targetPowerStat = getEffectiveStat(target);
      if (
        targetPowerStat >= npcMaxAtk &&
        targetPowerStat - effectValue < npcMaxAtk
      ) {
        return target;
      }
    }

    // 2. For NERF_ATK, allow targeting a weaker enemy ONLY if it unlocks lethal LP damage
    if (effect.type === "NERF_ATK" && npcMaxAtk > 0) {
      for (const target of candidates) {
        const enemyAtk = target.getCardData().atk || 0;
        const projectedDmg = Math.max(
          0,
          npcMaxAtk - Math.max(0, enemyAtk - effectValue),
        );
        if (projectedDmg >= snapshot.playerLP) {
          return target;
        }
      }
      return null;
    }

    if (effect.type === "NERF_DEF") return null;

    return candidates[0];
  }

  private getDefensiveTarget(npcMonsters: Card[], effect: CardEffect) {
    if (effect.type === "BOOST_DEF") {
      // AI knows its own monsters set in DEF mode (which enter face-down by game rules)
      const defMonsters = npcMonsters.filter((m) => m.isDefMode);
      if (defMonsters.length === 0) return null;
      return [...defMonsters].sort(
        (a, b) => (b.getCardData().def || 0) - (a.getCardData().def || 0),
      )[0];
    }

    if (effect.type === "BOOST_ATK") {
      const atkMonsters = npcMonsters.filter(
        (m) => m.isAtkMode && !m.isFaceDown && !m.hasAttacked,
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
      monsterStat === "ATK" ? cardData.atk || 0 : cardData.def || 0;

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

    // Passive bonuses on summon
    if (cardData.passive?.includes("TAUNT") && monsterStat === "DEF") {
      actionScore += snapshot.advantage.isThreatened ? 20 : 10;
    }
    if (
      cardData.passive?.includes("LIFESTEAL") &&
      monsterStat === "ATK" &&
      snapshot.npcLP < LAYOUT_CONFIG.GAME_STATE.BASE_LP
    ) {
      actionScore += 15;
    }

    // Open-board pressure & lethal check (Turn 2+)
    if (
      monsterStat === "ATK" &&
      !this.isFirstTurn() &&
      snapshot.playerMonsters.length === 0
    ) {
      const readyFieldAtk = snapshot.npcMonsters
        .filter((m) => !m.isFaceDown && m.isAtkMode && !m.hasAttacked)
        .reduce((sum, m) => sum + (m.getCardData().atk || 0), 0);
      const totalDirectDamage = readyFieldAtk + (cardData.atk || 0);

      if (totalDirectDamage >= snapshot.playerLP) {
        actionScore += 120;
      } else if (snapshot.npcMonsters.length < 2 && (cardData.atk || 0) >= 35) {
        actionScore += 20;
      }
    }

    //agressive potential
    if (monsterStat === "ATK" && snapshot.playerMonsters.length > 0) {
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
      if (
        effect.type === "DRAW_CARD" &&
        this.context.gameState.getDeckCount("OPPONENT") < (effect.value || 1)
      ) {
        return -500;
      }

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
      } else if (
        effect.type === "CHANGE_POS" &&
        !this.isFirstTurn() &&
        snapshot.playerMonsters.length > 0
      ) {
        // Account for the summoned monster itself (e.g., BARD 32 ATK flipping BANDIT_ARCHER 52/20)
        const selfAtk = cardData.atk || 0;
        const canSelfKillAfterSwap = snapshot.playerMonsters.some((enemy) => {
          if (enemy.isFaceDown) return false;
          const currentStat = enemy.isAtkMode
            ? enemy.getCardData().atk || 0
            : enemy.getCardData().def || 0;
          const swappedStat = enemy.isAtkMode
            ? enemy.getCardData().def || 0
            : enemy.getCardData().atk || 0;
          return currentStat >= selfAtk && selfAtk > swappedStat;
        });

        if (canSelfKillAfterSwap) {
          actionScore += 60;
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
    const {
      currentMana,
      synergies,
      advantage,
      npcMonsters,
      npcHandCards,
      playerLP,
    } = snapshot;

    if (currentMana <= 0 || npcMonsters.length === 0) return 0;

    // Never hold back mana when pushing for lethal / critical LP range
    if (playerLP <= LAYOUT_CONFIG.GAME_STATE.BASE_LP / 3) return 0;

    const ratio = data.manaCost / currentMana;
    const remainingMana = currentMana - data.manaCost;

    let value = 0;

    const isSafe = !advantage.isThreatened || synergies.hasKillTraps;

    // Light mana conservation only when safe — never double-penalize strong 2nd monster development
    if (isSafe) {
      const nextTurnGoal = npcHandCards.find((c) => {
        const cost = c.getCardData().manaCost;
        return cost > currentMana && cost <= currentMana + 2;
      });

      if (nextTurnGoal && remainingMana + 2 < nextTurnGoal.getCardData().manaCost) {
        const goalAtk = nextTurnGoal.getCardData().atk || 0;
        const currentAtk = data.atk || 0;
        // Save mana for a significantly stronger card next turn, especially when board already has presence
        if (goalAtk >= currentAtk + 15 || npcMonsters.length >= 2) {
          value -= 20;
        }
      } else if (npcMonsters.length >= 2 && ratio >= 0.5 && advantage.isWinning) {
        value -= 15;
      } else if (ratio > 0.8 && currentScore < 40) {
        value -= 10;
      }
    }

    if (remainingMana >= 2 && synergies.hasKillTraps) value += 10;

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
    if (npcMonsters.length === 0) return 25;

    if (npcMonsters.length === 3) return -50;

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
      if (isBoardLocking) return -80;
      return -30;
    }

    //defense urgency (AI with low LP or is under threat)
    if (advantage.isThreatened || npcLP <= criticalLP) {
      return isWeakCard && isBoardLocking ? -15 : 15;
    }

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

    const strongestEnemy = FieldAnalyzer.getStrongestMonsterTarget(
      playerMonsters,
      "ATK",
    );
    const strongestEnemyAtk = strongestEnemy?.getCardData().atk || 0;
    const enemyHasPiercing =
      strongestEnemy?.getCardData().passive?.includes("PIERCING") ?? false;

    if (mode === "DEF") {
      const def = cardData.def || 0;
      const isSolidDefense = def >= strongestEnemyAtk;

      if (isSolidDefense) return 40;

      // Against PIERCING enemies, a low-DEF monster still leaks damage to LP
      if (enemyHasPiercing && strongestEnemyAtk - def >= snapshot.npcLP) {
        return -30;
      }

      const hasDefense = npcMonsters.length > 0;
      return hasDefense ? -15 : 15;
    }

    if ((cardData.atk ?? 0) > strongestEnemyAtk) {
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

    // Only consider bait if a kill trap is ALREADY set on field and it's not Turn 1
    if (
      !this.isFirstTurn() &&
      synergies.hasKillTraps &&
      mode === "ATK" &&
      (cardData.atk || 0) >= 30 &&
      (cardData.atk || 0) < 40 &&
      (cardData.def || 0) <= (cardData.atk || 0)
    ) {
      finalScore += 15;
    }

    if (mode !== "ATK" || this.isFirstTurn()) return finalScore;

    const strongestEnemy = FieldAnalyzer.getStrongestMonsterTarget(
      playerMonsters,
      "ATK",
    );

    if (!strongestEnemy || strongestEnemy.isFaceDown) return finalScore;

    const enemyAtk = strongestEnemy.getCardData().atk || 0;
    const enemyDef = strongestEnemy.getCardData().def || 0;
    const myAtk = cardData.atk || 0;

    const remainingMana = snapshot.currentMana - cardData.manaCost;
    const hand = this.context.getHand("OPPONENT").hand;
    const canAffordSupport = (c: Card) =>
      !hand.includes(c) || c.getCardData().manaCost <= remainingMana;

    const enemyEffectiveStat = strongestEnemy.isAtkMode
      ? enemyAtk
      : enemyDef;

    // synergy with buffs and nerfs (atk) — only if AI can afford the combo after summoning
    const affordableAtkMods = synergies.atkModifiers.filter((m) => {
      if (!canAffordSupport(m)) return false;
      const modType = m.getCardData().effects?.type;
      if (modType === "NERF_ATK" && !strongestEnemy.isAtkMode) return false;
      return true;
    });

    if (affordableAtkMods.length > 0) {
      const bestMod = Math.max(
        ...affordableAtkMods.map((m) => m.getCardData().effects?.value || 0),
      );
      if (myAtk <= enemyEffectiveStat && myAtk + bestMod > enemyEffectiveStat) {
        finalScore += 45;
      }
    }

    //change position — only if affordable after summoning
    const affordablePosMods = synergies.posModifiers.filter(canAffordSupport);
    if (affordablePosMods.length > 0) {
      const swappedStat = strongestEnemy.isAtkMode ? enemyDef : enemyAtk;
      if (myAtk <= enemyEffectiveStat && myAtk > swappedStat) {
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

    // No Battle Phase on Turn 1: avoid wasting offensive ATK buffs before combat is possible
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
        const isSafeHeal =
          effect.type === "HEAL" &&
          snapshot.npcLP < LAYOUT_CONFIG.GAME_STATE.BASE_LP;
        const isSafeBoostDef =
          effect.type === "BOOST_DEF" && (params?.target?.isDefMode ?? false);
        const isSafeMana = effect.type === "GAIN_MANA";

        if (isSafeHeal || isSafeBoostDef || isSafeMana) return handRelief;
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
    const attackerData = attacker.getCardData();
    const attackerValue = attackerData.atk || 0;
    const hasLifesteal = attackerData.passive?.includes("LIFESTEAL") ?? false;
    const hasPiercing = attackerData.passive?.includes("PIERCING") ?? false;
    const needsHeal = snapshot.npcLP < LAYOUT_CONFIG.GAME_STATE.BASE_LP;

    // Direct attack
    if (!target) {
      if (attackerValue >= snapshot.playerLP) {
        return AI_CONFIG.SCORES.LETHAL_BURN;
      }
      const hasUnknownSupports = snapshot.playerSupports.length > 0;
      // Probe backrow with smaller attackers first; otherwise favor stronger attackers / LIFESTEAL
      const orderAdjustment = hasUnknownSupports
        ? -attackerValue * 0.3
        : attackerValue * 0.2;
      return (
        AI_CONFIG.SCORES.GAME_CHANGER +
        orderAdjustment +
        (hasLifesteal && needsHeal ? 35 : 0)
      );
    }

    const targetData = target.getCardData();
    const targetDef = target.isFaceDown
      ? ASSUMED_DEF_WHEN_IS_FACEDOWN
      : (targetData.def ?? 0);
    const targetValue = (target.isAtkMode ? targetData.atk : targetDef) ?? 0;

    // Lethal attack check: NEVER penalize lethal damage as overkill
    const expectedLPDamage = target.isFaceDown
      ? 0
      : target.isAtkMode
        ? Math.max(0, attackerValue - targetValue)
        : hasPiercing
          ? Math.max(0, attackerValue - targetValue)
          : 0;

    if (expectedLPDamage >= snapshot.playerLP) {
      return AI_CONFIG.SCORES.LETHAL_BURN;
    }

    // Probing face-down monsters: only probe with attackers that beat ASSUMED_DEF
    if (target.isFaceDown) {
      if (attackerValue <= ASSUMED_DEF_WHEN_IS_FACEDOWN) {
        return -50;
      }

      const safeAttackers = snapshot.npcMonsters.filter(
        (m) =>
          !m.isFaceDown &&
          m.isAtkMode &&
          !m.hasAttacked &&
          (m.getCardData().atk || 0) > ASSUMED_DEF_WHEN_IS_FACEDOWN,
      );

      if (safeAttackers.length > 1) {
        const isWeakestSafe = safeAttackers.every(
          (m) => (m.getCardData().atk || 0) >= attackerValue,
        );
        return isWeakestSafe ? 120 : -20;
      }

      if (attackerValue < ASSUMED_DEF_WHEN_IS_FACEDOWN + 10) {
        return -20;
      }
    }

    const hasUnknownSupports = snapshot.playerSupports.length > 0;
    const hasPlayerFaceDownMonster = snapshot.playerMonsters.some(
      (m) => m !== target && m.isFaceDown,
    );
    const trapFear = hasUnknownSupports && attackerValue >= 55 ? -40 : 0;

    // Winning attack (atk > atk || atk > def)
    if (attackerValue > targetValue) {
      let score = 200;
      const statDiff = attackerValue - targetValue;

      if (!target.isAtkMode && !hasPiercing) {
        // Against DEF (no piercing): use the SMALLEST attacker that still destroys it,
        // saving bigger attackers for direct LP damage or higher-stat threats
        score -= Math.min(60, statDiff * 1.2);
      } else {
        // Against ATK (or PIERCING into DEF): prioritize removing the strongest killable threat
        // and prefer efficient attacker pairing so smaller allies aren't left stranded
        score += targetValue * 0.5;
        if (!(hasLifesteal && needsHeal)) {
          score -= Math.min(35, statDiff * 0.3);
        }
      }

      if (hasLifesteal && needsHeal && expectedLPDamage > 0) {
        score += 35;
      }
      if (hasPiercing && target.isDefMode && expectedLPDamage > 0) {
        score += 25;
      }
      if (!target.isFaceDown && targetData.passive?.includes("LIFESTEAL")) {
        score += 20;
      }

      return score + trapFear;
    }

    // Equal 1x1 trade (Traps CANNOT trigger during AI's own attack declaration!)
    else if (attackerValue === targetValue) {
      if (target.isDefMode) {
        return -50;
      }

      if (hasUnknownSupports) {
        return -90;
      }

      // Kamikaze check: never trade away the last monster if it exposes AI to lethal next turn
      const otherEnemies = snapshot.playerMonsters.filter((m) => m !== target);
      const otherEnemiesAtk = otherEnemies.reduce(
        (sum, m) =>
          sum +
          (m.isFaceDown ? ASSUMED_DEF_WHEN_IS_FACEDOWN : m.getCardData().atk || 0),
        0,
      );
      const leavesBoardEmpty = snapshot.npcMonsters.length <= 1;

      if (
        leavesBoardEmpty &&
        (otherEnemiesAtk >= snapshot.npcLP ||
          (hasPlayerFaceDownMonster && snapshot.npcLP <= 70))
      ) {
        return -100;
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
    const data = card.getCardData();
    const atk = data.atk || 0;
    const def = data.def || 0;

    if (card.isAtkMode) {
      return 35 + Math.max(0, def - atk) * 0.5;
    }
    return 55 + atk * 0.5;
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
    const hasProtection = snapshot.synergies.protectionCards.length > 0;

    // On Turn 1 there is no Battle Phase: favor solid defenders and avoid exposing fragile ATK monsters
    if (mode === "DEF" && !isOnSummon && def >= 30) {
      return 15;
    }

    if (mode === "ATK" && !isOnSummon && atk < 35 && !hasProtection) {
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
