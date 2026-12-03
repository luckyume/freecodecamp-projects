/*
 * United States Educational Attainment — D3 choropleth map
 * freeCodeCamp Data Visualization project by Jonathan Lucky Yap.
 */
(function () {
  'use strict';

  const EDUCATION_URL =
    'https://cdn.freecodecamp.org/testable-projects-fcc/data/choropleth_map/for_user_education.json';
  const COUNTIES_URL =
    'https://cdn.freecodecamp.org/testable-projects-fcc/data/choropleth_map/counties.json';

  // The county shapes are already projected to a 960 × 600 canvas.
  const MAP_WIDTH = 960;
  const MAP_HEIGHT = 600;
  const LEGEND_HEIGHT = 64;

  // Sequential scale: one hue, light (few graduates) to dark (many).
  const THRESHOLDS = [12, 16, 20, 25, 30, 40];
  const COLORS = ['#cce3fd', '#9dc8f7', '#6aabf1', '#338ced', '#2370cd', '#1757ac', '#0e3d7e'];

  const chart = d3.select('#chart');
  const tooltip = d3.select('#tooltip');

  Promise.all([d3.json(COUNTIES_URL), d3.json(EDUCATION_URL)])
    .then(([us, education]) => drawMap(us, education))
    .catch(showError);

  function drawMap(us, education) {
    const educationByFips = new Map(education.map((row) => [row.fips, row]));
    const color = d3.scaleThreshold().domain(THRESHOLDS).range(COLORS);
    const path = d3.geoPath();

    // Join every county shape with its education record; keyboard order is
    // alphabetical by state, then county.
    const counties = topojson
      .feature(us, us.objects.counties)
      .features.map((feature) => ({ feature, info: educationByFips.get(feature.id) }))
      .filter((county) => county.info)
      .sort(
        (a, b) =>
          d3.ascending(a.info.state, b.info.state) ||
          d3.ascending(a.info.area_name, b.info.area_name)
      );

    chart.attr('aria-busy', null).selectAll('*').remove();

    const svg = chart
      .append('svg')
      .attr('viewBox', `0 0 ${MAP_WIDTH} ${MAP_HEIGHT + LEGEND_HEIGHT}`)
      .attr('aria-labelledby', 'title')
      .attr('aria-describedby', 'description');

    drawLegend(svg);

    const map = svg.append('g').attr('transform', `translate(0,${LEGEND_HEIGHT})`);

    const countyNodes = map
      .append('g')
      .attr('role', 'list')
      .attr('aria-label', 'Counties. Use the arrow keys to move between counties.')
      .selectAll('path')
      .data(counties)
      .join('path')
      .attr('class', 'county')
      .attr('d', (d) => path(d.feature))
      .attr('fill', (d) => color(d.info.bachelorsOrHigher))
      .attr('data-fips', (d) => d.info.fips)
      .attr('data-education', (d) => d.info.bachelorsOrHigher)
      .attr('role', 'listitem')
      .attr('aria-label', (d) => `${countyName(d.info)}: ${d.info.bachelorsOrHigher}%`)
      .on('mouseover', (event, d) => activate(event.currentTarget, d, event))
      .on('mousemove', (event) => positionTooltip(event.currentTarget, event))
      .on('mouseout', deactivate)
      .on('focus', (event, d) => activate(event.currentTarget, d))
      .on('blur', deactivate)
      .nodes();

    map
      .append('path')
      .datum(topojson.mesh(us, us.objects.states, (a, b) => a !== b))
      .attr('class', 'states')
      .attr('aria-hidden', 'true')
      .attr('d', path);

    // Outline of the active county, drawn above the state borders.
    map.append('path').attr('class', 'county-highlight').attr('aria-hidden', 'true');

    enableRovingFocus(countyNodes);
  }

  function drawLegend(svg) {
    const swatchWidth = 44;
    const swatchHeight = 12;
    const legendWidth = swatchWidth * COLORS.length;

    const legend = svg
      .append('g')
      .attr('id', 'legend')
      .attr('class', 'legend')
      .attr('transform', `translate(${MAP_WIDTH - legendWidth - 40},24)`);

    legend
      .append('text')
      .attr('class', 'legend-title')
      .attr('y', -8)
      .text("Adults with a bachelor's degree or higher");

    legend
      .selectAll('rect')
      .data(COLORS)
      .join('rect')
      .attr('x', (d, i) => i * swatchWidth)
      .attr('width', swatchWidth)
      .attr('height', swatchHeight)
      .attr('fill', (d) => d);

    // Tick marks sit on the boundaries between the swatches.
    const boundary = d3
      .scaleLinear()
      .domain([0, COLORS.length])
      .range([0, legendWidth]);

    legend
      .append('g')
      .attr('class', 'axis')
      .attr('aria-hidden', 'true')
      .attr('transform', `translate(0,${swatchHeight})`)
      .call(
        d3
          .axisBottom(boundary)
          .tickValues(d3.range(1, COLORS.length))
          .tickFormat((i) => `${THRESHOLDS[i - 1]}%`)
          .tickSize(6)
      )
      .call((g) => g.select('.domain').remove());
  }

  function countyName(info) {
    return `${info.area_name}, ${info.state}`;
  }

  function activate(node, d, pointerEvent) {
    d3.select('.county-highlight').attr('d', node.getAttribute('d'));

    tooltip.attr('data-education', d.info.bachelorsOrHigher);
    tooltip.selectAll('*').remove();
    tooltip.append('span').attr('class', 'tooltip-value').text(`${d.info.bachelorsOrHigher}%`);
    tooltip.append('span').attr('class', 'tooltip-label').text(countyName(d.info));

    positionTooltip(node, pointerEvent);
    tooltip.classed('is-visible', true);
  }

  function deactivate() {
    d3.select('.county-highlight').attr('d', null);
    tooltip.classed('is-visible', false);
  }

  // Follow the pointer when there is one; otherwise sit above the county.
  function positionTooltip(node, pointerEvent) {
    const box = node.getBoundingClientRect();
    const hasPointer = pointerEvent && pointerEvent.clientX > 0;
    const anchorX = hasPointer ? pointerEvent.clientX : box.left + box.width / 2;
    const anchorTop = hasPointer ? pointerEvent.clientY : box.top;
    const anchorBottom = hasPointer ? pointerEvent.clientY : box.bottom;

    const tip = tooltip.node().getBoundingClientRect();
    const gap = 16;
    let left = anchorX - tip.width / 2;
    let top = anchorTop - tip.height - gap;
    if (top < 8) top = anchorBottom + gap;
    left = Math.max(8, Math.min(left, window.innerWidth - tip.width - 8));
    tooltip.style('left', `${left}px`).style('top', `${top}px`);
  }

  // One tab stop for the map; arrow keys move county by county.
  function enableRovingFocus(nodes) {
    nodes.forEach((node, i) => node.setAttribute('tabindex', i === 0 ? 0 : -1));

    d3.selectAll(nodes).on('keydown', (event) => {
      const from = nodes.indexOf(event.currentTarget);
      const steps = {
        ArrowRight: from + 1,
        ArrowDown: from + 1,
        ArrowLeft: from - 1,
        ArrowUp: from - 1,
        PageDown: from + 20,
        PageUp: from - 20,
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
      .text('Sorry, the map data could not be loaded. Please refresh the page to try again.');
  }
})();
