loadGameSales().then(({profiles, dated}) => {
  const platforms = Array.from(profiles.Global_Sales.keys());
  let market = 'Global_Sales';
  const series = p=>profiles[market].get(p);
  const leader = (market, year) => {
    const totals = profiles[market];
    const first = d3.greatest(platforms, platform=>at(totals.get(platform),year).sales);
    return at(totals.get(first),year).sales ? first : null;
  };
  const championsByMarket = Object.fromEntries(Object.keys(markets).map(key=>[
    key,Array.from(new Set(years.map(year=>leader(key,year)).filter(Boolean)))
  ]));
  const champions = Array.from(new Set(Object.values(championsByMarket).flat()));
  const marketInput = id('history-market');
  Object.entries(markets).forEach(([key,label])=>marketInput.add(new Option(label,key)));
  const svg = d3.select('#history-chart');
  const grid = svg.append('g'), traces = svg.append('g'), cursor = svg.append('g');
  const yearRule = cursor.append('line').attr('class','year-rule');
  const points = cursor.append('g');
  const yearInput = id('history-year'), rankingYear = id('ranking-year');
  const runway = id('history-runway'), stage = runway.firstElementChild;
  const scrollLength = ()=>runway.offsetHeight-stage.offsetHeight;
  let selected = 1980, timer;
  const milestones = d3.selectAll('.milestones button');

  const regional = setupRegionalGames(dated,(market,year)=>{
    stop();
    setMarket(market,year);
    goToYear(year);
    marketInput.focus({preventScroll:true});
  }, {highlightAudience:true, searchInput:id('game-search')});
  function rankYear(year) {
    rankingYear.value = year;
    const winners = regions.map(key=>leader(key,year));
    const uniquePlatforms = new Set(winners.filter(Boolean)).size;
    const uniqueGames = regional.drawLeaders(year,winners,true);
    id('platform-count').textContent = uniquePlatforms;
    id('platform-count').nextElementSibling.textContent = uniquePlatforms===1 ? 'leading console' : 'leading consoles';
    id('game-count').textContent = uniqueGames;
    id('game-count').nextElementSibling.textContent = uniqueGames===1 ? 'best-selling game' : 'best-selling games';
    id('coverage-note').textContent = winners.every(Boolean) ? 'Across all three markets' : 'Two markets with recorded sales';
  }
  years.forEach(y=>rankingYear.add(new Option(y,y)));
  rankingYear.onchange = ()=>rankYear(+rankingYear.value);
  document.querySelectorAll('[data-compare]').forEach(link=>{
    link.onclick = ()=>rankYear(+link.dataset.compare);
  });

  const x = d3.scaleLinear().domain(d3.extent(years));
  const y = d3.scaleLinear();
  const line = d3.line().defined(d=>d.games.length).x(d=>x(d.year)).y(d=>y(d.sales)).curve(d3.curveMonotoneX);
  const lines = traces.selectAll('path').data(champions).join('path')
    .attr('fill','none').attr('stroke',hue).attr('stroke-dasharray',dash).attr('stroke-linecap','round');
  const axis = svg.append('g').attr('class','history-axis');
  const keyItems = d3.select('#history-key').selectAll('span').data(champions).join('span').style('--console',hue);
  keyItems.append('i').attr('aria-hidden','true');
  keyItems.append('b').text(name);

  function stop() {clearInterval(timer);timer=null;id('play-history').textContent='Play years';}
  function selectYear(year, moving=false) {
    selected = year;
    yearInput.value = year;
    id('history-value').textContent = year;
    const first = leader(market,year);
    id('history-leader').textContent = first ? name(first)+' leads with '+copies(at(series(first),year).sales)+' copies' : 'No recorded sales in this market';
    svg.attr('aria-label',markets[market]+' game sales by release year. '+year+', '+id('history-leader').textContent+'.');
    const style = lines.interrupt();
    (moving && !reducedMotion.matches ? style.transition().duration(200) : style)
      .attr('opacity',p=>p===first ? 1 : .46).attr('stroke-width',p=>p===first ? 3.5 : 1.8);
    keyItems.classed('current',p=>p===first);
    milestones.attr('aria-pressed',function(){return market==='Global_Sales' && +this.dataset.year===year;});
    const position = cursor.interrupt();
    (moving && !reducedMotion.matches ? position.transition().duration(160) : position)
      .attr('transform','translate('+x(year)+',0)');
    points.selectAll('circle').data(championsByMarket[market].filter(p=>at(series(p),year).sales),p=>p)
      .join('circle').attr('cy',p=>y(at(series(p),year).sales)).attr('r',p=>p===first?5.8:3)
      .attr('fill',hue).attr('stroke','var(--panel)').attr('stroke-width',1.5);
  }
  function draw() {
    const {width,height} = svg.node().getBoundingClientRect();
    x.range([38,width-22]); y.range([height-27,12]);
    grid.selectAll('line').data(y.ticks(4)).join('line').attr('x1',38).attr('x2',width-22)
      .attr('y1',y).attr('y2',y).attr('stroke','var(--line)');
    grid.selectAll('text').data(y.ticks(4)).join('text').attr('x',30).attr('y',d=>y(d)+4).attr('text-anchor','end').text(d=>d);
    const dates = width<490 ? [1980,1990,2000,2010,2016] : [1980,1985,1990,1995,2000,2005,2010,2016];
    axis.selectAll('text').data(dates).join('text').attr('x',x).attr('y',height-5).attr('text-anchor','middle').text(d=>d);
    lines.attr('d',p=>line(series(p)));
    yearRule.attr('y1',7).attr('y2',height-26);
    cursor.interrupt().attr('transform','translate('+x(selected)+',0)');
    points.selectAll('circle').attr('cy',p=>y(at(series(p),selected).sales));
  }
  function setMarket(key,year) {
    market = key;
    marketInput.value = key;
    const visible = championsByMarket[key];
    const maximum = d3.max(visible,p=>d3.max(series(p),d=>d.sales));
    y.domain([0,maximum*1.08]).nice(4);
    lines.attr('display',p=>visible.includes(p) ? null : 'none');
    keyItems.style('display',p=>visible.includes(p) ? null : 'none');
    draw();
    selectYear(year);
  }
  function goToYear(year, moving = false) {
    selectYear(year,moving);
    const distance = (year-1980)/36*scrollLength();
    window.scrollBy({top:runway.getBoundingClientRect().top-8+distance, behavior:'instant'});
  }
  setMarket(market,selected);
  rankYear(2004);
  marketInput.onchange = ()=>{stop();setMarket(marketInput.value,selected);};
  new ResizeObserver(draw).observe(svg.node());
  yearInput.oninput = ()=>{stop();goToYear(+yearInput.value);};
  milestones.on('click',function(){
    stop();
    const year = +this.dataset.year;
    setMarket('Global_Sales',year);
    goToYear(year);
    rankYear(year);
  });
  function closestYear(event) {return Math.round(x.copy().clamp(true).invert(d3.pointer(event,svg.node())[0]));}
  svg.on('pointerdown',function(event){
    this.setPointerCapture(event.pointerId);
    stop();goToYear(closestYear(event));
  }).on('pointermove',event=>{
    if(event.buttons===1 && selected!==closestYear(event)) goToYear(closestYear(event));
  });
  id('play-history').onclick = ()=>{
    if(timer){stop();return;}
    goToYear(selected===2016 ? 1980 : selected+1,true);
    if(selected===2016)return;
    id('play-history').textContent='Pause';
    timer=setInterval(()=>{goToYear(selected+1,true);if(selected===2016)stop();},1000);
  };
  let scrollFrame;
  function followScroll() {
    const progress = Math.max(0,Math.min(1,(8-runway.getBoundingClientRect().top)/scrollLength()));
    const next = 1980 + Math.round(progress*36);
    if(next!==selected){stop();selectYear(next,true);}
  }
  window.addEventListener('scroll',()=>{
    cancelAnimationFrame(scrollFrame);
    scrollFrame=requestAnimationFrame(followScroll);
  },{passive:true});
  followScroll();
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
}).catch(error=>{
  console.error(error);
  id('history-leader').textContent = 'Game sales could not load.';
  id('edition-status').textContent = 'Reload the page to try again.';
});
