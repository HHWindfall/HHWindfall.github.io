import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalize, matchAnswer } from '../src/matcher.js';

const board = [
  { answer: 'Football', share: 45, accept: ['fb'] },
  { answer: 'Field hockey', share: 10, accept: ['hockey'] },
  { answer: 'Lessons & Carols', share: 12, accept: [] },
  { answer: 'The Tandy', share: 30, accept: ['tandy dining and wellness center'] },
  { answer: 'Algebra I', share: 15, accept: ['algebra'] },
  { answer: 'Algebra II', share: 30, accept: [] },
  { answer: 'Chess Club', share: 15, accept: [] },
  { answer: 'Hoodies', share: 30, accept: [] },
];
const name = (typed) => matchAnswer(typed, board)?.answer ?? null;

test('ignores case, punctuation and extra spaces', () => {
  assert.equal(name('  FOOTBALL!! '), 'Football');
  assert.equal(name('field-hockey'), 'Field hockey');
});
test('ignores a leading "the" on either side', () => {
  assert.equal(name('tandy'), 'The Tandy');
  assert.equal(name('the football'), 'Football');
});
test('treats & and "and" alike', () => {
  assert.equal(name('lessons and carols'), 'Lessons & Carols');
});
test('accepts listed spellings', () => {
  assert.equal(name('FB'), 'Football');
  assert.equal(name('hockey'), 'Field hockey');
});
test('forgives misspellings, more of them in longer answers', () => {
  assert.equal(name('footbal'), 'Football');
  assert.equal(name('fotball'), 'Football');
  assert.equal(name('feild hockey'), 'Field hockey'); // swapped letters
  assert.equal(name('feild hocky'), 'Field hockey');
  assert.equal(name('lesons and carrols'), 'Lessons & Carols');
  assert.equal(name('tandi'), 'The Tandy');
  assert.equal(name('algbra 2'), 'Algebra II');
});
test('ignores missing or extra spaces', () => {
  assert.equal(name('fieldhockey'), 'Field hockey');
  assert.equal(name('foot ball'), 'Football');
});
test('accepts most of an answer with a word left off', () => {
  const b = [
    { answer: 'Walter Arts Center', share: 20, accept: [] },
    { answer: 'Science Center', share: 20, accept: [] },
  ];
  assert.equal(matchAnswer('walter arts', b).answer, 'Walter Arts Center');
  assert.equal(matchAnswer('center', b), null); // could be either
});
test('does not forgive typos in very short answers, or stretch to a different word', () => {
  assert.equal(name('fc'), null);
  assert.equal(name('baseball'), null);
  assert.equal(name('basketball'), null);
  assert.equal(name('ice hockey'), null);
});
test('roman and arabic numerals match, and digits are never fuzzy', () => {
  assert.equal(name('algebra 2'), 'Algebra II');
  assert.equal(name('algebra 1'), 'Algebra I');
  assert.equal(name('algebra 3'), null);
  assert.equal(name('algebra'), 'Algebra I');
});
test('ignores plurals and a trailing "club"', () => {
  assert.equal(name('hoodie'), 'Hoodies');
  assert.equal(name('chess'), 'Chess Club');
  assert.equal(name('chess clubs'), 'Chess Club');
});
test('blank and whitespace never match', () => {
  assert.equal(name(''), null);
  assert.equal(name('    '), null);
  assert.equal(name('the'), null);
  assert.equal(matchAnswer(undefined, board), null);
});
test('exact beats fuzzy, and an ambiguous fuzzy match is no match', () => {
  const b = [
    { answer: 'Painting', share: 20, accept: [] },
    { answer: 'Pointing', share: 5, accept: [] },
  ];
  assert.equal(matchAnswer('pointing', b).answer, 'Pointing');
  assert.equal(matchAnswer('pinting', b), null);
  assert.equal(matchAnswer('paintin', b).answer, 'Painting');
});
test('normalize strips accents', () => {
  assert.equal(normalize('Café'), 'cafe');
});

test('accepts close abbreviations, but never over a real spelling or when two answers fit', () => {
  const board = [
    { answer: 'Chemistry', share: 30 }, { answer: 'Biology', share: 35 },
    { answer: 'Statistics', share: 5 }, { answer: 'Learning Support Specialist', share: 6 },
    { answer: 'Physics', share: 20 }, { answer: 'Physical Education', share: 4 },
    { answer: 'Engineering Club', share: 7 }, { answer: 'Art', share: 9 },
  ];
  const says = (t) => matchAnswer(t, board)?.answer ?? null;
  assert.equal(says('chem'), 'Chemistry');
  assert.equal(says('bio'), 'Biology');
  assert.equal(says('stats'), 'Statistics');
  assert.equal(says('lss'), 'Learning Support Specialist');
  assert.equal(says('learning supp spec'), 'Learning Support Specialist');
  assert.equal(says('eng club'), 'Engineering Club');
  assert.equal(says('phys ed'), 'Physical Education');
  assert.equal(says('phys'), 'Physics');   // one word can only shorten the one-word answer
  assert.equal(says('ch'), null);          // two letters is not enough
  assert.equal(says('c'), null);
  assert.equal(says('cat'), null);
  assert.equal(says('artichoke'), null);   // longer than the answer is not an abbreviation
  const twins = [{ answer: 'Calculus AB', share: 5 }, { answer: 'Calculus BC', share: 4 }, { answer: 'Calculus', share: 9 }];
  assert.equal(matchAnswer('calc', twins).answer, 'Calculus');
  assert.equal(matchAnswer('calc bc', twins).answer, 'Calculus BC');
  const tie = [{ answer: 'Computer Science', share: 5 }, { answer: 'Computer Systems', share: 4 }];
  assert.equal(matchAnswer('comp s', tie), null);
  assert.equal(matchAnswer('cs', tie), null);
});
