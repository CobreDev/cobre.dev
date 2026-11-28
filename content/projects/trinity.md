---
title: Trinity (3D printer)
date: 2025-04-16
dateLabel: April 2025 – present
summary: Ender 3 Pro to Trinity CoreXY conversion
infobox:
  title: Trinity
  rows:
    - ["Builder", "[Cobre](/)"]
    - ["Based on", "JackMiller's [Trinity V1](https://www.printables.com/model/866079-trinity-v1)"]
    - ["Donor printer", "Creality Ender 3 Pro"]
    - ["Kinematics", "[CoreXY](https://en.wikipedia.org/wiki/CoreXY)"]
    - ["Firmware", "[Klipper](https://en.wikipedia.org/wiki/Klipper_(firmware))"]
    - ["Electronics"]
    - ["Mainboard", "BTT Manta M5P"]
    - ["Host", "BTT CB2"]
    - ["Toolhead board", "EBB36 (CAN bus)"]
    - ["Toolhead"]
    - ["Extruder", "Papilio"]
    - ["Toolhead", "A4T"]
    - ["Hotend", "TZ V6 2.0"]
    - ["Configuration", "[github.com/CobreDev/Trinity](https://github.com/CobreDev/Trinity)"]
categories: ["Projects by Cobre", "3D printers", "CoreXY printers"]
---

**Trinity** is [Cobre](/)'s conversion of a [Creality](https://en.wikipedia.org/wiki/Creality) Ender 3 Pro into a [CoreXY](https://en.wikipedia.org/wiki/CoreXY) [3D printer](https://en.wikipedia.org/wiki/3D_printing), based on JackMiller's [Trinity V1](https://www.printables.com/model/866079-trinity-v1) design. The build began in April 2025. Its [Klipper](https://en.wikipedia.org/wiki/Klipper_(firmware)) configuration is published on GitHub.[^repo]

## Design

The Trinity V1 is a custom printer built on the frame of the Ender 3 Pro, with a CoreXY motion system based on that of the [Voron](https://en.wikipedia.org/wiki/Voron_Design) Trident.[^printables]

### Electronics

The printer runs a BTT Manta M5P mainboard with a BTT CB2 compute module as the Klipper host, an all-in-one solution with a small footprint. An EBB36 [CAN bus](https://en.wikipedia.org/wiki/CAN_bus) board on the toolhead connects directly to the M5P.[^repo]

### Toolhead

The printer originally used the stock Voron Stealthburner toolhead with a Clockwork 2 extruder. It was later switched to KevinAkaSam's [Papilio](https://kevinakasam.com/papilio/) belted extruder with an [A4T](https://github.com/Armchair-Heavy-Industries/A4T/) toolhead. The hotend is a TZ V6 2.0, a budget hotend that accepts standard V6 nozzles.

### Modifications

- [Bed cable strain relief](https://www.printables.com/model/212186-ender-3-pro-90deg-heated-bed-cable-strain-relief)

## Filament

The printed parts were made with the following filaments:

| Brand | Color | Material |
|---|---|---|
| Sunlu | Grass Green | [ABS](https://en.wikipedia.org/wiki/Acrylonitrile_butadiene_styrene) |
| Hatchbox | Orange | ABS |
| Sunlu | Black | ABS |

[^repo]: {% citeweb "https://github.com/CobreDev/Trinity" "CobreDev/Trinity" "GitHub" %}
[^printables]: {% citeweb "https://www.printables.com/model/866079-trinity-v1" "Trinity V1" "Printables" %}
