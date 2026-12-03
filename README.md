# Press Start · The Geography of a Hit

Explore how a worldwide hit can find different audiences in North America, Europe, Japan, and other markets. Made by Armando Vasquez, Hitarth Shukla, and Ashwin Kannan for DSC 106.

[Open the merged visualization](https://hitarthss.github.io/what-was-everyone-playing/console-wars-press-start.html)

This edition adapts the story and interactive charts from [Ashwin Kannan’s Press Start Motion](https://github.com/ashwinkannan100/press-start-motion/tree/3a1b1d4). Scrub release years, scroll through the two-game comparison, or select a market to highlight its matches in the 21-year agreement grid. The earlier [Console Wars edition](https://hitarthss.github.io/what-was-everyone-playing/console-wars.html) is also available.

[Worldwide Bestsellers](https://hitarthss.github.io/what-was-everyone-playing/editions/worldwide-bestsellers/#history) preserves the game-focused edition with a dot plot of each release year’s worldwide #1.

## Run locally

Open console-wars-press-start.html directly, or serve the checkout with a local static web server. If data/vgsales.csv changes, run node data/bundle-local-sales.mjs to refresh the file-preview bundle.

## Data and methods

- The [Video Game Sales dataset](https://www.kaggle.com/datasets/gregorut/videogamesales) records estimated lifetime sales. The timeline groups sales by a game’s release year.
- The Wii Sports and Pokémon head-to-head compares individual platform releases. The release-year scorecards and agreement grid combine versions with identical titles and release years. Tied sales share a rank. The agreement grid checks North America, Europe, and Japan for 1996–2016 releases.
- The Market Lab blends genre shares in two selected markets using hypothetical weights. The game quiz reports the sales mix across the four geographic groups recorded in the dataset.
