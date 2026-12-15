# Toon Castle - Game Design Document (Subject to Updates)

## 1. Overview

**Toon Castle** is a single-player tactical card game with roguelike progression planned for its campaign mode. The focus is on strategic board control, resource management, and a lean 20-card deck.

---

## 2. Functional Requirements (FR)

The functional requirements describe the core behaviors and player interactions the system provides or executes automatically.

| ID | Requirement | Description | Status |
| :--- | :--- | :--- | :--- |
| **FR01** | **Deck Management** | Each duelist plays with a fixed deck of 20 cards. | Implemented |
| **FR02** | **Card Replacement** | After defeating an NPC, the player chooses 1 of 3 offered cards and replaces an existing card from their deck. | Planned |
| **FR03** | **Floor Flow** | Campaign progression across 5 castle levels, each featuring 4 common NPCs and 1 Final Boss. | Planned |
| **FR04** | **Rematch System** | The player is granted 1 Rematch attempt (`retriesLeft = 1`). Losing without a remaining rematch triggers Game Over. | Implemented |
| **FR05** | **Duel Resolution** | The system monitors LP and Deck counts to trigger Victory or Defeat based on Section 4.3. | Implemented |
| **FR06** | **Response Window (Traps)** | When an attack is declared, the system opens a Decision Modal for the defender to activate a response or pass, pausing combat until resolved. | Implemented |
| **FR07** | **Priority AI** | The NPC evaluates the board and its hand using weighted heuristics to select moves according to the chosen difficulty. | Implemented |
| **FR08** | **Main Menu & Navigation** | Main menu providing access to Start, Interactive Tutorial, Difficulty Selection (`EASY` / `MEDIUM`), and Language Picker (`EN` / `PT-BR`). | Implemented |

---

## 3. Non-Functional Requirements (NFR)

Non-functional requirements define quality attributes and technical constraints of the software.

| ID | Requirement | Description |
| :--- | :--- | :--- |
| **NFR01** | **Client-Side Engine** | Built with Phaser 3 to run 100% client-side in modern desktop web browsers with no backend dependency. |
| **NFR02** | **Type Safety & Maintainability** | Written in strict TypeScript with modular managers, typed events, automated linting, and unit testing (Vitest). |
| **NFR03** | **Internationalization (i18n)** | Runtime language switching supporting English (`en`) and Brazilian Portuguese (`pt-BR`) across UI, tutorial, and card texts. |
| **NFR04** | **Display Standardization** | Fixed 1280×720 base canvas layout with consistent visual states and responsive scaling across viewports. |

---

## 4. Game Rules

This section specifies the numbers governing combat balance.

### 4.1. Attribute and Damage System

Combat uses a Point Difference system based on the card's position:

- **Attack Mode:** The monster uses its ATK. If it defeats a monster in Attack Mode, the difference reduces the opponent's LP.
- **Defense Mode:** The monster uses its DEF. If its DEF is higher than the attacker's ATK, the attacker's owner takes damage equal to the difference. If its DEF is lower, the monster is destroyed and the defender loses no LP (unless the attacker has the `PIERCING` passive). If `ATK == DEF`, neither monster is destroyed and no LP damage is dealt.
- **Total LP:** Each duelist starts with **300 Life Points** (`BASE_LP: 300`).

### 4.2. Mana and Turn Management

- **Turn Order (Coin Flip):** At the start of each duel (and rematch), a **Coin Flip** (`Heads` / `Tails`) decides who starts Turn 1. Whoever wins the flip plays first; the other player goes second.
- **Starting Hand:** 5 cards (maximum of 6 cards in hand).
- **Draw per Turn:** 1 card.
- **Mana:** Each player starts with **5 Mana Points**. Starting from **Turn 2**, the active player gains **+2 Mana** at the start of their turn (so the player who goes second starts their first turn with 7 Mana; no maximum cap defined yet).

### 4.3. Win/Loss Conditions

A duel ends when either side meets one of the following conditions:

- **Victory:** Opponent LP reaches 0, or the opponent suffers a **Deck Out** (required draw with an empty deck).
- **Defeat:** Player LP reaches 0, the player suffers a **Deck Out**, or the player chooses to **Forfeit**.

---

## 5. Card Types, Effects, and Passives

To enhance combat strategy, each card falls into one of four types:

1. **Monsters:** Primary units with ATK/DEF values.
2. **Effect Monsters:** Units with ATK/DEF values that carry triggered or activatable effects (`ON_SUMMON` when played from the hand face-up in Attack Mode, or `NEXT_TURN` activatable on subsequent turns).
3. **Spells:** Support cards played during the player's Main Phase (either immediately face-up or set for later).
4. **Traps:** Cards set face-down in a support slot that can be triggered reactively during the opponent's attack response window.

### Passive Mechanics

Monsters may also carry innate passive traits that alter combat rules:

- **Taunt (`TAUNT`):** Forces opposing attackers to target this face-up monster before attacking other allied monsters.
- **Piercing (`PIERCING`):** Deals excess combat damage (`ATK - DEF`) to the defending player's LP when defeating a monster in Defense Mode.
- **Lifesteal (`LIFESTEAL`):** Heals the card's owner for combat damage dealt by this monster.

---

## 6. Priority Artificial Intelligence (AI)

This section details how the AI processes NPC decisions based on the difficulty level chosen by the player.

| Level | Behavior Profile | Decision Strategy |
| :--- | :--- | :--- |
| **Easy** | **Impulsive Aggressive** | Prioritizes spending available mana during the turn and attacks whenever it can deal damage or win a trade, without factoring in opponent traps or long-term resource conservation. 🟢 |
| **Medium** | **Strategic Reactive** | Uses weighted scoring across `FieldSnapshot` synergies, evaluates combat trades and lethal burn opportunities, considers opponent face-down threats, and manages mana and trap responses tactically. 🟡 |

---

## 7. Interface and Board (Phaser 3 Layout)

The battle scene layout is fixed (1280×720 base resolution) and divided into interaction zones.

**Field Zones (Slots):**

- **Monsters:** 3 central slots for each side.
- **Support (Spells/Traps):** 3 slots directly below (or above, for the NPC) the monsters.

**Resource Management:**

- **Bottom Left:** Displays LP (300), avatar expression, and the player name.
- **Left Field Edge:** Graveyard pile (clickable to inspect discarded cards).
- **Bottom Right:** Deck pile (20 cards) with a numerical counter.
- **Bottom Right (near deck):** Mana indicator.
- **Right Side Controls:** Phase transition button and Pause button.
- **Bottom Center:** Player's hand (starting at 5 cards, max 6).

_Opponent resource zones mirror the player's layout vertically (`Top Left` for LP/avatar, `Top Right` for deck/mana, `Top Center` for hand)._

---

## 8. Navigation Flow and States

The game follows a linear flow inspired by _battle-rush_ systems:

1. **Menu & Setup (`MainMenu` → `PlayerName` → `DeckPreview` → `VersusScene`):** Choose difficulty/language, set player name, inspect and filter the 20-card deck, and transition into battle.
2. **Battle Scene (`BattleScene`):** Opens with a **Coin Flip** (`CoinFlipModal`) to decide Turn 1 order, followed by the 5-card initial draw and the 4-phase turn loop (`DRAW` → `MAIN` → `BATTLE` → `CHANGE_TURN`).
3. **Result Flow:**
   - **Victory:** Duel victory state *(Planned for Campaign Mode: direct transition to the Reward Screen to pick 1 of 3 cards + mandatory substitution)*.
   - **Defeat:** The player can choose to "Give Up" (Game Over) or use their single Rematch (`retriesLeft`). Once consumed, defeat results in Game Over.

---

## 9. Battle Phases

Each turn is divided into 4 states. The system blocks actions that do not belong to the current phase to prevent logic errors.

| Phase | Allowed Actions | Automatic Rules |
| :--- | :--- | :--- |
| **1. Draw (`DRAW`)** | Player clicks the Deck to draw 1 card (automatic for NPC). | Skipped on Turn 1 after the 5-card initial draw. Grants +2 Mana (from Turn 2 onward) and draws 1 card from the Deck to the Hand before entering `MAIN`. |
| **2. Main (`MAIN`)** | Summon Monsters; Activate/Set Spells; Set Traps; Activate Monster Effects; Change Positions. | Player spends Mana. Summoning requires available slots (max 3 per zone). |
| **3. Battle (`BATTLE`)** | Declare Attacks. | **Skipped on Turn 1** to prevent first-turn attack advantage. Checks for defender Traps before damage calculation. |
| **4. Change Turn (`CHANGE_TURN`)** | None (System Action). | Resets per-turn field flags, advances the turn counter, and passes control to the opponent. |

---

## 10. Graveyard Mechanics

With a lean 20-card deck, resource management is a critical factor for victory.

- **Discard Flow:** Used Spells, activated Traps, and destroyed Monsters are moved to the **Graveyard**.
- **Strategic Interactivity:** The **Graveyard** is a public zone. Both the player and NPC can inspect either Graveyard pile at any time to track used resources and plan plays.
- **Finite Resource System:** Once a card is sent to the **Graveyard**, it remains there for the duration of the duel unless retrieved by a specific card effect (e.g., `REVIVE`).
- **State Reset & Revival Rules:** Sending a card to the **Graveyard** resets its modified stats back to base values and clears its turn-action flags (`hasAttacked`, `hasChangedPosition`, `hasActivatedEffect`). When a Monster is revived from either Graveyard:
  - **Combat Ready:** A revived Monster can attack on the same turn it is revived (when placed in Attack Mode).
  - **No Effect Activation:** Revived Monsters cannot activate their abilities (neither `ON_SUMMON` nor `NEXT_TURN`), even if their effect was never used before being destroyed.

---

## 11. Tower Difficulty Scaling

> **Status: Planned** — Target design for Campaign Mode.

As a roguelike campaign, enemies grow stronger as the player ascends the tower:

- **Floors 1–2:** NPCs use basic decks with lower ATK monsters and simple Spells/Traps.
- **Floors 3–4:** NPCs begin utilizing Effect Monsters and reactive Trap cards.
- **Floor 5 (Top):** The Final Boss features exclusive cards with reduced mana costs or high ATK scaling.

---

## 12. Reward System and Rarities

> **Status: Planned** — Target design for Campaign Mode.

After defeating an NPC, the player accesses the **Reward Screen**, where 3 card options are generated based on the floor's probability table.

### 12.1. Rarity Categories

- **Common (C):** Basic support cards and low-level monsters. ⚪
- **Rare (R):** Initial effect monsters and utility spells. 🔵
- **Epic (E):** Cost 3+ monsters and high-impact traps. 🟣
- **Legendary (L):** Exclusive reward cards with game-changing effects. 🟡

### 12.2. Exclusive Reward Cards (Drops)

These cards **cannot** be part of the player's initial deck and serve as incentives for the climb.

- **Example:** "Toon Castle Master" (Legendary) — Only appears as a reward on floors 4 or 5.

---

## 13. Card Swap Interface

> **Status: Planned** — Target design for Campaign Mode.

When selecting a reward card, the game enters **Substitution Mode** to ensure the deck remains at exactly **20 cards**.

### 13.1. Direct Comparison Functionality

The screen is divided for easier analysis:

- **Left Side (New Card):** Displays the chosen reward with rarity-based glow animations.
- **Right Side (Current Deck):** A scrollable list or grid of the player's current 20 cards.
- **Center Panel (Comparison):** Clicking a current card positions it next to the new one, highlighting attribute differences (e.g., higher ATK appears in green 🟢).

### 13.2. TypeScript Logical Flow

1. The system stores the new card.
2. The player selects the card from their deck to be removed.
3. The system saves the new deck state and proceeds to the next floor.

---

## 14. Exception Rules and Victory Conditions

### 14.1. Tie Resolution

- When two monsters in **Attack Mode** have the same **ATK**, both are destroyed and sent to the graveyard.
- No damage is subtracted from either player's LP in this situation.

### 14.2. Game Over and Reset

- The game ends when the player is defeated and has already consumed their single rematch chance (or intentionally chooses to forfeit).
- **Reset Flow:** The player is returned to the Game Over / Menu flow and starts fresh on a new run.

---

## 15. Visual Standardization

- **Card Back:** All cards (Player and NPC) share the same back design to preserve hidden information over Set cards.
- **Visual Feedback:** Cards have distinct visual states for _Attack Mode (Vertical)_, _Defense Mode (Horizontal)_, and _Hidden Card (Face-down)_.
