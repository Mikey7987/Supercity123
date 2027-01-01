# Super City AI integration — verified source findings

## Input pipeline
- `TouchBegin(TouchEvent)` stores touch IDs and stage coordinates in `cTouchX/Y` and `cTouchSX/SY`.
- `TouchMove` updates current touch coordinates.
- `TouchRelease` clears the matching touch slot.
- `TouchInput(cyc:int)` is empty.
- `VirtualInput(cyc:int)` consumes touch slots 1–3 to drive the on-screen directional pad and action buttons. It is not an NPC-selection handler.
- `MousePress(MouseEvent)` records the mouse position and sets `cClick=1`; `MouseRelease` sets `cClick=-1`.
- `MenuCycle()` uses menu-box bounds to process menu clicks. This is menu hit-testing, not world-character hit-testing.
- `MakeSpeech(cyc,v,expression,gesture)` changes existing speech/animation focus (`pSpeaking`, `pFoc`, `promoFoc`); it does not render arbitrary AI text.

## Additional click-path trace
- Outside menu handling, the early gameplay `cClick` use near input/control code is a small top-screen hit region in `GamepadInput` (50–215 px wide and under 50 px high), which triggers the player's taunt/action flow. It is not a general NPC hit test.
- Other `cClick` consumers are in promo dialogue, editor, setup, and menu screens. These cannot be reused as a world NPC selector.
- A reusable world-character hit test already exists: `TouchingBody(v, tX, tY, range)`. It checks the character's current limb/body bounds in stage-screen coordinates via `ZoomedX()` / `ZoomedY()` and returns 0 for a miss, 1/2/3 for a hit. This is a much better selector than inventing a radius around `pX/pY`.
- `TouchInput(cyc)` is called once per frame for the touch-controlled player. `TouchBegin` records the initial stage coordinates in `cTouchSX/SY`; `TouchMove` updates current coordinates; `TouchRelease` clears the touch slot. `cTouchTim` is incremented by `FindGestures()` while a touch is held, so a tap recognizer can reject drags by comparing start and current positions before release.
- The remaining integration detail is to ensure the tap is not also consumed as a movement/action gesture. The selector should only consider active non-player-controlled character slots (`pActive > 1`, `pControl == 0`), reject ambiguous overlaps, and avoid firing in menu/promo screens.

## Verified world-coordinate mapping
- The character renderer places each character's root at `camX + pX[cyc]` and `camY + pY[cyc] - pBounce[cyc]`, then multiplies those coordinates by `camZoom`.
- The same camera-space convention is already used by the touch gesture helper `NearestPoint()` (`camX + pX[1]`, `camY + pY[1] - 75`).
- Active in-world character slots are represented by `pActive[cyc]`; their persistent character identity is `pChar[cyc]`. `FindCharacter(char)` maps a persistent character ID back to a live slot.
- This gives a verified starting point for screen-to-character proximity selection, but it is not yet a true sprite hitbox: the renderer applies limb offsets, scale, bounce, and animation. A production selector must account for those or use a conservative radius and reject ambiguous overlaps.

## Verified NPC identity and display name
- A live player/NPC slot is `cyc`; `pChar[cyc]` is the persistent character index used by the game's character database.
- The game's display-name lookup is `charName[pChar[cyc]][pCostume[cyc]]` (costume/name variant 1 or 2). Existing game code uses this same lookup when populating the in-game name label.
- Therefore the cloud request should send `npcId = pChar[slot]` and `npcName = charName[pChar[slot]][pCostume[slot]]`, not the temporary live slot number. This is important because live slots can change as characters enter or leave the scene.

## Implementation consequence
The next source step is to add a stationary-tap recognizer that snapshots the first touch coordinates, rejects joystick/action-button regions and drags, converts the tap into the same camera/zoom coordinate space as the renderer, and selects the nearest active character only when the hit is unambiguous. Then the selected slot's `pChar` identity can be paired with the character name before the cloud request. The actual chat overlay and network integration remain separate work.

## Build status
Source analysis only. No modified SWF or APK has been produced. The cloud backend prototype is separate and not yet connected to the game.


## NPC tap event implementation trace (verified from decompiled source)

- `TouchInput(cyc)` is an empty method and is called only for the touch-controlled character when `pControl[cyc] == 2`. It is not a general-purpose tap callback.
- `TouchRelease(e)` is the first central point that receives the released finger's final `stageX` / `stageY`. It identifies the matching touch slot, then clears `cTouch[slot]`. A tap recognizer must evaluate the release coordinates before that clear.
- `TouchBegin(e)` records the initial stage coordinates in `cTouchSX/SY`; `TouchMove(e)` updates `cTouchX/Y`. A safe recognizer can compare release coordinates with the start coordinates and reject movement beyond a small threshold. It must also reject multi-touch/pinch and promo/menu states.
- `FindGestures()` uses large movement thresholds (50–100 stage units) for existing gestures. The NPC tap threshold should be independent and substantially smaller; otherwise a short drag could be mistaken for a tap.
- `TouchingBody()` is currently used in a combat-impact path, not in touch handling. Its two branches mix transformed limb coordinates with character coordinates, so directly passing raw touch coordinates into it has not yet been proven correct for every camera zoom/state. The coordinate transform must be validated before wiring it into release handling.
- Therefore no NPC selection code has been inserted yet. The next safe source change is a standalone hit-test helper with a verified stage-to-world conversion, followed by wiring it into `TouchRelease()`; do not modify `TouchInput()` or the existing gesture arrays as a shortcut.
