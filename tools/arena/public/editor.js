import { draw } from './scene.js';
import { files } from './files.js';
import { floors, props, patterns } from './art.js';

const $ = id => document.getElementById(id);
const svg = $('map');
const undo = [], redo = [];
let map, tool, selection, drag;
const item = () => selection && map[selection.layer][selection.index];
const outline = () => tool === 'bounds' ? map.bounds : item().points;
const snapshot = () => JSON.stringify(map);
for (const name of floors) $('texture').add(new Option(name, name));
for (const name of Object.keys(props)) $('sprite').add(new Option(name, name));
$('patterns').innerHTML = patterns(+$('snap').value);
const storage = files(load, snapshot);

function load(level) {
  map = level;
  for (const wall of map.walls) {
    if (wall.material === 'concrete') wall.indestructible = true;
  }
  undo.length = redo.length = 0;
  fit();
  choose('select');
}

function fit() {
  const xs = map.bounds.map(p => p[0]), ys = map.bounds.map(p => p[1]);
  const x = Math.min(...xs) - 60, y = Math.min(...ys) - 60;
  svg.setAttribute('viewBox', [x, y, Math.max(...xs) - x + 60, Math.max(...ys) - y + 60].join(' '));
}

function paint() {
  $('scene').innerHTML = draw(map, tool, selection, {
    art: $('art').checked, pieces: $('pieces').checked, grid: +$('snap').value, unit: 1 / svg.getScreenCTM().a
  });
}

function render() {
  paint();
  $('undo').disabled = !undo.length;
  $('redo').disabled = !redo.length;
  $('delete').disabled = !selection || (selection.corner !== undefined && outline().length <= 3);
  $('name').value = map.name;
  $('wall').hidden = tool !== 'wall' && selection?.layer !== 'walls';
  $('floor').hidden = tool !== 'floor' && selection?.layer !== 'floors';
  $('prop').hidden = tool !== 'prop' && selection?.layer !== 'decals';
  $('pickup').hidden = tool !== 'weapon' && item()?.kind !== 'weapon';
  if (tool === 'prop') $('hint').textContent = props[$('sprite').value].hits
    ? 'Click to place. This prop blocks movement until it breaks.'
    : 'Click to place. This prop is decorative.';
  if (tool === 'select') $('hint').textContent = selection?.layer === 'floors'
    ? 'Drag a blue midpoint to add a corner. Delete removes the selected corner or floor.'
    : 'Drag to move. Select a wall to edit it or drag either end. P = player, W = weapon, + = pickup.';
  storage.status();
}

function choose(next) {
  tool = next;
  selection = null;
  for (const button of document.querySelectorAll('[data-tool]')) {
    button.setAttribute('aria-pressed', button.dataset.tool === tool);
  }
  $('hint').textContent = {
    bounds: 'Drag corners. Drag a blue midpoint to add a corner. The boundary is always indestructible.',
    wall: 'Drag to draw. Shift snaps to 15°. Turn artwork off to see indestructible stripes.',
    floor: 'Drag a rectangle. Use Select to move its corners.',
    player: 'Click to place a player start. Humans and bots use the same spots.',
    pickup: 'Click to place a random pickup spot. Empty spots are hidden in play.',
  }[tool] ?? `Click to place a ${tool}.`;
  render();
}

function record(before) {
  if (before !== snapshot()) {
    undo.push(before);
    if (undo.length > 100) undo.shift();
    redo.length = 0;
  }
  render();
}

function restore(from, to) {
  if (!from.length) return;
  to.push(snapshot());
  map = JSON.parse(from.pop());
  choose(tool);
}

function setMaterial(material, fixed) {
  $('material').value = material;
  $('fixed').disabled = material === 'concrete';
  $('fixed').checked = $('fixed').disabled || fixed;
}

function wallOptions() {
  return { material: $('material').value, thickness: +$('thickness').value, indestructible: $('fixed').checked };
}

for (const id of ['material', 'thickness', 'fixed', 'weapon', 'name', 'texture', 'sprite', 'angle']) {
  $(id).onchange = () => {
    const before = snapshot();
    if (id === 'material') setMaterial($('material').value, !$('fixed').disabled && $('fixed').checked);
    if (!$('thickness').value || !$('thickness').validity.valid) $('thickness').value = item()?.thickness ?? 15;
    if (id === 'name') map.name = $('name').value.trim() || map.name;
    else if (selection?.layer === 'walls') Object.assign(item(), wallOptions());
    else if (selection?.layer === 'floors') item().texture = $('texture').value;
    else if (selection?.layer === 'decals') {
      if (id === 'sprite') delete item().light;
      Object.assign(item(), {sprite: $('sprite').value, angle: +$('angle').value});
    }
    else if (item()?.kind === 'weapon') item().weapon = $('weapon').value;
    record(before);
  };
}

function point(event, snap = true) {
  const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
  const step = snap && !event.altKey && +$('snap').value;
  return step ? [x, y].map(v => Math.round(v / step) * step) : [x,y];
}

svg.onpointerdown = e => {
  if (e.button > 1 || drag) return;
  svg.setPointerCapture(e.pointerId);
  if (e.button === 1) {
    drag = { pan: true };
    return;
  }
  const at = point(e), before = snapshot();
  const handle = e.target.dataset.handle;
  if (tool === 'floor') {
    const floor = {texture: $('texture').value, points: []};
    map.floors.push(floor);
    drag = { before, at, floor };
  } else if (tool === 'prop') {
    map.decals.push({at, sprite: $('sprite').value, angle: +$('angle').value});
    record(before);
    return;
  } else if (tool === 'wall') {
    map.walls.push({ from: at, to: at, ...wallOptions() });
    drag = { before, wall: map.walls.at(-1), end: 'to' };
  } else if (tool === 'select' || tool === 'bounds') {
    const hit = e.target.closest('[data-layer]')?.dataset;
    const corner = e.target.closest('[data-corner]')?.dataset.corner;
    if (corner !== undefined) {
      if (tool === 'bounds') selection = {layer: 'bounds'};
      selection.corner = +corner;
      if (handle === 'insert') outline().splice(++selection.corner, 0, at);
    } else if (hit) selection = { layer: hit.layer, index: +hit.index };
    else if (!handle) selection = null;
    if (selection) {
      const target = item();
      drag = { before, at, original: structuredClone(target) };
      if (selection.layer === 'walls') {
        setMaterial(target.material, target.indestructible);
        $('thickness').value = target.thickness;
        if (handle) Object.assign(drag, { wall: target, end: handle });
      } else if (selection.layer === 'decals') {
        $('sprite').value = target.sprite;
        $('angle').value = target.angle;
      } else if (selection.layer === 'floors') {
        $('texture').value = target.texture;
      } else if (target?.kind === 'weapon') $('weapon').value = target.weapon;
    }
  } else {
    const marker = { kind: tool, at };
    if (tool === 'weapon') marker.weapon = $('weapon').value;
    map.markers.push(marker);
    record(before);
    return;
  }
  render();
};

svg.onpointermove = e => {
  const [x,y] = point(e);
  $('coords').textContent = `${Math.round(x)}, ${Math.round(y)} px`;
  if (!drag) return;
  if (drag.pan) {
    const view = svg.viewBox.baseVal;
    view.x -= e.movementX / svg.getScreenCTM().a;
    view.y -= e.movementY / svg.getScreenCTM().a;
    return;
  }
  if (drag.floor) {
    const [a,b] = drag.at;
    drag.floor.points = [[a,b],[x,b],[x,y],[a,y]];
  } else if (drag.wall) {
    const { wall, end } = drag;
    const [a,b] = wall[end === 'to' ? 'from' : 'to'];
    const length = Math.hypot(x-a, y-b);
    const step = Math.PI / 12;
    const angle = Math.round(Math.atan2(y-b, x-a) / step) * step;
    wall[end] = e.shiftKey ? [a + length * Math.cos(angle), b + length * Math.sin(angle)] : [x,y];
  } else {
    const move = ([a,b]) => [a + x - drag.at[0], b + y - drag.at[1]];
    const { original } = drag;
    if (selection.corner !== undefined) outline()[selection.corner] = [x,y];
    else if (selection.layer === 'floors') item().points = original.points.map(move);
    else if (original.at) item().at = move(original.at);
    else Object.assign(item(), { from: move(original.from), to: move(original.to) });
  }
  paint();
};

function finish(cancel) {
  const action = drag;
  drag = null;
  if (!action || action.pan) return;
  const { before, wall, floor } = action;
  const empty = floor && (!floor.points.length || floor.points[2].some((v,i) => v === action.at[i]));
  if (cancel || empty || (wall && String(wall.from) === String(wall.to))) {
    map = JSON.parse(before);
    selection = null;
  }
  record(before);
}

svg.onpointerup = () => finish(false);
svg.onpointercancel = () => finish(true);
svg.onwheel = e => {
  e.preventDefault();
  const view = svg.viewBox.baseVal;
  const [x,y] = point(e, false);
  const factor = e.deltaY > 0 ? 1.15 : 1 / 1.15;
  if (view.width * factor < 100 || view.width * factor > 50000) return;
  view.x += (x - view.x) * (1 - factor);
  view.y += (y - view.y) * (1 - factor);
  view.width *= factor;
  view.height *= factor;
  paint();
};

$('tools').onclick = e => { if (e.target.dataset.tool) choose(e.target.dataset.tool); };
$('fit').onclick = () => { fit(); paint(); };
$('pieces').onchange = $('art').onchange = paint;
$('snap').onchange = () => {
  $('patterns').innerHTML = patterns(+$('snap').value || 30);
  paint();
};
$('undo').onclick = () => restore(undo, redo);
$('redo').onclick = () => restore(redo, undo);
$('delete').onclick = () => {
  const before = snapshot();
  if (selection.corner !== undefined) outline().splice(selection.corner, 1);
  else map[selection.layer].splice(selection.index, 1);
  selection = null;
  record(before);
};
window.onkeydown = e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    e.preventDefault();
    if (!drag && !document.body.inert) { document.activeElement.blur(); $('save').click(); }
    return;
  }
  if (e.key === 'Escape') { finish(true); choose('select'); }
  if (drag || e.target.matches('input,select')) return;
  if (e.key === 'Delete' || e.key === 'Backspace') $('delete').click();
  if (e.ctrlKey || e.metaKey) {
    const action = { z: e.shiftKey ? 'redo' : 'undo', y: 'redo' }[e.key.toLowerCase()];
    if (action) { e.preventDefault(); $(action).click(); }
  }
};
