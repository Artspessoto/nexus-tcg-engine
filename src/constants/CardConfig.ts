import { THEME_CONFIG } from "./ThemeConfig";

export const CARD_CONFIG = {
  WIDTH: 300, //180
  HEIGHT: 400, //250
  POSITIONS: {
    DEFAULT: {
      MANA: { x: 123, y: -174 },
      NAME: { x: 0, y: 70 },
      DESC: { x: 0, y: 120 },
      ATK: { x: -122, y: 160 },
      DEF: { x: 122, y: 160 },
    },
    SUPPORTS: {
      MANA: {
        SPELL: { x: 129, y: -178 },
        TRAP: { x: 126, y: -178 },
      },
    },
  },
  STYLES: {
    NAME: {
      fontSize: "14.5px",
      fontStyle: "bold",
      color: "#4a3d28",
      fontFamily: THEME_CONFIG.FONTS.FAMILY_PRIMARY,
      resolution: 2,
    },
    DESC: {
      fontSize: "12px",
      // lineSpacing: 1,
      color: "#4a3d28",
      wordWrap: { width: 200 },
      align: "center",
      fontFamily: THEME_CONFIG.FONTS.FAMILY_PRIMARY,
      fontStyle: "bold",
      resolution: 2,
    },
    STATS: {
      fontSize: "22px",
      color: "#ffffff",
      stroke: "#000000",
      strokeThickness: 3,
      fontFamily: THEME_CONFIG.FONTS.FAMILY_DISPLAY,
      resolution: 2,
    },
  },
};
