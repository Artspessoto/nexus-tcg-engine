import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { EventBus } from "./EventBus";
import { GameEvent } from "./GameEvents";
import type { Card } from "../objects/Card";

describe("TypedEventBus", () => {
  beforeEach(() => {
    EventBus.removeAllListeners();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("should register a listener and emit an event with the correct payload", () => {
    const callback = vi.fn();
    const payload = { newPhase: "BATTLE", activePlayer: "PLAYER" } as const;

    EventBus.on(GameEvent.PHASE_CHANGED, callback);

    const emitted = EventBus.emit(GameEvent.PHASE_CHANGED, payload);

    expect(emitted).toBe(true);
    expect(callback).toHaveBeenCalledWith(payload);
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it("should return false when emitting an event with no listeners", () => {
    const emitted = EventBus.emit(GameEvent.FIELD_STATS_RESET, {
      sides: ["PLAYER"],
    });

    expect(emitted).toBe(false);
  });

  it("should support multiple listeners for the same event", () => {
    const cb1 = vi.fn();
    const cb2 = vi.fn();
    const payload = { card: {} as unknown as Card, side: "PLAYER" } as const;

    EventBus.on(GameEvent.CARD_SENT_TO_GRAVEYARD, cb1);
    EventBus.on(GameEvent.CARD_SENT_TO_GRAVEYARD, cb2);

    EventBus.emit(GameEvent.CARD_SENT_TO_GRAVEYARD, payload);

    expect(cb1).toHaveBeenCalledWith(payload);
    expect(cb2).toHaveBeenCalledWith(payload);
  });

  it("should invoke once listeners only a single time", () => {
    const callback = vi.fn();
    const payload = { newPhase: "MAIN", activePlayer: "PLAYER" } as const;

    EventBus.once(GameEvent.PHASE_CHANGED, callback);

    EventBus.emit(GameEvent.PHASE_CHANGED, payload);
    EventBus.emit(GameEvent.PHASE_CHANGED, payload);

    expect(callback).toHaveBeenCalledTimes(1);
  });

  it("should bind context when provided", () => {
    const receiver = { received: "" };

    EventBus.on(
      GameEvent.PHASE_CHANGED,
      function (this: typeof receiver, payload) {
        this.received = payload.newPhase;
      },
      receiver,
    );

    EventBus.emit(GameEvent.PHASE_CHANGED, {
      newPhase: "BATTLE",
      activePlayer: "PLAYER",
    });

    expect(receiver.received).toBe("BATTLE");
  });

  it("should remove listeners properly with off()", () => {
    const callback = vi.fn();

    EventBus.on(GameEvent.FIELD_STATS_RESET, callback);
    EventBus.off(GameEvent.FIELD_STATS_RESET, callback);
    EventBus.off(GameEvent.PHASE_CHANGED, vi.fn());

    EventBus.emit(GameEvent.FIELD_STATS_RESET, { sides: ["PLAYER"] });

    expect(callback).not.toHaveBeenCalled();
  });

  it("should remove listeners only for a specific event when passed to removeAllListeners()", () => {
    const phaseCb = vi.fn();
    const resetCb = vi.fn();

    EventBus.on(GameEvent.PHASE_CHANGED, phaseCb);
    EventBus.on(GameEvent.FIELD_STATS_RESET, resetCb);

    EventBus.removeAllListeners(GameEvent.PHASE_CHANGED);

    EventBus.emit(GameEvent.PHASE_CHANGED, {
      newPhase: "MAIN",
      activePlayer: "PLAYER",
    });
    EventBus.emit(GameEvent.FIELD_STATS_RESET, { sides: ["PLAYER"] });

    expect(phaseCb).not.toHaveBeenCalled();
    expect(resetCb).toHaveBeenCalledTimes(1);
  });

  it("should clear battle listeners while preserving React bridge events", () => {
    const battleCb = vi.fn();
    const resumeCb = vi.fn();
    const pauseBridgeCb = vi.fn();
    const menuBridgeCb = vi.fn();

    EventBus.on(GameEvent.PHASE_CHANGED, battleCb);
    EventBus.on(GameEvent.GAME_RESUMED, resumeCb);
    EventBus.on(GameEvent.GAME_PAUSED, pauseBridgeCb);
    EventBus.on(GameEvent.RETURN_TO_MENU, menuBridgeCb);

    EventBus.clearBattleListeners();

    EventBus.emit(GameEvent.PHASE_CHANGED, {
      newPhase: "MAIN",
      activePlayer: "PLAYER",
    });
    EventBus.emit(GameEvent.GAME_RESUMED, { message: "resume" });
    EventBus.emit(GameEvent.GAME_PAUSED, { message: "pause" });
    EventBus.emit(GameEvent.RETURN_TO_MENU, {});

    expect(battleCb).not.toHaveBeenCalled();
    expect(resumeCb).not.toHaveBeenCalled();
    expect(pauseBridgeCb).toHaveBeenCalledTimes(1);
    expect(menuBridgeCb).toHaveBeenCalledTimes(1);
  });
});
