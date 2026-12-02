function setupRegionalGames(rows, openMarket, {highlightAudience = false, searchInput} = {}) {
  const cohorts = d3.rollup(rows, releases => {
    const games = d3.groups(releases, d => d.Name).map(([title, versions]) => {
      const sales = regions.map(key => d3.sum(versions, d => Math.round(d[key] * 100)));
      return { title, versions, sales, total: d3.sum(sales) };
    }).sort((a,b) => b.total - a.total || d3.ascending(a.title,b.title));
    const leaders = regions.map((_,i) => {
      const best = d3.max(games, game=>game.sales[i]);
      return best ? games.filter(game=>game.sales[i]===best) : [];
    });
    return { games, leaders, totals: regions.map((_,i) => d3.sum(games, d => d.sales[i])) };
  }, d => +d.Year);

  function hundred(sales) {
    const total = d3.sum(sales);
    if (!total) return [0,0,0];
    const exact = sales.map(n => 100 * n / total);
    const counts = exact.map(Math.floor);
    const remainders = d3.range(3).sort((a,b) => (exact[b] - counts[b]) - (exact[a] - counts[a]));
    for (const i of remainders.slice(0,100 - d3.sum(counts))) counts[i]++;
    return counts;
  }

  function drawCopies(figure, cohort, game, moving = false) {
    const series = [
      { key:'all', label:'All games', counts:hundred(cohort.totals) },
      { key:'title', label:game.title, counts:hundred(game.sales) }
    ];
    const legend = figure.selectAll('.copy-legend').data([0]).join('div').attr('class','copy-legend');
    legend.selectAll('span').data(series).join('span').attr('class',d=>'sample-'+d.key).text(d=>d.label);
    const svg = figure.selectAll('svg').data([0]).join('svg').attr('role','img');
    const labels = figure.selectAll('.copy-markets').data([0]).join('div').attr('class','copy-markets');
    labels.selectAll('span').data(regions).join('span').text(key=>markets[key]);
    const step = 4.5, center = i => i * 110 + 55;
    const height = 22 + step * Math.ceil(d3.max(series, s=>d3.max(s.counts)) / 5);
    const floor = height - 4;
    svg.attr('viewBox','0 0 330 '+height).attr('aria-label',series.map(s=>
      s.label+'. '+(d3.sum(s.counts) ? regions.map((k,i)=>markets[k]+' '+s.counts[i]+' out of 100').join(', ') : 'No recorded copies in these markets')
    ).join('. '));
    svg.selectAll('line').data(regions).join('line').attr('x1',(_,i)=>center(i)-39).attr('x2',(_,i)=>center(i)+39)
      .attr('y1',floor+3).attr('y2',floor+3).attr('stroke','var(--line)').attr('stroke-width',.7);
    series.forEach(({key,counts}, s) => {
      const middle = i => center(i) + (s ? 17 : -17);
      const dots = counts.flatMap((n,i)=>d3.range(n).map(j=>[middle(i)+(j%5-2)*5, floor-Math.floor(j/5)*step]));
      const marks = svg.selectAll('g.dots-'+key).data([key]).join('g').attr('class','dots-'+key)
        .selectAll('g').data(dots).join(enter => {
          const mark = enter.append('g').attr('transform',d=>'translate('+d+')');
          if (s) mark.append('circle').attr('r',1.95);
          else mark.append('rect').attr('x',-1.7).attr('y',-1.7).attr('width',3.4).attr('height',3.4);
          return mark;
        }).interrupt();
      (moving && !reducedMotion.matches ? marks.transition().duration(380).ease(d3.easeCubicOut) : marks)
        .attr('transform',d=>'translate('+d+')');
      svg.selectAll('text.count-'+key).data(counts).join('text').attr('class','count-'+key)
        .attr('text-anchor','middle').attr('x',(_,i)=>middle(i)).attr('y',n=>floor-step*Math.max(0,Math.ceil(n/5)-1)-5)
        .text(n=>d3.sum(counts) ? n : '–');
    });
  }

  const yearInput = id('regional-year'), gameInput = id('regional-game');
  years.forEach(y=>yearInput.add(new Option(y,y)));
  const details = d3.select('#regional-details').selectAll('div').data(regions).join('div')
    .attr('role','group').attr('aria-label',key=>markets[key]);
  details.append('strong');
  details.append('span');
  details.append('button').attr('type','button').text('View timeline').attr('aria-label',key=>'View '+markets[key]+' timeline')
    .on('click',(_,key)=>openMarket(key,+yearInput.value));

  function update(moving) {
    const cohort = cohorts.get(+yearInput.value);
    const game = cohort.games.find(d=>d.title===gameInput.value);
    drawCopies(d3.select('#copy-chart'),cohort,game,moving);
    details.each(function(key,i) {
      const group = d3.select(this), sales = game.sales[i];
      const rank = 1 + d3.sum(cohort.games,d=>Number(d.sales[i]>sales));
      const versions = d3.rollups(game.versions, rows=>d3.sum(rows,d=>Math.round(d[key]*100)), d=>d.Platform);
      const max = d3.max(versions,d=>d[1]);
      const platforms = versions.filter(d=>d[1]===max).map(d=>name(d[0])).join(' / ');
      const versionLabel = versions.length>1 ? ' · Top version on '+platforms : '';
      group.select('strong').text(sales ? 'Ranked #'+rank : 'No recorded sales');
      group.select('span').text(sales ? copies(sales/100)+' copies'+versionLabel : '');
    });
    const baseline = hundred(cohort.totals), selected = hundred(game.sales);
    if (highlightAudience) {
      const marketTotal = d3.sum(cohort.totals);
      const ratios = cohort.totals.map((total,i)=>total && game.total ? (game.sales[i]/game.total)/(total/marketTotal) : 0);
      const i = d3.maxIndex(ratios), ratio = ratios[i];
      id('audience-ratio').textContent = game.total ? d3.format('.2~f')(ratio)+'×' : '—';
      id('regional-note').textContent = !game.total ? 'No copies recorded in these three markets.' :
        markets[regions[i]]+' accounted for '+fraction(game.sales[i]/game.total)+' of this game’s copies and '+fraction(cohort.totals[i]/marketTotal)+' of all copies from '+yearInput.value+'.';
      return;
    }
    const i = d3.maxIndex(selected.map((n,i)=>n-baseline[i]));
    id('regional-note').textContent = !game.total ? 'This title has no recorded copies in these three markets.' :
      selected.every((n,i)=>n===baseline[i]) ? game.title+' follows the same regional split as all '+yearInput.value+' releases to the nearest copy.' :
      markets[regions[i]]+' accounted for '+selected[i]+' of every 100 copies of '+game.title+', compared with '+baseline[i]+' for all '+yearInput.value+' releases.';
  }

  function show(y, title, moving = false) {
    const cohort = cohorts.get(y);
    yearInput.value = y;
    d3.select(gameInput).selectAll('option').data(cohort.games,d=>d.title).join('option')
      .attr('value',d=>d.title).text(d=>d.title);
    gameInput.value = title ?? cohort.games[0].title;
    update(moving);
  }
  yearInput.onchange = () => show(+yearInput.value,undefined,true);
  gameInput.onchange = () => update(true);
  if (searchInput) {
    const choices = new Map();
    for (const [year,cohort] of cohorts) {
      for (const game of cohort.games) choices.set(game.title+' · '+year,[year,game.title]);
    }
    const normalize = text=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    const titles = Array.from(choices.keys()).sort().map(label=>[label,normalize(label)]);
    const list = d3.select(searchInput.list);
    searchInput.oninput = () => {
      const query = normalize(searchInput.value.trim());
      const matches = query ? titles.filter(([,key])=>key.includes(query)).slice(0,30) : [];
      list.selectAll('option').data(matches).join('option').attr('value',d=>d[0]);
      if (choices.has(searchInput.value)) {
        show(...choices.get(searchInput.value),true);
        searchInput.value = '';
      }
    };
  }
  const marketY = i => (i+.5)*100/regions.length;
  const marketNodes = d3.select('#leader-markets').selectAll('button').data(regions).join('button')
    .attr('type','button').style('top',(_,i)=>marketY(i)+'%');
  marketNodes.append('strong').text(key=>markets[key]);
  marketNodes.append('span');

  function drawLeaders(y, platforms, moving) {
    const {leaders} = cohorts.get(y);
    const links = leaders.flatMap((games,i)=>games.map((game,slot)=>({i,slot,title:game.title})));
    const groups = d3.groups(links,d=>d.title).sort((a,b)=>d3.mean(a[1],d=>d.i)-d3.mean(b[1],d=>d.i));
    const destinations = new Map(groups.map(([title,entries],i)=>[title,
      groups.length===1 ? d3.mean(entries,d=>marketY(d.i)) : (i+.5)*100/groups.length]));
    id('leaders-year').textContent = y+' releases';
    marketNodes.style('--console',(_,i)=>hue(platforms[i])).property('disabled',(_,i)=>!platforms[i])
      .attr('aria-label',(key,i)=>markets[key]+'. '+(platforms[i] ?
        'Leading console '+name(platforms[i])+'. Top games: '+leaders[i].map(g=>g.title).join(', ')+'. View timeline.' :
        'No recorded sales.'))
      .on('click',(_,key)=>openMarket(key,y))
      .select('span').text((_,i)=>platforms[i] ? name(platforms[i]) : 'No recorded sales');
    const paths = d3.select('#leader-paths').selectAll('path').data(links,d=>d.i+'-'+d.slot).join('path')
      .attr('fill','none').attr('vector-effect','non-scaling-stroke').attr('stroke-width',4).interrupt();
    const connection = d3.linkHorizontal().source(d=>[0,marketY(d.i)]).target(d=>[100,destinations.get(d.title)]);
    (moving && !reducedMotion.matches ? paths.transition().duration(320).ease(d3.easeCubicOut) : paths)
      .attr('d',connection).attr('stroke',d=>hue(platforms[d.i]));
    d3.select('#leader-games').selectAll('a').data(groups,d=>d[0]).join('a')
      .attr('href','#regions').style('top',d=>destinations.get(d[0])+'%')
      .attr('aria-label',([title,entries])=>title+' · '+entries.map(d=>markets[regions[d.i]]).join(', ')+'. Compare regional sales.')
      .text(d=>d[0]).on('click',(_,[title])=>show(y,title));
    return groups.length;
  }
  show(2012,'Animal Crossing: New Leaf');
  return {show, drawLeaders};
}
