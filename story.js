const $ = id => document.getElementById(id);
const colors = ['#756bb8', '#aa9be7', '#e3d8fc'];
const years = d3.range(1980, 2017);
const copies = sales => sales < 1 ? d3.format(',.0f')(sales * 1000) + 'K' : d3.format(',.2~f')(sales) + 'M';
const count = d3.format(',d');
const percent = d3.format('.0%');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const bySales = (a, b) => a.sales - b.sales || a.title.localeCompare(b.title);

d3.csv('data/vgsales.csv', d => ({
  rank: d.Rank, year: +d.Year, title: d.Name, platform: d.Platform, genre: d.Genre, sales: +d.Global_Sales,
  tier: +d.Global_Sales < .25 ? 0 : +d.Global_Sales < 1 ? 1 : 2
})).then(rows => start(rows.filter(d => d.year >= 1980 && d.year <= 2016)))
  .catch(() => { $('error').textContent = 'The visualization could not load. Reload the page to try again.'; });

function start(rows) {
  const byYear = d3.group(rows.sort(bySales), d => d.year);
  const history = years.map(year => {
    const games = byYear.get(year);
    const tiers = [0, 0, 0];
    const counts = [0, 0, 0];
    for (const game of games) {
      tiers[game.tier] += game.sales;
      counts[game.tier]++;
    }
    return { year, tiers, counts, total: d3.sum(tiers), games: games.length };
  });

  let selected = 2008;
  let measure = 'copies';
  const historySvg = d3.select('#history');
  let historyScale;
  let historyLabel;
  function displayYear(year, duration = 0) {
    selected = year;
    $('history-year').value = year;
    $('year-value').textContent = year;
    $('unpack').firstChild.textContent = 'Unpack ' + year + ' ';
    const point = history[year - 1980];
    historyLabel(point, duration);
    const small = point.counts[0];
    $('tier-reading').innerHTML = 'Among ' + year + ' releases, games under 250K copies make up <strong>' + percent(small / point.games) + ' of releases</strong> and <strong>' + percent(point.tiers[0] / point.total) + ' of copies sold</strong>.';
    historySvg.attr('aria-label', year + ' releases: ' + copies(point.total) + ' estimated copies across ' + count(point.games) + ' releases.');
  }

  const grid = historySvg.append('g');
  const bands = historySvg.append('g').selectAll('g.band').data(history).join('g').attr('class', 'band');
  const tickLayer = historySvg.append('g');
  const unitLabel = historySvg.append('text').attr('class', 'axis-text').attr('y', 15);
  const outline = historySvg.append('rect').attr('fill', 'none').attr('stroke', '#ff936b').attr('stroke-width', 2);
  const box = historySvg.append('g').attr('pointer-events', 'none');
  const backdrop = box.append('rect').attr('rx', 2).attr('fill', '#262336');
  const top = box.append('text').attr('class', 'signal-text').attr('y', 13);
  const sub = box.append('text').attr('class', 'axis-text').attr('y', 30);
  const stripe = historySvg.append('defs').append('pattern').attr('id', 'stripes').attr('patternUnits', 'userSpaceOnUse').attr('width', 1);
  stripe.append('line').attr('x2', 1).attr('stroke', '#262336').attr('stroke-opacity', .5);

  function move(selection, duration) {
    selection.interrupt();
    return duration ? selection.transition().duration(duration) : selection;
  }
  function drawHistory(duration = 0) {
    const { width, height } = $('history').getBoundingClientRect();
    const bottom = height - 34;
    const salesView = measure === 'copies';
    const x = d3.scaleBand(years, [width < 450 ? 33 : 45, width - 3]).paddingInner(.16);
    historyScale = d3.scaleQuantize([x.range()[0], x.range()[1]], years);
    const y = d3.scaleLinear([0, salesView ? 700 : 1500], [bottom, 48]);
    unitLabel.text(salesView ? 'Millions of copies' : 'Number of releases');
    stripe.attr('height', bottom - y(salesView ? 25 : 50)).attr('y', bottom);
    const gridValues = salesView ? [0, 200, 400, 600] : [0, 400, 800, 1200];
    grid.selectAll('line').data(gridValues).join('line').attr('class', 'gridline').attr('x1', x.range()[0]).attr('x2', width)
      .call(s => move(s, duration).attr('y1', y).attr('y2', y));
    grid.selectAll('text').data(gridValues).join('text').attr('class', 'axis-text').attr('x', x.range()[0] - 7)
      .attr('text-anchor', 'end').text(d => d3.format('~s')(d).replace('k', 'K')).call(s => move(s, duration).attr('y', d => y(d) + 4));
    bands.attr('transform', d => 'translate(' + x(d.year) + ',0)').each(function (point) {
      let amount = 0;
      const values = (salesView ? point.tiers : point.counts).map(value => {
        const before = amount;
        amount += value;
        return [before, amount];
      });
      const group = d3.select(this);
      group.selectAll('rect.part').data(values).join('rect').attr('class', 'part').attr('width', x.bandwidth())
        .attr('fill', (_, i) => colors[i]).call(s => move(s, duration).attr('y', d => y(d[1])).attr('height', d => y(d[0]) - y(d[1])));
      group.selectAll('rect.hatch').data([amount]).join('rect').attr('class', 'hatch').attr('width', x.bandwidth())
        .attr('fill', 'url(#stripes)').call(s => move(s, duration).attr('y', y).attr('height', d => bottom - y(d)));
    });
    const ticks = width < 450 ? [1980, 1990, 2000, 2016] : width < 620 ? [1980, 1990, 2000, 2010, 2016] : [1980, 1985, 1990, 1995, 2000, 2005, 2010, 2016];
    tickLayer.selectAll('text').data(ticks).join('text').attr('class', 'axis-text')
      .attr('x', d => x(d) + x.bandwidth() / 2).attr('y', bottom + 23).attr('text-anchor', d => d === 2016 ? 'end' : 'middle').text(d => d);
    historyLabel = (p, time) => {
      const px = x(p.year), py = y(salesView ? p.total : p.games);
      move(outline, time).attr('x', px - 1).attr('y', py - 1).attr('width', x.bandwidth() + 2).attr('height', bottom - py + 1);
      top.text(p.year + ' · ' + (salesView ? copies(p.total) : count(p.games)));
      sub.text(salesView ? count(p.games) + ' releases' : copies(p.total) + ' copies');
      const textWidth = Math.max(top.node().getComputedTextLength(), sub.node().getComputedTextLength());
      move(box, time).attr('transform', 'translate(' + Math.min(width - textWidth - 6, Math.max(x.range()[0], px)) + ',' + (py - 40) + ')');
      backdrop.attr('x', -3).attr('width', textWidth + 6).attr('height', 34);
    };
    displayYear(selected, duration);
  }
  for (const button of document.querySelectorAll('[data-measure]')) button.onclick = () => {
    measure = button.dataset.measure;
    for (const control of button.parentNode.children) control.setAttribute('aria-pressed', control === button);
    drawHistory(reducedMotion.matches ? 0 : 650);
  };
  historySvg.on('pointerdown', event => {
    historySvg.node().setPointerCapture(event.pointerId);
    displayYear(historyScale(d3.pointer(event, historySvg.node())[0]));
  }).on('pointermove', event => {
    if (event.buttons === 1) displayYear(historyScale(d3.pointer(event, historySvg.node())[0]));
  });
  $('history-year').oninput = event => displayYear(+event.target.value);

  for (const year of years) {
    $('year-a').add(new Option(year, year));
    $('year-b').add(new Option(year, year));
  }
  for (const genre of [...new Set(rows.map(d => d.genre))].sort()) $('genre').add(new Option(genre, genre));
  $('year-a').value = 2004;
  $('year-b').value = 2008;

  const stage = $('stage');
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  stage.prepend(canvas);
  const ctx = canvas.getContext('2d');
  const labels = d3.select('#cohorts');
  let cohorts, width, pitch, gridRows, volumeScale;
  let progress = 0;
  let fraction = .5;
  let animation;
  let opened = false;

  let pinned;
  function prepare(rebuildMenu = true) {
    width = stage.clientWidth;
    const genre = $('genre').value;
    cohorts = ['year-a', 'year-b'].map((id, index) => {
      const year = +$(id).value;
      const games = byYear.get(year).filter(d => genre === 'All genres' || d.genre === genre);
      const prefix = [0];
      for (const game of games) prefix.push(prefix.at(-1) + game.sales);
      return { year, games, prefix, total: prefix.at(-1), median: d3.median(games, d => d.sales), y: index * 160 };
    });
    if (rebuildMenu) {
      const follow = $('follow');
      follow.replaceChildren();
      const gamesByRank = new Map();
      for (const c of new Map(cohorts.map(c => [c.year, c])).values()) {
        const group = document.createElement('optgroup');
        group.label = c.year;
        for (const game of [...c.games].reverse()) {
          group.append(new Option(game.title + ' · ' + game.platform, game.rank));
          gamesByRank.set(game.rank, game);
        }
        follow.append(group);
      }
      if (!gamesByRank.has(pinned?.rank)) pinned = cohorts[1].games.at(-1) ?? cohorts[0].games.at(-1);
      follow.disabled = !pinned;
      if (pinned) follow.value = pinned.rank;
      follow.onchange = () => pinGame(gamesByRank.get(follow.value));
    }
    const usable = width - 8;
    const maxCount = Math.max(1, ...cohorts.map(c => c.games.length));
    gridRows = Math.max(1, Math.ceil(Math.sqrt(maxCount * 84 / usable)));
    pitch = Math.min(12, 84 / gridRows, usable / Math.ceil(maxCount / gridRows));
    volumeScale = d3.scaleLinear([0, d3.max(cohorts, c => c.total) || 1], [0, usable]);
    const scale = Math.min(devicePixelRatio, 2);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(328 * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    $('tip').hidden = true;
    labels.selectAll('g').remove();
    for (const c of cohorts) {
      const group = labels.append('g').attr('transform', 'translate(0,' + c.y + ')');
      group.append('text').attr('class', 'year-tag').attr('x', 3).attr('y', 33).text(c.year);
      group.append('text').attr('class', 'cohort-note').attr('x', 3).attr('y', 53)
        .text(count(c.games.length) + ' releases · ' + copies(c.total) + ' copies');
      group.append('text').attr('class', 'metric-text').attr('x', width - 4).attr('y', 31).attr('text-anchor', 'end')
        .text(c.games.length ? 'Median ' + copies(c.median) : 'No releases');
      c.bracket = group.append('path').attr('fill', 'none').attr('stroke', '#ff936b').attr('stroke-width', 1.4);
      c.rankLabel = group.append('text').attr('class', 'signal-text').attr('y', 156);
    }
    updateReading();
    describeGame();
    paint();
  }

  function describeGame() {
    const c = pinned && cohorts.find(c => c.year === pinned.year);
    $('release-reading').textContent = c ? pinned.title + ' accounts for ' + copies(pinned.sales) + ' copies (' + d3.format('.1%')(pinned.sales / c.total) + ' of this group’s sales). In the unfolded view it occupies one of ' + count(c.games.length) + ' squares.' : '';
  }
  function pinGame(game) {
    pinned = game;
    $('follow').value = game.rank;
    describeGame();
    paint();
  }
  function cutoff(c) {
    return Math.round(c.games.length * fraction);
  }
  function updateReading() {
    $('rank-value').textContent = percent(fraction);
    const copy = cohorts.filter(c => c.games.length).map(c => {
      const i = cutoff(c);
      return 'In ' + c.year + ', the lowest-selling ' + count(i) + ' releases account for ' + percent(c.prefix[i] / c.total) + ' of copies.';
    });
    $('reading').textContent = copy.join(' ') || 'Neither selected year has a recorded release in this genre.';
    $('cohorts-title').textContent = cohorts.map(c => c.year + ': ' + count(c.games.length) + ' releases, ' + copies(c.total) + ' copies' + (c.games.length ? ', median ' + copies(c.median) : '')).join('. ');
  }

  function paint() {
    ctx.clearRect(0, 0, width, 328);
    const p = d3.easeCubicInOut(progress);
    const gap = pitch * .18;
    for (const c of cohorts) {
      let frame;
      for (const [i, game] of c.games.entries()) {
        const left = volumeScale(c.prefix[i]);
        const col = Math.floor(i / gridRows);
        const row = i % gridRows;
        const x = 4 + left * (1 - p) + (col * pitch + gap / 2) * p;
        const y = c.y + 61 + 24 * (1 - p) + (row * pitch + gap / 2) * p;
        const w = volumeScale(game.sales) * (1 - p) + (pitch - gap) * p;
        const h = 34 * (1 - p) + (pitch - gap) * p;
        if (game === pinned) frame = [x, y, Math.max(1.5, w), h];
        ctx.fillStyle = colors[game.tier];
        if (p === 0) {
          const end = Math.round(volumeScale(c.prefix[i + 1]));
          ctx.fillRect(4 + Math.round(left), y, end - Math.round(left), h);
        } else ctx.fillRect(x, y, w, h);
      }
      if (frame) {
        const [x, y, w, h] = frame;
        ctx.strokeStyle = '#252135';
        ctx.lineWidth = 4;
        ctx.strokeRect(x, y, w, h);
        ctx.strokeStyle = '#ff936b';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, w, h);
      }
      const i = cutoff(c);
      const reach = volumeScale(c.prefix[i]) * (1 - p) + Math.ceil(i / gridRows) * pitch * p;
      const base = 124 + (gridRows * pitch - 58) * p;
      c.bracket.attr('d', i ? 'M4,' + (base - 4) + 'v4h' + reach + 'v-4' : '');
      const share = c.total ? percent(c.prefix[i] / c.total) : '';
      c.rankLabel.attr('x', 4).attr('y', Math.min(160, base + 16))
        .text(c.games.length ? 'Lowest ' + percent(fraction) + '  ·  ' + share + ' of copies' : '');
    }
    $('encoding').textContent = progress === 0 ? 'Each slice is one release. Its width shows copies sold.' : progress === 1 ?
      'One square per release, ordered from lowest to highest sales. Touch a square to identify a game.' :
      'The same releases are unfolding from sales-weighted slices into equal squares.';
    $('unfold').value = Math.round(progress * 100);
  }

  function animateOpen() {
    cancelAnimationFrame(animation);
    if (reducedMotion.matches) { progress = 1; paint(); return; }
    const startTime = performance.now();
    const from = progress;
    function frame(now) {
      progress = from + (1 - from) * Math.min(1, (now - startTime) / 1250);
      paint();
      if (progress < 1) animation = requestAnimationFrame(frame);
    }
    animation = requestAnimationFrame(frame);
  }
  $('unfold').oninput = event => {
    opened = true;
    cancelAnimationFrame(animation);
    progress = +event.target.value / 100;
    $('tip').hidden = true;
    paint();
  };
  $('rank').oninput = event => {
    fraction = +event.target.value / 100;
    updateReading();
    paint();
  };
  $('year-a').onchange = $('year-b').onchange = $('genre').onchange = () => prepare();
  $('unpack').onclick = () => {
    if (+$('year-a').value === selected) $('year-a').value = selected === 2004 ? 2008 : 2004;
    $('year-b').value = selected;
    $('genre').value = 'All genres';
    progress = 0;
    opened = false;
    cancelAnimationFrame(animation);
    prepare();
    reveal.unobserve(stage);
    reveal.observe(stage);
  };

  function identify(event) {
    const [mx, my] = d3.pointer(event, stage);
    const c = cohorts[my < 160 ? 0 : 1];
    const y = my - c.y - 61, x = mx - 4;
    let i = -1;
    if (progress === 1 && x >= 0 && y >= 0 && y < gridRows * pitch) {
      i = Math.floor(x / pitch) * gridRows + Math.floor(y / pitch);
    } else if (progress === 0 && x >= 0 && x < volumeScale(c.total) && y >= 24 && y <= 58) {
      i = d3.bisectRight(c.prefix, volumeScale.invert(x)) - 1;
    }
    const game = c.games[i];
    const tip = $('tip');
    tip.hidden = !game;
    if (game) {
      if (event.type === 'pointerdown') pinGame(game);
      tip.textContent = game.title + ' · ' + game.platform + ' · ' + copies(game.sales) + ' copies';
      tip.style.left = Math.max(0, Math.min(width - tip.offsetWidth, mx + 10)) + 'px';
      tip.style.top = Math.max(0, my - tip.offsetHeight - 9) + 'px';
    }
  }
  stage.addEventListener('pointermove', identify);
  stage.addEventListener('pointerdown', identify);
  stage.addEventListener('pointerleave', () => { $('tip').hidden = true; });

  for (const link of document.querySelectorAll('[data-genre]')) link.onclick = () => {
    $('year-a').value = 2004;
    $('year-b').value = 2008;
    $('genre').value = link.dataset.genre;
    progress = 1;
    opened = true;
    cancelAnimationFrame(animation);
    prepare();
  };

  new ResizeObserver(() => drawHistory()).observe($('history-plot'));
  new ResizeObserver(() => prepare(false)).observe(stage);
  drawHistory();
  prepare();
  const reveal = new IntersectionObserver(entries => {
    if (entries[0].isIntersecting && !opened) {
      opened = true;
      animateOpen();
    }
  }, { threshold: .65 });
  reveal.observe(stage);
}
