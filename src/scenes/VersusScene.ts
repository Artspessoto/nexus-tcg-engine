import type { CardId } from "../constants/CardDatabase";
import { LAYOUT_CONFIG } from "../constants/LayoutConfig";
import { THEME_CONFIG } from "../constants/ThemeConfig";
import { applyHiDPICamera, getRenderScale } from "../game/hiDpiCamera";

export interface VersusConfig {
  playerName: string;
  difficulty: string;
  playerDeckIds: CardId[];
}

export class VersusScene extends Phaser.Scene {
  private playerName: string = "";
  private difficulty: string = "";
  private playerDeckIds: CardId[] = [];

  constructor() {
    super("VersusScene");
  }

  init(config: VersusConfig) {
    this.playerName = config.playerName;
    this.difficulty = config.difficulty;
    this.playerDeckIds = config.playerDeckIds;
  }

  create() {
    applyHiDPICamera(this);

    const { SCREEN } = LAYOUT_CONFIG;
    const { FONTS, COLORS, ANIMATIONS } = THEME_CONFIG;

    const bg = this.add.image(
      SCREEN.CENTER_X,
      SCREEN.CENTER_Y,
      "versus_background",
    );
    bg.setDisplaySize(SCREEN.WIDTH, 900);

    this.add.rectangle(
      SCREEN.CENTER_X,
      SCREEN.CENTER_Y,
      SCREEN.WIDTH,
      SCREEN.HEIGHT,
      COLORS.OVERLAY_BLACK,
      0.5,
    );

    const bannerHeight = 180;
    const bannerW = SCREEN.WIDTH / 2 + 40;
    const bannerY = SCREEN.CENTER_Y - bannerHeight / 2;

    const bgBorder = this.add
      .rectangle(
        SCREEN.CENTER_X,
        SCREEN.CENTER_Y,
        SCREEN.WIDTH,
        bannerHeight + 12,
        0x000000,
      )
      .setScale(0, 1);

    //speed lines texture
    const gfx = this.make.graphics({ x: 0, y: 0 }, false);
    gfx.fillStyle(0xffffff, 0.15); //white lines with 15% of opacity
    for (let i = 0; i < 20; i++) {
      const w = Phaser.Math.Between(50, 300);
      const h = Phaser.Math.Between(2, 6);
      const y = Phaser.Math.Between(0, bannerHeight);
      gfx.fillRect(Phaser.Math.Between(0, 200), y, w, h);
    }
    gfx.generateTexture("speed_lines", 500, bannerHeight);
    gfx.destroy(); //clears the graphics from memory after generating the texture

    const zigzagDepth = 40;
    const segments = 6;
    const segmentHeight = bannerHeight / segments;

    const leftPoints = [0, 0];
    for (let i = 0; i <= segments; i++) {
      const x = i % 2 === 0 ? bannerW : bannerW - zigzagDepth;
      const y = i * segmentHeight;
      leftPoints.push(x, y);
    }
    leftPoints.push(0, bannerHeight);

    //banners and masks
    //NPC (right) - right rectangle
    const rightPoints = [
      0,
      0,
      bannerW,
      0,
      bannerW,
      bannerHeight,
      0,
      bannerHeight,
    ];
    const npcBanner = this.add
      .polygon(SCREEN.WIDTH + bannerW, bannerY, rightPoints)
      .setFillStyle(0x1a1a1a, 0.85)
      .setOrigin(0, 0);

    const npcSpeedLines = this.add
      .tileSprite(
        SCREEN.WIDTH + bannerW,
        bannerY,
        bannerW,
        bannerHeight,
        "speed_lines",
      )
      .setOrigin(0, 0)
      .setAlpha(0); //stay invisible until the animation ends

    //player (left) - serrated rectangle and sits on top of npc rectangle
    const playerBanner = this.add
      .polygon(-bannerW, bannerY, leftPoints)
      .setFillStyle(0xcfb35d, 0.95)
      .setStrokeStyle(6, 0x000000)
      .setOrigin(0, 0);

    const playerSpeedLines = this.add
      .tileSprite(-bannerW, bannerY, bannerW, bannerHeight, "speed_lines")
      .setOrigin(0, 0)
      .setAlpha(0);

    //apply masks for prevents speed lines dont bleed outside banners
    const playerMask = playerBanner.createGeometryMask();
    playerSpeedLines.setMask(playerMask);

    const npcMask = npcBanner.createGeometryMask();
    npcSpeedLines.setMask(npcMask);

    //avatar and texts
    const playerAvatar = this.add
      .image(
        -SCREEN.WIDTH / 4,
        SCREEN.CENTER_Y + bannerHeight / 2,
        "avatars_profile",
        "player_face_1",
      )
      .setOrigin(0.5, 1)
      .setDisplaySize(150, bannerHeight + 20);

    const npcAvatar = this.add
      .image(
        SCREEN.WIDTH + SCREEN.WIDTH / 4,
        SCREEN.CENTER_Y + bannerHeight / 2,
        "avatars_profile",
        "enemy_face_1",
      )
      .setOrigin(0.5, 1)
      .setDisplaySize(150, bannerHeight);

    const textY = SCREEN.CENTER_Y + bannerHeight / 2 + 30; //closer to banner

    const textConfig = {
      fontFamily: FONTS.FAMILY_DISPLAY,
      fontSize: "32px",
      color: "#ffffff",
      stroke: "#000000",
      strokeThickness: 5,
    };

    const playerText = this.add
      .text(-SCREEN.WIDTH / 4, textY, this.playerName, textConfig)
      .setOrigin(0.5);

    const npcText = this.add
      .text(SCREEN.WIDTH + SCREEN.WIDTH / 4, textY, "NPC", textConfig)
      .setOrigin(0.5);

    const vsText = this.add
      .text(SCREEN.CENTER_X, SCREEN.CENTER_Y, "VS", {
        fontFamily: FONTS.FAMILY_DISPLAY,
        fontSize: "104px",
        color: "#ff8800",
        stroke: "#ffffff",
        strokeThickness: 16,
        fontStyle: "italic",
        padding: { x: 10, y: 5 },
      })
      .setOrigin(0.5)
      .setScale(0)
      .setDepth(10);

    //speed lines animation
    this.tweens.add({
      targets: playerSpeedLines,
      tilePositionX: -500, //move to left
      duration: ANIMATIONS.DURATIONS.SLOW,
      repeat: -1, //infinity loop
    });

    this.tweens.add({
      targets: npcSpeedLines,
      tilePositionX: 500, //move to right
      duration: ANIMATIONS.DURATIONS.SLOW,
      repeat: -1, //loop
    });

    //sync avatar, banners and speed lines
    this.tweens.add({
      targets: bgBorder,
      scaleX: 1,
      duration: ANIMATIONS.DURATIONS.FAST,
      ease: ANIMATIONS.EASING.SMOOTH,
      onComplete: () => {
        //player slide in
        this.tweens.add({
          targets: [playerBanner, playerSpeedLines],
          x: 0,
          duration: ANIMATIONS.DURATIONS.MEDIUM_SLOW,
          ease: ANIMATIONS.EASING.DYNAMIC,
        });
        this.tweens.add({
          targets: [playerText, playerAvatar],
          x: SCREEN.WIDTH / 4,
          duration: ANIMATIONS.DURATIONS.MEDIUM_SLOW,
          ease: ANIMATIONS.EASING.DYNAMIC,
        });

        //NPC slide in
        this.tweens.add({
          targets: [npcBanner, npcSpeedLines],
          x: SCREEN.WIDTH - bannerW,
          duration: ANIMATIONS.DURATIONS.MEDIUM_SLOW,
          ease: ANIMATIONS.EASING.DYNAMIC,
        });
        this.tweens.add({
          targets: [npcText, npcAvatar],
          x: SCREEN.WIDTH * 0.75,
          duration: ANIMATIONS.DURATIONS.MEDIUM_SLOW,
          ease: ANIMATIONS.EASING.DYNAMIC,
          onComplete: () => {
            //show speed lines and shock "VS" on center
            playerSpeedLines.setAlpha(1);
            npcSpeedLines.setAlpha(1);

            //impact flash for "VS" text
            const impactFlash = this.add
              .rectangle(
                SCREEN.CENTER_X,
                SCREEN.CENTER_Y,
                SCREEN.WIDTH,
                SCREEN.HEIGHT,
                0xffffff,
                1,
              )
              .setDepth(9);

            this.tweens.add({
              targets: impactFlash,
              alpha: 0,
              duration: ANIMATIONS.DURATIONS.FAST,
              onComplete: () => impactFlash.destroy(), //clean of memory
            });

            this.tweens.add({
              targets: vsText,
              scale: 1,
              duration: ANIMATIONS.DURATIONS.SLOW,
              ease: ANIMATIONS.EASING.BOUNCE,
              onComplete: () => {
                this.callNextScene();
              },
            });
          },
        });
      },
    });
  }

  private callNextScene(): void {
    const { ACCELERATE } = THEME_CONFIG.ANIMATIONS.EASING;

    this.time.delayedCall(500, () => {
      const renderScale = getRenderScale(this);
      this.cameras.main.zoomTo(3 * renderScale, 600, ACCELERATE);
      this.cameras.main.fadeOut(800, 255, 255, 255); //brighten the screen with white
      this.cameras.main.once("camerafadeoutcomplete", () => {
        this.scene.start("BattleScene", {
          playerName: this.playerName,
          difficulty: this.difficulty,
          playerDeckIds: this.playerDeckIds,
          retriesLeft: 1,
        });
      });
    });
  }
}
