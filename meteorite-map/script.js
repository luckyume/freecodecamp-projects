/*
 * Meteorite Landings Around the World — D3 map
 * freeCodeCamp data visualization take-home project by Jonathan Lucky Yap.
 */
(function () {
  'use strict';

  const METEORITES_URL =
    'https://raw.githubusercontent.com/freeCodeCamp/ProjectReferenceData/master/meteorite-strike-data.json';
  const WORLD_URL =
    'https://raw.githubusercontent.com/vega/vega-datasets/v3.3.1/data/world-110m.json';

  const WIDTH = 1000;
  const MAX_ZOOM = 12;

  // Graduated circles: masses span seven orders of magnitude (0.15 g to 23 t),
  // so each size class is ten times heavier than the previous one.
  const MASS_STEPS = [1e3, 1e4, 1e5, 1e6, 1e7]; // grams
  const RADII = [1.6, 2.6, 4, 6.5, 10.5, 17];
  const CLASS_LABELS = ['under 1 kg', '1–10 kg', '10–100 kg', '100 kg–1 t', '1–10 t', 'over 10 t'];
  const UNKNOWN_RADIUS = 2.5;

  const chart = d3.select('#chart');
  const tooltip = d3.select('#tooltip');
  const radiusFor = d3.scaleThreshold().domain(MASS_STEPS).range(RADII);

  Promise.all([d3.json(WORLD_URL), d3.json(METEORITES_URL)])
    .then(([world, strikes]) => drawMap(world, strikes))
    .catch(showError);

  function formatMass(grams) {
    if (grams == null) return 'Mass unknown';
    if (grams >= 1e6) return `${d3.format(',.3~r')(grams / 1e6)} t`;
    if (grams >= 1e3) return `${d3.format(',.3~r')(grams / 1e3)} kg`;
    return `${d3.format(',.3~r')(grams)} g`;
  }

  function toMeteorite(feature) {
    const p = feature.properties;
    const mass = p.mass == null || p.mass === '' ? null : +p.mass;
    return {
      name: p.name,
      mass,
      year: p.year ? +p.year.slice(0, 4) : null,
      recclass: p.recclass,
      fall: p.fall,
      coordinates: feature.geometry.coordinates,
      radius: mass == null ? UNKNOWN_RADIUS : radiusFor(mass),
    };
  }

  function drawMap(world, strikes) {
    const meteorites = strikes.features
      .filter((feature) => feature.geometry)
      .map(toMeteorite)
      // Heaviest first, so small circles are drawn on top of large ones.
      .sort((a, b) => d3.descending(a.mass ?? -1, b.mass ?? -1));

    const sphere = { type: 'Sphere' };
    const projection = d3.geoNaturalEarth1().fitWidth(WIDTH - 16, sphere);
    const path = d3.geoPath(projection);
    const height = Math.ceil(path.bounds(sphere)[1][1]) + 8;
    projection.translate([projection.translate()[0] + 8, projection.translate()[1] + 4]);

    chart.attr('aria-busy', null).selectAll('*').remove();

    const svg = chart
      .append('svg')
      .attr('viewBox', `0 0 ${WIDTH} ${height}`)
      .attr('aria-labelledby', 'title')
      .attr('aria-describedby', 'description');

    const map = svg.append('g');
    const base = map.append('g').attr('aria-hidden', 'true');
    base.append('path').datum(sphere).attr('class', 'sphere').attr('d', path);
    base.append('path').datum(d3.geoGraticule10()).attr('class', 'graticule').attr('d', path);
    base
      .append('path')
      .datum(topojson.feature(world, world.objects.countries))
      .attr('class', 'land')
      .attr('d', path);
    base
      .append('path')
      .datum(topojson.mesh(world, world.objects.countries, (a, b) => a !== b))
      .attr('class', 'borders')
      .attr('d', path);

    const circles = map
      .append('g')
      .attr('role', 'list')
      .attr('aria-label', 'Meteorites, heaviest first. Use the arrow keys to move between them.')
      .selectAll('circle')
      .data(meteorites)
      .join('circle')
      .attr('class', (d) => (d.mass == null ? 'meteorite meteorite--unknown' : 'meteorite'))
      .attr('cx', (d) => projection(d.coordinates)[0])
      .attr('cy', (d) => projection(d.coordinates)[1])
      .attr('r', (d) => d.radius)
      .attr('role', 'listitem')
      .attr('aria-label', (d) => `${d.name}: ${formatMass(d.mass)}, ${d.year ?? 'year unknown'}`)
      .on('mouseover', (event, d) => activate(event.currentTarget, d))
      .on('mouseout', deactivate)
      .on('focus', (event, d) => activate(event.currentTarget, d))
      .on('blur', deactivate);

    drawLegend(svg, height);
    enableZoom(svg, map, circles, height);
    enableRovingFocus(circles.nodes());

    const skipped = strikes.features.length - meteorites.length;
    if (skipped > 0) {
      d3.select('#data-note').append('span').text(
        ` ${skipped} records without coordinates cannot be placed on the map.`
      );
    }
  }

  function drawLegend(svg, height) {
    const rowHeight = 24;
    const entries = RADII.map((r, i) => ({ r, label: CLASS_LABELS[i], unknown: false })).concat({
      r: UNKNOWN_RADIUS,
      label: 'mass unknown',
      unknown: true,
    });
    const panelHeight = 36 + entries.length * rowHeight;

    const legend = svg
      .append('g')
      .attr('class', 'legend')
      .attr('aria-hidden', 'true')
      .attr('transform', `translate(16,${height - panelHeight - 12})`);

    legend
      .append('rect')
      .attr('class', 'legend-panel')
      .attr('width', 150)
      .attr('height', panelHeight)
      .attr('rx', 8);

    legend
      .append('text')
      .attr('class', 'legend-heading')
      .attr('x', 12)
      .attr('y', 22)
      .text('Meteorite mass');

    const rows = legend
      .selectAll('g')
      .data(entries)
      .join('g')
      .attr('transform', (d, i) => `translate(30,${44 + i * rowHeight})`);

    rows
      .append('circle')
      .attr('class', (d) => (d.unknown ? 'meteorite meteorite--unknown' : 'meteorite'))
      .attr('r', (d) => d.r);

    rows
      .append('text')
      .attr('x', 26)
      .attr('dy', '0.35em')
      .text((d) => d.label);
  }

  // Pan with a drag; zoom with the buttons, a pinch or Ctrl + wheel, so that
  // plain scrolling still scrolls the page. Circles keep their on-screen size
  // while the map grows, which separates crowded areas.
  function enableZoom(svg, map, circles, height) {
    const zoom = d3
      .zoom()
      .scaleExtent([1, MAX_ZOOM])
      .translateExtent([
        [0, 0],
        [WIDTH, height],
      ])
      .filter((event) => (event.type === 'wheel' ? event.ctrlKey : !event.button))
      .on('zoom', ({ transform }) => {
        map.attr('transform', transform);
        circles.attr('r', (d) => d.radius / transform.k);
        tooltip.classed('is-visible', false);
      });

    svg.call(zoom);
    d3.select('#zoom-in').on('click', () => svg.transition().duration(300).call(zoom.scaleBy, 2));
    d3.select('#zoom-out').on('click', () => svg.transition().duration(300).call(zoom.scaleBy, 0.5));
    d3.select('#zoom-reset').on('click', () =>
      svg.transition().duration(300).call(zoom.transform, d3.zoomIdentity)
    );
  }

  function activate(node, d) {
    d3.selectAll('.meteorite.is-active').classed('is-active', false);
    d3.select(node).classed('is-active', true);

    const [longitude, latitude] = d.coordinates;
    tooltip.selectAll('*').remove();
    tooltip.append('span').attr('class', 'tooltip-value').text(formatMass(d.mass));
    tooltip.append('span').attr('class', 'tooltip-label').text(d.name);
    tooltip
      .append('span')
      .attr('class', 'tooltip-label')
      .text(
        `${d.year ?? 'Year unknown'} · ${d.fall === 'Fell' ? 'Seen falling' : 'Found'} · Class ${d.recclass}`
      );
    tooltip
      .append('span')
      .attr('class', 'tooltip-label')
      .text(`${d3.format('.2f')(latitude)}°, ${d3.format('.2f')(longitude)}°`);

    positionTooltip(node);
    tooltip.classed('is-visible', true);
  }

  function deactivate() {
    d3.selectAll('.meteorite.is-active').classed('is-active', false);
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

  // One tab stop for the map; arrow keys go from heaviest to lightest.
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
      .text('Sorry, the map data could not be loaded. Please refresh the page to try again.');
  }
})();
