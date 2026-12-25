import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {outline} from '../ui/team.js';
const native=fs.readFileSync('macos/Daybreak.m','utf8');
const ui=fs.readFileSync('ui/app.js','utf8');
test('Claude plans and reviews, Grok and Muse work concurrently, Codex builds',()=>{
  assert.deepEqual(outline.map(([seat,,deps])=>[seat,deps]),[[0,[]],[1,[0]],[2,[0]],[3,[0,1,2]],[0,[0,1,2,3]]]);
});
test('bridge contract keeps folder binding and provider usage fields',()=>{
  assert.match(native,/@"--output-format",@"json"/);
  assert.match(native,/@"exec",@"--json"/);
  assert.match(native,/@"turn.completed"/);
  assert.match(ui,/binding: available\[n\]\?\.binding/);
  assert.match(ui,/r\.usage \?\? null/);
});
