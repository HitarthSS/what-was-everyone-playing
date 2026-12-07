'use strict';

function buildAgreement(annual, markets, audienceLink, onYear=()=>{}) {
  const byId = id=>document.getElementById(id);
  const records = d3.range(1996,2017).map(year=>{
    const {games} = annual.get(year);
    const game = games[0];
    const ranks = markets.map((_,i)=>1 + d3.sum(games,g=>g.local[i]>game.local[i]));
    return {year,game,ranks,agreed:ranks.every(rank=>rank===1)};
  });
  const shared = records.filter(d=>d.agreed);
  const guesses = d3.selectAll('#guess-options button');
  const groups = d3.select('#agreement-grid').selectAll('.agreement-period')
    .data(d3.range(0,records.length,7).map(i=>records.slice(i,i+7))).join('div').attr('class','agreement-period');
  groups.append('div').attr('class','agreement-key').attr('aria-hidden','true').selectAll('span')
    .data(markets).join('span').attr('class',m=>m.key).text(m=>m.name);
  const buttons = groups.append('div').attr('class','agreement-years').selectAll('button').data(d=>d).join('button')
    .attr('type','button').classed('unanimous',d=>d.agreed)
    .attr('aria-label',d=>d.year+', '+d.game.title+'. '+markets.map((m,i)=>m.name+' rank '+d.ranks[i]).join(', '));
  buttons.append('span').attr('class','agreement-date').attr('aria-hidden','true').text(d=>'’'+String(d.year).slice(-2));
  buttons.selectAll('.agreement-cell').data(d=>d.ranks.map((rank,i)=>({rank,...markets[i]}))).join('span')
    .attr('class',d=>'agreement-cell '+d.key).attr('aria-hidden','true').each(function(d){
      if(d.rank===1)d3.select(this).append('i').attr('class','market-marker');
      else this.textContent='–';
    });
  const labels = d3.select('#agreement-ranks').selectAll('div').data(markets).join('div').attr('class',m=>m.key);
  labels.append('dt').text(m=>m.name);
  labels.append('dd');
  function select(d) {
    buttons.attr('aria-pressed',item=>item===d);
    byId('agreement-game').parentElement.hidden=false;
    byId('agreement-ranks').hidden=false;
    byId('agreement-year').textContent=d.year+' releases · Worldwide #1';
    byId('agreement-game').textContent=d.game.title;
    byId('agreement-game').href=audienceLink(d.year,d.game.title);
    labels.select('dd').text((_,i)=>'#'+d.ranks[i]);
  }
  buttons.on('click',(_,d)=>{select(d);onYear(d.year);});
  buttons.on('keydown',function(event,d){
    if(event.key!=='ArrowLeft' && event.key!=='ArrowRight')return;
    event.preventDefault();
    const i = Math.max(0,Math.min(records.length-1,records.indexOf(d)+(event.key==='ArrowLeft'?-1:1)));
    buttons.nodes()[i].focus();
    select(records[i]);
    onYear(records[i].year);
  });
  function revealAnswer() {
  byId('agreement-content').hidden = false;
  byId('agreement-discovery').hidden = false;
  byId('reveal-answer').hidden = true;

  byId('agreement').scrollIntoView({
    behavior: 'smooth'
  });
}

guesses.on('click', function() {
  const guess = this.textContent;

  guesses.attr('aria-pressed', function() {
    return this.textContent === guess;
  });

  byId('guess-status').textContent =
    'Prediction saved!';

  const result = byId('guess-result');

  result.hidden = false;

  result.textContent =
    'You guessed “' + guess.toLowerCase() +
    '.” The three markets agreed in only ' +
    shared.length + ' of ' + records.length +
    ' years.';

  revealAnswer();
});

byId('reveal-answer').addEventListener(
  'click', revealAnswer
);
  byId('agreement-count').textContent=shared.length;
  byId('agreement-total').textContent='of '+records.length+' years';
  byId('agreement-summary').textContent='All three were Pokémon releases, in '+new Intl.ListFormat('en').format(shared.map(d=>String(d.year)))+'.';
  const totals = d3.select('#agreement-market-totals').selectAll('div').data(markets).join('div').attr('class',m=>m.key);
  totals.append('dt').text(m=>m.name);
  totals.append('dd').text((_,i)=>records.filter(d=>d.ranks[i]===1).length+' / '+records.length);
  const filter = byId('agreement-filters');
  if(filter){
    const choices = [{name:'All markets'},...markets];
    const filters = d3.select(filter).selectAll('button').data(choices).join('button')
      .attr('type','button').text(m=>m.name);
    function highlight(market) {
      const index = markets.indexOf(market);
      filters.attr('aria-pressed',m=>m===market);
      groups.selectAll('.agreement-key span, .agreement-cell')
        .classed('market-muted',m=>index!==-1 && m.key!==market.key);
      const matches = records.filter(d=>index===-1?d.agreed:d.ranks[index]===1).length;
      byId('agreement-filter-result').textContent = matches+' of '+records.length+
        ' worldwide winners also led '+(index===-1?'all three markets.':market.name+'.');
    }
    filters.on('click',(_,m)=>highlight(m));
    highlight(choices[0]);
  }
  select(records.find(d=>d.year===1998));
  return {actual:shared.length,total:records.length,selectYear(year){
    const record = records.find(d=>d.year===year);
    if(record)select(record);
    else {
      buttons.attr('aria-pressed',false);
      byId('agreement-year').textContent=year+' falls outside the agreement grid’s 1996–2016 window.';
      byId('agreement-game').parentElement.hidden=true;
      byId('agreement-ranks').hidden=true;
    }
  }};
}

