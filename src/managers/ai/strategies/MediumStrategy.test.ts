import { describe, it, expect, beforeEach, vi } from "vitest";
import { AIManager } from "../AIManager";
import { MediumStrategy } from "./MediumStrategy";
import type { IBattleContext } from "../../../interfaces/IBattleContext";
import type { Card } from "../../../objects/Card";
import type { CardData, CardType } from "../../../types/CardTypes";
import { createMockBattleContext, createMockCard } from "../../../test/Mocks";

const makeCard = (
  data: Partial<CardData>,
  overrides: Partial<Card> = {},
): Card => {
  const type: CardType = data.type ?? "MONSTER";
  return createMockCard({
    getType: vi.fn().mockReturnValue(type),
    getName: vi.fn().mockReturnValue(data.id ?? "Test Card"),
    getCardData: vi.fn().mockReturnValue({
      id: "TEST",
      type,
      manaCost: 1,
      atk: 0,
      def: 0,
      imageKey: "",
      ...data,
    }),
    isFaceDown: false,
    isAtkMode: true,
    isDefMode: false,
    hasAttacked: false,
    hasActivatedEffect: false,
    hasChangedPosition: false,
    setTurn: 1,
    owner: "OPPONENT",
    location: "HAND",
    ...overrides,
  });
};

const setTurn = (context: IBattleContext, turn: number) => {
  Object.defineProperty(context.gameState, "currentTurn", {
    value: turn,
    configurable: true,
  });
};

describe("MediumStrategy", () => {
  let context: IBattleContext;
  let strategy: MediumStrategy;

  beforeEach(() => {
    context = createMockBattleContext();
    setTurn(context, 3);
    context.currentPhase = "MAIN";
    context.gameState.getMana = vi.fn().mockReturnValue(5);
    context.gameState.getHP = vi.fn().mockReturnValue(300);
    context.field.getFirstAvailableSlot = vi
      .fn()
      .mockReturnValue({ index: 0, x: 500, y: 280 });
    context.getHand = vi.fn().mockReturnValue({
      hand: [],
      maxHandSize: 6,
    });
    strategy = new MediumStrategy(context);
  });

  describe("Combat response (Traps & Effect Monsters)", () => {
    it("should respond to player attacks using IRON_BARRIER (BOOST_DEF) on the attacked DEF monster", async () => {
      const attacker = makeCard(
        { id: "LITTLE_KNIGHT", atk: 55 },
        { owner: "PLAYER", location: "FIELD" },
      );
      const defender = makeCard(
        { id: "PRIESTESS", atk: 32, def: 45 },
        {
          owner: "OPPONENT",
          location: "FIELD",
          isAtkMode: false,
          isDefMode: true,
        },
      );
      const ironBarrier = makeCard(
        {
          id: "IRON_BARRIER",
          type: "TRAP",
          manaCost: 1,
          effects: { type: "BOOST_DEF", value: 25, targetSide: "OWNER" },
        },
        {
          owner: "OPPONENT",
          location: "FIELD",
          isFaceDown: true,
          setTurn: 1,
        },
      );

      context.field.monsterSlots.PLAYER = [attacker, null, null];
      context.field.monsterSlots.OPPONENT = [defender, null, null];
      context.field.spellSlots.OPPONENT = [ironBarrier, null, null];
      context.combat.currentAttacker = attacker;
      context.combat.currentTarget = defender;

      const response = await strategy.getCombatResponse(attacker);

      expect(response).toEqual({
        type: "ACTIVATE_EFFECT",
        card: ironBarrier,
        target: defender,
      });
    });

    it("should respond to player attacks using eligible NEXT_TURN EFFECT_MONSTER (e.g., DARKNESS_WIZARD / APPRENTICE_WARRIOR)", async () => {
      const attacker = makeCard(
        { id: "RED_DRAGON", atk: 65, manaCost: 3 },
        { owner: "PLAYER", location: "FIELD" },
      );
      const squire = makeCard(
        {
          id: "APPRENTICE_WARRIOR",
          type: "EFFECT_MONSTER",
          atk: 25,
          def: 35,
          effects: {
            type: "CHANGE_POS",
            targetSide: "BOTH",
            trigger: "NEXT_TURN",
          },
        },
        {
          owner: "OPPONENT",
          location: "FIELD",
          isFaceDown: false,
          setTurn: 1,
          hasActivatedEffect: false,
        },
      );

      context.field.monsterSlots.PLAYER = [attacker, null, null];
      context.field.monsterSlots.OPPONENT = [squire, null, null];
      context.combat.currentAttacker = attacker;
      context.combat.currentTarget = squire;

      const response = await strategy.getCombatResponse(attacker);

      expect(response).toEqual({
        type: "ACTIVATE_EFFECT",
        card: squire,
        target: attacker,
      });
    });

    it("should NOT trigger VALKYRIE REVIVE on monster-vs-monster combat, and should prefer DARK_TRAP over CHANGE_POS against RED_DRAGON", async () => {
      const redDragon = makeCard(
        { id: "RED_DRAGON", atk: 65, def: 50, manaCost: 3 },
        { owner: "PLAYER", location: "FIELD" },
      );
      const deadMonster = makeCard(
        { id: "LITTLE_KNIGHT", atk: 55, def: 40 },
        { owner: "OPPONENT", location: "GRAVEYARD" },
      );
      const valkyrie = makeCard(
        {
          id: "VALKYRIE",
          type: "EFFECT_MONSTER",
          atk: 50,
          def: 45,
          effects: {
            type: "REVIVE",
            targetSide: "BOTH",
            targetType: "MONSTER",
            trigger: "NEXT_TURN",
          },
        },
        {
          owner: "OPPONENT",
          location: "FIELD",
          isFaceDown: false,
          setTurn: 1,
          hasActivatedEffect: false,
        },
      );

      context.field.monsterSlots.PLAYER = [redDragon, null, null];
      context.field.monsterSlots.OPPONENT = [valkyrie, null, null];
      context.field.graveyardSlot.OPPONENT = [deadMonster];
      context.combat.currentAttacker = redDragon;
      context.combat.currentTarget = valkyrie;

      // Monster vs monster attack: VALKYRIE REVIVE does not cancel attack -> skip
      expect(await strategy.getCombatResponse(redDragon)).toBeNull();

      // Add both APPRENTICE_WARRIOR and DARK_TRAP: against RED_DRAGON (65/50), DESTROY wins over CHANGE_POS
      const squire = makeCard(
        {
          id: "APPRENTICE_WARRIOR",
          type: "EFFECT_MONSTER",
          atk: 25,
          def: 35,
          effects: {
            type: "CHANGE_POS",
            targetSide: "BOTH",
            trigger: "NEXT_TURN",
          },
        },
        {
          owner: "OPPONENT",
          location: "FIELD",
          isFaceDown: false,
          setTurn: 1,
        },
      );
      const darkTrap = makeCard(
        {
          id: "DARK_TRAP",
          type: "TRAP",
          effects: {
            type: "DESTROY",
            targetSide: "OPPONENT",
            targetType: "MONSTER",
          },
        },
        { owner: "OPPONENT", location: "FIELD", isFaceDown: true, setTurn: 1 },
      );
      context.field.monsterSlots.OPPONENT = [valkyrie, squire, null];
      context.field.spellSlots.OPPONENT = [darkTrap, null, null];

      const bossResponse = await strategy.getCombatResponse(redDragon);
      expect(bossResponse?.type).toBe("ACTIVATE_EFFECT");
      if (bossResponse?.type === "ACTIVATE_EFFECT") {
        expect(bossResponse.card).toBe(darkTrap);
      }
    });
  });

  describe("Placement & ON_SUMMON protection", () => {
    it("should place defensive ON_SUMMON monster (PRIESTESS) in DEF when unprotected, and ATK when protected by TAUNT", () => {
      const enemy = makeCard(
        { id: "RED_DRAGON", atk: 65, def: 50 },
        { owner: "PLAYER", location: "FIELD" },
      );
      const priestess = makeCard(
        {
          id: "PRIESTESS",
          type: "EFFECT_MONSTER",
          manaCost: 1,
          atk: 32,
          def: 45,
          effects: {
            type: "HEAL",
            targetSide: "OWNER",
            value: 35,
            trigger: "ON_SUMMON",
          },
        },
        { owner: "OPPONENT", location: "HAND" },
      );

      context.gameState.getHP = vi.fn().mockReturnValue(180);
      context.field.monsterSlots.PLAYER = [enemy, null, null];
      context.getHand = vi.fn((side) => ({
        hand: side === "OPPONENT" ? [priestess] : [],
        maxHandSize: 6,
      })) as unknown as IBattleContext["getHand"];

      // Unprotected -> DEF
      const unprotectedSnapshot = (
        strategy as unknown as {
          createFieldSnapshot: () => ReturnType<
            MediumStrategy["createFieldSnapshot"]
          >;
        }
      ).createFieldSnapshot();
      const unprotectedMoves = strategy.mainPhaseAvailableMoves(
        unprotectedSnapshot,
      );
      const unprotectedSummon = unprotectedMoves.find(
        (m) => m.type === "PLAY_MONSTER" && m.card === priestess,
      );
      expect(unprotectedSummon?.type === "PLAY_MONSTER" && unprotectedSummon.mode).toBe(
        "DEF",
      );

      // Protected by allied face-up TAUNT -> ATK to trigger HEAL
      const sentinel = makeCard(
        {
          id: "IRON_SENTINEL",
          atk: 40,
          def: 55,
          passive: ["TAUNT"],
        },
        {
          owner: "OPPONENT",
          location: "FIELD",
          isFaceDown: false,
          isAtkMode: false,
          isDefMode: true,
        },
      );
      context.field.monsterSlots.OPPONENT = [sentinel, null, null];

      const protectedSnapshot = (
        strategy as unknown as {
          createFieldSnapshot: () => ReturnType<
            MediumStrategy["createFieldSnapshot"]
          >;
        }
      ).createFieldSnapshot();
      const protectedMoves =
        strategy.mainPhaseAvailableMoves(protectedSnapshot);
      const protectedSummon = protectedMoves.find(
        (m) => m.type === "PLAY_MONSTER" && m.card === priestess,
      );
      expect(protectedSummon?.type === "PLAY_MONSTER" && protectedSummon.mode).toBe(
        "ATK",
      );
    });
  });

  describe("Main Phase traps, face-down effects, and flexible move ordering", () => {
    it("should NOT activate set Trap proactively in Main Phase against non-critical weak enemy, and NEVER activate IRON_BARRIER proactively", () => {
      const weakEnemy = makeCard(
        { atk: 30, def: 20 },
        { owner: "PLAYER", location: "FIELD" },
      );
      const strongNpc = makeCard(
        { atk: 55, def: 40 },
        { owner: "OPPONENT", location: "FIELD" },
      );
      const darkTrap = makeCard(
        {
          id: "DARK_TRAP",
          type: "TRAP",
          effects: {
            type: "DESTROY",
            targetSide: "OPPONENT",
            targetType: "MONSTER",
          },
        },
        { owner: "OPPONENT", location: "FIELD", isFaceDown: true, setTurn: 1 },
      );
      const ironBarrier = makeCard(
        {
          id: "IRON_BARRIER",
          type: "TRAP",
          effects: { type: "BOOST_DEF", value: 25, targetSide: "OWNER" },
        },
        { owner: "OPPONENT", location: "FIELD", isFaceDown: true, setTurn: 1 },
      );

      context.field.monsterSlots.PLAYER = [weakEnemy, null, null];
      context.field.monsterSlots.OPPONENT = [strongNpc, null, null];
      context.field.spellSlots.OPPONENT = [darkTrap, ironBarrier, null];

      const snapshot = (
        strategy as unknown as {
          createFieldSnapshot: () => ReturnType<
            MediumStrategy["createFieldSnapshot"]
          >;
        }
      ).createFieldSnapshot();
      const moves = strategy.mainPhaseAvailableMoves(snapshot);

      expect(
        moves.some((m) => m.type === "ACTIVATE_EFFECT" && m.card === darkTrap),
      ).toBe(false);
      expect(
        moves.some(
          (m) => m.type === "ACTIVATE_EFFECT" && m.card === ironBarrier,
        ),
      ).toBe(false);

      // Now make the player LP near-lethal (90 LP vs 55 ATK -> leaves 35 <= 50 LP) -> DARK_TRAP activates!
      context.gameState.getHP = vi.fn().mockReturnValue(90);
      const criticalSnapshot = (
        strategy as unknown as {
          createFieldSnapshot: () => ReturnType<
            MediumStrategy["createFieldSnapshot"]
          >;
        }
      ).createFieldSnapshot();
      const criticalMoves = strategy.mainPhaseAvailableMoves(criticalSnapshot);

      expect(
        criticalMoves.some(
          (m) => m.type === "ACTIVATE_EFFECT" && m.card === darkTrap,
        ),
      ).toBe(true);
    });

    it("should NOT generate ACTIVATE_EFFECT for face-down NEXT_TURN effect monsters", () => {
      const hiddenWizard = makeCard(
        {
          id: "DARKNESS_WIZARD",
          type: "EFFECT_MONSTER",
          atk: 50,
          def: 40,
          effects: {
            type: "BOUNCE",
            targetSide: "OPPONENT",
            targetType: "MONSTER",
            trigger: "NEXT_TURN",
          },
        },
        {
          owner: "OPPONENT",
          location: "FIELD",
          isFaceDown: true,
          isAtkMode: false,
          isDefMode: true,
          setTurn: 1,
        },
      );
      const enemy = makeCard(
        { atk: 60 },
        { owner: "PLAYER", location: "FIELD" },
      );
      context.field.monsterSlots.OPPONENT = [hiddenWizard, null, null];
      context.field.monsterSlots.PLAYER = [enemy, null, null];

      const snapshot = (
        strategy as unknown as {
          createFieldSnapshot: () => ReturnType<
            MediumStrategy["createFieldSnapshot"]
          >;
        }
      ).createFieldSnapshot();
      const moves = strategy.mainPhaseAvailableMoves(snapshot);

      expect(
        moves.some(
          (m) => m.type === "ACTIVATE_EFFECT" && m.card === hiddenWizard,
        ),
      ).toBe(false);

      // Instead, it should offer a tactical FLIP (CHANGE_POS isFlip: true) so it can unlock BOUNCE
      expect(
        moves.some(
          (m) =>
            m.type === "CHANGE_POS" && m.card === hiddenWizard && m.isFlip,
        ),
      ).toBe(true);
    });

    it("should prioritize strong monster (RED_DRAGON) over 1-card DRAW_CARD cycle when mana is tight", () => {
      const drawOne = makeCard(
        {
          id: "DRAW_CARD",
          type: "SPELL",
          manaCost: 1,
          effects: { type: "DRAW_CARD", value: 1, targetSide: "OWNER" },
        },
        { owner: "OPPONENT", location: "HAND" },
      );
      const redDragon = makeCard(
        {
          id: "RED_DRAGON",
          type: "MONSTER",
          manaCost: 3,
          atk: 65,
          def: 50,
        },
        { owner: "OPPONENT", location: "HAND" },
      );

      context.gameState.getMana = vi.fn().mockReturnValue(3);
      context.getHand = vi.fn((side) => ({
        hand: side === "OPPONENT" ? [drawOne, redDragon] : [],
        maxHandSize: 6,
      })) as unknown as IBattleContext["getHand"];

      const snapshot = (
        strategy as unknown as {
          createFieldSnapshot: () => ReturnType<
            MediumStrategy["createFieldSnapshot"]
          >;
        }
      ).createFieldSnapshot();
      const moves = strategy.generateMoves(snapshot);
      const chosen = (
        strategy as unknown as {
          chooseBestMove: (
            m: ReturnType<MediumStrategy["generateMoves"]>,
            s: typeof snapshot,
          ) => ReturnType<MediumStrategy["generateMoves"]>[number];
        }
      ).chooseBestMove(moves, snapshot);

      expect(chosen.type).toBe("PLAY_MONSTER");
      if (chosen.type === "PLAY_MONSTER") {
        expect(chosen.card).toBe(redDragon);
      }
    });

    it("should summon ON_SUMMON DRAW_CARD monster (PIED_PIPER_RAT) in DEF when deck has fewer cards than draw value", () => {
      const piperRat = makeCard(
        {
          id: "PIED_PIPER_RAT",
          type: "EFFECT_MONSTER",
          manaCost: 1,
          atk: 30,
          def: 30,
          effects: {
            type: "DRAW_CARD",
            value: 2,
            targetSide: "OWNER",
            trigger: "ON_SUMMON",
          },
        },
        { owner: "OPPONENT", location: "HAND" },
      );

      context.gameState.getDeckCount = vi.fn().mockReturnValue(1);
      context.getHand = vi.fn((side) => ({
        hand: side === "OPPONENT" ? [piperRat] : [],
        maxHandSize: 6,
      })) as unknown as IBattleContext["getHand"];

      const snapshot = (
        strategy as unknown as {
          createFieldSnapshot: () => ReturnType<
            MediumStrategy["createFieldSnapshot"]
          >;
        }
      ).createFieldSnapshot();
      const moves = strategy.mainPhaseAvailableMoves(snapshot);
      const summon = moves.find(
        (m) => m.type === "PLAY_MONSTER" && m.card === piperRat,
      );

      expect(summon?.type === "PLAY_MONSTER" && summon.mode).toBe("DEF");
    });

    it("should halt AIManager turn immediately when Deck Out sets gameOver during Main Phase", async () => {
      const drawSpell = makeCard(
        {
          id: "POT_OF_LUCK",
          type: "SPELL",
          manaCost: 1,
          effects: { type: "DRAW_CARD", value: 2, targetSide: "OWNER" },
        },
        { owner: "OPPONENT", location: "HAND" },
      );

      context.getHand = vi.fn((side) => ({
        hand: side === "OPPONENT" ? [drawSpell] : [],
        maxHandSize: 6,
      })) as unknown as IBattleContext["getHand"];

      // Simulate Deck Out occurring when spell resolves
      context.cardActivation = vi.fn().mockImplementation(async () => {
        context.gameState.setGameOver(true);
      });

      const aiManager = new AIManager(context, "MEDIUM");
      await aiManager.executeTurn();

      // Should have entered MAIN, then stopped immediately on gameOver (never BATTLE or CHANGE_TURN)
      expect(context.setPhase).toHaveBeenCalledWith("MAIN");
      expect(context.setPhase).not.toHaveBeenCalledWith("BATTLE");
      expect(context.setPhase).not.toHaveBeenCalledWith("CHANGE_TURN");
    });
  });
});

