'use strict';

const predictionForm = document.querySelector('#prediction');
const predictionInput = document.querySelector('#prediction-years');
const predictionStatus = document.querySelector('#prediction-status');
const predictionKey = 'press-start-agreement-guess';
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

function buildWorldLeaders(annual,onYear) {
  const series=years.map(year=>annual.get(year).games[0]);
  const ceiling=d3.max(series,g=>g.global);
  const range=byId('year-range'), link=byId('world-regional');
  const svg=d3.select('#world-sales');
  const x=d3.scaleLinear(d3.extent(years),[0,1]).clamp(true);
  const y=d3.scaleLinear([0,ceiling],[1,0]).nice();
  const grid=svg.append('g'), axis=svg.append('g');
  const points=svg.append('g').selectAll('circle').data(series).join('circle');
  points.append('title').text(g=>g.year+' · '+g.title+' · '+copies(g.global)+' copies');
  const stem=svg.append('line').attr('class','world-stem');
  const bars=d3.select('#world-game-bars');
  let selected=Number(range.value);

  function render(year) {
    selected=year;
    range.value=year;
    byId('year-value').textContent=year;
    const games=annual.get(year).games.slice(0,5);
    const leader=games[0];
    range.setAttribute('aria-valuetext',year+' · '+leader.title+' · '+copies(leader.global)+' copies');
    link.href='#reversal?year='+year;
    stem.attr('x1',x(year)).attr('x2',x(year)).attr('y1',y(0)).attr('y2',y(leader.global));
    points.classed('selected',g=>g.year===year).attr('r',g=>g.year===year?6:3);
    const rows=bars.selectAll('li').data(games).join(enter=>{
      const row=enter.append('li');
      row.append('a');
      row.append('strong');
      row.append('span').attr('class','world-bar').attr('aria-hidden','true').append('i');
      return row;
    });
    rows.select('a').text(g=>g.title).attr('href',g=>audienceLink(year,g.title));
    rows.select('strong').text(g=>copies(g.global));
    rows.select('i').style('transform',g=>'scaleX('+g.global/ceiling+')');
    d3.selectAll('[data-world-year]').attr('aria-pressed',function(){return +this.dataset.worldYear===year;});
  }
  function layout() {
    const {width,height}=svg.node().getBoundingClientRect();
    x.range([32,width-18]);
    y.range([height-25,12]);
    grid.selectAll('line').data(y.ticks(4)).join('line').attr('class','gridline')
      .attr('x1',x(1980)).attr('x2',x(2016)).attr('y1',y).attr('y2',y);
    grid.selectAll('text').data(y.ticks(4)).join('text').attr('x',25).attr('y',n=>y(n)+4)
      .attr('text-anchor','end').text(n=>n/100);
    axis.selectAll('text').data([1980,1990,2000,2010,2016]).join('text')
      .attr('x',x).attr('y',height-4).attr('text-anchor','middle').text(n=>n);
    points.attr('cx',g=>x(g.year)).attr('cy',g=>y(g.global));
    const leader=annual.get(selected).games[0];
    stem.attr('x1',x(selected)).attr('x2',x(selected)).attr('y1',y(0)).attr('y2',y(leader.global));
  }
  range.oninput=()=>onYear(Number(range.value));
  svg.on('click',event=>onYear(Math.round(x.invert(d3.pointer(event,svg.node())[0]))));
  d3.selectAll('[data-world-year]').on('click',function(){onYear(+this.dataset.worldYear);});
  layout();
  new ResizeObserver(layout).observe(svg.node());
  return render;
}

function buildGameLab(annual) {
  const a=byId('lab-a'), b=byId('lab-b'), range=byId('lab-weight'), jump=byId('lab-switch');
  const options=markets.map((m,i)=>({...m,i}));
  for(const picker of [a,b]){
    d3.select(picker).selectAll('option').data(options).join('option')
      .attr('value',m=>m.i).text(m=>m.name);
  }
  a.value=0;
  b.value=2;
  const rows=d3.select('.lab-ranks');
  const percent=d3.format('.1%');
  let year, entries, ceiling;

  function rank(weight) {
    return d3.greatest(entries,d=>d.a+(d.b-d.a)*weight);
  }
  function render() {
    const weight=Number(range.value);
    const ma=markets[a.value].name, mb=markets[b.value].name;
    byId('lab-a-weight').textContent=ma+' '+(100-weight)+'%';
    byId('lab-b-weight').textContent=mb+' '+weight+'%';
    range.setAttribute('aria-valuetext',weight+'% '+mb+', '+(100-weight)+'% '+ma);
    byId('lab-cohort').textContent=year+' releases · Share of the hypothetical mix';
    const top=entries.map(g=>({...g,value:g.a+(g.b-g.a)*weight/100}))
      .sort((first,second)=>second.value-first.value).filter(g=>g.value>0).slice(0,5);
    byId('lab-result').textContent=top.length?top[0].title+' leads':'No recorded sales in this market';
    const bars=rows.selectAll('li').data(top,g=>g.title).join(enter=>{
      const row=enter.append('li');
      row.append('span');
      row.append('strong');
      row.append('i').attr('aria-hidden','true');
      return row;
    });
    bars.select('span').text(g=>g.title);
    bars.select('strong').text(g=>percent(g.value));
    bars.select('i').style('transform',g=>'scaleX('+g.value/ceiling+')');
  }

  function selectYear(value) {
    year=value;
    const {games,regions}=annual.get(year);
    const covered=regions.filter(r=>r.total>0).length;
    const choices=options.filter(m=>regions[m.i].total>0);
    if(covered>=2){
      if(!regions[a.value].total)a.value=choices.find(m=>m.i!==+b.value).i;
      if(!regions[b.value].total)b.value=choices.find(m=>m.i!==+a.value).i;
    }
    for(const [picker,other] of [[a,b],[b,a]]){
      Array.from(picker.options).forEach(o=>o.disabled=!regions[o.value].total || o.value===other.value);
    }
    const left=+a.value,right=+b.value;
    entries=games.map(g=>({title:g.title,a:g.local[left]/(regions[left].total||1),b:g.local[right]/(regions[right].total||1)}));
    ceiling=d3.max(entries,g=>Math.max(g.a,g.b)) || 1;
    const initial=rank(0);
    const change=covered>=2?d3.range(1,101).find(w=>rank(w/100)!==initial):undefined;
    jump.hidden=change===undefined;
    if(change!==undefined){
      jump.textContent='See the lead change · '+change+'% '+markets[right].name;
      jump.onclick=()=>{range.value=change;render();};
    }
    range.disabled=covered<2;
    if(covered<2)range.value=regions[left].total?0:100;
    render();
  }

  a.onchange=b.onchange=()=>selectYear(year);
  range.oninput=render;
  return selectYear;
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
  cards.append('a').attr('class','scorecard-compare').text('Compare sales ↓');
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
    cards.select('.scorecard-compare').property('hidden',(_,i)=>!results[i].leaders.length)
      .attr('href',(_,i)=>'#regions?year='+year+'&market='+i)
      .attr('aria-label',m=>'Compare sales for '+m.name);
  }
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

function buildGameStory(annual) {
  const picker=byId('reversal-year'), market=byId('audience-market');
  const showWorld=buildWorldLeaders(annual,selectYear);
  const showRanks=buildScorecard(annual);
  const showAudience=buildAudienceStory(annual);
  const showLab=buildGameLab(annual);
  let selected, preferredMarket=2;
  d3.select(market).selectAll('option').data(markets).join('option')
    .attr('value',(_,i)=>i).text(m=>m.name);
  function selectYear(year, marketIndex=preferredMarket) {
    if(!annual.has(year))return;
    selected=year;
    preferredMarket=marketIndex;
    const {regions}=annual.get(year);
    Array.from(market.options).forEach(option=>option.disabled=!regions[option.value].total);
    market.value=regions[preferredMarket].total?preferredMarket:regions.findIndex(r=>r.total);
    showWorld(year);
    showRanks(year);
    showAudience(year,+market.value);
    showLab(year);
  }
  picker.onchange=()=>selectYear(+picker.value);
  market.onchange=()=>{
    preferredMarket=+market.value;
    showAudience(selected,preferredMarket);
  };
  d3.selectAll('[data-comparison-year]').on('click',function(){selectYear(+this.dataset.comparisonYear);});
  selectYear(+byId('year-range').value);
  return selectYear;
}

document.addEventListener('game-sales-ready',event=>{
  agreementResult=event.detail.agreement;
  showPrediction();
},{once:true});
