/*
 * Doping in Professional Bicycle Racing — D3 scatterplot
 * freeCodeCamp Data Visualization project by Jonathan Lucky Yap.
 */
(function () {
  'use strict';

  const DATA_URL =
    'https://raw.githubusercontent.com/freeCodeCamp/ProjectReferenceData/master/cyclist-data.json';

  const WIDTH = 960;
  const HEIGHT = 540;
  const MARGIN = { top: 24, right: 28, bottom: 48, left: 76 };
  const INNER_WIDTH = WIDTH - MARGIN.left - MARGIN.right;
  const INNER_HEIGHT = HEIGHT - MARGIN.top - MARGIN.bottom;
  const DOT_RADIUS = 6;
  const HOVER_DISTANCE = 36; // px: how close the pointer must be to "touch" a dot

  const formatTime = d3.timeFormat('%M:%S');

  const GROUPS = [
    { key: 'doping', label: 'Riders with doping allegations' },
    { key: 'clean', label: 'No doping allegations' },
  ];

  const chart = d3.select('#chart');
  const tooltip = d3.select('#tooltip');

  d3.json(DATA_URL)
    .then((riders) => drawChart(riders.map(toPoint)))
    .catch(showError);

  // A race time becomes a Date on 1 Jan 1970 (local time) so that a D3 time
  // scale and the "%M:%S" format can be used for the y-axis.
  function toPoint(rider) {
    const minutes = Math.floor(rider.Seconds / 60);
    const seconds = rider.Seconds % 60;
    return {
      ...rider,
      time: new Date(1970, 0, 1, 0, minutes, seconds),
      group: rider.Doping ? 'doping' : 'clean',
    };
  }

  function drawChart(points) {
    const x = d3
      .scaleLinear()
      .domain([d3.min(points, (d) => d.Year) - 1, d3.max(points, (d) => d.Year) + 1])
      .range([0, INNER_WIDTH]);

    const [fastest, slowest] = d3.extent(points, (d) => d.time);
    const y = d3
      .scaleTime()
      .domain([d3.timeSecond.offset(fastest, -10), d3.timeSecond.offset(slowest, 10)])
      .range([0, INNER_HEIGHT]);

    chart.attr('aria-busy', null).selectAll('*').remove();

    const svg = chart
      .append('svg')
      .attr('viewBox', `0 0 ${WIDTH} ${HEIGHT}`)
      .attr('aria-labelledby', 'title');

    const plot = svg
      .append('g')
      .attr('transform', `translate(${MARGIN.left},${MARGIN.top})`);

    const timeTicks = d3.timeSecond.every(30);

    plot
      .append('g')
      .attr('class', 'grid')
      .attr('aria-hidden', 'true')
      .selectAll('line')
      .data(y.ticks(timeTicks))
      .join('line')
      .attr('x1', 0)
      .attr('x2', INNER_WIDTH)
      .attr('y1', (t) => y(t))
      .attr('y2', (t) => y(t));

    plot
      .append('g')
      .attr('id', 'x-axis')
      .attr('class', 'axis')
      .attr('aria-hidden', 'true')
      .attr('transform', `translate(0,${INNER_HEIGHT})`)
      .call(d3.axisBottom(x).tickFormat(d3.format('d')).tickSizeOuter(0));

    plot
      .append('g')
      .attr('id', 'y-axis')
      .attr('class', 'axis')
      .attr('aria-hidden', 'true')
      .call(d3.axisLeft(y).ticks(timeTicks).tickFormat(formatTime).tickSizeOuter(0))
      .call((g) => g.select('.domain').remove());

    plot
      .append('text')
      .attr('class', 'axis-title')
      .attr('transform', 'rotate(-90)')
      .attr('x', -INNER_HEIGHT / 2)
      .attr('y', -MARGIN.left + 18)
      .attr('text-anchor', 'middle')
      .text('Time up Alpe d’Huez (minutes : seconds)');

    plot
      .append('text')
      .attr('class', 'axis-title')
      .attr('x', INNER_WIDTH / 2)
      .attr('y', INNER_HEIGHT + 40)
      .attr('text-anchor', 'middle')
      .text('Year');

    // Keyboard order: chronological, fastest first within a year.
    const ordered = points
      .slice()
      .sort((a, b) => a.Year - b.Year || a.Seconds - b.Seconds);

    const dots = plot
      .append('g')
      .attr('role', 'list')
      .attr('aria-label', 'Riders. Use the arrow keys to move between riders.')
      .selectAll('circle')
      .data(ordered)
      .join('circle')
      .attr('class', (d) => `dot dot--${d.group}`)
      .attr('cx', (d) => x(d.Year))
      .attr('cy', (d) => y(d.time))
      .attr('r', DOT_RADIUS)
      .attr('data-xvalue', (d) => d.Year)
      .attr('data-yvalue', (d) => d.time.toISOString())
      .attr('role', 'listitem')
      .attr('aria-label', (d) => describe(d));

    const dotNodes = dots.nodes();

    dots
      .on('mouseover', (event, d) => activate(event.currentTarget, d))
      .on('mouseout', deactivate)
      .on('focus', (event, d) => activate(event.currentTarget, d))
      .on('blur', deactivate);

    // Pointer layer: the closest dot answers, so readers do not have to land
    // exactly on a 12px circle.
    const delaunay = d3.Delaunay.from(
      ordered,
      (d) => x(d.Year),
      (d) => y(d.time)
    );

    plot
      .append('rect')
      .attr('class', 'hover-target')
      .attr('width', INNER_WIDTH)
      .attr('height', INNER_HEIGHT)
      .on('pointermove', (event) => {
        const [px, py] = d3.pointer(event);
        const index = delaunay.find(px, py);
        const d = ordered[index];
        if (Math.hypot(x(d.Year) - px, y(d.time) - py) <= HOVER_DISTANCE) {
          activate(dotNodes[index], d);
        } else {
          deactivate();
        }
      })
      .on('pointerleave', deactivate);

    drawLegend(plot);
    enableRovingFocus(dotNodes);
  }

  function drawLegend(plot) {
    const legend = plot
      .append('g')
      .attr('id', 'legend')
      .attr('class', 'legend')
      .attr('transform', `translate(${INNER_WIDTH - 230},16)`);

    const rows = legend
      .selectAll('g')
      .data(GROUPS)
      .join('g')
      .attr('transform', (d, i) => `translate(0,${i * 24})`);

    rows
      .append('circle')
      .attr('class', (d) => `dot--${d.key}`)
      .attr('cx', 6)
      .attr('cy', 0)
      .attr('r', DOT_RADIUS);

    rows
      .append('text')
      .attr('x', 20)
      .attr('dy', '0.35em')
      .text((d) => d.label);
  }

  function describe(d) {
    const note = d.Doping ? `Allegation: ${d.Doping}` : 'No doping allegations';
    return `${d.Name} (${d.Nationality}), ${d.Year}: ${d.Time}. ${note}`;
  }

  function activate(node, d) {
    d3.selectAll('.dot.is-active').classed('is-active', false);
    d3.select(node).classed('is-active', true);

    tooltip.attr('data-year', d.Year);
    tooltip.selectAll('*').remove();
    tooltip.append('span').attr('class', 'tooltip-value').text(d.Time);
    tooltip.append('span').attr('class', 'tooltip-label').text(`${d.Name} · ${d.Nationality}`);
    tooltip.append('span').attr('class', 'tooltip-label').text(`${d.Year} · Place ${d.Place}`);
    tooltip
      .append('span')
      .attr('class', 'tooltip-note')
      .text(d.Doping || 'No doping allegations');

    positionTooltip(node);
    tooltip.classed('is-visible', true);
  }

  function deactivate() {
    d3.selectAll('.dot.is-active').classed('is-active', false);
    tooltip.classed('is-visible', false);
  }

  // The tooltip sits above the dot, flips below near the top of the window
  // and never leaves the screen.
  function positionTooltip(node) {
    const box = node.getBoundingClientRect();
    const tip = tooltip.node().getBoundingClientRect();
    const gap = 12;
    let left = box.left + box.width / 2 - tip.width / 2;
    let top = box.top - tip.height - gap;
    if (top < 8) top = box.bottom + gap;
    left = Math.max(8, Math.min(left, window.innerWidth - tip.width - 8));
    tooltip.style('left', `${left}px`).style('top', `${top}px`);
  }

  // One tab stop for the chart; arrow keys move between riders.
  function enableRovingFocus(nodes) {
    nodes.forEach((node, i) => node.setAttribute('tabindex', i === 0 ? 0 : -1));

    d3.selectAll(nodes).on('keydown', (event) => {
      const from = nodes.indexOf(event.currentTarget);
      const steps = {
        ArrowRight: from + 1,
        ArrowDown: from + 1,
        ArrowLeft: from - 1,
        ArrowUp: from - 1,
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
      .text('Sorry, the race data could not be loaded. Please refresh the page to try again.');
  }
})();
