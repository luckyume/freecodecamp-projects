/*
 * National Contiguity — D3 force-directed graph
 * freeCodeCamp data visualization take-home project by Jonathan Lucky Yap.
 */
(function () {
  'use strict';

  const DATA_URL = 'https://raw.githubusercontent.com/DealPete/forceDirected/master/countries.json';

  const WIDTH = 1000;
  const HEIGHT = 600;
  const FLAG_WIDTH = 24;
  const FLAG_HEIGHT = 18;
  const EDGE = 16; // keep flags this far inside the drawing area
  const MAX_LISTED_NEIGHBORS = 12;

  const chart = d3.select('#chart');
  const tooltip = d3.select('#tooltip');
  const spriteIndex = new Map(FLAG_SPRITE.codes.map((code, i) => [code, i]));

  const clampX = (x) => Math.max(EDGE, Math.min(WIDTH - EDGE, x));
  const clampY = (y) => Math.max(EDGE, Math.min(HEIGHT - EDGE, y));
  const countryCount = (n) => (n === 1 ? '1 country' : `${n} countries`);

  d3.json(DATA_URL).then(drawGraph).catch(showError);

  function drawGraph(data) {
    const countries = data.nodes.map((d) => ({ ...d, neighbors: new Set() }));
    const borders = data.links.map(({ source, target }) => ({ source, target }));
    borders.forEach(({ source, target }) => {
      countries[source].neighbors.add(countries[target]);
      countries[target].neighbors.add(countries[source]);
    });

    chart.attr('aria-busy', null).selectAll('*').remove();

    const svg = chart
      .append('svg')
      .attr('class', 'graph')
      .attr('viewBox', `0 0 ${WIDTH} ${HEIGHT}`)
      .attr('aria-labelledby', 'title')
      .attr('aria-describedby', 'description');

    const links = svg
      .append('g')
      .attr('aria-hidden', 'true')
      .selectAll('line')
      .data(borders)
      .join('line')
      .attr('class', 'link');

    // Keyboard and screen-reader order is alphabetical.
    const byName = countries.slice().sort((a, b) => d3.ascending(a.country, b.country));

    const nodes = svg
      .append('g')
      .attr('role', 'list')
      .attr('aria-label', 'Countries. Use the arrow keys to move between countries.')
      .selectAll('g')
      .data(byName)
      .join('g')
      .attr('class', 'node')
      .attr('role', 'listitem')
      .attr(
        'aria-label',
        (d) => `${d.country}: shares a border with ${countryCount(d.neighbors.size)}`
      )
      .on('mouseover', (event, d) => activate(event.currentTarget, d))
      .on('mouseout', deactivate)
      .on('focus', (event, d) => activate(event.currentTarget, d))
      .on('blur', deactivate);

    nodes
      .append('rect')
      .attr('class', 'flag-frame')
      .attr('x', -FLAG_WIDTH / 2 - 1)
      .attr('y', -FLAG_HEIGHT / 2 - 1)
      .attr('width', FLAG_WIDTH + 2)
      .attr('height', FLAG_HEIGHT + 2)
      .attr('rx', 2);

    nodes.each(function (d) {
      drawFlag(d3.select(this), d.code);
    });

    let activeNode = null;

    const simulation = d3
      .forceSimulation(countries)
      .force('link', d3.forceLink(borders).distance(40).strength(0.7))
      .force('charge', d3.forceManyBody().strength(-85).distanceMax(350))
      .force('collide', d3.forceCollide(16).iterations(2))
      // A weaker pull along x than along y spreads the graph to fit the wide frame.
      .force('x', d3.forceX(WIDTH / 2).strength(0.025))
      .force('y', d3.forceY(HEIGHT / 2).strength(0.08))
      .on('tick', () => {
        countries.forEach((d) => {
          d.x = clampX(d.x);
          d.y = clampY(d.y);
        });
        links
          .attr('x1', (d) => d.source.x)
          .attr('y1', (d) => d.source.y)
          .attr('x2', (d) => d.target.x)
          .attr('y2', (d) => d.target.y);
        nodes.attr('transform', (d) => `translate(${d.x},${d.y})`);
        if (activeNode) positionTooltip(activeNode);
      });

    nodes.call(
      d3
        .drag()
        .on('start', (event, d) => {
          if (!event.active) simulation.alphaTarget(0.25).restart();
          d.fx = d.x;
          d.fy = d.y;
        })
        .on('drag', (event, d) => {
          d.fx = clampX(event.x);
          d.fy = clampY(event.y);
        })
        .on('end', (event, d) => {
          if (!event.active) simulation.alphaTarget(0);
          d.fx = null;
          d.fy = null;
        })
    );

    d3.select('#reheat').on('click', () => {
      countries.forEach((d) => {
        d.x += (Math.random() - 0.5) * 120;
        d.y += (Math.random() - 0.5) * 120;
      });
      simulation.alpha(0.9).restart();
    });

    // Highlight a country and its neighbors; dim everything else.
    function activate(node, d) {
      activeNode = node;
      svg.classed('is-focused', true);
      nodes
        .classed('is-active', (n) => n === d)
        .classed('is-dimmed', (n) => n !== d && !d.neighbors.has(n));
      links.classed('is-dimmed', (l) => l.source !== d && l.target !== d);

      const neighborNames = [...d.neighbors].map((n) => n.country).sort(d3.ascending);
      const listed = neighborNames.slice(0, MAX_LISTED_NEIGHBORS);
      const more = neighborNames.length - listed.length;

      tooltip.selectAll('*').remove();
      tooltip.append('span').attr('class', 'tooltip-value').text(d.country);
      tooltip
        .append('span')
        .attr('class', 'tooltip-label')
        .text(
          neighborNames.length
            ? `Shares a border with ${countryCount(neighborNames.length)}`
            : 'No land borders in this dataset'
        );
      if (listed.length) {
        tooltip
          .append('span')
          .attr('class', 'tooltip-note')
          .text(listed.join(', ') + (more > 0 ? `, and ${more} more` : ''));
      }

      positionTooltip(node);
      tooltip.classed('is-visible', true);
    }

    function deactivate() {
      activeNode = null;
      svg.classed('is-focused', false);
      nodes.classed('is-active', false).classed('is-dimmed', false);
      links.classed('is-dimmed', false);
      tooltip.classed('is-visible', false);
    }

    enableRovingFocus(nodes.nodes());
  }

  // Crop one flag out of the sprite sheet: a nested <svg> whose viewBox is
  // the flag's cell shows only that part of the sheet.
  function drawFlag(group, code) {
    const index = spriteIndex.get(code);
    if (index === undefined) {
      group
        .append('text')
        .attr('class', 'flag-fallback')
        .attr('text-anchor', 'middle')
        .attr('dy', '0.35em')
        .text(code);
      return;
    }
    const sx = (index % FLAG_SPRITE.columns) * FLAG_SPRITE.cellWidth;
    const sy = Math.floor(index / FLAG_SPRITE.columns) * FLAG_SPRITE.cellHeight;

    group
      .append('svg')
      .attr('x', -FLAG_WIDTH / 2)
      .attr('y', -FLAG_HEIGHT / 2)
      .attr('width', FLAG_WIDTH)
      .attr('height', FLAG_HEIGHT)
      .attr('viewBox', `${sx} ${sy} ${FLAG_SPRITE.cellWidth} ${FLAG_SPRITE.cellHeight}`)
      .attr('aria-hidden', 'true')
      .append('image')
      .attr('href', FLAG_SPRITE.url)
      .attr('width', FLAG_SPRITE.width)
      .attr('height', FLAG_SPRITE.height);
  }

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

  // One tab stop for the graph; arrow keys move through the countries.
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
      .text('Sorry, the country data could not be loaded. Please refresh the page to try again.');
  }
})();
