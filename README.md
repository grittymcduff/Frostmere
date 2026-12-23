# Cloudflare Worker for pixellabarcade.com games

`worker.js` is the code of the `pixellab-games` Worker. It serves the games at dino., frostmere. and trivia.pixellabarcade.com from their GitHub Pages sites and receives saves carried over from the old github.io addresses (`/__move`). Paste it into the Worker in the Cloudflare dashboard to update it.

## Landing page

`landing/` holds the pixellabarcade.com page and its screenshots. The `pixellabarcade-home` Worker (`home-worker.js`) reads them straight from this branch, so pushing a change here updates the live page within about five minutes. No dashboard paste needed.

## Rainfall

The home Worker streams the standalone Rainfall build at https://pixellabarcade.com/games/rainfall. Publishing Rainfall-Resonance.html on the rainfall repository's GitHub Pages site updates the game after caches expire. Keep the filename stable. Changes to home-worker.js require deployment to pixellabarcade-home.
