---
title: ESP32 HUD
date: 2026-11-24
dateLabel: November 2026
summary: Tiny round desk display for a Mac
infobox:
  rows:
    - ["Developer(s)", "[Cobre](/)"]
    - ["Introduced", "November 2026"]
    - ["Type", "Desk display"]
    - ["Hardware"]
    - ["Microcontroller", "[ESP32-S3](https://en.wikipedia.org/wiki/ESP32)-Zero"]
    - ["Display", "1.28 in round GC9A01 [LCD](https://en.wikipedia.org/wiki/Liquid-crystal_display)"]
    - ["Connectivity", "[USB](https://en.wikipedia.org/wiki/USB)"]
    - ["Software"]
    - ["Host app", "[Swift](https://en.wikipedia.org/wiki/Swift_(programming_language)) menu bar app ([macOS](https://en.wikipedia.org/wiki/MacOS))"]
    - ["Repository", "[github.com/CobreDev/esp32-hud](https://github.com/CobreDev/esp32-hud)"]
categories: ["Projects by Cobre", "ESP32 projects", "2026 hardware"]
---

The **ESP32 HUD** is a small round desk display for a [Mac](https://en.wikipedia.org/wiki/Macintosh), built by [Cobre](/) in November 2026 from a 1.28-inch round GC9A01 display and an [ESP32](https://en.wikipedia.org/wiki/ESP32)-S3-Zero board, fed over USB.[^repo]

## Operation

A [Swift](https://en.wikipedia.org/wiki/Swift_(programming_language)) menu bar app on the Mac renders every frame, shows a preview in its popover, and sends it to the board as a [JPEG](https://en.wikipedia.org/wiki/JPEG). The ESP32 firmware only receives, decodes and draws the image, so changing the design never requires reflashing the board.[^repo]

[^repo]: {% citeweb "https://github.com/CobreDev/esp32-hud" "CobreDev/esp32-hud" "GitHub" %}
