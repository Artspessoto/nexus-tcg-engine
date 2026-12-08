import {
  AI_CONFIG,
  ASSUMED_DEF_WHEN_IS_FACEDOWN,
  EFFECTS_REQUIRING_TARGET,
} from "../../../constants/AIConfig";
import { LAYOUT_CONFIG } from "../../../constants/LayoutConfig";
import type { IBattleContext } from "../../../interfaces/IBattleContext";
import type { Card } from "../../../objects/Card";
import type { Move } from "../../../types/GameTypes";
import type {
  FieldSnapshot,
  FieldSynergies,
} from "../../../types/StrategyTypes";
import { Logger } from "../../../utils/Logger";
import { EffectAnalyzer } from "../analyzers/EffectAnalyzer";
import { FieldAnalyzer } from "../analyzers/FieldAnalyzer";
import { BaseStrategy } from "../core/BaseStrategy";
import { MediumEvaluator } from "../evaluators/MediumEvaluator";

export class MediumStrategy extends BaseStrategy {
  constructor(context: IBattleContext) {
    super(context, new MediumEvaluator(context));
  }

  protected override calculateSynergies(
    hand: Card[],
    npcMonsters: Card[],
    npcSupports: Card[],
  ): FieldSynergies {
    const currentMana = this.context.gameState.getMana(this.side);
    const currentTurn = this.context.gameState.currentTurn;
    const hasFreeSpellSlot = npcSupports.length < 3;

    const canPlayFromHand = (c: Card) =>
      hasFreeSpellSlot && c.getCardData().manaCost <= currentMana;

    const isKillTrapEffect = (c: Card) =>
      ["DESTROY", "BOUNCE", "NERF_ATK"].includes(
        c.getCardData().effects?.type || "",
      );

    // Only count traps already set on the field and ready to trigger (never traps still in hand)
    const hasKillTraps = npcSupports.some(
      (c) =>
        c.getType() === "TRAP" &&
        c.isFaceDown &&
        currentTurn > c.setTurn &&
        isKillTrapEffect(c),
    );

    // Only available proactive effects on Main Phase
    const usableMainPhaseEffects = [
      ...hand,
      ...npcMonsters,
      ...npcSupports,
    ].filter((c) => {
      const effect = c.getCardData().effects;
      if (!effect) return false;

      if (hand.includes(c)) {
        return c.getType() === "SPELL" && canPlayFromHand(c);
      }

      if (c.getType() === "EFFECT_MONSTER") {
        return (
          !c.isFaceDown &&
          effect.trigger !== "ON_SUMMON" &&
          !c.hasActivatedEffect &&
          currentTurn > c.setTurn
        );
      }

      if (c.getType() === "SPELL") {
        return c.isFaceDown;
      }

      return false;
    });

    // Protection on field: ready set defensive traps OR face-up allied TAUNT monsters
    const setDefensiveTraps = npcSupports.filter(
      (c) =>
        c.getType() === "TRAP" &&
        c.isFaceDown &&
        currentTurn > c.setTurn &&
        ["DESTROY", "BOUNCE", "NERF_ATK", "BOOST_DEF", "PROTECT"].includes(
          c.getCardData().effects?.type || "",
        ),
    );
    const activeTauntAllies = npcMonsters.filter(
      (m) => !m.isFaceDown && m.getCardData().passive?.includes("TAUNT"),
    );

    return {
      hasKillTraps,
      atkModifiers: usableMainPhaseEffects.filter((c) =>
        c.getCardData().effects?.type.includes("ATK"),
      ),
      posModifiers: usableMainPhaseEffects.filter(
        (c) => c.getCardData().effects?.type === "CHANGE_POS",
      ),
      protectionCards: [...activeTauntAllies, ...setDefensiveTraps],
    };
  }

  protected getHandMoves(playableCards: Card[], snapshot: FieldSnapshot) {
    const hand = this.context.getHand(this.side).hand;
    const npcHandCards = hand.map((card) => card.getName());
    Logger.debug("AI", "NPC Cards", npcHandCards);
    const moves: Move[] = [];

    //monster options
    for (const card of playableCards) {
      if (card.getType().includes("MONSTER")) {
        const slot = this.context.field.getFirstAvailableSlot(
          this.side,
          "MONSTER",
        );

        if (slot !== null) {
          const mode = this.determineOptimalPlacementMode(card, snapshot);
          const effect = card.getCardData().effects;
          const target =
            effect?.trigger === "ON_SUMMON"
              ? this.evaluator.getBestTarget(effect, snapshot)
              : null;

          moves.push({
            card,
            mode,
            slot,
            type: "PLAY_MONSTER",
            params: { target },
          });
        }
      }
    }

    //support options
    for (const card of playableCards) {
      if (card.getType() === "SPELL" || card.getType() === "TRAP") {
        const effect = card.getCardData().effects;
        if (!effect) continue;

        const slot = this.context.field.getFirstAvailableSlot(
          this.side,
          "SPELL",
        );

        const isTrap = card.getType() === "TRAP";
        const target = isTrap
          ? null
          : this.evaluator.getBestTarget(effect, snapshot);

        if (
          !isTrap &&
          EFFECTS_REQUIRING_TARGET.includes(effect.type) &&
          !target
        ) {
          continue;
        }

        if (slot !== null) {
          const mode = card.getType() === "SPELL" ? "FACE_UP" : "SET";
          const isMonsterRevive =
            effect.type === "REVIVE" &&
            target !== null &&
            target.getType().includes("MONSTER");
          const revivalMonsterPlacementMode: "ATK" | "DEF" = isMonsterRevive
            ? this.determineOptimalPlacementMode(
                target,
                snapshot,
                card.getCardData().manaCost,
              )
            : "ATK";

          moves.push({
            card,
            mode,
            type: "PLAY_SPELL",
            slot,
            params: { mode: revivalMonsterPlacementMode, target },
          });
        }
      }
    }

    return moves;
  }

  protected getFieldMoves(snapshot: FieldSnapshot): Move[] {
    const fieldMonsters = FieldAnalyzer.getValidFieldCards(
      snapshot.npcMonsters,
    );
    const fieldSupports = FieldAnalyzer.getValidFieldCards(
      snapshot.npcSupports,
    );

    const moves: Move[] = [];

    //position change
    for (const monster of fieldMonsters) {
      this.addPositionChangeMoves(monster, snapshot, moves);
    }

    //active monster effect
    for (const monster of fieldMonsters) {
      this.addActivationMonsterEffectMoves(monster, snapshot, moves);
    }

    //active spells or trap effects
    for (const supports of fieldSupports) {
      this.addActivationSupportMoves(supports, snapshot, moves);
    }

    return moves;
  }

  protected override chooseBestMove(
    moves: Move[],
    snapshot: FieldSnapshot,
  ): Move {
    if (this.context.currentPhase !== "MAIN") {
      return super.chooseBestMove(moves, snapshot);
    }

    const candidates = moves
      .filter((m) => m.type !== "PASS")
      .map((move) => {
        const baseScore = this.evaluator.evaluateMove(move, snapshot);
        const orderBonus = this.getMainPhaseOrderBonus(
          move,
          baseScore,
          snapshot,
        );
        return { move, baseScore, priorityScore: baseScore + orderBonus };
      })
      .filter((entry) => entry.baseScore > AI_CONFIG.SCORES.PASS_THRESHOLD)
      .sort((a, b) => b.priorityScore - a.priorityScore);

    return candidates[0]?.move ?? { type: "PASS" };
  }

  private getMainPhaseOrderBonus(
    move: Move,
    baseScore: number,
    snapshot: FieldSnapshot,
  ): number {
    if (move.type === "PASS" || move.type === "ATTACK") return 0;

    if (move.type === "PLAY_MONSTER") return 6;
    if (move.type === "CHANGE_POS") return 3;
    if (move.type === "PLAY_SPELL" && move.mode === "SET") return 0;

    const effect = move.card.getCardData().effects;
    if (!effect) return 0;

    switch (effect.type) {
      case "GAIN_MANA":
        // Always play 0-cost mana ramp before spending mana on other cards
        return 25;
      case "DRAW_CARD": {
        const drawCount = effect.value || 1;
        const manaAfterDraw =
          snapshot.currentMana - move.card.getCardData().manaCost;
        // Prioritize 2+ card draw early if mana remains; never let 1-card cycle hijack monster summons
        return drawCount >= 2 && manaAfterDraw >= 2 ? 15 : -8;
      }
      case "DESTROY":
      case "BOUNCE":
        return baseScore >= 60 ? 12 : 0;
      case "REVIVE":
        return 8;
      default:
        return 0;
    }
  }

  private addActivationSupportMoves(
    support: Card,
    snapshot: FieldSnapshot,
    moves: Move[],
  ) {
    const effect = support.getCardData().effects;

    if (!support.isFaceDown || !effect) return;

    const isTrapCard = support.getType() === "TRAP";
    const currentTurn = this.context.gameState.currentTurn;
    const hasWaited = currentTurn > support.setTurn;

    if (isTrapCard && !hasWaited) return;

    // Never activate defensive BOOST_DEF traps (e.g., IRON_BARRIER) proactively in Main Phase
    if (isTrapCard && effect.type === "BOOST_DEF") return;

    const target = this.evaluator.getBestTarget(effect, snapshot);

    if (EFFECTS_REQUIRING_TARGET.includes(effect.type) && !target) return;

    // Proactive Trap activation in Main Phase: only in truly critical/game-changing windows
    if (
      isTrapCard &&
      !this.isCriticalProactiveTrapWindow(target, snapshot)
    ) {
      return;
    }

    moves.push({
      type: "ACTIVATE_EFFECT",
      card: support,
      target,
    });
  }

  private isCriticalProactiveTrapWindow(
    target: Card | null,
    snapshot: FieldSnapshot,
  ): boolean {
    if (this.context.gameState.currentTurn === 1 || !target) return false;

    // 1. Removing an invincible high-ATK threat that NPC cannot clear in combat
    const invincibles = FieldAnalyzer.getInvincibleMonsters(
      this.context,
      "PLAYER",
    );
    const targetAtk = target.getCardData().atk || 0;
    const isHighThreatInvincible =
      invincibles.includes(target) && targetAtk >= 45;

    if (isHighThreatInvincible) return true;

    // 2. Removing/debuffing the target opens lethal or near-lethal damage (leaves player <= 50 LP)
    const readyAttackers = snapshot.npcMonsters.filter(
      (m) => !m.isFaceDown && m.isAtkMode && !m.hasAttacked,
    );
    if (readyAttackers.length === 0) return false;

    const remainingEnemies = snapshot.playerMonsters.filter(
      (m) => m !== target,
    );
    if (remainingEnemies.length === 0) {
      const totalDirectDamage = readyAttackers.reduce(
        (sum, m) => sum + (m.getCardData().atk || 0),
        0,
      );
      const projectedPlayerLP = snapshot.playerLP - totalDirectDamage;
      return projectedPlayerLP <= 50;
    }

    return false;
  }

  private addActivationMonsterEffectMoves(
    monster: Card,
    snapshot: FieldSnapshot,
    moves: Move[],
  ): void {
    const effect = monster.getCardData().effects;

    //on summon effects trigger the moment the card is played
    if (!effect || effect.trigger === "ON_SUMMON") return;

    const currentTurn = this.context.gameState.currentTurn;
    const hasWaited = currentTurn > monster.setTurn;

    if (monster.isFaceDown || !hasWaited || monster.hasActivatedEffect) return;

    const target = this.evaluator.getBestTarget(effect, snapshot);

    if (EFFECTS_REQUIRING_TARGET.includes(effect.type) && !target) return;

    moves.push({
      type: "ACTIVATE_EFFECT",
      card: monster,
      target,
    });
  }

  private addPositionChangeMoves(
    monster: Card,
    snapshot: FieldSnapshot,
    moves: Move[],
  ): void {
    const { playerMonsters, synergies, currentMana } = snapshot;
    const isFaceDown = monster.isFaceDown;
    const isAtkMode = monster.isAtkMode;
    const currentTurn = this.context.gameState.currentTurn;
    const hasWaited = currentTurn > monster.setTurn;

    const canChangePos =
      hasWaited &&
      !monster.hasChangedPosition &&
      !monster.hasAttacked &&
      monster.location === "FIELD";

    if (!canChangePos) return;

    const strongestEnemy = FieldAnalyzer.getStrongestMonsterTarget(
      playerMonsters,
      "ATK",
    );
    const enemyAtk = strongestEnemy?.getCardData().atk || 0;
    const enemyDef = strongestEnemy?.getCardData().def || 0;
    const enemyEffectiveStat = strongestEnemy
      ? strongestEnemy.isDefMode
        ? enemyDef
        : enemyAtk
      : playerMonsters.length > 0
        ? ASSUMED_DEF_WHEN_IS_FACEDOWN
        : 0;
    const myAtk = monster.getCardData().atk || 0;
    const myDef = monster.getCardData().def || 0;

    //buff/debuff game change (respecting Turn 1 and main threats)
    const canTrickToWin = this.hasCombatTrickGameChanger(
      currentMana,
      snapshot,
      monster,
    );
    //change pos spell/monster synergy
    const canExposeTarget =
      currentTurn > 1 &&
      synergies.posModifiers.length > 0 &&
      strongestEnemy !== null &&
      !strongestEnemy.isFaceDown &&
      (strongestEnemy.isAtkMode ? myAtk > enemyDef : myAtk > enemyAtk);

    if (isAtkMode) {
      const shouldDefend =
        enemyAtk > myAtk &&
        myDef >= myAtk &&
        !canTrickToWin &&
        !canExposeTarget;

      if (shouldDefend) {
        moves.push({
          type: "CHANGE_POS",
          card: monster,
          newMode: "DEF",
          isFlip: false,
        });
      }
    } else {
      // Never flip DEF -> ATK on Turn 1 (no Battle Phase)
      if (currentTurn === 1) return;

      const hasSafeAttack =
        playerMonsters.length === 0
          ? myAtk >= 30 || myAtk >= snapshot.playerLP
          : myAtk > enemyEffectiveStat;

      // Flip face-down NEXT_TURN effect monster when its ability has high immediate value
      // (e.g., DARKNESS_WIZARD bouncing an invincible threat, or VALKYRIE reviving a strong monster)
      let shouldFlipForEffect = false;
      const monsterEffect = monster.getCardData().effects;
      if (
        isFaceDown &&
        monster.getType() === "EFFECT_MONSTER" &&
        monsterEffect &&
        monsterEffect.trigger !== "ON_SUMMON" &&
        !monster.hasActivatedEffect
      ) {
        const effectTarget = this.evaluator.getBestTarget(
          monsterEffect,
          snapshot,
        );
        const hasValidTarget =
          !EFFECTS_REQUIRING_TARGET.includes(monsterEffect.type) ||
          effectTarget !== null;
        if (hasValidTarget) {
          const effectScore = this.evaluator.evaluateMove(
            { type: "ACTIVATE_EFFECT", card: monster, target: effectTarget },
            snapshot,
          );
          shouldFlipForEffect = effectScore >= 45;
        }
      }

      const canAttack =
        hasSafeAttack || canTrickToWin || canExposeTarget || shouldFlipForEffect;

      if (canAttack) {
        moves.push({
          type: "CHANGE_POS",
          card: monster,
          newMode: isFaceDown ? "FACE_UP" : "ATK",
          isFlip: isFaceDown,
        });
      }
    }
  }

  protected override determineOptimalPlacementMode(
    monsterToPlay: Card,
    data: FieldSnapshot,
    overrideManaCost?: number,
  ): "ATK" | "DEF" {
    const { advantage, currentMana, playerMonsters, synergies } = data;
    const currentTurn = this.context.gameState.currentTurn;
    const monsterData = monsterToPlay.getCardData();
    const atk = monsterData.atk || 0;
    const def = monsterData.def || 0;
    const cost = overrideManaCost ?? monsterData.manaCost;
    const remainingMana = currentMana - cost;

    const isDefensiveProfile = def >= atk + 10;
    const isTauntMonster = monsterData.passive?.includes("TAUNT") ?? false;
    const hasProtection = synergies.protectionCards.length > 0;

    const strongestEnemy = FieldAnalyzer.getStrongestMonsterTarget(
      playerMonsters,
      "ATK",
    );

    const isNormalSummon = overrideManaCost === undefined;
    const effect = monsterData.effects;

    // ON_SUMMON monsters (effects only trigger when summoned in ATK mode)
    if (isNormalSummon && effect?.trigger === "ON_SUMMON") {
      // 1. Lethal burn ends the duel immediately
      if (effect.type === "BURN" && (effect.value || 0) >= data.playerLP) {
        return "ATK";
      }

      // 2. Removal on summon clearing the threat
      if (
        (effect.type === "DESTROY" || effect.type === "BOUNCE") &&
        effect.targetType?.includes("MONSTER") &&
        strongestEnemy
      ) {
        const remainingEnemies = playerMonsters.filter(
          (m) => m !== strongestEnemy,
        );
        const nextThreat = FieldAnalyzer.getStrongestMonsterTarget(
          remainingEnemies,
          "ATK",
        );
        const nextThreatAtk = nextThreat?.getCardData().atk || 0;

        if (remainingEnemies.length === 0 || atk >= nextThreatAtk) {
          return "ATK";
        }
      }

      // 3. Position change on summon (e.g., BARD): summon in ATK when it unlocks a kill
      if (effect.type === "CHANGE_POS" && currentTurn > 1 && strongestEnemy) {
        const readyBestAtk = Math.max(
          atk,
          ...data.npcMonsters
            .filter((m) => !m.isFaceDown && m.isAtkMode && !m.hasAttacked)
            .map((m) => m.getCardData().atk || 0),
        );
        const swappedStat = strongestEnemy.isAtkMode
          ? strongestEnemy.getCardData().def || 0
          : strongestEnemy.getCardData().atk || 0;
        if (readyBestAtk > swappedStat) {
          return "ATK";
        }
      }

      // 4. Vulnerable / defensive ON_SUMMON (PRIESTESS, APPRENTICE_WIZARD, PIED_PIPER_RAT):
      // Only expose in ATK when protected (TAUNT ally or ready Trap), critical heal is needed, or board is safe
      if (effect.type === "HEAL" || effect.type === "DRAW_CARD") {
        if (effect.type === "DRAW_CARD") {
          const drawCount = effect.value || 1;
          const remainingDeck = this.context.gameState.getDeckCount(this.side);
          // Summoning in ATK triggers mandatory ON_SUMMON draw -> place in DEF to avoid Deck Out
          if (
            remainingDeck < drawCount ||
            (remainingDeck === drawCount && data.npcLP > 100)
          ) {
            return "DEF";
          }
        }

        const maxHand = this.context.getHand(this.side).maxHandSize;
        const effectHasValue =
          effect.type === "HEAL"
            ? data.npcLP < LAYOUT_CONFIG.GAME_STATE.BASE_LP
            : data.npcHandCards.length <= maxHand - (effect.value || 1);

        const isBoardSafe =
          playerMonsters.length === 0 ||
          (strongestEnemy !== null &&
            atk >= (strongestEnemy.getCardData().atk || 0));

        const isCriticalHeal =
          effect.type === "HEAL" &&
          data.npcLP <= 120 &&
          (!strongestEnemy ||
            (strongestEnemy.getCardData().atk || 0) - atk <
              data.npcLP + (effect.value || 0));

        if (
          effectHasValue &&
          (hasProtection || isCriticalHeal || (isBoardSafe && !isDefensiveProfile))
        ) {
          return "ATK";
        }

        if (isDefensiveProfile) return "DEF";
      }
    }

    // Turn 1 (no Battle Phase): prefer DEF for defensive or low-ATK monsters
    if (currentTurn === 1) {
      if (isTauntMonster || def > atk) return "DEF";
      if (atk < 35 && !hasProtection) return "DEF";
      return "ATK";
    }

    // Taunt tanks (e.g., IRON_SENTINEL 40/55) should defend unless cleanly winning combat
    if (isTauntMonster && def > atk) {
      if (
        playerMonsters.length === 0 &&
        atk >= data.playerLP
      ) {
        return "ATK";
      }
      if (advantage.isThreatened || (strongestEnemy && (strongestEnemy.getCardData().atk || 0) >= atk)) {
        return "DEF";
      }
    }

    // Defensive-profile monsters (DEF >= ATK + 10) default to DEF unless clearing a target safely
    if (isDefensiveProfile) {
      if (playerMonsters.length === 0 && atk >= data.playerLP) return "ATK";
      if (
        strongestEnemy &&
        strongestEnemy.isAtkMode &&
        atk > (strongestEnemy.getCardData().atk || 0) &&
        !advantage.isThreatened
      ) {
        return "ATK";
      }
      return "DEF";
    }

    if (!strongestEnemy) {
      if (playerMonsters.length === 0 && atk >= 30) return "ATK";
      if (atk > ASSUMED_DEF_WHEN_IS_FACEDOWN) return "ATK";
    } else {
      const enemyValue = strongestEnemy.isAtkMode
        ? strongestEnemy.getCardData().atk || 0
        : (strongestEnemy.getCardData().def ?? 0);

      const beatsEnemy = strongestEnemy.isAtkMode
        ? atk >= enemyValue
        : atk > enemyValue;

      if (beatsEnemy) return "ATK";
    }

    if (this.hasCombatTrickGameChanger(remainingMana, data, monsterToPlay))
      return "ATK";

    if (advantage.isThreatened) return "DEF";

    if (advantage.isWinning && atk >= def) return "ATK";

    return "DEF";
  }

  private hasCombatTrickGameChanger(
    remainingMana: number,
    snapshot: FieldSnapshot,
    monsterToCheck: Card,
  ): boolean {
    // No Battle Phase on Turn 1 -> never commit to ATK for a combat trick
    if (this.context.gameState.currentTurn === 1) return false;

    const { atkModifiers } = snapshot.synergies;
    const hand = this.context.getHand(this.side).hand;

    // Must clear the actual primary threat (or face-up TAUNT blocker), not just a weak side monster
    const tauntEnemies = snapshot.playerMonsters.filter(
      (m) => !m.isFaceDown && m.getCardData().passive?.includes("TAUNT"),
    );
    const threatPool =
      tauntEnemies.length > 0 ? tauntEnemies : snapshot.playerMonsters;
    const mainThreat = FieldAnalyzer.getStrongestMonsterTarget(
      threatPool,
      "ATK",
    );
    if (!mainThreat || mainThreat.isFaceDown) return false;

    const myAtk = monsterToCheck.getCardData().atk || 0;
    const threatStat = mainThreat.isAtkMode
      ? mainThreat.getCardData().atk || 0
      : mainThreat.getCardData().def || 0;

    for (const modifierCard of atkModifiers) {
      //ignore traps (cannot activate during own Battle Phase)
      if (modifierCard.getType() === "TRAP") continue;

      const isFromHand = hand.includes(modifierCard);
      const cost = modifierCard.getCardData().manaCost;

      if (isFromHand && cost > remainingMana) continue;

      const effect = modifierCard.getCardData().effects;
      if (!effect) continue;

      const isBuff = effect.type === "BOOST_ATK";
      const effectValue = effect.value || 0;

      if (isBuff) {
        if (myAtk <= threatStat && myAtk + effectValue > threatStat) {
          const result = EffectAnalyzer.analyzeSpecificAtkShift(
            this.context,
            monsterToCheck,
            effectValue,
            true,
          );
          if (result.isGameChanger) return true;
        }
      } else {
        // NERF_ATK only works on face-up ATK-mode threats
        if (!mainThreat.isAtkMode) continue;
        if (myAtk <= threatStat && myAtk > threatStat - effectValue) {
          return true;
        }
      }
    }

    return false;
  }
}
