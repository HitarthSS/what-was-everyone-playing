# Console Wars

Does a worldwide hit mean we all liked the same thing? Compare the games people bought in North America, Europe, and Japan. Made by Armando Vasquez, Hitarth Shukla, and Ashwin Kannan for DSC 106.

[Open Console Wars](https://hitarthss.github.io/what-was-everyone-playing/console-wars.html)

Follow Black Ops II and Animal Crossing across markets, see how often all three markets shared a bestseller over 21 release years, and test how the leading genre changes when you give a market more weight.

## Other editions

- [What Was Everyone Playing?](https://hitarthss.github.io/what-was-everyone-playing/generations.html) follows console sales across generations.
- [Press Start · The Geography of a Hit](https://hitarthss.github.io/what-was-everyone-playing/console-wars-press-start.html) adapts the story and charts from [Ashwin Kannan’s Press Start Motion](https://github.com/ashwinkannan100/press-start-motion/tree/3a1b1d4).
- [Worldwide Bestsellers](https://hitarthss.github.io/what-was-everyone-playing/editions/worldwide-bestsellers/#history) plots each release year’s worldwide #1.

## Run locally

Open `console-wars.html` directly, or serve the checkout with a local static web server. If `data/vgsales.csv` changes, run `node data/bundle-local-sales.mjs` to refresh the file-preview bundle.

## Data and methods

- The [Video Game Sales dataset](https://www.kaggle.com/datasets/gregorut/videogamesales) records estimated lifetime sales. The timeline groups sales by a game’s release year.
- The agreement grid combines platform versions with identical titles and release years. Tied sales share a rank. The grid checks North America, Europe, and Japan for 1996–2016 releases.
- The Market Lab blends genre shares in two selected markets using hypothetical weights. The game explorer compares the sales mix of one title with all releases from the same year across North America, Europe, and Japan.
