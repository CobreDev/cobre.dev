---
title: Cobre
summary: Photographer and software developer
hatnote: 'This article is about the photographer and developer. For the chemical element (<i lang="es">cobre</i> in Spanish and Portuguese), see [Copper](https://en.wikipedia.org/wiki/Copper).'
infobox:
  title: Cobre
  image: /assets/img/cobre.png
  caption: Cobre's profile picture
  imageWidth: 180
  rows:
    - ["Other names", '<div class="plainlist"><ul><li>Cooper</li><li>CobreDev</li></ul></div>']
    - ["Occupations", '<div class="plainlist"><ul><li><a href="/photography/">Photographer</a></li><li>Software developer</li></ul></div>']
    - ["Years active", "2024–present"]
    - ["Known for", '<div class="plainlist"><ul><li><a href="/projects/blotch/">Blotch</a></li><li><a href="/projects/karting-hub/">Karting Hub</a></li><li><a href="/projects/telemetrydash/">TelemetryDash</a></li></ul></div>']
    - ["Website", '<div class="plainlist"><ul><li><a class="external" href="https://cobre.dev/">cobre.dev</a></li><li><a class="external" href="https://cobre.photos/">cobre.photos</a></li></ul></div>']
    - ["Links"]
    - ["Email", "[cobre@cobre.dev](mailto:cobre@cobre.dev)"]
    - ["GitHub", "[cobredev](https://github.com/cobredev)"]
    - ["Twitter", "[@cobredev](https://twitter.com/cobredev)"]
    - ["Instagram", "[@cobre.photos](https://www.instagram.com/cobre.photos/)"]
categories:
  - Photographers
  - Software developers
  - Pebble developers
  - 3D printing hobbyists
  - Living people
---

**Cobre** (also known as **Cooper** and by the username **CobreDev**) is a photographer and hobbyist software developer with a passion for [photography](/photography/) and technology.[^site] Cobre's recent work includes apps for the [Pebble](https://en.wikipedia.org/wiki/Pebble_(watch)) smartwatch, [3D printers](https://en.wikipedia.org/wiki/3D_printing), self-hosted tools, and dashboards for motor racing.{% cn %}

Cobre's best-known projects include the [Blotch](/projects/blotch/) watchface, the [Big Date](/projects/big-date/) Pebble app, a [Trinity](/projects/trinity/) CoreXY 3D printer conversion, and [Karting Hub](/projects/karting-hub/), a lap-time dashboard for endurance kart racing.[^github]

## Name

*Cobre* is the Spanish word for [copper](https://en.wikipedia.org/wiki/Copper), chosen for its resemblance to Cooper, Cobre's given name. It is also one letter away from *[cobra](https://en.wikipedia.org/wiki/Cobra)*, the inspiration for Cobre's profile picture.

## Photography

{% main "/photography/" "cobre.photos" %}

Cobre has maintained an online photography portfolio, [cobre.photos](/photography/), since 2024.[^photos] Photography is described as one of Cobre's two main interests, alongside technology.[^site] Cobre started out shooting on an iPhone with the Halide app before moving to a Nikon DSLR. The portfolio is organized into aviation, motorsports, sports, concert, nature and architecture galleries, and documents events since 2024, including [AirVenture Oshkosh](https://en.wikipedia.org/wiki/EAA_AirVenture_Oshkosh), the [Rolex 24 at Daytona](https://en.wikipedia.org/wiki/24_Hours_of_Daytona) and the [Albuquerque International Balloon Fiesta](https://en.wikipedia.org/wiki/Albuquerque_International_Balloon_Fiesta).[^photos]

## Software and hardware

### Pebble

Cobre began developing for the Pebble platform in February 2025 with [Blotch](/projects/blotch/), a watchface written in [C](https://en.wikipedia.org/wiki/C_(programming_language)) after a member of the [Rebble](https://en.wikipedia.org/wiki/Rebble) community asked for a replacement for the *Marked 2* watchface, whose settings page had gone offline.[^blotch] It was followed in March 2026 by [Big Date](/projects/big-date/), a utility app that displays the date in large text and is intended to be assigned to a Quick Launch button.[^bigdate] Both support the Pebble Time 2 and Pebble Round 2.

### 3D printing

Since April 2025, Cobre has worked on [Trinity](/projects/trinity/), a conversion of a [Creality](https://en.wikipedia.org/wiki/Creality) Ender 3 Pro into a CoreXY printer based on JackMiller's Trinity V1 design, running [Klipper](https://en.wikipedia.org/wiki/Klipper_(firmware)) firmware.[^trinity]

### Motorsport

In October 2026 Cobre released two racing-related web applications. [TelemetryDash](/projects/telemetrydash/) is a live statistics dashboard for [NASCAR](https://en.wikipedia.org/wiki/NASCAR) national series races, and [Karting Hub](/projects/karting-hub/) turns timing exports from endurance kart races into shareable per-driver statistics.[^github]

### Hardware

Cobre's most recent project, the [ESP32 HUD](/projects/esp32-hud/) (November 2026), is a small round desk display driven by an [ESP32](https://en.wikipedia.org/wiki/ESP32)-S3 microcontroller, which shows frames rendered by a companion macOS menu bar app.[^hud]

## Notable Projects

<div class="table-scroll">
<table class="wikitable">
  <caption>Projects by Cobre</caption>
  <thead>
    <tr><th scope="col">Title</th><th scope="col">Year</th><th scope="col">Description</th></tr>
  </thead>
  <tbody>
    {%- for project in collections.projects reversed -%}
    <tr><td><i><a href="{{ project.url }}">{{ project.data.title }}</a></i></td><td>{{ project.data.dateLabel }}</td><td>{{ project.data.summary }}</td></tr>
    {%- endfor -%}
    <tr><td><i><a href="/photography/">cobre.photos</a></i></td><td>2024–present</td><td>Cobre's photography portfolio</td></tr>
  </tbody>
</table>
</div>

## External links

- [Official website](https://cobre.dev/)
- [GitHub](https://github.com/cobredev)
- [Twitter](https://twitter.com/cobredev)
- [Email](mailto:cobre@cobre.dev)
- [Photography Portfolio](https://cobre.photos/)
- [Instagram](https://www.instagram.com/cobre.photos/)

## See also

- [Pebble (watch)](https://en.wikipedia.org/wiki/Pebble_(watch))
- [Rebble](https://en.wikipedia.org/wiki/Rebble)
- [Klipper (firmware)](https://en.wikipedia.org/wiki/Klipper_(firmware))

## References

{% references %}

[^site]: {% citeweb "https://cobre.dev/" "Cobre" "cobre.dev" %}
[^github]: {% citeweb "https://github.com/cobredev" "CobreDev" "GitHub" %}
[^photos]: {% citeweb "https://cobre.photos/" "cobre.photos" "cobre.photos" %}
[^blotch]: {% citeweb "https://apps.rebble.io/en_US/application/67ae29f70554c60009de76df" "Blotch" "Rebble App Store" "February 2025" %}
[^bigdate]: {% citeweb "https://apps.rebble.io/en_US/application/69cbf53974b3f700092fd631" "Big Date" "Rebble App Store" "March 2026" %}
[^trinity]: {% citeweb "https://github.com/CobreDev/Trinity" "CobreDev/Trinity" "GitHub" %}
[^hud]: {% citeweb "https://github.com/CobreDev/esp32-hud" "CobreDev/esp32-hud" "GitHub" "November 2026" %}
