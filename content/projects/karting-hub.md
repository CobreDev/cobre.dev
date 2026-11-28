---
title: Karting Hub
date: 2026-10-22
dateLabel: October 2026 – present
summary: Lap-time dashboard for endurance kart races
infobox:
  rows:
    - ["Developer(s)", "[Cobre](/)"]
    - ["Initial release", "October 2026"]
    - ["Written in", "[JavaScript](https://en.wikipedia.org/wiki/JavaScript) ([Node.js](https://en.wikipedia.org/wiki/Node.js)), [Swift](https://en.wikipedia.org/wiki/Swift_(programming_language))"]
    - ["Platform", "Web, [iOS](https://en.wikipedia.org/wiki/IOS)"]
    - ["Type", "Motorsport timing"]
    - ["Website", "[karting-hub.cobre.dev](https://karting-hub.cobre.dev/)"]
    - ["Repository", "[github.com/CobreDev/Karting-Hub](https://github.com/CobreDev/Karting-Hub)"]
categories: ["Software by Cobre", "Kart racing", "Web applications", "2026 software"]
---

**Karting Hub** is a lap-time dashboard for [endurance](https://en.wikipedia.org/wiki/Endurance_racing_(motorsport)) [kart races](https://en.wikipedia.org/wiki/Kart_racing), developed by [Cobre](/) and launched in October 2026.[^site]

## Background

Endurance kart races produce a set of per-kart timing exports with no easy way to see which drivers performed best. With Karting Hub, users upload the `.txt` exports from Race Monitor, specify which driver drove which laps, and share a single link.[^repo]

## Features

Each race page shows a driver table (best lap, average lap and consistency), a lap-time chart, and a lap-by-lap list for each team. Drivers and teams are saved once and reused across races, and race links generate a preview card when shared in [iMessage](https://en.wikipedia.org/wiki/IMessage) or [Slack](https://en.wikipedia.org/wiki/Slack_(software)).[^repo]

## Architecture

Karting Hub has no runtime dependencies: a single [Node.js](https://en.wikipedia.org/wiki/Node.js) server, plain browser JavaScript, and [JSON](https://en.wikipedia.org/wiki/JSON) files on disk. It is shipped as a [Docker](https://en.wikipedia.org/wiki/Docker_(software)) image that runs on Cobre's [Unraid](https://en.wikipedia.org/wiki/Unraid) server. A native [SwiftUI](https://en.wikipedia.org/wiki/SwiftUI) iOS app talks to the same server.[^repo]

## References

{% references %}

## External links

- [Official website](https://karting-hub.cobre.dev/)

[^site]: {% citeweb "https://karting-hub.cobre.dev/" "Karting Hub" "karting-hub.cobre.dev" %}
[^repo]: {% citeweb "https://github.com/CobreDev/Karting-Hub" "CobreDev/Karting-Hub" "GitHub" %}
