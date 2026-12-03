'use strict';

const predictionForm = document.querySelector('#prediction');
const predictionInput = document.querySelector('#prediction-years');
const predictionStatus = document.querySelector('#prediction-status');
const predictionKey = 'press-start-agreement-guess';
const genreEras = new Map([['all',[1980,2016]],['1996',[1996,2004]],['2005',[2005,2009]],['2010',[2010,2016]]]);
let prediction = null;
let agreementResult;
try { prediction = sessionStorage.getItem(predictionKey); } catch {}

function showPrediction() {
  if(!agreementResult || prediction===null)return;
  const {actual,total} = agreementResult;
  const guess = Number(prediction);
  const gap = Math.abs(guess-actual);
  for(const [type,value] of [['guess',guess],['actual',actual]]){
    byId('prediction-'+type+'-value').textContent=value+' of '+total+' years';
    d3.select('#prediction-'+type+'-tiles').selectAll('span').data(d3.range(total)).join('span')
      .classed('filled',i=>i<value);
  }
  byId('prediction-difference').textContent=gap===0?'You got it exactly right.':
    'Your guess was '+gap+' year'+(gap===1?'':'s')+' '+(guess>actual?'higher':'lower')+' than the result.';
  byId('agreement-score').hidden=true;
  byId('prediction-reveal').hidden=false;
}

function markPrediction() {
  predictionStatus.textContent='Saved. Keep scrolling for the reveal.';
  predictionForm.querySelector('button').textContent='Update guess';
}

if(prediction!==null){
  predictionInput.value=prediction;
  markPrediction();
}

predictionForm.addEventListener('submit',event=>{
  event.preventDefault();
  prediction=predictionInput.value;
  try { sessionStorage.setItem(predictionKey,prediction); } catch {}
  markPrediction();
  showPrediction();
});

function buildReleaseAtlas(annual) {
  const totals = d3.rollup(
    Array.from(annual.values()).flatMap(d=>Array.from(d.platforms)),
    entries=>d3.sum(entries,d=>d[1].global),d=>d[0]
  );
  const platforms = d3.sort(totals.keys(),code=>-totals.get(code)).slice(0,8);
  const releases = years.map(year=>{
    const cohort = annual.get(year);
    return {year,...cohort,total:d3.sum(cohort.platforms.values(),d=>d.global)};
  });
  const peak = d3.greatest(releases,d=>d.total);
  const max = d3.max(releases,d=>d3.max(platforms,code=>d.platforms.get(code)?.global ?? 0));
  const styles = getComputedStyle(document.documentElement);
  const heat = d3.scaleSequentialSqrt([0,max],d3.interpolateRgb(styles.getPropertyValue('--tile-zero'),styles.getPropertyValue('--mint')));
  const bar = d3.scaleLinear([0,d3.max(releases,d=>d3.max(d.platforms.values(),p=>p.global))],[0,1]).nice();
  const slider = byId('atlas-range');
  const strip = document.querySelector('.atlas-scroll');
  const bars = d3.select('.atlas-platform-bars');
  d3.select('.atlas-platforms').selectAll('span').data(platforms).join('span')
    .attr('title',consoleName).text(code=>code);
  byId('atlas-max').textContent=copies(max);
  const buttons = d3.select('.atlas-years').selectAll('button').data(releases).join('button')
    .attr('type','button').attr('aria-label',d=>d.year+' releases, '+copies(d.total)+' copies worldwide')
    .classed('atlas-peak',d=>d===peak);
  buttons.append('span').attr('class','atlas-year-label').attr('aria-hidden','true')
    .text(d=>d.year%5===0 || d===peak || d.year===2016?'’'+String(d.year).slice(-2):'');
  buttons.selectAll('.atlas-tile').data(d=>platforms.map(code=>({code,year:d.year,value:d.platforms.get(code)?.global ?? 0})))
    .join('span').attr('class','atlas-tile').attr('aria-hidden','true')
    .style('background',d=>d.value?heat(d.value):null)
    .attr('title',d=>consoleName(d.code)+' · '+d.year+' releases · '+copies(d.value)+' copies');
  const nodes = buttons.nodes();

  function select(year,keepVisible=true) {
    const i = year-years[0];
    const d = releases[i];
    const top = d3.sort(d.platforms,entry=>-entry[1].global).slice(0,4);
    const fraction = d3.sum(top,entry=>entry[1].global)/d.total;
    const selected = nodes[i];
    buttons.attr('aria-pressed',item=>item===d).attr('tabindex',item=>item===d?0:-1);
    slider.value=year;
    byId('atlas-value').textContent=year;
    byId('atlas-profile-year').textContent=year+' releases'+(d===peak?' · Highest sales total':'');
    byId('atlas-total').textContent=copies(d.total);
    byId('atlas-note').textContent=(top.length===1?'The leading console made':'The top '+top.length+' consoles made')+
      ' up '+share(fraction)+' of worldwide game sales for '+year+' releases.';
    const link = byId('atlas-game');
    const winner=d.games[0];
    link.textContent=winner.title;
    link.href=audienceLink(year,winner.title);
    byId('atlas-game-sales').textContent=copies(winner.global)+' copies';
    const regional = byId('atlas-regional');
    regional.href='#regional-'+year;
    regional.textContent='Compare '+year+' releases across markets';
    const rows = bars.selectAll('.atlas-bar').data(top).join(enter=>{
      const row = enter.append('div').attr('class','atlas-bar');
      row.append('span').attr('class','atlas-bar-name');
      row.append('span').attr('class','atlas-bar-track').attr('aria-hidden','true').append('i');
      row.append('strong');
      return row;
    });
    rows.select('.atlas-bar-name').text(([code])=>consoleName(code));
    rows.select('i').style('width',entry=>100*bar(entry[1].global)+'%');
    rows.select('strong').text(entry=>copies(entry[1].global));
    if(keepVisible && strip.scrollWidth>strip.clientWidth){
      const delta = selected.getBoundingClientRect().left-strip.getBoundingClientRect().left;
      strip.scrollLeft+=delta-(strip.clientWidth-selected.offsetWidth)/2;
    }
  }
  slider.addEventListener('input',()=>select(Number(slider.value)));
  buttons.on('click',(_,d)=>select(d.year));
  buttons.on('keydown',(event,d)=>{
    const next = {ArrowLeft:d.year-1,ArrowRight:d.year+1,Home:years[0],End:years.at(-1)}[event.key];
    if(next===undefined)return;
    event.preventDefault();
    const year = Math.max(years[0],Math.min(years.at(-1),next));
    select(year);
    nodes[year-years[0]].focus({preventScroll:true});
  });
  select(peak.year);
}

function buildGenreStory(records) {
  const split = sales=>[sales.global,...sales.local];
  const shares = new Map(Array.from(genreEras,([id,[start,end]])=>{
    const included = records.filter(d=>d.year>=start && d.year<=end);
    const totals = split(sumSales(included));
    const byGenre = d3.rollup(included,rows=>split(sumSales(rows)),d=>d.genre);
    return [id,Array.from(byGenre,([genre,sales])=>({genre,shares:sales.map((units,i)=>units/totals[i])}))];
  }));
  const picker=byId('genre-era');
  const format=d3.format('.1%');
  const columns=[{name:'Worldwide',key:'world'},...markets];
  const chart=d3.select('.genre-rows');
  const selected=['Action','Role-Playing'];
  const rows=chart.selectAll('.genre-row').data(columns).join('div').attr('class',d=>'genre-row '+d.key);
  rows.append('h4').text(d=>d.name);
  const marks=rows.append('div').attr('class','genre-pair').selectAll('.genre-measure').data((_,market)=>
    selected.map(genre=>({genre,market}))).join('div').attr('class','genre-measure');
  marks.append('span').text(d=>d.genre==='Role-Playing'?'Role-playing':d.genre);
  marks.append('span').attr('class','genre-track').attr('aria-hidden','true').append('i');
  marks.append('strong');
  const maximum=d3.max(Array.from(shares.values()).flat().filter(d=>selected.includes(d.genre)),d=>d3.max(d.shares));
  const scale=d3.scaleLinear([0,maximum],[0,1]).nice(4);
  const axis=chart.insert('div',':first-child').attr('class','genre-axis').attr('aria-hidden','true');
  axis.selectAll('span').data(scale.ticks(4)).join('span')
    .text(share).style('left',d=>100*scale(d)+'%');
  function draw(){
    const values=new Map(shares.get(picker.value).map(d=>[d.genre,d.shares]));
    const rolePlaying=values.get('Role-Playing');
    const value=d=>values.get(d.genre)[d.market];
    marks.select('strong').text(d=>format(value(d)));
    marks.select('i').style('width',d=>100*scale(value(d))+'%');
    marks.classed('genre-rpg',d=>d.genre==='Role-Playing');
    byId('genre-finding').textContent='Role-playing accounted for '+format(rolePlaying[3])+' of sales in Japan and '+format(rolePlaying[0])+' worldwide.';
  }
  picker.addEventListener('change',draw);
  draw();
  return shares;
}

function buildMarketLab(genreShares) {
  const shares=new Map(Array.from(genreShares,([id,values])=>
    [id,values.map(d=>({genre:d.genre,shares:d.shares.slice(1)}))]));
  const genres = d3.sort(shares.get('all').map(d=>d.genre));
  const era = byId('lab-era'), a = byId('lab-a'), b = byId('lab-b'), slider = byId('lab-weight');
  const jump = byId('lab-switch');
  const axis = d3.scaleLinear([0,d3.max(Array.from(shares.values()).flat(),d=>d3.max(d.shares))],[0,1]).nice(4);
  d3.select('.lab-axis').selectAll('span').data(axis.ticks(3)).join('span')
    .style('left',value=>axis(value)*100+'%').text(share);
  for(const picker of [a,b]){
    d3.select(picker).selectAll('option').data(markets).join('option')
      .attr('value',(_,i)=>i).text(d=>d.name);
  }
  a.value=0;
  b.value=2;
  const rows = d3.select('.lab-ranks').selectAll('.lab-genre').data(genres.map(genre=>({genre}))).join('div')
    .attr('class','lab-genre').attr('role','listitem').each(function(){
      const row = d3.select(this);
      row.append('span').attr('class','lab-genre-name');
      row.append('span').attr('class','lab-track').attr('aria-hidden','true').append('i');
      row.append('strong');
    });
  const format = d3.format('.1%');
  let crossover;
  function ranking(data,weight){
    return data.map(d=>({genre:d.genre,value:d.shares[a.value]*(1-weight/100)+d.shares[b.value]*weight/100}))
      .sort((first,second)=>second.value-first.value || d3.ascending(first.genre,second.genre));
  }
  function draw() {
    const weight = Number(slider.value);
    const data = ranking(shares.get(era.value),weight);
    byId('lab-a-weight').textContent=markets[a.value].name+' '+(100-weight)+'%';
    byId('lab-b-weight').textContent=markets[b.value].name+' '+weight+'%';
    slider.setAttribute('aria-valuetext',weight+'% '+markets[b.value].name+', '+(100-weight)+'% '+markets[a.value].name);
    byId('lab-result').textContent=data[0].genre+' leads at '+format(data[0].value);
    const ranked = rows.data(data,d=>d.genre).order()
      .style('--rank',(_,i)=>Math.min(i,6))
      .attr('aria-hidden',(_,i)=>i>=6?'true':null)
      .classed('lab-leader',(_,i)=>i===0)
      .classed('lab-outside',(_,i)=>i>=6);
    ranked.select('.lab-genre-name').text(d=>d.genre);
    ranked.select('.lab-track i').style('--length',d=>axis(d.value));
    ranked.select('strong').text(d=>format(d.value));
  }
  function configure() {
    for(const [picker,other] of [[a,b],[b,a]]){
      Array.from(picker.options).forEach(option=>option.disabled=option.value===other.value);
    }
    const data = shares.get(era.value);
    const first = ranking(data,0)[0].genre;
    crossover = d3.range(1,101).find(weight=>ranking(data,weight)[0].genre!==first);
    jump.hidden=crossover===undefined;
    if(crossover!==undefined)jump.textContent='See the lead change · '+crossover+'% '+markets[b.value].name;
    draw();
  }
  for(const select of [a,b,era])select.addEventListener('change',configure);
  slider.addEventListener('input',draw);
  jump.addEventListener('click',()=>{
    slider.value=crossover;
    draw();
  });
  configure();
}

function buildScorecard(annual) {
  const yearPicker = byId('reversal-year');
  d3.select(yearPicker).selectAll('option').data(years).join('option').text(year=>year);
  const milestones = d3.selectAll('[data-comparison-year]');
  const cards = d3.select('#scorecard-markets').selectAll('article').data(markets).join('article').attr('class',m=>m.key);
  const headers=cards.append('h4');
  headers.append('i').attr('class','market-marker').attr('aria-hidden','true');
  headers.append('span').text(m=>m.name);
  cards.append('strong').attr('class','scorecard-rank');
  cards.append('p').attr('class','scorecard-label');
  const local = cards.append('div').attr('class','scorecard-local');
  local.append('p').attr('class','eyebrow scorecard-local-label');
  local.append('div').attr('class','scorecard-titles');
  local.append('p').attr('class','scorecard-sales');
  function selectYear(year){
    const {games,regions}=annual.get(year);
    const winner=games[0];
    const results=markets.map((_,i)=>{
      const highest=d3.max(games,g=>g.local[i]);
      const leaders=regions[i].total>0?games.filter(g=>g.local[i]===highest):[];
      const rank=winner.local[i]>0?salesRank(games,winner,g=>g.local[i]):null;
      return {leaders,highest,rank};
    });
    const covered=results.filter(d=>d.leaders.length).length;
    const wins=results.filter(d=>d.rank===1).length;
    yearPicker.value=year;
    milestones.attr('aria-pressed',function(){return +this.dataset.comparisonYear===year;});
    const link=byId('scorecard-game');
    link.textContent=winner.title;
    link.href=audienceLink(year,winner.title);
    byId('scorecard-units').textContent=copies(winner.global)+' copies worldwide · '+year+' release';
    byId('scorecard-count').textContent=wins+' of '+covered;
    byId('scorecard-context').textContent='markets ranked it #1'+(covered<markets.length?' (with recorded sales)':'');
    cards.classed('market-match',(_,i)=>results[i].rank===1);
    cards.select('.scorecard-rank').text((_,i)=>results[i].rank?'#'+results[i].rank:'—');
    cards.select('.scorecard-label').text((_,i)=>results[i].rank===1?'Worldwide hit also won here':
      results[i].rank?'Local rank of the worldwide hit':results[i].leaders.length?'No copies recorded for the worldwide hit':'No sales recorded for this market');
    local.property('hidden',(_,i)=>!results[i].leaders.length);
    local.select('.scorecard-local-label').text((_,i)=>results[i].leaders.length>1?'Tied for local #1':'Local #1');
    local.select('.scorecard-titles').selectAll('a').data((_,i)=>results[i].leaders).join('a')
      .text(game=>game.title).attr('href',game=>audienceLink(year,game.title));
    local.select('.scorecard-sales').text((_,i)=>copies(results[i].highest)+' copies'+(results[i].leaders.length>1?' each':''));
  }
  selectYear(2012);
  return selectYear;
}

function buildGameChallenge(annual) {
  const guessButtons=d3.select('#game-guesses').selectAll('button').data(markets).join('button')
    .attr('type','button').attr('class',m=>m.key);
  guessButtons.append('i').attr('class','market-marker').attr('aria-hidden','true');
  guessButtons.append('span').text(m=>m.name);
  const rows=d3.select('#game-market-results').selectAll('div').data(markets).join('div').attr('class',m=>m.key);
  rows.append('dt').text(m=>m.name);
  rows.append('dd');
  const check=byId('check-game'), skip=byId('reveal-game'), result=byId('game-result');
  let active,choice,round=0,attempts=0,correct=0,revealed=false;
  function show(score){
    if(revealed || (score && choice===null))return;
    revealed=true;
    const {local,year} = active;
    const mix=copiesPerHundred(local);
    const biggest=d3.max(local);
    const winners=markets.filter((_,i)=>local[i]===biggest);
    const right=score && local[choice]===biggest;
    if(score){attempts++;correct+=Number(right);}
    byId('challenge-score').textContent=correct+' correct / '+attempts+(attempts===1?' guess':' guesses');
    const places=new Intl.ListFormat('en').format(winners.map(m=>m.name));
    byId('game-feedback').textContent=(score?(right?'Correct. ':'Your pick: '+markets[choice].name+'. '):'')+
      (winners.length===1?'Most copies sold in '+places+'.':'The lead was tied between '+places+'.');
    guessButtons.property('disabled',true).classed('answer',m=>winners.includes(m));
    check.disabled=true;
    skip.hidden=true;
    d3.select('#game-sales-tiles').selectAll('span').data(markets.flatMap((m,i)=>Array(mix.counts[i]).fill(m.key)))
      .join('span').attr('class',key=>key);
    rows.select('dd').text((_,i)=>{
      const rank=local[i]>0?' · #'+salesRank(annual.get(year).games,active,g=>g.local[i])+' locally':' · no recorded sales';
      return mix.counts[i]+' of 100 · '+copies(local[i])+' copies'+rank;
    });
    result.hidden=false;
    byId('game-feedback').focus({preventScroll:true});
  }
  guessButtons.on('click',(_,m)=>{
    choice=markets.indexOf(m);
    guessButtons.attr('aria-pressed',item=>item===m);
    check.disabled=false;
  });
  check.onclick=()=>show(true);
  skip.onclick=()=>show(false);
  return game=>{
    active=game;
    choice=null;
    round++;
    revealed=false;
    const canPlay=d3.sum(game.local)>0;
    byId('challenge-round').textContent='Round '+round;
    byId('game-name').textContent=game.title;
    byId('game-clue').textContent=game.year+' release · '+copies(game.global)+' copies worldwide';
    byId('game-feedback').textContent=canPlay?'':'No sales were recorded in these three markets.';
    guessButtons.attr('aria-pressed','false').classed('answer',false).property('disabled',!canPlay);
    check.disabled=true;
    skip.hidden=!canPlay;
    result.hidden=true;
  };
}

document.addEventListener('game-sales-ready',event=>{
  agreementResult=event.detail.agreement;
  showPrediction();
  buildReleaseAtlas(event.detail.annual);
  buildMarketLab(buildGenreStory(event.detail.records));
},{once:true});
