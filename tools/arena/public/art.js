export const {floors, props, repeat} = await (await fetch('/art/catalog.json')).json();

function pattern(layer, name, height) {
  return `<pattern id="paint-${name}" patternUnits="userSpaceOnUse" width="${repeat}" height="${height}">
    <image href="art/${layer}-${name}.png" width="${repeat}" height="${height}" preserveAspectRatio="none"/>
  </pattern>`;
}

export function patterns(step) {
  return floors.map(name => pattern('floor', name, repeat)).join('')
    + ['glass', 'wood', 'concrete'].map(name => pattern('wall', name, 30)).join('')
    + `<pattern id="grid" width="${step}" height="${step}" patternUnits="userSpaceOnUse">
         <path d="M${step} 0H0V${step}" fill="none" stroke="#505e75" stroke-opacity=".35" stroke-width="1"/>
       </pattern>`;
}

export function prop({ sprite, at, angle }, index, selected, art) {
  const [w,h] = props[sprite].size;
  const box = `x="${-w/2}" y="${-h/2}" width="${w}" height="${h}"`;
  return `<g data-index="${index}" data-layer="decals" transform="translate(${at}) rotate(${angle})">
    ${art ? `<image href="art/${sprite}.png" ${box}/>` : `<rect ${box} fill="#ba7aa366"/>`}
    <rect ${box} fill="transparent" stroke="${selected ? '#175bf2' : 'none'}" stroke-width="3"/>
  </g>`;
}
