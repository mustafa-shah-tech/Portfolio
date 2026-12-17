import test from 'node:test';
import assert from 'node:assert/strict';
import { projects } from '../src/data/projects.ts';

const bySlug=slug=>{const p=projects.find(p=>p.slug===slug);assert.ok(p,slug);return p;};
test('every curated case study retains substantive architecture, decision, limitations and contribution sections',()=>{
 for(const p of projects){
  for(const field of ['context','architecture','decision','limitations','contribution'])assert.ok(typeof p[field]==='string'&&p[field].trim().length>=20,p.slug+' '+field);
  assert.ok(p.stack.length>0&&p.features.length>0,p.slug);
 }
});
test('clinical and private-source case studies retain documented limitations',()=>{
 assert.match(bySlug('labtech-pro').limitations,/not been independently executed/);
 assert.match(bySlug('medlab-ai').limitations,/professional review/);
 assert.match(bySlug('medlab-ai').limitations,/not been independently verified/);
 assert.match(bySlug('labref').limitations,/not diagnosis or clinical interpretation/);
 assert.match(bySlug('savemedia').limitations,/do not make media retrieval available offline/);
 for(const slug of ['labtech-pro','medlab-ai','savemedia'])assert.equal(bySlug(slug).sourceAvailable,false);
});
test('commercial and networking descriptions distinguish dependencies from verified outcomes',()=>{
 assert.match(bySlug('lovcus').limitations,/live transactions have not been independently verified/);
 assert.match(bySlug('alfaisal-perfumes').limitations,/rather than a cart or online checkout/);
 assert.match(bySlug('landrop').limitations,/trusted local networks/);
 assert.match(bySlug('bazup-media').limitations,/does not provide an independent submission backend/);
 assert.match(bySlug('madrasa-madinatul-ilm').limitations,/24 hours/);
});
test('existing demos are illustrative and not represented as live user records or business outcomes',()=>{
 assert.match(bySlug('khaata').limitations,/sample entries, not live account records/);
 assert.match(bySlug('devtoolbox').limitations,/not the entire tool directory/);
 assert.match(bySlug('student-finance-and-scholarship').limitations,/not loan offers/);
 assert.match(bySlug('my-demos').limitations,/not verified operating businesses/);
 assert.deepEqual(projects.filter(p=>p.demo).map(p=>p.demo).sort(),['ledger','repayment','toolbox']);
});
test('platform requirements and portfolio deployment evidence remain explicit',()=>{
 assert.match(bySlug('pixel-inspector-pro').limitations,/Windows 10 or 11/);
 assert.match(bySlug('pixel-inspector-pro').limitations,/iPhone support is planned, not available/);
 assert.match(bySlug('chess-mini').architecture,/Web Worker/);
 assert.match(bySlug('chess-mini').limitations,/not been independently verified/);
 assert.match(bySlug('portfolio').architecture,/GitHub Pages and Cloudflare Workers/);
 assert.match(bySlug('portfolio').limitations,/owner acceptance is pending/);
});
