const pressStartSales = (async () => {
  const parse = d => ({
    rank: +d.Rank, name: d.Name, platform: d.Platform, year: /^\d{4}$/.test(d.Year) ? +d.Year : null,
    genre: d.Genre, ...Object.fromEntries(["Global", "NA", "EU", "JP", "Other"].map(key => [key, +d[key + "_Sales"]]))
  });
  if (location.protocol !== "file:") return d3.csv("data/vgsales.csv", parse);
  await new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "data/vgsales-local.js";
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  });
  return d3.csvParse(window.gameSalesCsv, parse);
})();

"use strict";

const regions = {
  Global: "Worldwide", NA: "North America", EU: "Europe", JP: "Japan", Other: "Other markets"
};
const geographic = Object.keys(regions).slice(1);
const colors = { mint: "#9a433e", violet: "#615077", gold: "#8a6027", soft: "#615b60" };
const $ = id => document.getElementById(id);
const percent = d3.format(".1%");
const units = d3.format(",.2~f");
const tooltip = $("tooltip");
const videoUrl = "";
let rows, annual, ranked, prefix, total, genres;
let cutoff = 1;
let selectedYear = 2008;

if (videoUrl) {
  const link = document.createElement("a");
  link.href = videoUrl;
  link.textContent = "Watch the project demo";
  $("video-link").append(link);
  $("video-link").hidden = false;
}

function positionTip(x, y) {
  tooltip.style.left = Math.max(8, Math.min(x + 12, innerWidth - tooltip.offsetWidth - 8)) + "px";
  tooltip.style.top = Math.max(8, Math.min(y + 12, innerHeight - tooltip.offsetHeight - 8)) + "px";
}

function hideTip() {
  tooltip.hidden = true;
}

function inspect(selection, describe) {
  function show(event, datum) {
    tooltip.textContent = describe(datum);
    tooltip.hidden = false;
    const box = this.getBoundingClientRect();
    if (event.type === "focus") positionTip(box.left + box.width / 2, box.top);
    else positionTip(event.clientX, event.clientY);
  }

  selection.attr("tabindex", 0).attr("role", "img").attr("aria-label", describe)
    .on("pointerenter pointermove focus", show)
    .on("pointerleave blur", hideTip)
    .on("keydown", event => { if (event.key === "Escape") hideTip(); });
}

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
function plot(id, height, description, preserve = false) {
  const host = $(id);
  const width = Math.max(228, host.clientWidth);
  let svg = d3.select(host).select("svg");
  if (svg.empty()) svg = d3.select(host).append("svg");
  svg.attr("viewBox", [0, 0, width, height]).attr("aria-label", description);
  if (!preserve) svg.selectAll("*").remove();
  return { svg, width, height };
}

function horizontalGrid(svg, x, y, x0, x1, formatter) {
  svg.append("g").attr("transform", `translate(${x},0)`)
    .call(d3.axisLeft(y).ticks(4).tickSize(x0 - x1).tickFormat(formatter))
    .call(g => g.select(".domain").remove());
}

function dragPlot(svg, bounds, select) {
  const [left, right, top, bottom] = bounds;
  svg.append("rect").attr("class", "chart-scrubber").attr("x", left).attr("y", top)
    .attr("width", right - left).attr("height", bottom - top).attr("fill", "transparent")
    .call(d3.drag().container(() => svg.node()).on("start drag", event => select(event.x)));
}

function timeline() {
  const { svg, width, height } = plot("hero-chart", innerWidth <= 760 ? 170 : 220, "Worldwide copies sold, grouped by release year");
  const left = 43, right = width - 16, top = 21, bottom = height - 30;
  const x = d3.scaleLinear([1980, 2016], [left, right]).clamp(true);
  const y = d3.scaleLinear([0, 750], [bottom, top]);
  const peak = d3.greatest(annual, d => d.sales);
  horizontalGrid(svg, left, y, left, right, d => d + "M");
  svg.append("g").attr("transform", "translate(0," + bottom + ")")
    .call(d3.axisBottom(x).tickValues(width < 400 ? [1980, 1990, 2000, 2010, 2016] : [1980, 1985, 1990, 1995, 2000, 2005, 2010, 2016]).tickFormat(d3.format("d")));
  svg.append("path").datum(annual).attr("fill", "#9a433e1c")
    .attr("d", d3.area().x(d => x(d.year)).y0(bottom).y1(d => y(d.sales)));
  svg.append("path").datum(annual).attr("fill", "none").attr("stroke", colors.mint).attr("stroke-width", 2.5)
    .attr("d", d3.line().x(d => x(d.year)).y(d => y(d.sales)));
  svg.append("text").attr("class", "annotation").attr("x", x(peak.year) - 8).attr("y", y(peak.sales) - 8)
    .attr("text-anchor", "end").text(peak.year + " peak");
  const guide = svg.append("line").attr("stroke", colors.soft).attr("stroke-dasharray", "3 4").attr("y2", bottom);
  const dot = svg.append("circle").attr("r", 5).attr("fill", colors.mint).attr("stroke", "#fff").attr("stroke-width", 2);
  const slider = $("release-year");
  function select(year) {
    selectedYear = year;
    const {sales, topGame} = annual[year - 1980];
    const totalCopies = units(sales) + "M";
    guide.attr("x1", x(year)).attr("x2", x(year)).attr("y1", y(sales));
    dot.attr("cx", x(year)).attr("cy", y(sales));
    slider.value = year;
    slider.setAttribute("aria-valuetext", year + " releases, " + totalCopies + " copies worldwide, led by " + displayTitle(topGame.title));
    $("release-value").textContent = year;
    $("year-summary").textContent = totalCopies + " copies worldwide";
    $("year-hit").textContent = "Top game · " + displayTitle(topGame.title) + " · " + units(topGame.sales) + "M";
    $("year-local").href = "#annual-rankings?year=" + year;
  }
  slider.oninput = () => select(+slider.value);
  dragPlot(svg, [left, right, top, bottom], px => select(Math.round(x.invert(px))));
  select(selectedYear);
}

function concentration() {
  const { svg, width, height } = plot("story-chart", innerWidth <= 760 ? 170 : 260, "Cumulative share of global game sales ranked from highest to lowest");
  const left = 40, right = width - 14, bottom = height - 30;
  const x = d3.scaleLinear([0, 1], [left, right]).clamp(true);
  const y = d3.scaleLinear([0, 1], [bottom, 26]);
  const series = d3.range(101).map(p => [p / 100, prefix[Math.round(p * rows.length / 100)] / total]);
  const shareAt = value => prefix[Math.round(value * rows.length / 100)] / total;
  horizontalGrid(svg, left, y, left, right, d3.format(".0%"));
  svg.append("g").attr("transform", `translate(0,${bottom})`).call(d3.axisBottom(x).ticks(5).tickFormat(d3.format(".0%")));
  svg.append("path").datum(series).attr("fill", "#9a433e22")
    .attr("d", d3.area().x(d => x(d[0])).y0(bottom).y1(d => y(d[1])));
  svg.append("line").attr("x1", left).attr("x2", right).attr("y1", bottom).attr("y2", y(1))
    .attr("stroke", colors.soft).attr("stroke-dasharray", "4 5");
  svg.append("path").datum(series).attr("fill", "none").attr("stroke", colors.mint).attr("stroke-width", 2.5)
    .attr("d", d3.line().x(d => x(d[0])).y(d => y(d[1])));
  const rule = svg.append("line").attr("stroke", colors.gold).attr("y2", bottom);
  const marker = svg.append("circle").attr("r", 5).attr("fill", colors.gold);
  const annotation = svg.append("text").attr("class", "annotation").attr("y", 16);
  const slider = $("cutoff");
  function update() {
    const xp = x(cutoff / 100), yp = y(shareAt(cutoff));
    rule.attr("x1", xp).attr("x2", xp).attr("y1", yp);
    marker.attr("cx", xp).attr("cy", yp);
    annotation.attr("x", left).text(`Top ${cutoff}% account for ${percent(shareAt(cutoff))} of units`);
    $("cutoff-value").textContent = cutoff + "%";
    slider.value = cutoff;
    slider.setAttribute("aria-valuetext", `Top ${cutoff} percent of records, ${percent(shareAt(cutoff))} of units`);
  }
  slider.oninput = () => { cutoff = +slider.value; update(); };
  dragPlot(svg, [left, right, 26, bottom], px => { cutoff = Math.max(1, Math.round(x.invert(px) * 100)); update(); });
  update();
}

function genreShares(records, market) {
  const sums = d3.rollup(records, group => d3.sum(group, d => d[market]), d => d.genre);
  const denominator = d3.sum(sums.values());
  return {
    denominator,
    shares: new Map(genres.map(genre => [genre, denominator ? (sums.get(genre) ?? 0) / denominator : 0]))
  };
}

const cohorts = {
  early: [1980, 1994], disc: [1995, 2004], boom: [2005, 2010], late: [2011, 2016]
};

function lab() {
  hideTip();
  const era = $("era").value;
  const a = $("market-a").value, b = $("market-b").value, weight = +$("weight").value / 100;
  const context = $("lab-context");
  const cohort = era === "all" ? rows : rows.filter(d => {
    if (era === "unknown") return d.year === null;
    const [start, end] = cohorts[era];
    return d.year >= start && d.year <= end;
  });
  const marketA = genreShares(cohort, a), marketB = genreShares(cohort, b);
  for (const [id, other] of [["market-a", b], ["market-b", a]]) {
    for (const option of $(id).options) option.disabled = option.value === other;
  }
  $("weight-value").textContent = d3.format(".0%")(weight);
  $("weight").setAttribute("aria-valuetext", `${percent(weight)} ${regions[b]}, ${percent(1 - weight)} ${regions[a]}`);
  const values = genres.map(label => {
    const first = marketA.shares.get(label), second = marketB.shares.get(label);
    return { label, a: first, b: second, value: first * (1 - weight) + second * weight };
  }).sort((first, second) => d3.descending(first.value, second.value) || d3.ascending(first.label, second.label));
  const leaders = values.filter(d => Math.abs(d.value - values[0].value) < 1e-10);
  const labels = new Intl.ListFormat("en").format(leaders.map(d => d.label));
  $("lab-result").textContent = `${labels} ${leaders.length === 1 ? "leads" : "tie for the lead"} at ${percent(leaders[0].value)}`;
  context.textContent = `${d3.format(",")(cohort.length)} records in this cohort · ${regions[a]}: ${units(marketA.denominator)}M units · ${regions[b]}: ${units(marketB.denominator)}M units`;
  const winnerAt = share => d3.greatest(genres, genre =>
    marketA.shares.get(genre) * (1 - share) + marketB.shares.get(genre) * share);
  const initialWinner = winnerAt(0);
  const crossover = d3.range(1, 101).find(value => winnerAt(value / 100) !== initialWinner);
  const jump = $("weight-switch");
  jump.disabled = crossover === undefined;
  jump.textContent = crossover === undefined ? "Same leader across the blend" : `First lead change · ${crossover}% ${regions[b]}`;
  jump.onclick = () => {
    $("weight").value = crossover;
    lab();
  };
  const first = values[0], second = values[1];
  const margin = (100 * (first.value - second.value)).toFixed(1);
  const leaderA = d3.greatest(values, d => d.a);
  const leaderB = d3.greatest(values, d => d.b);
  $("lab-insight").textContent = leaders.length > 1
    ? "The blended ranking is tied at the top."
    : `${first.label} is ${margin} percentage points ahead of ${second.label} at this setting. ${regions[a]} alone favors ${leaderA.label}; ${regions[b]} alone favors ${leaderB.label}.`;
  blendLines(values, a, b, weight, crossover);
}

function setGameStatus() {
  const game = ranked.find(d => String(d.rank) === $("game").value);
  $("game-status").textContent = game
    ? (game.year ?? "Unknown year") + " · " + game.genre + " · " + units(game.Global) + "M copies worldwide"
    : "No game titles match that search.";
}

function search() {
  const normalize = name => name.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const needle = normalize($("game-search").value.trim());
  const matches = ranked.filter(d => normalize(d.name).includes(needle)).slice(0, 50);
  const select = $("game");
  select.replaceChildren(...matches.map(d => new Option(`${displayTitle(d.name)} · ${d.platform} · ${d.year ?? "Unknown year"}`, d.rank)));
  select.disabled = matches.length === 0;
  setGameStatus();
}

const titleAliases = new Map([["Pokemon Red/Pokemon Blue", "Pokémon Red/Blue"]]);
const displayTitle = name => titleAliases.get(name) ?? name;

function initReversal() {
  const games = [
    rows.find(game => game.name === "Wii Sports" && game.platform === "Wii"),
    rows.find(game => game.name === "Pokemon Red/Pokemon Blue" && game.platform === "GB")
  ];
  const keys = Object.keys(regions);
  const rankings = new Map(keys.map(key=>[key,games.map(game=>1 + d3.sum(rows,row=>row[key] > game[key]))]));
  const scale = d3.max(games, game => game.Global);
  const buttons = d3.select("#ranking-markets").selectAll("button").data(keys).join("button")
    .attr("type","button").text(key => regions[key]);
  const marks = d3.select("#duel-comparison").selectAll(".duel-game").data(games).join("div")
    .attr("class", (_,i) => i ? "duel-game pokemon" : "duel-game sports");
  const labels = marks.append("div").attr("class","duel-game-label");
  labels.append("strong").text(game => displayTitle(game.name));
  labels.append("span").attr("class","duel-amount");
  marks.append("div").attr("class","duel-track").attr("aria-hidden","true").append("i");
  marks.append("p").attr("class","duel-rank");
  const steps = [...document.querySelectorAll("[data-duel-market]")];
  const figure = document.querySelector(".duel-figure");
  let active, previousStep = "Global", frame;

  function select(key) {
    if(key === active)return;
    active = key;
    const ranks = rankings.get(key);
    const winner = d3.greatest(games, game => game[key]);
    buttons.attr("aria-pressed", item => item === key);
    $("duel-market").textContent = regions[key];
    marks.classed("leads", game => game === winner);
    marks.select(".duel-amount").text(game => units(game[key]) + "M");
    marks.select(".duel-rank").text((game,i) => "#" + ranks[i] + " on this leaderboard" + (game === winner ? " · Leads this pair" : ""));
    marks.select("i").style("--duel-share",game=>game[key]/scale);
    const other = games.find(game => game !== winner);
    $("ranking-leader").textContent = displayTitle(winner.name) + " sold " + units(winner[key] - other[key]) + "M more copies.";
  }

  function updateScroll() {
    frame=undefined;
    const travel = document.documentElement.scrollHeight - innerHeight;
    document.querySelector(".progress").style.transform = "scaleX(" + (travel > 0 ? scrollY / travel : 0) + ")";
    const trigger = innerWidth <= 760
      ? Math.min(innerHeight * .9, Math.max(innerHeight * .66, figure.offsetHeight + 108))
      : innerHeight * .57;
    const step = steps.findLast(node => {
      const heading = node.querySelector("h3").getBoundingClientRect();
      return heading.top + heading.height / 2 <= trigger;
    });
    const key = step?.dataset.duelMarket ?? "Global";
    if(key===previousStep)return;
    previousStep = key;
    steps.forEach(node => node.classList.toggle("current", node.dataset.duelMarket === key));
    select(key);
  }

  function onScroll() {
    if(frame===undefined)frame=requestAnimationFrame(updateScroll);
  }

  buttons.on("click",(_,key)=>select(key));
  const guesses = [...document.querySelectorAll("[data-guess]")];
  const wins = geographic.filter(key => games[1][key] > games[0][key]);
  guesses.forEach(button => {
    button.onclick = () => {
      guesses.forEach(item => item.setAttribute("aria-pressed", item === button));
      const correct = Number(button.dataset.guess) === wins.length;
      $("prediction-result").textContent = (correct ? "You called it. " : "The answer is " + wins.length + ". ") +
        "Japan is the only market where Pokémon outsold Wii Sports.";
      select("JP");
    };
  });
  steps[0].classList.add("current");
  select("Global");
  updateScroll();
  addEventListener("scroll",onScroll,{passive:true});
  addEventListener("resize",onScroll);
}

function blendLines(values, a, b, weight, crossover) {
  const {svg, width} = plot("lab-chart", 310, "Genre shares across every blend of the two selected markets", true);
  const left = 44, right = width - 19, top = 14, bottom = 268;
  const x = d3.scaleLinear([0, 1], [left, right]).clamp(true);
  const y = d3.scaleLinear([0, d3.max(values, d => Math.max(d.a, d.b)) * 1.1], [bottom, top]).nice();
  const focused = $("trace-genre").value;
  const emphasized = new Set(values.slice(0, 2).map(d => d.label));
  if (focused) emphasized.add(focused);
  const palette = d3.scaleOrdinal(genres, ["#375e8c", "#9a433e", "#247063", "#615077", "#855b28", "#53646e", "#a04656", "#345570", "#645368", "#7a5441", "#8a6027", "#415b43"]);
  svg.selectAll(".blend-axis-y").data([null]).join("g").attr("class","blend-axis-y")
    .attr("transform",`translate(${left},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(d3.format(".0%")).tickSize(left - right))
    .call(g => g.select(".domain").remove());
  svg.selectAll(".blend-axis-x").data([null]).join("g").attr("class","blend-axis-x")
    .attr("transform",`translate(0,${bottom})`).call(d3.axisBottom(x).ticks(4).tickFormat(d3.format(".0%")));
  svg.selectAll(".blend-switch").data(crossover === undefined ? [] : [crossover / 100]).join("line")
    .attr("class","blend-switch").attr("x1",x).attr("x2",x).attr("y1",top).attr("y2",bottom)
    .attr("stroke",colors.soft).attr("stroke-dasharray","3 6").attr("stroke-opacity",.65);
  const ordered = [...values].sort((first,second) => Number(emphasized.has(first.label)) - Number(emphasized.has(second.label)));
  svg.selectAll(".blend-path").data(ordered,d => d.label).join("line").attr("class","blend-path").order()
    .attr("x1",left).attr("x2",right).attr("y1",d => y(d.a)).attr("y2",d => y(d.b))
    .attr("stroke",d => palette(d.label)).attr("stroke-opacity",d => emphasized.has(d.label) ? 1 : .23)
    .attr("stroke-width",d => emphasized.has(d.label) ? 3 : 1.3);
  svg.selectAll(".blend-guide").data([weight]).join("line").attr("class","blend-guide")
    .attr("x1",x).attr("x2",x).attr("y1",top).attr("y2",bottom).attr("stroke",colors.gold).attr("stroke-width",2);
  const dots = svg.selectAll(".blend-dot").data(ordered.filter(d => emphasized.has(d.label)),d => d.label).join("circle")
    .attr("class","blend-dot").attr("cx",x(weight)).attr("cy",d => y(d.value)).attr("r",5)
    .attr("fill",d => palette(d.label)).attr("stroke","#ffffff").attr("stroke-width",1.5);
  inspect(dots,d => `${d.label} · ${percent(d.value)} in the blend · ${regions[a]} ${percent(d.a)} · ${regions[b]} ${percent(d.b)}`);
  svg.selectAll(".blend-caption").data([regions[b] + " weight"]).join("text").attr("class","blend-caption")
    .attr("x",(left + right) / 2).attr("y",302).attr("text-anchor","middle").text(d => d);
  const overlay = svg.selectAll(".blend-drag").data([null]).join("rect").attr("class","blend-drag")
    .attr("x",left).attr("y",top).attr("width",right-left).attr("height",bottom-top).attr("fill","transparent")
    .attr("aria-hidden","true");
  overlay.call(d3.drag().container(() => svg.node()).on("start drag",event => {
    const next = Math.round(100 * x.invert(event.x));
    if (+$("weight").value !== next) { $("weight").value = next; lab(); }
  }));
  dots.raise();
  const names = values.filter(d => emphasized.has(d.label));
  d3.select("#blend-legend").selectAll("span").data(names,d => d.label).join("span")
    .style("--trace-color",d => palette(d.label)).text(d => `${d.label} ${percent(d.value)}`);
}

async function init() {
  rows = await pressStartSales;
  ranked = [...rows].sort((a, b) => d3.descending(a.Global, b.Global) || d3.ascending(a.rank, b.rank));
  prefix = [0];
  ranked.forEach(d => prefix.push(prefix.at(-1) + d.Global));
  total = prefix.at(-1);
  genres = [...new Set(rows.map(d => d.genre))].sort();
  const byYear = d3.group(rows, d => d.year);
  annual = d3.range(1980, 2017).map(year => {
    const cohort = byYear.get(year);
    const top = d3.greatest(d3.rollups(cohort, list => d3.sum(list,d=>d.Global),d=>d.name),entry=>entry[1]);
    return {year,sales:d3.sum(cohort,d=>d.Global),topGame:{title:top[0],sales:top[1]}};
  });
  ["market-a", "market-b"].forEach(id => {
    $(id).replaceChildren(...geographic.map(key => new Option(regions[key], key)));
    $(id).onchange = lab;
  });
  $("market-b").value = "JP";
  $("era").onchange = lab;
  $("weight").oninput = lab;
  $("trace-genre").append(...genres.map(genre => new Option(genre,genre)));
  $("trace-genre").onchange = lab;
  $("game-search").oninput = search;
  $("game").onchange = setGameStatus;

  timeline();
  concentration();
  initReversal();
  lab();
  search();
  document.dispatchEvent(new CustomEvent("press-start-ready", {detail: rows}));
  let resizeTimer;
  addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      timeline();
      concentration();
      lab();
    }, 100);
  });
}

init().catch(error => {
  console.error(error);
  $("load-error").hidden = false;
});

(() => {
  "use strict";

  const get = id => document.getElementById(id);
  const markets = [
    {key:"NA", label:"North America", color:"#375e8c"},
    {key:"EU", label:"Europe", color:"#247063"},
    {key:"JP", label:"Japan", color:"#9a433e"},
    {key:"Other", label:"Other markets", color:"#615077"}
  ];
  const search = get("game-search");
  const select = get("game");
  const check = get("quiz-check");
  const next = get("quiz-next");
  const reveal = get("quiz-reveal");
  const result = get("quiz-result");
  let records, pool, rankByMarket, current;
  let guess = "";
  let answered = false;
  let attempts = 0;
  let correct = 0;
  let seen = new Set();

  const choices = d3.select("#quiz-choices").selectAll("button").data(markets).join("button")
    .attr("type","button").attr("disabled",true).style("--market-color",market => market.color)
    .text(market => market.label).on("click",(_,market) => {
      if (answered) return;
      guess = market.key;
      refreshChoices();
    });

  function refreshChoices(winners = []) {
    choices.attr("aria-pressed",market => market.key === guess)
      .property("disabled",!current || answered)
      .classed("quiz-correct",market => winners.includes(market.key));
    check.disabled = !guess || answered;
  }

  function chooseGame(name, rank) {
    search.value = name;
    search.dispatchEvent(new Event("input",{bubbles:true}));
    if (rank && [...select.options].some(option => option.value === String(rank))) {
      select.value = rank;
      select.dispatchEvent(new Event("change",{bubbles:true}));
    }
    syncGame();
  }

  function syncGame() {
    const match = records.get(select.value);
    if (match === current) return;
    current = match && markets.some(market => match[market.key] > 0) ? match : undefined;
    guess = "";
    answered = false;
    reveal.hidden = true;
    get("quiz-title").textContent = current ? `${current.title} · ${current.platform}` : "Choose a release with recorded market sales";
    result.textContent = current ? "Pick the market you think bought the most copies." : "Try another title to start a round.";
    refreshChoices();
  }

  function drawBreakdown(game) {
    const sum = d3.sum(markets, market => game[market.key]);
    const shares = markets.map(market => {
      const exact = 100 * game[market.key] / sum;
      return {...market, count:Math.floor(exact), remainder:exact % 1};
    });
    const available = 100 - d3.sum(shares, share => share.count);
    [...shares].sort((a,b) => b.remainder - a.remainder).slice(0,available).forEach(share => share.count++);
    const tiles = shares.flatMap(share => Array.from({length:share.count},() => share.color));
    const tileWidth = 24, tileHeight = 18;
    const svg = d3.select("#quiz-waffle").selectAll("svg").data([null]).join("svg")
      .attr("viewBox","0 0 480 90").attr("role","img")
      .attr("aria-label",shares.map(share => `${share.label} ${share.count} of 100`).join(", "));
    const squares = svg.selectAll("rect").data(tiles).join("rect")
      .attr("x",(_,i) => i % 20 * tileWidth).attr("y",(_,i) => Math.floor(i / 20) * tileHeight)
      .attr("width",tileWidth-2).attr("height",tileHeight-2).attr("rx",2).attr("fill",color => color);
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      squares.interrupt().attr("opacity",.2).transition().delay((_,i) => i * 5).duration(200).attr("opacity",1);
    } else {
      squares.attr("opacity",1);
    }
    const items = d3.select("#quiz-breakdown").selectAll("li").data(shares,share => share.key).join(enter => {
      const row = enter.append("li");
      row.append("strong");
      row.append("span");
      return row;
    });
    items.select("strong").style("color",share => share.color).text(share => share.label);
    items.select("span").text(share => {
      const copies = game[share.key];
      const rank = rankByMarket.get(share.key).get(copies);
      return `${share.count} of 100 · ${d3.format(".2~f")(copies)}M units${copies ? ` · #${rank} locally` : ""}`;
    });
  }

  check.onclick = () => {
    if (!current || !guess || answered) return;
    answered = true;
    attempts++;
    seen.add(current.rank);
    const highest = d3.max(markets, market => current[market.key]);
    const winners = markets.filter(market => current[market.key] === highest);
    const right = winners.some(market => market.key === guess);
    if (right) correct++;
    const selected = markets.find(market => market.key === guess).label;
    const labels = new Intl.ListFormat("en").format(winners.map(market => market.label));
    result.textContent = right
      ? `You called it. ${labels} ${winners.length === 1 ? "led" : "tied for the lead"}.`
      : `You picked ${selected}. ${labels} ${winners.length === 1 ? "led" : "tied for the lead"}.`;
    get("quiz-score").textContent = `${correct} correct / ${attempts} ${attempts === 1 ? "guess" : "guesses"}`;
    drawBreakdown(current);
    reveal.hidden = false;
    refreshChoices(winners.map(market => market.key));
  };

  next.onclick = () => {
    let available = pool.filter(game => game !== current && !seen.has(game.rank));
    if (!available.length) {
      seen = new Set();
      available = pool.filter(game => game !== current);
    }
    const game = available[Math.floor(Math.random() * available.length)];
    chooseGame(game.name, game.rank);
  };

  pressStartSales.then(rows => {
    const games = rows.map(row => ({
      ...row, rank:String(row.rank), title:row.name === "Pokemon Red/Pokemon Blue" ? "Pokémon Red/Blue" : row.name
    }));
    records = new Map(games.map(game => [game.rank,game]));
    pool = games.filter(game => game.Global >= 1 && markets.some(market => game[market.key] > 0));
    rankByMarket = new Map(markets.map(({key}) => {
      const sales = games.map(game => game[key]).sort((a,b) => b-a);
      const ranks = new Map();
      sales.forEach((value,index) => { if (!ranks.has(value)) ranks.set(value,index+1); });
      return [key,ranks];
    }));
    new MutationObserver(syncGame).observe(select,{childList:true});
    new MutationObserver(syncGame).observe(get("game-status"),{childList:true});
    select.addEventListener("change",syncGame);
    search.addEventListener("input",syncGame);
    document.querySelectorAll("[data-quiz-game]").forEach(button => {
      button.onclick = () => chooseGame(button.dataset.quizGame);
    });
    next.disabled = pool.length < 2;
    function followLink() {
      const [id, query] = location.hash.slice(1).split("?");
      if (id !== "explorer" || !query) return;
      const params = new URLSearchParams(query);
      const match = games.find(game => game.year === Number(params.get("year")) && game.name === params.get("game"));
      if (match) chooseGame(match.name, match.rank);
      get("explorer").scrollIntoView();
    }
    window.addEventListener("hashchange", followLink);
    syncGame();
    followLink();
  }).catch(error => {
    console.error(error);
    result.textContent = "The guessing challenge could not load.";
  });
})();
