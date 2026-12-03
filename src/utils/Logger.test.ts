// utils/Logger.test.ts
import { describe, it, expect, vi, afterEach } from "vitest";
import { Logger, LogType } from "./Logger";

describe("Logger", () => {
  afterEach(() => {
    Logger.resetLevel();
    vi.restoreAllMocks();
  });

  it("should default to ERROR level in test environment to avoid noisy logs", () => {
    const debugSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    expect(Logger.getLevel()).toBe(LogType.ERROR);

    Logger.debug("SYSTEM", "Suppressed debug");
    Logger.warn("Suppressed warning");

    expect(debugSpy).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it("should log debug messages with and without data when level is DEBUG", () => {
    Logger.setLevel(LogType.DEBUG);
    const spy = vi.spyOn(console, "log").mockImplementation(() => {});

    Logger.debug("SYSTEM", "Test without data");
    Logger.debug("SYSTEM", "Test with data", { id: 1 });

    expect(spy).toHaveBeenCalledTimes(2);
  });

  it("should log warnings correctly when level is WARN or lower", () => {
    Logger.setLevel(LogType.WARN);
    const spy = vi.spyOn(console, "warn").mockImplementation(() => {});

    Logger.warn("Test Warning");

    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("should log errors correctly", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});

    Logger.error("Test Error", new Error("Failure"));

    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("should suppress all logs when level is NONE", () => {
    Logger.setLevel(LogType.NONE);
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    Logger.error("Suppressed error");

    expect(errorSpy).not.toHaveBeenCalled();
  });
});
