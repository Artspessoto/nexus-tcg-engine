import { THEME_CONFIG } from "../../constants/ThemeConfig";
import { EventBus } from "../../events/EventBus";
import { GameEvent, type PhaseChangedPayload } from "../../events/GameEvents";
import type { IBattleContext } from "../../interfaces/IBattleContext";
import type { IPhaseManager } from "../phase/IPhaseManager";
import type { ToonButton } from "../../objects/ToonButton";
import type { BattleTranslations, GamePhase } from "../../types/GameTypes";

export class PhaseManager implements IPhaseManager {
  private context: IBattleContext;
  private phaseTimer?: Phaser.Time.TimerEvent;
  private turn!: string;

  constructor(context: IBattleContext) {
    this.context = context;

    EventBus.on(GameEvent.PHASE_CHANGED, (data: PhaseChangedPayload) => {
      this.updateUI(data.newPhase, this.context.translationText);
    });
  }

  public updateUI(phase: GamePhase, translations: BattleTranslations) {
    if (this.phaseTimer) {
      this.phaseTimer.remove();
      this.phaseTimer = undefined;
    }
    const { PHASE, PHASE_BATTLE, PHASE_END } = THEME_CONFIG.COMPONENTS.BUTTONS;
    const { phaseButton } = this.context;
    const isPlayerTurn = this.context.gameState.activePlayer == "PLAYER";
    const currentTurn = this.context.gameState.currentTurn;
    const attackAnimation = this.context.combat.isAnimating;

    this.turn = `${this.context.translationText.turn_label} ${currentTurn}`;
    phaseButton.setVisible(true);

    switch (phase) {
      case "DRAW":
        phaseButton.updatePhase(
          this.turn,
          this.context.translationText.draw_phase,
          PHASE.color,
          PHASE.borderColor,
          PHASE.textColor,
        );

        if (isPlayerTurn) {
          phaseButton.setAlpha(1);
          phaseButton.disableInteractive();
        } else {
          this.setOpponentState(phaseButton);
        }
        break;
      case "MAIN": {
        const isFirstTurnEnd = currentTurn == 1;
        const buttonText = isFirstTurnEnd
          ? translations.battle_buttons.end_turn
          : translations.battle_buttons.to_battle;
        const activeTheme = isFirstTurnEnd ? PHASE_END : PHASE_BATTLE;

        if (isPlayerTurn) {
          phaseButton
            .setInteractive()
            .setAlpha(1)
            .updatePhase(
              this.turn,
              buttonText,
              activeTheme.color,
              activeTheme.borderColor,
              activeTheme.textColor,
            );
        } else {
          phaseButton.updatePhase(
            this.turn,
            buttonText,
            PHASE.color,
            PHASE.borderColor,
            PHASE.textColor,
          );
          this.setOpponentState(phaseButton);
        }
        break;
      }

      case "BATTLE":
        if (isPlayerTurn && !attackAnimation) {
          phaseButton
            .setInteractive()
            .setAlpha(1)
            .updatePhase(
              this.turn,
              translations.battle_buttons.end_turn,
              PHASE_END.color,
              PHASE_END.borderColor,
              PHASE_END.textColor,
            );
        } else {
          this.setOpponentState(phaseButton);
        }
        break;
      case "CHANGE_TURN":
        this.context.tweens.killTweensOf(phaseButton);
        phaseButton.disableInteractive();
        phaseButton.setDisabledState(this.context.translationText.opponent);

        this.context.time.delayedCall(1500, () => {
          this.context.finalizeTurnTransition();
        });

        return;
    }
  }

  private setOpponentState(button: ToonButton) {
    this.context.tweens.killTweensOf(button);
    button.setDisabledState(this.context.translationText.opponent);
  }
}
