'use strict';

const byId = id=>document.getElementById(id);
const years = d3.range(1980,2017);
const markets = [{name:'North America',key:'na',sales:'NA'},{name:'Europe',key:'eu',sales:'EU'},{name:'Japan',key:'jp',sales:'JP'}];
const copies = value=>d3.format(',.2~f')(value/100)+'M';
const salesRank = (games,game,sales)=>1+d3.sum(games,g=>sales(g)>sales(game));
const audienceLink = (year,game)=>'#explorer?'+new URLSearchParams({year,game});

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
  return selectYear;
}

document.addEventListener('press-start-ready', event=>{
  const annual=d3.rollup(event.detail.filter(row=>row.year>=1980 && row.year<=2016), cohort=>{
    const sum=(records,key)=>d3.sum(records,d=>Math.round(100*d[key]));
    const games=d3.groups(cohort,d=>d.name).map(([title,records])=>({
      title,global:sum(records,'Global'),local:markets.map(m=>sum(records,m.sales))
    })).sort((a,b)=>b.global-a.global || d3.ascending(a.title,b.title));
    return {games,regions:markets.map(m=>({total:sum(cohort,m.sales)}))};
  },row=>row.year);
  const showScorecard=buildScorecard(annual);
  agreementResult=buildAgreement(annual,markets,audienceLink,showScorecard);
  function selectYear(year) {
    showScorecard(year);
    agreementResult.selectYear(year);
  }
  const picker=byId('reversal-year');
  picker.onchange=()=>selectYear(+picker.value);
  d3.selectAll('[data-comparison-year]').on('click',function(){selectYear(+this.dataset.comparisonYear);});
  selectYear(1998);
  showPrediction();

  function followYear(){
    const [id,query]=location.hash.slice(1).split('?');
    const year=Number(new URLSearchParams(query).get('year'));
    if(id.startsWith('regional-')){
      const regionalYear=Number(id.slice(9));
      if(annual.has(regionalYear)){
        selectYear(regionalYear);
        byId('annual-rankings').scrollIntoView();
      }
    } else if((id==='reversal' || id==='regions' || id==='annual-rankings') && annual.has(year)){
      selectYear(year);
      byId('annual-rankings').scrollIntoView();
    }
  }
  window.addEventListener('hashchange',followYear);
  byId('year-local').addEventListener('click',event=>{
    if(event.currentTarget.hash===location.hash && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey){
      event.preventDefault();
      followYear();
    }
  });
  followYear();

  const figures = document.querySelectorAll('.agreement-figure, .year-readout');
  const reveal = new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      if(!isIntersecting)continue;
      target.classList.add('entered');
      reveal.unobserve(target);
    }
  },{threshold:.22});
  figures.forEach(figure=>reveal.observe(figure));
},{once:true});
