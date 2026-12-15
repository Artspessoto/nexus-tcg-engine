const FONT_PRIMARY = '"Nunito", "Arial", sans-serif';
const FONT_DISPLAY = '"Lilita One", "Arial Black", sans-serif';

export const THEME_CONFIG = {
  COLORS: {
    GOLD_PRIMARY: "#ffcc00", // titles and main buttons
    GOLD_GLOW: "#FFD966", // Mana and LP
    GOLD_METAL: 0xcfb35d, // metal border
    GOLD_DARK: 0x996600, // panel border (guide/details)
    GOLD_UI_STROKE: "#4D2600", //mana counter stroke

    UI_BG_TOP: 0x241f1b,
    UI_BG_BOTTOM: 0x14110f,

    //states
    NOTICE_PHASE: 0xffcc00,
    NOTICE_WARNING: 0xcc0000,
    NOTICE_TURN: 0x0077ff,
    NOTICE_NEUTRAL: 0xbdc3c7,

    //background and panels
    PANEL_BG: 0x161210,
    PANEL_BG_DARK: 0x0f0c0a,
    OVERLAY_BLACK: 0x000000,
    STONE_DARK: 0x241f1b,

    //card types
    TYPE_MONSTER: "#ddaa55",
    TYPE_SPELL: "#55aaff",
    TYPE_TRAP: "#bc55ff",

    TINT_DISABLED: 0x999999,
    TINT_IMPACT: 0xff0000,
    LP_DAMAGE: "#ff4d4d",
    LP_HEAL: "#4dff4d",
  },
  FONTS: {
    FAMILY_PRIMARY: FONT_PRIMARY,
    FAMILY_DISPLAY: FONT_DISPLAY,

    STYLES: {
      MAIN_TITLE: {
        fontSize: "80px",
        fontFamily: FONT_DISPLAY,
        color: "#ffcc00",
        stroke: "#000",
        strokeThickness: 8,
        shadow: { offsetX: 5, offsetY: 5, color: "#000", blur: 2, fill: true },
      },
      MENU_SUBTITLE: {
        fontSize: "22px",
        fontFamily: FONT_PRIMARY,
        color: "#ffffff",
        fontStyle: "bold",
      },
      MODAL_TITLE: {
        fontSize: "34px",
        fontFamily: FONT_DISPLAY,
        color: "#ffcc00",
        letterSpacing: 2,
        resolution: 2,
      },
      MODAL_CONTENT: {
        fontSize: "20px",
        fontFamily: FONT_PRIMARY,
        color: "#fff",
        align: "center",
        resolution: 2,
      },
      CARD_NAME: {
        fontSize: "24px",
        fontFamily: FONT_DISPLAY,
        color: "#FFFFFF",
        stroke: "#000000",
        strokeThickness: 4,
        resolution: 2,
      },
      MANA_DISPLAY: {
        fontSize: "34px",
        fontFamily: FONT_DISPLAY,
        color: "#FFD966",
        stroke: "#4D2600",
        strokeThickness: 5,
        align: "center",
        resolution: 2,
      },
      BANNER_TEXT: {
        fontSize: "28px",
        color: "#FFFFFF",
        fontStyle: "italic",
        fontFamily: FONT_DISPLAY,
        stroke: "#000000",
        strokeThickness: 6,
        resolution: 2,
      },
    },
  },
  ANIMATIONS: {
    DURATIONS: {
      FASTEST: 100,
      VERY_FAST: 150,
      FAST: 200,
      MEDIUM_FAST: 250,
      BASE: 300,
      MEDIUM_SLOW: 400,
      SLOW: 500,
      VERY_SLOW: 1200,
      VERY_SLOWEST: 1500,
    },
    EASING: {
      SPRING: "Back.easeOut",
      SMOOTH: "Quad.easeOut",
      SNAPPY: "Expo.easeOut",
      DYNAMIC: "Power3.easeOut",
      BOUNCE: "Bounce.easeOut",
      ACCELERATE: "Sine.easeIn",
      CUBIC: "Cubic.easeOut",
      COLLAPSE: "Power2.easeIn",
    },
    SHAKES: {
      LIGHT: { duration: 100, intensity: 0.002 },
      MEDIUM: { duration: 100, intensity: 0.003 },
      STRONG: { duration: 200, intensity: 0.005 },
    },
  },
  COMPONENTS: {
    CARD: {
      SCALES: {
        PLAYER_HAND: 0.45,
        DEFAULT_HAND: 0.35,
        FIELD_ATK: 0.32,
        FIELD_DEF: 0.3,
        PREVIEW: 0.55,
        ZOOM: 1.5,
      },
      OFFSETS: {
        HOVER_Y: -280,
      },
    },
    BUTTONS: {
      PRIMARY: {
        color: 0x1a1714,
        textColor: "#f2ead8",
        borderColor: 0xb39652,
        hoverColor: 0x2b251e,
      },
      SECONDARY: {
        color: 0x151210,
        textColor: "#f2ede4",
        borderColor: 0x8c7748,
        hoverColor: 0x241f1b,
      },
      PHASE: {
        color: 0x2c2520,
        hoverColor: 0x3d342c,
        borderColor: 0xcfb35d,
        textColor: "#ffffff",
      },
      PHASE_BATTLE: {
        color: 0x352c22,
        hoverColor: 0x473b2e,
        borderColor: 0xffd966,
        textColor: "#FFD966",
      },
      PHASE_END: {
        color: 0x2c2520,
        hoverColor: 0x3d342c,
        borderColor: 0xcfb35d,
        textColor: "#ffffff",
      },
      RESUME: {
        color: 0x1e1a17,
        hoverColor: 0x2e2823,
      },
    },
    UI: {
      PHASE_BANNER_HEIGHT: 80,
      VERSUS_BANNER_HEIGHT: 250,
    },
  },
  //z-index
  DEPTHS: {
    BACKGROUND: -100,

    BOARD_DECK: 10,
    BOARD_FIELD: 20,

    HAND_IDLE: 100,
    HAND_DRAG: 500,
    
    UI_BASE: 1000,
    UI_CONTROLS: 1100,
    
    OVERLAY_PREVIEW: 2000,
    OVERLAY_BANNER: 3000,
    OVERLAY_MENU: 3100,

    OVERLAY_ACTIVATION: 5000,
  },
};
