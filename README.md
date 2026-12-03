# What was everyone playing?

Explore which consoles and games led sales in North America, Europe, and Japan from 1980 through 2016. Scroll to move through release years or select a game to compare its regional sales.

[View the interactive visualization](https://hitarthss.github.io/what-was-everyone-playing/)

This DSC 106 final project builds on the team's [original video game sales dashboard](https://github.com/armando2006vz/Video-Game-Sales-Final-Project).

The [chapter-based edition](https://hitarthss.github.io/what-was-everyone-playing/console-wars-press-start.html) draws on Ashwin Kannan’s [Press Start Sales](https://ashwinkannan100.github.io/press-start-sales/) for the release atlas and market lab. It also works when opened from a local checkout. After updating `data/vgsales.csv`, run `node data/bundle-local-sales.mjs` to refresh the local data bundle.

## Data and methods

- The [Video Game Sales dataset](https://www.kaggle.com/datasets/gregorut/videogamesales) has 16,323 dated game-platform records from 1980 to 2016. The charts group estimated lifetime sales by release year. Early coverage is sparse, and recent releases had less time to accumulate sales.
- The timeline follows platforms that led worldwide sales in at least one year. The regional diagram connects each market’s leading platform to the bestselling game on that platform. Line widths are fixed.
- The regional chapter covers every release year from 1980 to 2016. The diagram only shows winners where the dataset records regional sales, and the 1996–2004 summary compares games on the shared leading console. The worldwide comparison tracks the year’s worldwide and Japanese bestsellers, combining versions with identical titles and release years across platforms. The 1996–2016 record uses the same aggregation. Tied sales share a rank. Worldwide totals include markets beyond North America, Europe and Japan.
- The audience bars use unrounded shares of the three-market total. The displayed copies per 100 are rounded together. The atlas shows the eight platforms with the most worldwide sales for 1980–2016 releases, and the yearly top four can include any platform.
- The genre comparison divides a genre’s sales by all recorded sales for the same market and release period. Worldwide genre shares use the worldwide sales column. The market lab blends the regional shares using hypothetical weights.
