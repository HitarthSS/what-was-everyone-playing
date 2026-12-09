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
  const mix = $("lab-mix");
  const legacyPalette = d3.scaleOrdinal(genres, ["#9a433e", "#753c62", "#247063", "#615077", "#855b28", "#53646e", "#a04656", "#315e7e", "#645368", "#7a5441", "#8a6027", "#415b43"]);
  const lineStyles = [
    {hue:"#175286", pattern:null},
    {hue:"#a33d15", pattern:"8 4"},
    {hue:"#683d83", pattern:"9 4 2 4"},
    {hue:"#147052", pattern:"2 4"}
  ];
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
    if (mix) {
      const names = [regions[a], regions[b]];
      const weights = [1 - weight, weight];
      $("lab-weight-label").textContent = "Share of the mix from " + regions[b];
      d3.select("#weight-value").selectAll("span").data(names).join("span")
        .text((name, i) => name + " " + wholePercent(weights[i]));
      d3.select(mix).selectAll(".lab-mix-bar span").data([a, b])
        .style("width", (_, i) => wholePercent(weights[i])).attr("class", key => key.toLowerCase());
      d3.selectAll(".lab-endpoints span").data(names).text(name => "All " + name);
      $("weight-equal").setAttribute("aria-pressed", weight === .5);
    } else {
      $("weight-value").textContent = wholePercent(weight);
    }
    $("weight").setAttribute("aria-valuetext", `${wholePercent(1 - weight)} ${regions[a]}, ${wholePercent(weight)} ${regions[b]}`);
    const values = genres.map(label => {
      const first = marketA.shares.get(label), second = marketB.shares.get(label);
      return { label, a: first, b: second, value: first * (1 - weight) + second * weight };
    }).sort((first, second) => d3.descending(first.value, second.value) || d3.ascending(first.label, second.label));
    const leaders = values.filter(d => Math.abs(d.value - values[0].value) < 1e-10);
    const labels = new Intl.ListFormat("en").format(leaders.map(d => d.label));
    const result = `${labels} ${leaders.length === 1 ? "leads" : "tie for the lead"} at ${percent(leaders[0].value)}`;
    if ($("lab-result").textContent !== result) $("lab-result").textContent = result;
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
    $("lab-insight").textContent = mix
      ? leaderA === leaderB
        ? `${leaderA.label} leads in both ${regions[a]} and ${regions[b]}.`
        : `${leaderA.label} leads in ${regions[a]} alone. ${leaderB.label} leads in ${regions[b]} alone.`
      : leaders.length > 1
      ? "The blended ranking is tied at the top."
      : `${first.label} is ${margin} percentage points ahead of ${second.label} at this setting. ${regions[a]} alone favors ${leaderA.label}; ${regions[b]} alone favors ${leaderB.label}.`;
    blendLines(values, a, b, weight, crossover, leaderA, leaderB);
  }

  function blendLines(values, a, b, weight, crossover, leaderA, leaderB) {
    const width = Math.max(228, host.clientWidth);
    const height = mix ? 256 : 310;
    svg.attr("viewBox", [0, 0, width, height])
      .attr("aria-label", `Genre shares from all ${regions[a]} on the left to all ${regions[b]} on the right`);
    const left = 44, right = width - 19, top = 14, bottom = height - 42;
    const x = d3.scaleLinear([0, 1], [left, right]).clamp(true);
    const y = d3.scaleLinear([0, d3.max(values, d => Math.max(d.a, d.b)) * 1.1], [bottom, top]).nice();
    const focused = $("trace-genre").value;
    const emphasized = new Set(mix
      ? [leaderA.label, leaderB.label, values[0].label, focused].filter(Boolean)
      : [...values.slice(0, 2).map(d => d.label), focused].filter(Boolean));
    const styles = new Map([...emphasized].map((label, i) => [label, lineStyles[i]]));
    const hue = d => mix ? styles.get(d.label).hue : legacyPalette(d.label);
    const pattern = d => mix ? styles.get(d.label).pattern : null;
    svg.selectAll(".blend-axis-y").data([null]).join("g").attr("class","blend-axis-y")
      .attr("transform",`translate(${left},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(d3.format(".0%")).tickSize(left - right))
      .call(g => g.select(".domain").remove());
    const xAxis = d3.axisBottom(x).ticks(4).tickFormat(wholePercent);
    if (mix) xAxis.tickValues([0,.25,.5,.75,1]);
    svg.selectAll(".blend-axis-x").data([null]).join("g").attr("class","blend-axis-x")
      .attr("transform",`translate(0,${bottom})`).call(xAxis);
    svg.selectAll(".blend-switch").data(crossover === undefined ? [] : [crossover / 100]).join("line")
      .attr("class","blend-switch").attr("x1",x).attr("x2",x).attr("y1",top).attr("y2",bottom)
      .attr("stroke","var(--lab-guide, #615b60)").attr("stroke-dasharray","3 6").attr("stroke-opacity",.65);
    const ordered = (mix ? values.filter(d => emphasized.has(d.label)) : [...values])
      .sort((first,second) => Number(emphasized.has(first.label)) - Number(emphasized.has(second.label)));
    svg.selectAll(".blend-path").data(ordered,d => d.label).join("line").attr("class","blend-path").order()
      .attr("x1",left).attr("x2",right).attr("y1",d => y(d.a)).attr("y2",d => y(d.b))
      .attr("stroke",hue).attr("stroke-dasharray",pattern).attr("stroke-opacity",d => emphasized.has(d.label) ? 1 : .23)
      .attr("stroke-width",d => emphasized.has(d.label) ? 3 : 1.3);
    svg.selectAll(".blend-guide").data([weight]).join("line").attr("class","blend-guide")
      .attr("x1",x).attr("x2",x).attr("y1",top).attr("y2",bottom).attr("stroke","var(--lab-cursor, #8a6027)").attr("stroke-width",2);
    const dots = svg.selectAll(".blend-dot").data(ordered.filter(d => emphasized.has(d.label)),d => d.label).join("circle")
      .attr("class","blend-dot").attr("cx",x(weight)).attr("cy",d => y(d.value)).attr("r",5)
      .attr("fill",hue).attr("stroke","var(--lab-surface, #ffffff)").attr("stroke-width",1.5);
    svg.selectAll(".blend-caption").data([mix ? "Share of mix from " + regions[b] : regions[b] + " weight"]).join("text").attr("class","blend-caption")
      .attr("x",(left + right) / 2).attr("y",height - 8).attr("text-anchor","middle").text(d => d);
    const overlay = svg.selectAll(".blend-drag").data([null]).join("rect").attr("class","blend-drag")
      .attr("x",left).attr("y",top).attr("width",right-left).attr("height",bottom-top).attr("fill","transparent")
      .attr("aria-hidden","true");
    overlay.call(d3.drag().container(() => svg.node()).on("start drag",event => {
      const next = Math.round(100 * x.invert(event.x));
      if (+$("weight").value !== next) { $("weight").value = next; lab(); }
    }));
    dots.raise();
    const names = values.filter(d => emphasized.has(d.label));
    if (mix) {
      d3.select("#lab-shares thead tr").selectAll("th").data(["Genre", regions[a], regions[b], "Your mix"]).text(d => d);
      const rows = d3.select("#lab-shares tbody").selectAll("tr").data(names,d => d.label).join(enter => {
        const row = enter.append("tr");
        const title = row.append("th").attr("scope","row");
        title.append("svg").attr("viewBox","0 0 28 10").attr("aria-hidden","true").append("line")
          .attr("x1",0).attr("x2",28).attr("y1",5).attr("y2",5).attr("stroke-width",3);
        title.append("span");
        return row;
      });
      rows.select("line").attr("stroke",hue).attr("stroke-dasharray",pattern);
      rows.select("th span").text(d => d.label);
      rows.selectAll("td").data(d => [d.a,d.b,d.value]).join("td").text(percent);
    } else {
      d3.select("#blend-legend").selectAll("span").data(names,d => d.label).join("span")
        .style("--trace-color",hue).text(d => `${d.label} ${percent(d.value)}`);
    }
  }

  ["market-a", "market-b"].forEach(id => {
    $(id).replaceChildren(...Object.entries(regions).map(([key, label]) => new Option(label, key)));
    $(id).onchange = lab;
  });
  $("market-b").value = "JP";
  $("era").onchange = lab;
  $("weight").oninput = lab;
  if (mix) $("weight-equal").onclick = () => { $("weight").value = 50; lab(); };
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
