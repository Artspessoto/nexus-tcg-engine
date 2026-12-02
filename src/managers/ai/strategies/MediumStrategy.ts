import {
  AI_CONFIG,
  ASSUMED_DEF_WHEN_IS_FACEDOWN,
  EFFECTS_REQUIRING_TARGET,
} from "../../../constants/AIConfig";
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
      ["DESTROY", "BOUNCE"].includes(c.getCardData().effects?.type || "");

    //trap on field or in NPC hand with mana and available slot to set this turn
    const hasKillTraps =
      npcSupports.some(
        (c) => c.getType() === "TRAP" && c.isFaceDown && isKillTrapEffect(c),
      ) ||
      hand.some(
        (c) =>
          c.getType() === "TRAP" && canPlayFromHand(c) && isKillTrapEffect(c),
      );

    //only available effects on main phase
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

    return {
      hasKillTraps,
      atkModifiers: usableMainPhaseEffects.filter((c) =>
        c.getCardData().effects?.type.includes("ATK"),
      ),
      posModifiers: usableMainPhaseEffects.filter(
        (c) => c.getCardData().effects?.type === "CHANGE_POS",
      ),
      protectionCards: [...hand, ...npcSupports].filter(
        (c) =>
          c.getCardData().effects?.type === "PROTECT" &&
          (!hand.includes(c) || canPlayFromHand(c)),
      ),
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
      if (card.getType() == "SPELL" || card.getType() == "TRAP") {
        const effect = card.getCardData().effects;
        if (!effect) continue;

        const slot = this.context.field.getFirstAvailableSlot(
          this.side,
          "SPELL",
        );

        const isTrap = card.getType() == "TRAP";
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
          const monsterToEvaluate =
            effect.type === "REVIVE" && target ? target : card;
          const revivalMonsterPlacementMode: "ATK" | "DEF" =
            this.determineOptimalPlacementMode(
              monsterToEvaluate,
              snapshot,
              card.getCardData().manaCost,
            );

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

    const stages: Array<1 | 2 | 3 | 4> = [1, 2, 3, 4];

    for (const stage of stages) {
      const stageMoves = moves.filter(
        (move) => this.getMainPhaseStage(move, snapshot) === stage,
      );

      if (stageMoves.length === 0) continue;

      const bestInStage = stageMoves
        .map((move) => ({
          move,
          score: this.evaluator.evaluateMove(move, snapshot),
        }))
        .sort((a, b) => b.score - a.score)[0];

      if (bestInStage && bestInStage.score > AI_CONFIG.SCORES.PASS_THRESHOLD) {
        return bestInStage.move;
      }
    }

    return { type: "PASS" };
  }

  private getMainPhaseStage(
    move: Move,
    snapshot: FieldSnapshot,
  ): 1 | 2 | 3 | 4 | null {
    if (move.type === "PASS" || move.type === "ATTACK") return null;

    if (move.type === "PLAY_MONSTER") return 2;
    if (move.type === "CHANGE_POS") return 3;

    if (move.type === "PLAY_SPELL" && move.mode === "SET") return 4;

    const effect = move.card.getCardData().effects;
    if (!effect) return 4;

    switch (effect.type) {
      case "DRAW_CARD":
      case "GAIN_MANA":
      case "DESTROY":
      case "BOUNCE":
        return 1;
      case "BURN":
        return (effect.value || 0) >= snapshot.playerLP ? 1 : 4;
      case "REVIVE":
        return 2;
      case "CHANGE_POS":
      case "BOOST_ATK":
      case "NERF_ATK":
      case "BOOST_DEF":
      case "NERF_DEF":
        return 3;
      default:
        return 4;
    }
  }

  private addActivationSupportMoves(
    support: Card,
    snapshot: FieldSnapshot,
    moves: Move[],
  ) {
    const effect = support.getCardData().effects;

    if (!support.isFaceDown || !effect) return;

    const isTrapCard = support.getType() == "TRAP";
    const currentTurn = this.context.gameState.currentTurn;
    const hasWaited = currentTurn > support.setTurn;

    if (isTrapCard && !hasWaited) return;

    const target = this.evaluator.getBestTarget(effect, snapshot);

    if (EFFECTS_REQUIRING_TARGET.includes(effect.type) && !target) return;

    moves.push({
      type: "ACTIVATE_EFFECT",
      card: support,
      target,
    });
  }

  private addActivationMonsterEffectMoves(
    monster: Card,
    snapshot: FieldSnapshot,
    moves: Move[],
  ): void {
    const effect = monster.getCardData().effects;

    //on summon effects trigger the moment the card is played
    if (!effect || effect.trigger == "ON_SUMMON") return;

    const currentTurn = this.context.gameState.currentTurn;
    const hasWaited = currentTurn > monster.setTurn;

    if (
      // !monster.isFaceDown ||
      !hasWaited ||
      monster.hasActivatedEffect
    )
      return;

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
      monster.location == "FIELD";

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

    //has lettal trap
    const isBaiting = synergies.hasKillTraps;
    //buff game change
    const canTrickToWin = this.hasCombatTrickGameChanger(
      currentMana,
      snapshot,
      monster,
    );
    //change pos trap/spell
    const canExposeTarget =
      synergies.posModifiers.length > 0 &&
      strongestEnemy !== null &&
      (strongestEnemy.isAtkMode ? myAtk > enemyDef : myAtk > enemyAtk);

    if (isAtkMode) {
      if (
        enemyAtk > myAtk &&
        !isBaiting &&
        !canTrickToWin &&
        !canExposeTarget
      ) {
        moves.push({
          type: "CHANGE_POS",
          card: monster,
          newMode: "DEF",
          isFlip: false,
        });
      }
    } else {
      const canAttack =
        myAtk > enemyEffectiveStat ||
        canTrickToWin ||
        canExposeTarget ||
        isBaiting;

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
    const monsterData = monsterToPlay.getCardData();
    const atk = monsterData.atk || 0;
    const cost = overrideManaCost ?? monsterData.manaCost;
    const remainingMana = currentMana - cost;

    const strongestEnemy = FieldAnalyzer.getStrongestMonsterTarget(
      playerMonsters,
      "ATK",
    );

    const isNormalSummon = overrideManaCost === undefined;
    const effect = monsterData.effects;

    if (isNormalSummon && effect?.trigger === "ON_SUMMON") {
      // Burn letal encerra o duelo imediatamente
      if (effect.type === "BURN" && (effect.value || 0) >= data.playerLP) {
        return "ATK";
      }

      //monster with on_summon effect trigger (destroy/bounce or other)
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
    }

    if (!strongestEnemy) {
      if (atk > ASSUMED_DEF_WHEN_IS_FACEDOWN) return "ATK";
    } else {
      const enemyValue = strongestEnemy.isAtkMode
        ? strongestEnemy.getCardData().atk || 0
        : (strongestEnemy.getCardData().def ?? 0);

      const beatsEnemy = strongestEnemy.isAtkMode
        ? atk >= enemyValue
        : atk > enemyValue;

      //if atk is equal or high than enemy value
      if (beatsEnemy) return "ATK";
    }

    if (this.hasCombatTrickGameChanger(remainingMana, data, monsterToPlay))
      return "ATK";

    if (synergies.hasKillTraps) return "ATK";

    if (advantage.isThreatened) return "DEF";

    if (advantage.isWinning) return "ATK";

    return "DEF";
  }

  private hasCombatTrickGameChanger(
    remainingMana: number,
    snapshot: FieldSnapshot,
    monsterToCheck: Card,
  ): boolean {
    const { atkModifiers } = snapshot.synergies;
    const hand = this.context.getHand(this.side).hand;

    for (const modifierCard of atkModifiers) {
      //ignores trap (trap can only be actived in enemy battle phase)
      if (modifierCard.getType() == "TRAP") continue;

      const isFromHand = hand.includes(modifierCard);
      const cost = modifierCard.getCardData().manaCost;

      if (isFromHand && cost > remainingMana) continue;

      const effect = modifierCard.getCardData().effects;
      if (!effect) continue;

      const isBuff = effect.type == "BOOST_ATK";
      const effectValue = effect.value || 0;

      if (isBuff) {
        const result = EffectAnalyzer.analyzeSpecificAtkShift(
          this.context,
          monsterToCheck,
          effectValue,
          true,
        );
        if (result.isGameChanger) return true;
      } else {
        //nerf attack: check if nerf value is game changer
        const strongestEnemy = FieldAnalyzer.getStrongestMonsterTarget(
          snapshot.playerMonsters,
          "ATK",
        );
        if (!strongestEnemy) continue;

        const myAtk = monsterToCheck.getCardData().atk || 0;
        const enemyAtk = strongestEnemy.getCardData().atk || 0;
        if (myAtk <= enemyAtk && myAtk > enemyAtk - effectValue) {
          return true;
        }
      }
    }

    return false;
  }
}
