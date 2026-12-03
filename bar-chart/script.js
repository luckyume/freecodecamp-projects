/*
 * United States GDP — D3 bar chart
 * freeCodeCamp Data Visualization project by Jonathan Lucky Yap.
 */
(function () {
  'use strict';

  const DATA_URL =
    'https://raw.githubusercontent.com/freeCodeCamp/ProjectReferenceData/master/GDP-data.json';

  const WIDTH = 960;
  const HEIGHT = 500;
  const MARGIN = { top: 20, right: 24, bottom: 44, left: 76 };
  const INNER_WIDTH = WIDTH - MARGIN.left - MARGIN.right;
  const INNER_HEIGHT = HEIGHT - MARGIN.top - MARGIN.bottom;

  const parseDate = d3.timeParse('%Y-%m-%d');
  const formatBillions = d3.format(',.1f');

  const chart = d3.select('#chart');
  const tooltip = d3.select('#tooltip');

  d3.json(DATA_URL)
    .then((json) =>
      drawChart(
        json.data.map(([raw, gdp]) => ({ raw, date: parseDate(raw), gdp }))
      )
    )
    .catch(showError);

  function quarterLabel(date) {
    return `${date.getFullYear()} Q${Math.floor(date.getMonth() / 3) + 1}`;
  }

  function drawChart(data) {
    const lastDate = data[data.length - 1].date;

    const x = d3
      .scaleTime()
      .domain([data[0].date, d3.timeMonth.offset(lastDate, 3)])
      .range([0, INNER_WIDTH]);

    const y = d3
      .scaleLinear()
      .domain([0, d3.max(data, (d) => d.gdp)])
      .nice()
      .range([INNER_HEIGHT, 0]);

    const barWidth = INNER_WIDTH / data.length;

    chart.attr('aria-busy', null).selectAll('*').remove();

    const svg = chart
      .append('svg')
      .attr('viewBox', `0 0 ${WIDTH} ${HEIGHT}`)
      .attr('aria-labelledby', 'title');

    const plot = svg
      .append('g')
      .attr('transform', `translate(${MARGIN.left},${MARGIN.top})`);

    // Recessive horizontal gridlines, drawn before the bars.
    plot
      .append('g')
      .attr('class', 'grid')
      .attr('aria-hidden', 'true')
      .selectAll('line')
      .data(y.ticks(10).filter((value) => value > 0))
      .join('line')
      .attr('x1', 0)
      .attr('x2', INNER_WIDTH)
      .attr('y1', (value) => y(value))
      .attr('y2', (value) => y(value));

    plot
      .append('g')
      .attr('id', 'x-axis')
      .attr('class', 'axis')
      .attr('aria-hidden', 'true')
      .attr('transform', `translate(0,${INNER_HEIGHT})`)
      .call(d3.axisBottom(x).ticks(d3.timeYear.every(5)).tickSizeOuter(0));

    plot
      .append('g')
      .attr('id', 'y-axis')
      .attr('class', 'axis')
      .attr('aria-hidden', 'true')
      .call(d3.axisLeft(y).ticks(10).tickSizeOuter(0))
      .call((g) => g.select('.domain').remove());

    plot
      .append('text')
      .attr('class', 'axis-title')
      .attr('transform', 'rotate(-90)')
      .attr('x', -INNER_HEIGHT / 2)
      .attr('y', -MARGIN.left + 16)
      .attr('text-anchor', 'middle')
      .text('GDP (billions of US dollars)');

    const bars = plot
      .append('g')
      .attr('role', 'list')
      .attr(
        'aria-label',
        'Quarterly GDP. Use the left and right arrow keys to move between quarters.'
      )
      .selectAll('rect')
      .data(data)
      .join('rect')
      .attr('class', 'bar')
      .attr('x', (d) => x(d.date))
      .attr('y', (d) => y(d.gdp))
      .attr('width', barWidth)
      .attr('height', (d) => y(0) - y(d.gdp))
      .attr('data-date', (d) => d.raw)
      .attr('data-gdp', (d) => d.gdp)
      .attr('role', 'listitem')
      .attr(
        'aria-label',
        (d) => `${quarterLabel(d.date)}: $${formatBillions(d.gdp)} billion`
      );

    const barNodes = bars.nodes();

    // Each bar answers hover and keyboard focus directly.
    bars
      .on('mouseover', (event, d) => activate(event.currentTarget, d))
      .on('mouseout', deactivate)
      .on('focus', (event, d) => activate(event.currentTarget, d))
      .on('blur', deactivate);

    // Bars are only ~3px wide, so a transparent layer on top snaps the
    // pointer to the nearest quarter: the reader aims at a date, not a sliver.
    const findIndex = d3.bisector((d) => d.date).right;
    plot
      .append('rect')
      .attr('class', 'hover-target')
      .attr('width', INNER_WIDTH)
      .attr('height', INNER_HEIGHT)
      .on('pointermove', (event) => {
        const [pointerX] = d3.pointer(event);
        const index = Math.max(0, findIndex(data, x.invert(pointerX)) - 1);
        activate(barNodes[index], data[index], event);
      })
      .on('pointerleave', deactivate);

    enableRovingFocus(barNodes);
  }

  function activate(node, d, pointerEvent) {
    d3.selectAll('.bar.is-active').classed('is-active', false);
    d3.select(node).classed('is-active', true);

    tooltip.attr('data-date', d.raw);
    setTooltipContent([
      { text: `$${formatBillions(d.gdp)} billion`, className: 'tooltip-value' },
      { text: quarterLabel(d.date), className: 'tooltip-label' },
    ]);
    positionTooltip(node, pointerEvent);
    tooltip.classed('is-visible', true);
  }

  function deactivate() {
    d3.selectAll('.bar.is-active').classed('is-active', false);
    tooltip.classed('is-visible', false);
  }

  // Text is inserted with textContent, never as HTML.
  function setTooltipContent(lines) {
    tooltip.selectAll('*').remove();
    lines.forEach(({ text, className }) => {
      tooltip.append('span').attr('class', className).text(text);
    });
  }

  // Place the tooltip above the pointer (or above the element when there is
  // no pointer, e.g. keyboard focus), flipping below and staying on screen.
  function positionTooltip(node, pointerEvent) {
    const box = node.getBoundingClientRect();
    const hasPointer = pointerEvent && pointerEvent.clientX > 0;
    const anchorX = hasPointer ? pointerEvent.clientX : box.left + box.width / 2;
    const anchorTop = hasPointer ? pointerEvent.clientY : box.top;
    const anchorBottom = hasPointer ? pointerEvent.clientY : box.bottom;

    const tip = tooltip.node().getBoundingClientRect();
    const gap = 14;
    let left = anchorX - tip.width / 2;
    let top = anchorTop - tip.height - gap;
    if (top < 8) top = anchorBottom + gap;
    left = Math.max(8, Math.min(left, window.innerWidth - tip.width - 8));

    tooltip.style('left', `${left}px`).style('top', `${top}px`);
  }

  // One tab stop for the whole chart; arrow keys move between the bars.
  function enableRovingFocus(nodes) {
    nodes.forEach((node, i) => node.setAttribute('tabindex', i === 0 ? 0 : -1));

    d3.selectAll(nodes).on('keydown', (event) => {
      const from = nodes.indexOf(event.currentTarget);
      const steps = {
        ArrowRight: from + 1,
        ArrowUp: from + 1,
        ArrowLeft: from - 1,
        ArrowDown: from - 1,
        PageUp: from + 4,
        PageDown: from - 4,
        Home: 0,
        End: nodes.length - 1,
      };
      if (!(event.key in steps)) return;
      event.preventDefault();
      const to = Math.max(0, Math.min(nodes.length - 1, steps[event.key]));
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
      .text('Sorry, the GDP data could not be loaded. Please refresh the page to try again.');
  }
})();
