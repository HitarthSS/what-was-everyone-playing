const id = key => document.getElementById(key);
const years = d3.range(1980, 2017);
const markets = { Global_Sales:'Worldwide', NA_Sales:'North America', EU_Sales:'Europe', JP_Sales:'Japan', Other_Sales:'Other regions' };
const regions = ['NA_Sales', 'EU_Sales', 'JP_Sales'];
const names = {PS:'PlayStation',PS2:'PlayStation 2',PS3:'PlayStation 3',PS4:'PlayStation 4',X360:'Xbox 360',XOne:'Xbox One',XB:'Xbox',GC:'GameCube',WiiU:'Wii U',N64:'Nintendo 64',DS:'Nintendo DS','3DS':'Nintendo 3DS',GB:'Game Boy',GBA:'Game Boy Advance',PSV:'PlayStation Vita','2600':'Atari 2600'};
const name = p => names[p] || p;
const colors = {
  '2600':'#fbbf24', NES:'#38bdf8', SNES:'#fb923c', GB:'#bef264', PC:'#cbd5e1',
  PS:'#e879f9', PS2:'#a78bfa', PS3:'#f9a8d4', Wii:'#5eead4', DS:'#fde047',
  X360:'#4ade80', '3DS':'#fdba74', PS4:'#60a5fa', XOne:'#fda4af'
};
const hue = platform => colors[platform] ?? '#94a3b8';
const dash = platform => ({NES:'7 4', SNES:'2 4', GB:'10 4', PS:'8 3 2 3', PS3:'7 4', DS:'2 4', '3DS':'2 4', PS4:'10 4'})[platform];
const copies = n => (n > 0 && n < 1) ? Math.round(n * 1000) + 'K' : d3.format(',.2~f')(n) + 'M';
const signed = n => n ? (n < 0 ? '−' : '+') + copies(Math.abs(n)) : '0';
const round = n => Math.round(n * 100) / 100;
const fraction = d3.format('.0%');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const at = (series, year) => series[year - 1980];
async function loadGameSales() {
  const rows = await d3.csv('data/vgsales.csv');
  const dated = rows.filter(d => +d.Year >= 1980 && +d.Year <= 2016);
  const library = d3.group(dated, d => d.Platform, d => +d.Year);
  const profiles = Object.fromEntries(Object.keys(markets).map(key => [key, new Map([...library].map(([platform, releases]) =>
    [platform, years.map(year => {
      const games = releases.get(year) || [];
      const best = games.filter(game => +game[key] > 0).sort((a,b) => b[key] - a[key]).slice(0,3);
      return { year, games, best, top: round(d3.sum(best, d => +d[key])), sales: round(d3.sum(games, d => +d[key])) };
    })]
  ))]));
  return { profiles, dated };
}
