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
- There is no verified generic NPC-tap callback yet. A patch at `TouchInput()` alone would be wrong: it would miss the actual world hit-test and risks interfering with the control scheme.

## Implementation consequence
The next necessary source step is to inspect the main gameplay frame/update routine and its world character rendering/hit-test structures, then build a dedicated stationary-tap recognizer using world coordinates and active-character bounds. Only after that can a reliable NPC ID/name be sent to the cloud chat service.

## Build status
Source analysis only. No modified SWF or APK has been produced. The cloud backend prototype is separate and not yet connected to the game.
