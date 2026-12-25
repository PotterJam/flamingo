import { prop } from './art.js';

const colours = { concrete: '#454f5c', wood: '#a96735', glass: '#20a8c3', player: '#178151', weapon: '#8648bc', pickup: '#ba620d' };
const blue = '#175bf2';

const handle = ([cx, cy], key, unit) => `<circle cx="${cx}" cy="${cy}" r="${6*unit}" fill="white" stroke="${blue}" stroke-width="${2*unit}" data-handle="${key}"/>`;

function corners(points, active, unit) {
  return points.map(([x,y], i) => {
    const [u,v] = points[(i+1) % points.length];
    return `<g data-corner="${i}">
      <circle cx="${(x+u)/2}" cy="${(y+v)/2}" r="${5*unit}" fill="${blue}" data-handle="insert"/>
      <circle cx="${x}" cy="${y}" r="${7*unit}" fill="${i === active ? blue : 'white'}" stroke="${blue}" stroke-width="${2*unit}" data-handle="corner"/></g>`;
  }).join('');
}

function segment(wall, index, selected, { pieces, art, unit }) {
  const { from: [x, y], to: [u, v], thickness, material, indestructible } = wall;
  const length = Math.hypot(u - x, v - y);
  const angle = Math.atan2(v - y, u - x) * 180 / Math.PI;
  const count = Math.max(1, Math.round(length / 30));
  const step = length / count;
  const seams = pieces && !indestructible && count > 1 ? `<path d="M${step / 2} 0H${length - step / 2}" stroke="white" stroke-opacity=".55" stroke-width="${thickness}" stroke-dasharray="2 ${step - 2}" stroke-dashoffset="${step / 2 + 1}"/>` : '';
  return `<g data-index="${index}" data-layer="walls" transform="translate(${x} ${y}) rotate(${angle})">
    <rect width="${length}" y="${-thickness / 2}" height="${thickness}" fill="${colours[material]}" stroke="${selected ? blue : 'none'}" stroke-width="5"/>
    ${art ? `<rect width="${length}" height="30" transform="translate(0 ${-thickness/2}) scale(1 ${thickness/30})" fill="url(#paint-${material})"/>` : ''}
    <path d="M0 0H${length}" stroke="transparent" stroke-width="${10*unit}"/>
    ${indestructible && !art ? `<path d="M0 0H${length}" stroke="#0004" stroke-width="3"/>` : ''}
    ${seams}</g>`;
}

export function draw(map, tool, selection, options) {
  const { art, unit, grid } = options;
  const bounds = tool === 'bounds';
  const selected = selection?.layer;
  const index = selection?.index;
  const wall = selected === 'walls' && map.walls[index];
  const floor = selected === 'floors' && map.floors[index];
  const outline = map.bounds.join(' ');
  const props = [], pendants = [];
  map.decals.forEach((p, i) => {
    const layer = p.sprite === 'globe' || p.sprite === 'linear' ? pendants : props;
    layer.push(prop(p, i, selected === 'decals' && i === index, art));
  });

  return `<polygon points="${outline}" fill="white"/>
    <g pointer-events="${tool === 'select' ? 'auto' : 'none'}">
      ${map.floors.map((f,i) => `<polygon data-layer="floors" data-index="${i}" points="${f.points.join(' ')}" fill="${art ? `url(#paint-${f.texture}) #d6dfe7` : '#d6dfe7'}" stroke="${floor === f ? blue : '#8898aa'}" stroke-width="${floor === f ? 3*unit : 1}"/>`).join('')}
    </g>
    <polygon pointer-events="none" points="${outline}" fill="${grid ? 'url(#grid)' : 'none'}" stroke="#222d3b" stroke-width="10"/>
    <g pointer-events="${tool === 'select' ? 'auto' : 'none'}">
      ${props.join('')}
      ${map.walls.map((w, i) => segment(w, i, w === wall, options)).join('')}
      ${pendants.join('')}
      ${map.markers.map(({kind, at}, i) => `<g data-index="${i}" data-layer="markers" transform="translate(${at})">
        <circle r="17" fill="${colours[kind]}" stroke="${selected === 'markers' && i === index ? blue : 'white'}" stroke-width="4"/>
        <text fill="white" text-anchor="middle" y="7" font-size="20" font-weight="bold">${kind === 'pickup' ? '+' : kind[0].toUpperCase()}</text></g>`).join('')}
      ${wall ? handle(wall.from, 'from', unit) + handle(wall.to, 'to', unit) : ''}
      ${floor ? corners(floor.points, selection.corner, unit) : ''}
    </g>
    ${bounds ? corners(map.bounds, selection?.corner, unit) : ''}`;
}
