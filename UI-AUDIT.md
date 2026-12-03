# Hardware UI audit: CodeSkool, PictoBlox and RoboCoders

What the three products do from "I have a board" to "my blocks control it", what ours does now, and what is still open.

**Sources.** CodeSkool: read from its shipped bundle earlier in this project (the web app talks Web Bluetooth to an
ESP32, no compile step). PictoBlox: its public docs only (the
[Arduino Uno tutorial](https://ai.thestempedia.com/docs/pictoblox/arduino-uno-with-pictoblox/program-arduino-board-with-pictoblox/),
the SunFounder [Uno/Mega](https://docs.sunfounder.com/projects/uno-mega-kit/en/latest/pictoblox/1_hello_pictoblox.html)
and [ESP32](https://docs.sunfounder.com/projects/esp32-starter-kit/en/latest/scratch/pictoblox_start/3_quick_guide.html)
guides, and [PictoBlox Link](https://thestempedia.com/product/pictoblox/pictoblox-link/)). I could not open the PictoBlox
app itself, so **its dialogs, colours and wording are not audited**: send screenshots of the Connect and Upload Firmware
screens if you want a visual comparison.

## The flow in each product

| Step | PictoBlox | CodeSkool | RoboCoders now |
|---|---|---|---|
| Pick the board | Board menu | Extension tile | Device library, shown in the menu bar |
| Connect | Connect button, port list (USB), or PictoBlox Link for Bluetooth | Status button, Web Bluetooth chooser | Menu bar status, connect dialog with USB, Bluetooth and Wi-Fi tiles |
| First time | "Upload Firmware" once, then live "Stage mode" | Flasher dialog with a log, once | **Set up a new board** wizard (plug in, install, unplug, connect), or "Install live firmware" in the connect dialog |
| Live blocks | Stage mode | Always live | Live mode (default), same blocks run on the stage |
| Standalone program | Upload mode, "Upload Code" | Not offered | Upload mode, Upload button |
| Board needs updating | Press Upload Firmware again | Re-flash | Connected screen shows the build and an "Update firmware" button |
| Block cannot run live | Blocks of the other mode are hidden | n/a | Blocks the live mode or the board's firmware cannot run are greyed out in the palette and in the workspace, with a tooltip |

## Where RoboCoders now matches or goes further
- One setup path for every board (USB, Bluetooth, Wi-Fi) instead of a different tool per board.
- The board says what it is and what it can do (handshake), so the UI shows the firmware build, offers updates and
  greys out blocks the board cannot run.
- Firmware, Wi-Fi and Bluetooth settings are in a **Board** menu in the menu bar, in live mode too (before, they only
  existed in the upload-mode header under the stage).

## Still open
- Visual comparison with PictoBlox (needs screenshots).
- The Board menu reuses the upload header's button style; it has not been restyled for the dark menu bar.
- Error wording of the wizard is plain, not yet translated (the wizard texts are English only).
- No guided fix for "No devices found" beyond the Refresh button and the wizard link.
