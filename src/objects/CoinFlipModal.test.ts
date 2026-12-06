import { describe, it, expect } from "vitest";
import { flipCoin, resolveCoinFlip } from "./CoinFlipModal";

describe("CoinFlipModal logic", () => {
  describe("flipCoin", () => {
    it("should return HEADS when random value is below 0.5", () => {
      expect(flipCoin(0)).toBe("HEADS");
      expect(flipCoin(0.499)).toBe("HEADS");
    });

    it("should return TAILS when random value is 0.5 or above", () => {
      expect(flipCoin(0.5)).toBe("TAILS");
      expect(flipCoin(0.99)).toBe("TAILS");
    });
  });

  describe("resolveCoinFlip", () => {
    it("should return PLAYER when player choice matches coin result", () => {
      expect(resolveCoinFlip("HEADS", "HEADS")).toBe("PLAYER");
      expect(resolveCoinFlip("TAILS", "TAILS")).toBe("PLAYER");
    });

    it("should return OPPONENT when player choice does not match coin result", () => {
      expect(resolveCoinFlip("HEADS", "TAILS")).toBe("OPPONENT");
      expect(resolveCoinFlip("TAILS", "HEADS")).toBe("OPPONENT");
    });
  });
});
