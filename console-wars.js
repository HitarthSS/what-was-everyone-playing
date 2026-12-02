'use strict';

const markets = [
  {name:'North America', field:'NA_Sales'},
  {name:'Europe', field:'EU_Sales'},
  {name:'Japan', field:'JP_Sales'}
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

function summarize(records) {
  const sumSales = rows=>({
    global:d3.sum(rows,r=>r.global),
    local:markets.map((_,i)=>d3.sum(rows,r=>r.local[i]))
  });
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
  2001:'PlayStation 2 takes the lead from the original PlayStation.',
  2004:'This is the highest worldwide release-year total in the file.',
  2006:'Wii releases take the lead in the year of Wii Sports.',
  2010:'Xbox 360 releases move ahead of both the Wii and PlayStation 3.',
  2012:'North America and Europe share a best-selling game on different leading consoles.',
  2016:'Recent releases had less time to accumulate sales before the file ended.'
};

function buildTimeline(annual) {
  const runway = document.querySelector('.history-scroll');
  const sheet = runway.querySelector('figure');
  const slider = byId('year-range');
  const svg = d3.select('#timeline-chart');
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
  let selected = 1980;

  function highlight(year) {
    selected = year;
    const {winner,platforms,games} = annual.get(year);
    const sales = platforms.get(winner).global;
    lines.attr('stroke',d=>d.code===winner?'var(--red)':'#a1a39a')
      .attr('stroke-width',d=>d.code===winner?3:1.35);
    lines.filter(d=>d.code===winner).raise();
    guide.attr('x1',x(year)).attr('x2',x(year));
    marker.attr('cx',x(year)).attr('cy',y(sales));
    byId('year-value').textContent = year;
    byId('leading-console').textContent = consoleName(winner);
    byId('leading-total').textContent = copies(sales)+' copies';
    byId('year-caption').textContent = milestones[year] || games[0].title+' was the best-selling release worldwide across platforms.';
    svg.attr('aria-label',consoleName(winner)+' leads worldwide for '+year+' releases with '+copies(sales)+' estimated copies.');
    slider.value = year;
    buttons.attr('aria-pressed',function(){return Number(this.dataset.year)===year;});
  }
  function layout() {
    const {width,height} = svg.node().getBoundingClientRect();
    x.range([32,width-17]); y.range([height-26,12]);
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
  const scrollLength = ()=>runway.offsetHeight-sheet.offsetHeight;
  function jump(year) {
    highlight(year);
    window.scrollBy({top:runway.getBoundingClientRect().top-8+(year-1980)/36*scrollLength(),behavior:'instant'});
  }
  function followScroll() {
    const position = (8-runway.getBoundingClientRect().top)/scrollLength();
    const year = 1980 + Math.round(36*Math.max(0,Math.min(1,position)));
    if(year!==selected)highlight(year);
  }
  let frame;
  window.addEventListener('scroll',()=>{
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(followScroll);
  },{passive:true});
  slider.oninput = ()=>jump(Number(slider.value));
  buttons.on('click',function(){jump(Number(this.dataset.year));});
  svg.on('click',event=>jump(Math.round(x.invert(d3.pointer(event,svg.node())[0]))));
  layout();
  new ResizeObserver(layout).observe(svg.node());
  followScroll();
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

const shortTitles = {
  'Dragon Quest VII: Warriors of Eden':'Dragon Quest VII',
  'Dragon Quest VIII: Journey of the Cursed King':'Dragon Quest VIII',
};

function buildRegionalStory(annual,records) {
  const dates = [...d3.range(1996,2005),2012];
  const byYear = d3.group(records,r=>r.year);
  const cases = dates.map(year=>{
    const platforms = annual.get(year).regions.map(r=>r.leader);
    const games = platforms.map((code,i)=>{
      const rows = byYear.get(year).filter(r=>r.platform===code);
      const titles = d3.rollup(rows,eds=>d3.sum(eds,e=>e.local[i]),r=>r.title);
      return d3.greatest(titles,entry=>entry[1])[0];
    });
    return {year,platforms,games,count:new Set(games).size};
  });
  const run = document.querySelector('.regional-run');
  const network = byId('leader-network');
  const layer = d3.select(network).select('.node-layer');
  const svg = d3.select(network).select('svg').attr('viewBox','0 0 1000 100');
  const origins = svg.append('g');
  const revealClip = svg.append('defs').append('clipPath').attr('id','game-reveal').append('rect')
    .attr('x',525).attr('y',0).attr('height',100);
  const destinations = svg.append('g').attr('clip-path','url(#game-reveal)');
  const photos = {PS:'ps1',PS2:'ps2',X360:'x360',PS3:'ps3','3DS':'3DS'};
  const ribbon = d3.select('.year-ribbon').selectAll('button').data(cases).join('button')
    .attr('type','button').attr('aria-label',d=>d.year+', '+d.count+' distinct regional bestsellers');
  ribbon.append('span').attr('class','title-tally').attr('aria-hidden','true')
    .selectAll('i').data(d=>d3.range(d.count)).join('i');
  ribbon.append('span').attr('class','ribbon-year').text(d=>d.year);
  const path = d3.linkHorizontal().x(point=>point[0]).y(point=>point[1]);
  const lane = i=>25+29.5*i;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let active = '';
  function grouped(values,kind) {
    return Array.from(d3.group([0,1,2],i=>values[i]),([title,indices])=>({
      title,kind,y:d3.mean(indices,lane)
    }));
  }
  function render(position) {
    const step = Math.min(cases.length,Math.floor(position+.004));
    const data = cases[Math.max(0,step-1)];
    const {year,platforms,games} = data;
    const revealed = step>0;
    const key = year+'-'+revealed;
    if(key!==active){
      active=key;
      byId('case-year').textContent=year;
      const sentence = {
        1996:'Crash Bandicoot led in North America and Europe, while PaRappa the Rapper led in Japan.',
        1998:'For the first time in this run, each market had its own PlayStation bestseller.',
        2001:'PlayStation 2 took the lead in all three markets, with a different best-selling game in each.',
        2004:'For the ninth year running, the markets shared a leading console and disagreed on its best-selling game.',
        2012:'The pattern flipped in 2012, when North America and Europe shared a bestseller on different leading consoles.'
      };
      byId('case-sentence').textContent = !revealed ? 'The original PlayStation led game sales in all three markets for 1996 releases.' :
        sentence[year] || (data.count===2 ? games[0]+' led in North America and Europe, while '+(shortTitles[games[2]]||games[2])+' led in Japan.' : 'Each market had a different best-selling game on the original PlayStation.');
      ribbon.attr('aria-current',d=>d.year===year?'step':null).classed('ahead',d=>d.year>year || !revealed);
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
        const animate = revealed && !reducedMotion.matches && edges.attr('d');
        (animate ? edges.transition().duration(260) : edges.interrupt()).attr('d',path);
      }
      connect(origins,'origin',platforms.map((code,i)=>({
        source:[185,platformsGrouped.find(n=>n.title===code).y],target:[314,lane(i)]
      })));
      connect(destinations,'destination',games.map((title,i)=>({
        source:[525,lane(i)],target:[650,gamesGrouped.find(n=>n.title===title).y]
      })));
      network.setAttribute('aria-label',year+' releases. '+markets.map((m,i)=>m.name+': '+consoleName(platforms[i])+(revealed?', '+games[i]:'')).join('. '));
    }
    const uncover = reducedMotion.matches ? Number(revealed) :
      Math.min(1,Math.max(0,(position-.25)/.62));
    revealClip.attr('width',126*uncover);
    network.style.setProperty('--reveal',uncover);
  }
  const jump = scrollStory(run,cases.length+.7,render);
  ribbon.on('click',(_,d)=>jump(cases.indexOf(d)+1));
}

function buildAudienceStory(year) {
  const run = document.querySelector('.audience-run');
  const findGame = title=>year.games.find(g=>g.title===title);
  const all = {title:'All 2012 releases',local:year.regions.map(r=>r.total)};
  const games = [all,findGame('Call of Duty: Black Ops II'),findGame('Animal Crossing: New Leaf')];
  const order = [2,1,0];
  const groups = games.map(game=>{
    const total = d3.sum(game.local);
    const exact = game.local.map(n=>100*n/total);
    const counts = exact.map(Math.floor);
    const byRemainder = d3.sort([0,1,2],i=>counts[i]-exact[i]);
    byRemainder.slice(0,100-d3.sum(counts)).forEach(i=>counts[i]++);
    return {title:game.title,exact,counts};
  });
  const names = ['na','eu','jp'];
  const rows = d3.select('#audience-rows').selectAll('.audience-row').data(groups).join('div').attr('class','audience-row');
  const labels = rows.append('div').attr('class','audience-label');
  labels.append('h4').text(g=>g.title);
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
  const captions = [
    'The dashed line marks Japan’s share of all 2012 releases, about one copy in six across these markets.',
    'For Black Ops II, three copies in every hundred sold in Japan.',
    'For Animal Crossing, Japan accounted for half the copies, over three times its share of the three-market total.'
  ];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let active = -1;
  scrollStory(run,2.5,position=>{
    const current = Math.min(2,Math.floor(position+.43));
    rows.each(function(_,i){
      const draw = i===0 ? 1 : reducedMotion.matches ? Number(i<=current) : Math.min(1,Math.max(0,(position-i+1-.18)/.65));
      this.style.setProperty('--visible',Math.min(1,draw*3));
      const t = d3.easeCubicInOut(draw);
      const row = d3.select(this);
      row.selectAll('.bar-fill span').style('width',region=>(groups[0].exact[region]*(1-t)+groups[i].exact[region]*t)+'%');
      this.style.setProperty('--numbers',Math.max(0,(draw-.82)/.18));
      this.setAttribute('aria-hidden',String(draw===0));
    });
    if(current!==active){
      active=current;
      byId('audience-sentence').textContent=captions[active];
    }
  });
}

d3.csv('data/vgsales.csv',row=>{
  const year=Number(row.Year);
  if(year<1980 || year>2016 || !Number.isInteger(year))return null;
  return {year,title:row.Name,platform:row.Platform,global:Math.round(Number(row.Global_Sales)*100),
    local:markets.map(({field})=>Math.round(Number(row[field])*100))};
}).then(records=>{
  const annual=summarize(records);
  byId('load-status').textContent='';
  buildTimeline(annual);
  buildRegionalStory(annual,records);
  buildAudienceStory(annual.get(2012));
  buildAudience(annual);
  if(location.hash)document.getElementById(location.hash.slice(1))?.scrollIntoView();
}).catch(error=>{
  console.error(error);
  byId('load-status').textContent='The sales data could not load. Reload the page to try again.';
});
