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

describe("CombatScorer", () => {
  let context: IBattleContext;
  let scorer: CombatScorer;

  beforeEach(() => {
    context = createMockBattleContext();
    scorer = new CombatScorer(context);
  });

  describe("scoreAtkShift", () => {
    it("should reject invalid targets for BOOST_ATK and NERF_ATK", () => {
      const enemy = makeCard({ atk: 40 }, { owner: "PLAYER", isAtkMode: true });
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

    it("should score reactive NERF_ATK during combat when it saves the defender", () => {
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

      // Too small to save defender (50 - 5 = 45 >= 40) -> 0
      expect(
        scorer.scoreAtkShift(
          { type: "NERF_ATK", targetSide: "OPPONENT", value: 5 },
          makeSnapshot(),
          attacker,
        ),
      ).toBe(0);
    });

    it("should score reactive NERF_ATK on lethal direct attack", () => {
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

      // Non-lethal direct attack with big nerf (>= 20) vs small nerf (< 20)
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

    it("should score already-winning BOOST_ATK and NERF_ATK for big LP damage when winning", () => {
      const npcMonster = makeCard({ atk: 60 }, { owner: "OPPONENT" });
      const enemy = makeCard({ atk: 40 }, { owner: "PLAYER" });
      context.field.monsterSlots.OPPONENT = [npcMonster, null, null];
      context.field.monsterSlots.PLAYER = [enemy, null, null];

      const winningSnapshot = makeSnapshot({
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
          winningSnapshot,
          npcMonster,
        ),
      ).toBe(AI_CONFIG.TACTICS.KILL_POTENTIAL);

      expect(
        scorer.scoreAtkShift(
          { type: "NERF_ATK", targetSide: "OPPONENT", value: 25 },
          winningSnapshot,
          enemy,
        ),
      ).toBe(AI_CONFIG.TACTICS.KILL_POTENTIAL);
    });
  });

  describe("scoreDefShift", () => {
    it("should score BOOST_DEF when it turns own defender into a wall against enemy max ATK", () => {
      const ally = makeCard({ atk: 10, def: 35 }, { owner: "OPPONENT" });
      const enemy = makeCard({ atk: 50, def: 20 }, { owner: "PLAYER" });

      const snapshot = makeSnapshot({
        npcMonsters: [ally],
        playerMonsters: [enemy],
        advantage: {
          isThreatened: true,
          resourceLead: 0,
          defensiveGap: -15,
          isWinning: false,
        },
      });

      // 35 + 20 = 55 > 50 (reflect bonus +10, threatened & no hand counter +35)
      const score = scorer.scoreDefShift(
        { type: "BOOST_DEF", targetSide: "OWNER", value: 20 },
        snapshot,
        ally,
      );

      expect(score).toBe(
        AI_CONFIG.TACTICS.POS_CHANGE + AI_CONFIG.FIELD.THREAT_HIGH + 10 + 35,
      );
    });

    it("should score NERF_DEF on enemy defense monster when it unlocks a kill", () => {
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

      // Null target, wrong owner, or nerf too small to unlock kill -> 0
      expect(
        scorer.scoreDefShift(
          { type: "BOOST_DEF", targetSide: "OWNER", value: 10 },
          snapshot,
          null,
        ),
      ).toBe(0);
      expect(
        scorer.scoreDefShift(
          { type: "BOOST_DEF", targetSide: "OWNER", value: 10 },
          snapshot,
          enemyWall,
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
    it("should return 0 for own monster or when NPC already kills without changing position", () => {
      const ally = makeCard({ atk: 30, def: 10 }, { owner: "OPPONENT" });
      const weakEnemy = makeCard({ atk: 20, def: 10 }, { owner: "PLAYER" });
      const strongNpc = makeCard({ atk: 50, def: 20 }, { owner: "OPPONENT" });

      expect(scorer.scoreChangePosEffect(makeSnapshot(), ally)).toBe(0);
      expect(
        scorer.scoreChangePosEffect(
          makeSnapshot({ npcMonsters: [strongNpc] }),
          weakEnemy,
        ),
      ).toBe(0);
    });

    it("should score flipping a high-ATK / low-DEF enemy to defense so NPC can kill it", () => {
      const npc = makeCard({ atk: 35 }, { owner: "OPPONENT" });
      const glassCannon = makeCard(
        { atk: 60, def: 15 },
        { owner: "PLAYER", isAtkMode: true, isDefMode: false },
      );

      const score = scorer.scoreChangePosEffect(
        makeSnapshot({ npcMonsters: [npc] }),
        glassCannon,
      );

      expect(score).toBe(
        AI_CONFIG.TACTICS.POS_CHANGE + AI_CONFIG.TACTICS.KILL_POTENTIAL + 20,
      );
    });

    it("should score flipping a high-DEF / low-ATK enemy to attack so NPC can kill it", () => {
      const npc = makeCard({ atk: 35 }, { owner: "OPPONENT" });
      const wall = makeCard(
        { atk: 10, def: 60 },
        { owner: "PLAYER", isAtkMode: false, isDefMode: true },
      );

      const score = scorer.scoreChangePosEffect(
        makeSnapshot({ npcMonsters: [npc] }),
        wall,
      );

      expect(score).toBe(
        AI_CONFIG.TACTICS.POS_CHANGE + AI_CONFIG.TACTICS.KILL_POTENTIAL + 10,
      );
    });

    it("should give defensive urgency score when threatened by an invincible enemy", () => {
      const npc = makeCard({ atk: 20 }, { owner: "OPPONENT" });
      const boss = makeCard(
        { atk: 70, def: 70 },
        { owner: "PLAYER", isAtkMode: true },
      );

      expect(
        scorer.scoreChangePosEffect(
          makeSnapshot({
            npcMonsters: [npc],
            advantage: {
              isThreatened: true,
              resourceLead: 0,
              defensiveGap: -50,
              isWinning: false,
            },
          }),
          boss,
        ),
      ).toBe(AI_CONFIG.TACTICS.POS_CHANGE + 15);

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
