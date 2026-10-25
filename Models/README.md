# Slime Rally kart

`slime-rally-kart.glb` is a true low-poly 3D kart, with a beveled body, sloping
nose, cockpit, raised rear wing, engine, twin exhaust and four separate wheels.
The wheels are separate named nodes for editing and animation. The GLB uses
Y-up coordinates and a root scale of 0.025 meters per racing-world unit.

The game creates the same mesh in each player's color from `public/rallyKart.js`.
It projects actual 3D faces through the existing low camera. Driving and
collisions remain in the existing 2D simulation. The slime driver and accessories
are the existing separate sprites; they are not baked into the GLB. Runtime
nitro flames are also omitted from the editable vehicle asset.

Regenerate after changing the geometry:

```sh
node scripts/export-rally-kart.mjs
```
