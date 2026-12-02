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
      const ranked = games.filter(game=>game.local[i]>0).sort((a,b)=>b.local[i]-a.local[i]);
      const total = d3.sum(ranked,g=>g.local[i]);
      const platformPeak = d3.max(platforms.values(),s=>s.local[i]);
      return {
        total,ranked,
        platforms:total ? Array.from(platforms,([code,sales])=>sales.local[i]===platformPeak ? code : null).filter(Boolean) : [],
        best:ranked.filter(game=>game.local[i]===ranked[0].local[i])
      };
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
    byId('year-caption').textContent = milestones[year] || '';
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
  return display;
}

function buildRankings(annual,showAudience) {
  const picker = byId('ranking-year'), compare = byId('contrast-year');
  years.forEach(year=>picker.add(new Option(year,year)));
  const body = d3.select('#rank-body');
  const rankRows = d3.select('#rank-chart').selectAll('div').data(markets).join('div').attr('class','local-rank');
  rankRows.append('span').text(m=>m.name);
  rankRows.append('i').attr('aria-hidden','true');
  rankRows.append('strong');
  let year = 2004, selected;

  function drawRank() {
    const regions = annual.get(year).regions;
    const ranks = regions.map((r,i)=>selected.local[i] ? r.ranked.findIndex(g=>g.local[i]===selected.local[i])+1 : null);
    rankRows.classed('rank-first',(_,i)=>ranks[i]===1);
    rankRows.select('strong').text((_,i)=>ranks[i]?'#'+ranks[i]:'No sales');
  }
  function inspect(game) {
    selected = game;
    byId('rank-title').textContent=game.title;
    body.selectAll('button').attr('aria-pressed',g=>g===game);
    drawRank();
  }
  function changeYear(value) {
    year=value;picker.value=year;
    compare.textContent='Compare with '+(year===2012?2004:2012);
    const regions=annual.get(year).regions;
    const covered = regions.filter(r=>r.total);
    const consoles = new Set(covered.flatMap(r=>r.platforms));
    const games = new Set(covered.flatMap(r=>r.best));
    const firstConsole = consoleName(consoles.values().next().value);
    let takeaway;
    if(year===2012) takeaway='North America and Europe shared a best-selling game even though different consoles led their markets.';
    else if(covered.length<3) takeaway='The file records game sales in North America and Europe for '+year+', with none recorded in Japan.';
    else if(consoles.size===1 && games.size===3) takeaway='In '+year+', '+firstConsole+' led all three markets, yet each one had a different best-selling game.';
    else if(games.size===1) takeaway=games.values().next().value.title+' was the best-selling game in all three markets.';
    else takeaway='The three markets had '+consoles.size+' leading '+(consoles.size===1?'console':'consoles')+' and '+games.size+' best-selling games in '+year+'.';
    byId('rank-takeaway').textContent=takeaway;
    const rows=body.selectAll('tr').data(regions).join(enter=>{
      const tr=enter.append('tr');
      tr.append('th').attr('scope','row').text((_,i)=>markets[i].name);
      tr.append('td').attr('class','console');
      tr.append('td').attr('class','games');
      return tr;
    });
    rows.select('.console').text(region=>region.platforms.map(consoleName).join(' / ') || 'No recorded sales');
    rows.select('.games').selectAll('button').data(region=>region.best).join('button').attr('type','button')
      .text(game=>game.title).on('click',(_,game)=>inspect(game));
    rows.select('.games').selectAll('span').data(region=>region.best.length?[]:[null]).join('span').text('—');
    inspect(regions.find(r=>r.best.length).best[0]);
  }
  picker.onchange=()=>changeYear(Number(picker.value));
  compare.onclick=()=>changeYear(year===2012?2004:2012);
  byId('follow-game').onclick=()=>showAudience(selected);
  byId('revisit').onclick=()=>changeYear(2012);
  changeYear(year);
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
  const showAudience=buildAudience(annual);
  buildRankings(annual,showAudience);
}).catch(error=>{
  console.error(error);
  byId('load-status').textContent='The sales data could not load. Reload the page to try again.';
});
