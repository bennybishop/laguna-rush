# Laguna Rush — texture wishlist

Shared art direction: painted, lightly photographic textures with deliberate PS1/PS2-style compression, strong contrast, and details that remain readable at speed. Avoid real brand names and use `NearestFilter` in Three.js.

## Batch 1 — integrated

The six textures in the original `venice-ps1-textures.zip` are integrated under `public/assets/textures/architecture-v1/`: a plaster atlas, light and damp brick, Istrian stone, a marble atlas, and waterline grime. The game combines these materials with procedural retro windows and keeps a fallback material while textures load.

## Modular facades

| Suggested file | Size | Type | Content |
|---|---:|---|---|
| `plaster-venice-atlas.png` | 512×512 | Opaque atlas | Cream, ochre, terracotta, faded pink, sage green, and blue-grey plaster; eight stained and cracked variants. |
| `brick-old-red.png` | 256×256 | Seamless | Irregular red brick, pale mortar, and a few darker bricks. |
| `brick-dark-damp.png` | 256×256 | Seamless | Damp dark-brown brick for water-level floors. |
| `istrian-stone-blocks.png` | 256×256 | Seamless | Pale limestone for quays, bridges, and foundations. |
| `marble-palazzo-atlas.png` | 512×512 | Opaque atlas | White and pink marble, painted columns, geometric panels, and arches. |
| `waterline-grime.png` | 512×128 | Alpha decal | Salt, algae, damp staining, and tide marks for building bases. |

## Windows, doors, and architecture

| Suggested file | Size | Type | Content |
|---|---:|---|---|
| `windows-venetian-atlas.png` | 512×512 | Alpha atlas | Simple and Gothic windows, dark and illuminated, sixteen variants. |
| `shutters-atlas.png` | 512×256 | Alpha atlas | Green, blue, brown, and red shutters; open, closed, and broken. |
| `doors-and-arches-atlas.png` | 512×512 | Opaque atlas | Wooden doors, water doors, porches, arches, and palazzo entrances. |
| `balconies-iron-alpha.png` | 512×256 | Alpha decal | Black iron balconies, rails, guards, and small grilles. |
| `awnings-shops-atlas.png` | 512×256 | Alpha atlas | Unbranded striped awnings for markets, cafés, and fishmongers. |
| `laundry-and-flags-alpha.png` | 512×512 | Alpha atlas | Hanging laundry, fictional Venetian flags, ropes, and fabric. |

## Roofs, bridges, and docks

| Suggested file | Size | Type | Content |
|---|---:|---|---|
| `roof-terracotta.png` | 256×256 | Seamless | Orange-brown canal tiles, light moss, and firing variations. |
| `roof-copper-patina.png` | 256×256 | Seamless | Green patinated copper for domes and bell towers. |
| `bridge-worn-stone.png` | 256×256 | Seamless | Worn pale stone, polished steps, mortar, and grime. |
| `dock-wood-planks.png` | 256×256 | Seamless | Wet planks, nails, dark edges, and split wood. |
| `mooring-poles-atlas.png` | 256×256 | Opaque atlas | Red, blue, green, and black-and-white stripes on worn wood. |
| `rope-and-chain-alpha.png` | 256×256 | Alpha decal | Ropes, knots, chains, and mooring rings. |

## Boats

| Suggested file | Size | Type | Content |
|---|---:|---|---|
| `boat-mahogany-varnished.png` | 256×256 | Seamless | Varnished mahogany with painted highlights, seams, and scratches. |
| `boat-painted-hulls-atlas.png` | 512×512 | Opaque atlas | Cream, red, turquoise, yellow, and blue hulls with edge wear. |
| `gondola-black-lacquer.png` | 256×256 | Seamless | Black lacquer, painted blue reflections, and red ornaments. |
| `boat-seats-leather.png` | 256×256 | Opaque atlas | Cream, brown, and red leather with broad PS2-style stitching. |
| `boat-metal-and-rubber.png` | 256×256 | Opaque atlas | Chrome, brass, rubber bumpers, engine grilles, and propellers. |
| `boat-decals-fictional.png` | 512×256 | Alpha decal | Numbers, flags, racing stripes, and fictional names without real brands. |
| `windshield-retro.png` | 128×128 | Transparent | Blue-green glass with one painted reflection and light grime. |
| `wake-foam-atlas.png` | 256×256 | Alpha atlas | Foam, drift jets, splashes, and wake shapes. |

## Ground, water, and atmosphere

| Suggested file | Size | Type | Content |
|---|---:|---|---|
| `paving-venice.png` | 256×256 | Seamless | Worn quay paving in grey and beige variations. |
| `water-caustics-pixel.png` | 256×256 | Seamless | Two- or three-frame animated caustics for the existing water. |
| `posters-and-street-signs.png` | 512×512 | Alpha decal | Fictional posters, street plaques, numbers, and dock signs. |
| `night-windows-emissive.png` | 512×512 | Emissive atlas | Yellow-orange windows and signs for a future night mode. |

## Production order

1. Venetian windows, terracotta roofs, and additional facade variation.
2. Dock planks, worn bridge stone, mooring poles, and waterline grime.
3. Mahogany, painted hulls, leather seats, and wake foam.
4. Decals, laundry, posters, night lighting, and extra variations.

Seamless textures should be cleaned to remove visible seams. Windows, doors, signs, and boat parts should be delivered as atlases to keep material count low and preserve mobile performance.

