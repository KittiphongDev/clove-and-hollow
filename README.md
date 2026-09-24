# Clove & Hollow

A cozy 3D point-and-click garlic farming game built with three.js. No build step: plain HTML, CSS and scripts.

Open `index.html` in a browser to play. Plant, water and harvest garlic, sell at the market stall, crack bulbs into seed cloves in the barn, and protect the farm from wildfires, hailstorms and tornadoes.

## Files

- `index.html`: the page layout (HUD, toolbars, panels). It loads everything below.
- `style.css`: all the styles.
- `js/`: the game, as plain scripts loaded **in this order**. They share one global scope, so later files can use anything earlier files declare.
  1. `state.js`: game state, save/load, weather data, icons, sound
  2. `world.js`: three.js setup, camera, the see-through circle, building the island
  3. `garlic.js`: seasons, plant health, garlic models, small effects
  4. `ui.js`: HUD and panels
  5. `farm.js`: farm actions and the bed close-up
  6. `critters.js`: rare critters, terrarium, butterfly house
  7. `progress.js`: levels, orders, buildings, well, calendar, admin tools
  8. `weather.js`: wind effects, sleep, wild weather
  9. `main.js`: input and the render loop (starts the game, so it stays last)

Code that runs while a file loads can only use names from the same or earlier files. Functions called later, from clicks or the render loop, can use anything. `node tools/check-order.js` flags load-time uses of names from later files.
