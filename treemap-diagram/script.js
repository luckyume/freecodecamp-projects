/*
 * Video Game Sales — D3 treemap diagram
 * freeCodeCamp Data Visualization project by Jonathan Lucky Yap.
 */
(function () {
  'use strict';

  const DATA_URL =
    'https://cdn.freecodecamp.org/testable-projects-fcc/data/tree_map/video-game-sales-data.json';

  const WIDTH = 1000;
  const HEIGHT = 620;
  const PLATFORM_HEADER = 18; // px reserved for a platform's name, when it fits
  const LINE_HEIGHT = 13;

  // Eighteen platforms are too many to tell apart by color alone, so color
  // encodes the platform maker and each platform block carries its own name.
  const MAKERS = [
    {
      name: 'Nintendo',
      color: '#1b64be',
      ink: '#ffffff',
      platforms: ['Wii', 'DS', '3DS', 'WiiU', 'GB', 'GBA', 'NES', 'SNES', 'N64'],
    },
    {
      name: 'Sony',
      color: '#f47230',
      ink: '#191919',
      platforms: ['PS', 'PS2', 'PS3', 'PS4', 'PSP', 'PSV'],
    },
    {
      name: 'Microsoft',
      color: '#00b894',
      ink: '#191919',
      platforms: ['XB', 'X360', 'XOne'],
    },
    { name: 'Other', color: '#a6a6a6', ink: '#191919', platforms: [] },
  ];
  const OTHER = MAKERS[MAKERS.length - 1];

  const makerOf = (platform) =>
    MAKERS.find((maker) => maker.platforms.includes(platform)) || OTHER;
  const formatSales = (value) => `${d3.format(',.2f')(value)} million copies`;

  const chart = d3.select('#chart');
  const tooltip = d3.select('#tooltip');

  d3.json(DATA_URL).then(drawTreemap).catch(showError);

  function hasHeader(node) {
    return node.depth === 1 && node.x1 - node.x0 >= 48 && node.y1 - node.y0 >= 64;
  }

  function drawTreemap(data) {
    const root = d3
      .hierarchy(data)
      .sum((d) => (d.children ? 0 : +d.value))
      .sort((a, b) => b.height - a.height || b.value - a.value);

    // Gaps separate platforms only. Games inside a platform touch, so every
    // tile's area stays exactly proportional to its sales.
    d3
      .treemap()
      .size([WIDTH, HEIGHT])
      .paddingInner((node) => (node.depth === 0 ? 3 : 0))
      .paddingTop((node) => (hasHeader(node) ? PLATFORM_HEADER : 0))(root);

    chart.attr('aria-busy', null).selectAll('*').remove();

    const svg = chart
      .append('svg')
      .attr('viewBox', `0 0 ${WIDTH} ${HEIGHT}`)
      .attr('aria-labelledby', 'title')
      .attr('aria-describedby', 'description');

    svg
      .append('g')
      .attr('aria-hidden', 'true')
      .selectAll('text')
      .data(root.children.filter(hasHeader))
      .join('text')
      .attr('class', 'platform-label')
      .attr('x', (d) => d.x0 + 2)
      .attr('y', (d) => d.y0 + 13)
      .text((d) => d.data.name);

    const groups = svg
      .append('g')
      .attr('role', 'list')
      .attr('aria-label', 'Games. Use the arrow keys to move between games.')
      .selectAll('g')
      .data(root.leaves())
      .join('g')
      .attr('class', 'tile-group')
      .attr('transform', (d) => `translate(${d.x0},${d.y0})`);

    const tiles = groups
      .append('rect')
      .attr('class', 'tile')
      .attr('width', (d) => d.x1 - d.x0)
      .attr('height', (d) => d.y1 - d.y0)
      .attr('fill', (d) => makerOf(d.data.category).color)
      .attr('data-name', (d) => d.data.name)
      .attr('data-category', (d) => d.data.category)
      .attr('data-value', (d) => d.data.value)
      .attr('role', 'listitem')
      .attr(
        'aria-label',
        (d) => `${d.data.name} (${d.data.category}): ${formatSales(d.value)}`
      )
      .on('mouseover', (event, d) => activate(event.currentTarget, d, event))
      .on('mousemove', (event) => positionTooltip(event.currentTarget, event))
      .on('mouseout', deactivate)
      .on('focus', (event, d) => activate(event.currentTarget, d))
      .on('blur', deactivate);

    groups
      .append('text')
      .attr('class', 'tile-label')
      .attr('fill', (d) => makerOf(d.data.category).ink)
      .each(function (d) {
        fitLabel(this, d.data.name, d.x1 - d.x0 - 8, d.y1 - d.y0 - 6);
      });

    svg.append('rect').attr('class', 'tile-highlight').attr('aria-hidden', 'true');

    drawLegend(new Set(root.children.map((d) => d.data.name)));
    enableRovingFocus(tiles.nodes());
  }

  // Wrap the game's name onto lines that fit the tile. Lines that do not fit
  // are dropped (the last kept line gets an ellipsis); if not even one line
  // fits, the tile stays unlabeled and the tooltip carries the name.
  function fitLabel(textNode, label, maxWidth, maxHeight) {
    const text = d3.select(textNode);
    const maxLines = Math.floor(maxHeight / LINE_HEIGHT);
    const addLine = (content) =>
      text
        .append('tspan')
        .attr('x', 4)
        .attr('y', 4 + (text.selectAll('tspan').size() + 1) * LINE_HEIGHT - 2)
        .text(content);

    if (maxLines < 1 || maxWidth < 12) return;

    let current = addLine('');
    let words = [];
    for (const word of label.split(/\s+/).filter(Boolean)) {
      words.push(word);
      current.text(words.join(' '));
      if (current.node().getComputedTextLength() > maxWidth && words.length > 1) {
        words.pop();
        current.text(words.join(' '));
        words = [word];
        current = addLine(word);
      }
    }

    const lines = text.selectAll('tspan').nodes();
    const tooWide = () => lines.some((line) => line.getComputedTextLength() > maxWidth);
    if (lines.length > maxLines) {
      lines.splice(maxLines).forEach((line) => line.remove());
      const last = lines[lines.length - 1];
      last.textContent = `${last.textContent.replace(/[\s,:;-]+$/, '')}…`;
    }
    if (tooWide()) text.selectAll('tspan').remove();
  }

  function drawLegend(platformsInData) {
    const entries = MAKERS.map((maker) => ({
      ...maker,
      shown:
        maker === OTHER
          ? [...platformsInData].filter((p) => makerOf(p) === OTHER)
          : maker.platforms.filter((p) => platformsInData.has(p)),
    })).filter((maker) => maker.shown.length > 0);

    const items = d3
      .select('#legend')
      .selectAll('li')
      .data(entries)
      .join('li')
      .attr('class', 'legend-entry');

    items
      .append('svg')
      .attr('width', 16)
      .attr('height', 16)
      .attr('aria-hidden', 'true')
      .append('rect')
      .attr('class', 'legend-item')
      .attr('width', 16)
      .attr('height', 16)
      .attr('rx', 3)
      .attr('fill', (d) => d.color);

    const labels = items.append('div');
    labels.append('strong').text((d) => d.name);
    labels
      .append('span')
      .attr('class', 'legend-platforms')
      .text((d) => d.shown.join(', '));
  }

  function activate(node, d, pointerEvent) {
    // Outline drawn on a top layer (moving the tile itself would drop focus).
    d3.select('.tile-highlight')
      .attr('x', d.x0)
      .attr('y', d.y0)
      .attr('width', d.x1 - d.x0)
      .attr('height', d.y1 - d.y0)
      .classed('is-visible', true);

    tooltip.attr('data-value', d.data.value);
    tooltip.selectAll('*').remove();
    tooltip.append('span').attr('class', 'tooltip-value').text(formatSales(d.value));
    tooltip.append('span').attr('class', 'tooltip-label').text(d.data.name);
    tooltip
      .append('span')
      .attr('class', 'tooltip-label')
      .text(`${d.data.category} · ${makerOf(d.data.category).name}`);

    positionTooltip(node, pointerEvent);
    tooltip.classed('is-visible', true);
  }

  function deactivate() {
    d3.select('.tile-highlight').classed('is-visible', false);
    tooltip.classed('is-visible', false);
  }

  // Follow the pointer when there is one; otherwise sit above the tile.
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

  // One tab stop for the treemap; arrow keys move between games.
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
      .text('Sorry, the sales data could not be loaded. Please refresh the page to try again.');
  }
})();
