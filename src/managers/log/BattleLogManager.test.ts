import { describe, it, expect, beforeEach } from "vitest";
import { EventBus } from "../../events/EventBus";
import { GameEvent } from "../../events/GameEvents";
import { BattleLogManager } from "./BattleLogManager";
import type { IBattleContext } from "../../interfaces/IBattleContext";
import type { Card } from "../../objects/Card";
import { createMockBattleContext, createMockCard } from "../../test/Mocks";

describe("BattleLogManager", () => {
  let mockContext: IBattleContext;
  let logManager: BattleLogManager;

  beforeEach(() => {
    EventBus.removeAllListeners();

    mockContext = createMockBattleContext();

    logManager = new BattleLogManager(mockContext);
  });

  it("should record the start of a turn correctly", () => {
    EventBus.emit(GameEvent.TURN_STARTED, {
      side: "PLAYER",
      turnCount: 1,
      actor: "Arthur",
    });

    const entries = logManager.getEntries();
    expect(entries).toHaveLength(1);
    expect(entries[0].type).toBe("TURN_START");
    expect(entries[0].turn).toBe(1);
  });

  it("should record played cards correctly", () => {
    const card = createMockCard({
      owner: "PLAYER",
      getName: () => "Little Knight",
    }) as unknown as Card;

    EventBus.emit(GameEvent.CARD_PLAYED, {
      card,
      side: "PLAYER",
      mode: "ATK",
    });

    const entries = logManager.getEntries();
    expect(entries).toHaveLength(1);
    expect(entries[0].type).toBe("PLAY_CARD");
    expect(entries[0].cardNameKey).toBe("Little Knight");
  });

  it("should record battle resolutions independently of CARD_PLAYED", () => {
    const attacker = createMockCard({
      owner: "PLAYER",
      getName: () => "Dragon",
    }) as unknown as Card;
    const target = createMockCard({
      owner: "OPPONENT",
      getName: () => "Goblin",
    }) as unknown as Card;

    EventBus.emit(GameEvent.BATTLE_RESOLVED, {
      attacker,
      target,
      winner: attacker,
      damage: 500,
    });

    const entries = logManager.getEntries();
    expect(entries).toHaveLength(1);
    expect(entries[0].type).toBe("ATTACK");
    expect(entries[0].cardNameKey).toBe("Dragon");
    expect(entries[0].targetNameKey).toBe("Goblin");
    expect(entries[0].amount).toBe(500);
  });

  it("should record direct attacks and activated effects independently", () => {
    const attacker = createMockCard({
      owner: "OPPONENT",
      getName: () => "Shadow Wolf",
    }) as unknown as Card;

    EventBus.emit(GameEvent.DIRECT_ATTACK, {
      attacker,
      targetSide: "PLAYER",
      damage: 800,
    });

    EventBus.emit(GameEvent.EFFECT_ACTIVATED, {
      card: attacker,
      effect: { type: "BURN", targetSide: "OPPONENT", value: 300 },
    });

    const entries = logManager.getEntries();
    expect(entries).toHaveLength(2);
    expect(entries[0].type).toBe("ATTACK");
    expect(entries[0].amount).toBe(800);
    expect(entries[1].type).toBe("EFFECT");
    expect(entries[1].cardNameKey).toBe("Shadow Wolf");
  });

  it("should not duplicate battle or effect listeners after multiple CARD_PLAYED events", () => {
    const card = createMockCard({
      owner: "PLAYER",
      getName: () => "Knight",
    }) as unknown as Card;

    EventBus.emit(GameEvent.CARD_PLAYED, { card, side: "PLAYER", mode: "ATK" });
    EventBus.emit(GameEvent.CARD_PLAYED, { card, side: "PLAYER", mode: "DEF" });
    logManager.clear();

    EventBus.emit(GameEvent.DIRECT_ATTACK, {
      attacker: card,
      targetSide: "OPPONENT",
      damage: 400,
    });

    expect(logManager.getEntries()).toHaveLength(1);
  });

  it("should clear all entries when clear() is called", () => {
    EventBus.emit(GameEvent.TURN_STARTED, {
      side: "PLAYER",
      turnCount: 1,
      actor: "Arthur",
    });

    logManager.clear();
    expect(logManager.getEntries()).toHaveLength(0);
  });
});