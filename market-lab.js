"use strict";

function buildMarketLab(rows, regions = {
  NA:"North America", EU:"Europe", JP:"Japan", Other:"Other markets"
}) {
  const $ = id => document.getElementById(id);
  const percent = d3.format(".1%");
  const wholePercent = d3.format(".0%");
  const units = d3.format(",.2~f");
  const genres = [...new Set(rows.map(d => d.genre))].sort();
  const host = $("lab-chart");
  const svg = d3.select(host).append("svg").attr("role","img")
    .attr("aria-label","Genre shares across every blend of the two selected markets");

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
    $("weight-value").textContent = wholePercent(weight);
    $("weight").setAttribute("aria-valuetext", `${percent(weight)} ${regions[b]}, ${percent(1 - weight)} ${regions[a]}`);
    const values = genres.map(label => {
      const first = marketA.shares.get(label), second = marketB.shares.get(label);
      return { label, a: first, b: second, value: first * (1 - weight) + second * weight };
    }).sort((first, second) => d3.descending(first.value, second.value) || d3.ascending(first.label, second.label));
    const leaders = values.filter(d => Math.abs(d.value - values[0].value) < 1e-10);
    const labels = new Intl.ListFormat("en").format(leaders.map(d => d.label));
    $("lab-result").textContent = `${labels} ${leaders.length === 1 ? "leads" : "tie for the lead"} at ${percent(leaders[0].value)}`;
    context.textContent = `${d3.format(",")(cohort.length)} records in this release period · ${regions[a]}: ${units(marketA.denominator)}M units · ${regions[b]}: ${units(marketB.denominator)}M units`;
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

  function blendLines(values, a, b, weight, crossover) {
    const width = Math.max(228, host.clientWidth);
    svg.attr("viewBox", [0, 0, width, 310]);
    const left = 44, right = width - 19, top = 14, bottom = 268;
    const x = d3.scaleLinear([0, 1], [left, right]).clamp(true);
    const y = d3.scaleLinear([0, d3.max(values, d => Math.max(d.a, d.b)) * 1.1], [bottom, top]).nice();
    const focused = $("trace-genre").value;
    const emphasized = new Set(values.slice(0, 2).map(d => d.label));
    if (focused) emphasized.add(focused);
    const palette = d3.scaleOrdinal(genres, ["#9a433e", "#753c62", "#247063", "#615077", "#855b28", "#53646e", "#a04656", "#315e7e", "#645368", "#7a5441", "#8a6027", "#415b43"]);
    svg.selectAll(".blend-axis-y").data([null]).join("g").attr("class","blend-axis-y")
      .attr("transform",`translate(${left},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(d3.format(".0%")).tickSize(left - right))
      .call(g => g.select(".domain").remove());
    svg.selectAll(".blend-axis-x").data([null]).join("g").attr("class","blend-axis-x")
      .attr("transform",`translate(0,${bottom})`).call(d3.axisBottom(x).ticks(4).tickFormat(d3.format(".0%")));
    svg.selectAll(".blend-switch").data(crossover === undefined ? [] : [crossover / 100]).join("line")
      .attr("class","blend-switch").attr("x1",x).attr("x2",x).attr("y1",top).attr("y2",bottom)
      .attr("stroke","var(--lab-guide, #615b60)").attr("stroke-dasharray","3 6").attr("stroke-opacity",.65);
    const ordered = [...values].sort((first,second) => Number(emphasized.has(first.label)) - Number(emphasized.has(second.label)));
    svg.selectAll(".blend-path").data(ordered,d => d.label).join("line").attr("class","blend-path").order()
      .attr("x1",left).attr("x2",right).attr("y1",d => y(d.a)).attr("y2",d => y(d.b))
      .attr("stroke",d => palette(d.label)).attr("stroke-opacity",d => emphasized.has(d.label) ? 1 : .23)
      .attr("stroke-width",d => emphasized.has(d.label) ? 3 : 1.3);
    svg.selectAll(".blend-guide").data([weight]).join("line").attr("class","blend-guide")
      .attr("x1",x).attr("x2",x).attr("y1",top).attr("y2",bottom).attr("stroke","var(--lab-cursor, #8a6027)").attr("stroke-width",2);
    const dots = svg.selectAll(".blend-dot").data(ordered.filter(d => emphasized.has(d.label)),d => d.label).join("circle")
      .attr("class","blend-dot").attr("cx",x(weight)).attr("cy",d => y(d.value)).attr("r",5)
      .attr("fill",d => palette(d.label)).attr("stroke","var(--lab-surface, #ffffff)").attr("stroke-width",1.5);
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

  ["market-a", "market-b"].forEach(id => {
    $(id).replaceChildren(...Object.entries(regions).map(([key, label]) => new Option(label, key)));
    $(id).onchange = lab;
  });
  $("market-b").value = "JP";
  $("era").onchange = lab;
  $("weight").oninput = lab;
  $("trace-genre").append(...genres.map(genre => new Option(genre, genre)));
  $("trace-genre").onchange = lab;
  lab();
  let previousWidth = host.clientWidth;
  new ResizeObserver(()=>{
    const width = host.clientWidth;
    if (width !== previousWidth) {
      previousWidth = width;
      lab();
    }
  }).observe(host);
}
