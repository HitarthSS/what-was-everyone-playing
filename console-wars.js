'use strict';

const markets = [
  {name:'North America', field:'NA_Sales', key:'na'},
  {name:'Europe', field:'EU_Sales', key:'eu'},
  {name:'Japan', field:'JP_Sales', key:'jp'}
];
const consoleNames = {
  '2600':'Atari 2600', GB:'Game Boy', PS:'PlayStation', PS2:'PlayStation 2', PS3:'PlayStation 3',
  PS4:'PlayStation 4', X360:'Xbox 360', DS:'Nintendo DS', '3DS':'Nintendo 3DS', GBA:'Game Boy Advance',
  NES:'Nintendo NES', SNES:'Super Nintendo', N64:'Nintendo 64', XB:'Xbox'
};
const consoleName = code=>consoleNames[code] || code;
const byId = id=>document.getElementById(id);
const years = d3.range(1980,2017);
const regionalYears = years.filter(year=>year>=1996);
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
    const winnerTitles = d3.rollup(rows.filter(r=>r.platform===winner),releases=>d3.sum(releases,r=>r.global),r=>r.title);
    const topTitle = d3.greatest(winnerTitles,entry=>entry[1])[0];
    const regions = markets.map((_,i)=>{
      const total = d3.sum(games,game=>game.local[i]);
      const leader = d3.greatest(platforms,entry=>entry[1].local[i])[0];
      return {total,leader};
    });
    return {platforms,games,winner,regions,topTitle};
  },r=>r.year);
}

const milestones = {
  1980:'The earliest records are mostly from North America.',
  1983:'NES releases overtake Atari 2600 releases worldwide.',
  1985:'Super Mario Bros. accounts for three quarters of this NES lineup.',
  1989:'A handheld outsells every home console.',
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
  const runway = document.querySelector('.history-scroll');
  const sheet = runway.querySelector('figure');
  const slider = byId('year-range');
  const svg = d3.select('#timeline-chart');
  const sharedRun = svg.append('rect').attr('fill','var(--run-shade, #ecd8d3)');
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
  const photos = {
  2600: 'atari',
  NES: 'nes-console',
  GB: 'gameboy',
  SNES: 'snes',
  PC: 'personalcomputer',
  PS: 'ps1',
  PS2: 'ps2',
  Wii: 'wii',
  DS: 'ds',
  X360: 'x360',
  PS3: 'ps3',
  '3DS': '3DS',
  PS4: 'ps4'
};
  let selected = 1980;

  function highlight(year) {
    selected = year;
    const {winner,platforms,topTitle} = annual.get(year);
    const sales = platforms.get(winner).global;
    lines.attr('stroke',d=>d.code===winner?'var(--red)':'#a1a39a')
      .attr('stroke-width',d=>d.code===winner?3:1.35);
    lines.filter(d=>d.code===winner).raise();
    guide.attr('x1',x(year)).attr('x2',x(year));
    marker.attr('cx',x(year)).attr('cy',y(sales));
    byId('year-value').textContent = year;
    byId('leading-console').textContent = consoleName(winner);
    const image = byId('leading-console-image');

    image.hidden = !photos[winner];

    if (photos[winner]) {
      image.src = 'images/' + photos[winner] +
        (winner === 'NES' ? '.webp' : '.jpg');

      image.alt = consoleName(winner);
}
    byId('leading-total').textContent = copies(sales)+' copies';
    byId('leading-game').textContent = topTitle;
    byId('leading-game').href = audienceLink(year,topTitle);
    const regionalLink = byId('region-link');
    regionalLink.hidden = !byId('regional-year-range') && !regionalYears.includes(year);
    regionalLink.href = '#regional-'+year;
    regionalLink.textContent = 'See the '+year+' regional winners';
    byId('year-caption').textContent = milestones[year] || '';
    svg.attr('aria-label',consoleName(winner)+' leads worldwide for '+year+' releases with '+copies(sales)+' estimated copies.');
    slider.value = year;
    buttons.attr('aria-pressed',function(){return Number(this.dataset.year)===year;});
  }
  function layout() {
    const {width,height} = svg.node().getBoundingClientRect();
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
  const scrollLength = ()=>runway.offsetHeight-sheet.offsetHeight;
  const stickyTop = ()=>parseFloat(getComputedStyle(sheet).top);
  function jump(year) {
    highlight(year);
    window.scrollBy({top:runway.getBoundingClientRect().top-stickyTop()+(year-1980)/36*scrollLength(),behavior:'instant'});
  }
  function followScroll() {
    const position = (stickyTop()-runway.getBoundingClientRect().top)/scrollLength();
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

function copiesPerHundred(sales) {
  const total = d3.sum(sales);
  const exact = sales.map(n=>total?100*n/total:0);
  const counts = exact.map(Math.floor);
  if(total){
    const byRemainder = d3.sort(markets.keys(),i=>counts[i]-exact[i]);
    byRemainder.slice(0,100-d3.sum(counts)).forEach(i=>counts[i]++);
  }
  return {exact,counts,total};
}

function buildAudienceBars(annual) {
  const rows = d3.select('#share-chart').selectAll('section').data(markets).join('section').attr('class',m=>m.key);
  const labels = rows.append('h4');
  labels.append('i').attr('class','market-marker').attr('aria-hidden','true');
  labels.append('span').text(m=>m.name);
  const pairs = rows.append('div').attr('class','compare-pair').selectAll('div')
    .data((_,i)=>[{i,kind:'game'},{i,kind:'year'}]).join('div').attr('class',d=>'compare-row compare-'+d.kind);
  pairs.append('span').attr('class','compare-label');
  pairs.append('span').attr('class','compare-track').attr('aria-hidden','true').append('i');
  pairs.append('strong').attr('class','compare-value');
  return game=>{
    const selected = copiesPerHundred(game.local);
    const benchmark = copiesPerHundred(annual.get(game.year).regions.map(region=>region.total));
    const comparison = {game:selected,year:benchmark};
    const largest = d3.maxIndex(selected.counts,(value,i)=>Math.abs(value-benchmark.counts[i]));
    const gameCopies = selected.counts[largest], yearCopies = benchmark.counts[largest];
    byId('game-name').textContent = game.title;
    byId('share-note').textContent = !selected.total ? 'No sales recorded for this title in these three markets.' :
      gameCopies===yearCopies ? 'The game’s audience was distributed much like that of all '+game.year+' releases.' :
      markets[largest].name+' accounted for '+gameCopies+' in 100 copies of this game, compared with '+yearCopies+' in 100 for all '+game.year+' releases.';
    rows.classed('largest-gap',(_,i)=>selected.total && gameCopies!==yearCopies && i===largest);
    pairs.select('.compare-label').text(d=>d.kind==='game'?'This game':'All '+game.year+' releases');
    pairs.select('.compare-track i').style('width',d=>comparison[d.kind].exact[d.i]+'%');
    pairs.select('.compare-value').text(d=>comparison[d.kind].total?comparison[d.kind].counts[d.i]:'—');
  };
}

function buildAudience(annual,renderGame=buildAudienceBars(annual)) {
  const index = Array.from(annual.values()).flatMap(year=>year.games).sort((a,b)=>b.global-a.global);
  const input = byId('find-title'), results = byId('search-results');
  const examples = d3.select('.examples').selectAll('button')
    .data(['FIFA Soccer 13','Halo 4','Animal Crossing: New Leaf'].map(title=>annual.get(2012).games.find(g=>g.title===title)))
    .join('button').attr('type','button').text(g=>g.title).on('click',(_,game)=>choose(game));
  let active;
  function display(game) {
    if(game!==active)renderGame(game);
    active=game;
    examples.attr('aria-pressed',g=>g===game);
    results.hidden = true;
    input.value = '';
  }
  function choose(game) {
    display(game);
    history.replaceState(null,'',audienceLink(game.year,game.title));
  }
  function search() {
    const query = normalize(input.value.trim());
    if(!query){results.hidden=true;return;}
    const matches = index.filter(game=>game.search.includes(query)).slice(0,12);
    const list = d3.select(results);
    list.selectAll('button').data(matches).join('button').attr('type','button')
      .text(game=>game.title+' · '+game.year)
      .on('click',(_,game)=>{choose(game);input.focus({preventScroll:true});});
    list.selectAll('p').data(matches.length ? [] : [null]).join('p').text('No matching titles. Try a shorter name, like “Mario”.');
    results.hidden=false;
  }
  input.addEventListener('input',search);
  const lookup = input.closest('.search-field');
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
  display(examples.datum());
  const next=byId('next-game');
  if(next){
    const deck=d3.shuffle(index.filter(game=>game.global>=100 && d3.sum(game.local)>0));
    let cursor=0;
    next.onclick=()=>{
      let game=deck[cursor++%deck.length];
      if(game===active)game=deck[cursor++%deck.length];
      choose(game);
      byId('game-name').focus({preventScroll:true});
    };
  }
  return params=>{
    const game = annual.get(Number(params.get('year')))?.games.find(g=>g.title===params.get('game'));
    if(game)display(game);
  };
}

const audienceLink = (year,game)=>'#explorer?'+new URLSearchParams({year,game});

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
  const slider = byId('regional-year-range');
  const dates = slider ? years : regionalYears;
  const lastYear = dates.at(-1);
  const byYear = d3.group(records,r=>r.year);
  const cases = dates.map(year=>{
    const cohort = annual.get(year);
    const platforms = cohort.regions.map(r=>r.total>0?r.leader:null);
    const onPlatform = d3.rollup(byYear.get(year),rows=>
      Array.from(d3.rollup(rows,sumSales,r=>r.title),([title,sales])=>({title,...sales})),r=>r.platform);
    const games = platforms.map((code,i)=>code?d3.greatest(onPlatform.get(code),g=>g.local[i]).title:null);
    const sharedConsole = platforms.every(code=>code && code===platforms[0]);
    const pool = sharedConsole ? onPlatform.get(platforms[0]) : cohort.games;
    const world = d3.greatest(pool,g=>g.global);
    const ranks = platforms.map((code,i)=>code?salesRank(pool,world,g=>g.local[i]):null);
    return {year,platforms,games,world,ranks,sharedConsole};
  });
  const streak = cases.filter(d=>d.year>=1996 && d.year<=2004 && d.sharedConsole);
  buildMatchRecord(streak);
  const run = document.querySelector('.regional-run');
  const network = byId('leader-network');
  const playButton = byId('regional-play');
  const playStatus = byId('regional-play-status');
  const layer = d3.select(network).select('.node-layer');
  const svg = d3.select(network).select('svg').attr('viewBox','0 0 1000 100');
  const origins = svg.append('g');
  const revealClip = svg.append('defs').append('clipPath').attr('id','game-reveal').append('rect')
    .attr('x',525).attr('y',0).attr('height',100);
  const destinations = svg.append('g').attr('clip-path','url(#game-reveal)');
  const photos = {2600:'atari',NES:'nes-console',GB:'gameboy',SNES:'snes',PC:'personalcomputer',
    PS:'ps1',PS2:'ps2',Wii:'wii',DS:'ds',X360:'x360',PS3:'ps3','3DS':'3DS',PS4:'ps4'};
  const turningPoints = {1996:'PlayStation',1998:'Three bestsellers',2001:'PlayStation 2',2004:'Nine-year run',2012:'Shared hit',
    ...(slider?{1980:'Early records',1983:'Japan enters',1985:'One shared hit',1989:'Game Boy',2006:'Wii and DS',2016:'Three hits'}:{})};
  const ribbon = d3.select('.year-ribbon').selectAll('button').data(cases.filter(d=>!slider || turningPoints[d.year])).join('button')
    .attr('type','button').attr('id',d=>'regional-'+d.year)
    .classed('shared-run-year',d=>streak.includes(d))
    .attr('aria-label',d=>'View '+d.year+' releases'+(streak.includes(d)?', shared leading console':''));
  ribbon.append('span').text(d=>d.year);
  ribbon.filter(d=>turningPoints[d.year]).classed('turning-point',true)
    .append('small').text(d=>turningPoints[d.year]);
  const ranks = d3.select('#pick-ranks').selectAll('div').data(markets).join('div');
  const rankLabels = ranks.attr('class',m=>m.key).append('dt');
  rankLabels.append('i').attr('class','market-marker').attr('aria-hidden','true');
  rankLabels.append('span').text(m=>m.name);
  ranks.append('dd');
  const beats = d3.selectAll('.regional-steps article');
  const remainingBeat = d3.select('#other-beat');
  const compareLink = byId('compare-regional-year');
  const worldPick = byId('world-pick');
  const tekkenCaption = byId('tekken-caption');
  const path = d3.linkHorizontal().x(point=>point[0]).y(point=>point[1]);
  const lane = i=>25+29.5*i;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let playTimer = null;
  let playbackScrollY;
  let active = '', selectedMarket = null;
  let selectedGame = null;
  let currentYear = 1996;
  const marketButtons = d3.select(network).select('.market-layer').selectAll('button').data(markets).join('button')
    .attr('class',m=>'network-node market '+m.key).attr('type','button')
    .attr('aria-pressed','false').attr('aria-controls','world-pick')
    .style('top',(_,i)=>lane(i)+'%');
  marketButtons.append('i').attr('class','market-marker').attr('aria-hidden','true');
  marketButtons.append('span').text(m=>m.name);
  function showGameDetails() {
  const panel = byId('selected-game-details');

  panel.hidden = !selectedGame;

  if (!selectedGame) {
    beats.property('hidden', function() {
      return +this.dataset.beat !== currentYear;
    });

    remainingBeat.property(
      'hidden', Boolean(turningPoints[currentYear])
    );

    return;
  }

  beats.property('hidden', true);
  remainingBeat.property('hidden', true);

  const game = annual.get(currentYear).games.find(
    g => g.title === selectedGame.title
  );

  const gameRecords = records.filter(
  r => r.year === currentYear &&
       r.title === selectedGame.title
);

  const gameMarkets = selectedGame.indices.map(
    i => markets[i].name
  );

  byId('selected-game-title').textContent = game.title;

  const genres = [...new Set(
  gameRecords.map(r => r.genre)
)];

const publishers = [...new Set(
  gameRecords.map(r => r.publisher)
)];

const gamePlatforms = [...new Set(
  gameRecords.map(r => consoleName(r.platform))
)];

byId('selected-game-genre').textContent =
  'Genre: ' + genres.join(', ');

byId('selected-game-publisher').textContent =
  'Publisher: ' + publishers.join(', ');

byId('selected-game-platforms').textContent =
  'Platforms: ' + gamePlatforms.join(', ');

  byId('selected-game-year').textContent =
    'Release year: ' + currentYear;

  byId('selected-game-sales').textContent =
    copies(game.global) + ' estimated copies worldwide across platforms.';

  byId('selected-game-markets').textContent =
    'Bestseller on the leading console in: ' +
    gameMarkets.join(', ');

  byId('selected-game-link').href =
    audienceLink(currentYear, game.title);
}
  function highlightMarket() {
  marketButtons.attr('aria-pressed', item => item === selectedMarket);

  const selectedIndices = selectedGame
    ? selectedGame.indices
    : selectedMarket
      ? [markets.indexOf(selectedMarket)]
      : [];

  const routes = svg.selectAll('path')
    .classed('unselected', edge =>
      selectedIndices.length > 0 &&
      !selectedIndices.includes(markets.indexOf(edge.market))
    );

  routes.filter(edge =>
    selectedIndices.includes(markets.indexOf(edge.market))
  ).raise();

  ranks.classed('selected-market', item =>
    selectedIndices.includes(markets.indexOf(item))
  );

  layer.selectAll('.network-node')
    .classed('selected-node', n =>
      n.indices.some(i => selectedIndices.includes(i))
    );
    showGameDetails();
}
  marketButtons.on('click', (_, m) => {
  stopPlayback();
  selectedGame = null;
  selectedMarket = selectedMarket === m ? null : m;
  highlightMarket();
});
  network.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;

  selectedMarket = null;
  selectedGame = null;

  highlightMarket();
});

  function grouped(values,kind) {
    const nodes = Array.from(d3.group(d3.range(markets.length),i=>values[i]),([title,indices])=>({
      title,kind,indices,y:d3.mean(indices,lane)
    })).filter(node=>node.title).sort((a,b)=>a.y-b.y);
    if(nodes.length===2 && nodes[1].y-nodes[0].y<24){
      const center = d3.mean(nodes,node=>node.y);
      nodes[0].y=center-13;
      nodes[1].y=center+13;
    }
    return nodes;
  }
  const leadIn = slider?0:1;
  const stops = slider?[0]:[0,1];
  for(const d of cases)stops.push(stops.at(-1)+(turningPoints[d.year] ? 1.8 : 1));
  const rankReveal = stops[dates.indexOf(1998)+leadIn]+.7;
  let rankVisible;
  function render(position) {
    const step = d3.bisectRight(stops,position+.004)-1;
    const data = cases[Math.max(0,Math.min(cases.length-1,step-leadIn))];
    const {year,platforms,games} = data;
    currentYear = year;
    const revealed = step>=leadIn;
    const showRank = revealed && (year!==1998 || position+.004>=rankReveal);
    if(rankVisible!==showRank){
      rankVisible=showRank;
      worldPick.classList.toggle('rank-revealed',showRank);
      worldPick.inert=!showRank;
      tekkenCaption.textContent=showRank ?
        'Tekken 3 sold the most worldwide on PlayStation, finishing second or third in every market shown.' :
        'Did any of these three games sell the most worldwide on PlayStation?';
    }
    const key = year+'-'+revealed;
    if(key!==active){
      const animateYear = active!=='' && !reducedMotion.matches;
      active=key;
      selectedGame=null;
      byId('case-year').textContent=year;
      const available = platforms.filter(Boolean);
      const consoleCount = new Set(available).size;
      const gameCount = new Set(games.filter(Boolean)).size;
      byId('case-sentence').textContent = (consoleCount===1?'1 leading console':consoleCount+' leading consoles')+
        (revealed?' · '+gameCount+' bestselling game'+(gameCount===1?'':'s'):'');
      beats.property('hidden',function(){return +this.dataset.beat!==year;});
      remainingBeat.property('hidden',Boolean(turningPoints[year]));
      remainingBeat.select('h3').text(available.length<markets.length?'Two markets on the chart':
        gameCount===1?'The same game leads in all three':gameCount===2?'Two markets share a favorite':'Three different bestsellers');
      remainingBeat.select('p').text(available.length<markets.length?'No sales are recorded for Japan for this release year.':
        consoleCount===1?consoleName(available[0])+' leads in all three markets.':'The markets have different leading consoles.');
      ribbon.attr('aria-current',d=>d.year===year?'step':null);
      updatePlayButton();
      if(slider){
        slider.value=year;
        const milestone = ribbon.filter(d=>d.year===year).node();
        if(milestone){
          const strip=milestone.parentElement;
          const left=milestone.offsetLeft;
          if(left<strip.scrollLeft || left+milestone.offsetWidth>strip.scrollLeft+strip.clientWidth){
            strip.scrollLeft=left-(strip.clientWidth-milestone.offsetWidth)/2;
          }
        }
      }
      if(compareLink)compareLink.href='#reversal?year='+year;
      if(selectedMarket && !platforms[markets.indexOf(selectedMarket)])selectedMarket=null;
      marketButtons.property('disabled',(_,i)=>!platforms[i]);
      byId('pick-scope').textContent = data.sharedConsole ? 'Worldwide #1 on '+consoleName(platforms[0]) : 'Worldwide #1 across platforms';
      byId('pick-title').textContent=data.world.title;
      byId('pick-title').href=audienceLink(year,data.world.title);
      byId('pick-title').setAttribute('aria-label','Explore the audience for '+data.world.title+' across platforms');
      ranks.select('dd').text((_,i)=>revealed && data.ranks[i]!==null?'#'+data.ranks[i]:'—');
      ranks.classed('local-first',(_,i)=>revealed && data.ranks[i]===1);
      ranks.select('dd').attr('aria-label',(_,i)=>!revealed?'Rank not yet shown':data.ranks[i]===null?'No recorded sales':'Rank '+data.ranks[i]);
      const platformsGrouped = grouped(platforms,'platform');
      const gamesGrouped = grouped(games,'game');
      const missing = platforms.flatMap((code,i)=>code?[]:[{title:'No recorded sales',kind:'no-sales',indices:[i],y:lane(i)}]);
      const nodes = [...platformsGrouped,...gamesGrouped,...missing];
      layer.selectAll('.network-node').data(nodes,n=>n.kind+'-'+n.title).join(
        enter=>enter.append('div').attr('class',n=>'network-node '+n.kind).each(function(n){
          const label=d3.select(this);
          if(n.kind==='platform' && photos[n.title])label.append('img')
            .attr('src','images/'+photos[n.title]+(n.title==='NES'?'.webp':'.jpg')).attr('alt','');
          label.append('span').text(n.kind==='platform'?consoleName(n.title):shortTitles[n.title]||n.title);
          if(playTimer!==null && animateYear)
            this.animate([{opacity:.15},{opacity:1}],{duration:320,easing:'ease-out'});
        })
      ).style('top',n=>n.y+'%').attr('title',n=>n.kind==='platform'?consoleName(n.title):n.title);
      layer.selectAll('.network-node.game')
        .on('click', (_, game) => {
          stopPlayback();
          selectedMarket = null;

          if (selectedGame === game) {
          selectedGame = null;
          } else {
            selectedGame = game;
          }

          highlightMarket();
        });
      function connect(group,kind,links){
        const routes = group.selectAll('path').data(links,d=>d.market.key)
          .join(enter=>enter.append('path').attr('d',path))
          .attr('class',d=>kind+' '+d.market.key).interrupt('year');
        if(animateYear)
          routes.transition('year').duration(320).ease(d3.easeCubicOut).attr('d',path);
        else routes.attr('d',path);
      }
      connect(origins,'origin',platforms.flatMap((code,i)=>code?[{
        market:markets[i],source:[185,platformsGrouped.find(n=>n.title===code).y],target:[314,lane(i)]
      }]:[]));
      connect(destinations,'destination',games.flatMap((title,i)=>title?[{
        market:markets[i],source:[525,lane(i)],target:[650,gamesGrouped.find(n=>n.title===title).y]
      }]:[]));
      highlightMarket();
      network.setAttribute('aria-label',year+' releases. '+markets.map((m,i)=>m.name+': '+
        (platforms[i]?consoleName(platforms[i])+(revealed?', '+games[i]:''):'No recorded sales')).join('. '));
    }
    const uncover = slider?1:reducedMotion.matches ? Number(revealed) :
      Math.min(1,Math.max(0,(position-.25)/.62));
    revealClip.attr('width',126*uncover);
    network.style.setProperty('--reveal',uncover);
  }
  const jump = scrollStory(run,stops.at(-1),render);
  const jumpYear = year=>jump(year===1998?rankReveal+.15:stops[dates.indexOf(year)+leadIn]+.15);
  function updatePlayButton() {
    const playing = playTimer!==null;
    const label = playing?'Pause':currentYear===lastYear?'Replay years':'Play years';
    if(playButton.lastElementChild.textContent===label)return;
    playButton.firstElementChild.textContent = playing?'Ⅱ':currentYear===lastYear?'↻':'▶';
    playButton.lastElementChild.textContent = label;
  }
  function stopPlayback() {
    if(playTimer===null)return;
    clearTimeout(playTimer);
    playTimer = null;
    updatePlayButton();
    playStatus.textContent = currentYear===lastYear?'Playback finished.':'Paused at '+currentYear+'.';
  }
  function advanceFrom(year) {
    jumpYear(year);
    playbackScrollY = scrollY;
    if(year===lastYear)stopPlayback();
    else playTimer = setTimeout(()=>advanceFrom(year+1),turningPoints[year]?2350:1400);
  }
  playButton.addEventListener('click',()=>{
    if(playTimer!==null)stopPlayback();
    else {
      advanceFrom(currentYear===lastYear?dates[0]:currentYear);
      updatePlayButton();
      playStatus.textContent = 'Playing from '+currentYear+'.';
    }
  });
  window.addEventListener('scroll',()=>{
    if(playTimer!==null && Math.abs(scrollY-playbackScrollY)>1)stopPlayback();
  },{passive:true});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPlayback();});
  playButton.disabled = false;
  function selectYear(year) {
    if(!dates.includes(year))return;
    stopPlayback();
    jumpYear(year);
  }
  ribbon.on('click',(_,d)=>selectYear(d.year));
  if(slider)slider.oninput=()=>selectYear(Number(slider.value));
  return selectYear;
}

function buildMatchRecord(streak) {
  const record = d3.select('#match-record');
  const header = record.append('thead').append('tr');
  header.append('th').attr('scope','col').text('Market');
  header.selectAll('th.year').data(streak).join('th').attr('class','year').attr('scope','col')
    .append('a').attr('href',d=>'#regional-'+d.year).attr('aria-label',d=>'See the regional winners for '+d.year)
    .text(d=>'’'+String(d.year).slice(-2));
  header.append('th').attr('scope','col').text('Firsts');
  const rows = record.append('tbody').selectAll('tr').data(markets).join('tr');
  const marketLabel = rows.attr('class',m=>m.key).append('th').attr('scope','row');
  marketLabel.append('span').text(m=>m.name);
  rows.selectAll('td').data((_,i)=>streak.map(d=>d.ranks[i])).join('td')
    .classed('hit',rank=>rank===1).attr('title',rank=>'Local rank #'+rank)
    .each(function(rank){
      const cell=d3.select(this);
      if(rank===1)cell.append('i').attr('class','market-marker').attr('aria-hidden','true');
      else cell.append('span').attr('aria-hidden','true').text('–');
      cell.append('span').attr('class','sr').text('Local rank #'+rank);
    });
  rows.append('td').attr('class','win-total').text((_,i)=>streak.filter(d=>d.ranks[i]===1).length+'/'+streak.length);
}

function salesRank(games,game,sales) {
  return 1+games.filter(other=>sales(other)>sales(game)).length;
}

function yearlyBestsellers(cohort, market=2) {
  const world = cohort.games[0];
  const local = d3.greatest(cohort.games,g=>g.local[market]);
  return local.local[market]>0 && local!==world?[world,local]:[world];
}

function buildReversal(annual) {
  const yearPicker = byId('reversal-year');
  const titles = ['Call of Duty: Black Ops II','Animal Crossing: New Leaf'];
  const names = ['Worldwide',...markets.map(m=>m.name)];
  const headlines = ['One game leads worldwide','The worldwide leader holds in North America',
    'Europe has the same #1','In Japan, the ranks flip'];
  const captions = ['Black Ops II is #1. Animal Crossing is #6.',
    'Black Ops II stays first. Animal Crossing drops to #19.',
    'Black Ops II still leads, while Animal Crossing comes ninth.',
    'Animal Crossing takes #1. Black Ops II falls to #12.'];
  const measures = [g=>g.global,...markets.map((_,i)=>g=>g.local[i])];
  if(yearPicker)d3.select(yearPicker).selectAll('option').data(years).join('option').text(year=>year);
  const milestones = d3.selectAll('[data-comparison-year]');
  const controls = d3.select('#reversal-controls').selectAll('button').data(names).join('button')
    .attr('type','button').text(name=>name);
  const svg = d3.select('#reversal-chart');
  const grid = svg.append('g').attr('class','rank-grid');
  const guide = svg.append('line').attr('class','rank-guide');
  const traces = svg.append('g');
  let games,series,points,year;
  const x = d3.scaleLinear().domain([0,3]);
  const y = d3.scaleLinear().domain([1,20]);
  const line = d3.line().defined(d=>d.rank!==null).x(d=>x(d.i)).y(d=>y(d.rank));
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let progress = 0, current = -1;
  function draw(position) {
    progress=position;
    const frame = Math.min(3,position);
    const step = Math.min(3,Math.floor(frame+.005));
    const reach = reducedMotion.matches ? step : frame;
    guide.attr('x1',x(step)).attr('x2',x(step));
    series.select('path').attr('d',g=>{
      const end = Math.floor(reach);
      const ranks = g.ranks.slice(0,end+1).map((rank,i)=>({rank,i}));
      if(end<3 && g.ranks[end]!==null && g.ranks[end+1]!==null){
        ranks.push({rank:d3.interpolateNumber(g.ranks[end],g.ranks[end+1])(reach-end),i:reach});
      }
      return line(ranks);
    });
    points.attr('transform',d=>'translate('+x(d.i)+','+y(d.rank)+')')
      .attr('opacity',d=>d.i>step?0:d.i===step?1:.56);
    if(step===current)return;
    current=step;
    const [,japan] = games;
    byId('reversal-headline').textContent=year===2012?headlines[step]:names[step]+' · '+year;
    const describe = g=>g.title+(g.ranks[step]===null?' has no recorded sales':' is #'+g.ranks[step]);
    byId('reversal-caption').textContent=year===2012?captions[step]:games.map(describe).join('. ')+'.'+
      (!japan && annual.get(year).regions[2].total?' It also led Japan.':'');
    controls.attr('aria-pressed',(_,i)=>i===step);
    svg.attr('aria-label',names[step]+', '+year+'. '+games.map(describe).join('. '));
  }
  function layout() {
    const {width,height} = svg.node().getBoundingClientRect();
    const first = (width-3*parseFloat(getComputedStyle(byId('reversal-controls')).columnGap))/8;
    x.range([first,width-first]); y.range([16,height-18]);
    const ticks = [1,...y.ticks(4).filter(rank=>rank>1)];
    grid.selectAll('line').data(ticks).join('line').attr('x1',first).attr('x2',width-9).attr('y1',y).attr('y2',y);
    grid.selectAll('text').data(ticks).join('text').attr('x',0).attr('y',y).attr('dy','.34em').text(rank=>'#'+rank);
    guide.attr('y1',7).attr('y2',height-10);
    draw(progress);
  }
  function selectYear(value) {
    year=value;
    const cohort = annual.get(year);
    const titlesToPlot = yearPicker?yearlyBestsellers(cohort):titles.map(title=>cohort.games.find(g=>g.title===title));
    games = titlesToPlot.map((game,i)=>({
      title:game.title,style:i===0?'ops':'crossing',
      ranks:measures.map(sales=>sales(game)>0?salesRank(cohort.games,game,sales):null)
    }));
    d3.select('.reversal-key').selectAll('span').data(games).join('span')
      .attr('class',g=>g.style).text((g,i)=>yearPicker?(i===0?'Worldwide #1: ':'Japan #1: ')+g.title:g.title);
    series = traces.selectAll('g.rank-series').data(games).join(enter=>{
      const groups = enter.append('g');
      groups.append('path');
      groups.append('g').attr('class','rank-points');
      return groups;
    }).attr('class',g=>'rank-series '+g.style);
    points = series.select('.rank-points').selectAll('g').data((g,seriesIndex)=>g.ranks
      .flatMap((rank,i)=>rank===null?[]:[{rank,i,label:seriesIndex===0 || rank!==games[0].ranks[i]}]),d=>d.i)
      .join(enter=>{
        const labels=enter.append('g');
        labels.append('circle').attr('r',4.5);
        labels.append('text').attr('x',8).attr('dy','.34em');
        return labels;
      });
    points.select('text').text(d=>d.label?'#'+d.rank:'');
    y.domain([1,Math.max(5,d3.max(games.flatMap(g=>g.ranks)))]).nice(4);
    y.domain([1,y.domain()[1]]);
    if(yearPicker)yearPicker.value=year;
    milestones.attr('aria-pressed',function(){return +this.dataset.comparisonYear===year;});
    current=-1;
    layout();
  }
  selectYear(2012);
  new ResizeObserver(layout).observe(svg.node());
  const jump = scrollStory(document.querySelector('.reversal-run'),3.55,draw);
  controls.on('click',(_,name)=>jump(names.indexOf(name)));
  return selectYear;
}

function buildAudienceStory(annual) {
  const run = document.querySelector('.audience-run');
  const chart = d3.select('#audience-rows');
  const finding = byId('audience-finding');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let rows,progress=run?0:2.5;
  function draw(position){
    progress=position;
    const current = Math.min(2,Math.floor(position+.43));
    rows.each(function(_,i){
      const draw = i===0 ? 1 : reducedMotion.matches ? Number(i<=current) : Math.min(1,Math.max(0,(position-i+1-.18)/.65));
      this.style.setProperty('--visible',draw);
      this.setAttribute('aria-hidden',String(draw===0));
    });
  }
  function selectYear(value,market=2){
    const year = annual.get(value);
    const all = {title:'All '+value+' releases',local:year.regions.map(r=>r.total)};
    const games = [all,...yearlyBestsellers(year,market)];
    const order = [market,...[2,1,0].filter(i=>i!==market)];
    if(byId('audience-cohort'))byId('audience-cohort').textContent=value+' releases · Three markets';
    const reference = byId('audience-reference');
    if(reference){
      reference.hidden=!all.local[market];
      reference.querySelector('span').textContent=markets[market].name+'’s share across all '+value+' releases';
      d3.select('.share-legend').selectAll('span').data(order).each(function(i){
        d3.select(this).select('i').attr('class','market-marker '+markets[i].key);
        this.lastChild.textContent=markets[i].name;
      });
    }
    const groups = games.map((game,i)=>{
      const {exact,counts} = copiesPerHundred(game.local);
      const ranks = i===0 ? null : [salesRank(year.games,game,g=>g.global),
        game.local[market]>0?salesRank(year.games,game,g=>g.local[market]):null];
      return {title:game.title,exact,counts,ranks};
    });
    if(finding){
      const [,world,local]=groups;
      finding.textContent=local?markets[market].name+' accounted for '+world.counts[market]+
        ' of every 100 copies of the worldwide hit and '+local.counts[market]+' of every 100 of its local bestseller.':
        world.ranks[1]===1?'The same game led worldwide and in '+markets[market].name+'.':'';
    }
    rows = chart.selectAll('.audience-row').data(groups).join(enter=>{
      const row = enter.append('div').attr('class','audience-row');
      const label = row.append('div').attr('class','audience-label');
      label.append('h4');
      label.append('strong');
      row.append('div').attr('class','copy-bar').attr('role','img').append('div').attr('class','bar-fill');
      return row;
    });
    const heading=rows.select('h4').text(g=>g.title);
    heading.filter(g=>g.ranks).append('small').text(g=>'#'+g.ranks[0]+' worldwide · '+
      (g.ranks[1]===null?'No recorded sales in ':'#'+g.ranks[1]+' in ')+markets[market].name);
    rows.select('strong').attr('class',markets[market].key).text(g=>g.counts[market]+' in '+markets[market].name);
    rows.select('.copy-bar').attr('aria-label',g=>g.title+', out of 100 copies: '+order.map(i=>g.counts[i]+' in '+markets[i].name).join(', '));
    rows.select('.bar-fill').each(function(g){
      const segments = d3.select(this).selectAll('span').data(order).join('span')
        .attr('class',i=>markets[i].key).style('width',i=>g.exact[i]+'%')
        .attr('title',i=>markets[i].name+' '+share(g.exact[i]/100));
      segments.selectAll('b').data(i=>g.exact[i]>=8?[g.counts[i]]:[]).join('b').text(n=>n);
    });
    chart.style('--benchmark',groups[0].exact[market]+'%').classed('no-benchmark',!all.local[market]);
    draw(progress);
  }
  selectYear(2012);
  if(run)scrollStory(run,2.5,draw);
  return selectYear;
}

function parseSale(row) {
  const year=Number(row.Year);
  if(year<1980 || year>2016 || !Number.isInteger(year))return null;
  return {
  year,
  title: row.Name,
  platform: row.Platform,
  genre: row.Genre,
  publisher: row.Publisher,
  global: Math.round(Number(row.Global_Sales)*100),
  local: markets.map(({field}) =>
    Math.round(Number(row[field])*100))
};
}

function loadSales() {
  if(location.protocol!=='file:')return d3.csv('data/vgsales.csv',parseSale);
  return new Promise((resolve,reject)=>{
    const script = document.createElement('script');
    script.src = 'data/vgsales-local.js';
    script.onload = ()=>resolve(window.gameSalesCsv);
    script.onerror = ()=>reject(new Error('Could not open the local sales data.'));
    document.head.append(script);
  }).then(csv=>d3.csvParse(csv,parseSale));
}


function buildIntro() {
  const powerButton = byId('power-button');
  const startButton = byId('start-button');
  const screenOff = byId('screen-off');
  const screenOn = byId('screen-on');
  const powerLight = byId('power-light');
  const powerStatus = byId('power-status');
  const instruction = byId('intro-instruction');

  let poweredOn = false;

  powerButton.addEventListener('click', () => {
    poweredOn = !poweredOn;

    screenOff.hidden = poweredOn;
    screenOn.hidden = !poweredOn;

    byId('tv-screen').classList.toggle('active', poweredOn);

requestAnimationFrame(() => {
  screenOn.classList.toggle('active', poweredOn);
});

    powerLight.classList.toggle('active', poweredOn);

    powerButton.setAttribute('aria-pressed', poweredOn);

    if (poweredOn) {
      powerStatus.textContent = 'POWER ON';
      instruction.textContent = 'Press START to begin your journey';
      powerButton.setAttribute('aria-label', 'Turn off television');
    } else {
      powerStatus.textContent = 'STANDBY';
      instruction.textContent = 'Press the power button to begin';
      powerButton.setAttribute('aria-label', 'Turn on television');
    }
  });

  startButton.addEventListener('click', () => {
    byId('about').scrollIntoView({behavior: 'smooth'});
  });
}

function buildDiscoveries() {
  const discoveries = d3.selectAll('.level-discovery');

  discoveries.classed('waiting', true);

  function revealDiscoveries() {
    discoveries.each(function() {
      const position = this.getBoundingClientRect();

      if (!this.hidden &&
          position.top < window.innerHeight * .85) {
        d3.select(this).classed('waiting', false);
      }
    });
  }

  window.addEventListener('scroll', revealDiscoveries);

  revealDiscoveries();
}



buildIntro();
buildDiscoveries();

loadSales().then(records=>{
  const annual=summarize(records);
  byId('load-status').textContent='';
  buildTimeline(annual);
  const openRegional=buildRegionalStory(annual,records);
  // buildReversal(annual);
  // buildAudienceStory(annual);
  buildAgreement(annual,markets,audienceLink);
  buildMarketLab(records.map(({year,genre,local})=>({year,genre,NA:local[0]/100,EU:local[1]/100,JP:local[2]/100})),{
    NA:'North America',EU:'Europe',JP:'Japan'
  });
  const openAudience=buildAudience(annual);
  function followAnchor() {
    const [id,query] = location.hash.slice(1).split('?');
    const target = byId(id);
    if(id==='explorer' && query){
      openAudience(new URLSearchParams(query));
      byId('finder-heading').focus({preventScroll:true});
    }
    if(id.startsWith('regional-'))openRegional(Number(id.slice(9)));
    else target?.scrollIntoView();
  }
  document.addEventListener('click',event=>{
    const link=event.target.closest('a');
    if(!link || !/^#(?:regional-\d+|explorer\?)/.test(link.getAttribute('href') || '') ||
      event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)return;
    event.preventDefault();
    if(link.hash!==location.hash)history.pushState(null,'',link.hash);
    followAnchor();
  });
  window.addEventListener('hashchange',followAnchor);
  followAnchor();
}).catch(error=>{
  console.error(error);
  const status = byId('load-status');
  status.textContent='The sales data could not load. ';
  const link = document.createElement('a');
  link.href='https://hitarthss.github.io/what-was-everyone-playing/'+location.pathname.split('/').pop();
  link.textContent='Open the published visualization';
  status.append(link,'.');
});
