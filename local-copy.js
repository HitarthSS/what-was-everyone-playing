(() => {
'use strict';

const id = name => document.getElementById(name);
const markets = ['North America', 'Europe', 'Japan'];
const regions = [...markets, 'Other'];
const colors = ['var(--na)', 'var(--eu)', 'var(--jp)', 'var(--other)', 'var(--ink)'];
const fields = ['NA_Sales', 'EU_Sales', 'JP_Sales', 'Other_Sales', 'Global_Sales'];
const years = d3.range(1980, 2017);
const percent = d3.format('.0%');
const precise = d3.format('.1%');
const millions = value => value === 0 ? '0' : value < 100 ? d3.format(',')(value * 10000) : d3.format(',.2~f')(value / 100) + 'm';
const sumSales = rows => fields.map((_, i) => d3.sum(rows, row => row.v[i]));
const normalize = value => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const range = (node, values, selected) => {
  node.replaceChildren(...values.map(([value, label]) => new Option(label, value)));
  node.value = selected;
};
const button = (parent, text, handler) => {
  const node = document.createElement('button');
  node.type = 'button';
  node.textContent = text;
  node.addEventListener('click', handler);
  parent.append(node);
  return node;
};

const channels = {
  na: ['Landscape', 'a mountain landscape'],
  eu: ['Rally', 'a rally road'],
  jp: ['Night adventure', 'a night adventure']
};
const channelControls = [...document.querySelectorAll('[data-channel]')];
channelControls.forEach(control => control.addEventListener('click', () => {
  const code = control.dataset.channel;
  id('crt').src = 'local-copy-art.svg#' + code;
  id('crt').alt = 'Illustrated CRT and console showing ' + channels[code][1];
  id('channel-caption').textContent = channels[code][0];
  channelControls.forEach(candidate => candidate.setAttribute('aria-pressed', candidate === control));
}));
id('contents').querySelectorAll('a').forEach(link => link.addEventListener('click', () => { id('contents').open = false; }));

function chart(container, data, {color, label, onYear, selected, description, sharedEra = false}) {
  const node = id(container);
  const w = Math.max(298, node.clientWidth);
  const h = w > 620 ? 205 : 172;
  const x = d3.scaleLinear([1980, 2016], [42, w - 19]);
  const y = d3.scaleLinear([0, 1], [h - 32, 13]);
  const svg = d3.select(node).selectAll('svg').data([null]).join('svg')
    .attr('viewBox', [0, 0, w, h]).attr('role', 'img').attr('aria-label', description);
  svg.selectAll('*').remove();
  if (sharedEra) {
    svg.append('rect').attr('x', x(1995.5)).attr('width', x(2004.5) - x(1995.5))
      .attr('y', y(1)).attr('height', y(0) - y(1)).attr('fill', 'var(--soft)');
  }
  svg.append('g').attr('transform', 'translate(0,' + y(0) + ')').call(d3.axisBottom(x)
    .tickValues(w > 620 ? [1980, 1985, 1990, 1996, 2004, 2010, 2016] : [1980, 1990, 2000, 2010, 2016])
    .tickFormat(d3.format('d')).tickSizeOuter(0));
  svg.append('g').attr('transform', 'translate(42,0)').call(d3.axisLeft(y)
    .tickValues([0, .25, .5, .75, 1]).tickFormat(percent).tickSize(-(w - 61)).tickSizeOuter(0))
    .attr('class', 'grid-axis');
  svg.append('line').attr('x1', x(selected)).attr('x2', x(selected)).attr('y1', y(1)).attr('y2', y(0)).attr('class', 'year-rule');
  svg.append('path').datum(data).attr('fill', 'none').attr('stroke', color).attr('stroke-width', 2.3)
    .attr('d', d3.line().defined(item => item.value !== null).x(item => x(item.year)).y(item => y(item.value)));
  const points = svg.selectAll('circle').data(data.filter(item => item.value !== null)).join('circle')
    .attr('cx', item => x(item.year)).attr('cy', item => y(item.value)).attr('r', item => item.year === selected ? 5 : 2.6)
    .attr('fill', color);
  points.append('title').text(item => item.year + ': ' + label(item));
  svg.on('click', event => {
    const [clickX] = d3.pointer(event, svg.node());
    onYear(Math.max(1980, Math.min(2016, Math.round(x.invert(clickX)))));
  }).attr('class', 'selectable-chart');
}

function prepare(rows) {
  const annual = d3.rollup(rows, cohort => {
    const games = d3.groups(cohort, row => row.title).map(([title, records]) => ({
      title, year: records[0].year, v: sumSales(records), platforms: [...new Set(records.map(row => row.platform))],
      genre: d3.greatest(d3.rollup(records, items => d3.sum(items, row => row.v[4]), row => row.genre), entry => entry[1])[0]
    }));
    const orders = fields.map((_, i) => games.filter(game => game.v[i] > 0)
      .sort((a, b) => b.v[i] - a.v[i] || d3.ascending(a.title, b.title)));
    const ranks = orders.map((list, i) => {
      let rank = 1;
      return new Map(list.map((game, index) => {
        if (game.v[i] !== list[index - 1]?.v[i]) rank = index + 1;
        return [game.title, rank];
      }));
    });
    return {games, orders, ranks, v: sumSales(cohort)};
  }, row => row.year);
  const all = Array.from(annual.values()).flatMap(cohort => cohort.games);
  all.forEach(game => {
    game.search = normalize(game.title);
    game.total = d3.sum(game.v.slice(0, 3));
    game.share = game.v.slice(0, 3).map(value => game.total ? value / game.total : 0);
    game.largest = d3.max(game.share);
  });
  return {annual, all};
}

function mountRankings(annual) {
  const select = id('rank-year');
  const pair = id('pair');
  const depth = id('top-n');
  const details = id('ranking-details');
  range(select, years.map(year => [year, year]), 2012);
  let market = 4;
  const tabs = [...regions, 'Worldwide'].map((region, i) => button(id('rank-tabs'), region, () => {
    market = i;
    render();
  }));
  const overlaps = (year, a, b, n) => {
    const {orders, ranks} = annual.get(year);
    const first = orders[a].filter(game => ranks[a].get(game.title) <= n);
    const second = orders[b].filter(game => ranks[b].get(game.title) <= n);
    const names = new Set(second.map(game => game.title));
    const shared = first.filter(game => names.has(game.title));
    const union = first.length + second.length - shared.length;
    return {year, shared, union, value: first.length && second.length ? shared.length / union : null};
  };
  function render() {
    const year = +select.value;
    const [a, b] = pair.value.split(',').map(Number);
    const n = +depth.value;
    id('overlap-label').textContent = 'Share of titles on both top-' + n + ' lists';
    id('rank-summary').textContent = 'Explore the ' + year + ' rankings';
    id('volume-year').textContent = year + ' releases.';
    const data = years.map(y => overlaps(y, a, b, n));
    const match = data[year - 1980];
    chart('rank-trend', data, {
      color: 'var(--red)', label: item => percent(item.value), selected: year, sharedEra: true,
      description: 'Share of distinct titles on both top lists, by release year',
      onYear: value => openYear(value)
    });
    const local = match.shared.slice(0, 4).map(game => game.title).join(', ');
    id('overlap-note').textContent = (match.value === null
      ? year + ': At least one market has no titles with positive sales.'
      : year + ': ' + match.shared.length + ' of ' + match.union + ' distinct titles appeared on both lists.' + (local ? ' Shared titles include ' + local + '.' : ''));
    const periods = [[1996, 2004], [2005, 2016]];
    document.querySelectorAll('#period-summary output').forEach((output, i) => {
      const [first, last] = periods[i];
      const median = d3.median(data.filter(point => point.year >= first && point.year <= last && point.value !== null), point => point.value);
      output.textContent = median == null ? '—' : percent(median);
    });
    tabs.forEach((tab, i) => tab.setAttribute('aria-pressed', i === market));
    const {orders, ranks, v} = annual.get(year);
    const global = orders[4][0];
    const featured = [global, orders[a][0], orders[b][0]].filter(Boolean);
    const ordered = orders[market];
    const keep = [...new Set([...ordered.slice(0, 4), ...featured])];
    keep.sort((a, b) => b.v[market] - a.v[market] || d3.ascending(a.title, b.title));
    id('rank-name').textContent = year + ' / ' + [...regions, 'Worldwide'][market];
    const max = global.v[4];
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const list = d3.select('#rank-bars').selectAll('.rank-row');
    const prior = new Map(list.nodes().map(node => [node, node.offsetTop]));
    const bars = list.data(keep, game => game.title).join(enter => {
      const row = enter.append('div').attr('class', 'rank-row');
      row.append('b').attr('class', 'rank-pos');
      row.append('div').attr('class', 'rank-title').append('span');
      row.select('.rank-title').append('i');
      row.append('strong');
      return row;
    }).order();
    bars.classed('featured', game => featured.includes(game));
    bars.select('.rank-pos').text(game => ranks[market].has(game.title) ? '#' + ranks[market].get(game.title) : '—');
    bars.select('.rank-title span').text(game => game.title);
    const marks = bars.select('.rank-title i').interrupt().style('background', colors[market]);
    const moving = reduce ? marks : marks.transition().duration(320);
    moving.style('width', game => Math.min(100, game.v[market] / max * 100) + '%');
    bars.select('strong').text(game => millions(game.v[market]));
    if (!reduce) bars.nodes().forEach(node => {
      const shift = prior.has(node) ? prior.get(node) - node.offsetTop : 0;
      node.getAnimations().forEach(animation => animation.cancel());
      if (shift) node.animate([{transform: 'translateY(' + shift + 'px)'}, {transform: 'none'}], {
        duration: 280, easing: 'ease-out'
      });
    });
    const localRank = ranks[market].get(global.title);
    id('rank-note').textContent = market === 4 ? 'Switch markets to follow ' + global.title + ', the worldwide #1.'
      : localRank ? global.title + ' leads worldwide and ranks #' + localRank + ' on this chart.'
      : global.title + ' leads worldwide. This market records zero copies for that title.';
    const total = d3.sum(v.slice(0, 4));
    const volumes = d3.select('#volume').selectAll('span').data(v.slice(0, 4)).join('span')
      .style('width', value => value / total * 100 + '%')
      .style('background', (_, i) => colors[i]).text(value => value / total >= .095 ? percent(value / total) : '');
    volumes.attr('title', (value, i) => regions[i] + ', ' + millions(value) + ' copies');
    d3.select('#volume-key').selectAll('span').data(regions).join('span').style('--region', (_, i) => colors[i])
      .text((region, i) => region + ' ' + precise(v[i] / total));
  }
  function openYear(year) {
    select.value = year;
    details.open = true;
    render();
  }
  select.addEventListener('change', () => openYear(+select.value));
  [pair, depth].forEach(control => control.addEventListener('change', render));
  new ResizeObserver(render).observe(id('rank-trend'));
  render();
  return year => {
    market = 4;
    openYear(year);
    details.querySelector('summary').focus();
  };
}

function mountAgreement(annual, inspectYear) {
  const data = years.filter(year => year >= 1996).map(year => {
    const {orders, ranks} = annual.get(year);
    const leaders = orders[4].filter(game => ranks[4].get(game.title) === 1);
    const count = d3.max(leaders, game => ranks.slice(0, 3).filter(rank => rank.get(game.title) === 1).length);
    return {year, count};
  });
  const correct = data.filter(item => item.count === 3).length;
  const guess = id('guess');
  const reveal = id('unseal');
  const result = id('record-result');
  guess.addEventListener('input', () => { id('guess-num').textContent = guess.value; });
  reveal.addEventListener('click', () => {
    const score = document.createElement('strong');
    score.textContent = correct + ' of 21';
    const context = +guess.value === correct ? ' You guessed it.' : ' You guessed ' + guess.value + '.';
    result.hidden = false;
    id('result-text').replaceChildren(score, context + ' All three were Pokémon releases.');
    reveal.setAttribute('aria-expanded', 'true');
  });
  id('guess-again').addEventListener('click', () => {
    result.hidden = true;
    reveal.setAttribute('aria-expanded', 'false');
    guess.focus();
  });
  data.forEach(({year, count}) => {
    const tab = button(id('year-record'), '', () => inspectYear(year));
    tab.dataset.year = year;
    tab.setAttribute('aria-label', year + ', ' + count + ' of three markets matched. Explore this year.');
    const marks = document.createElement('span');
    marks.setAttribute('aria-hidden', 'true');
    marks.textContent = '●'.repeat(count) + '○'.repeat(3 - count);
    tab.append(marks, String(year));
  });
}

function mountLibrary(annual, all) {
  const ordered = [...all].sort((a, b) => b.v[4] - a.v[4]);
  const picks = ['Pokémon Yellow: Special Pikachu Edition', 'Halo 4', 'Animal Crossing: New Leaf', 'FIFA Soccer 13'];
  const input = id('lookup');
  let selected;
  let guess = null;
  const benchmark = id('benchmark');
  const result = id('audience-result');
  const shelf = id('matches');
  function select(game, reveal = false) {
    selected = game;
    guess = null;
    result.hidden = !reveal;
    id('audience-guess').hidden = reveal;
    id('game-name').textContent = game.title;
    id('game-year').textContent = game.year;
    id('game-meta').textContent = 'Source genre: ' + game.genre + ' / ' + game.platforms.join(', ') + ' / ' + millions(game.v[4]) + ' worldwide';
    input.value = '';
    shelf.replaceChildren();
    if (reveal) render();
  }
  function render() {
    const current = selected;
    const cohort = annual.get(current.year);
    const others = cohort.games.filter(game => game !== current && game.total > 0);
    const similar = benchmark.value === 'genre' ? others.filter(game => game.genre === current.genre)
      : benchmark.value === 'size' ? others.filter(game => (game.v[4] >= 100) === (current.v[4] >= 100)) : cohort.games;
    const counts = sumSales(similar).slice(0, 3);
    const total = d3.sum(counts);
    const shares = counts.map(value => total ? value / total : 0);
    const largest = markets.filter((_, i) => current.share[i] === current.largest);
    id('audience-answer').textContent = !current.total ? 'No sales recorded in the three selected markets.'
      : (guess === null ? '' : largest.includes(markets[guess]) ? 'You got it. ' : 'You picked ' + markets[guess] + '. ')
        + largest.join(' and ') + (largest.length > 1 ? ' tied for the largest share.' : ' had the largest share.');
    const rounded = current.share.map(value => Math.floor(value * 100));
    d3.range(3).sort((a,b) => current.share[b] * 100 - rounded[b] - (current.share[a] * 100 - rounded[a]))
      .slice(0, current.total ? 100 - d3.sum(rounded) : 0).forEach(i => { rounded[i]++; });
    d3.select('#discs').selectAll('i').data(rounded.flatMap((count,i) => d3.range(count).map(() => i))).join('i')
      .attr('aria-hidden', 'true').style('--disc', i => colors[i]);
    id('disc-caption').textContent = current.total ? '100 discs. Each represents about 1% of copies sold in the three markets.' : 'The three-market share is unavailable.';
    const rows = d3.select('#local-ranks').selectAll('tr').data(markets).join('tr');
    rows.selectAll('td').data((region, i) => [
      region, millions(current.v[i]), current.total ? precise(current.share[i]) : '—',
      total ? precise(shares[i]) : '—', cohort.ranks[i].has(current.title) ? '#' + cohort.ranks[i].get(current.title) : '—'
    ]).join('td').text(value => value);
    const delta = current.share.map((share, i) => share - shares[i]);
    const i = d3.maxIndex(delta);
    const benchmarkName = benchmark.options[benchmark.selectedIndex].textContent.toLowerCase();
    id('audience-note').textContent = current.total && total
      ? markets[i] + ' accounts for ' + precise(current.share[i]) + ' of this title’s three-market copies, versus ' + precise(shares[i]) + ' for ' + benchmarkName + '.'
      : 'There are no comparable positive sales for this benchmark.';
    const comparable = others.filter(game => game.v[4] >= Math.max(40, current.v[4] / 10));
    const contrast = d3.greatest(comparable, game => d3.sum(game.share.map((share,k) => Math.abs(share - current.share[k]))));
    const next = id('counterpart');
    next.hidden = !contrast;
    if (contrast) {
      next.textContent = 'Same release year, different audience: ' + contrast.title + ' →';
      next.onclick = () => select(contrast);
    }
  }
  function show(index) {
    guess = index;
    result.hidden = false;
    id('audience-guess').hidden = true;
    render();
    id('audience-answer').focus({preventScroll: true});
  }
  function find() {
    const query = normalize(input.value);
    shelf.replaceChildren();
    if (!query) return;
    const words = query.split(' ');
    const found = ordered.filter(game => words.every(word => game.search.includes(word)));
    found.sort((a,b) => Number(b.search.startsWith(query)) - Number(a.search.startsWith(query)));
    found.slice(0, 7).forEach(game => button(shelf, game.title + ' · ' + game.year, () => {
      select(game);
      id('game-name').focus();
    }));
    if (!found.length) shelf.textContent = 'No matching titles. Try part of a title, or choose a shelf pick.';
  }
  input.addEventListener('input', find);
  input.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown') { event.preventDefault(); shelf.firstElementChild?.focus(); }
    if (event.key === 'Enter') shelf.firstElementChild?.click();
    if (event.key === 'Escape') shelf.replaceChildren();
  });
  shelf.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const next = event.key === 'ArrowDown' ? event.target.nextElementSibling : event.target.previousElementSibling;
      (next || input).focus();
    }
  });
  benchmark.addEventListener('change', render);
  markets.forEach((region, i) => button(id('audience-choices'), region, () => show(i)));
  id('audience-skip').addEventListener('click', () => show(null));
  picks.forEach(title => {
    const game = ordered.find(candidate => candidate.title === title);
    if (game) button(id('picks'), title.split(':')[0], () => select(game));
  });
  select(ordered.find(game => game.title === 'FIFA Soccer 13'));
  return (title, year) => {
    const game = annual.get(+year)?.games.find(candidate => candidate.title === title);
    if (game) { select(game); id('personal').scrollIntoView(); }
  };
}

async function start() {
  const raw = location.protocol === 'file:'
    ? await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'data/vgsales-local.js';
      script.onload = () => resolve(d3.csvParse(window.gameSalesCsv));
      script.onerror = reject;
      document.head.append(script);
    }) : await d3.csv('data/vgsales.csv');
  const rows = raw.filter(row => +row.Year >= 1980 && +row.Year <= 2016).map(row => ({
    year: +row.Year, title: row.Name, platform: row.Platform, genre: row.Genre,
    v: fields.map(field => Math.round(+row[field] * 100))
  }));
  const {annual, all} = prepare(rows);
  const explore = mountLibrary(annual, all);
  const inspectYear = mountRankings(annual);
  mountAgreement(annual, inspectYear);
  const LC = {rows, markets, explore};
  window.mountConsole(LC);
  window.mountLab(LC);
  function followLabLink() { if (location.hash === '#lab') id('lab').open = true; }
  window.addEventListener('hashchange', followLabLink);
  followLabLink();
}
start().catch(error => {
  console.error(error);
  id('data-error').hidden = false;
  id('data-error').textContent = 'A chart could not load. Reload to try again.';
});
})();
