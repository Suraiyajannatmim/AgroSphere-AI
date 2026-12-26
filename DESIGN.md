---
name: AgroSphere
colors:
  ink: "#1d291b"
  sky: "#def0f7"
  canvas: "#f6f8f2"
  paper: "#ffffff"
  primary: "#365126"
  lime: "#dced91"
  border: "#d9e0d5"
  field-border: "#758372"
rounded:
  control: 11px
  panel: 13px
  panorama: 18px
---

# AgroSphere

## Overview

The home and account pages take their visual direction from Taqwah's [agriculture animation](https://dribbble.com/shots/26895615-AI-Agriculture-Farming-Website-Animation-by-Taqwah). A panoramic Bangladesh field scene gives the app its own setting. The working pages use the same quiet surface and strong olive controls.

## Colors

Use open blue sky behind the home headline, olive for interactive elements and lime on the crop-camera action. Forms use opaque surfaces, readable text and a strong field boundary. The browser remembers the selected appearance across pages and reloads.

The desktop navigation uses blue slate with cool white text, a mint focus ring and an outlined teal selection. Its scrollbar follows the same palette.

## Typography

Epilogue and Noto Sans Bengali are self-hosted alongside their licenses. The home and welcome headlines use a larger scale with short, localized copy. Input labels use sentence case. Lucide supplies interface icons.

## Layout

The Field Desk home places the current plot above a landscape with three interactive lenses: crop care, soil and water, and harvest and selling. The inspector changes its evidence and links with the selected lens. The landscape is an illustration, explicitly not satellite data. Below it, a recorded crop-stage journey, actual open actions and weather sit above a searchable, filterable tool directory. More exposes lower-frequency tools. The signup portrait sits in the desktop rail and mobile More menu. On account access, the form stays easy to reach on a phone.

## Components

Sign-in uses a split layout. Signup opens in a centered, scrollable dialog with one address and inline warnings. Sample weather and selling prices carry their source link. The phone dock and desktop rail keep the same primary destinations.

## Motion

The panorama settles in once on entry. The account headline can enter in phrases. Reduced motion shows the complete scene and copy immediately.

## Dashboard landscape

Built-in ImageGen created the landscape, which was converted to `apps/web/public/bangladesh-fieldscape.webp`. The adjacent provenance file contains the exact generation prompt.

> Generate a single premium photorealistic panoramic editorial landscape for a modern farm app in Bangladesh. Original scene, no graphic design or mockup. Distant Bangladeshi delta farmland just after dawn, from a moderately elevated look across the silty edge of a broad quiet river. The upper 52 percent is open airy pale powder-blue sky with fine pale clouds, gently fading to warm white at the horizon. Below the sky is a rich sea of chartreuse and deep organic green rice and vegetable plots, neat curves of planted rows, thin winding levees, banana trees, a few distant tin-roof homesteads nestled along the river at right, a delicate bluish atmospheric haze at the horizon. Tiny distant grower in muted amber in the rows in the lower right half, naturally placed and barely visible. Beautiful genuine wet-soil and leaf textures, natural perspective, restrained color grading, composition strong as an ultra-wide panoramic app header as well as a narrow tall crop at center-left. Keep the sky low in visual noise with enough tonal separation for dark overlaid typography near the top center. Full bleed image with no borders, graphics, grid, text, letters, balloons, fake labels or controls. Landscape 3:2 with all important elements within the central horizontal band.

## Account cover

The sign-in cover uses `apps/web/public/account-harvest-cover.webp`, a portrait of a Bangladeshi farmer harvesting tomatoes, created with built-in ImageGen. The desktop crop includes the basket and the mobile crop keeps the farmer’s face beside the headline. The adjacent provenance file records the exact generation prompt.
