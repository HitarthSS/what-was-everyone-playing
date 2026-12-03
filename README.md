# What was everyone playing?

Explore how worldwide bestsellers ranked in North America, Europe, and Japan. Choose any release year from 1980 through 2016 or look up a game to compare its regional sales.

[View the interactive visualization](https://hitarthss.github.io/what-was-everyone-playing/console-wars-press-start.html)

This DSC 106 final project builds on the team's [original video game sales dashboard](https://github.com/armando2006vz/Video-Game-Sales-Final-Project).

The market lab draws on Ashwin Kannan’s [Press Start Sales](https://ashwinkannan100.github.io/press-start-sales/). The visualization also works when opened from a local checkout. After updating `data/vgsales.csv`, run `node data/bundle-local-sales.mjs` to refresh the local data bundle.

## Data and methods

- The [Video Game Sales dataset](https://www.kaggle.com/datasets/gregorut/videogamesales) has 16,323 dated game-platform records from 1980 to 2016. The charts group estimated lifetime sales by release year. Early coverage is sparse, and recent releases had less time to accumulate sales.
- Each point in the opening chart shows the worldwide sales of one release year’s bestselling title. The ranking alongside it shows the top five games from the selected year on a common scale.
- The scorecard and 1996–2016 agreement grid compare the worldwide bestseller with local leaders. Versions with identical titles and release years are combined across platforms. Tied sales share a rank. Worldwide totals include markets beyond North America, Europe and Japan.
- The audience chart and guessing game show sales across the three named markets. Copies per 100 are rounded together to sum to 100. The lab weights each game’s share of its release-year sales within each selected market. The weights describe a hypothetical audience.
