import { describe, it, expect, beforeEach, vi } from "vitest";
import { CombatScorer } from "./CombatScorer";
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
    hasAttacked: false,
    hasChangedPosition: false,
    setTurn: 1,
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

const setTurn = (context: IBattleContext, turn: number) => {
  Object.defineProperty(context.gameState, "currentTurn", {
    value: turn,
    configurable: true,
  });
};

describe("CombatScorer", () => {
  let context: IBattleContext;
  let scorer: CombatScorer;

  beforeEach(() => {
    context = createMockBattleContext();
    setTurn(context, 2);
    scorer = new CombatScorer(context);
  });

  describe("scoreAtkShift", () => {
    it("should reject invalid targets and block Main Phase ATK shifts on Turn 1", () => {
      const enemy = makeCard({ atk: 40 }, { owner: "PLAYER", isAtkMode: true });
      const allyAtk = makeCard(
        { atk: 30 },
        { owner: "OPPONENT", isAtkMode: true },
      );
      const allyDef = makeCard(
        { atk: 30 },
        { owner: "OPPONENT", isAtkMode: false, isDefMode: true },
      );

      expect(
        scorer.scoreAtkShift(
          { type: "BOOST_ATK", targetSide: "OWNER", value: 20 },
          makeSnapshot(),
          null,
        ),
      ).toBe(0);

      expect(
        scorer.scoreAtkShift(
          { type: "BOOST_ATK", targetSide: "OWNER", value: 20 },
          makeSnapshot(),
          enemy,
        ),
      ).toBe(0);

      expect(
        scorer.scoreAtkShift(
          { type: "BOOST_ATK", targetSide: "OWNER", value: 20 },
          makeSnapshot(),
          allyDef,
        ),
      ).toBe(0);

      expect(
        scorer.scoreAtkShift(
          { type: "NERF_ATK", targetSide: "OPPONENT", value: 20 },
          makeSnapshot(),
          allyDef,
        ),
      ).toBe(0);

      setTurn(context, 1);
      context.field.monsterSlots.OPPONENT = [allyAtk, null, null];
      context.field.monsterSlots.PLAYER = [enemy, null, null];
      expect(
        scorer.scoreAtkShift(
          { type: "BOOST_ATK", targetSide: "OWNER", value: 20 },
          makeSnapshot({ npcMonsters: [allyAtk], playerMonsters: [enemy] }),
          allyAtk,
        ),
      ).toBe(0);
    });

    it("should give GAME_CHANGER score when BOOST_ATK lets NPC beat a stronger enemy", () => {
      const npcMonster = makeCard({ atk: 35 }, { owner: "OPPONENT" });
      const enemy = makeCard({ atk: 50 }, { owner: "PLAYER" });

      context.field.monsterSlots.OPPONENT = [npcMonster, null, null];
      context.field.monsterSlots.PLAYER = [enemy, null, null];

      const score = scorer.scoreAtkShift(
        { type: "BOOST_ATK", targetSide: "OWNER", value: 20 },
        makeSnapshot({ npcMonsters: [npcMonster], playerMonsters: [enemy] }),
        npcMonster,
      );

      expect(score).toBe(AI_CONFIG.SCORES.GAME_CHANGER);
    });

    it("should give GAME_CHANGER score on lethal direct attack buff", () => {
      const npcMonster = makeCard({ atk: 40 }, { owner: "OPPONENT" });
      context.field.monsterSlots.OPPONENT = [npcMonster, null, null];

      const score = scorer.scoreAtkShift(
        { type: "BOOST_ATK", targetSide: "OWNER", value: 20 },
        makeSnapshot({ playerLP: 55, npcMonsters: [npcMonster] }),
        npcMonster,
      );

      expect(score).toBe(AI_CONFIG.SCORES.GAME_CHANGER);
    });

    it("should NOT waste BOOST_ATK or NERF_ATK on already-beaten enemies unless lethal", () => {
      const npcMonster = makeCard({ atk: 60 }, { owner: "OPPONENT" });
      const enemy = makeCard({ atk: 40 }, { owner: "PLAYER" });
      context.field.monsterSlots.OPPONENT = [npcMonster, null, null];
      context.field.monsterSlots.PLAYER = [enemy, null, null];

      const nonLethalSnapshot = makeSnapshot({
        playerLP: 200,
        npcMonsters: [npcMonster],
        playerMonsters: [enemy],
        advantage: {
          isThreatened: false,
          resourceLead: 2,
          defensiveGap: 10,
          isWinning: true,
        },
      });

      expect(
        scorer.scoreAtkShift(
          { type: "BOOST_ATK", targetSide: "OWNER", value: 25 },
          nonLethalSnapshot,
          npcMonster,
        ),
      ).toBe(0);

      expect(
        scorer.scoreAtkShift(
          { type: "NERF_ATK", targetSide: "OPPONENT", value: 25 },
          nonLethalSnapshot,
          enemy,
        ),
      ).toBe(0);

      // Same debuff when lethal -> GAME_CHANGER
      const lethalSnapshot = makeSnapshot({
        playerLP: 40,
        npcMonsters: [npcMonster],
        playerMonsters: [enemy],
      });
      expect(
        scorer.scoreAtkShift(
          { type: "NERF_ATK", targetSide: "OPPONENT", value: 20 },
          lethalSnapshot,
          enemy,
        ),
      ).toBe(AI_CONFIG.SCORES.GAME_CHANGER);
    });

    it("should score reactive NERF_ATK during combat when it saves defender or stops piercing lethal", () => {
      const attacker = makeCard({ atk: 50 }, { owner: "PLAYER" });
      const defender = makeCard({ atk: 40 }, { owner: "OPPONENT" });

      context.combat.currentAttacker = attacker;
      context.combat.currentTarget = defender;

      expect(
        scorer.scoreAtkShift(
          { type: "NERF_ATK", targetSide: "OPPONENT", value: 15 },
          makeSnapshot(),
          attacker,
        ),
      ).toBe(AI_CONFIG.SCORES.GAME_CHANGER);

      expect(
        scorer.scoreAtkShift(
          { type: "NERF_ATK", targetSide: "OPPONENT", value: 5 },
          makeSnapshot(),
          attacker,
        ),
      ).toBe(0);

      // Piercing lethal prevention
      const piercer = makeCard(
        { atk: 50, passive: ["PIERCING"] },
        { owner: "PLAYER" },
      );
      const lowDef = makeCard(
        { atk: 10, def: 20 },
        { owner: "OPPONENT", isAtkMode: false, isDefMode: true },
      );
      context.combat.currentAttacker = piercer;
      context.combat.currentTarget = lowDef;

      expect(
        scorer.scoreAtkShift(
          { type: "NERF_ATK", targetSide: "OPPONENT", value: 20 },
          makeSnapshot({ npcLP: 25 }),
          piercer,
        ),
      ).toBe(AI_CONFIG.SCORES.GAME_CHANGER);
    });

    it("should score reactive NERF_ATK on direct attack", () => {
      const attacker = makeCard({ atk: 40 }, { owner: "PLAYER" });
      context.combat.currentAttacker = attacker;
      context.combat.currentTarget = null;

      expect(
        scorer.scoreAtkShift(
          { type: "NERF_ATK", targetSide: "OPPONENT", value: 10 },
          makeSnapshot({ npcLP: 35 }),
          attacker,
        ),
      ).toBe(AI_CONFIG.SCORES.GAME_CHANGER);

      expect(
        scorer.scoreAtkShift(
          { type: "NERF_ATK", targetSide: "OPPONENT", value: 20 },
          makeSnapshot({ npcLP: 300 }),
          attacker,
        ),
      ).toBe(AI_CONFIG.TACTICS.KILL_POTENTIAL);
      expect(
        scorer.scoreAtkShift(
          { type: "NERF_ATK", targetSide: "OPPONENT", value: 10 },
          makeSnapshot({ npcLP: 300 }),
          attacker,
        ),
      ).toBe(0);
    });
  });

  describe("scoreDefShift", () => {
    it("should reject BOOST_DEF on ATK-mode monsters and score it for DEF-mode walls", () => {
      const allyAtk = makeCard(
        { atk: 10, def: 35 },
        { owner: "OPPONENT", isAtkMode: true, isDefMode: false },
      );
      const allyDef = makeCard(
        { atk: 10, def: 35 },
        { owner: "OPPONENT", isAtkMode: false, isDefMode: true },
      );
      const enemy = makeCard({ atk: 50, def: 20 }, { owner: "PLAYER" });

      const snapshot = makeSnapshot({
        npcMonsters: [allyAtk, allyDef],
        playerMonsters: [enemy],
        advantage: {
          isThreatened: true,
          resourceLead: 0,
          defensiveGap: -15,
          isWinning: false,
        },
      });

      // ATK-mode monster -> 0
      expect(
        scorer.scoreDefShift(
          { type: "BOOST_DEF", targetSide: "OWNER", value: 20 },
          snapshot,
          allyAtk,
        ),
      ).toBe(0);

      // DEF-mode monster turning into a 55 DEF wall against 50 ATK
      expect(
        scorer.scoreDefShift(
          { type: "BOOST_DEF", targetSide: "OWNER", value: 20 },
          snapshot,
          allyDef,
        ),
      ).toBe(
        AI_CONFIG.TACTICS.POS_CHANGE + AI_CONFIG.FIELD.THREAT_HIGH + 10 + 35,
      );
    });

    it("should score reactive IRON_BARRIER (BOOST_DEF) when it saves the attacked DEF monster", () => {
      const attacker = makeCard({ atk: 50 }, { owner: "PLAYER" });
      const defender = makeCard(
        { atk: 20, def: 35 },
        { owner: "OPPONENT", isAtkMode: false, isDefMode: true },
      );

      context.combat.currentAttacker = attacker;
      context.combat.currentTarget = defender;

      // 35 + 25 = 60 > 50 -> saves defender and reflects damage!
      expect(
        scorer.scoreDefShift(
          { type: "BOOST_DEF", targetSide: "OWNER", value: 25 },
          makeSnapshot(),
          defender,
        ),
      ).toBe(AI_CONFIG.SCORES.GAME_CHANGER + 15);

      // Direct attack (no defender) -> 0
      context.combat.currentTarget = null;
      expect(
        scorer.scoreDefShift(
          { type: "BOOST_DEF", targetSide: "OWNER", value: 25 },
          makeSnapshot(),
          defender,
        ),
      ).toBe(0);
    });

    it("should score NERF_DEF on enemy defense monster only when a ready attacker can kill it", () => {
      const npc = makeCard({ atk: 45 }, { owner: "OPPONENT" });
      const enemyWall = makeCard(
        { atk: 10, def: 50 },
        { owner: "PLAYER", isAtkMode: false, isDefMode: true },
      );

      const snapshot = makeSnapshot({
        npcMonsters: [npc],
        playerMonsters: [enemyWall],
      });

      expect(
        scorer.scoreDefShift(
          { type: "NERF_DEF", targetSide: "OPPONENT", value: 15 },
          snapshot,
          enemyWall,
        ),
      ).toBe(AI_CONFIG.TACTICS.KILL_POTENTIAL + 10);

      // Null target, wrong owner, or nerf too small -> 0
      expect(
        scorer.scoreDefShift(
          { type: "BOOST_DEF", targetSide: "OWNER", value: 10 },
          snapshot,
          null,
        ),
      ).toBe(0);
      expect(
        scorer.scoreDefShift(
          { type: "NERF_DEF", targetSide: "OPPONENT", value: 2 },
          snapshot,
          enemyWall,
        ),
      ).toBe(0);
      expect(
        scorer.scoreDefShift(
          { type: "NERF_DEF", targetSide: "OPPONENT", value: 15 },
          snapshot,
          npc,
        ),
      ).toBe(0);
    });
  });

  describe("scoreChangePosEffect", () => {
    it("should score reactive CHANGE_POS during combat when it cancels a threatening attack", () => {
      const attacker = makeCard({ atk: 60 }, { owner: "PLAYER" });
      const defender = makeCard({ atk: 30 }, { owner: "OPPONENT" });

      context.combat.currentAttacker = attacker;
      context.combat.currentTarget = defender;

      expect(
        scorer.scoreChangePosEffect(makeSnapshot(), attacker),
      ).toBe(AI_CONFIG.SCORES.GAME_CHANGER);

      // Non-threatening attack -> 0
      const strongDef = makeCard({ atk: 80 }, { owner: "OPPONENT" });
      context.combat.currentTarget = strongDef;
      expect(scorer.scoreChangePosEffect(makeSnapshot(), attacker)).toBe(0);
    });

    it("should return 0 for own monster, Turn 1, already-killable enemy, or unkillable enemy", () => {
      const ally = makeCard({ atk: 30, def: 10 }, { owner: "OPPONENT" });
      const weakEnemy = makeCard({ atk: 20, def: 10 }, { owner: "PLAYER" });
      const strongNpc = makeCard({ atk: 50, def: 20 }, { owner: "OPPONENT" });
      const boss = makeCard({ atk: 70, def: 70 }, { owner: "PLAYER" });

      expect(scorer.scoreChangePosEffect(makeSnapshot(), ally)).toBe(0);
      expect(
        scorer.scoreChangePosEffect(
          makeSnapshot({ npcMonsters: [strongNpc] }),
          weakEnemy,
        ),
      ).toBe(0);

      // Unkillable boss (70/70) in Main Phase: flipping to DEF doesn't let NPC kill it -> 0!
      expect(
        scorer.scoreChangePosEffect(
          makeSnapshot({
            npcMonsters: [ally],
            advantage: {
              isThreatened: true,
              resourceLead: 0,
              defensiveGap: -50,
              isWinning: false,
            },
          }),
          boss,
        ),
      ).toBe(0);

      // Turn 1 -> 0
      setTurn(context, 1);
      const glassCannon = makeCard({ atk: 60, def: 15 }, { owner: "PLAYER" });
      expect(
        scorer.scoreChangePosEffect(
          makeSnapshot({ npcMonsters: [strongNpc] }),
          glassCannon,
        ),
      ).toBe(0);
    });

    it("should score flipping high-ATK/low-DEF or high-DEF/low-ATK enemy when NPC can kill it", () => {
      const npc = makeCard({ atk: 35 }, { owner: "OPPONENT" });
      const glassCannon = makeCard(
        { atk: 60, def: 15 },
        { owner: "PLAYER", isAtkMode: true, isDefMode: false },
      );
      const wall = makeCard(
        { atk: 10, def: 60 },
        { owner: "PLAYER", isAtkMode: false, isDefMode: true },
      );

      expect(
        scorer.scoreChangePosEffect(
          makeSnapshot({ npcMonsters: [npc] }),
          glassCannon,
        ),
      ).toBe(
        AI_CONFIG.TACTICS.POS_CHANGE + AI_CONFIG.TACTICS.KILL_POTENTIAL + 20,
      );

      expect(
        scorer.scoreChangePosEffect(
          makeSnapshot({ npcMonsters: [npc] }),
          wall,
        ),
      ).toBe(
        AI_CONFIG.TACTICS.POS_CHANGE + AI_CONFIG.TACTICS.KILL_POTENTIAL + 10,
      );

      // Aggressive flip against face-down monster when winning with strong attacker
      const strongNpc = makeCard({ atk: 60 }, { owner: "OPPONENT" });
      const hiddenEnemy = makeCard(
        { atk: 10, def: 70 },
        { owner: "PLAYER", isFaceDown: true, isAtkMode: false, isDefMode: true },
      );

      expect(
        scorer.scoreChangePosEffect(
          makeSnapshot({
            npcMonsters: [strongNpc],
            currentLP: 200,
            advantage: {
              isThreatened: false,
              resourceLead: 1,
              defensiveGap: 10,
              isWinning: true,
            },
          }),
          hiddenEnemy,
        ),
      ).toBe(
        AI_CONFIG.TACTICS.POS_CHANGE + AI_CONFIG.TACTICS.KILL_POTENTIAL - 10,
      );
    });
  });
});
