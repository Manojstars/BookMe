'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Core = require('../core.js');

const ENTRY = {
  id: 'e1', date: '2026-12-16T07:30:00.000Z',
  text: 'um I walked before sunrise today. The street was quiet and the tea stall was just opening. I thought about how many mornings I have forgotten',
  mood: 'Calm', tags: ['morning']
};

test('transformer never invents: every content word comes from the entry', () => {
  for (const style of Core.STYLES) {
    const out = Core.transformEntry(ENTRY, style.id);
    assert.ok(out.includes('walked before sunrise'), style.id);
    assert.ok(out.includes('tea stall'), style.id);
    assert.ok(!/\bum\b/i.test(out), style.id + ' drops fillers');
  }
});

test('puranic style numbers verses and frames the date', () => {
  const out = Core.transformEntry(ENTRY, 'puranic');
  assert.match(out, /Thus is recorded the day of 16 December 2026/);
  assert.match(out, /॥ 1 ॥/);
  assert.match(out, /॥ 3 ॥/);
});

test('diary style keeps it plain and dated', () => {
  const out = Core.transformEntry(ENTRY, 'diary');
  assert.ok(out.startsWith('16 December 2026'));
});

test('buildChapter sorts entries and carries ids', () => {
  const older = { ...ENTRY, id: 'e0', date: '2026-12-14T07:30:00.000Z', text: 'Amma called in the morning.' };
  const chapter = Core.buildChapter([ENTRY, older], 'memoir', 'Manu');
  assert.deepStrictEqual(chapter.entryIds, ['e0', 'e1']);
  assert.match(chapter.title, /14 December 2026 – 16 December 2026/);
  assert.match(chapter.subtitle, /Modern Memoir · Manu/);
  assert.ok(chapter.body.indexOf('Amma') < chapter.body.indexOf('sunrise'));
});

test('streak counts consecutive days and survives before today\u2019s entry', () => {
  const entries = [
    { date: '2026-12-14T10:00:00' }, { date: '2026-12-15T10:00:00' }
  ];
  assert.strictEqual(Core.streak(entries, new Date('2026-12-16T09:00:00')), 2);
  entries.push({ date: '2026-12-16T08:00:00' });
  assert.strictEqual(Core.streak(entries, new Date('2026-12-16T09:00:00')), 3);
  assert.strictEqual(Core.streak([], new Date('2026-12-16T09:00:00')), 0);
});

test('prompts exist in en, hi, ta and rotate by day', () => {
  for (const p of Core.PROMPTS) {
    assert.ok(p.en && p.hi && p.ta);
  }
  const a = Core.promptForDate(new Date('2026-12-16'), 'hi-IN');
  assert.ok(/[\u0900-\u097F]/.test(a), 'Hindi prompt is Devanagari');
  const b = Core.promptForDate(new Date('2026-12-16'), 'ta-IN');
  assert.ok(/[\u0B80-\u0BFF]/.test(b), 'Tamil prompt is Tamil script');
});

test('sync payload excludes on-device config (client id, endpoint)', () => {
  const state = Core.emptyState();
  state.settings.driveClientId = 'should-not-sync';
  state.settings.whisperEndpoint = 'https://example.invalid/transcribe';
  const payload = Core.syncPayload(state);
  const text = JSON.stringify(payload);
  assert.ok(!text.includes('should-not-sync'));
  assert.ok(!text.includes('example.invalid'));
});

test('syncDecision is last-write-wins', () => {
  const local = { ...Core.emptyState(), updatedAt: '2026-12-16T10:00:00Z' };
  assert.strictEqual(Core.syncDecision(local, null), 'push');
  assert.strictEqual(Core.syncDecision(local,
    { entries: [], chapters: [], updatedAt: '2026-12-16T11:00:00Z' }), 'pull');
  assert.strictEqual(Core.syncDecision(local,
    { entries: [], chapters: [], updatedAt: '2026-12-16T09:00:00Z' }), 'push');
  assert.strictEqual(Core.syncDecision(local,
    { entries: [], chapters: [], updatedAt: '2026-12-16T10:00:00Z' }), 'same');
  assert.strictEqual(Core.syncDecision(local, { garbage: true }), 'push');
});

test('applyRemote keeps local config, takes remote book data', () => {
  const state = Core.emptyState();
  state.settings.driveClientId = 'keep-me';
  const next = Core.applyRemote(state, {
    profile: { name: 'Manu', bookTitle: 'My Days' },
    settings: { lang: 'ta-IN', style: 'puranic', theme: 'dark' },
    entries: [ENTRY], chapters: [], updatedAt: '2026-12-16T12:00:00Z'
  });
  assert.strictEqual(next.settings.driveClientId, 'keep-me');
  assert.strictEqual(next.settings.lang, 'ta-IN');
  assert.strictEqual(next.entries.length, 1);
  assert.strictEqual(next.profile.bookTitle, 'My Days');
});

test('book exports contain only approved chapters and escape HTML', () => {
  const state = Core.emptyState();
  state.profile = { name: 'Manu <script>', bookTitle: 'My <Book>' };
  state.chapters = [
    { id: 'c1', title: 'Chapter One', subtitle: 'Memoir', body: 'First para.\n\nSecond para.', approved: true },
    { id: 'c2', title: 'Secret Draft', subtitle: '', body: 'Not approved.', approved: false }
  ];
  const md = Core.bookMarkdown(state);
  assert.ok(md.includes('# My <Book>'));
  assert.ok(md.includes('Chapter One'));
  assert.ok(!md.includes('Secret Draft'));
  const html = Core.bookHtml(state);
  assert.ok(html.includes('My &lt;Book&gt;'));
  assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('Secret Draft'));
});

test('chapter markdown is human-readable for Drive', () => {
  const md = Core.chapterMarkdown(
    { title: 'Chapter — 16 December 2026', subtitle: 'Puranic Epic · Manu', body: 'Text. ॥ 1 ॥' },
    'My Days', 'Manu');
  assert.match(md, /^# Chapter — 16 December 2026/);
  assert.match(md, /From \*My Days\* by Manu/);
});
