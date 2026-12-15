import { REACT_BRIDGE_EVENTS, type GameEventMap } from "./GameEvents";
import { Logger } from "../utils/Logger";

type EventListener<T> = (payload: T) => void;

interface ListenerEntry<T> {
  fn: EventListener<T>;
  context?: unknown;
  once: boolean;
}

export class TypedEventBus {
  private listeners = new Map<
    keyof GameEventMap,
    Set<ListenerEntry<unknown>>
  >();

  public on<K extends keyof GameEventMap>(
    event: K,
    fn: EventListener<GameEventMap[K]>,
    context?: unknown,
  ): this {
    this.addListener(event, fn, context, false);
    return this;
  }

  public once<K extends keyof GameEventMap>(
    event: K,
    fn: EventListener<GameEventMap[K]>,
    context?: unknown,
  ): this {
    this.addListener(event, fn, context, true);
    return this;
  }

  public off<K extends keyof GameEventMap>(
    event: K,
    fn: EventListener<GameEventMap[K]>,
    context?: unknown,
  ): this {
    const entries = this.listeners.get(event);
    if (!entries) return this;

    for (const entry of entries) {
      const sameFn = entry.fn === fn;
      const sameContext = context === undefined || entry.context === context;
      if (sameFn && sameContext) {
        entries.delete(entry);
      }
    }

    if (entries.size === 0) {
      this.listeners.delete(event);
    }

    return this;
  }

  public emit<K extends keyof GameEventMap>(
    event: K,
    payload: GameEventMap[K],
  ): boolean {
    Logger.debug("EVENT", `${event}`, payload);

    const entries = this.listeners.get(event);
    if (!entries || entries.size === 0) return false;

    for (const entry of [...entries]) {
      if (entry.once) {
        entries.delete(entry);
      }
      entry.fn.call(entry.context, payload);
    }

    if (entries.size === 0) {
      this.listeners.delete(event);
    }

    return true;
  }

  public removeAllListeners<K extends keyof GameEventMap>(event?: K): this {
    if (event !== undefined) {
      this.listeners.delete(event);
    } else {
      this.listeners.clear();
    }
    return this;
  }

  public clearBattleListeners(): this {
    for (const event of [...this.listeners.keys()]) {
      if (!REACT_BRIDGE_EVENTS.has(event)) {
        this.listeners.delete(event);
      }
    }
    return this;
  }

  private addListener<K extends keyof GameEventMap>(
    event: K,
    fn: EventListener<GameEventMap[K]>,
    context: unknown,
    once: boolean,
  ): void {
    let entries = this.listeners.get(event);
    if (!entries) {
      entries = new Set();
      this.listeners.set(event, entries);
    }

    entries.add({
      fn: fn as EventListener<unknown>,
      context,
      once,
    });
  }
}

export const EventBus = new TypedEventBus();
