'use strict';

window.mountConsole = function mountConsole(LC) {
  const root = d3.select('#console-study');
  const markets = LC.markets;
  const inks = ['var(--na)', 'var(--eu)', 'var(--jp)'];
  const shapes = ['●', '■', '◆'];
  const byYear = d3.group(LC.rows, r => r.year);
  const platformNames = { '2600': 'Atari 2600', NES: 'Nintendo Entertainment System', GB: 'Game Boy', SNES: 'Super Nintendo', PS: 'PlayStation', PS2: 'PlayStation 2', Wii: 'Wii', X360: 'Xbox 360', PS3: 'PlayStation 3', PS4: 'PlayStation 4' };
  const nameOf = key => platformNames[key] || key;
  const copies = n => d3.format(',.2f')(n / 100) + 'M';
  const calendar = Array.from(byYear, ([year, rows]) => {
    const platforms = Array.from(d3.group(rows, r => r.platform), ([name, records]) => ({
      name, records, sales: d3.range(5).map(i => d3.sum(records, r => r.v[i]))
    }));
    const leaders = d3.range(5).map(i => d3.greatest(platforms, p => p.sales[i]));
    const coverage = leaders.slice(0,3).every((p, i) => p.sales[i] > 0);
    const shared = coverage && new Set(leaders.slice(0,3).map(p => p.name)).size === 1;
    return { year, leaders, coverage, shared, top: leaders[4] };
  }).sort((a, b) => a.year - b.year);
  const years = calendar.filter(d => d.year >= 1996 && d.year <= 2004).map(d => {
    const titles = Array.from(d3.group(d.top.records, r => r.title), ([name, rows]) => ({
      name, genre: [...new Set(rows.map(r => r.genre))].join(' / '),
      v: d3.range(5).map(i => d3.sum(rows, r => r.v[i]))
    }));
    const winners = d3.range(5).map(i => {
      const max = d3.max(titles, g => g.v[i]);
      return titles.filter(g => g.v[i] === max).sort((a, b) => d3.ascending(a.name, b.name));
    });
    return { ...d, titles, winners, rank: (g, i) => 1 + d3.sum(titles, t => t.v[i] > g.v[i]) };
  });
  const entry = new Map(years.map(d => [d.year, d]));
  const rounds = [
    [1996, 'One disc travels west', 'Crash Bandicoot led PlayStation sales in North America and Europe. PaRappa the Rapper led in Japan, where the worldwide winner, Crash, ranked fourth.'],
    [1998, 'A winner in the sum', 'Follow the three paths. Each ends at a different game. Tekken 3 sold the most worldwide on PlayStation and finished second or third in each market here.'],
    [2001, 'The machine changes', 'PlayStation 2 overtook the older system for the 2001 releases in all three markets. Europe’s bestseller was a driving game. Japan’s was a role-playing game.'],
    [2003, 'First here, fiftieth there', 'Need for Speed Underground led PS2 sales in both North America and Europe. Among the same PS2 releases in Japan, forty-nine titles sold more copies.']
  ];
  root.html(`
    <figure class="lc-history">
      <figcaption><strong>Which platform sold the most games?</strong><span>Worldwide copies, grouped by release year · millions</span></figcaption>
      <svg class="lc-history-svg" role="img" aria-label="Each bar shows worldwide game sales for the leading platform of one release year. Rust bars mark years with the same leading platform across all three regions, grey bars indicate different leaders, and hatching shows insufficient regional sales."></svg>
      <div class="lc-history-key"><span>Shared platform leader</span><span>Different platform leaders</span><span>Incomplete coverage</span></div>
      <div class="lc-history-control"><label>Inspect a release year <input type="range" min="1980" max="2016" value="1998"></label><output></output></div><p class="lc-local-leaders"></p>
    </figure>
    <p class="lc-console-bridge">Between 1996 and 2004, the platform leading worldwide led each of the three markets as well. Count only games released on that platform and a different picture comes into focus.</p>
    <div class="lc-spread">
      <div class="lc-story-steps"></div>
      <figure class="lc-wiring">
        <figcaption><div><span class="lc-stamp">Bestsellers on the shared platform</span><h3 class="lc-machine-name"></h3></div><strong class="lc-current-year"></strong></figcaption>
        <div class="lc-year-nav" role="group" aria-label="Select a shared-platform release year"></div>
        <div class="lc-net">
          <svg class="lc-wires" aria-hidden="true"></svg>
          <div class="lc-port"><span class="lc-device"></span></div>
          <div class="lc-market-nodes" aria-label="Highlight one market"></div>
          <div class="lc-game-nodes"></div>
        </div>
        <div class="lc-wire-detail" aria-live="polite"></div>
        <p class="lc-legend">Follow a wire to the local #1. Select a market for copies and rank.</p>
      </figure>
    </div>
    <div class="lc-nine">
      <header><span class="lc-stamp">The full nine-year record</span><h3>Did the local picks line up?</h3><p class="lc-nine-summary"></p></header>
      <div><div class="lc-nine-matrix"></div>
      <p class="lc-nine-detail" aria-live="polite"></p></div>
    </div>
    <section class="lc-overlap">
      <header><h3>What about the rest of the shelf?</h3><label>Compare <select aria-label="Number of top titles to compare"><option value="5">Top 5 titles</option><option value="10" selected>Top 10 titles</option><option value="20">Top 20 titles</option></select></label></header>
      <p>For each pair of markets, divide the number of titles on both lists by the number on either list. A 100% overlap means identical lists. Select a cell to see the games they shared.</p>
      <p class="lc-overlap-comparison"></p><div class="lc-overlap-grid"></div><p class="lc-overlap-detail" aria-live="polite"></p>
    </section>`);

  const history = root.select('.lc-history-svg');
  const historyRange = root.select('.lc-history input');
  const historyOutput = root.select('.lc-history output');
  const hatch = history.append('defs').append('pattern').attr('id','lc-uncovered')
    .attr('width',5).attr('height',5).attr('patternUnits','userSpaceOnUse');
  hatch.append('path').attr('d','M-1,1L1,-1 M0,5L5,0 M4,6L6,4');
  const historyBars = history.append('g');
  const historyGrid = history.append('g');
  const historyText = history.append('g');
  const yScale = d3.scaleLinear().domain([0, 225]).range([136, 18]);
  let historyYear = 1998;
  function inspectHistory(year) {
    historyYear = year;
    const d = calendar.find(d => d.year === year);
    historyRange.property('value', year);
    historyOutput.text(year + ' · ' + nameOf(d.top.name) + ' · ' + copies(d.top.sales[4]) + ' copies');
    root.select('.lc-local-leaders').text(markets.map((m,i) => {
      const leader = d.leaders[i];
      return m + ' · ' + (leader.sales[i] ? nameOf(leader.name) : 'no positive sales recorded');
    }).join('   /   '));
    historyBars.selectAll('rect').classed('selected', r => year === r.year);
  }
  function drawHistory() {
    const width = history.node().clientWidth;
    if (!width) return;
    history.attr('viewBox', [0, 0, width, 165]);
    const x = d3.scaleBand(calendar.map(d => d.year), [32, width - 6]).paddingInner(0.12);
    historyGrid.selectAll('line').data([0, 100, 200]).join('line')
      .attr('x1', 30).attr('x2', width - 4).attr('y1', yScale).attr('y2', yScale);
    historyGrid.selectAll('text').data([0, 100, 200]).join('text')
      .attr('x', 26).attr('y', d => yScale(d) + 4).attr('text-anchor', 'end').text(d => d);
    historyGrid.lower();
    const bars = historyBars.selectAll('rect').data(calendar).join('rect')
      .attr('x', d => x(d.year)).attr('width', x.bandwidth())
      .attr('y', d => yScale(d.top.sales[4] / 100))
      .attr('height', d => yScale(0) - yScale(d.top.sales[4] / 100))
      .classed('shared', d => d.shared).classed('uncovered', d => !d.coverage)
      .on('click', (event, d) => inspectHistory(d.year))
      .on('pointerenter', (event, d) => { if (event.pointerType === 'mouse') inspectHistory(d.year); });
    bars.selectAll('title').data(d => [d]).join('title').text(d => d.year + ' · ' + nameOf(d.top.name) + ' · ' + copies(d.top.sales[4]));
    const labels = width < 550 ? [1980, 1996, 2004, 2016] : [1980, 1985, 1990, 1996, 2004, 2010, 2016];
    historyText.selectAll('text').data(labels).join('text').attr('x', d => x(d) + x.bandwidth() / 2)
      .attr('y', 155).attr('text-anchor', d => d === 1980 ? 'start' : d === 2016 ? 'end' : 'middle').text(d => d);
    inspectHistory(historyYear);
  }
  historyRange.on('input', function() { inspectHistory(+this.value); });
  new ResizeObserver(drawHistory).observe(history.node());
  drawHistory();

  let year = years[0].year;
  let market = null;
  const nav = root.select('.lc-year-nav');
  const arrow = (label, delta) => nav.append('button').attr('type', 'button').attr('aria-label', label)
    .text(delta < 0 ? '←' : '→').on('click', () => pickYear(year + delta));
  const prev = arrow('Previous release year', -1);
  const yearButtons = nav.selectAll('.lc-year-option').data(years).join('button').attr('type','button')
    .attr('class','lc-year-option').attr('aria-label', d => 'Show ' + d.year + ' releases')
    .text(d => '’' + String(d.year).slice(-2)).on('click', (_, d) => pickYear(d.year));
  const next = arrow('Next release year', 1);
  const diagram = root.select('.lc-net');
  const marketNodes = root.select('.lc-market-nodes').selectAll('button').data(markets).join('button')
    .attr('type','button').attr('class','lc-market').style('--wire', (_, i) => inks[i])
    .on('click', (_, label) => { const index = markets.indexOf(label); market = market === index ? null : index; render(); });
  marketNodes.append('span').attr('aria-hidden','true').text((_, i) => shapes[i]);
  marketNodes.append('span').text(d => d);
  const detail = root.select('.lc-wire-detail');
  const trace = root.select('.lc-wires');
  const stepNodes = root.select('.lc-story-steps').selectAll('section').data(rounds).join('section')
    .attr('class','lc-story-step').attr('data-year',d => d[0]);
  stepNodes.append('p').attr('class','lc-step-year').text(d => d[0]);
  stepNodes.append('h3').text(d => d[1]);
  stepNodes.append('p').text(d => d[2]);

  function drawWires() {
    const {x, y, width, height} = diagram.node().getBoundingClientRect();
    if (!width || !height) return;
    trace.attr('viewBox',[0,0,width,height]);
    const endpoints = (el, end) => {
      const r = el.getBoundingClientRect();
      return [r.x - x + (end ? r.width : 0), r.y - y + r.height / 2];
    };
    const device = diagram.select('.lc-device').node();
    const showDevice = !!device.offsetWidth;
    const destinations = diagram.selectAll('.lc-game').nodes();
    const edges = [];
    marketNodes.each(function(label, i) {
      if (showDevice) edges.push({ i, from: endpoints(device,true), to: endpoints(this,false) });
      for (const node of destinations) {
        if (node.__data__.indexes.includes(i)) edges.push({ i, from: endpoints(this,true), to: endpoints(node,false) });
      }
    });
    trace.selectAll('path').data(edges).join('path')
      .attr('d', e => {
        const [x1,y1] = e.from, [x2,y2] = e.to;
        const mid = (x1 + x2) / 2;
        return 'M' + x1 + ',' + y1 + ' C' + mid + ',' + y1 + ' ' + mid + ',' + y2 + ' ' + x2 + ',' + y2;
      })
      .attr('fill','none').attr('stroke', e => inks[e.i]).attr('stroke-width',2)
      .attr('opacity', e => market == null || market === e.i ? 1 : .15);
  }

  function pickYear(value) {
    if (!entry.has(value)) return;
    year = value;
    render();
  }

  function render() {
    const d = entry.get(year);
    yearButtons.attr('aria-pressed', e => e.year === year);
    prev.property('disabled', year === years[0].year);
    next.property('disabled', year === years.at(-1).year);
    root.select('.lc-current-year').text(year);
    root.select('.lc-machine-name').text(nameOf(d.top.name));
    root.select('.lc-device').attr('data-model',d.top.name)
      .attr('role','img').attr('aria-label',nameOf(d.top.name) + ' console');
    marketNodes.attr('aria-pressed', (_, i) => i === market);
    const gameMap = new Map();
    d.winners.slice(0,3).forEach((local,i) => local.forEach(game => {
      if (!gameMap.has(game.name)) gameMap.set(game.name, { game, indexes: [] });
      gameMap.get(game.name).indexes.push(i);
    }));
    const g = diagram.select('.lc-game-nodes').selectAll('button').data([...gameMap.values()], g => g.game.name)
      .join(enter => {
        const button = enter.append('button').attr('type','button').attr('class','lc-game');
        button.append('strong');
        button.append('small');
        return button;
      })
      .classed('lc-muted', g => market != null && !g.indexes.includes(market))
      .attr('aria-label', g => 'Explore ' + g.game.name + ', ' + year + ', across all consoles')
      .on('click', (_, g) => LC.explore(g.game.name, year));
    g.select('strong').text(g => g.game.name);
    g.select('small').text(g => g.game.genre + (g.indexes.length > 1 ? ' · shared #1' : ''));
    detail.selectAll('*').remove();
    if (market == null) {
      detail.append('span').attr('class','lc-stamp').text('Worldwide #1 on ' + nameOf(d.top.name));
      detail.append('strong').text(d.winners[4].map(g => g.name).join(' / '));
      detail.append('span').text(copies(d.winners[4][0].v[4]) + ' worldwide copies · Local ranks in NA / EU / JP: ' +
        d.winners[4].map(g => [0,1,2].map(i => '#' + d.rank(g,i)).join(' / ')).join('; '));
    } else {
      const gs = d.winners[market];
      detail.append('span').attr('class','lc-stamp').text(markets[market] + ' · ' + nameOf(d.top.name) + ' releases');
      detail.append('strong').text(gs.map(g => g.name).join(' / '));
      detail.append('span').text(copies(gs[0].v[market]) + ' copies in this market · ' +
        gs.map(g => '#' + d.rank(g,4)).join(' / ') + ' worldwide on this platform');
    }
    drawWires();
  }
  new ResizeObserver(drawWires).observe(diagram.node());
  let activeStep = null;
  let frame = 0;
  function trackScroll() {
    frame = 0;
    const target = innerHeight * .53;
    const steps = stepNodes.nodes();
    const group = root.select('.lc-spread').node().getBoundingClientRect();
    if (group.top > target || group.bottom < target) { activeStep = null; return; }
    let current = steps[0];
    for (const step of steps) if (step.getBoundingClientRect().top <= target) current = step;
    if (current !== activeStep) {
      activeStep = current;
      pickYear(+current.dataset.year);
    }
  }
  function scheduleScroll() {
    if (!frame) frame = requestAnimationFrame(trackScroll);
  }
  window.addEventListener('scroll', scheduleScroll, { passive:true });
  window.addEventListener('resize', scheduleScroll);
  render();
  scheduleScroll();

  const unanimous = years.filter(d => d.winners[0].some(g => d.winners[1].includes(g) && d.winners[2].includes(g))).length;
  const split = years.filter(d => new Set(d.winners.slice(0,3).flat().map(g => g.name)).size === 3).length;
  root.select('.lc-nine-summary').text('All three picked the same game in ' + unanimous + ' of nine years. In ' + split + ' years, each market picked a different title.');
  const matrix = root.select('.lc-nine-matrix').append('table');
  matrix.append('caption').text('Filled marks show where the worldwide #1 on the shared console also led a market.');
  const hrow = matrix.append('thead').append('tr');
  hrow.append('th').attr('scope','col').text('Market');
  const cols = hrow.selectAll('.lc-nine-head').data(years).join('th').attr('scope','col').attr('class','lc-nine-head');
  const inspection = root.select('.lc-nine-detail');
  function readColumn(d) {
    cols.select('button').attr('aria-pressed', c => c.year === d.year);
    inspection.text(d.year + ' · ' + markets.map((m,i) => m + ': ' + d.winners[i].map(g => g.name).join(' / ')).join(' · '));
  }
  cols.append('button').attr('type','button').attr('aria-label',d => 'Read the three bestselling titles for ' + d.year)
    .text(d => '’'+String(d.year).slice(-2)).on('click', (_, d) => readColumn(d));
  const trs = matrix.append('tbody').selectAll('tr').data(markets).join('tr');
  trs.append('th').attr('scope','row').text(d => d);
  trs.each(function(m, i) {
    const cells = d3.select(this).selectAll('td').data(years).join('td');
    cells.each(function(d) {
      const same = d.winners[i].some(g => d.winners[4].includes(g));
      const description = d.winners[i].map(g => g.name).join(' / ') + ' · ' + (same ? 'matches worldwide #1' : 'different from worldwide #1');
      d3.select(this).attr('title',description).attr('aria-label',description)
        .style('color',same ? inks[i] : null).text(same ? shapes[i] : '–');
    });
  });
  readColumn(entry.get(1998));

  const overlap = root.select('.lc-overlap');
  const grid = overlap.select('.lc-overlap-grid');
  const pairings = [[0,1], [0,2], [1,2]];
  const short = ['N. America', 'Europe', 'Japan'];
  let n = 10;
  let overlapYear = 1998;
  let overlapPair = 0;
  function paintOverlap() {
    const sets = new Map(years.map(year => {
      const lists = d3.range(3).map(i => {
        const ranked = year.titles.filter(g => g.v[i] > 0).sort((a,b) => b.v[i] - a.v[i]);
        const cutoff = ranked[Math.min(n, ranked.length)-1].v[i];
        return new Set(ranked.filter(g => g.v[i] >= cutoff).map(g => g.name));
      });
      return [year.year, lists];
    }));
    grid.selectAll('*').remove();
    grid.append('span').text('Release year');
    grid.selectAll('small').data(years).join('small').text(y => '’' + String(y.year).slice(-2));
    const averages = [];
    for (const [p,[a,b]] of pairings.entries()) {
      const similarities = [];
      grid.append('span').text(short[a] + ' / ' + short[b]);
      years.forEach(y => {
        const lists = sets.get(y.year);
        const both = [...lists[a]].filter(name => lists[b].has(name));
        const union = new Set([...lists[a],...lists[b]]).size;
        similarities.push(both.length / union);
        const share = d3.format('.0%')(both.length / union);
        const picked = y.year === overlapYear && overlapPair === p;
        const button = grid.append('button').attr('type','button').style('--value',share).text(share)
          .attr('aria-pressed',picked).attr('aria-label',y.year + ', ' + markets[a] + ' and ' + markets[b] + ', ' + share + ' overlap');
        const show = () => {
          grid.selectAll('button').attr('aria-pressed',false);
          button.attr('aria-pressed',true);
          overlapYear = y.year;
          overlapPair = p;
          overlap.select('.lc-overlap-detail').text(y.year + ' · ' + nameOf(y.top.name) + ' · ' + markets[a] + ' and ' + markets[b] +
            ' shared ' + both.length + ' of ' + union + ' distinct titles in their top ' + n + ' lists (ties included).' +
            (both.length ? ' Shared titles: ' + both.join(', ') + '.' : ''));
        };
        button.on('click',show);
        if (picked) show();
      });
      averages.push(d3.format('.0%')(d3.mean(similarities)));
    }
    overlap.select('.lc-overlap-comparison').text('Across nine release years, North America and Europe averaged ' + averages[0] +
      ' overlap in their top ' + n + '. North America and Japan averaged ' + averages[1] + ', and Europe and Japan averaged ' + averages[2] + '.');
  }
  overlap.select('select').on('change',function() { n = +this.value; paintOverlap(); });
  paintOverlap();
};
