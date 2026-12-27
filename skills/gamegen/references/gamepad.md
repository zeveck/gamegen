# Controllers (`--gamepad`)

Read this when the game has controller support: with `--gamepad`, when the
request asks for it in words ("play it with my PS5 controller", "gamepad
support"), and for `--package steam` (Steam Deck is a controller). Write
`Gamepad: yes` in the settings in `design/STATUS.md`, so `--change` and
`--continue` keep it.

The aim: someone plugs a PlayStation 5 controller (DualSense) into their
computer, by USB or Bluetooth, and plays the whole game with it, from the
title screen to the credits, without touching the keyboard. Xbox, Switch Pro,
8BitDo and other controllers work the same way, each with its own button
names.

## Where it works

Browsers read controllers through the Gamepad API. Chrome and Edge (and the
desktop app, which is built on Chrome) give a DualSense the standard layout
on Windows, macOS and Linux, over USB or Bluetooth, and so does Safari on a
Mac. Firefox's layout for some controllers isn't standard, so the game's
controls screen says "Controllers work best in Chrome or Edge" when the
controller it sees doesn't report `mapping === 'standard'`. Nothing to
install, and no permission prompt.

What a web page can't use: the DualSense's adaptive triggers, light bar,
speaker and touchpad gestures (they need WebHID, which asks the player's
permission). Rumble is fine (see below).

## The design

The controls table gets a full Gamepad column: every action, every menu.
Name buttons by position in the design (bottom, right, left, top face
button), and let the game show each controller's own names:

| Position | PlayStation | Xbox | Nintendo |
|---|---|---|---|
| bottom (button 0) | ✕ (cross) | A | B |
| right (1) | ○ (circle) | B | A |
| left (2) | □ (square) | X | Y |
| top (3) | △ (triangle) | Y | X |
| 4, 5 / 6, 7 | L1, R1 / L2, R2 | LB, RB / LT, RT | L, R / ZL, ZR |
| 8 / 9 | Create / Options | View / Menu | − / + |

- The left stick and the d-pad move (and move through menus); the right stick
  aims or turns the camera, if the game has either.
- Bottom (✕) confirms, jumps or does the main action; right (○) goes back or
  cancels; Options (9) pauses. Keep to these: players expect them.
- L2/R2 are analog (`value` 0 to 1), good for accelerating or charging.

## Building it

Add the controller to the input layer that already turns keys and touches
into game actions (see "Input" in web-target.md), so the game code still only
asks "is jump pressed?".

- **Read it every update,** and follow the controller in use, not the first
  in the list. Some computers list one controller twice (Chrome on Windows,
  with a wired DualSense), and only one of the two ever changes: a game that
  reads the first never sees a press. So pick with this, each update, and
  read everything from the pad it returns:

  ```js
  // The controller in use: the last one with a button down or a stick moved.
  let padIndex = null;
  const lastAxes = {};
  function activePad() {
    let pads = [];
    try { pads = [...(navigator.getGamepads?.() || [])].filter((p) => p?.connected); } catch { /* not allowed here */ }
    // A stick counts when it moves, not where it rests (one can rest off-center).
    const used = pads.find((p) => p.buttons.some((b) => b.pressed)
      || p.axes.some((a, i) => Math.abs(a - (lastAxes[p.index]?.[i] ?? a)) > 0.5));
    for (const p of pads) if (!lastAxes[p.index] || p === used) lastAxes[p.index] = [...p.axes];
    if (used) padIndex = used.index;
    return pads.find((p) => p.index === padIndex) || pads[0] || null;
  }
  ```

  Don't keep the `Gamepad` object between updates: some browsers give a
  fresh copy each time, and a kept one never changes.
- **Edges, like keys.** Compare each button with the last update to get
  "just pressed" and "just released", exactly as the keyboard does.
- **Dead zone.** Ignore the stick within 0.25 of the center (measure the
  length of `(x, y)`, not each axis alone), so a resting stick never drifts.
- **Menus by stick.** In menus, the stick and d-pad move the focus once, then
  repeat after 350 ms, every 120 ms while held. The focused button is
  clearly marked (a bright outline or a pointer), and every screen,
  including settings, credits and the pause menu, can be used with the
  controller alone.
- **"Press any button."** Browsers only reveal a controller after one of its
  buttons is pressed. On the title screen, when nothing has been seen yet,
  show "Press any button" alongside "Press any key" (or "Press Enter").
  That press is still held when the controller appears: it only shows the
  game a controller is there (it answers "Press any button"), and never also
  presses what's on screen or on the next screen.
- **The right names.** Show the names of the controller the player last
  used, from its `id`:
  - Xbox, checked first (an Xbox controller is a "Wireless Controller" too):
    `/045e|xbox|xinput/i`.
  - PlayStation: `/054c|dualsense|dualshock|playstation|wireless controller/i`
    (a DualSense calls itself "DualSense Wireless Controller", or just
    "Wireless Controller").
  - Nintendo: `/057e|pro controller|joy-con/i`.
  - Anything else: the Xbox names.

  Draw the PlayStation symbols as shapes in code (a cross, circle, square and
  triangle, in white or the game's UI color), not as text: many game fonts
  have no ✕ or △. Prompts ("✕ Jump", "Press ○ to go back") switch to
  keyboard keys the moment a key is pressed, and back when the controller is
  used: whatever the player touched last. How to Play does too, showing only
  the controls for the device in use (the Controls screen, the README and
  the design list them all). The touch controls go the same way
  ("What's being played with decides" in web-target.md).
- **Unplugged mid-game.** On `gamepaddisconnected`, pause, with "Controller
  disconnected" on the pause screen, until it's back or a key is pressed.
  Then go back to whatever was there before: a game already paused, or with
  Settings open over it, stays so.
- **Rumble (optional, small):** on a hit or a landing,
  `pad.vibrationActuator?.playEffect('dual-rumble', { duration: 120, strongMagnitude: 0.6, weakMagnitude: 0.3 })`,
  inside `try`. A "Vibration" toggle in settings, remembered with the other
  settings. Never rumble constantly.
- **Two controllers** are only for games designed for two players; otherwise whichever is in use plays.
- **The debug hook** reports the last input used: add
  `input: 'keyboard' | 'touch' | 'gamepad'` and the controller `id` to
  `__game.state()`.

## Play-testing it

There's no controller in the play-test's browser, so give it a pretend one,
`${CLAUDE_SKILL_DIR}/scripts/fake-gamepad.js`, which replaces
`navigator.getGamepads` with a controller the test can press. Load it before
the game and reload, then press with `eval` (`__pad.connect(id?)`,
`__pad.disconnect()`, `__pad.button(i, down)`, `__pad.stick(x, y)`,
`__pad.rightStick(x, y)`, and
`__pad.deadCopy()` before connecting, to list it twice, the first a copy
that never changes):

```bash
playwright-cli -s=desktop run-code "async page => { await page.addInitScript({ path: '${CLAUDE_SKILL_DIR}/scripts/fake-gamepad.js' }); await page.reload(); }"
playwright-cli -s=desktop eval "() => __pad.connect()"
```

It needs a real page load (`page.goto`), not `setContent`. The game polls,
so hold each press for at least 50 ms (three frames) before releasing it,
or the game may never see it. A game stopped for the play-test (`step` in
web-target.md) doesn't update while you wait, so there, press the button, call
`step(0.1)`, release it, and call `step(0.1)` again. Then, as well as the usual
play-test:

1. **PlayStation:** `__pad.button(0, true)`, then `__pad.connect()` (a real
   controller appears with its first press held): that press only wakes the
   controller, and presses nothing. Release it, and play from the title screen through
   the first level and back to the title, controller only: start, pause
   (Options, button 9), every menu and setting, back (○, button 1). Take a
   screenshot of each screen with button names, and look at them: ✕ ○ □ △
   drawn clearly, never as empty boxes.
2. **Xbox:** reload, `__pad.connect('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)')`,
   and check the prompts say A, B, X, Y.
3. **Switching:** press a key: prompts show keys. Press a button: they show
   the controller again. Then in a phone session on its side
   (`--device "iPhone 15 landscape"`), as a touchscreen computer with only a
   controller: after one press there are no touch controls, no "turn your
   phone" and no "Made for a computer", and the game plays. A touch brings
   the touch controls back (in a game that has them).
4. **Unplugged:** `__pad.disconnect()` mid-level pauses the game and says so.
   **Listed twice:** reload, `__pad.deadCopy()`, connect, and play a little:
   presses and the stick still work.
5. **Recorded solutions** keep working by keyboard; also replay the first
   level's solution with the pretend controller, translated from its keys.

## In the report and README

The controls section lists the controller buttons beside the keys, and the
report says plainly: "Plug in a PS5 controller (USB or Bluetooth) and press
any button; it works best in Chrome or Edge."
