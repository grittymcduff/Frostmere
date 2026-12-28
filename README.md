# Cloudflare Worker for pixellabarcade.com games

`worker.js` is the code of the `pixellab-games` Worker. It serves the games at dino., frostmere. and trivia.pixellabarcade.com from their GitHub Pages sites and receives saves carried over from the old github.io addresses (`/__move`). Paste it into the Worker in the Cloudflare dashboard to update it.

## Landing page

`landing/` holds the pixellabarcade.com page and its screenshots. The `pixellabarcade-home` Worker (`home-worker.js`) reads them straight from this branch, so pushing a change here updates the live page within about five minutes. No dashboard paste needed.

## Rainfall

The home Worker streams the standalone Rainfall build at https://pixellabarcade.com/games/rainfall. Publishing Rainfall-Resonance.html on the rainfall repository's GitHub Pages site updates the game after caches expire. Keep the filename stable. Changes to home-worker.js require deployment to pixellabarcade-home.

## Crownwatch

[Crownwatch](https://pixellabarcade.com/games/crownwatch/) and its cover use a dedicated Cloudflare Workers Static Assets deployment named `pixellab-crownwatch`. Its routes for `/games/crownwatch*` and `/img/crownwatch.jpg*` take precedence over the home Worker. The Games card still lives in `landing/index.html`.

To update the game or the cover, follow the deployment instructions in the Crownwatch repository. The copies in this branch are snapshots of the first arcade release. Keep the card URL stable for returning players.

Rainfall's app manifest, install icons and service worker are served from its Pages pwa/ folder. The service worker handles only the Rainfall game URLs. Keep the game and its app files together when publishing a build. The online prototype runs only on loopback and has no production route.

## Visitor counts

Every page under pixellabarcade.com reports to grittymcduff.goatcounter.com. Each game's `index.html` in `landing/games/` sets its own path and loads GoatCounter right after the `<title>`. Keep that snippet when replacing a game's `index.html`, and add one (with a new path) for each new game.
