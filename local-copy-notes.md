# Local Copy

The standalone article lives at `local-copy.html`. The existing Pages home, Console Wars, and teleprompter keep their own entry points. The article runs on GitHub Pages or any static HTTP server with no build step. The bundled CSV also supports an ordinary local file preview.

## Four-chapter outline

The illustrated cover poses one question: does a worldwide hit mean we all liked the same thing?

1. **What a bestseller leaves out.** Make a prediction, then use the 1980–2016 overlap timeline to investigate the answer. Selecting a year opens the local and worldwide rankings in the same figure. The small sales strip explains why a large market contributes more copies.
2. **One console. Three shelves.** Establish platform leadership across the full timeline, then compare the games on the same leading platform from 1996 to 2004. The guided sequence shows a two-market match, three distinct winners, and a large rank reversal. All nine years are selectable. The full record and top-list overlap grid sit behind one disclosure.
3. **Different shelves. Different tastes.** Follow one genre across time to see whether the differences extend beyond bestselling titles. The Market Lab lets readers compare recorded weights and equal thirds. Scope, era and precise weights are available inside the lab.
4. **Which game was yours?** Search for a remembered game and compare its audience with other releases. The closing invites readers to look beyond the worldwide chart.

## Transitions and pacing

The first chapter ends by asking whether hardware explains the split. After the shared-console evidence, a full-width illustration holds on the 1998 result. Give the reader one screen without controls to see the three regional picks together. Keep the console comparison as the longest guided sequence. The genre chapter passes the question back to the reader’s own game, with the advanced controls out of the default reading path. The previous edition’s catalogue concentration charts remain in the project’s history at commit `5589587`.

## Rubric

The hook and team credits are on the cover. The charts coordinate overview and detail, use common scales for comparisons, and label values or findings in the view. Keyboard controls and reduced-motion behavior give readers alternatives to pointer and scroll interactions. The conclusion returns to the result that the same leading platform could still have different bestselling games. The site and source are public. A public demo of this edition is pending.

## Repeat the calculations

The source CSV has 16,598 game-platform rows. Exclude 271 records with no year and four releases after 2016. This leaves 16,323 rows and 12,127 exact-title-by-release-year groups. Sum the source's sales values as integers in units of 10,000 copies. Keep the source's separate worldwide field for worldwide ranks. Use the three named markets in the lab, genre comparisons, and audience views.

Rank eligible titles with positive sales against the full release-year cohort, using competition ranks. Share ranks across ties. For a top-N set include every title tied at the cutoff. The overlap metric is the size of the intersection divided by the size of the union. For genre trajectories, take the genre's share of the selected market's recorded copies.

The console comparison first sums all games per platform and release year. For the nine-year comparison, rank titles on the shared platform only. The 21-year agreement counts whether the worldwide #1 from every platform also reaches #1 in each named market. Search combines identically named versions within a year and offers same-year benchmarks, including a same-genre or same-worldwide-sales-tier comparison.

The Market Lab multiplies each item's share within its market by that market's chosen weight and adds those contributions. Actual three-market weights reproduce the recorded three-market distribution. Equal and custom weights model alternative counts using the same underlying data. The experiment cannot say what would have happened had those markets actually been larger or smaller.

## Suggested demo route

Make and reveal a prediction at the opening. Pick 2012 on the timeline and compare its local and worldwide rankings. Follow the three PlayStation shelves in 1998, then end on a familiar title and what its sales reveal about its audience.

## Verification

The CSV counts, shared-platform years, top-list medians, and three years of complete agreement were recomputed for the first Local Copy release. This pass rechecked the coordinated year selection, prediction, console and genre disclosures, weighting controls, search, keyboard input, reduced motion, and desktop and mobile widths.
