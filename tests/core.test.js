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

/* ---- v0.2: modes, classification, gaps, migration ---- */

test('journal mode is dated first-person regardless of style', () => {
  const out = Core.transformEntry(ENTRY, 'puranic', { mode: 'journal' });
  assert.ok(out.startsWith('16 December 2026'));
  assert.ok(out.includes('I walked before sunrise'));
  assert.ok(!out.includes('॥'));
});

test('story mode third person swaps pronouns, invents nothing', () => {
  const entry = { ...ENTRY, text: 'I walked with my friend and I was happy. My mother called me.' };
  const out = Core.transformEntry(entry, 'memoir', { mode: 'story', person: 'third', pronoun: 'he' });
  assert.ok(out.includes('He walked with his friend and He was happy') || out.includes('He walked with his friend'));
  assert.ok(out.includes('his mother called him'));
  assert.ok(!/\bI\b/.test(out));
  const first = Core.transformEntry(entry, 'memoir', { mode: 'story', person: 'first' });
  assert.ok(first.includes('I walked'));
});

test('buildChapter carries mode and person', () => {
  const ch = Core.buildChapter([ENTRY], 'memoir', 'Manu', { mode: 'journal' });
  assert.strictEqual(ch.mode, 'journal');
  assert.match(ch.subtitle, /Journal · Modern Memoir · Manu/);
});

test('classification fills era/people/places/themes/emotion from words', () => {
  const e = Core.withClassification({
    id: 'x', date: '2026-12-16T00:00:00Z',
    text: 'In my school days in Chennai, Amma packed my lunch and I was happy. My friend Ravi shared his tiffin in 1998.',
    mood: '', tags: []
  });
  assert.strictEqual(e.era, 'School days');
  assert.ok(e.people.includes('Amma'));
  assert.ok(e.people.includes('Ravi'));
  assert.ok(e.places.includes('Chennai'));
  assert.ok(e.themes.includes('family'));
  assert.strictEqual(e.emotion, 'Joyful');
  assert.strictEqual(e.eventYear, 1998);
});

test('manual classification fields win over heuristics', () => {
  const e = Core.withClassification({
    id: 'x', date: '2026-12-16T00:00:00Z', text: 'Amma called from Chennai.',
    era: 'Today', people: ['Appa'], places: [], themes: [], mood: '', tags: []
  });
  assert.strictEqual(e.era, 'Today');
  assert.deepStrictEqual(e.people, ['Appa']);
});

test('findGaps finds missing eras, single-mention people, open threads', () => {
  const entries = [
    Core.withClassification({ id: 'a', date: '2026-12-14T00:00:00Z', mood: '', tags: [],
      text: 'I promised Amma I will visit next month and stay a full weekend at home in Chennai with everyone there.' }),
    Core.withClassification({ id: 'b', date: '2026-12-15T00:00:00Z', mood: 'Calm', tags: [],
      text: 'Ravi and I discussed the new job in Bengaluru for a long time over coffee and decided many things together that evening.' })
  ];
  const gaps = Core.findGaps(entries);
  assert.ok(gaps.some(g => g.kind === 'era' && g.era === 'Childhood'));
  assert.ok(gaps.some(g => g.kind === 'person' && /Ravi/.test(g.question)));
  assert.ok(gaps.some(g => g.kind === 'thread' && g.entryId === 'a'));
});

test('nextQuestion works from zero entries via starter bank, skips answered', () => {
  const q1 = Core.nextQuestion([], []);
  assert.strictEqual(q1.kind, 'starter');
  assert.strictEqual(q1.era, 'Childhood');
  const q2 = Core.nextQuestion([], [q1.id]);
  assert.notStrictEqual(q2.id, q1.id);
  assert.ok(Core.questionsRemaining([], []) >= Core.INTERVIEW.length);
});

test('v0.1 data migrates: fields added, originals untouched, idempotent', () => {
  const v01 = {
    version: 1,
    profile: { name: 'Manu', bookTitle: 'My Days' },
    settings: { theme: 'dark', lang: 'ta-IN', style: 'puranic', driveClientId: 'keep', whisperEndpoint: '' },
    entries: [ENTRY],
    chapters: [{ id: 'c1', title: 'Chapter', body: 'Text.', approved: true }],
    updatedAt: '2026-12-16T10:00:00Z'
  };
  const m = Core.migrateState(v01);
  assert.strictEqual(m.version, 2);
  assert.strictEqual(m.entries[0].text, ENTRY.text);
  assert.ok(Array.isArray(m.entries[0].people));
  assert.strictEqual(m.entries[0].source, 'tell');
  assert.strictEqual(m.chapters[0].mode, 'story');
  assert.strictEqual(m.settings.mode, 'story');
  assert.strictEqual(m.settings.driveClientId, 'keep');
  assert.strictEqual(m.profile.person, 'first');
  assert.deepStrictEqual(Core.migrateState(m).entries, m.entries);
});

test('sync payload carries classification + mode, still excludes config', () => {
  const state = Core.migrateState({ entries: [ENTRY], chapters: [],
    settings: { driveClientId: 'no-sync', whisperEndpoint: 'https://x.invalid' } });
  const payload = Core.syncPayload(state);
  assert.strictEqual(payload.version, 2);
  assert.strictEqual(payload.settings.mode, 'story');
  assert.ok('era' in payload.entries[0] && 'people' in payload.entries[0]);
  assert.ok(!JSON.stringify(payload).includes('no-sync'));
  assert.ok(!JSON.stringify(payload).includes('x.invalid'));
});

test('applyRemote migrates a v0.1 Drive payload', () => {
  const state = Core.emptyState();
  state.settings.driveClientId = 'keep-me';
  const next = Core.applyRemote(state, {
    version: 1, profile: { name: 'Manu', bookTitle: 'My Days' },
    settings: { lang: 'hi-IN', style: 'diary', theme: 'light' },
    entries: [ENTRY], chapters: [], updatedAt: '2026-12-16T12:00:00Z'
  });
  assert.strictEqual(next.settings.driveClientId, 'keep-me');
  assert.ok(Array.isArray(next.entries[0].themes));
  assert.strictEqual(next.settings.mode, 'story');
});

/* ---- Speak → book: auto-chapter on save ---- */

test('addStory saves the entry and writes it into the book in one step', () => {
  const state = Core.emptyState();
  state.profile = { name: 'Manu', bookTitle: 'My Days' };
  const result = Core.addStory(state,
    'um I walked before sunrise today. The tea stall was just opening and I felt calm',
    { id: 's1', date: '2026-12-16T07:30:00.000Z' });
  assert.strictEqual(state.entries.length, 1);
  assert.strictEqual(state.chapters.length, 1);
  assert.strictEqual(result.chapter.approved, true);
  assert.deepStrictEqual(result.chapter.entryIds, ['s1']);
  assert.ok(result.chapter.body.includes('walked before sunrise'));
  assert.ok(result.chapter.body.includes('tea stall'));
  assert.ok(!/\bum\b/i.test(result.chapter.body), 'fillers dropped');
  assert.match(result.chapter.subtitle, /16 December 2026 · Manu/);
  assert.strictEqual(result.entry.text.startsWith('um I walked'), true, 'original kept exact');
});

test('addStory refuses empty stories', () => {
  const state = Core.emptyState();
  assert.strictEqual(Core.addStory(state, '   '), null);
  assert.strictEqual(state.entries.length, 0);
  assert.strictEqual(state.chapters.length, 0);
});

test('chapter title comes from the story itself', () => {
  assert.strictEqual(
    Core.chapterTitle('Amma called in the morning and we spoke for a long time.'),
    'Amma called in the morning and we…');
  assert.strictEqual(Core.chapterTitle('A short day.'), 'A short day');
  assert.strictEqual(Core.chapterTitle(''), 'Untitled story');
});

test('old entries enter the book on migration; samples do not; idempotent', () => {
  const old = {
    version: 1,
    profile: { name: 'Manu', bookTitle: 'My Days' },
    settings: { theme: 'auto', lang: 'en-IN', style: 'memoir' },
    entries: [
      ENTRY,
      { ...ENTRY, id: 'sample1', sample: true, text: 'A sample story that is not mine.' }
    ],
    chapters: [],
    updatedAt: '2026-12-16T10:00:00Z'
  };
  const m = Core.migrateState(old);
  assert.strictEqual(m.chapters.length, 1, 'only the real entry becomes a chapter');
  assert.deepStrictEqual(m.chapters[0].entryIds, ['e1']);
  assert.strictEqual(m.chapters[0].approved, true);
  const again = Core.migrateState(m);
  assert.strictEqual(again.chapters.length, 1, 'no duplicates on re-migration');
});

test('a deleted chapter stays deleted — ensureBook never re-adds it', () => {
  const state = Core.emptyState();
  const { chapter } = Core.addStory(state, 'I went to Chennai with Amma.', { id: 's9' });
  chapter.approved = false; /* user deleted it; kept in data as tombstone */
  assert.strictEqual(Core.ensureBook(state), 0);
  assert.strictEqual(state.chapters.length, 1);
  assert.strictEqual(state.chapters[0].approved, false);
  const m = Core.migrateState(JSON.parse(JSON.stringify(state)));
  assert.strictEqual(m.chapters.filter(c => c.approved).length, 0);
});
