> Bản ghi ý tưởng do Codex (skill imagegen) tạo ngày 2026-12-11. 11 ảnh PNG gốc không lưu trong git (12 MB). Dự án chỉ dùng ý tưởng, đã vẽ lại thành SVG riêng trong `packages/ui`.

﻿# Shoptify design concepts

These raster studies explore a visual identity for a multi-store commerce platform serving small businesses in Vietnam. The SVG notes describe how to redraw each study for the web. Use the specified hex values when rebuilding the art.

## Logo

Each proof shows a full mark and wordmark in black on white and white on the intended dark sidebar. For all four, redraw the mark on a dedicated 16 × 16 favicon viewBox and snap the decisive edges and gaps to the pixel grid. Use solid #000000 on #FFFFFF and #FFFFFF on #1A1A1A. Set “Shoptify” in a neutral semibold sans, tune its spacing against the mark, and outline the lettering for the final lockup.

| Concept | Idea and SVG construction |
| --- | --- |
| [Offset corner](logo-offset-corner.png) | Offset bracket shapes create a stepped opening. Draw two closed polygon paths and give the gap at least two pixels at favicon size. |
| [Folded tile](logo-folded-tile.png) | A clipped tile with a broad diagonal cut makes a compact mark. Draw the main tile and the separated lower corner as two closed paths with a broad diagonal gap. |
| [Split arch](logo-split-arch.png) | **Recommended.** The low steps, rounded crown and open doorway form a readable silhouette and give the auth artwork a shape to echo. Draw it as one filled path with horizontal and vertical steps and Bézier curves for the arch. Keep the opening at least three pixels wide at favicon size. |
| [Stepped blocks](logo-stepped-blocks.png) | Staggered geometric pieces evoke multiple stores in one workspace. Use three filled rectangles and widen the gaps to two pixels on the favicon grid. |

## Empty states

**Recommended as a set.** A tray, carton and tag give each screen a distinct silhouette. Use a shared square viewBox with centered subjects and equal visual weight. Use #FFFFFF, #F1F1F1 and #E3E3E3 fills, rounded #616161 strokes, and small #008060 and #005BD3 accents. Keep the status copy in the page UI.

| Concept | SVG construction |
| --- | --- |
| [No orders yet](empty-no-orders.png) | Build the open tray from rounded paths and overlap it with a blank receipt drawn as a single path with a scalloped lower edge. Use a capsule and small circle for the accents. |
| [No products yet](empty-no-products.png) | Use closed polygons for the carton faces and broad flaps. Give the empty interior a slightly deeper gray and round the stroke joins. |
| [No discounts yet](empty-no-discounts.png) | Use a rounded path for the tag body, a circle or knockout for the eyelet, and an open rounded stroke for the loop. |

## Product-photo placeholders

All three use a square viewBox, #F1F1F1 background, and soft gray details. Keep the motif near the center and about one fifth of the tile's width so adjacent product photos lead the grid.

| Concept | Idea and SVG construction |
| --- | --- |
| [Soft frame](placeholder-soft-frame.png) | **Recommended.** The sparse frame and dot suggest a missing image across categories. Use a rounded rectangle with a #DADADA stroke and one #DADADA circle. |
| [Overlapping tiles](placeholder-overlapping-tiles.png) | Two quiet layers suggest an image stack. Draw two offset rounded rectangles filled with #E3E3E3 and #DADADA. |
| [Corner guides](placeholder-corner-guides.png) | An open frame leaves the center empty. Use four short, rounded L-shaped paths with a #DADADA stroke. |

## Auth side art

[Storefront panels](auth-storefront-panels.png) is the recommended auth direction. The large arch echoes the split-arch mark, and the overlapping panels evoke several storefronts while leaving the form visually dominant. Use a portrait viewBox, a #F1F1F1 backdrop, a filled #E3E3E3 arch path, offset #FFFFFF and #E3E3E3 rounded rectangles, a scalloped #008060 awning and capsule, and a #005BD3 door path. Preserve the outer negative space when cropping.

## Palette review

Normal text targets 4.5:1. Input outlines that identify a control target 3:1 against adjacent surfaces. The ratios below use the specified sRGB hex values. [WCAG 2.2 text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) · [WCAG 2.2 non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)

- Keep `bg` #F1F1F1, `surface` #FFFFFF, `text` #303030, `muted` #616161 and `accent` #005BD3. On white and gray respectively, text reaches 13.20:1 and 11.69:1, muted reaches 6.19:1 and 5.48:1, and blue reaches 6.11:1 and 5.41:1. Use `primary-text` #FFFFFF on `primary` #303030 (13.20:1).
- Reserve `border` #E3E3E3 for decorative dividers (1.28:1 on white and 1.14:1 on gray). Add `input-border` #898989 (3.50:1 on white and 3.10:1 on gray) and `focus-ring` #005BD3.
- Current success #008060 and danger #D72C0D each reach about 4.93:1 on white and 4.37:1 on gray. Current warning #B98900 reaches 3.16:1 on white and 2.80:1 on gray. Keep those hues as decorative accents and use the semantic text tokens below for labels and messages.
- On the #1A1A1A sidebar, the current accent reaches 2.85:1 and muted text reaches 2.81:1. Use the dark tokens for text, controls and state indicators on dark surfaces.

| Role | Light tokens | Text on tint |
| --- | --- | --- |
| Info | `info-text` #004AAB, `info-bg` #E8F1FF | 7.19:1 |
| Success | `success-text` #006B50, `success-bg` #E5F5EF | 5.79:1 |
| Warning | `warning-text` #765200, `warning-bg` #FFF4D6 | 6.44:1 |
| Critical | `critical-text` #A5240E, `critical-bg` #FDECE8 | 6.42:1 |

The light semantic text colors also meet 4.5:1 on white and page gray. Pair status color with a readable label or a recognizable icon.

| Role | Dark tokens | Checked contrast |
| --- | --- | --- |
| Canvas and cards | `dark-bg` #1A1A1A, `dark-surface` #252525 | Text and controls below were checked against the lighter card surface. |
| Body and secondary text | `dark-text` #F5F5F5, `dark-muted` #BDBDBD | 14.06:1 and 8.16:1 on cards |
| Accent and focus | `dark-accent` and `dark-focus-ring` #86B7FF | 7.47:1 on cards |
| Input outline | `dark-input-border` #828282 | 3.99:1 on cards |
| Primary button | `dark-primary` #E6E6E6, `dark-primary-text` #1A1A1A | 13.94:1 for the label |
| Info | `dark-info-text` #86B7FF, `dark-info-bg` #182D49 | 6.77:1 on tint |
| Success | `dark-success-text` #70D8B1, `dark-success-bg` #16332A | 7.88:1 on tint |
| Warning | `dark-warning-text` #FFD174, `dark-warning-bg` #392D15 | 9.37:1 on tint |
| Critical | `dark-critical-text` #FF9B8A, `dark-critical-bg` #3E2420 | 6.97:1 on tint |

## Generation prompts

Built-in ImageGen was used for the raster studies. The prompts below are grouped by output filename.

### logo-offset-corner.png

Original concept for Shoptify, a multi-store commerce platform for small businesses in Vietnam. Invent original geometry. Avoid Shopify, shopping bag logos, all existing brand marks, people, characters, watermarks, labels and decorative text. Square plain two-row identity proof. Top half pure white with large pure black symbol and wordmark inline. Bottom half solid exact #1A1A1A with identical shapes reversed in pure white. The only text, perfectly spelled, is Shoptify, once per row, in a modern neutral sans serif, capital S and lowercase rest. Generous margins. Mark must be independently clear at 16 pixels: broad forms and broad gaps, no fine details, no gradients or shadows. Geometry: a single compact symbol formed by two offset chunky diagonal-cut brackets whose negative gap is a stepped corner

### logo-folded-tile.png

Original concept for Shoptify, a multi-store commerce platform for small businesses in Vietnam. Invent original geometry. Avoid Shopify, shopping bag logos, all existing brand marks, people, characters, watermarks, labels and decorative text. Square plain two-row identity proof. Top half pure white with large pure black symbol and wordmark inline. Bottom half solid exact #1A1A1A with identical shapes reversed in pure white. The only text, perfectly spelled, is Shoptify, once per row, in a modern neutral sans serif, capital S and lowercase rest. Generous margins. Mark must be independently clear at 16 pixels: broad forms and broad gaps, no fine details, no gradients or shadows. Geometry: a single bold square silhouette with one clipped corner and one broad diagonal negative-space cut entering from an edge, like a folded tile

### logo-split-arch.png

Original concept for Shoptify, a multi-store commerce platform for small businesses in Vietnam. Invent original geometry. Avoid Shopify, shopping bag logos, all existing brand marks, people, characters, watermarks, labels and decorative text. Square plain two-row identity proof. Top half pure white with large pure black symbol and wordmark inline. Bottom half solid exact #1A1A1A with identical shapes reversed in pure white. The only text, perfectly spelled, is Shoptify, once per row, in a modern neutral sans serif, capital S and lowercase rest. Generous margins. Mark must be independently clear at 16 pixels: broad forms and broad gaps, no fine details, no gradients or shadows. Geometry: a squat asymmetrical solid arch silhouette with a flat base, one broad open vertical slit offset to the right, and one stepped shoulder

### logo-stepped-blocks.png

Original concept for Shoptify, a multi-store commerce platform for small businesses in Vietnam. Invent original geometry. Avoid Shopify, shopping bag logos, all existing brand marks, people, characters, watermarks, labels and decorative text. Square plain two-row identity proof. Top half pure white with large pure black symbol and wordmark inline. Bottom half solid exact #1A1A1A with identical shapes reversed in pure white. The only text, perfectly spelled, is Shoptify, once per row, in a modern neutral sans serif, capital S and lowercase rest. Generous margins. Mark must be independently clear at 16 pixels: broad forms and broad gaps, no fine details, no gradients or shadows. Geometry: three chunky solid rectangular blocks separated by a clear orthogonal gap, staggered in a compact asymmetrical 2 by 2 composition

### empty-no-orders.png

Original concept for Shoptify, a multi-store commerce platform for small businesses in Vietnam. Invent original geometry. Avoid Shopify, shopping bag logos, all existing brand marks, people, characters, watermarks, labels and decorative text. Square flat vector-style empty-state illustration. Exact plain white background. Centered simple subject fills about 45% of canvas. Common set style: straight-on lightly flattened geometric shapes, softly rounded corners, pale #E3E3E3 and #F1F1F1 fills, medium #616161 thin rounded outlines, single small #008060 teal-green area and #005BD3 blue dot. No gradients, shadows, textures, extra decoration, typography, symbols or lettering. Subject: a shallow open-top order inbox tray with a single blank receipt hovering over it, teal horizontal grounding capsule and one small blue dot

### empty-no-products.png

Original concept for Shoptify, a multi-store commerce platform for small businesses in Vietnam. Invent original geometry. Avoid Shopify, shopping bag logos, all existing brand marks, people, characters, watermarks, labels and decorative text. Square flat vector-style empty-state illustration. Exact plain white background. Centered simple subject fills about 45% of canvas. Common set style: straight-on lightly flattened geometric shapes, softly rounded corners, pale #E3E3E3 and #F1F1F1 fills, medium #616161 thin rounded outlines, single small #008060 teal-green area and #005BD3 blue dot. No gradients, shadows, textures, extra decoration, typography, symbols or lettering. Subject: a simple open inventory carton with two broad folded flaps and an empty interior, teal horizontal grounding capsule and one small blue dot

### empty-no-discounts.png

Original concept for Shoptify, a multi-store commerce platform for small businesses in Vietnam. Invent original geometry. Avoid Shopify, shopping bag logos, all existing brand marks, people, characters, watermarks, labels and decorative text. Square flat vector-style empty-state illustration. Exact plain white background. Centered simple subject fills about 45% of canvas. Common set style: straight-on lightly flattened geometric shapes, softly rounded corners, pale #E3E3E3 and #F1F1F1 fills, medium #616161 thin rounded outlines, single small #008060 teal-green area and #005BD3 blue dot. No gradients, shadows, textures, extra decoration, typography, symbols or lettering. Subject: a single blank rounded price tag with one hole and a simple loop, teal horizontal grounding capsule and one small blue dot

### placeholder-soft-frame.png

Original concept for Shoptify, a multi-store commerce platform for small businesses in Vietnam. Invent original geometry. Avoid Shopify, shopping bag logos, all existing brand marks, people, characters, watermarks, labels and decorative text. Square quiet product image fallback tile. Flat uniform #F1F1F1 background, extremely low contrast soft gray #DADADA and #E3E3E3 details, precisely centered with visual occupying only 20% of square. No shadows, gradients, texture, text or recognizable merchandise. Motif: a small thin rounded-square outline with a single tiny circular dot inside near its top right, like an abstract blank image frame

### placeholder-overlapping-tiles.png

Original concept for Shoptify, a multi-store commerce platform for small businesses in Vietnam. Invent original geometry. Avoid Shopify, shopping bag logos, all existing brand marks, people, characters, watermarks, labels and decorative text. Square quiet product image fallback tile. Flat uniform #F1F1F1 background, extremely low contrast soft gray #DADADA and #E3E3E3 details, precisely centered with visual occupying only 20% of square. No shadows, gradients, texture, text or recognizable merchandise. Motif: two small overlapping pale-gray filled rounded squares, offset diagonally, one slightly darker than the other

### placeholder-corner-guides.png

Original concept for Shoptify, a multi-store commerce platform for small businesses in Vietnam. Invent original geometry. Avoid Shopify, shopping bag logos, all existing brand marks, people, characters, watermarks, labels and decorative text. Square quiet product image fallback tile. Flat uniform #F1F1F1 background, extremely low contrast soft gray #DADADA and #E3E3E3 details, precisely centered with visual occupying only 20% of square. No shadows, gradients, texture, text or recognizable merchandise. Motif: four fine rounded L-shaped crop corners arranged around an empty center

### auth-storefront-panels.png

Original concept for Shoptify, a multi-store commerce platform for small businesses in Vietnam. Invent original geometry. Avoid Shopify, shopping bag logos, all existing brand marks, people, characters, watermarks, labels and decorative text. Portrait 4:5 quiet artwork alongside a login form, only the artwork, no interface. Flat vector-like filled geometry, large clean negative space, #F1F1F1 backdrop, #FFFFFF and #E3E3E3 panels, restrained #008060 and #005BD3 accents. No gradients, noise, shadows, lettering or people. Composition: one central abstract storefront assembled from a tall rounded rectangle, two offset tile-like panels, a small teal horizontal capsule and one blue vertical inset, with a large pale-gray arch behind them
