import Phaser, { Scene } from "phaser";
import type { DefaultMode, GameSide } from "../types/GameTypes";
import { CARD_CONFIG } from "../constants/CardConfig";
import type {
  CardLocation,
  CardData,
  CardType,
  PassiveEffect,
} from "../types/CardTypes";
import { EventBus } from "../events/EventBus";
import { GameEvent } from "../events/GameEvents";
import { THEME_CONFIG } from "../constants/ThemeConfig";
import { LanguageManager } from "../managers/language/LanguageManager";
import { Logger } from "../utils/Logger";
import type { ICardModel } from "../interfaces/ICardModel";
import { CardModel } from "../domain/CardModel";

export class Card extends Phaser.GameObjects.Container {
  public readonly model: ICardModel;

  private frame!: Phaser.GameObjects.Image;
  private cardImage?: Phaser.GameObjects.Image;
  private nameText!: Phaser.GameObjects.Text;
  private manaText!: Phaser.GameObjects.Text;
  private descText!: Phaser.GameObjects.Text;
  private atkText?: Phaser.GameObjects.Text;
  private defText?: Phaser.GameObjects.Text;

  //badge (atk, def and mana cost text in field)
  public fieldStatsBadge?: Phaser.GameObjects.Container;
  private fieldAtkText?: Phaser.GameObjects.Text;
  private fieldDefText?: Phaser.GameObjects.Text;
  private fieldManaText?: Phaser.GameObjects.Text;

  //attack and target glow animation
  private isHighlighted: boolean = false;
  private isTargeted: boolean = false;
  private suspendedTargetHighlight: boolean = false;
  private attackGlowEffect?: Phaser.FX.Glow;
  private targetGlowEffect?: Phaser.FX.Glow;

  public visualElements!: Phaser.GameObjects.Container;

  constructor(
    scene: Scene,
    x: number,
    y: number,
    data: CardData,
    owner: GameSide,
    originalOwner: GameSide,
  ) {
    super(scene, x, y);
    this.model = new CardModel(data, owner, originalOwner);

    const width = data.width ?? CARD_CONFIG.WIDTH;
    const height = data.height ?? CARD_CONFIG.HEIGHT;

    this.setupContainer();
    this.setFrame(width, height);
    this.setImage(scene, data, height, width);
    this.setTexts(data);
    this.setStats(data);

    this.setSize(width, height);
    this.setInteractive({ useHandCursor: true, draggable: false });
    scene.add.existing(this);
  }

  //runtime state
  public get location(): CardLocation {
    return this.model.location;
  }
  public set location(value: CardLocation) {
    this.model.location = value;
  }

  public get originalOwner(): GameSide {
    return this.model.originalOwner;
  }

  public get owner(): GameSide {
    return this.model.owner;
  }
  public set owner(value: GameSide) {
    this.model.owner = value;
  }

  public get hasAttacked(): boolean {
    return this.model.hasAttacked;
  }
  public set hasAttacked(value: boolean) {
    this.model.hasAttacked = value;
  }

  public get hasActivatedEffect(): boolean {
    return this.model.hasActivatedEffect;
  }
  public set hasActivatedEffect(value: boolean) {
    this.model.hasActivatedEffect = value;
  }

  public get setTurn(): number {
    return this.model.setTurn;
  }
  public set setTurn(value: number) {
    this.model.setTurn = value;
  }

  public get hasChangedPosition(): boolean {
    return this.model.hasChangedPosition;
  }
  public set hasChangedPosition(value: boolean) {
    this.model.hasChangedPosition = value;
  }

  public get cardType(): CardType {
    return this.model.cardType;
  }
  public set cardType(value: CardType) {
    this.model.cardType = value;
  }

  public getName(): string {
    return LanguageManager.getInstance().getCardTranslation(
      this.getCardData().id,
    ).name;
  }

  public getDescription(): string {
    const fullDesc = LanguageManager.getInstance().getCardTranslation(
      this.getCardData().id,
    ).description;

    if (fullDesc.includes("\n\n")) {
      const parts = fullDesc.split("\n\n");
      return parts[1].trim();
    }

    return fullDesc;
  }

  private setupContainer() {
    this.visualElements = this.scene.add.container(0, 0);
    this.add(this.visualElements);
  }

  private setFrame(width: number, height: number) {
    const frameKey = this.getFrameKey(this.cardType);
    this.frame = this.scene.add.image(0, 0, "battle_ui", frameKey);
    this.frame.setDisplaySize(width, height);
    this.visualElements.add(this.frame);
  }

  private hasValidSprite(scene: Phaser.Scene, data: CardData): boolean {
    if (!data.imageKey || data.imageKey.trim() === "") return false;

    const textureKey = data.atlasKey || data.imageKey;
    if (!scene.textures?.exists(textureKey)) {
      Logger.warn(
        "CARD",
        `Missing texture "${textureKey}" for card "${data.id}"`,
      );
      return false;
    }

    if (data.atlasKey && !scene.textures.get(textureKey).has(data.imageKey)) {
      Logger.warn(
        "CARD",
        `Missing atlas frame "${data.imageKey}" in "${textureKey}" for card "${data.id}"`,
      );
      return false;
    }

    return true;
  }

  private setImage(
    scene: Phaser.Scene,
    data: CardData,
    height: number,
    width: number,
  ) {
    if (!this.hasValidSprite(scene, data)) return;

    const textureKey = data.atlasKey || data.imageKey;
    const frameKey = data.atlasKey ? data.imageKey : undefined;

    this.cardImage = scene.add.image(0, -50, textureKey, frameKey);

    //defines that sprite occupies 85% of total width  of the card
    const targetWidth = width * 0.85;
    if (this.cardImage.width > 0) {
      this.cardImage.setScale(targetWidth / this.cardImage.width);
    }

    //insert right above the frame (index 1) so texts/badges stay on top even on late updateData
    this.visualElements.addAt(this.cardImage, 1);

    // if (!hasImage) this.cardImage.setVisible(false);

    const offsetY = -72; //vertical align for the mask
    const maskWidth = width * 0.82;
    const maskHeight = height * 0.42;
    const archHeight = height * 0.16;

    //create "ghost" object (background template) for card image
    const maskShape = scene.add.graphics();
    maskShape.setVisible(false); //hide the drawning
    maskShape.fillStyle(0xffffff);

    //draw rectangular base of mask
    maskShape.fillRect(
      -(maskWidth / 2),
      offsetY - maskHeight / 4,
      maskWidth,
      maskHeight,
    );

    // draw an ellipse at the top of the rectangle to create the smooth dome effect
    maskShape.fillEllipse(
      0,
      offsetY - maskHeight / 4,
      maskWidth,
      archHeight * 2,
    );

    const mask = maskShape.createGeometryMask();
    this.cardImage.setMask(mask);

    //force mask to following the card in animations (hover, drag)
    const updateListener = () => {
      if (!this.active || !this.visualElements) return;
      const worldPos = this.visualElements.getWorldTransformMatrix();
      maskShape.setPosition(worldPos.tx, worldPos.ty);
      maskShape.setRotation(worldPos.rotation);
      maskShape.setScale(worldPos.scaleX, worldPos.scaleY);
    };

    scene.events.on("postupdate", updateListener);

    this.once("destroy", () => {
      scene.events.off("postupdate", updateListener);
      maskShape.destroy();
    });
  }

  private setTexts(data: CardData) {
    const { SUPPORTS, DEFAULT } = CARD_CONFIG.POSITIONS;
    let manaPosition: { x: number; y: number };

    switch (data.type) {
      case "SPELL":
        manaPosition = SUPPORTS.MANA.SPELL;
        break;
      case "TRAP":
        manaPosition = SUPPORTS.MANA.TRAP;
        break;
      default:
        manaPosition = DEFAULT.MANA;
        break;
    }

    this.nameText = this.scene.add
      .text(DEFAULT.NAME.x, DEFAULT.NAME.y, this.getName().toUpperCase(), {
        ...CARD_CONFIG.STYLES.NAME,
        align: "center",
        fixedWidth: 160,
      })
      .setOrigin(0.5);

    this.manaText = this.scene.add
      .text(
        manaPosition.x,
        manaPosition.y,
        data.manaCost.toString(),
        CARD_CONFIG.STYLES.STATS,
      )
      .setOrigin(0.5);

    //dynamic ajust for description txt (lore + effect)
    const descContent = this.getDescription() || "...";

    this.descText = this.scene.add
      .text(DEFAULT.DESC.x, DEFAULT.DESC.y, descContent, {
        fontSize: "13px",
        color: "#3a2d1d",
        fontStyle: "bold",
        fontFamily: THEME_CONFIG.FONTS.FAMILY_PRIMARY,
        align: "center",
        lineSpacing: 2,
        wordWrap: { width: 185 },
        resolution: 2,
      })
      .setOrigin(0.5, 0.5);

    this.visualElements.add([this.nameText, this.manaText, this.descText]);
  }

  private setStats(data: CardData) {
    const { ATK, DEF } = CARD_CONFIG.POSITIONS.DEFAULT;

    this.atkText = this.scene.add
      .text(ATK.x, ATK.y, `${data.atk || 0}`, CARD_CONFIG.STYLES.STATS)
      .setOrigin(0.5);
    this.defText = this.scene.add
      .text(DEF.x, DEF.y, `${data.def || 0}`, CARD_CONFIG.STYLES.STATS)
      .setOrigin(0.5);

    this.visualElements.add([this.atkText, this.defText]);

    this.createFieldBadgeStats(data);

    const isMonster = data.type.includes("MONSTER");
    if (!isMonster) {
      this.atkText.setVisible(false);
      this.defText.setVisible(false);
    }
  }

  private getFrameKey(type: CardType): string {
    switch (type) {
      case "EFFECT_MONSTER":
        return "effect_monster_card";
      case "SPELL":
        return "spell_card";
      case "TRAP":
        return "trap_card";
      default:
        return "monster_card";
    }
  }

  public getType(): CardType {
    return this.model.getType();
  }

  public hasPassive(passive: PassiveEffect): boolean {
    return this.model.hasPassive(passive);
  }

  public setMode(mode: DefaultMode): void {
    this.model.setMode(mode);
  }

  public setFieldVisuals() {
    const isMonster = this.model.getCardData().type.includes("MONSTER");

    if (!this.model.isFaceDown) {
      if (this.fieldStatsBadge && isMonster) {
        this.fieldStatsBadge.setVisible(true);
      }
      if (this.fieldManaText) this.fieldManaText.setVisible(true);
      if (this.manaText) this.manaText.setVisible(false);
      if (this.nameText) this.nameText.setVisible(false);
      if (this.descText) this.descText.setVisible(false);
    }
  }

  public get isFaceDown(): boolean {
    return this.model.isFaceDown;
  }

  public get isAtkMode(): boolean {
    return this.model.isAtkMode;
  }

  public get isDefMode(): boolean {
    return this.model.isDefMode;
  }

  public setHandVisuals() {
    // const width = CARD_CONFIG.WIDTH;
    // const height = CARD_CONFIG.HEIGHT;

    // this.frame.setDisplaySize(width, height);

    // this.setSize(width, height);

    if (this.fieldStatsBadge) this.fieldStatsBadge.setVisible(false);
    if (this.fieldManaText) this.fieldManaText.setVisible(false);

    if (this.manaText) this.manaText.setVisible(true);
    if (this.nameText) this.nameText.setVisible(true);
    if (this.descText) this.descText.setVisible(true);
  }

  public setFaceDown() {
    this.model.setFaceDown();
    this.frame.setTexture("battle_ui", "card_back2");
    const FIELD_W = 300;
    const FIELD_H = 420;

    this.frame.setDisplaySize(FIELD_W, FIELD_H);

    this.nameText.setVisible(false);
    this.manaText.setVisible(false);
    this.descText.setVisible(false);

    if (this.cardImage) this.cardImage.setVisible(false);
    if (this.atkText) this.atkText.setVisible(false);
    if (this.defText) this.defText.setVisible(false);

    if (this.fieldStatsBadge) this.fieldStatsBadge.setVisible(false);
    if (this.fieldManaText) this.fieldManaText.setVisible(false);

    this.setFieldVisuals();
  }

  public setFaceUp() {
    this.model.setFaceUp();
    const currentData = this.model.getCardData();
    const baseData = this.model.getBaseData();
    const frameKey = this.getFrameKey(currentData.type);
    this.frame.setTexture("battle_ui", frameKey);

    const width = baseData.width ?? CARD_CONFIG.WIDTH;
    const height = baseData.height ?? CARD_CONFIG.HEIGHT;
    this.frame.setDisplaySize(width, height);

    if (this.cardImage) {
      this.cardImage.setVisible(this.hasValidSprite(this.scene, currentData));
    }

    const isMonsterType = currentData.type.includes("MONSTER");

    if (this.atkText) this.atkText.setVisible(isMonsterType);
    if (this.defText) this.defText.setVisible(isMonsterType);

    if (this.location == "FIELD" || this.location == "GRAVEYARD") {
      this.nameText.setVisible(false);
      this.manaText.setVisible(false);
      this.descText.setVisible(false);

      if (this.fieldManaText) this.fieldManaText.setVisible(true);

      //TODO: validate fieldStatsBadge
      if (this.fieldStatsBadge) {
        this.fieldStatsBadge.setVisible(isMonsterType);
        if (isMonsterType) this.refreshPositionHighlight();
      }
    } else {
      this.manaText.setVisible(true);
      this.nameText.setVisible(true);
      this.descText.setVisible(true);

      if (this.fieldManaText) this.fieldManaText.setVisible(false);
    }
  }

  public setLocation(newLocation: CardLocation, currentTurn?: number) {
    this.model.setLocation(newLocation, currentTurn);
  }

  public setOwner(cardOwner: GameSide) {
    this.model.setOwner(cardOwner);
  }

  public getCardData(): CardData {
    return this.model.getCardData();
  }

  public getBaseData(): CardData {
    return this.model.getBaseData();
  }

  public updateData(data: CardData): this {
    //update card data without create new instance
    this.model.updateData(data);

    this.frame.setTexture("battle_ui", this.getFrameKey(data.type));

    const { SUPPORTS, DEFAULT } = CARD_CONFIG.POSITIONS;
    let manaPosition: { x: number; y: number };

    switch (data.type) {
      case "SPELL":
        manaPosition = SUPPORTS.MANA.SPELL;
        break;
      case "TRAP":
        manaPosition = SUPPORTS.MANA.TRAP;
        break;
      default:
        manaPosition = DEFAULT.MANA;
        break;
    }
    this.manaText.setPosition(manaPosition.x, manaPosition.y);

    if (this.hasValidSprite(this.scene, data)) {
      const width = data.width ?? CARD_CONFIG.WIDTH;
      const height = data.height ?? CARD_CONFIG.HEIGHT;
      if (!this.cardImage) {
        this.setImage(this.scene, data, height, width);
      } else {
        const textureKey = data.atlasKey || data.imageKey;
        const frameKey = data.atlasKey ? data.imageKey : undefined;
        this.cardImage.setTexture(textureKey, frameKey);
        this.cardImage.setVisible(true);

        const targetWidth = width * 0.85;
        if (this.cardImage.width > 0) {
          this.cardImage.setScale(targetWidth / this.cardImage.width);
        }
      }
    } else if (this.cardImage) {
      this.cardImage.setVisible(false);
    }

    this.nameText.setText(this.getName().toUpperCase());
    this.descText.setText(this.getDescription());
    this.manaText.setText(data.manaCost.toString());

    const isMonster = data.type == "MONSTER" || data.type == "EFFECT_MONSTER";

    if (isMonster) {
      const atkValue = data.atk?.toString() || "0";
      const defValue = data.def?.toString() || "0";

      if (this.atkText && this.defText) {
        this.atkText?.setText(atkValue).setVisible(true);
        this.defText?.setText(defValue).setVisible(true);
      }
    } else {
      this.atkText?.setVisible(false);
      this.defText?.setVisible(false);
    }

    return this;
  }

  private createFieldBadgeStats(data: CardData) {
    const { FONTS } = THEME_CONFIG;
    const { GOLD_GLOW } = THEME_CONFIG.COLORS;
    this.fieldStatsBadge = this.scene.add.container(0, 160);

    this.fieldAtkText = this.scene.add
      .text(-85, 0, `ATK ${data.atk || 0}`, {
        fontFamily: FONTS.FAMILY_DISPLAY,
        fontSize: "38px",
        color: this.isAtkMode ? GOLD_GLOW : "#EAEAEA",
        stroke: "#000000",
        strokeThickness: 10,
        resolution: 2,
        shadow: {
          offsetX: 0,
          offsetY: 4,
          color: "#000000",
          blur: 4,
          fill: true,
        },
      })
      .setOrigin(0.5, 0.5);

    this.fieldDefText = this.scene.add
      .text(85, 0, `DEF ${data.def || 0}`, {
        fontFamily: FONTS.FAMILY_DISPLAY,
        fontSize: "38px",
        color: this.isDefMode ? GOLD_GLOW : "#EAEAEA",
        stroke: "#000000",
        strokeThickness: 10,
        resolution: 2,
        shadow: {
          offsetX: 0,
          offsetY: 4,
          color: "#000000",
          blur: 4,
          fill: true,
        },
      })
      .setOrigin(0.5, 0.5);

    this.fieldStatsBadge.add([this.fieldAtkText, this.fieldDefText]);

    //start invisible just enable in field
    this.fieldStatsBadge.setVisible(false);

    this.visualElements.add(this.fieldStatsBadge);

    this.fieldManaText = this.scene.add
      .text(130, -180, `${data.manaCost || 0}`, {
        fontFamily: FONTS.FAMILY_DISPLAY,
        fontSize: "32px",
        color: "#EAEAEA",
        stroke: "#000000",
        strokeThickness: 10,
        resolution: 2,
        shadow: {
          offsetX: 0,
          offsetY: 4,
          color: "#000000",
          blur: 4,
          fill: true,
        },
      })
      .setOrigin(0.5, 0.5);

    this.fieldManaText.setVisible(false);
    this.visualElements.add(this.fieldManaText);
  }

  public refreshPositionHighlight() {
    if (!this.fieldAtkText || !this.fieldDefText || !this.fieldManaText) return;

    const { GOLD_GLOW } = THEME_CONFIG.COLORS;
    const NEUTRAL_COLOR = "#EAEAEA";

    const currentData = this.model.getCardData();
    const baseData = this.model.getBaseData();

    const isAtkUpdated = (currentData.atk || 0) !== (baseData.atk || 0);
    const isDefUpdated = (currentData.def || 0) !== (baseData.def || 0);

    if (!isAtkUpdated) {
      this.fieldAtkText.setColor(this.isAtkMode ? GOLD_GLOW : NEUTRAL_COLOR);
    }

    if (!isDefUpdated) {
      this.fieldDefText.setColor(this.isDefMode ? GOLD_GLOW : NEUTRAL_COLOR);
    }

    this.fieldManaText.setVisible(true);
  }

  public resetStats() {
    this.model.resetStats();
    this.model.setMode("ATK");
    const baseData = this.model.getBaseData();

    if (this.atkText && this.defText) {
      this.atkText.setText(baseData.atk?.toString() || "0");
      this.defText.setText(baseData.def?.toString() || "0");

      this.atkText.setColor(CARD_CONFIG.STYLES.STATS.color);
      this.defText.setColor(CARD_CONFIG.STYLES.STATS.color);

      this.refreshPositionHighlight();
    }

    if (this.fieldAtkText && this.fieldDefText) {
      this.fieldAtkText.setText(`ATK ${baseData.atk || 0}`);
      this.fieldDefText.setText(`DEF ${baseData.def || 0}`);
    }

    this.refreshPositionHighlight();

    if (this.frame) this.frame.clearTint();

    if (this.visualElements)
      this.visualElements.iterate((child: Phaser.GameObjects.Sprite) => {
        if (child.clearTint) child.clearTint();
      });
  }

  public activate() {
    if (!this.model.isFaceDown) return;

    this.setFaceUp();
  }

  public updateStat(newValue: number, statType: "atk" | "def") {
    const { ANIMATIONS } = THEME_CONFIG;
    const text = statType == "atk" ? this.atkText : this.defText;
    const badgeText = statType == "atk" ? this.fieldAtkText : this.fieldDefText;
    const { baseValue, isBuff, isNerf } = this.model.updateStat(
      newValue,
      statType,
    );

    if (this.fieldAtkText && statType == "atk") {
      this.fieldAtkText.setText(`ATK ${newValue}`);
    }
    if (this.fieldDefText && statType == "def") {
      this.fieldDefText.setText(`DEF ${newValue}`);
    }

    if (baseValue == undefined || !text) return;

    text.setText(newValue.toString());

    const jumpConfig = this.model.isFaceDown
      ? { x: -30, y: 0 }
      : { x: 0, y: -30 };

    if (isBuff) {
      text.setColor("#4dff4d"); //buff
      if (badgeText) badgeText.setColor("#4dff4d");
    } else if (isNerf) {
      text.setColor("#ff4d4d"); //nerf
      if (badgeText) badgeText.setColor("#ff4d4d");
    } else {
      text.setColor("#FFD966"); //original

      if (badgeText) {
        const isCurrentMode =
          statType == "atk" ? this.isAtkMode : this.isDefMode;
        badgeText.setColor(
          isCurrentMode ? THEME_CONFIG.COLORS.GOLD_GLOW : "#EAEAEA",
        );
      }
    }

    EventBus.emit(GameEvent.CARD_STATS_CHANGED, {
      card: this,
      statType,
      newValue,
      isBuff,
    });

    this.scene.tweens.add({
      targets: this.visualElements,
      ...jumpConfig,
      scale: 1.1,
      duration: ANIMATIONS.DURATIONS.FAST,
      yoyo: true,
      ease: ANIMATIONS.EASING.SPRING,
      onStart: () => {
        this.frame.setTint(isBuff ? 0x4dff4d : 0xff4d4d);
      },
      onComplete: () => {
        this.frame.clearTint();
        this.visualElements.setPosition(0, 0);
      },
    });

    if (!this.isFaceDown) {
      const targetToApply = badgeText ? [text, badgeText] : [text];
      this.scene.tweens.add({
        targets: targetToApply,
        scale: 1.2,
        duration: ANIMATIONS.DURATIONS.FAST,
        yoyo: true,
        ease: ANIMATIONS.EASING.SMOOTH,
      });
    }
  }

  public animateFlip(onComplete?: () => void) {
    const { ANIMATIONS } = THEME_CONFIG;

    this.hasChangedPosition = true;
    this.model.setMode("ATK");

    this.scene.tweens.add({
      targets: this,
      angle: 0,
      scale: 0.45,
      duration: ANIMATIONS.DURATIONS.MEDIUM_FAST,
      ease: ANIMATIONS.EASING.SPRING,
      onStart: () => this.setFaceUp(),
      onComplete: () => {
        this.refreshPositionHighlight();

        this.scene.tweens.add({
          targets: this,
          scale: 0.32, // back to original scale
          duration: ANIMATIONS.DURATIONS.VERY_FAST,
          onComplete: () => {
            if (onComplete) onComplete();
          },
        });
      },
    });
  }

  public animateChangePosition(onComplete?: () => void) {
    const { ANIMATIONS } = THEME_CONFIG;

    this.hasChangedPosition = true;
    const isAtk = this.model.isAtkMode;
    this.model.setMode(isAtk ? "DEF" : "ATK");
    const targetAngle = isAtk ? -90 : 0;

    this.scene.tweens.add({
      targets: this,
      angle: targetAngle,
      scale: 0.45,
      duration: ANIMATIONS.DURATIONS.MEDIUM_FAST,
      ease: ANIMATIONS.EASING.SMOOTH,
      onComplete: () => {
        this.refreshPositionHighlight();

        this.scene.tweens.add({
          targets: this,
          scale: 0.32,
          duration: ANIMATIONS.DURATIONS.VERY_FAST,
          onComplete: () => {
            if (onComplete) onComplete();
          },
        });
      },
    });
  }

  public startAttackHighlight(): void {
    const { ANIMATIONS } = THEME_CONFIG;

    if (this.isHighlighted) return;

    this.isHighlighted = true;
    this.attackGlowEffect = this.postFX.addGlow(0xff0000, 0, 0);

    this.scene.tweens.add({
      targets: this.attackGlowEffect,
      outerStrength: 6, //change britness(glow) intensity (start with 0 and animate to 6)
      duration: ANIMATIONS.DURATIONS.SLOW,
      yoyo: true,
      repeat: -1,
    });

    //floating card
    this.scene.tweens.add({
      targets: this.visualElements,
      y: -15,
      scale: 1.05,
      duration: ANIMATIONS.DURATIONS.SLOW,
      yoyo: true,
      repeat: -1,
    });
  }

  public stopAttackHighlight(): void {
    if (!this.isHighlighted) return;
    this.isHighlighted = false;

    this.scene.tweens.killTweensOf(this.visualElements);

    if (this.attackGlowEffect) {
      this.scene.tweens.killTweensOf(this.attackGlowEffect);
      this.postFX.remove(this.attackGlowEffect);
      this.attackGlowEffect = undefined;
    }

    this.visualElements.setY(0);
    this.visualElements.setScale(1);
  }

  public startTargetHighlight() {
    const { ANIMATIONS } = THEME_CONFIG;

    if (this.isTargeted) return;
    this.isTargeted = true;

    //orange color
    this.targetGlowEffect = this.postFX.addGlow(0xff8c00, 6, 2);

    this.scene.tweens.add({
      targets: this.targetGlowEffect,
      outerStrength: 8,
      duration: ANIMATIONS.DURATIONS.BASE,
      yoyo: true,
      repeat: -1,
    });
  }

  public stopTargetHighlight() {
    if (!this.isTargeted) return;
    this.isTargeted = false;

    if (this.targetGlowEffect) {
      this.scene.tweens.killTweensOf(this.targetGlowEffect);
      this.postFX.remove(this.targetGlowEffect);
      this.targetGlowEffect = undefined;
    }
  }

  public suspendHighlights() {
    this.suspendedTargetHighlight = this.isTargeted;

    //disable glow
    this.stopTargetHighlight();
  }

  public resumeHighlights() {
    if (this.suspendedTargetHighlight) this.startTargetHighlight();

    //clean cache
    this.suspendedTargetHighlight = false;
  }

  public animateTauntIntercept(): Promise<void> {
    const { ANIMATIONS } = THEME_CONFIG;

    return new Promise((resolve) => {
      this.scene.tweens.add({
        targets: this.visualElements,
        scale: 1.15,
        y: -25,
        duration: ANIMATIONS.DURATIONS.FAST,
        yoyo: true,
        ease: ANIMATIONS.EASING.SPRING,
        onStart: () => {
          this.frame.setTint(0xffd966);
        },
        onComplete: () => {
          this.frame.clearTint();
          this.visualElements.setPosition(0, 0);
          this.visualElements.setScale(1);
          resolve();
        },
      });
    });
  }
}
