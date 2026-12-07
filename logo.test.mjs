import test from 'node:test';
import assert from 'node:assert/strict';
import {categories,analyzeBrief,designVariants,validVariant,maxVariant} from './logo-catalog.js';
import {logoSVG,palettes} from './logo.js';

test('brief chooses relevant symbols, colors and mood in Persian and English',()=>{
  assert.deepEqual(analyzeBrief('کافه با قهوه و رنگ قهوه‌ای و سبک ساده'),{category:'coffee',palette:'earth',style:'minimal',matched:true});
  assert.equal(analyzeBrief('هوش مصنوعي و ربات، آبی و جسور').category,'tech');
  assert.equal(analyzeBrief('هوش مصنوعي و ربات، آبی و جسور').style,'bold');
  assert.equal(analyzeBrief('A green plant shop, organic').palette,'forest');
  assert.equal(analyzeBrief('A pink beauty salon').category,'beauty');
  assert.equal(analyzeBrief('chair repair').category,'abstract');
  assert.equal(analyzeBrief('گیاه بدون قرمز و رنگ سبز').palette,'forest');
  assert.equal(analyzeBrief('').category,'abstract');
});
test('288 distinct catalog compositions render safely and keep stable IDs',()=>{
  const variants=Object.keys(categories).flatMap(designVariants);
  assert.equal(variants.length,288);
  assert.equal(new Set(variants).size,288);
  const output=variants.map(variant=>logoSVG({name:'آزمون',variant}));
  assert.equal(new Set(output).size,288);
  assert.ok(variants.every(validVariant));
  assert.equal(maxVariant,291);
  for(const value of [-1,292,1.5,'4',null])assert.equal(validVariant(value),false);
  for(const palette of Object.keys(palettes))assert.ok(logoSVG({palette,variant:28}).includes(palettes[palette][0]));
  const saved={name:'<script>alert(1)</script>',style:'bold',palette:'earth',variant:42};
  assert.equal(logoSVG(saved),logoSVG(JSON.parse(JSON.stringify(saved))));
  assert.ok(!logoSVG(saved).includes('<script>'));
  assert.ok(!logoSVG(saved,true).includes('<rect width="512"'));
});
