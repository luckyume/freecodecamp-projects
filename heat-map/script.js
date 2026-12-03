/*
 * Monthly Global Land-Surface Temperature — D3 heat map
 * freeCodeCamp Data Visualization project by Jonathan Lucky Yap.
 */
(function () {
  'use strict';

  const DATA_URL =
    'https://raw.githubusercontent.com/freeCodeCamp/ProjectReferenceData/master/global-temperature.json';

  const WIDTH = 1120;
  const HEIGHT = 560;
  const MARGIN = { top: 12, right: 24, bottom: 128, left: 96 };
  const INNER_WIDTH = WIDTH - MARGIN.left - MARGIN.right;
  const INNER_HEIGHT = HEIGHT - MARGIN.top - MARGIN.bottom;

  // Diverging scale: blue = colder than the base temperature, red = warmer.
  // Eight 1 °C classes around zero (ColorBrewer RdBu, colorblind-safe).
  const DIFFERENCE_STEPS = [-3, -2, -1, 0, 1, 2, 3];
  const COLORS = d3.schemeRdBu[8].slice().reverse();

  const monthName = (index) => d3.timeFormat('%B')(new Date(2000, index, 1));
  const formatTemp = d3.format('.2f');
  const formatDifference = (value) => `${value > 0 ? '+' : value < 0 ? '−' : '±'}${formatTemp(Math.abs(value))}`;

  const chart = d3.select('#chart');
  const tooltip = d3.select('#tooltip');

  d3.json(DATA_URL).then(drawChart).catch(showError);

  function drawChart({ baseTemperature, monthlyVariance }) {
    const cells = monthlyVariance
      .map(({ year, month, variance }) => ({
        year,
        month: month - 1, // 0 = January
        variance,
        temperature: baseTemperature + variance,
      }))
      .sort((a, b) => a.year - b.year || a.month - b.month);

    const years = d3.range(cells[0].year, cells[cells.length - 1].year + 1);

    const x = d3.scaleBand().domain(years).range([0, INNER_WIDTH]);
    const y = d3.scaleBand().domain(d3.range(12)).range([0, INNER_HEIGHT]);
    const color = d3.scaleThreshold().domain(DIFFERENCE_STEPS).range(COLORS);

    chart.attr('aria-busy', null).selectAll('*').remove();

    const svg = chart
      .append('svg')
      .attr('viewBox', `0 0 ${WIDTH} ${HEIGHT}`)
      .attr('aria-labelledby', 'title')
      .attr('aria-describedby', 'description');

    const plot = svg
      .append('g')
      .attr('transform', `translate(${MARGIN.left},${MARGIN.top})`);

    const cellNodes = plot
      .append('g')
      .attr('role', 'list')
      .attr('aria-label', 'Monthly temperatures. Use the arrow keys to move between months and years.')
      .selectAll('rect')
      .data(cells)
      .join('rect')
      .attr('class', 'cell')
      .attr('x', (d) => x(d.year))
      .attr('y', (d) => y(d.month))
      .attr('width', x.bandwidth())
      .attr('height', y.bandwidth())
      .attr('fill', (d) => color(d.variance))
      .attr('data-month', (d) => d.month)
      .attr('data-year', (d) => d.year)
      .attr('data-temp', (d) => +d.temperature.toFixed(3))
      .attr('role', 'listitem')
      .attr('aria-label', (d) => `${monthName(d.month)} ${d.year}: ${formatTemp(d.temperature)} °C`)
      .on('mouseover', (event, d) => activate(event.currentTarget, d))
      .on('mouseout', deactivate)
      .on('focus', (event, d) => activate(event.currentTarget, d))
      .on('blur', deactivate)
      .nodes();

    plot
      .append('g')
      .attr('id', 'x-axis')
      .attr('class', 'axis')
      .attr('aria-hidden', 'true')
      .attr('transform', `translate(0,${INNER_HEIGHT})`)
      .call(
        d3
          .axisBottom(x)
          .tickValues(years.filter((year) => year % 10 === 0))
          .tickFormat(d3.format('d'))
          .tickSizeOuter(0)
      );

    plot
      .append('g')
      .attr('id', 'y-axis')
      .attr('class', 'axis')
      .attr('aria-hidden', 'true')
      .call(d3.axisLeft(y).tickFormat(monthName).tickSizeOuter(0));

    plot
      .append('text')
      .attr('class', 'axis-title')
      .attr('x', INNER_WIDTH / 2)
      .attr('y', INNER_HEIGHT + 36)
      .attr('text-anchor', 'middle')
      .text('Year');

    drawLegend(svg, color, baseTemperature);
    enableGridFocus(cellNodes);
  }

  function drawLegend(svg, color, baseTemperature) {
    const swatchWidth = 44;
    const swatchHeight = 14;
    const legendX = d3
      .scaleLinear()
      .domain([DIFFERENCE_STEPS[0] - 1, DIFFERENCE_STEPS[DIFFERENCE_STEPS.length - 1] + 1])
      .range([0, swatchWidth * COLORS.length]);

    const legend = svg
      .append('g')
      .attr('id', 'legend')
      .attr('class', 'legend')
      .attr('transform', `translate(${MARGIN.left},${HEIGHT - 62})`);

    legend
      .append('text')
      .attr('class', 'legend-title')
      .attr('y', -10)
      .text(`Difference from ${baseTemperature} °C (°C)`);

    legend
      .selectAll('rect')
      .data(COLORS)
      .join('rect')
      .attr('x', (d, i) => i * swatchWidth)
      .attr('width', swatchWidth)
      .attr('height', swatchHeight)
      .attr('fill', (d) => d);

    legend
      .append('g')
      .attr('class', 'axis')
      .attr('aria-hidden', 'true')
      .attr('transform', `translate(0,${swatchHeight})`)
      .call(
        d3
          .axisBottom(legendX)
          .tickValues(DIFFERENCE_STEPS)
          .tickFormat((value) => (value > 0 ? `+${value}` : value < 0 ? `−${-value}` : '0'))
          .tickSize(6)
      )
      .call((g) => g.select('.domain').remove());

    // Plain-language reading of the two ends of the scale.
    legend
      .append('text')
      .attr('class', 'legend-title')
      .attr('x', swatchWidth * COLORS.length + 16)
      .attr('y', swatchHeight - 2)
      .text('Blue: colder than the base · Red: warmer than the base');
  }

  function activate(node, d) {
    d3.selectAll('.cell.is-active').classed('is-active', false);
    d3.select(node).classed('is-active', true);

    tooltip.attr('data-year', d.year);
    tooltip.selectAll('*').remove();
    tooltip.append('span').attr('class', 'tooltip-value').text(`${formatTemp(d.temperature)} °C`);
    tooltip.append('span').attr('class', 'tooltip-label').text(`${monthName(d.month)} ${d.year}`);
    tooltip
      .append('span')
      .attr('class', 'tooltip-label')
      .text(`${formatDifference(d.variance)} °C vs. base`);

    positionTooltip(node);
    tooltip.classed('is-visible', true);
  }

  function deactivate() {
    d3.selectAll('.cell.is-active').classed('is-active', false);
    tooltip.classed('is-visible', false);
  }

  function positionTooltip(node) {
    const box = node.getBoundingClientRect();
    const tip = tooltip.node().getBoundingClientRect();
    const gap = 10;
    let left = box.left + box.width / 2 - tip.width / 2;
    let top = box.top - tip.height - gap;
    if (top < 8) top = box.bottom + gap;
    left = Math.max(8, Math.min(left, window.innerWidth - tip.width - 8));
    tooltip.style('left', `${left}px`).style('top', `${top}px`);
  }

  // Cells are ordered year by year, January to December, so moving one year
  // is a step of 12 and moving one month is a step of 1.
  function enableGridFocus(nodes) {
    nodes.forEach((node, i) => node.setAttribute('tabindex', i === 0 ? 0 : -1));

    d3.selectAll(nodes).on('keydown', (event) => {
      const from = nodes.indexOf(event.currentTarget);
      const month = from % 12;
      const steps = {
        ArrowRight: from + 12,
        ArrowLeft: from - 12,
        ArrowDown: month < 11 ? from + 1 : from,
        ArrowUp: month > 0 ? from - 1 : from,
        Home: 0,
        End: nodes.length - 1,
      };
      if (!(event.key in steps)) return;
      event.preventDefault();
      const to = steps[event.key];
      if (to < 0 || to >= nodes.length || to === from) return;
      nodes[from].setAttribute('tabindex', -1);
      nodes[to].setAttribute('tabindex', 0);
      nodes[to].focus();
    });
  }

  function showError(error) {
    console.error(error);
    chart.attr('aria-busy', null).selectAll('*').remove();
    chart
      .append('p')
      .attr('class', 'status status--error')
      .text('Sorry, the temperature data could not be loaded. Please refresh the page to try again.');
  }
})();
