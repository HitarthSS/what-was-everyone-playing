import * as d3 from 'https://cdn.jsdelivr.net/npm/d3@7/+esm';


const data = await d3.csv('data/vgsales.csv', d => ({
    ...d,
    Year: +d.Year,
    NA_Sales: +d.NA_Sales,
    EU_Sales: +d.EU_Sales,
    JP_Sales: +d.JP_Sales,
    Other_Sales: +d.Other_Sales,
    Global_Sales: +d.Global_Sales
}));

const cleanData = data.filter(d => Number.isInteger(d.Year) && d.Year >= 1980 && d.Year <= 2016);

const yearlySales = d3.rollups(cleanData, v => d3.sum(v, d => d.Global_Sales), d => d.Year, d => d.Platform);

console.log(yearlySales);

const rankedSales = yearlySales.sort((a, b) => a[0] - b[0]).map(([year, platforms]) => {
    platforms.sort((a, b) => b[1] - a[1]);

    return platforms.map(([platform, sales], index) => ({
        year: year,
        platform: platform,
        sales: sales,
        rank: index + 1
    }));
}).flat();

console.log(rankedSales);

const platformData = d3.groups(rankedSales, d => d.platform)
.map(([platform, records]) => {
    const years = d3.range(1980, 2017);

    const completeRecords = years.map(year => {
        const point = records.find(r => r.year === year);
        return point || {
            year: year,
            platform: platform,
            sales: null,
            rank: null
        };
    });
    return [platform, completeRecords];
});
console.log(platformData);


const width = 1000;
const height = 550;

const margin = {
    top: 50,
    right: 150,
    bottom: 60,
    left: 150
};

const svg = d3.select('#chart')
    .append('svg')
    .attr('viewBox', `0 0 ${width} ${height}`)
    .style('width', '100%')
    .style('height', 'auto');

// Initial settings
let selectedYear = 1980;
let topN = 5;
let selectedRegion = 'Global_Sales';

// Sales scale 
const xScale = d3.scaleLinear()
    .range([margin.left, width - margin.right]);

// Platform positions 
const yScale = d3.scaleBand()
    .range([margin.top, height - margin.bottom])
    .padding(0.2);

// Platform colors
const colorScale = d3.scaleOrdinal()
    .domain([...new Set(cleanData.map(d => d.Platform))])
    .range(d3.schemeTableau10);

// Axes
const xAxis = svg.append('g')
    .attr('transform', `translate(0, ${height - margin.bottom})`);

const yAxis = svg.append('g')
    .attr('transform', `translate(${margin.left}, 0)`);

// Axis label
const salesAxisLabel = svg.append('text')
    .attr('x', width / 2)
    .attr('y', height - 15)
    .attr('text-anchor', 'middle')
    .attr('fill', 'white')
    .attr('font-size', '16px')
    .text('Estimated Global Game Sales (Millions)');



// Controls
const yearSlider = d3.select('#year-slider');
const yearDisplay = d3.select('#year-display');
const playButton = d3.select('#play-button');
const restartButton = d3.select('#restart-button');
const speedSelect = d3.select('#speed-select');
const topNSelect = d3.select('#top-select');
const regionSelect = d3.select('#region-select');

let timer = null;

const consoleImages = {
    '2600': 'images/atari.jpg',
    '3DO': 'images/panasonic3DO.jpg',
    '3DS': 'images/3DS.jpg',
    'DC': 'images/segadreamcast.jpg',
    'DS': 'images/ds.jpg',
    'GB': 'images/gameboy.jpg',
    'GBA': 'images/GBadvance.jpg',
    'N64': 'images/64.jpg',
    'NES': 'images/NES.jpg',
    'PC': 'images/personalcomputer.jpg',
    'PS': 'images/ps1.jpg',
    'PS2': 'images/ps2.jpg',
    'PS3': 'images/ps3.jpg',
    'PS4': 'images/ps4.jpg',
    'PSP': 'images/PSP.jpg',
    'PSV': 'images/vita.jpg',
    'SNES': 'images/snes.jpg',
    'Wii': 'images/wii.jpg',
    'X360': 'images/x360.jpg',
    'XB': 'images/originalxbox.jpg',
    'XOne': 'images/xbox1.jpg'
};

function getConsoleImage(platform) {
    return consoleImages[platform] || 'images/defaultgame.jpg';
}

function formatSales(sales) {
    if (sales >= 1000) {
        return (sales / 1000).toFixed(2) + 'B';
    } else if (sales < 1) {
        return (sales * 1000).toFixed(0) + 'K';
    } else {
        return sales.toFixed(1) + 'M';
    }
}

const tooltip = d3.select('body').append('div').attr('class', 'tooltip');

let hoveredPlatform = null;
let lastMouseEvent = null;



function moveTooltip(event) {
    tooltip
        .style('left', (event.clientX + 10) + 'px')
        .style('top', (event.clientY - 28) + 'px');
};

function showTooltip(event, d) {
    hoveredPlatform = d.platform;
    lastMouseEvent = event;

    const regionName = regionSelect
        .select(`option[value="${selectedRegion}"]`)
        .text();

    const currentData = getyearSales(selectedYear);

    const rank = currentData.findIndex(
        p => p.platform === d.platform
    ) + 1;

    const image = getConsoleImage(d.platform);

    tooltip
        .style('visibility', 'visible')
        .html(`
            <div class="tooltip-header">
                <img src="${image}" alt="${d.platform}">
                <div>
                    <strong>${d.platform}</strong>
                    <div>Rank #${rank}</div>
                </div>
            </div>

            <div>Year: ${selectedYear}</div>
            <div>Region: ${regionName}</div>
            <div>Game Sales: ${formatSales(d.sales)}</div>
        `);

    moveTooltip(event);
}

function hideTooltip() {
    hoveredPlatform = null;
    lastMouseEvent = null;
    tooltip.style('visibility', 'hidden');
}

function getyearSales(year) {
    const yearData = cleanData.filter(d => d.Year === year);
    const salesByPlatform = d3.rollups(
        yearData, 
        v => d3.sum(v, d => d[selectedRegion]),
         d => d.Platform);

         return salesByPlatform
         .map(([platform, sales]) => ({ 
            platform: platform,
            sales: sales 
        }))
        .filter(d => d.sales > 0)
        .sort((a, b) => b.sales - a.sales)
        .slice(0, topN);
    }


regionSelect.on('change', function() {
    selectedRegion = this.value;
    updateChart(selectedYear);
});

function updateStoryboard(year, currentData) {

    const storyTitle = d3.select('#story-title');
    const storyText = d3.select('#story-text');

    if (currentData.length === 0) {
        storyTitle.text(`No data available for ${year}`);
        storyText.text('No positive game sales were recorded for this selection.');
        return;
    }

    const leader = currentData[0];

    const previousData = getyearSales(year - 1);

    const regionName = regionSelect
        .select(`option[value="${selectedRegion}"]`)
        .text();

    let description = `Games released for ${leader.platform} in ${year}
        recorded estimated sales of ${formatSales(leader.sales)}
        in the selected market (${regionName}).`;

    if (previousData.length > 0) {

        const previousLeader = previousData[0];

        if (leader.platform !== previousLeader.platform) {

            storyTitle.text(`A Change in Leadership: ${year}`);

            description += ` ${leader.platform} overtakes
                ${previousLeader.platform} as the leading platform
                for game sales by release year.`;

        } else {

            storyTitle.text(`${leader.platform} Maintains Its Lead`);

            description += ` ${leader.platform} also led the
                rankings for games released in the previous year.`;
        }

    } else {
        storyTitle.text(`Leading Platform in ${year}`);
    }

    if (currentData.length > 1) {

        const secondPlace = currentData[1];

        const salesGap = leader.sales - secondPlace.sales;

        description += ` Its closest competitor is
            ${secondPlace.platform}, trailing by
            ${formatSales(salesGap)} copies.`;
    }

    storyText.text(description);
}


function updateChart(year) {
    selectedYear = year;

    const regionName = regionSelect
    .select(`option[value="${selectedRegion}"]`)
    .text();

salesAxisLabel.text(
    `Estimated Game Sales - ${regionName} (Millions)`
);

    // Get the highest-selling platforms for this release year
    const currentData = getyearSales(selectedYear);

    // Update horizontal sales scale
    const maxSales = d3.max(currentData, d => d.sales) || 1;
    xScale.domain([0, maxSales * 1.1]);

    // Update vertical platform positions
    yScale.domain(currentData.map(d => d.platform));

    // Update axes
    xAxis.transition().duration(500).call(d3.axisBottom(xScale).ticks(5).tickFormat(d => d + 'M'));

    yAxis.transition().duration(500).call(d3.axisLeft(yScale).tickSize(0).tickPadding(10));
    yAxis.select('.domain').remove();

    // Draw bars
    svg.selectAll('.platform-bar')
        .data(currentData, d => d.platform)
        .join(
            enter => enter.append('rect')
                .attr('class', 'platform-bar')
                .attr('x', margin.left)
                .attr('y', d => yScale(d.platform))
                .attr('height', yScale.bandwidth())
                .attr('width', 0)
                .attr('rx', 5)
                .attr('fill', d => colorScale(d.platform))
                .call(enter => enter.transition()
                    .duration(500)
.attr('width', d => xScale(d.sales) - margin.left)            
),

            update => update
                .call(update => update.transition()
                    .duration(500)
                    .attr('y', d => yScale(d.platform))
                    .attr('height', yScale.bandwidth())
.attr('width', d => xScale(d.sales) - margin.left)        
    ),

            exit => exit
                .transition()
                .duration(300)
                .attr('width', 0)
                .remove()
            )
            .on('mouseover', showTooltip)
            .on('mousemove', moveTooltip)
            .on('mouseout', hideTooltip);
        svg.selectAll('.bar-label')
            .data(currentData, d => d.platform)
            .join(
                enter => enter.append('text')
                    .attr('class', 'bar-label')
                    .attr('x', d => xScale(d.sales) + 8)
                    .attr('y', d => yScale(d.platform) + yScale.bandwidth() / 2)
                    .attr('dy', '0.35em')
                    .text(d => formatSales(d.sales)),
                
                    update => update
                .text(d => formatSales(d.sales))
                .call(update => update.transition()
                .duration(500)
                .attr('x', d => xScale(d.sales) + 8)
                .attr('y', d => yScale(d.platform) + yScale.bandwidth() / 2)
            ),
                
                exit => exit.remove() 
            )
            .on('mouseover', showTooltip)
            .on('mousemove', moveTooltip)
            .on('mouseout', hideTooltip);

    // Update year displays
    yearSlider.property('value', selectedYear);
    yearDisplay.text(selectedYear);
    updateStoryboard(selectedYear, currentData);
    // Refresh tooltip when the year changes
if (hoveredPlatform !== null) {
    const hoveredData = currentData.find(
        d => d.platform === hoveredPlatform
    );

    if (hoveredData) {
        showTooltip(lastMouseEvent, hoveredData);
    } else {
        hideTooltip();
    }
}
}

// Stop animation
function pauseAnimation() {
    clearInterval(timer);
    timer = null;
    playButton.text('Play');
}

// Start animation
function playAnimation() {
    if (timer !== null) return;

    if (selectedYear >= 2016) {
        updateChart(1980);
    }

    playButton.text('Pause');

    const speed = +speedSelect.property('value');

    timer = setInterval(() => {
        if (selectedYear >= 2016) {
            pauseAnimation();
            return;
        }

        updateChart(selectedYear + 1);

        if (selectedYear >= 2016) {
            pauseAnimation();
        }
    }, speed);

}

// Play / Pause
playButton.on('click', function() {
    if (timer === null) {
        playAnimation();
    } else {
        pauseAnimation();
    }
});

// Restart
restartButton.on('click', function() {
    pauseAnimation();
    updateChart(1980);
});

// Year slider
yearSlider.on('input', function() {
    pauseAnimation();
    updateChart(+this.value);
});

// Speed selection
speedSelect.on('change', function() {
    if (timer !== null) {
        pauseAnimation();
        playAnimation();
    }
});

// Top 5 | Top 10 
topNSelect.on('change', function() {
    topN = +this.value;
    updateChart(selectedYear);
});

// milestone buttons
d3.selectAll('#milestone-controls button')
    .on('click', function() {

        const year = +this.dataset.year;

        pauseAnimation();

        updateChart(year);
    });

// Initial chart
updateChart(1980);

// Individual Game Explorer controls
const gamePlatformSelect = d3.select('#game-platform');
const gameGenreSelect = d3.select('#game-genre');

// Get  unique platforms and genres
const platforms = [...new Set(cleanData.map(d => d.Platform))].sort();
const genres = [...new Set(cleanData.map(d => d.Genre))].sort();

//  platform option
gamePlatformSelect
    .selectAll('option.platform-option')
    .data(platforms)
    .join('option')
    .attr('class', 'platform-option')
    .attr('value', d => d)
    .text(d => d);

//  genre option
gameGenreSelect
    .selectAll('option.genre-option')
    .data(genres)
    .join('option')
    .attr('class', 'genre-option')
    .attr('value', d => d)
    .text(d => d);

    // Indiv Game Explorer chart
const gameWidth = 1000;
const gameHeight = 550;

const gameMargin = {
    top: 30,
    right: 150,
    bottom: 60,
    left: 350
};

const gameSvg = d3.select('#game-chart')
    .append('svg')
    .attr('viewBox', `0 0 ${gameWidth} ${gameHeight}`)
    .style('width', '100%')
    .style('height', 'auto');

// Scales
const gameXScale = d3.scaleLinear()
    .range([gameMargin.left, gameWidth - gameMargin.right]);

const gameYScale = d3.scaleBand()
    .range([gameMargin.top, gameHeight - gameMargin.bottom])
    .padding(0.2);

// Game Explorer axis label
gameSvg.append('text')
    .attr('x', gameWidth / 2)
    .attr('y', gameHeight - 15)
    .attr('text-anchor', 'middle')
    .attr('fill', 'white')
    .attr('font-size', '16px')
    .text('Estimated Global Game Sales (Millions)');

// Axes
const gameXAxis = gameSvg.append('g')
    .attr('transform', `translate(0, ${gameHeight - gameMargin.bottom})`);

const gameYAxis = gameSvg.append('g')
    .attr('transform', `translate(${gameMargin.left}, 0)`);

    function updateGameChart() {
    const selectedPlatform = gamePlatformSelect.property('value');
    const selectedGenre = gameGenreSelect.property('value');

    // Filter games based on dropdown 
    let filteredGames = cleanData.filter(d =>
        (selectedPlatform === 'All' || d.Platform === selectedPlatform) &&
        (selectedGenre === 'All' || d.Genre === selectedGenre)
    );

    // Get  10 best-selling games
    const topGames = filteredGames
    .sort((a, b) => b.Global_Sales - a.Global_Sales)
    .slice(0, 10)
    .map((d, i) => ({
        ...d,
        gameId: i,
        gameLabel: `${d.Name} (${d.Platform})`
    }));

    // Update scales
    const maxSales = d3.max(topGames, d => d.Global_Sales) || 1;

    gameXScale.domain([0, maxSales * 1.1]);
gameYScale.domain(topGames.map(d => d.gameId));
    // Update axes
    gameXAxis
        .transition()
        .duration(500)
        .call(d3.axisBottom(gameXScale).ticks(5).tickFormat(d => d + 'M'));

    gameYAxis
    .transition()
    .duration(500)
    .call(
        d3.axisLeft(gameYScale)
            .tickSize(0)
            .tickPadding(10)
            .tickFormat(id => {
                const game = topGames.find(d => d.gameId === id);
                return game ? game.gameLabel : '';
            })
    );

    // Draw bars
    gameSvg.selectAll('.game-bar')
        .data(topGames, d => d.Name + '|' + d.Platform + '|' + d.Year)
        .join(
            enter => enter.append('rect')
                .attr('class', 'game-bar')
                .attr('x', gameMargin.left)
                .attr('y', d => gameYScale(d.gameId))
                .attr('height', gameYScale.bandwidth())
                .attr('width', 0)
                .attr('rx', 5)
                .attr('fill', '#38bdf8')
                .call(enter => enter.transition()
                    .duration(500)
                    .attr('width', d => gameXScale(d.Global_Sales) - gameMargin.left)
                ),

            update => update.transition()
                .duration(500)
                .attr('y', d => gameYScale(d.gameId))
                .attr('height', gameYScale.bandwidth())
                .attr('width', d => gameXScale(d.Global_Sales) - gameMargin.left),

            exit => exit.transition()
                .duration(300)
                .attr('width', 0)
                .remove()
        );

    // Sales labels
    gameSvg.selectAll('.game-sales-label')
        .data(topGames, d => d.Name + '|' + d.Platform + '|' + d.Year)
        .join(
            enter => enter.append('text')
                .attr('class', 'game-sales-label')
                .attr('x', d => gameXScale(d.Global_Sales) + 8)
                .attr('y', d => gameYScale(d.gameId) + gameYScale.bandwidth() / 2)
                .attr('dy', '0.35em')
                .text(d => d.Global_Sales.toFixed(1) + 'M'),

            update => update
                .text(d => d.Global_Sales.toFixed(1) + 'M')
                .call(update => update.transition()
                    .duration(500)
                    .attr('x', d => gameXScale(d.Global_Sales) + 8)
                    .attr('y', d => gameYScale(d.gameId) + gameYScale.bandwidth() / 2)),

            exit => exit.remove()
        );
}

// Update chart when filter change
gamePlatformSelect.on('change', updateGameChart);
gameGenreSelect.on('change', updateGameChart);

//  initial chart
updateGameChart();

// Genre Evolution Chart

const genreChartData = d3.range(1980, 2017).map(year => {
    const row = { Year: year };

    genres.forEach(genre => {
        row[genre] = d3.sum(
            cleanData.filter(d => d.Year === year && d.Genre === genre),
            d => d.Global_Sales
        );
    });

    return row;
});

console.log(genreChartData);

const genreWidth = 1000;
const genreHeight = 550;

const genreMargin = {
    top: 50,
    right: 50,
    bottom: 70,
    left: 100
};

const genreSvg = d3.select('#genre-chart')
    .append('svg')
    .attr('viewBox', `0 0 ${genreWidth} ${genreHeight}`)
    .style('width', '100%')
    .style('height', 'auto');

const genreXScale = d3.scaleLinear()
    .domain([1980, 2016])
    .range([genreMargin.left, genreWidth - genreMargin.right]);

const genreYScale = d3.scaleLinear()
    .range([genreHeight - genreMargin.bottom, genreMargin.top]);

    const genreStack = d3.stack()
    .keys(genres);

const genreStackedData = genreStack(genreChartData);

genreYScale.domain([
    0,
    d3.max(genreStackedData, genre =>
        d3.max(genre, d => d[1])
    )
]);

// Colors for each genre
const genreColorScale = d3.scaleOrdinal()
    .domain(genres)
   .range([
        '#4e79a7', '#f28e2b', '#e15759',
        '#76b7b2', '#59a14f', '#edc948',
        '#b07aa1', '#ff9da7', '#9c755f',
        '#bab0ac', '#38bdf8', '#a78bfa'
    ]);

const genreArea = d3.area()
    .x(d => genreXScale(d.data.Year))
    .y0(d => genreYScale(d[0]))
    .y1(d => genreYScale(d[1]));

// Genre tooltip
const genreTooltip = d3.select('body')
    .append('div')
    .attr('class', 'tooltip')
    .style('visibility', 'hidden');

//  interactive  areas
genreSvg.selectAll('.genre-area')
    .data(genreStackedData)
    .join('path')
    .attr('class', 'genre-area')
    .attr('d', genreArea)
    .attr('fill', d => genreColorScale(d.key))

    .on('mouseover', function(event, d) {
        // Highlight selected genre
        genreSvg.selectAll('.genre-area')
            .style('opacity', 0.25);

        d3.select(this)
            .style('opacity', 1);

        genreTooltip.style('visibility', 'visible');
    })

    .on('mousemove', function(event, d) {
        // year closest to the mouse
        const [mouseX] = d3.pointer(event, genreSvg.node());

        const year = Math.max(
            1980,
            Math.min(2016, Math.round(genreXScale.invert(mouseX)))
        );

        // Get sales for  genre & year
        const yearData = genreChartData.find(row => row.Year === year);
        const sales = yearData[d.key];

        genreTooltip
            .html(`
                <strong>${d.key}</strong>
                <div>Year: ${year}</div>
                <div>Global Game Sales: ${formatSales(sales)}</div>
            `)
            .style('left', (event.clientX + 10) + 'px')
            .style('top', (event.clientY - 28) + 'px');
    })

    .on('mouseout', function() {
        genreSvg.selectAll('.genre-area')
            .style('opacity', 1);

        genreTooltip.style('visibility', 'hidden');
    });
    // X-axis: Release year of game
genreSvg.append('g')
    .attr('transform', `translate(0, ${genreHeight - genreMargin.bottom})`)
    .call(d3.axisBottom(genreXScale).ticks(9).tickFormat(d3.format('d')));

// Y-axis: Estimated video game sales
genreSvg.append('g')
    .attr('transform', `translate(${genreMargin.left}, 0)`)
    .call(d3.axisLeft(genreYScale).ticks(6).tickFormat(d => d + 'M'));

// Genre legend
const genreLegend = d3.select('#genre-legend');

genreLegend.selectAll('.genre-legend-item')
    .data(genres)
    .join('div')
    .attr('class', 'genre-legend-item')
    .html(d => `
        <span class="genre-legend-color"
              style="background-color: ${genreColorScale(d)}"></span>
        <span>${d}</span>
    `)
    .on('mouseover', function(event, genre) {
        genreSvg.selectAll('.genre-area')
            .style('opacity', d => d.key === genre ? 1 : 0.15);
    })
    .on('mouseout', function() {
        genreSvg.selectAll('.genre-area')
            .style('opacity', 1);
    });

    // Regional Preferences Chart

const regionalData = d3.rollups(
    cleanData,
    v => ({
        Global: d3.sum(v, d => d.Global_Sales),
        NA: d3.sum(v, d => d.NA_Sales),
        EU: d3.sum(v, d => d.EU_Sales),
        JP: d3.sum(v, d => d.JP_Sales)
    }),
    d => d.Platform
)
.map(([platform, sales]) => ({
    platform: platform,
    ...sales
}))
.sort((a, b) => b.Global - a.Global)
.slice(0, 5);

console.log(regionalData);

const regionalWidth = 650;
const regionalHeight = 400;

const regionalMargin = {
    top: 30,
    right: 30,
    bottom: 60,
    left: 65
};

const regionalSvg = d3.select('#regional-chart')
    .append('svg')
    .attr('viewBox', `0 0 ${regionalWidth} ${regionalHeight}`)
    .style('width', '100%')
    .style('height', 'auto');

    const regions = ['NA', 'EU', 'JP'];

// Platform positions
const regionalXScale = d3.scaleBand()
    .domain(regionalData.map(d => d.platform))
    .range([
        regionalMargin.left,
        regionalWidth - regionalMargin.right
    ])
    .padding(0.2);

// Region positions within each platform
const regionalGroupScale = d3.scaleBand()
    .domain(regions)
    .range([0, regionalXScale.bandwidth()])
    .padding(0.1);

// Sales scale
const regionalYScale = d3.scaleLinear()
    .domain([
        0,
        d3.max(regionalData, d => Math.max(d.NA, d.EU, d.JP))
    ])
    .nice()
    .range([
        regionalHeight - regionalMargin.bottom,
        regionalMargin.top
    ]);

// Region colors
const regionalColorScale = d3.scaleOrdinal()
    .domain(regions)
    .range(['#38bdf8', '#a78bfa', '#edc948']);

    // X-axis
regionalSvg.append('g')
    .attr('transform', `translate(0, ${regionalHeight - regionalMargin.bottom})`)
    .call(d3.axisBottom(regionalXScale));

// Y-axis
regionalSvg.append('g')
    .attr('transform', `translate(${regionalMargin.left}, 0)`)
    .call(
        d3.axisLeft(regionalYScale)
            .ticks(6)
            .tickFormat(d => d + 'M')
    );

    const regionalGroups = regionalSvg.selectAll('.regional-group')
    .data(regionalData)
    .join('g')
    .attr('class', 'regional-group')
    .attr('transform', d => `translate(${regionalXScale(d.platform)}, 0)`);

regionalGroups.selectAll('rect')
    .data(d => regions.map(region => ({
        platform: d.platform,
        region: region,
        sales: d[region]
    })))
    .join('rect')
    .attr('x', d => regionalGroupScale(d.region))
    .attr('y', d => regionalYScale(d.sales))
    .attr('width', regionalGroupScale.bandwidth())
    .attr('height', d =>
        regionalYScale(0) - regionalYScale(d.sales)
    )
    .attr('fill', d => regionalColorScale(d.region))
    .attr('rx', 3);

    const regionalNames = {
    NA: 'North America',
    EU: 'Europe',
    JP: 'Japan'
};

const regionalLegend = d3.select('#regional-legend');

regionalLegend.selectAll('.regional-legend-item')
    .data(regions)
    .join('div')
    .attr('class', 'regional-legend-item')
    .html(d => `
        <span class="regional-legend-color"
            style="background-color: ${regionalColorScale(d)}">
        </span>
        <span>${regionalNames[d]}</span>
    `);

    const regionalTooltip = d3.select('body')
    .append('div')
    .attr('class', 'tooltip')
    .style('visibility', 'hidden');

regionalGroups.selectAll('rect')
    .on('mouseover', function(event, d) {
        regionalGroups.selectAll('rect')
            .style('opacity', 0.3);

        d3.select(this)
            .style('opacity', 1);

        regionalTooltip
            .style('visibility', 'visible')
            .html(`
                <strong>${d.platform}</strong>
                <div>Region: ${regionalNames[d.region]}</div>
                <div>Game Sales: ${formatSales(d.sales)}</div>
            `);
    })
    .on('mousemove', function(event) {
        regionalTooltip
            .style('left', (event.clientX + 10) + 'px')
            .style('top', (event.clientY - 28) + 'px');
    })
    .on('mouseout', function() {
        regionalGroups.selectAll('rect')
            .style('opacity', 1);

        regionalTooltip
            .style('visibility', 'hidden');
    });



const platformCompanies = {

    PS: 'Sony',
    PS2: 'Sony',
    PS3: 'Sony',
    PS4: 'Sony',
    PSP: 'Sony',
    PSV: 'Sony',

  
    XB: 'Microsoft',
    X360: 'Microsoft',
    XOne: 'Microsoft',


    NES: 'Nintendo',
    SNES: 'Nintendo',
    N64: 'Nintendo',
    GC: 'Nintendo',
    Wii: 'Nintendo',
    WiiU: 'Nintendo',
    GB: 'Nintendo',
    GBA: 'Nintendo',
    DS: 'Nintendo',
    '3DS': 'Nintendo',


    GEN: 'Sega',
    SAT: 'Sega',
    DC: 'Sega',
    SCD: 'Sega',
    GG: 'Sega',


    '2600': 'Other',
    WS: 'Other',
    NG: 'Other',
    TG16: 'Other',
    '3DO': 'Other',
    PCFX: 'Other',
    PC: 'Other'
};

const eraSelect = d3.select('#era-select');

function getCompanySales(startYear) {

    const endYear = Math.min(startYear + 9, 2016);

    const filteredData = cleanData.filter(d =>
        d.Year >= startYear && d.Year <= endYear
    );

    const companySales = d3.rollups(
        filteredData,
        v => d3.sum(v, d => d.Global_Sales),
        d => platformCompanies[d.Platform] || 'Other'
    )
    .map(([company, sales]) => ({
        company: company,
        sales: sales
    }))
    .sort((a, b) => b.sales - a.sales);

    return companySales;
}

console.log(getCompanySales(2000));

const eraWidth = 650;
const eraHeight = 400;

const eraSvg = d3.select('#era-chart')
    .append('svg')
    .attr('viewBox', `0 0 ${eraWidth} ${eraHeight}`)
    .style('width', '100%')
    .style('height', 'auto');

const eraGroup = eraSvg.append('g')
    .attr('transform',
        `translate(${eraWidth / 2}, ${eraHeight / 2})`
    );

const companyColorScale = d3.scaleOrdinal()
    .domain(['Sony', 'Microsoft', 'Nintendo', 'Sega', 'Other'])
    .range(['#38bdf8', '#22c55e', '#ef4444', '#a78bfa', '#64748b']);

    const companyPie = d3.pie()
    .value(d => d.sales)
    .sort(null);

const companyArc = d3.arc()
    .innerRadius(85)
    .outerRadius(160);

const eraTooltip = d3.select('body')
    .append('div')
    .attr('class', 'tooltip')
    .style('visibility', 'hidden');

const eraTotalLabel = eraGroup.append('text')
    .attr('text-anchor', 'middle')
    .attr('y', -5)
    .attr('fill', 'white')
    .attr('font-size', 28)
    .attr('font-weight', 'bold');

eraGroup.append('text')
    .attr('text-anchor', 'middle')
    .attr('y', 20)
    .attr('fill', '#94a3b8')
    .attr('font-size', 14)
    .text('Total Game Sales');



    function updateCompanyChart() {

    const startYear = +eraSelect.property('value');

    const companySales = getCompanySales(startYear);

    const totalSales = d3.sum(companySales, d => d.sales);
    eraTotalLabel.text(formatSales(totalSales));

    const pieData = companyPie(companySales);

    eraGroup.selectAll('.company-slice')
    .data(pieData)
    .join('path')
    .attr('class', 'company-slice')
    .attr('d', companyArc)
    .attr('fill', d => companyColorScale(d.data.company))
    .attr('stroke', '#111c30')
    .attr('stroke-width', 3)

    .on('mouseover', function(event, d) {

        eraGroup.selectAll('.company-slice')
            .style('opacity', 0.3);

        d3.select(this)
            .style('opacity', 1);

        eraTooltip
            .style('visibility', 'visible')
            .html(`
                <strong>${d.data.company}</strong>
                <div>Game Sales: ${formatSales(d.data.sales)}</div>
                <div>Share: ${(d.data.sales / totalSales * 100).toFixed(1)}%</div>
            `);
    })

    .on('mousemove', function(event) {

        eraTooltip
            .style('left', (event.clientX + 10) + 'px')
            .style('top', (event.clientY - 28) + 'px');
    })

    .on('mouseout', function() {

        eraGroup.selectAll('.company-slice')
            .style('opacity', 1);

        eraTooltip.style('visibility', 'hidden');
    });

    d3.select('#era-legend')
    .selectAll('.era-legend-item')
    .data(companySales)
    .join('div')
    .attr('class', 'era-legend-item')
    .html(d => `
        <span class="era-legend-color"
            style="background-color: ${companyColorScale(d.company)}">
        </span>
        <span>${d.company} 
            (${(d.sales / totalSales * 100).toFixed(1)}%)
        </span>
    `);
}

eraSelect.on('change', updateCompanyChart);

updateCompanyChart();