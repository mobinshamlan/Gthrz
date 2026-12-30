#!/usr/bin/env node
'use strict';

const { Resvg } = require('@resvg/resvg-js');
const fs = require('fs');
const path = require('path');

// Each PNG is drawn from the SVG with the same name in assets/.
const targets = [
  { name: 'icon', size: 1024 },
  { name: 'adaptive-icon', size: 1024 },
  { name: 'splash-icon', size: 1024 },
  { name: 'favicon', size: 48 },
];

for (const { name, size } of targets) {
  const svg = fs.readFileSync(path.join(__dirname, '../assets', `${name}.svg`), 'utf8');
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: size },
  });
  const png = resvg.render().asPng();
  fs.writeFileSync(path.join(__dirname, '../assets', `${name}.png`), png);
  console.log(`✓ ${name}.png (${size}×${size})`);
}
