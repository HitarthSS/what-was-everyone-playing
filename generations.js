const id = key => document.getElementById(key);
const years = d3.range(1980, 2017);
const markets = { Global_Sales:'Worldwide', NA_Sales:'North America', EU_Sales:'Europe', JP_Sales:'Japan', Other_Sales:'Other regions' };
const regions = ['NA_Sales', 'EU_Sales', 'JP_Sales'];
const names = {PS:'PlayStation',PS2:'PlayStation 2',PS3:'PlayStation 3',PS4:'PlayStation 4',X360:'Xbox 360',XOne:'Xbox One',XB:'Xbox',GC:'GameCube',WiiU:'Wii U',N64:'Nintendo 64',DS:'Nintendo DS','3DS':'Nintendo 3DS',GB:'Game Boy',GBA:'Game Boy Advance',PSV:'PlayStation Vita','2600':'Atari 2600'};
const name = p => names[p] || p;
const colors = {
  '2600':'#fbbf24', NES:'#38bdf8', SNES:'#fb923c', GB:'#bef264', PC:'#cbd5e1',
  PS:'#e879f9', PS2:'#a78bfa', PS3:'#f9a8d4', Wii:'#5eead4', DS:'#fde047',
  X360:'#4ade80', '3DS':'#fdba74', PS4:'#60a5fa', XOne:'#fda4af'
};
const hue = platform => colors[platform] ?? '#94a3b8';
const dash = platform => ({NES:'7 4', SNES:'2 4', GB:'10 4', PS:'8 3 2 3', PS3:'7 4', DS:'2 4', '3DS':'2 4', PS4:'10 4'})[platform];
const copies = n => (n > 0 && n < 1) ? Math.round(n * 1000) + 'K' : d3.format(',.2~f')(n) + 'M';
const signed = n => n ? (n < 0 ? '−' : '+') + copies(Math.abs(n)) : '0';
const round = n => Math.round(n * 100) / 100;
const fraction = d3.format('.0%');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const at = (series, year) => series[year - 1980];
const moments = {
  1980: ['2600', 'The early sales records mostly cover North America.'],
  1982: ['2600', 'Pac-Man sold nearly eight million copies on Atari.'],
  1984: ['NES', 'Duck Hunt accounted for over half the copies sold by 1984 NES releases.'],
  1989: ['GB', 'Game Boy releases outsold every home console’s lineup.'],
  1996: ['PS', 'Nintendo’s handheld Pokémon games led all three markets while PlayStation led console sales.'],
  1998: ['PS', 'All three markets bought the most games for PlayStation, yet their shared bestseller ran on Game Boy.'],
  2001: ['PS2', 'All three markets switched to PlayStation 2 as their leading console.'],
  2004: ['PS2', 'PlayStation 2 led every market, yet Europe’s best-selling game ran on PC.'],
  2005: ['PS2', 'The PS2 still led worldwide as the handheld Nintendo DS pulled ahead in Europe and Japan.'],
  2006: ['Wii', 'Nintendo packed Wii Sports with the console in the U.S. and Europe and sold it separately in Japan.'],
  2008: ['Wii', 'Mario Kart Wii ranked second in Japan.'],
  2012: ['PS3', 'Animal Crossing had already sold three million copies in Japan before its U.S. and European release.'],
  2014: ['PS4', 'PS4 releases overtook PS3 releases in North America and Europe a year earlier than in Japan.'],
  2016: ['PS4', 'These releases had the least time to accumulate sales before the dataset ended.']
};

function splitChange(current, previous) {
  const total = round(current.sales - previous.sales);
  const hits = round(current.top - previous.top);
  return { total, parts: [hits, round(total - hits)] };
}

d3.csv('data/vgsales.csv').then(rows => {
  const dated = rows.filter(d => +d.Year >= 1980 && +d.Year <= 2016);
  const library = d3.group(dated, d => d.Platform, d => +d.Year);
  const profiles = Object.fromEntries(Object.keys(markets).map(key => [key, new Map([...library].map(([platform, releases]) =>
    [platform, years.map(year => {
      const games = releases.get(year) || [];
      const best = games.filter(game => +game[key] > 0).sort((a,b) => b[key] - a[key]).slice(0,3);
      return { year, games, best, top: round(d3.sum(best, d => +d[key])), sales: round(d3.sum(games, d => +d[key])) };
    })]
  ))]));
  run(profiles, dated);
}).catch(error => {
  console.error(error);
  id('status').textContent = 'The game sales could not load. Reload the page to try again.';
});

function run(profiles, releases) {
  const universe = [...profiles.Global_Sales.keys()];
  const timeline = id('timeline'), stage = timeline.querySelector('.timeline-stage');
  const compact = matchMedia('(max-width:780px)');
  const gamePanel = document.querySelector('.game-shares');
  gamePanel.open = !compact.matches;
  compact.addEventListener('change',e=>{ gamePanel.open = !e.matches; });
  const firstYear = years[0], lastYear = years.at(-1);
  for (const [key, label] of Object.entries(markets)) id('market').add(new Option(label, key));
  const eras = [
    [1980, ['2600','NES']], [1985, ['NES','SNES']], [1995, ['SNES','PS']],
    [2000, ['PS','PS2']], [2005, ['PS2','Wii','DS']], [2010, ['X360','PS3']],
    [2013, ['PS3','PS4']]
  ];
  let year = firstYear, market = 'Global_Sales', timer = null, pinned = null, prior = false;
  let x, active, geometry, focus, scrollFrame;
  const svg = d3.select('#chart');
  const clip = svg.append('defs').append('clipPath').attr('id','played-years').append('rect');
  const grid = svg.append('g');
  const paths = (group, width) => group.selectAll('path').data(universe).join('path')
    .attr('fill','none').attr('stroke',hue).attr('stroke-dasharray',dash)
    .attr('stroke-linecap','round').attr('stroke-width',width).attr('opacity',0);
  const lines = paths(svg.append('g'), 1.6);
  const bright = paths(svg.append('g').attr('clip-path','url(#played-years)'), 3);
  const peaks = svg.append('g'), axis = svg.append('g'), cursor = svg.append('g');
  const yearBand = cursor.append('rect').attr('fill','var(--accent)').attr('opacity',.09);
  const needle = cursor.append('line').attr('stroke','var(--accent)').attr('stroke-opacity',.7);
  const yearText = cursor.append('text').attr('class','annotation').attr('fill','var(--ink)').attr('text-anchor','middle');
  const points = cursor.append('g');
  const eventRing = cursor.append('circle').attr('r',8.5).attr('fill','none').attr('stroke','var(--ink)').attr('stroke-width',1.3);
  const callout = svg.append('g').attr('pointer-events','none');
  const contribution = callout.append('line').attr('stroke-width',7).attr('stroke-linecap','round');
  const caption = callout.append('text').attr('class','annotation');

  const series = (platform, key = market) => profiles[key].get(platform);
  const peak = (platform, key = market) => d3.greatest(series(platform,key), d => d.sales);
  const marketMax = Object.fromEntries(Object.keys(markets)
    .map(key => [key, d3.max(universe, platform => peak(platform,key).sales)]));
  const leaders = Object.fromEntries(Object.keys(markets).map(key => [key, new Set(years.map(y => leadingPlatform(key,y)))]));
  function segment(platform, key = market) {
    return at(series(platform,key),year);
  }
  function place(selection, moving, channel = 'position') {
    selection.interrupt(channel);
    return moving && !reducedMotion.matches ? selection.transition(channel).duration(290).ease(d3.easeCubicOut) : selection;
  }
  function pause() {
    clearInterval(timer); timer = null; id('play').textContent = 'Play timeline';
  }
  const scrollDistance = () => timeline.clientHeight - stage.offsetHeight;
  function seek(value, moving = false) {
    const next = Math.max(firstYear, Math.min(lastYear, value));
    if (year !== next) {
      pinned = null;
      prior = false;
    }
    year = next;
    render(moving);
  }
  function navigate(value, moving = false) {
    seek(value, moving);
    const distance = scrollDistance() * (year-firstYear) / (lastYear-firstYear);
    window.scrollBy({top:timeline.getBoundingClientRect().top - 12 + distance, behavior:'instant'});
  }
  function stopAt(value, moving = true) { pause(); navigate(value,moving); }

  function draw(moving) {
    const {width, height} = svg.node().getBoundingClientRect();
    const left = width < 520 ? 34 : 46, right = width - 12, bottom = height - 26;
    x = d3.scaleLinear([firstYear,lastYear],[left,right]);
    const max = marketMax[market];
    const y = d3.scaleLinear([0,max * 1.08],[bottom,height < 170 ? 28 : 40]).nice(4);
    const line = d3.line().defined(d => d.games.length).x(d => x(d.year)).y(d => y(d.sales)).curve(d3.curveMonotoneX);
    const ticks = y.ticks(4);
    grid.selectAll('line').data(ticks).join('line').attr('x1',left).attr('x2',right).attr('y1',y).attr('y2',y).attr('stroke','var(--line)')
      .attr('stroke-opacity',d=>d===0?1:.67);
    grid.selectAll('text').data(ticks).join('text').attr('class','axis').attr('x',left-7).attr('y',d=>y(d)+4).attr('text-anchor','end').text(d3.format('~g'));
    const step = width < 480 ? 10 : 5;
    const dates = [firstYear, ...years.filter(v => v > firstYear && v <= (width < 380 ? 2000 : 2010) && v % step === 0), lastYear];
    axis.selectAll('text').data(dates).join('text').attr('class','axis').attr('x',x).attr('y',bottom+23)
      .attr('text-anchor',d=>d===firstYear?'start':d===lastYear?'end':'middle').text(d=>d);
    if (geometry?.width !== width || geometry?.height !== height || geometry?.market !== market) {
      const animate = moving && geometry?.market !== market;
      for (const layer of [lines, bright]) place(layer,animate,'geometry').attr('d',p=>line(series(p)));
      geometry = { width, height, market };
    }
    const nextFocus = market + '|' + active.join('|');
    if (focus !== nextFocus) {
      place(lines,moving,'focus').attr('opacity',p=>active.includes(p) ? .35 : leaders[market].has(p) ? .12 : 0);
      place(bright,moving,'focus').attr('opacity',p=>active.includes(p) ? 1 : 0);
      focus = nextFocus;
    }
    clip.attr('y',0).attr('height',height);
    place(clip,moving).attr('width',x(year)+1.5);
    const annotated = active.map((p,i)=>({p,i,point:peak(p)})).filter(d=>d.point.sales>0 && d.point.year<=year);
    const tags = peaks.selectAll('g').data(annotated,d=>d.p).join(enter=>{
      const g=enter.append('g'); g.append('circle').attr('r',4); g.append('text').attr('class','annotation'); return g;
    }).attr('transform',d=>'translate('+x(d.point.year)+','+y(d.point.sales)+')');
    tags.select('circle').attr('fill',d=>hue(d.p));
    tags.select('text').attr('fill',d=>hue(d.p)).attr('x',d=>x(d.point.year)>right-100?-5:5)
      .attr('text-anchor',d=>x(d.point.year)>right-100?'end':'start')
      .attr('y',d=>d.i && annotated[0] && Math.abs(x(d.point.year)-x(annotated[0].point.year))<110 && Math.abs(y(d.point.sales)-y(annotated[0].point.sales))<25?18:-10)
      .text(d=>d.p+' · '+d.point.year);
    const bandLeft = x(Math.max(firstYear,year-.5))-x(year);
    const bandRight = x(Math.min(lastYear,year+.5))-x(year);
    yearBand.attr('x',bandLeft).attr('width',bandRight-bandLeft).attr('y',22).attr('height',bottom-22);
    place(cursor,moving).attr('transform','translate('+x(year)+',0)');
    needle.attr('y1',22).attr('y2',bottom);
    yearText.attr('x',Math.max(left+18,Math.min(right-18,x(year)))-x(year)).attr('y',17).text(year);
    points.selectAll('circle').data(active.filter(p=>segment(p).games.length),p=>p)
      .join(enter=>enter.append('circle').attr('cy',p=>y(segment(p).sales))).attr('r',5.4)
      .attr('fill',p=>hue(p)).attr('stroke','var(--panel)').attr('stroke-width',2)
      .call(s=>place(s,moving).attr('cy',p=>y(segment(p).sales)));
    const featured = market === 'Global_Sales' && moments[year]?.[0];
    eventRing.attr('display', featured && !pinned ? null : 'none');
    if (featured) place(eventRing,moving).attr('cy',y(segment(featured).sales));
    const pinYear = pinned && +pinned.Year;
    callout.attr('display',pinYear >= firstYear ? null : 'none');
    if (pinned && pinYear >= firstYear) {
      const total = at(series(pinned.Platform), pinYear).sales, sale = +pinned[market], anchor = x(pinYear) > width/2 ? 'end' : 'start';
      contribution.attr('x1',x(pinYear)).attr('x2',x(pinYear)).attr('y1',y(total)).attr('y2',y(total-sale)).attr('stroke',hue(pinned.Platform));
      caption.attr('x',x(pinYear)+(anchor==='end'?-9:9)).attr('y',Math.min(bottom-6,y(total)+20)).attr('text-anchor',anchor).attr('fill','var(--ink)')
        .text(copies(sale)+' of '+copies(total));
    }
    if (pinned) {
      const record = at(series(pinned.Platform),pinYear);
      id('chart-note').textContent = pinned.Name+' accounted for '+fraction(+pinned[market]/record.sales)+' of '+name(pinned.Platform)+' game sales for '+pinYear+' releases.';
    } else {
      id('chart-note').textContent = '';
    }
    svg.attr('aria-label',markets[market]+' game sales by release year. '+year+'. '+active.map(p=>name(p)+', '+copies(segment(p).sales)+' copies').join('. '));
  }

  function pin(game) {
    pause();
    pinned = pinned === game ? null : game;
    draw(false); libraries(); gameShares();
  }

  function gameShares() {
    const rows = active.map(platform => {
      const { sales, best } = segment(platform);
      return { platform, sales, game: best[0] };
    }).filter(row => row.game).sort((a,b)=>b.sales-a.sales);
    id('games-title').textContent = 'Top games in '+year;
    id('shares-empty').hidden = !!rows.length;
    id('compare-game').textContent = pinned ? 'Compare '+pinned.Name+' across regions' : 'Compare '+year+' games across regions';
    document.querySelector('.shares-help').hidden = !rows.length;
    const shares = d3.select('#game-shares').selectAll('.game-share').data(rows, d=>d.platform).join(enter => {
      const row = enter.append('div').attr('class','game-share');
      const console = row.append('div').attr('class','share-console');
      console.append('b');
      console.append('span');
      row.append('button').attr('type','button').attr('class','share-game');
      const detail = row.append('div').attr('class','share-detail');
      detail.append('b').attr('class','share-percent');
      detail.append('span').attr('class','share-track').attr('aria-hidden','true').append('span');
      return row;
    }).style('--console',d=>hue(d.platform));
    shares.select('.share-console b').text(d=>d.platform==='2600' ? 'Atari 2600' : d.platform);
    shares.select('.share-console span').text(d=>copies(d.sales)+' total');
    shares.select('.share-game').attr('aria-pressed',d=>d.game===pinned)
      .attr('title',d=>d.game.Name).on('click',(_,d)=>pin(d.game))
      .selectAll('span').data(d=>[d.game.Name, copies(+d.game[market])+' copies']).join('span').text(d=>d);
    shares.select('.share-percent').text(d=>fraction(+d.game[market]/d.sales)+' of sales');
    shares.select('.share-track span').style('width',d=>100 * (+d.game[market]/d.sales)+'%');
  }

  function libraries() {
    const lineupYear = prior ? year - 1 : year;
    id('current-lineup').textContent = year + ' lineup';
    id('prior-lineup').textContent = year === years[0] ? 'Previous lineup' : (year - 1) + ' lineup';
    id('prior-lineup').disabled = year === years[0];
    id('current-lineup').setAttribute('aria-pressed', !prior);
    id('prior-lineup').setAttribute('aria-pressed', prior);
    const grid = d3.select('#libraries').selectAll('article').data(active,p=>p).join('article').attr('class','library').style('--print',p=>hue(p));
    grid.each(function(p) {
      const group = d3.select(this), record = at(series(p), lineupYear);
      const {best} = record;
      const head = group.selectAll('.library-head').data([p]).join('div').attr('class','library-head');
      head.selectAll('h3').data([p]).join('h3').text(name);
      head.selectAll('strong').data([record.sales]).join('strong').text(copies);
      const strip = group.selectAll('.foundation').data([0]).join('div').attr('class','foundation').attr('aria-hidden','true');
      strip.selectAll('span').data(best).join('span').style('width',d=>(100*d[market]/record.sales)+'%').style('opacity',(_,i)=>1-i*.18);
      const hitShare = record.sales ? record.top/record.sales : 0;
      group.selectAll('p.library-summary').data([0]).join('p').attr('class','library-summary').text(best.length ? 'Top '+best.length+' of '+record.games.length+' listed releases · '+fraction(hitShare)+' of copies' :
        record.games.length ? 'No estimated sales in this market.' : 'No releases listed for '+lineupYear+'.');
      const current = segment(p);
      const previous = year > firstYear && at(series(p), year-1);
      const delta = previous && (current.sales || previous.sales) ? [splitChange(current,previous)] : [];
      group.selectAll('p.library-change').data(delta).join('p').attr('class','library-change')
        .text(({parts,total})=>'Change from '+(year-1)+' to '+year+' releases: top three '+signed(parts[0])+', all other games '+signed(parts[1])+', total '+signed(total)+' copies.');
      const games = group.selectAll('.games').data([0]).join('div').attr('class','games').selectAll('button').data(best,d=>d.Rank).join('button')
        .attr('type','button').attr('class','game').attr('aria-pressed',d=>d===pinned).attr('title','Trace this game’s contribution on the timeline')
        .on('click',(_,d)=>{ pin(d); id('inside').close(); });
      games.selectAll('span').data(d=>[d]).join('span').text(d=>d.Name);
      games.selectAll('strong').data(d=>[d]).join('strong').text(d=>copies(+d[market]));
      group.selectAll('.game-note').data(best.includes(pinned) ? [pinned] : []).join('small').attr('class','game-note')
        .text(d=>d.Name+' accounts for '+fraction(+d[market]/record.sales)+' of this platform’s '+lineupYear+' total in the selected market.');
    });
  }

  const regionalGames = setupRegionalGames(releases, (key, selectedYear) => {
    selectMarket(key);
    navigate(selectedYear);
    id('market').focus({preventScroll:true});
  });
  id('compare-game').onclick = () => {
    pause();
    regionalGames.show(pinned ? +pinned.Year : year, pinned?.Name);
  };

  function leadingPlatform(key, selectedYear = year) {
    const sales = p => at(series(p,key),selectedYear).sales;
    const leader = d3.greatest(universe,sales);
    return sales(leader) ? leader : null;
  }

  function render(moving) {
    const [, platforms] = eras.findLast(([start])=>start<=year);
    const leader = leadingPlatform(market);
    active = leader && !platforms.includes(leader) ? [...platforms,leader] : platforms;
    regionalGames.drawLeaders(year,regions.map(key=>leadingPlatform(key)),moving);
    id('leader-caption').textContent = moments[year]?.[1] ?? '';
    id('plot-title').textContent = leader ? name(leader)+' leads in '+year : year+' · No recorded sales';
    id('plot-note').textContent = markets[market]+' · Estimated copies in millions by release year';
    const key = d3.select('#key').selectAll('span').data(active,p=>p).join('span');
    key.selectAll('svg').data(d=>[d]).join('svg').attr('aria-hidden','true')
      .selectAll('line').data(d=>[d]).join('line').attr('x1',0).attr('x2',24).attr('y1',3).attr('y2',3)
      .attr('stroke',p=>hue(p)).attr('stroke-dasharray',p=>dash(p)).attr('stroke-width',3);
    key.selectAll('b').data(d=>[d]).join('b').text(p=>p+' · '+copies(segment(p).sales));
    id('year').value=year; id('year-label').textContent=year;
    id('prev').disabled=year===firstYear; id('next').disabled=year===lastYear;
    id('slice-label').textContent=year+' releases · '+markets[market];
    id('slice-title').textContent='Best-selling games from '+year;
    id('slice-copy').textContent='Select a game to mark its share of console sales.';
    draw(moving); gameShares(); libraries();
  }

  function selectMarket(key) {
    pause(); market=key; id('market').value=key; pinned=null; render(true);
  }

  function syncStory() {
    const progress = Math.max(0, Math.min(1, (12 - timeline.getBoundingClientRect().top) / scrollDistance()));
    const next = firstYear + Math.round(progress * (lastYear-firstYear));
    if (year !== next) {
      pause();
      seek(next,true);
    }
  }
  window.addEventListener('scroll', () => {
    cancelAnimationFrame(scrollFrame);
    scrollFrame = requestAnimationFrame(syncStory);
  }, {passive:true});

  id('show-lineups').onclick = () => { pause(); id('inside').showModal(); };
  for (const [key, value] of [['current-lineup',false],['prior-lineup',true]]) id(key).onclick = () => {
    pause(); prior = value; pinned = null; libraries(); draw(false); gameShares();
  };
  id('market').onchange=e=>selectMarket(e.target.value);
  id('year').oninput=e=>stopAt(+e.target.value);
  id('prev').onclick=()=>stopAt(year-1);
  id('next').onclick=()=>stopAt(year+1);
  id('play').onclick=()=>{
    if(timer) { pause(); return; }
    if(year===lastYear) navigate(firstYear); else navigate(year+1,true);
    if(year===lastYear) return;
    id('play').textContent='Pause';
    timer=setInterval(()=>{ navigate(year+1,true); if(year===lastYear) pause(); },1050);
  };
  svg.on('pointerdown',event=>{ svg.node().setPointerCapture(event.pointerId); stopAt(Math.round(x.invert(d3.pointer(event,svg.node())[0]))); })
    .on('pointermove',event=>{ if(event.buttons===1) { const v=Math.round(x.invert(d3.pointer(event,svg.node())[0])); if(v!==year) stopAt(v); } });
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) pause(); });
  id('status').textContent='';
  render(false);
  const entryYear = Number(new URLSearchParams(location.search).get('year'));
  if (!location.hash && years.includes(entryYear)) navigate(entryYear);
  else if (window.scrollY) syncStory();
  new ResizeObserver(()=>draw(false)).observe(svg.node());
  new ResizeObserver(() => id('timeline').style.setProperty('--stage-height', stage.offsetHeight + 'px')).observe(stage);
}
