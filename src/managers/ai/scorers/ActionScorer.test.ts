import { describe, it, expect, beforeEach, vi } from "vitest";
import { ActionScorer } from "./ActionScorer";
import { AI_CONFIG } from "../../../constants/AIConfig";
import type { IBattleContext } from "../../../interfaces/IBattleContext";
import type { Card } from "../../../objects/Card";
import type { CardData, CardType } from "../../../types/CardTypes";
import type { FieldSnapshot } from "../../../types/StrategyTypes";
import { createMockBattleContext, createMockCard } from "../../../test/Mocks";

const makeCard = (
  data: Partial<CardData>,
  overrides: Partial<Card> = {},
): Card => {
  const type: CardType = data.type ?? "MONSTER";
  return createMockCard({
    getType: vi.fn().mockReturnValue(type),
    getCardData: vi.fn().mockReturnValue({
      id: "TEST",
      name: "Test Card",
      description: "",
      type,
      manaCost: 2,
      atk: 0,
      def: 0,
      imageKey: "",
      ...data,
    }),
    isFaceDown: false,
    isAtkMode: true,
    isDefMode: false,
    hasChangedPosition: false,
    setTurn: 0,
    ...overrides,
  });
};

const makeSnapshot = (
  overrides: Partial<FieldSnapshot> = {},
): FieldSnapshot => ({
  playerLP: 300,
  npcLP: 300,
  npcMonsters: [],
  npcSupports: [],
  npcGraveyard: [],
  playerMonsters: [],
  playerSupports: [],
  playerGraveyard: [],
  advantage: {
    isThreatened: false,
    resourceLead: 0,
    defensiveGap: 0,
    isWinning: false,
  },
  currentMana: 5,
  currentLP: 300,
  npcHandCards: [],
  synergies: {
    hasKillTraps: false,
    atkModifiers: [],
    posModifiers: [],
    protectionCards: [],
  },
  ...overrides,
});

describe("ActionScorer", () => {
  let context: IBattleContext;
  let scorer: ActionScorer;

  beforeEach(() => {
    context = createMockBattleContext();
    scorer = new ActionScorer(context);
  });

  describe("scoreDestroyEffect", () => {
    it("should score destroying an invincible enemy monster when NPC cannot beat it from hand", () => {
      const boss = makeCard({ atk: 60 }, { owner: "PLAYER", isAtkMode: true });
      const weakNpc = makeCard(
        { atk: 20 },
        { owner: "OPPONENT", isAtkMode: true },
      );

      context.field.monsterSlots.PLAYER = [boss, null, null];
      context.field.monsterSlots.OPPONENT = [weakNpc, null, null];

      const snapshot = makeSnapshot({
        playerMonsters: [boss],
        npcMonsters: [weakNpc],
      });

      const score = scorer.scoreDestroyEffect(
        { type: "DESTROY", targetSide: "OPPONENT", targetType: "MONSTER" },
        snapshot,
        boss,
      );

      expect(score).toBe(AI_CONFIG.TACTICS.KILL_POTENTIAL + 60 * 0.8);
    });

    it("should return 0 when a playable monster in hand can already beat the target", () => {
      const enemy = makeCard({ atk: 40 }, { owner: "PLAYER", isAtkMode: true });
      const handCounter = makeCard({
        type: "MONSTER",
        atk: 55,
        manaCost: 3,
      });

      context.field.monsterSlots.PLAYER = [enemy, null, null];
      const snapshot = makeSnapshot({
        playerMonsters: [enemy],
        npcHandCards: [handCounter],
        currentMana: 5,
      });

      expect(
        scorer.scoreDestroyEffect(
          { type: "DESTROY", targetSide: "OPPONENT", targetType: "MONSTER" },
          snapshot,
          enemy,
        ),
      ).toBe(0);
    });

    it("should score combat reaction destroy only when attacker threatens defender or LP", () => {
      const attacker = makeCard(
        { atk: 50 },
        { owner: "PLAYER", isAtkMode: true },
      );
      const weakDefender = makeCard(
        { atk: 30 },
        { owner: "OPPONENT", isAtkMode: true },
      );

      context.combat.currentAttacker = attacker;
      context.combat.currentTarget = weakDefender;

      const snapshot = makeSnapshot();

      expect(
        scorer.scoreDestroyEffect(
          { type: "DESTROY", targetSide: "OPPONENT", targetType: "MONSTER" },
          snapshot,
          attacker,
        ),
      ).toBe(AI_CONFIG.TACTICS.KILL_POTENTIAL + 50 * 0.8);

      // Strong defender is not threatened -> should save trap
      const strongDefender = makeCard(
        { atk: 80 },
        { owner: "OPPONENT", isAtkMode: true },
      );
      context.combat.currentTarget = strongDefender;

      expect(
        scorer.scoreDestroyEffect(
          { type: "DESTROY", targetSide: "OPPONENT", targetType: "MONSTER" },
          snapshot,
          attacker,
        ),
      ).toBe(0);
    });

    it("should score destroying opponent spells/traps based on count", () => {
      context.field.spellSlots.PLAYER = [
        makeCard({ type: "TRAP" }),
        makeCard({ type: "SPELL" }),
        null,
      ];

      expect(
        scorer.scoreDestroyEffect(
          { type: "DESTROY", targetSide: "OPPONENT", targetType: "TRAP" },
          makeSnapshot(),
        ),
      ).toBe(55);

      // No specific target passed for MONSTER destroy -> counts invincible threats
      const boss = makeCard({ atk: 80 }, { owner: "PLAYER" });
      context.field.monsterSlots.PLAYER = [boss, null, null];
      expect(
        scorer.scoreDestroyEffect(
          { type: "DESTROY", targetSide: "OPPONENT", targetType: "MONSTER" },
          makeSnapshot(),
        ),
      ).toBe(70);

      // Destroying a non-invincible target returns 0
      const strongNpc = makeCard({ atk: 90 }, { owner: "OPPONENT" });
      context.field.monsterSlots.OPPONENT = [strongNpc, null, null];
      expect(
        scorer.scoreDestroyEffect(
          { type: "DESTROY", targetSide: "OPPONENT", targetType: "MONSTER" },
          makeSnapshot(),
          boss,
        ),
      ).toBe(0);

      // Unknown / missing targetType returns 0
      expect(
        scorer.scoreDestroyEffect(
          { type: "DESTROY", targetSide: "OPPONENT" },
          makeSnapshot(),
        ),
      ).toBe(0);
    });
  });

  describe("scoreReviveEffect", () => {
    it("should penalize heavily (-500) when graveyard is empty or board is full", () => {
      const snapshot = makeSnapshot();

      expect(
        scorer.scoreReviveEffect(
          { type: "REVIVE", targetSide: "OWNER", targetType: "MONSTER" },
          snapshot,
          () => 0,
        ),
      ).toBe(-500);

      context.field.graveyardSlot.OPPONENT = [makeCard({ atk: 40 })];
      const fullBoard = makeSnapshot({
        npcMonsters: [makeCard({}), makeCard({}), makeCard({})],
      });

      expect(
        scorer.scoreReviveEffect(
          { type: "REVIVE", targetSide: "OWNER", targetType: "MONSTER" },
          fullBoard,
          () => 0,
        ),
      ).toBe(-500);
    });

    it("should score reviving a monster with empty board bonus", () => {
      const deadMonster = makeCard({ type: "MONSTER", atk: 50, def: 30 });
      context.field.graveyardSlot.OPPONENT = [deadMonster];

      const snapshot = makeSnapshot({
        npcMonsters: [],
        advantage: {
          isWinning: true,
          isThreatened: false,
          resourceLead: 1,
          defensiveGap: 0,
        },
      });

      const score = scorer.scoreReviveEffect(
        { type: "REVIVE", targetSide: "OWNER", targetType: "MONSTER" },
        snapshot,
        () => 0,
      );

      expect(score).toBe(40 + 50 + AI_CONFIG.FIELD.EMPTY_BONUS);
    });

    it("should score reviving a support card using simulateEffect", () => {
      const spell = makeCard({
        type: "SPELL",
        effects: { type: "BURN", targetSide: "OPPONENT", value: 40 },
      });
      context.field.graveyardSlot.OPPONENT = [spell];

      const score = scorer.scoreReviveEffect(
        { type: "REVIVE", targetSide: "OWNER", targetType: "SPELL" },
        makeSnapshot(),
        () => 60,
      );

      expect(score).toBe(90);
    });
  });

  describe("scoreBounceEffect", () => {
    it("should return 0 if no target or if target is not dangerous", () => {
      expect(scorer.scoreBounceEffect(makeSnapshot(), null)).toBe(0);

      const weakEnemy = makeCard({ atk: 20 }, { owner: "PLAYER" });
      const strongNpc = makeCard({ atk: 50 }, { owner: "OPPONENT" });
      context.field.monsterSlots.PLAYER = [weakEnemy, null, null];
      context.field.monsterSlots.OPPONENT = [strongNpc, null, null];

      expect(scorer.scoreBounceEffect(makeSnapshot(), weakEnemy)).toBe(0);
    });

    it("should score bouncing an invincible target with threat bonus", () => {
      const boss = makeCard({ atk: 70, manaCost: 4 }, { owner: "PLAYER" });
      context.field.monsterSlots.PLAYER = [boss, null, null];

      const snapshot = makeSnapshot({
        advantage: {
          isThreatened: true,
          resourceLead: 0,
          defensiveGap: -20,
          isWinning: false,
        },
      });

      expect(scorer.scoreBounceEffect(snapshot, boss)).toBe(
        AI_CONFIG.TACTICS.KILL_POTENTIAL + 40 + AI_CONFIG.FIELD.THREAT_HIGH,
      );
    });

    it("should score combat reaction bounce against lethal direct attack", () => {
      const attacker = makeCard({ atk: 30, manaCost: 3 }, { owner: "PLAYER" });
      context.combat.currentAttacker = attacker;
      context.combat.currentTarget = null;

      const snapshot = makeSnapshot({ npcLP: 25 });

      expect(scorer.scoreBounceEffect(snapshot, attacker)).toBe(
        AI_CONFIG.TACTICS.KILL_POTENTIAL + 30,
      );

      // Non-threatening reaction against strong defense-mode defender -> 0
      const strongWall = makeCard(
        { atk: 10, def: 60 },
        { owner: "OPPONENT", isAtkMode: false, isDefMode: true },
      );
      context.combat.currentTarget = strongWall;
      expect(scorer.scoreBounceEffect(makeSnapshot(), attacker)).toBe(0);

      // Weak non-lethal direct attack (< 40 ATK) when LP is healthy -> 0
      const tinyAttacker = makeCard({ atk: 30, manaCost: 1 }, { owner: "PLAYER" });
      context.combat.currentAttacker = tinyAttacker;
      context.combat.currentTarget = null;
      expect(scorer.scoreBounceEffect(makeSnapshot({ npcLP: 300 }), tinyAttacker)).toBe(0);
    });

    it("should prioritize permanent DESTROY over GAME_CHANGER against high-stat bosses in combat reaction", () => {
      const redDragon = makeCard(
        { id: "RED_DRAGON", atk: 65, def: 50, manaCost: 3 },
        { owner: "PLAYER", isAtkMode: true },
      );
      const defender = makeCard(
        { atk: 38, def: 30 },
        { owner: "OPPONENT", isAtkMode: true },
      );
      context.combat.currentAttacker = redDragon;
      context.combat.currentTarget = defender;

      const score = scorer.scoreDestroyEffect(
        { type: "DESTROY", targetSide: "OPPONENT", targetType: "MONSTER" },
        makeSnapshot(),
        redDragon,
      );

      expect(score).toBeGreaterThan(AI_CONFIG.SCORES.GAME_CHANGER);
    });

    it("should penalize bouncing value ON_SUMMON monsters unless preventing lethal", () => {
      const piperRat = makeCard(
        {
          id: "PIED_PIPER_RAT",
          type: "EFFECT_MONSTER",
          atk: 30,
          def: 30,
          manaCost: 1,
          effects: {
            type: "DRAW_CARD",
            value: 2,
            targetSide: "OWNER",
            trigger: "ON_SUMMON",
          },
        },
        { owner: "PLAYER", isAtkMode: true },
      );

      // Main Phase: invincible only because board is empty, but bouncing gives opponent +2 cards again
      context.field.monsterSlots.PLAYER = [piperRat, null, null];
      context.field.monsterSlots.OPPONENT = [null, null, null];
      expect(scorer.scoreBounceEffect(makeSnapshot(), piperRat)).toBe(0);

      // Combat reaction preventing lethal direct attack -> still bounces!
      context.combat.currentAttacker = piperRat;
      context.combat.currentTarget = null;
      expect(
        scorer.scoreBounceEffect(makeSnapshot({ npcLP: 25 }), piperRat),
      ).toBeGreaterThan(20);
    });

    it("should score removing a TAUNT blocker that opens lethal and skip removal if CHANGE_POS already solves target", () => {
      Object.defineProperty(context.gameState, "currentTurn", {
        value: 2,
        configurable: true,
      });

      const tauntWall = makeCard(
        { atk: 40, def: 55, passive: ["TAUNT"], manaCost: 2 },
        { owner: "PLAYER", isAtkMode: false, isDefMode: true },
      );
      const dragon = makeCard(
        { atk: 65, def: 50 },
        { owner: "OPPONENT", isAtkMode: true },
      );

      context.field.monsterSlots.PLAYER = [tauntWall, null, null];
      context.field.monsterSlots.OPPONENT = [dragon, null, null];

      const lethalTauntScore = scorer.scoreDestroyEffect(
        { type: "DESTROY", targetSide: "OPPONENT", targetType: "MONSTER" },
        makeSnapshot({
          playerLP: 60,
          npcMonsters: [dragon],
          playerMonsters: [tauntWall],
        }),
        tauntWall,
      );
      expect(lethalTauntScore).toBeGreaterThan(AI_CONFIG.TACTICS.KILL_POTENTIAL);

      // Enemy strong in ATK (52) weak in DEF (20) -> CHANGE_POS solves it, so skip DESTROY
      const archer = makeCard(
        { atk: 52, def: 20 },
        { owner: "PLAYER", isAtkMode: true },
      );
      const goblin = makeCard(
        { atk: 38, def: 30 },
        { owner: "OPPONENT", isAtkMode: true },
      );
      const changePosSpell = makeCard({
        type: "SPELL",
        effects: { type: "CHANGE_POS", targetSide: "OPPONENT" },
      });
      context.field.monsterSlots.PLAYER = [archer, null, null];
      context.field.monsterSlots.OPPONENT = [goblin, null, null];

      expect(
        scorer.scoreDestroyEffect(
          { type: "DESTROY", targetSide: "OPPONENT", targetType: "MONSTER" },
          makeSnapshot({
            npcMonsters: [goblin],
            playerMonsters: [archer],
            synergies: {
              hasKillTraps: false,
              atkModifiers: [],
              posModifiers: [changePosSpell],
              protectionCards: [],
            },
          }),
          archer,
        ),
      ).toBe(0);
    });
  });
});
