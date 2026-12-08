import {
  EFFECTS_REQUIRING_TARGET,
  OFFENSIVE_EFFECTS,
} from "../../../constants/AIConfig";
import { THEME_CONFIG } from "../../../constants/ThemeConfig";
import { EventBus } from "../../../events/EventBus";
import { GameEvent } from "../../../events/GameEvents";
import type { IBattleContext } from "../../../interfaces/IBattleContext";
import type { Card } from "../../../objects/Card";
import type { GameSide, Move } from "../../../types/GameTypes";
import type {
  FieldSnapshot,
  FieldSynergies,
  TacticalAdvantage,
} from "../../../types/StrategyTypes";
import { FieldAnalyzer } from "../analyzers/FieldAnalyzer";
import type { IAIStrategy } from "../interfaces/IAIStrategy";
import type { ITacticalEvaluator } from "../interfaces/ITacticalEvaluator";

export abstract class BaseStrategy implements IAIStrategy {
  public readonly side: GameSide = "OPPONENT";

  constructor(
    public readonly context: IBattleContext,
    protected readonly evaluator: ITacticalEvaluator,
  ) {}

  protected isMatchEnded(snapshot?: FieldSnapshot): boolean {
    if (this.context.gameState.isGameOver) return true;
    const playerLP = snapshot?.playerLP ?? this.context.gameState.getHP("PLAYER");
    const npcLP = snapshot?.npcLP ?? this.context.gameState.getHP("OPPONENT");
    return playerLP <= 0 || npcLP <= 0;
  }

  public async playMainPhase(): Promise<void> {
    let safetyBreak = 0;

    while (safetyBreak < 10) {
      const snapshot = this.createFieldSnapshot();

      if (this.isMatchEnded(snapshot)) break;

      const moves = this.generateMoves(snapshot);
      const betterChoice = this.chooseBestMove(moves, snapshot);

      if (
        !betterChoice ||
        betterChoice.type == "PASS" ||
        this.evaluator.shouldStopMainPhase(betterChoice, snapshot)
      ) {
        break;
      }

      await this.delay(1200);
      if (this.isMatchEnded()) break;

      await this.executeMove(betterChoice);
      if (this.isMatchEnded()) break;

      safetyBreak++;
    }
  }

  public async playBattlePhase(): Promise<void> {
    let atkLimit = 0;

    while (atkLimit < 3) {
      const snapshot = this.createFieldSnapshot();

      if (this.isMatchEnded(snapshot)) break;

      const moves = this.generateMoves(snapshot);

      const combatMoves = moves.filter(
        (m) => m.type == "ATTACK" || m.type == "PASS",
      );
      const bestAttack = this.chooseBestMove(combatMoves, snapshot);

      if (!bestAttack || bestAttack.type == "PASS") break;

      await this.executeMove(bestAttack);
      if (this.isMatchEnded()) break;

      await this.delay(1200);
      if (this.isMatchEnded()) break;

      atkLimit++;
    }
  }

  public generateMoves(data: FieldSnapshot): Move[] {
    const moves: Move[] = [];
    const currentPhase = this.context.currentPhase;

    if (currentPhase == "MAIN") {
      moves.push(...this.mainPhaseAvailableMoves(data));
    }

    if (currentPhase == "BATTLE") {
      moves.push(...this.battlePhaseAvailableMoves());
    }

    moves.push({ type: "PASS" });

    return moves;
  }

  public async executeMove(move: Move): Promise<void> {
    switch (move.type) {
      case "PLAY_MONSTER": {
        await this.context.executePlay(
          move.card,
          this.side,
          "MONSTER",
          move.slot,
          move.mode,
        );

        const monsterEffect = move.card.getCardData().effects;
        if (
          move.mode == "ATK" &&
          monsterEffect?.trigger == "ON_SUMMON" &&
          !move.card.hasActivatedEffect
        ) {
          await this.delay(THEME_CONFIG.ANIMATIONS.DURATIONS.VERY_SLOW);

          const snapshot = this.createFieldSnapshot();
          const target =
            move.params?.target ??
            this.evaluator.getBestTarget(monsterEffect, snapshot);

          if (
            EFFECTS_REQUIRING_TARGET.includes(monsterEffect.type) &&
            !target
          ) {
            break;
          }

          const reviveMode =
            monsterEffect.type === "REVIVE" &&
            target?.getType().includes("MONSTER")
              ? this.determineOptimalPlacementMode(target, snapshot, 0)
              : undefined;

          await this.context.cardActivation(move.card, this.side, {
            target,
            mode: reviveMode,
          });
        }
        break;
      }
      case "PLAY_SPELL":
        await this.context.executePlay(
          move.card,
          this.side,
          "SPELL",
          move.slot,
          move.mode,
        );

        if (move.mode == "FACE_UP") {
          await this.delay(800);
          await this.context.cardActivation(move.card, this.side, move.params);
        }
        break;
      case "CHANGE_POS":
        move.card.hasChangedPosition = true;

        EventBus.emit(GameEvent.CARD_POSITION_CHANGED, {
          card: move.card,
          isFlip: move.isFlip,
          newMode: move.newMode,
        });

        await this.delay(600);
        break;
      case "ATTACK":
        await this.context.onAttackDeclared(move.attacker, move.target);
        break;
      case "ACTIVATE_EFFECT": {
        //reactive priority (active effect of monster or trap)
        const effect = move.card.getCardData().effects;
        if (
          effect &&
          EFFECTS_REQUIRING_TARGET.includes(effect.type) &&
          !move.target
        ) {
          break;
        }

        await this.delay(1000);

        const reviveMode =
          effect?.type === "REVIVE" &&
          move.target?.getType().includes("MONSTER")
            ? this.determineOptimalPlacementMode(
                move.target,
                this.createFieldSnapshot(),
                0,
              )
            : undefined;

        await this.context.cardActivation(move.card, this.side, {
          target: move.target,
          mode: reviveMode,
        });
        break;
      }
      default:
        break;
    }
  }

  public mainPhaseAvailableMoves(data: FieldSnapshot): Move[] {
    const hand = this.context.getHand(this.side).hand;
    const playableCards = FieldAnalyzer.getPlayableCards(
      hand,
      data.currentMana,
    );

    const moves: Move[] = [];

    moves.push(...this.getHandMoves(playableCards, data));
    moves.push(...this.getFieldMoves(data));

    return moves;
  }

  public battlePhaseAvailableMoves(): Move[] {
    const attackers = FieldAnalyzer.getValidFieldCards(
      this.context.field.monsterSlots[this.side],
    );
    const targets = FieldAnalyzer.getValidFieldCards(
      this.context.field.monsterSlots.PLAYER,
    );
    const tauntTargets = targets.filter(
      (t) => !t.isFaceDown && t.getCardData().passive?.includes("TAUNT"),
    );

    const validTargets = tauntTargets.length > 0 ? tauntTargets : targets;
    const moves: Move[] = [];

    attackers.forEach((attacker) => {
      if (attacker.isFaceDown || attacker.hasAttacked || attacker.isDefMode)
        return;
      if (validTargets.length > 0) {
        validTargets.forEach((target) =>
          moves.push({ type: "ATTACK", attacker, target }),
        );
      } else {
        moves.push({ type: "ATTACK", attacker, target: null });
      }
    });
    return moves;
  }

  public async getCombatResponse(attacker: Card): Promise<Move | null> {
    const snapshot = this.createFieldSnapshot();
    const moves: Move[] = [];
    const currentTurn = this.context.gameState.currentTurn;

    const validSupports = FieldAnalyzer.getValidFieldCards(
      snapshot.npcSupports,
    );

    for (const support of validSupports) {
      if (!support.isFaceDown) continue;

      const effect = support.getCardData().effects;
      if (!effect) continue;

      if (support.getType() === "TRAP" && currentTurn <= support.setTurn)
        continue;

      const chosenTarget = this.resolveCombatResponseTarget(
        effect,
        attacker,
        snapshot,
      );
      if (EFFECTS_REQUIRING_TARGET.includes(effect.type) && !chosenTarget) {
        continue;
      }

      moves.push({
        type: "ACTIVATE_EFFECT",
        card: support,
        target: chosenTarget,
      });
    }

    // Eligible NEXT_TURN effect monsters on field can also respond to player attacks
    const validMonsters = FieldAnalyzer.getValidFieldCards(
      snapshot.npcMonsters,
    );

    for (const monster of validMonsters) {
      if (
        monster.isFaceDown ||
        monster.getType() !== "EFFECT_MONSTER" ||
        monster.hasActivatedEffect
      ) {
        continue;
      }

      const effect = monster.getCardData().effects;
      if (!effect || effect.trigger === "ON_SUMMON") continue;
      if (currentTurn <= monster.setTurn) continue;

      const chosenTarget = this.resolveCombatResponseTarget(
        effect,
        attacker,
        snapshot,
      );
      if (EFFECTS_REQUIRING_TARGET.includes(effect.type) && !chosenTarget) {
        continue;
      }

      moves.push({
        type: "ACTIVATE_EFFECT",
        card: monster,
        target: chosenTarget,
      });
    }

    if (moves.length == 0) return null;

    const scored = moves
      .map((move) => ({
        move,
        score: this.evaluator.evaluateMove(move, snapshot),
      }))
      .sort((a, b) => b.score - a.score);

    const bestReaction = scored[0];

    //if trap have utility return action move
    if (
      bestReaction &&
      bestReaction.score > 20 &&
      bestReaction.move.type == "ACTIVATE_EFFECT"
    ) {
      return bestReaction.move;
    }

    return null;
  }

  private resolveCombatResponseTarget(
    effect: NonNullable<ReturnType<Card["getCardData"]>["effects"]>,
    attacker: Card,
    snapshot: FieldSnapshot,
  ): Card | null {
    if (effect.type === "BOOST_DEF") {
      const defender = this.context.combat.currentTarget;
      return defender && defender.isDefMode ? defender : null;
    }

    if (effect.type === "NERF_DEF") {
      return null;
    }

    if (effect.type === "REVIVE") {
      const isDirectAttack = !this.context.combat.currentTarget;
      const attackerAtk = attacker.getCardData().atk || 0;
      const isDangerousDirectAttack =
        attackerAtk >= snapshot.npcLP || attackerAtk >= 35;

      if (
        !isDirectAttack ||
        !isDangerousDirectAttack ||
        !effect.targetType?.includes("MONSTER") ||
        snapshot.npcMonsters.length >= 3
      ) {
        return null;
      }

      return this.evaluator.getBestTarget(effect, snapshot);
    }

    if (
      (effect.type === "DESTROY" || effect.type === "BOUNCE") &&
      effect.targetType &&
      !effect.targetType.includes("MONSTER")
    ) {
      return null;
    }

    if (OFFENSIVE_EFFECTS.includes(effect.type)) {
      return attacker;
    }

    return this.evaluator.getBestTarget(effect, snapshot);
  }

  public evaluateMove(move: Move, data: FieldSnapshot): number {
    return this.evaluator.evaluateMove(move, data);
  }

  protected chooseBestMove(moves: Move[], snapshot: FieldSnapshot): Move {
    const scored = moves.map((move) => ({
      move,
      score: this.evaluator.evaluateMove(move, snapshot),
    }));

    return scored.sort((a, b) => b.score - a.score)[0].move;
  }

  protected calculateTacticalAdvantage(): TacticalAdvantage {
    const invincibleEnemies = FieldAnalyzer.getInvincibleMonsters(
      this.context,
      "PLAYER",
    );
    const npcMonsters = FieldAnalyzer.getValidFieldCards(
      this.context.field.monsterSlots.OPPONENT,
    );
    const handDiff = FieldAnalyzer.simpleHandAdvantage(this.context);
    const defDiff = FieldAnalyzer.getDefensiveAdvantageLevel(this.context);

    const isWinning =
      invincibleEnemies.length === 0 &&
      npcMonsters.length > 0 &&
      (handDiff >= 0 || defDiff > 0);

    return {
      isWinning,
      defensiveGap: defDiff,
      resourceLead: handDiff,
      isThreatened: invincibleEnemies.length > 0,
    };
  }

  protected createFieldSnapshot(): FieldSnapshot {
    const npcHand = this.context.getHand(this.side).hand;
    const cardList = (
      side: GameSide,
      slotType: "monsterSlots" | "spellSlots" | "graveyardSlot",
    ) => FieldAnalyzer.getValidFieldCards(this.context.field[slotType][side]);

    const npcMonsters = cardList(this.side, "monsterSlots");
    const npcSupports = cardList(this.side, "spellSlots");
    const npcGraveyard = cardList(this.side, "graveyardSlot");

    const playerMonsters = cardList("PLAYER", "monsterSlots");
    const playerSupports = cardList("PLAYER", "spellSlots");
    const playerGraveyard = cardList("PLAYER", "graveyardSlot");

    return {
      playerLP: this.context.gameState.getHP("PLAYER"),
      npcLP: this.context.gameState.getHP("OPPONENT"),
      npcMonsters,
      npcSupports,
      npcGraveyard,
      playerMonsters,
      playerSupports,
      playerGraveyard,
      advantage: this.calculateTacticalAdvantage(),
      currentMana: this.context.gameState.getMana(this.side),
      currentLP: this.context.gameState.getHP(this.side),
      npcHandCards: npcHand,
      synergies: this.calculateSynergies(npcHand, npcMonsters, npcSupports),
    };
  }

  protected calculateSynergies(
    _hand: Card[],
    _npcMonsters: Card[],
    _npcSupports: Card[],
  ): FieldSynergies {
    return {
      hasKillTraps: false,
      atkModifiers: [],
      posModifiers: [],
      protectionCards: [],
    };
  }

  public async delay(ms: number): Promise<Phaser.Time.TimerEvent> {
    return new Promise((resolve) => this.context.time.delayedCall(ms, resolve));
  }

  protected getFieldMoves(_snapshot: FieldSnapshot): Move[] {
    return [];
  }

  protected abstract getHandMoves(
    playableCards: Card[],
    snapshot: FieldSnapshot,
  ): Move[];

  protected abstract determineOptimalPlacementMode(
    monsterToPlay: Card,
    data: FieldSnapshot,
    overrideManaCost?: number,
  ): "ATK" | "DEF";
}
