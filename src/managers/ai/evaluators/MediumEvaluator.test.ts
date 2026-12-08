import { describe, it, expect, beforeEach, vi } from "vitest";
import { MediumEvaluator } from "./MediumEvaluator";
import { AI_CONFIG } from "../../../constants/AIConfig";
import { LAYOUT_CONFIG } from "../../../constants/LayoutConfig";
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
    location: "FIELD",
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

describe("MediumEvaluator", () => {
  let context: IBattleContext;
  let evaluator: MediumEvaluator;

  beforeEach(() => {
    context = createMockBattleContext();
    setTurn(context, 2);
    context.getHand = vi.fn().mockReturnValue({
      hand: [],
      maxHandSize: 6,
    });
    evaluator = new MediumEvaluator(context);
  });

  describe("Targeting fixes", () => {
    it("should return null for CHANGE_POS when no enemy becomes killable (no fallthrough)", () => {
      const npcWeak = makeCard({ atk: 20, def: 45 }, { owner: "OPPONENT" });
      const alligator = makeCard(
        { atk: 42, def: 35, passive: ["PIERCING"] },
        { owner: "PLAYER", isAtkMode: true },
      );

      const snapshot = makeSnapshot({
        npcMonsters: [npcWeak],
        playerMonsters: [alligator],
      });

      expect(
        evaluator.getBestTarget(
          { type: "CHANGE_POS", targetSide: "OPPONENT" },
          snapshot,
        ),
      ).toBeNull();
    });

    it("should return null for BOOST_DEF when NPC has only ATK-mode monsters", () => {
      const atkMonster = makeCard(
        { atk: 50, def: 40 },
        { owner: "OPPONENT", isAtkMode: true, isDefMode: false },
      );

      expect(
        evaluator.getBestTarget(
          { type: "BOOST_DEF", targetSide: "OWNER", value: 15 },
          makeSnapshot({ npcMonsters: [atkMonster] }),
        ),
      ).toBeNull();
    });

    it("should target own face-down DEF-mode monster for BOOST_DEF", () => {
      const setDefender = makeCard(
        { atk: 32, def: 45 },
        { owner: "OPPONENT", isAtkMode: false, isDefMode: true, isFaceDown: true },
      );

      expect(
        evaluator.getBestTarget(
          { type: "BOOST_DEF", targetSide: "OWNER", value: 15 },
          makeSnapshot({ npcMonsters: [setDefender] }),
        ),
      ).toBe(setDefender);
    });

    it("should prioritize removing face-up TAUNT when it blocks lethal damage", () => {
      const tauntWall = makeCard(
        { atk: 40, def: 55, passive: ["TAUNT"] },
        { owner: "PLAYER", isAtkMode: false, isDefMode: true },
      );
      const dragon = makeCard({ atk: 65 }, { owner: "OPPONENT" });

      const snapshot = makeSnapshot({
        playerLP: 50,
        npcMonsters: [dragon],
        playerMonsters: [tauntWall],
      });

      expect(
        evaluator.getBestTarget(
          { type: "DESTROY", targetSide: "OPPONENT", targetType: "MONSTER" },
          snapshot,
        ),
      ).toBe(tauntWall);
    });
  });

  describe("Spell spam & Turn-1 protection", () => {
    it("should NOT cast HEAL at full LP even when hand is full (6 cards)", () => {
      const healSpell = makeCard(
        {
          type: "SPELL",
          manaCost: 1,
          effects: { type: "HEAL", targetSide: "OWNER", value: 40 },
        },
        { owner: "OPPONENT", location: "HAND" },
      );

      context.gameState.getHP = vi
        .fn()
        .mockReturnValue(LAYOUT_CONFIG.GAME_STATE.BASE_LP);

      const fullHand = Array.from({ length: 6 }, () => makeCard({}));
      const score = evaluator.evaluateMove(
        {
          type: "PLAY_SPELL",
          card: healSpell,
          mode: "FACE_UP",
          slot: { index: 0, x: 0, y: 0 },
        },
        makeSnapshot({
          npcLP: LAYOUT_CONFIG.GAME_STATE.BASE_LP,
          npcHandCards: fullHand,
        }),
      );

      expect(score).toBe(0);
    });

    it("should block BOOST_ATK on Turn 1", () => {
      setTurn(context, 1);
      const npcMonster = makeCard({ atk: 40 }, { owner: "OPPONENT" });
      const boostSpell = makeCard(
        {
          type: "SPELL",
          manaCost: 1,
          effects: { type: "BOOST_ATK", targetSide: "OWNER", value: 15 },
        },
        { owner: "OPPONENT", location: "HAND" },
      );

      const score = evaluator.evaluateMove(
        {
          type: "PLAY_SPELL",
          card: boostSpell,
          mode: "FACE_UP",
          slot: { index: 0, x: 0, y: 0 },
          params: { target: npcMonster },
        },
        makeSnapshot({ npcMonsters: [npcMonster] }),
      );

      expect(score).toBe(0);
    });
  });

  describe("Attack evaluation (Kamikaze, Traps, Face-down, Lethal, Passives)", () => {
    it("should NOT treat set traps as attack advantage on equal ATK trades", () => {
      const npc = makeCard({ atk: 50 }, { owner: "OPPONENT" });
      const player = makeCard({ atk: 50 }, { owner: "PLAYER" });
      const playerTrap = makeCard({ type: "TRAP" }, { owner: "PLAYER" });

      context.field.monsterSlots.OPPONENT = [npc, null, null];
      context.field.monsterSlots.PLAYER = [player, null, null];

      const score = evaluator.evaluateMove(
        { type: "ATTACK", attacker: npc, target: player },
        makeSnapshot({
          npcMonsters: [npc],
          playerMonsters: [player],
          playerSupports: [playerTrap],
          synergies: {
            hasKillTraps: true,
            atkModifiers: [],
            posModifiers: [],
            protectionCards: [],
          },
        }),
      );

      expect(score).toBeLessThan(0);
    });

    it("should prevent equal-ATK kamikaze when leaving board empty exposes AI to lethal", () => {
      const npc = makeCard({ atk: 50 }, { owner: "OPPONENT" });
      const enemy1 = makeCard({ atk: 50 }, { owner: "PLAYER" });
      const enemy2 = makeCard({ atk: 65 }, { owner: "PLAYER" });

      context.field.monsterSlots.OPPONENT = [npc, null, null];
      context.field.monsterSlots.PLAYER = [enemy1, enemy2, null];

      const score = evaluator.evaluateMove(
        { type: "ATTACK", attacker: npc, target: enemy1 },
        makeSnapshot({
          npcLP: 60,
          npcMonsters: [npc],
          playerMonsters: [enemy1, enemy2],
        }),
      );

      expect(score).toBe(-100);
    });

    it("should NOT suicide weak monster into face-down monster and should pick weakest safe prober", () => {
      const weak = makeCard({ atk: 20 }, { owner: "OPPONENT" });
      const medium = makeCard({ atk: 42 }, { owner: "OPPONENT" });
      const strong = makeCard({ atk: 65 }, { owner: "OPPONENT" });
      const faceDown = makeCard({}, { owner: "PLAYER", isFaceDown: true });

      const snapshot = makeSnapshot({
        npcMonsters: [weak, medium, strong],
        playerMonsters: [faceDown],
      });

      expect(
        evaluator.evaluateMove(
          { type: "ATTACK", attacker: weak, target: faceDown },
          snapshot,
        ),
      ).toBe(-50);

      expect(
        evaluator.evaluateMove(
          { type: "ATTACK", attacker: medium, target: faceDown },
          snapshot,
        ),
      ).toBe(120);
    });

    it("should prioritize lethal combat damage without overkill penalty and value LIFESTEAL", () => {
      const dragon = makeCard({ atk: 65 }, { owner: "OPPONENT" });
      const weakEnemy = makeCard({ atk: 20 }, { owner: "PLAYER" });

      expect(
        evaluator.evaluateMove(
          { type: "ATTACK", attacker: dragon, target: weakEnemy },
          makeSnapshot({
            playerLP: 45,
            npcMonsters: [dragon],
            playerMonsters: [weakEnemy],
          }),
        ),
      ).toBe(AI_CONFIG.SCORES.LETHAL_BURN);

      const lifestealer = makeCard(
        { atk: 45, passive: ["LIFESTEAL"] },
        { owner: "OPPONENT" },
      );
      const normal = makeCard({ atk: 45 }, { owner: "OPPONENT" });
      const target = makeCard({ atk: 30 }, { owner: "PLAYER" });
      const injuredSnapshot = makeSnapshot({
        npcLP: 150,
        npcMonsters: [lifestealer, normal],
        playerMonsters: [target],
      });

      const lsScore = evaluator.evaluateMove(
        { type: "ATTACK", attacker: lifestealer, target },
        injuredSnapshot,
      );
      const normalScore = evaluator.evaluateMove(
        { type: "ATTACK", attacker: normal, target },
        injuredSnapshot,
      );

      expect(lsScore).toBeGreaterThan(normalScore);
    });

    it("should pair weakest winning attacker against DEF targets and strongest threat first against ATK targets", () => {
      const dragon = makeCard({ atk: 65, def: 50 }, { owner: "OPPONENT" });
      const goblin = makeCard({ atk: 38, def: 30 }, { owner: "OPPONENT" });
      const defBard = makeCard(
        { atk: 32, def: 30 },
        { owner: "PLAYER", isAtkMode: false, isDefMode: true },
      );

      const defSnapshot = makeSnapshot({
        npcMonsters: [dragon, goblin],
        playerMonsters: [defBard],
      });

      const dragonVsDef = evaluator.evaluateMove(
        { type: "ATTACK", attacker: dragon, target: defBard },
        defSnapshot,
      );
      const goblinVsDef = evaluator.evaluateMove(
        { type: "ATTACK", attacker: goblin, target: defBard },
        defSnapshot,
      );
      expect(goblinVsDef).toBeGreaterThan(dragonVsDef);

      const atkAlligator = makeCard(
        { atk: 42, def: 35 },
        { owner: "PLAYER", isAtkMode: true },
      );
      const atkBard = makeCard(
        { atk: 32, def: 30 },
        { owner: "PLAYER", isAtkMode: true },
      );
      const atkSnapshot = makeSnapshot({
        npcMonsters: [dragon, goblin],
        playerMonsters: [atkAlligator, atkBard],
      });

      const dragonVsAlligator = evaluator.evaluateMove(
        { type: "ATTACK", attacker: dragon, target: atkAlligator },
        atkSnapshot,
      );
      const dragonVsBard = evaluator.evaluateMove(
        { type: "ATTACK", attacker: dragon, target: atkBard },
        atkSnapshot,
      );
      expect(dragonVsAlligator).toBeGreaterThan(dragonVsBard);
    });
  });

  describe("Board development & mana efficiency", () => {
    it("should still summon a strong 2nd monster on an open board when winning instead of passing", () => {
      const goblin = makeCard(
        { id: "GOBLIN_HORDE", atk: 38, def: 30, manaCost: 1 },
        { owner: "OPPONENT", location: "FIELD" },
      );
      const littleKnight = makeCard(
        { id: "LITTLE_KNIGHT", atk: 55, def: 40, manaCost: 2 },
        { owner: "OPPONENT", location: "HAND" },
      );

      const score = evaluator.evaluateMove(
        {
          type: "PLAY_MONSTER",
          card: littleKnight,
          mode: "ATK",
          slot: { index: 1, x: 0, y: 0 },
        },
        makeSnapshot({
          currentMana: 3,
          npcMonsters: [goblin],
          playerMonsters: [],
          npcHandCards: [littleKnight],
          advantage: {
            isWinning: true,
            isThreatened: false,
            resourceLead: 0,
            defensiveGap: 30,
          },
        }),
      );

      expect(score).toBeGreaterThan(AI_CONFIG.SCORES.PASS_THRESHOLD);
    });
  });
});

