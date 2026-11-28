---
title: TelemetryDash
date: 2026-10-09
dateLabel: October 2026 – present
summary: Live NASCAR stats dashboard for race day
infobox:
  rows:
    - ["Developer(s)", "[Cobre](/)"]
    - ["Initial release", "October 2026"]
    - ["Frameworks", "[React](https://en.wikipedia.org/wiki/React_(software)), Hono"]
    - ["Platform", "Web (desktop and mobile)"]
    - ["Type", "Motorsport telemetry"]
    - ["Repository", "[github.com/CobreDev/TelemetryDash](https://github.com/CobreDev/TelemetryDash)"]
categories: ["Software by Cobre", "NASCAR", "Web applications", "2026 software"]
---

**TelemetryDash** is a live statistics dashboard for [NASCAR](https://en.wikipedia.org/wiki/NASCAR) races, developed by [Cobre](/) and first released in October 2026.[^repo]

## Features

TelemetryDash covers the [Cup Series](https://en.wikipedia.org/wiki/NASCAR_Cup_Series), [O'Reilly Auto Parts Series](https://en.wikipedia.org/wiki/NASCAR_O%27Reilly_Auto_Parts_Series) and [Craftsman Truck Series](https://en.wikipedia.org/wiki/NASCAR_Craftsman_Truck_Series). It shows:[^repo]

<div class="div-col">

- Running order
- Pace
- Pit stops and strategy
- Fuel
- Lap-time comparisons
- Race control messages and penalties
- The Chase standings

</div>

## Architecture

The application consists of a [React](https://en.wikipedia.org/wiki/React_(software)) front end built for both desktop and phone, and a Hono JSON API, packaged together as a single [Docker](https://en.wikipedia.org/wiki/Docker_(software)) container. Every push builds a new image with [GitHub Actions](https://en.wikipedia.org/wiki/GitHub#GitHub_Actions), and it runs on Cobre's [Unraid](https://en.wikipedia.org/wiki/Unraid) server. Sessions are saved to disk, so a restart during a race does not lose data.[^repo]

## Data

Timing data comes from NASCAR's public feeds and is unofficial.[^repo]

[^repo]: {% citeweb "https://github.com/CobreDev/TelemetryDash" "CobreDev/TelemetryDash" "GitHub" %}
