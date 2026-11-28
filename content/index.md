---
title: Jane Doe
summary: Example photographer and web developer
hatnote: "This article is about the example Wikiportfolio owner. For the placeholder name, see [John Doe](https://en.wikipedia.org/wiki/John_Doe)."
infobox:
  image: /assets/img/portrait.svg
  caption: Replace this with your own photo
  imageWidth: 180
  rows:
    - ["Born", "Somewhere, Earth"]
    - ["Occupations", "Photographer, web developer"]
    - ["Years active", "2020–present"]
    - ["Known for", "[Example App](/projects/example-app/), [Weather Station](/projects/weather-station/)"]
    - ["Links"]
    - ["Website", "[example.com](https://example.com)"]
    - ["GitHub", "[@janedoe](https://github.com/)"]
categories:
  - Photographers
  - Web developers
  - Living people
---

**Jane Doe** is a fictional photographer and web developer used as the example owner of a [Wikiportfolio](https://github.com/cobredev/wikiportfolio) site.[^about] Doe's work includes mobile apps, home-built electronics and landscape photography.{% cn %}

Everything on this page lives in `content/index.md`. Replace it with your own story, keep the parts you like, and delete the rest.

## Career

### Software

Doe's best-known software project is [Example App](/projects/example-app/), a small to-do list app released in 2024.[^repo] It was followed by a series of experiments with home automation.

### Hardware

In 2025 Doe built a [Weather Station](/projects/weather-station/) from an ESP32 board and a handful of sensors.[^repo]

## Projects

| Title | Year | Description |
|---|---|---|
{%- for project in collections.projects reversed %}
| *[{{ project.data.title }}]({{ project.url }})* | {{ project.date | date: "%Y", "UTC" }} | {{ project.data.summary }} |
{%- endfor %}

## External links

- [Official website](https://example.com)
- [GitHub](https://github.com/cobredev/wikiportfolio)

## References

{% references %}

[^about]: {% citeweb "https://example.com/about" "About Jane" "example.com" "2025" %}
[^repo]: {% citeweb "https://github.com/" "janedoe" "GitHub" %}
