# Super City AI integration — source findings

## Confirmed input flow
- `TouchBegin(TouchEvent)` stores touch IDs and stage coordinates in `cTouchX/Y` and `cTouchSX/SY`.
- `TouchMove` updates current touch coordinates.
- `TouchRelease` clears the matching touch slot.
- `TouchInput(cyc:int)` is empty in the decompiled source.
- `VirtualInput(cyc:int)` consumes touch slots 1–3 to drive the on-screen directional pad and action buttons. It is not an NPC-selection handler.
- `MousePress(MouseEvent)` records the mouse position and sets `cClick=1`; `MouseRelease` sets `cClick=-1`.
- `MenuCycle()` uses `cMouseSX/SY` and menu-box bounds to process menu clicks. This is menu hit-testing, not world-character hit-testing.
- `MakeSpeech(cyc,v,expression,gesture)` updates existing character speech/animation focus (`pSpeaking`, `pFoc`, `promoFoc`); it does not render or accept arbitrary AI text.

## Consequence
A safe implementation cannot simply put an AI callback in `TouchInput()`: that method is empty and the game's mobile controls are handled by `VirtualInput()`. The correct hook must be found in the world/gameplay click path, with an explicit guard so ordinary movement/action touches are not intercepted.

## Next source targets
1. Trace the gameplay update methods that consume `cClick` and `cMouseSX/SY` outside `MenuCycle()` and `PauseProcess()`.
2. Identify the world-to-screen transform and character hit area for each active NPC.
3. Add a separate tap recognizer that only fires on a short stationary tap over an NPC, and only when no existing UI/control has claimed the touch.
4. Add an in-game text panel and asynchronous HTTP client integration. Keep the cloud API key on the server; never embed it in the APK.
5. Rebuild the SWF with FFDec, replace `assets/Game.swf` in a copy of the APK, then re-sign and install-test the APK.

## Build status
This file is source analysis only. No modified SWF or APK has been produced yet.
