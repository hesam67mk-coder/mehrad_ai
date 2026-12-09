import test from 'node:test';
import assert from 'node:assert/strict';
import {categories,analyzeBrief,designVariants,validVariant,maxVariant,categoryForVariant} from './logo-catalog.js';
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
  assert.equal(analyzeBrief('لوگوی آرایش با رنگ قهوه‌ای').category,'beauty');
  assert.equal(analyzeBrief('بدون هوش مصنوعی، یک کافه سبز').category,'coffee');
  assert.equal(analyzeBrief('a gaming brand without color blue, pink and bold').palette,'rose');
  assert.equal(analyzeBrief('بدون رنگ قرمز؛ گل با رنگ سبز').palette,'forest');
  assert.equal(analyzeBrief('آموزش بدون نماد کتاب').category,'education');
  assert.equal(analyzeBrief('برند تازه','pets').palette,'earth');
  assert.equal(analyzeBrief('برند آبی','pets').palette,'ocean');
  for(const [description,category] of [['کلینیک پزشکی','health'],['دندان پزشکی','dental'],['بازی و گیم','gaming'],['عکاسی دوربین','photography'],['ماشین و خودرو','automotive'],['گربه و سگ','pets'],['طلافروشی جواهر','jewelry'],['بانک مالی','finance'],['وکیل حقوقی','legal'],['نقاشی و سفال','crafts'],['قلم نویسنده','books'],['سیاره و موشک','space']])assert.equal(analyzeBrief(description).category,category);
});
test('1152 distinct catalog compositions render safely and keep stable IDs',()=>{
  const variants=Object.keys(categories).flatMap(designVariants);
  assert.equal(variants.length,1152);
  assert.equal(new Set(variants).size,1152);
  const output=variants.map(variant=>logoSVG({name:'آزمون',variant}));
  assert.equal(new Set(output).size,1152);
  assert.ok(variants.every(validVariant));
  assert.equal(maxVariant,1155);
  for(const [key,category] of Object.entries(categories)){
    assert.equal(designVariants(key).length,48);
    for(const variant of designVariants(key))assert.equal(categoryForVariant(variant),category);
  }
  assert.equal(designVariants('coffee')[0],28);
  assert.equal(categoryForVariant(291),categories.fashion);
  assert.equal(categoryForVariant(0),null);
  assert.equal(categoryForVariant(1156),null);
  for(const value of [-1,1156,1.5,'4',null])assert.equal(validVariant(value),false);
  for(const palette of Object.keys(palettes))assert.ok(logoSVG({palette,variant:28}).includes(palettes[palette][0]));
  const saved={name:'<script>alert(1)</script>',style:'bold',palette:'earth',variant:42};
  assert.equal(logoSVG(saved),logoSVG(JSON.parse(JSON.stringify(saved))));
  assert.ok(!logoSVG(saved).includes('<script>'));
  assert.ok(!logoSVG(saved,true).includes('<rect width="512"'));
});
