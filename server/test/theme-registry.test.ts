import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { BASE_TOKENS, DEFAULT_THEME, THEME_DEFINITIONS, THEME_IDS, resolveTheme, themeStyles, themeVariables, previewStyle, validTheme, themeBootstrapScript } from '../src/theme-registry.js';
test('theme registry is the single source of ids and assets',()=>{
 assert.equal(new Set(THEME_IDS).size,THEME_IDS.length);
 assert.equal(resolveTheme('unknown').id,DEFAULT_THEME);
 assert.equal(validTheme('__proto__'),false);
 for(const t of THEME_DEFINITIONS){
  assert.match(t.id,/^[a-z][a-z0-9-]*$/);
  assert.ok(validTheme(t.id));
  for(const [slot,asset] of Object.entries(t.assets)){
   assert.match(asset,/^\/[a-zA-Z0-9/_\-.]+$/);
   assert.ok(existsSync(join(process.cwd(),'public',asset.slice(1))),slot+': '+asset);
  }
  assert.ok(themeStyles().includes('html[data-site-theme="'+t.id+'"]'));
  assert.ok(themeBootstrapScript().includes('"'+t.id+'"'));
  assert.equal(previewStyle(t.id)['--sample-primary'],resolveTheme(t.id).primary);
 }
});
test('new theme inherits omitted tokens without modifying shared UI',()=>{
 const next={id:'spring',name:'Spring',description:'Test',layout:'illustrated' as const,tokens:{primary:'#345c40'},assets:{}};
 const definitions=[...THEME_DEFINITIONS,next];
 const resolved=resolveTheme('spring',definitions);
 assert.equal(resolved.primary,'#345c40');
 assert.equal(resolved.tokens.ink,BASE_TOKENS.ink);
 assert.equal(resolved.tokens['theme-sidebar-background'],BASE_TOKENS['theme-sidebar-background']);
 assert.equal(resolved.banner,undefined);
 const vars=themeVariables('spring',definitions);
 assert.equal(vars['--theme-sidebar-display'],'none');
 assert.equal(vars['--theme-study-default-display'],'block');
 assert.equal(vars['--theme-loading-default-display'],'block');
 assert.equal(vars['--theme-hero-art'],'none');
 assert.ok(themeStyles(definitions).includes('html[data-site-theme="spring"]'));
 assert.ok(themeBootstrapScript(definitions).includes('"spring":"illustrated"'));
 assert.ok(previewStyle('spring',definitions)['--sample-sidebar-bg'].includes('#345c40'));
 assert.ok(!previewStyle('spring',definitions)['--sample-sidebar-bg'].includes('var('));
 assert.equal(themeVariables('basic')['--theme-sidebar-display'],'none');
 assert.equal(themeVariables('christmas')['--theme-sidebar-display'],'block');
 assert.equal(themeVariables('halloween')['--theme-loading-display'],'block');
});
test('shared components and stylesheet do not branch on seasonal ids',()=>{
 for(const path of ['components/theme-decoration.jsx','components/theme-particles.jsx','components/themed-loading.jsx','components/auth-layout.jsx','app/page.jsx','app/teacher/settings/page.jsx','app/teacher/teacher-provider.jsx','components/review.jsx','app/layout.jsx','app/site-themes.css']){
  const source=readFileSync(path,'utf8');
  assert.doesNotMatch(source,/\b(?:christmas|halloween)\b/i,path);
 }
});

test('optional falling particles inherit safely and use bounded local assets',()=>{
 for(const t of THEME_DEFINITIONS){
  const vars=themeVariables(t.id);
  if(!t.particles){
   assert.equal(vars['--theme-particle-display'],'none');
   assert.equal(vars['--theme-particle-art'],'none');
   continue;
  }
  const p=t.particles;
  assert.match(p.asset,/^\/[a-zA-Z0-9/_\-.]+$/);
  assert.ok(existsSync(join(process.cwd(),'public',p.asset.slice(1))));
  assert.ok(p.tileWidth>=120&&p.tileHeight>=120);
  assert.ok(p.durationSeconds>=12);
  assert.ok(p.opacity>=0&&p.opacity<=.65);
  assert.equal(vars['--theme-particle-display'],'block');
  assert.equal(vars['--theme-particle-duration'],p.durationSeconds+'s');
 }
 assert.equal(themeVariables('unknown')['--theme-particle-display'],'none');
});
