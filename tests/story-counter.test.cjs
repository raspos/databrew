'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const script = fs.readFileSync('detail.js', 'utf8').replaceAll('\r','').split('(function () {\n  var reduce')[0];
function scripts(urls) {
  const currentScript = {src: 'https://databrew.co.kr/detail.js?v=1'};
  const list = [currentScript, ...urls.map(src => ({src}))];
  const appended = [];
  const document = {currentScript, scripts:list, createElement:()=>({}),
    head:{appendChild(el) { appended.push(el.src); list.push(el); }}};
  for(let i=0;i<2;i++) vm.runInNewContext(script,{URL,document});
  return appended;
}
test('only queue the hub counter once, even when the page has two detail loaders',()=>{
  assert.deepEqual(scripts(['', 'https://databrew.co.kr/databrew-analytics.js']), ['https://databrew.co.kr/analytics.js']);
});
test('keep an explicit analytics loader on the same origin without a second hit',()=>{
  for(const v of ['', '?v=1', '#fragment'])assert.deepEqual(scripts(['https://databrew.co.kr/analytics.js'+v]), []);
  assert.deepEqual(scripts(['https://other.invalid/analytics.js']), ['https://databrew.co.kr/analytics.js']);
});
