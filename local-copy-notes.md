# Local Copy

The standalone article lives at `local-copy.html`. The existing Pages home, Console Wars, and teleprompter keep their own entry points. The article runs on GitHub Pages or any static HTTP server with no build step. The bundled CSV also supports an ordinary local file preview.

## Narrative and rubric

- **Hook.** A tunable illustrated television opens with the research question and one familiar memory. The artwork uses three original scenes.
- **Story.** The rankings chapter starts with the complete timeline. The shared-console chapter narrows to a comparison across nine release years and the later chapters broaden the evidence again through genre, the whole catalogue, and a reader's own game.
- **Encodings and annotations.** Sales length uses a common scale within the selected release year, the overlap line plots the proportion of unique games on both lists, and equal-width wires connect a platform to its regional bestseller. The console case studies use direct annotations with specific titles and ranks. A title-year is one observation in the concentration view.
- **Interaction.** Readers can change release years, compare different top-list sizes and market pairs, isolate a route on the shared console, filter genres and sales tiers, change market weights, predict the 21-year result, and compare a personal pick with its peers.
- **Takeaway.** Four of nine shared-platform years had three distinct regional bestsellers. In the wider all-platform comparison, three of 21 release years had a worldwide #1 that also led all three markets. The closing passage makes the difference between those two scopes explicit.
- **Viewing.** The page provides a compact layout on phones, keyboard controls for the analytical selectors, and a reduced-motion alternative.
- **Project links.** The footer links to the public source and reserves space for an updated public YouTube demo. The original video's footage depicts a different edition.

## Repeat the calculations

The source CSV has 16,598 game-platform rows. Exclude 271 records with no year and four releases after 2016. This leaves 16,323 rows and 12,127 exact-title-by-release-year groups. Sum the source's sales values as integers in units of 10,000 copies. Keep the source's separate worldwide field for worldwide ranks. Use the three named markets in the lab, genre comparisons, and audience views.

Rank eligible titles with positive sales against the full release-year cohort, using competition ranks. Share ranks across ties. For a top-N set include every title tied at the cutoff. The overlap metric is the size of the intersection divided by the size of the union. For genre trajectories, take the genre's share of the selected market's recorded copies. For the concentration chart, find the largest of the three market shares for each title-year with positive sales and count the fraction that reach 75%.

The console comparison first sums all games per platform and release year. For the nine-year comparison, rank titles on the shared platform only. The 21-year agreement counts whether the worldwide #1 from every platform also reaches #1 in each named market. Search combines identically named versions within a year and offers same-year benchmarks, including a same-genre or same-worldwide-sales-tier comparison.

The Market Lab multiplies each item's share within its market by that market's chosen weight and adds those contributions. Actual three-market weights reproduce the recorded three-market distribution. Equal and custom weights model alternative counts using the same underlying data. The experiment cannot say what would have happened had those markets actually been larger or smaller.

## Suggested demo route

Open the cover and move directly to the overlap timeline. Switch the pair or choose 2012 to show the local rankings, then jump to the console chapter and compare 1998 with 2001. In the Market Lab, change a market weight or comparison scope. Finish with the agreement reveal and a title that matters to the audience.

## Verification

I independently recomputed the row counts, shared-platform years, top-list medians, and three years of complete agreement from the CSV. Browser checks covered the HTTP and file data paths, year and top-list controls, the console story scrolling forward and backward, the 21-year prediction, search with and without accents, no matches, keyboard selection, catalogue filters, benchmark switches, and reduced motion. The genre and weighting checks covered all ranking scopes and period presets, missing platform data, and the 47% Japan crossover. Layouts were checked at desktop, laptop and phone widths down to 320 px.
