(() => {
  const eras = [[1980, 2016], [1980, 1995], [1996, 2004], [2005, 2016]];
  const keys = ['na', 'eu', 'jp'];
  const fmt = d3.format('.1%');
  const eraName = era => era.join('–');
  const genreName = name => name === 'Misc' ? 'Miscellaneous' : name === 'Role-Playing' ? 'Role-playing' : name;
  const subset = (rows, [first, last]) => rows.filter(row => first <= row.year && row.year <= last);
  const totals = rows => keys.map((_, i) => d3.sum(rows, d => d.v[i]));
  const platformName = code => ({
    '2600': 'Atari 2600', NES: 'NES', SNES: 'Super Nintendo', PS: 'PlayStation', PS2: 'PlayStation 2',
    PS3: 'PlayStation 3', PS4: 'PlayStation 4', X360: 'Xbox 360', XOne: 'Xbox One', XB: 'Xbox',
    GB: 'Game Boy', GBA: 'Game Boy Advance', GC: 'GameCube', DS: 'Nintendo DS', '3DS': 'Nintendo 3DS',
    N64: 'Nintendo 64', DC: 'Dreamcast', PSV: 'PlayStation Vita', PSP: 'PlayStation Portable', SAT: 'Sega Saturn'
  })[code] || code;
  function options(selector, entries) {
    selector.selectAll('option').data(entries).join('option').attr('value', d => d[0]).text(d => d[1]);
  }
  function periodOptions(selector) {
    options(selector, eras.map((era, index) => [index, eraName(era)]));
  }

  function genreStudy(rows, markets) {
    const panel = d3.select('#genre-study').classed('lc-study', true);
    panel.html(`
      <div class="lc-settings">
        <label>Genre<select id="lc-genre"></select></label>
        <details class="disclosure compact"><summary>Filter by era or platform</summary><div class="lc-filter-row">
          <label>Release years<select id="lc-genre-era"></select></label>
          <label>Platform<select id="lc-genre-platform"></select></label>
        </div></details>
      </div>
      <figure>
        <figcaption class="lc-chart-title">A genre’s share of each market</figcaption>
        <p class="lc-plot-note">Each point is a release year. The three lines use the same sales-share scale. Gaps indicate years with no recorded software sales for that market and platform.</p>
        <div class="lc-trajectory"></div>
        <label class="lc-year-control">Inspect a release year <input id="lc-inspect-year" type="range" step="1"><output for="lc-inspect-year"></output></label>
        <p class="lc-year-title"></p>
      </figure>
      <p class="lc-genre-finding" aria-live="polite"></p>
      <details class="lc-heat-detail"><summary>Compare all genres in this period</summary><div class="lc-heat-wrap">
        <table class="lc-heat"><caption>Share of each market’s software sales</caption><thead><tr><th scope="col">Genre</th></tr></thead><tbody></tbody></table>
        <p class="lc-plot-note">Select a genre to trace it above. A darker cell means a larger percentage. A dash means there were no recorded sales for the denominator.</p>
      </div></details>`);
    const genre = panel.select('#lc-genre');
    const era = panel.select('#lc-genre-era');
    const platform = panel.select('#lc-genre-platform');
    const scrub = panel.select('#lc-inspect-year');
    const genres = Array.from(new Set(rows.map(d => d.genre))).sort(d3.ascending);
    const platforms = Array.from(new Set(rows.map(d => d.platform))).sort(d3.ascending);
    options(genre, genres.map(value => [value, genreName(value)]));
    genre.property('value', 'Role-Playing');
    periodOptions(era);
    options(platform, [['all', 'All platforms'], ...platforms.map(value => [value, platformName(value)])]);
    panel.select('.lc-heat thead tr').selectAll('th.market').data(markets).join('th')
      .attr('class', (_, i) => 'market lc-region-' + keys[i]).attr('scope', 'col').text(d => d);
    const heatRows = panel.select('.lc-heat tbody').selectAll('tr').data(genres).join('tr');
    heatRows.append('th').attr('scope', 'row').append('button').attr('type', 'button')
      .text(genreName).on('click', (_, name) => {
        genre.property('value', name);
        update();
        panel.select('.lc-chart-title').node().scrollIntoView({ block: 'center' });
      });
    const strips = panel.select('.lc-trajectory').selectAll('section').data(markets).join('section')
      .attr('class', (_, i) => 'lc-genre-strip lc-region-' + keys[i]);
    const stripsHead = strips.append('header');
    stripsHead.append('b').text(d => d);
    stripsHead.append('output');
    strips.append('svg').attr('role', 'img');
    let series = [];
    let selectedYear = 1998;
    let x;
    let y;
    const plot = panel.select('.lc-trajectory').node();
    let plotWidth = 0;

    function inspect(year) {
      selectedYear = year;
      const point = series.find(d => d.year === year);
      scrub.property('value', year);
      panel.select('output[for="lc-inspect-year"]').text(year);
      const strongest = d3.maxIndex(point.share);
      const leader = point.top[strongest];
      const example = leader && point.amount[strongest] ? leader[0] + ' accounted for ' +
        fmt(leader[1][strongest] / point.amount[strongest]) + ' of ' + genreName(genre.property('value')).toLowerCase() +
        ' sales in ' + markets[strongest] + ' among these ' + year + ' releases.' : '';
      panel.select('.lc-year-title').text(example);
      strips.select('output').text((_, i) => Number.isFinite(point.share[i]) ? fmt(point.share[i]) : 'No sales recorded');
      strips.select('line.lc-cursor').attr('x1', x(year)).attr('x2', x(year));
      strips.select('circle.lc-cursor-mark').each(function(_, i) {
        const value = point.share[i];
        d3.select(this).attr('cx', x(year)).attr('cy', Number.isFinite(value) ? y(value) : 0)
          .attr('visibility', Number.isFinite(value) ? 'visible' : 'hidden');
      });
    }

    function draw() {
      plotWidth = Math.round(strips.select('svg').node().getBoundingClientRect().width) || 600;
      const height = 104;
      const first = series[0].year;
      const last = series.at(-1).year;
      const max = d3.max(series, d => d3.max(d.share));
      const ceiling = Math.max(.1, Math.ceil((max || 0) * 10) / 10);
      x = d3.scaleLinear().domain([first, last]).range([38, plotWidth - 16]);
      y = d3.scaleLinear().domain([0, ceiling]).range([77, 10]);
      strips.select('svg').each(function(market, i) {
        const svg = d3.select(this).attr('viewBox', [0, 0, plotWidth, height])
          .attr('aria-label', genreName(genre.property('value')) + ' share of ' + market + ' sales, ' + first + ' to ' + last);
        svg.selectAll('*').remove();
        const grid = svg.selectAll('g.grid').data([0, ceiling / 2, ceiling]).join('g').attr('class','grid');
        grid.append('line').attr('x1', 38).attr('x2', plotWidth - 16).attr('y1', y).attr('y2', y);
        grid.append('text').attr('x', 30).attr('y', y).attr('dy', '.32em').attr('text-anchor', 'end').text(d3.format('.0%'));
        const ticks = [first, ...x.ticks(plotWidth < 400 ? 3 : 6).filter(t => Number.isInteger(t) && t > first + 1 && t < last - 1), last];
        svg.selectAll('text.lc-date').data(ticks).join('text').attr('class', 'lc-date').attr('x', x)
          .attr('y', 97).attr('text-anchor', d => d === last ? 'end' : 'middle').text(d => d);
        const line = d3.line().defined(d => Number.isFinite(d.share[i])).x(d => x(d.year)).y(d => y(d.share[i]));
        svg.append('path').attr('class', 'lc-trace').attr('d', line(series));
        svg.selectAll('circle.year-point').data(series.filter(d => Number.isFinite(d.share[i]))).join('circle')
          .attr('class', 'year-point').attr('cx', d => x(d.year)).attr('cy', d => y(d.share[i])).attr('r', 2.1);
        svg.append('line').attr('class', 'lc-cursor').attr('y1', 7).attr('y2', 80);
        svg.append('circle').attr('class','lc-cursor-mark').attr('r', 4);
        svg.on('pointermove click', event => {
          const year = Math.round(x.invert(d3.pointer(event, this)[0]));
          inspect(Math.max(first, Math.min(last, year)));
        });
      });
      inspect(selectedYear);
    }

    function update() {
      const name = genre.property('value');
      const [first, last] = eras[Number(era.property('value'))];
      const selected = subset(rows, [first, last]).filter(d => platform.property('value') === 'all' || d.platform === platform.property('value'));
      const grouped = d3.group(selected, d => d.year);
      series = d3.range(first, last + 1).map(year => {
        const group = grouped.get(year) || [];
        const denominator = totals(group);
        const cohort = group.filter(d => d.genre === name);
        const numerator = totals(cohort);
        const titles = d3.rollups(cohort, totals, d => d.title);
        const top = keys.map((_, i) => d3.greatest(titles, entry => entry[1][i]));
        return { year, top, amount: numerator, share: numerator.map((v, i) => v / denominator[i]) };
      });
      const denominator = totals(selected);
      const perGenre = d3.rollup(selected, totals, d => d.genre);
      const share = g => (perGenre.get(g) || [0, 0, 0]).map((value, i) => value / denominator[i]);
      const values = share(name);
      const high = d3.maxIndex(values);
      const low = d3.minIndex(values);
      const counts = d3.sum(denominator);
      let finding = 'This platform has no recorded sales in the three markets for those release years.';
      if (counts) {
        const shares = markets.map((market, i) => Number.isFinite(values[i]) ? market + ' ' + fmt(values[i]) : market + ' lacks a sales total');
        const coverage = selected.filter(d => d.genre === name);
        finding = coverage.length ? 'For ' + first + '–' + last + ' releases: ' + shares.join(' · ') + '.' :
          'The file lists no ' + genreName(name).toLowerCase() + ' releases for this selection.';
        if (high !== low && coverage.length) {
          finding += ' The widest gap is ' + ((values[high] - values[low]) * 100).toFixed(1) + ' percentage points, between ' + markets[high] + ' and ' + markets[low] + '.';
        }
      }
      panel.select('.lc-genre-finding').text(finding);
      const ink = d3.scaleLinear().domain([0, 1]).range(['#f3f0e6', '#20372c']).interpolate(d3.interpolateLab);
      heatRows.classed('selected', g => g === name).select('button').attr('aria-pressed', g => g === name);
      heatRows.selectAll('td').data(share).join('td')
        .style('background-color', v => Number.isFinite(v) ? ink(Math.sqrt(v)) : 'transparent')
        .style('color', v => Number.isFinite(v) && d3.lab(ink(Math.sqrt(v))).l < 49 ? '#fff' : '#161b17')
        .text(v => Number.isFinite(v) ? fmt(v) : '—');
      scrub.attr('min', first).attr('max', last);
      selectedYear = Math.max(first, Math.min(last, selectedYear));
      draw();
    }
    scrub.on('input', event => inspect(Number(event.target.value)));
    [genre, era, platform].forEach(input => input.on('change', update));
    update();
    new ResizeObserver(() => {
      if (plotWidth !== Math.round(strips.select('svg').node().getBoundingClientRect().width)) draw();
    }).observe(plot);
  }

  function rebalance(weights, index, amount, fallback) {
    const others = 1 - weights[index] < 1e-10 ? fallback : weights;
    const remaining = d3.sum(others, (weight, i) => i === index ? 0 : weight);
    return others.map((weight, i) => i === index ? amount : (1 - amount) * weight / remaining);
  }

  function weightStudy(rows, markets) {
    const panel = d3.select('#weight-study').classed('lc-study', true);
    panel.html(`
      <div class="lc-presets" role="group" aria-label="Market weight presets"></div>
        <figure class="lc-weight-results">
          <figcaption class="lc-chart-title"></figcaption>
          <div class="lc-weight-key"><span>Bar · Your mix</span><span><i></i> Recorded share</span></div>
          <ol class="lc-ranked" aria-label="Top six by share of weighted sales"></ol>
          <p class="lc-weight-finding" aria-live="polite"></p>
        </figure>
      <details class="disclosure lc-mixer">
        <summary>Adjust the weights or rank games and platforms</summary>
        <div class="lc-settings">
          <label>Rank by<select id="lc-rank-scope"><option value="genre">Genre</option><option value="title">Game and release year</option><option value="platform">Platform software</option></select></label>
          <label>Release years<select id="lc-lab-era"></select></label>
        </div>
        <div class="lc-emphasis lc-presets" role="group" aria-label="Emphasize a single market"></div>
        <p class="lc-plot-note">Move one market’s weight. The other two split what’s left in the same proportions.</p>
        <div class="lc-faders"></div>
        <button class="lc-cross" type="button">Find the first lead change →</button>
        <p class="lc-plot-note lc-cross-note"></p>
      </details>
      <p class="lc-plot-note lc-footnote">Each item’s share within each market stays fixed. The weights set how much that market counts. Other territories are excluded. Games combine versions with the same name and release year. Platform totals count copies of games.</p>`);
    const scope = panel.select('#lc-rank-scope');
    const era = panel.select('#lc-lab-era');
    periodOptions(era);
    let shares, actual, observed, baseline, scale, presets, weights, switchAt;
    let activePreset = 0;
    const weighted = (d, w) => d3.sum(d.shares, (s, i) => s * w[i]);
    function rankings(w) {
      const order = shares.map(d => ({ name: d.name, value: weighted(d, w) }))
        .sort((a, b) => d3.descending(a.value, b.value) || d3.ascending(a.name, b.name));
      for (let i = 0; i < order.length; ++i)
        order[i].rank = i > 0 && Math.abs(order[i].value - order[i-1].value) < 1e-12 ? order[i-1].rank : i + 1;
      return order;
    }
    const faders = panel.select('.lc-faders').selectAll('div').data(markets).join('div')
      .attr('class', (_, i) => 'lc-fader lc-region-' + keys[i]);
    faders.append('label').attr('for', (_, i) => 'lc-fader-' + keys[i]).text(d => d);
    faders.append('output').attr('for', (_, i) => 'lc-fader-' + keys[i]);
    faders.append('input').attr('type', 'range').attr('min', 0).attr('max', 100).attr('step', .1)
      .attr('id', (_, i) => 'lc-fader-' + keys[i]).on('input', (event, market) => {
        weights = rebalance(weights, markets.indexOf(market), Number(event.target.value) / 100, actual);
        activePreset = -1;
        render();
      });
    function changeScope() {
      const records = subset(rows, eras[Number(era.property('value'))]);
      const total = totals(records);
      actual = total.map(v => v / d3.sum(total));
      const field = scope.property('value');
      const key = d => field === 'title' ? d.title + ' (' + d.year + ')' : field === 'genre' ? genreName(d.genre) : platformName(d.platform);
      shares = d3.rollups(records, totals, key).map(([name, amounts]) =>
        ({ name, shares: amounts.map((value, i) => value / total[i]) }));
      observed = rankings(actual);
      baseline = new Map(observed.map(d => [d.name, d]));
      scale = d3.scaleLinear().domain([0, d3.max(shares, d => d3.max(d.shares))]).range([0, 100]);
      presets = [
        { name: 'Recorded mix', weights: actual },
        { name: 'Equal thirds', weights: [1/3, 1/3, 1/3] },
        ...markets.map((market, i) => ({ name: '70% ' + market, weights: rebalance(actual, i, .7, actual) }))
      ];
      const leader = shares.find(d => d.name === observed[0].name);
      switchAt = d3.range(Math.ceil(100 * actual[2]), 101).find(japan => {
        const w = rebalance(actual, 2, japan / 100, actual);
        const threshold = weighted(leader, w) + 1e-12;
        return shares.some(d => weighted(d, w) > threshold);
      });
      panel.select('.lc-cross').property('hidden', switchAt === undefined);
      panel.select('.lc-cross-note').text(switchAt === undefined ?
        'The recorded leader stays first even at 100% Japan.' :
        'This experiment increases Japan’s weight from the recorded mix in one-point steps.');
      panel.select('.lc-chart-title').text('Top six ' + ({ genre:'genres', title:'games', platform:'platforms' })[field] + ' by combined share');
      const drawPresets = (selector, choices) => {
        panel.select(selector).selectAll('button').data(choices).join('button').attr('type', 'button')
          .attr('data-preset', d => presets.indexOf(d)).text(d => d.name)
          .on('click', (_, d) => { activePreset = presets.indexOf(d); weights = d.weights; render(); });
      };
      drawPresets('.lc-study > .lc-presets', presets.slice(0, 2));
      drawPresets('.lc-emphasis', presets.slice(2));
      if (activePreset >= 0) weights = presets[activePreset].weights;
      else if (activePreset === -2) { activePreset = 0; weights = actual; }
      render();
    }
    panel.select('.lc-cross').on('click', () => {
      weights = rebalance(actual, 2, switchAt / 100, actual);
      activePreset = -2;
      render();
    });
    function render() {
      panel.selectAll('.lc-presets button').attr('aria-pressed', d => presets.indexOf(d) === activePreset);
      faders.select('output').text((_, i) => fmt(weights[i]));
      faders.select('input').property('value', (_, i) => +(weights[i] * 100).toFixed(1))
        .attr('aria-valuetext', (_, i) => fmt(weights[i]));
      const ranked = rankings(weights);
      const items = ranked.slice(0, 6);
      const bars = panel.select('.lc-ranked').selectAll('li').data(items, d => d.name)
        .join(enter => {
          const item = enter.append('li');
          item.append('span').attr('class', 'lc-rank-index');
          item.append('span').attr('class', 'lc-rank-name');
          const lane = item.append('span').attr('class', 'lc-rank-lane').attr('aria-hidden', 'true');
          lane.append('span').attr('class', 'lc-rank-ink');
          lane.append('i');
          item.append('strong');
          item.append('span').attr('class', 'lc-lab-sr');
          return item;
        });
      bars.select('.lc-rank-index').text(d => String(d.rank).padStart(2, '0'));
      bars.select('.lc-rank-name').text(d => d.name);
      bars.select('.lc-rank-ink').style('width', d => scale(d.value) + '%');
      bars.select('.lc-rank-lane i').style('left', d => scale(baseline.get(d.name).value) + '%');
      bars.select('strong').text(d => fmt(d.value));
      bars.select('.lc-lab-sr').text(d => 'Recorded share ' + fmt(baseline.get(d.name).value));
      bars.attr('title', d => 'Recorded share ' + fmt(baseline.get(d.name).value) + ' · Your mix ' + fmt(d.value));
      const lead = ranked[0];
      const mover = items.reduce((a, b) => baseline.get(a.name).rank - a.rank >= baseline.get(b.name).rank - b.rank ? a : b);
      let insight = lead.name + ' leads at ' + fmt(lead.value) + '.';
      if (activePreset === 0) insight += ' Give each market a third to see which names move up.';
      else if (activePreset === -2) insight = 'At ' + switchAt + '% Japan, ' + lead.name + ' overtakes ' +
        observed[0].name + '. North America and Europe keep their recorded proportions relative to each other.';
      else if (baseline.get(mover.name).rank > mover.rank)
        insight += ' ' + mover.name + ' rises from #' + baseline.get(mover.name).rank + ' in the recorded mix to #' + mover.rank + '.';
      else insight += ' Its share in the recorded mix was ' + fmt(baseline.get(lead.name).value) + '.';
      panel.select('.lc-weight-finding').text(insight);
    }
    scope.on('change', changeScope);
    era.on('change', changeScope);
    changeScope();
  }

  window.mountLab = ({ rows, markets }) => {
    genreStudy(rows, markets);
    weightStudy(rows, markets);
  };
})();
