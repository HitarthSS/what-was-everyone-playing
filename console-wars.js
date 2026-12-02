'use strict';

const markets = [
  {name:'North America', field:'NA_Sales', key:'na'},
  {name:'Europe', field:'EU_Sales', key:'eu'},
  {name:'Japan', field:'JP_Sales', key:'jp'}
];
const consoleNames = {
  '2600':'Atari 2600', GB:'Game Boy', PS:'PlayStation', PS2:'PlayStation 2', PS3:'PlayStation 3',
  PS4:'PlayStation 4', X360:'Xbox 360', DS:'Nintendo DS', '3DS':'Nintendo 3DS', GBA:'Game Boy Advance'
};
const consoleName = code=>consoleNames[code] || code;
const byId = id=>document.getElementById(id);
const years = d3.range(1980,2017);
const copies = value=>d3.format(',.2~f')(value/100)+'M';
const share = value=>d3.format('.0%')(value);
const normalize = text=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();

function sumSales(rows) {
  return {global:d3.sum(rows,r=>r.global), local:markets.map((_,i)=>d3.sum(rows,r=>r.local[i]))};
}

function summarize(records) {
  return d3.rollup(records,rows=>{
    const platforms = d3.rollup(rows,sumSales,r=>r.platform);
    const games = d3.groups(rows,r=>r.title).map(([title,editions])=>({
      title,year:rows[0].year,search:normalize(title),...sumSales(editions)
    })).sort((a,b)=>b.global-a.global || d3.ascending(a.title,b.title));
    const winner = d3.greatest(platforms,entry=>entry[1].global)[0];
    const regions = markets.map((_,i)=>{
      const total = d3.sum(games,game=>game.local[i]);
      const leader = d3.greatest(platforms,entry=>entry[1].local[i])[0];
      return {total,leader};
    });
    return {platforms,games,winner,regions};
  },r=>r.year);
}

const milestones = {
  1980:'The earliest records are mostly from North America.',
  1983:'NES releases overtake Atari 2600 releases worldwide.',
  1985:'Super Mario Bros. accounts for three quarters of this NES lineup.',
  1989:'Tetris helps put a handheld ahead of every home console.',
  1995:'PlayStation releases outsell Super Nintendo releases for the first time.',
  1996:'PlayStation begins a run of nine release years in which the same console leads all three markets.',
  1998:'Tekken 3 leads worldwide on PlayStation.',
  2001:'All three markets move from PlayStation to PlayStation 2 as their leading console.',
  2004:'PlayStation 2 closes a nine-year run of shared console leaders.',
  2006:'Wii releases take the lead in the year of Wii Sports.',
  2010:'Xbox 360 releases move ahead of both the Wii and PlayStation 3.',
  2012:'North America and Europe share a best-selling game on different leading consoles.',
  2016:'Recent releases had less time to accumulate sales before the file ended.'
};

function buildTimeline(annual) {
  const slider = byId('year-range');
  const svg = d3.select('#timeline-chart');
  const sharedRun = svg.append('rect').attr('fill','#e9e8dd');
  sharedRun.append('title').text('1996–2004 · Same leading console in North America, Europe and Japan');
  const grid = svg.append('g'), axis = svg.append('g');
  const winners = Array.from(new Set(years.map(year=>annual.get(year).winner)));
  const series = winners.map(code=>({code,points:years.map(year=>({
    year,value:annual.get(year).platforms.get(code)?.global
  }))}));
  const lines = svg.append('g').selectAll('path').data(series).join('path').attr('fill','none');
  lines.append('title').text(d=>consoleName(d.code));
  const guide = svg.append('line').attr('stroke','#656860').attr('stroke-dasharray','2 4');
  const marker = svg.append('circle').attr('r',5).attr('fill','var(--red)').attr('stroke','var(--paper)').attr('stroke-width',2);
  const x = d3.scaleLinear().domain(d3.extent(years)).clamp(true);
  const y = d3.scaleLinear().domain([0,d3.max(series,s=>d3.max(s.points,p=>p.value))]).nice(5);
  const trace = d3.line().defined(p=>p.value!==undefined).x(p=>x(p.year)).y(p=>y(p.value)).curve(d3.curveMonotoneX);
  const buttons = d3.selectAll('.milestones button');
  const datesOfInterest = svg.append('g').selectAll('circle').data(buttons.nodes().map(b=>+b.dataset.year))
    .join('circle').attr('r',3.5).attr('stroke','var(--ink)').attr('fill','var(--paper)').attr('stroke-width',1.5);
  datesOfInterest.append('title').text(year=>year+' · '+milestones[year]);
  let selected = 1980;

  function highlight(year) {
    selected = year;
    const {winner,platforms} = annual.get(year);
    const sales = platforms.get(winner).global;
    lines.attr('stroke',d=>d.code===winner?'var(--red)':'#a1a39a')
      .attr('stroke-width',d=>d.code===winner?3:1.35);
    lines.filter(d=>d.code===winner).raise();
    guide.attr('x1',x(year)).attr('x2',x(year));
    marker.attr('cx',x(year)).attr('cy',y(sales));
    byId('year-value').textContent = year;
    byId('leading-console').textContent = consoleName(winner);
    byId('leading-total').textContent = copies(sales)+' copies';
    const regionalLink = byId('region-link');
    regionalLink.hidden = !(year>=1996 && year<=2004 || year===2012);
    regionalLink.href = '#regional-'+year;
    regionalLink.textContent = 'See the '+year+' regional winners';
    byId('year-caption').textContent = milestones[year] || '';
    svg.attr('aria-label',consoleName(winner)+' leads worldwide for '+year+' releases with '+copies(sales)+' estimated copies.');
    slider.value = year;
    buttons.attr('aria-pressed',function(){return Number(this.dataset.year)===year;});
  }
  function layout() {
    const {width,height} = svg.node().getBoundingClientRect();
    if(!width)return;
    x.range([32,width-17]); y.range([height-26,12]);
    sharedRun.attr('x',x(1995.5)).attr('width',x(2004.5)-x(1995.5)).attr('y',8).attr('height',height-34);
    datesOfInterest.attr('cx',x).attr('cy',year=>y(annual.get(year).platforms.get(annual.get(year).winner).global));
    marker.raise();
    const ticks = y.ticks(width<500?4:5);
    grid.selectAll('line').data(ticks).join('line').attr('class','gridline')
      .attr('x1',32).attr('x2',width-17).attr('y1',y).attr('y2',y);
    grid.selectAll('text').data(ticks).join('text').attr('text-anchor','end')
      .attr('x',26).attr('y',n=>y(n)+4).text(n=>n/100);
    const dates = width<480 ? [1980,1990,2000,2010,2016] : [1980,1985,1990,1995,2000,2005,2010,2016];
    axis.selectAll('text').data(dates).join('text').attr('x',x).attr('y',height-4)
      .attr('text-anchor','middle').text(d=>d);
    guide.attr('y1',8).attr('y2',height-26);
    lines.attr('d',d=>trace(d.points));
    highlight(selected);
  }
  slider.oninput = ()=>highlight(Number(slider.value));
  buttons.on('click',function(){highlight(Number(this.dataset.year));});
  svg.on('click',event=>highlight(Math.round(x.invert(d3.pointer(event,svg.node())[0]))));
  new ResizeObserver(layout).observe(svg.node());
}

function buildAudience(annual) {
  const index = Array.from(annual.values()).flatMap(year=>year.games).sort((a,b)=>b.global-a.global);
  const input = byId('find-title'), results = byId('search-results');
  const rows = d3.select('#share-chart').selectAll('div.share-row').data(markets).join('div').attr('class','share-row');
  rows.append('h4').text(d=>d.name);
  const bars = rows.selectAll('.share-track').data((_,region)=>['game','year'].map(kind=>({kind,region})))
    .join('div').attr('class','share-track');
  bars.append('i').attr('class',d=>'share-'+d.kind);
  bars.append('span');

  function display(game) {
    const gameTotal = d3.sum(game.local);
    const totals = annual.get(game.year).regions.map(region=>region.total);
    const marketTotal = d3.sum(totals);
    const gameShares = game.local.map(n=>gameTotal?n/gameTotal:0);
    const yearShares = totals.map(n=>n/marketTotal);
    const ratios = yearShares.map((s,i)=>s?gameShares[i]/s:0);
    const largest = d3.maxIndex(ratios);
    byId('game-name').textContent = game.title;
    byId('game-year').textContent = game.year+' releases';
    byId('relative-share').textContent = gameTotal ? d3.format('.2~f')(ratios[largest])+'×' : '—';
    byId('share-note').textContent = gameTotal ? markets[largest].name+' accounted for '+share(gameShares[largest])+' of this game’s copies and '+share(yearShares[largest])+' of all '+game.year+' releases across these markets.' : 'No sales recorded for this title in these three markets.';
    const proportion = d=>(d.kind==='game'?gameShares:yearShares)[d.region];
    bars.style('--share',d=>(proportion(d)*100)+'%')
      .attr('aria-label',d=>markets[d.region].name+', '+(d.kind==='game'?'selected title':'all games')+', '+(d.kind==='game' && !gameTotal?'no recorded sales':share(proportion(d))));
    bars.select('span').text(d=>d.kind==='game' && !gameTotal?'—':share(proportion(d)));
    results.hidden = true;
    input.value = '';
  }
  function search() {
    const query = normalize(input.value.trim());
    if(!query){results.hidden=true;return;}
    const matches = index.filter(game=>game.search.includes(query)).slice(0,12);
    const list = d3.select(results);
    list.selectAll('button').data(matches).join('button').attr('type','button')
      .text(game=>game.title+' · '+game.year)
      .on('click',(_,game)=>{display(game);input.focus({preventScroll:true});});
    list.selectAll('p').data(matches.length ? [] : [null]).join('p').text('No matching titles in the dataset.');
    results.hidden=false;
  }
  input.addEventListener('input',search);
  const lookup = input.closest('.lookup');
  lookup.addEventListener('keydown',event=>{
    if(event.key==='Escape'){results.hidden=true;input.focus();return;}
    if(results.hidden)return;
    const options = Array.from(results.querySelectorAll('button'));
    if(!options.length)return;
    const current = options.indexOf(document.activeElement);
    if(event.key==='ArrowDown' || event.key==='ArrowUp'){
      event.preventDefault();
      const direction=event.key==='ArrowDown'?1:-1;
      const next = current<0 ? (direction===1?0:options.length-1) : (current+direction+options.length)%options.length;
      options[next].focus();
    } else if(event.key==='Enter' && document.activeElement===input) {
      event.preventDefault();options[0].click();
    }
  });
  lookup.addEventListener('focusout',event=>{if(!lookup.contains(event.relatedTarget))results.hidden=true;});
  display(annual.get(2012).games.find(g=>g.title==='Animal Crossing: New Leaf'));
}

function scrollStory(run, lastStep, paint) {
  const sheet = run.firstElementChild;
  let frame = 0, lastPosition = -1;
  function geometry() {
    return {top:parseFloat(getComputedStyle(sheet).top),length:run.offsetHeight-sheet.offsetHeight};
  }
  function sync() {
    frame = 0;
    const {top,length} = geometry();
    const position = Math.max(0,Math.min(1,(top-run.getBoundingClientRect().top)/length)) * lastStep;
    if(position!==lastPosition){lastPosition=position;paint(position);}
  }
  function schedule() {
    if(!frame)frame=requestAnimationFrame(sync);
  }
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule);
  new ResizeObserver(schedule).observe(sheet);
  sync();
  return position=>{
    const {top,length} = geometry();
    window.scrollBy({top:run.getBoundingClientRect().top-top+position/lastStep*length,behavior:'instant'});
    sync();
  };
}

function buildFeature(records) {
  const releases = records.filter(r=>r.year===1998 && r.platform==='PS');
  const pool = Array.from(d3.rollup(releases,sumSales,r=>r.title),([title,sales])=>({
    title, values:[...sales.local,d3.sum(sales.local)]
  }));
  const scopes = [...markets.map(m=>m.name),'All three'];
  const leaders = scopes.map((_,i)=>d3.greatest(pool,g=>g.values[i]));
  const games = [...new Set(leaders)];
  const combined = leaders[3];
  const rankings = scopes.map((_,i)=>d3.sort(games,g=>-g.values[i]));
  const slots = rankings.map(list=>new Map(list.map((g,i)=>[g,i])));
  const controls = d3.select('.scopes').selectAll('button').data(scopes).join('button')
    .attr('type','button').text(d=>d);
  const rows = d3.select('.race-rows').selectAll('.race-row').data(games).join('div').attr('class','race-row');
  const labels = rows.append('div').attr('class','race-label');
  labels.append('span').attr('class','race-title').text(g=>g.title);
  labels.append('span').attr('class','race-value');
  const segments = rows.append('div').attr('class','race-bar').attr('aria-hidden','true')
    .selectAll('i').data(g=>markets.map((m,i)=>({m,i,g}))).join('i')
    .attr('class',d=>d.m.key).attr('title',d=>d.m.name+' · '+copies(d.g.values[d.i]));
  const rowScale = n=>12.5*n;
  const starts = [0,1,2,3];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let active = -1;

  function placement(game,region,step) {
    return step===3 ?
      [d3.sum(game.values.slice(0,region)),game.values[region]] :
      [0,step===region?game.values[region]:0];
  }
  function paint(position) {
    const step = d3.bisectRight(starts,position+.004)-1;
    const next = Math.min(3,step+1);
    const mix = motion.matches ? 0 : d3.easeCubicInOut(Math.min(1,Math.max(0,(position-step-.63)/.37)));
    const tween = (a,b)=>a+(b-a)*mix;
    rows.style('--row',g=>tween(slots[step].get(g),slots[next].get(g)));
    segments.each(function(d){
      const [fromLeft,fromWidth] = placement(d.g,d.i,step);
      const [toLeft,toWidth] = placement(d.g,d.i,next);
      const width = next===3 ? tween(fromWidth,toWidth) :
        fromWidth*Math.max(0,1-2*mix) + toWidth*Math.max(0,2*mix-1);
      this.style.left = rowScale(tween(fromLeft,toLeft)/100)+'%';
      this.style.width = rowScale(width/100)+'%';
    });
    rows.style('--labels',1-Math.sin(Math.PI*mix));

    if(step===active)return;
    active=step;
    controls.attr('aria-pressed',(_,i)=>i===step);
    byId('race-scope').textContent = step===3 ? 'North America + Europe + Japan' : scopes[step];
    const gap = combined.values[3]-rankings[3][1].values[3];
    const positionOfCombined = 1+pool.filter(g=>g.values[step]>combined.values[step]).length;
    const note = d3.select('#race-note').text(step===3 ? combined.title+' takes first by about ' : combined.title+' ranks ');
    note.append('strong').text(step===3 ? d3.format(',')(gap*10000)+' copies' : '#'+positionOfCombined);
    note.append('span').text(step===3 ? '.' : ' here.');

    rows.classed('race-winner',g=>g===leaders[step]);
    labels.select('.race-value').text(g=>copies(g.values[step]))
      .attr('aria-label',g=>copies(g.values[step])+' copies'+(step===3?
        ', '+markets.map((m,i)=>m.name+' '+copies(g.values[i])).join(', ') : ''));

    labels.select('.race-title').attr('aria-label',g=>g.title+(g===leaders[step]?', highest sales':''));
    rows.sort((a,b)=>slots[step].get(a)-slots[step].get(b));
  }

  const jump = scrollStory(document.querySelector('.feature-run'),3.55,paint);
  controls.on('click',(_,scope)=>jump(scopes.indexOf(scope)));
}

const shortTitles = {
  'Dragon Quest VII: Warriors of Eden':'Dragon Quest VII',
  'Dragon Quest VIII: Journey of the Cursed King':'Dragon Quest VIII',
};

function buildRegionalStory(annual,records) {
  const dates = [...d3.range(1996,2005),2012];
  const byYear = d3.group(records,r=>r.year);
  const cases = dates.map(year=>{
    const cohort = annual.get(year);
    const platforms = cohort.regions.map(r=>r.leader);
    const onPlatform = d3.rollup(byYear.get(year),rows=>
      Array.from(d3.rollup(rows,sumSales,r=>r.title),([title,sales])=>({title,...sales})),r=>r.platform);
    const games = platforms.map((code,i)=>d3.greatest(onPlatform.get(code),g=>g.local[i]).title);
    const sharedConsole = new Set(platforms).size===1;
    const pool = sharedConsole ? onPlatform.get(platforms[0]) : cohort.games;
    const world = d3.greatest(pool,g=>g.global);
    const ranks = markets.map((_,i)=>1+pool.filter(g=>g.local[i]>world.local[i]).length);
    const sharesOfLeader = markets.map((_,i)=>world.local[i]/d3.max(pool,g=>g.local[i]));
    return {year,platforms,games,world,ranks,sharesOfLeader,sharedConsole};
  });
  const streak = cases.filter(d=>d.sharedConsole);
  buildMatchRecord(streak);
  const network = byId('leader-network');
  const layer = d3.select(network).select('.node-layer');
  const svg = d3.select(network).select('svg').attr('viewBox','0 0 1000 100');
  const origins = svg.append('g');
  const destinations = svg.append('g');
  const photos = {PS:'ps1',PS2:'ps2',X360:'x360',PS3:'ps3','3DS':'3DS'};
  const ribbon = d3.select('.year-ribbon').selectAll('button').data(cases).join('button')
    .attr('type','button').attr('id',d=>'regional-'+d.year).attr('aria-label',d=>'View '+d.year+' releases');
  const turningPoints = {1998:'Three local winners',2004:'Ninth shared lead',2012:'Shared hit'};
  ribbon.append('span').text(d=>d.year);
  ribbon.filter(d=>turningPoints[d.year]).classed('turning-point',true)
    .append('small').text(d=>turningPoints[d.year]);
  const ranks = d3.select('#pick-ranks').selectAll('div').data(markets).join('div');
  ranks.append('dt').text(d=>d.name);
  ranks.append('dd');
  ranks.append('div').attr('class','rank-track').attr('aria-hidden','true').append('i');
  const path = d3.linkHorizontal().x(point=>point[0]).y(point=>point[1]);
  const lane = i=>25+29.5*i;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  function grouped(values,kind) {
    return Array.from(d3.group([0,1,2],i=>values[i]),([title,indices])=>({
      title,kind,y:d3.mean(indices,lane)
    }));
  }
  function render(data) {
    const {year,platforms,games} = data;
    byId('case-year').textContent=year;
    const headlines = {
      1998:'Tekken 3 wins worldwide without a local first.',
      2000:'Final Fantasy IX wins on combined sales.',
      2001:'A new console, three different bestsellers.',
      2004:'Nine years without a shared best-selling game.',
      2012:'Two consoles share one best-selling game.'
    };
    byId('case-sentence').textContent = headlines[year] || 'North America and Europe share a bestseller.';
    ribbon.attr('aria-current',d=>d.year===year?'step':null);
    byId('pick-scope').textContent = data.sharedConsole ? 'Worldwide #1 on '+consoleName(platforms[0]) : 'Worldwide #1 across platforms';
    byId('pick-title').textContent=data.world.title;
    ranks.select('dd').text((_,i)=>'#'+data.ranks[i]);
    ranks.classed('local-first',(_,i)=>data.ranks[i]===1)
      .attr('aria-label',(m,i)=>m.name+', rank '+data.ranks[i]+', '+share(data.sharesOfLeader[i])+' of the local bestseller’s copies');
    ranks.select('.rank-track i').style('width',(_,i)=>(100*data.sharesOfLeader[i])+'%');
    const platformsGrouped = grouped(platforms,'platform');
    const gamesGrouped = grouped(games,'game');
    const nodes = [...platformsGrouped,...markets.map((m,i)=>({title:m.name,kind:'market',y:lane(i)})),...gamesGrouped];
    layer.selectAll('.network-node').data(nodes,n=>n.kind+'-'+n.title).join(
      enter=>enter.append('div').attr('class',n=>'network-node '+n.kind).each(function(n){
        const label=d3.select(this);
        if(n.kind==='platform')label.append('img').attr('src','images/'+photos[n.title]+'.jpg').attr('alt','');
        label.append('span').text(n.kind==='platform'?consoleName(n.title):shortTitles[n.title]||n.title);
      })
    ).style('top',n=>n.y+'%').attr('title',n=>n.kind==='platform'?consoleName(n.title):n.title);
    function connect(group,kind,links){
      const edges = group.selectAll('path').data(links).join('path').attr('class',kind);
      const animate = !reducedMotion.matches && edges.attr('d');
      (animate ? edges.transition().duration(260) : edges.interrupt()).attr('d',path);
    }
    connect(origins,'origin',platforms.map((code,i)=>({
      source:[185,platformsGrouped.find(n=>n.title===code).y],target:[314,lane(i)]
    })));
    connect(destinations,'destination',games.map((title,i)=>({
      source:[525,lane(i)],target:[650,gamesGrouped.find(n=>n.title===title).y]
    })));
    network.setAttribute('aria-label',year+' releases. '+markets.map((m,i)=>m.name+': '+consoleName(platforms[i])+', '+games[i]).join('. '));
  }
  ribbon.on('click',(_,d)=>render(d));
  render(cases.find(d=>d.year===1998));
}

function buildMatchRecord(streak) {
  const record = d3.select('#match-record');
  const header = record.append('thead').append('tr');
  header.append('th').attr('scope','col').text('Market');
  header.selectAll('th.year').data(streak).join('th').attr('class','year').attr('scope','col')
    .attr('aria-label',d=>d.year).text(d=>'’'+String(d.year).slice(-2));
  header.append('th').attr('scope','col').text('Wins');
  const rows = record.append('tbody').selectAll('tr').data(markets).join('tr');
  rows.append('th').attr('scope','row').text(d=>d.name);
  rows.selectAll('td').data((_,i)=>streak.map(d=>d.ranks[i])).join('td')
    .classed('hit',rank=>rank===1).attr('title',rank=>'Local rank #'+rank)
    .each(function(rank){
      const cell=d3.select(this);
      cell.append('span').attr('aria-hidden','true').text(rank===1?'●':'–');
      cell.append('span').attr('class','sr').text('Local rank #'+rank);
    });
  rows.append('td').attr('class','win-total').text((_,i)=>streak.filter(d=>d.ranks[i]===1).length+'/'+streak.length);
}

function buildAudienceStory(year) {
  const findGame = title=>year.games.find(g=>g.title===title);
  const all = {title:'All 2012 releases',local:year.regions.map(r=>r.total)};
  const games = [all,findGame('Call of Duty: Black Ops II'),findGame('Animal Crossing: New Leaf')];
  const order = [2,1,0];
  const groups = games.map((game,i)=>{
    const total = d3.sum(game.local);
    const exact = game.local.map(n=>100*n/total);
    const counts = exact.map(Math.floor);
    const byRemainder = d3.sort([0,1,2],i=>counts[i]-exact[i]);
    byRemainder.slice(0,100-d3.sum(counts)).forEach(i=>counts[i]++);
    const ranks = i===0 ? null : [1+year.games.filter(g=>g.global>game.global).length,
      1+year.games.filter(g=>g.local[2]>game.local[2]).length];
    return {title:game.title,exact,counts,ranks};
  });
  const names = ['na','eu','jp'];
  const rows = d3.select('#audience-rows').selectAll('.audience-row').data(groups).join('div').attr('class','audience-row');
  const labels = rows.append('div').attr('class','audience-label');
  const heading=labels.append('h4').text(g=>g.title);
  heading.filter(g=>g.ranks).append('small').text(g=>'#'+g.ranks[0]+' worldwide · #'+g.ranks[1]+' in Japan');
  labels.append('strong').text(g=>g.counts[2]+' in Japan');
  rows.append('div').attr('class','copy-bar').attr('role','img')
    .attr('aria-label',g=>g.title+', out of 100 copies: '+order.map(i=>g.counts[i]+' in '+markets[i].name).join(', '))
    .append('div').attr('class','bar-fill').each(function(g){
      const segments = d3.select(this).selectAll('span').data(order).join('span')
        .attr('class',i=>names[i]).style('width',i=>g.exact[i]+'%');
      segments.append('b').text(i=>g.exact[i]>=8?g.counts[i]:'');
      segments.attr('title',i=>markets[i].name+' '+share(g.exact[i]/100));
    });
  const benchmark = groups[0].exact[2];
  byId('audience-rows').style.setProperty('--benchmark',benchmark+'%');
}


d3.csv('data/vgsales.csv',row=>{
  const year=Number(row.Year);
  if(year<1980 || year>2016 || !Number.isInteger(year))return null;
  return {year,title:row.Name,platform:row.Platform,global:Math.round(Number(row.Global_Sales)*100),
    local:markets.map(({field})=>Math.round(Number(row[field])*100))};
}).then(records=>{
  const annual=summarize(records);
  byId('load-status').textContent='';
  buildFeature(records);
  buildTimeline(annual);
  buildRegionalStory(annual,records);
  buildAudienceStory(annual.get(2012));
  buildAudience(annual);
  function followAnchor() {
    const target = byId(location.hash.slice(1));
    const details = target?.closest('details');
    if(details)details.open=true;
    if(target?.matches('.year-ribbon button'))target.click();
    target?.scrollIntoView({block:'start'});
  }
  byId('region-link').addEventListener('click',event=>{
    event.preventDefault();
    history.pushState(null,'',event.currentTarget.hash);
    followAnchor();
  });
  window.addEventListener('hashchange',followAnchor);
  followAnchor();
}).catch(error=>{
  console.error(error);
  byId('load-status').textContent='The sales data could not load. Reload the page to try again.';
});
