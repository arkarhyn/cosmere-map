import test from 'node:test';
import assert from 'node:assert/strict';
import { match, sound, distance } from '../matcher.js';
const cards = [{ id: 'a', found: false, keys: [{ w: 3, any: ['Marrowmere'] }, { w: 2, any: ['drinks light', 'lamp'] }, { w: 1, any: ['king'] }] }, { id: 'b', found: true, keys: [{ w: 3, any: ['Tolvastar', 'the grey pilgrim'] }, { w: 2, any: ['bargain'] }, { w: 1, any: ['king'] }] }];
const ids = s => match(cards, s).map(m => m.id);
test('names survive speech to text', () => { for (const s of ['marrow mere', 'marromeer did it', 'marow mear', 'Marrowmere']) assert.deepEqual(ids(s), ['a'], s); for (const s of ['toll vaster', 'tolvistar', 'gray pilgrim']) assert.deepEqual(ids(s), ['b'], s); });
test('ideas without the name', () => { assert.deepEqual(ids('the king has a lamp'), ['a']); assert.deepEqual(ids('the king makes a bargain'), ['b']); });
test('weak or unrelated input matches nothing', () => { for (const s of ['the king', '', '???', 'I like pizza', 'tomorrow', 'the and of']) assert.deepEqual(ids(s), [], s); });
test('helpers', () => { assert.equal(distance('kitten', 'sitting'), 3); assert.equal(sound('phase'), sound('fase')); });
