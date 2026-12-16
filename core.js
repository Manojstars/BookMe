/* Read Me core — pure logic, no DOM. Testable in Node (tests/core.test.js).
   Internal names (BookMeCore, bookme-data.json) stay for backward
   compatibility with v0.1 data; display name is Read Me. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BookMeCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var STYLES = [
    { id: 'memoir', name: 'Modern Memoir', blurb: 'Clean first-person prose, close to your own voice.' },
    { id: 'puranic', name: 'Puranic Epic', blurb: 'Verse-numbered record in the manner of an old chronicle.' },
    { id: 'chronicle', name: 'Royal Chronicle', blurb: 'Formal court-record framing, dated and dignified.' },
    { id: 'parable', name: 'Wisdom Parable', blurb: 'Short reflective passages, one teaching per page-turn.' },
    { id: 'diary', name: 'Simple Diary', blurb: 'Plain dated entries, lightly tidied. Nothing added.' }
  ];

  var LANGS = [
    { id: 'en-IN', name: 'English (India)' },
    { id: 'hi-IN', name: 'Hindi' },
    { id: 'ta-IN', name: 'Tamil' }
  ];

  /* The two deliverables. Same facts, user chooses. */
  var MODES = [
    { id: 'journal', name: 'Journal', blurb: 'Dated, first person, your own words lightly polished.' },
    { id: 'story', name: 'Story', blurb: 'Your life as narrative, in your chosen style and voice.' }
  ];

  var ERAS = ['Childhood', 'School days', 'College', 'First job', 'Career',
    'Marriage & family', 'Parenthood', 'Later years', 'Today'];

  /* Starter life-interview bank for the Book Me section: childhood → today.
     Used when there are no entries yet, and after gap questions run out. */
  var INTERVIEW = [
    { id: 'start-birth', era: 'Childhood', q: 'Where were you born, and what is the earliest scene you can still see clearly?' },
    { id: 'start-home', era: 'Childhood', q: 'Describe the home you grew up in. Who lived there, and what did an ordinary evening sound like?' },
    { id: 'start-parents', era: 'Childhood', q: 'Tell me about your mother and father when you were small. What work did they do, and what did they hope for you?' },
    { id: 'start-school', era: 'School days', q: 'Which school did you go to? Who was the teacher or friend from those years you still think about?' },
    { id: 'start-childhood-joy', era: 'Childhood', q: 'What made you happiest as a child? Tell one full memory of it.' },
    { id: 'start-childhood-hard', era: 'Childhood', q: 'What was hard in your childhood? How did your family get through it?' },
    { id: 'start-college', era: 'College', q: 'What did you study after school, and how did you choose it? Who influenced that choice?' },
    { id: 'start-first-job', era: 'First job', q: 'Tell the story of your first job — how you got it, your first day, and your first salary.' },
    { id: 'start-turning', era: 'Career', q: 'What is the biggest turning point of your working life so far? What changed after it?' },
    { id: 'start-love', era: 'Marriage & family', q: 'How did you meet the person you married or loved most? Tell it from the first meeting.' },
    { id: 'start-family', era: 'Marriage & family', q: 'What does family mean in your life today? Who are the people at the centre of it?' },
    { id: 'start-loss', era: 'Later years', q: 'Who have you lost that you still carry with you? What do you want remembered about them?' },
    { id: 'start-lesson', era: 'Today', q: 'What is the hardest lesson life has taught you, and the day you learned it?' },
    { id: 'start-today', era: 'Today', q: 'If your book ended today, what would you want the last page to say about you?' }
  ];

  /* Daily biographer prompts. en/hi/ta for every prompt. */
  var PROMPTS = [
    { en: 'What happened today that you want to remember a year from now?',
      hi: 'आज ऐसा क्या हुआ जिसे आप एक साल बाद भी याद रखना चाहेंगे?',
      ta: 'இன்று நடந்ததில், ஒரு வருடம் கழித்தும் நினைவில் வைக்க விரும்புவது என்ன?' },
    { en: 'Who did you meet or speak with today, and what stayed with you?',
      hi: 'आज आप किससे मिले या बात की, और क्या बात मन में रह गई?',
      ta: 'இன்று யாரைச் சந்தித்தீர்கள் அல்லது பேசினீர்கள், எது மனதில் நின்றது?' },
    { en: 'What was hard today? What did you do about it?',
      hi: 'आज क्या कठिन था? आपने उसके लिए क्या किया?',
      ta: 'இன்று என்ன கடினமாக இருந்தது? அதற்காக நீங்கள் என்ன செய்தீர்கள்?' },
    { en: 'Describe one small moment of joy from today, in detail.',
      hi: 'आज की एक छोटी-सी खुशी के पल को विस्तार से बताइए।',
      ta: 'இன்றைய ஒரு சிறிய மகிழ்ச்சித் தருணத்தை விரிவாக விவரிக்கவும்.' },
    { en: 'What did you learn today — about work, people, or yourself?',
      hi: 'आज आपने क्या सीखा — काम, लोगों या अपने बारे में?',
      ta: 'இன்று நீங்கள் என்ன கற்றுக்கொண்டீர்கள் — வேலை, மக்கள் அல்லது உங்களைப் பற்றி?' },
    { en: 'If today were a chapter in your book, what would its title be, and why?',
      hi: 'अगर आज आपकी किताब का एक अध्याय होता, तो उसका शीर्षक क्या होता और क्यों?',
      ta: 'இன்று உங்கள் புத்தகத்தின் ஒரு அத்தியாயமாக இருந்தால், அதன் தலைப்பு என்னவாக இருக்கும், ஏன்?' },
    { en: 'What are you grateful for tonight? Name the people, if any.',
      hi: 'आज रात आप किसके लिए आभारी हैं? हो सके तो लोगों के नाम लीजिए।',
      ta: 'இன்றிரவு நீங்கள் எதற்காக நன்றியுடன் இருக்கிறீர்கள்? முடிந்தால் பெயர்களைக் குறிப்பிடவும்.' },
    { en: 'Tell the story of one decision you made recently, from start to finish.',
      hi: 'हाल में लिए गए किसी एक फैसले की कहानी शुरू से अंत तक सुनाइए।',
      ta: 'சமீபத்தில் நீங்கள் எடுத்த ஒரு முடிவின் கதையைத் தொடக்கம் முதல் முடிவு வரை சொல்லவும்.' },
    { en: 'What does your home, street, or workplace look and sound like right now?',
      hi: 'इस समय आपका घर, गली या कार्यस्थल कैसा दिखता और सुनाई देता है?',
      ta: 'இப்போது உங்கள் வீடு, தெரு அல்லது பணியிடம் எப்படி இருக்கிறது, என்ன ஒலிகள் கேட்கின்றன?' },
    { en: 'What would you tell your younger self about this season of life?',
      hi: 'जीवन के इस दौर के बारे में आप अपने छोटे स्वयं से क्या कहेंगे?',
      ta: 'வாழ்க்கையின் இந்தக் காலகட்டத்தைப் பற்றி உங்கள் இளைய சுயத்திடம் என்ன சொல்வீர்கள்?' },
    { en: 'Describe a meal, a journey, or a conversation from today as if for a reader who was not there.',
      hi: 'आज के किसी भोजन, यात्रा या बातचीत का वर्णन ऐसे कीजिए जैसे पाठक वहाँ नहीं था।',
      ta: 'இன்றைய ஒரு உணவு, பயணம் அல்லது உரையாடலை, அங்கு இல்லாத வாசகருக்காக விவரிக்கவும்.' },
    { en: 'What is unfinished in your life right now, and what is the next small step?',
      hi: 'इस समय आपके जीवन में क्या अधूरा है, और अगला छोटा कदम क्या है?',
      ta: 'இப்போது உங்கள் வாழ்க்கையில் என்ன முடிவடையாமல் உள்ளது, அடுத்த சிறிய படி என்ன?' },
    { en: 'Who helped you recently? What exactly did they do?',
      hi: 'हाल में किसने आपकी मदद की? उन्होंने ठीक-ठीक क्या किया?',
      ta: 'சமீபத்தில் யார் உங்களுக்கு உதவினார்கள்? அவர்கள் சரியாக என்ன செய்தார்கள்?' },
    { en: 'What did your body tell you today — energy, pain, rest, hunger?',
      hi: 'आज आपके शरीर ने क्या कहा — ऊर्जा, दर्द, आराम, भूख?',
      ta: 'இன்று உங்கள் உடல் என்ன சொன்னது — ஆற்றல், வலி, ஓய்வு, பசி?' }
  ];

  function promptForDate(date, lang) {
    var d = date instanceof Date ? date : new Date(date);
    var start = Date.UTC(d.getFullYear(), 0, 0);
    var day = Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - start) / 86400000);
    var p = PROMPTS[day % PROMPTS.length];
    var key = (lang || 'en-IN').slice(0, 2);
    return p[key] || p.en;
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
  }

  function dayKey(iso) { return String(iso).slice(0, 10); }

  /* Consecutive-day streak ending today (or yesterday, so it survives until midnight). */
  function streak(entries, today) {
    var days = {};
    entries.forEach(function (e) { days[dayKey(e.date)] = true; });
    var cursor = new Date(today || new Date());
    cursor.setHours(0, 0, 0, 0);
    function key(d) {
      var m = String(d.getMonth() + 1).padStart(2, '0');
      var dd = String(d.getDate()).padStart(2, '0');
      return d.getFullYear() + '-' + m + '-' + dd;
    }
    if (!days[key(cursor)]) cursor.setDate(cursor.getDate() - 1);
    var count = 0;
    while (days[key(cursor)]) { count++; cursor.setDate(cursor.getDate() - 1); }
    return count;
  }

  /* ---- Faithful transformer ---------------------------------------------
     Rules: never invent events, people, feelings, or dialogue.
     Only: drop speech fillers, fix spacing/capitalisation, split into
     sentences/paragraphs, and add clearly structural framing lines
     (dates, "thus begins the record") that carry no facts.            */

  var FILLERS = /\b(um+|uh+|erm+|hmm+)\b[,\s]*/gi;

  function cleanSentence(s) {
    var t = s.replace(FILLERS, ' ').replace(/\s+/g, ' ').trim();
    t = t.replace(/\s+([,.!?;:])/g, '$1');
    if (!t) return '';
    t = t.charAt(0).toUpperCase() + t.slice(1);
    if (!/[.!?।]$/.test(t)) t += '.';
    return t;
  }

  function sentencesOf(text) {
    return String(text || '')
      .split(/(?<=[.!?।])\s+|\n+/)
      .map(cleanSentence)
      .filter(Boolean);
  }

  function paragraphs(sentences, perPara) {
    var out = [];
    for (var i = 0; i < sentences.length; i += perPara) {
      out.push(sentences.slice(i, i + perPara).join(' '));
    }
    return out;
  }

  function formatDate(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return String(iso);
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  /* Third-person conversion for Story mode. Pronoun swap only — every
     content word stays the author's. pronoun: 'he' | 'she' | 'they'. */
  function toThirdPerson(sentence, pronoun) {
    var p = { he: ['He', 'him', 'his', 'himself'], she: ['She', 'her', 'her', 'herself'],
              they: ['They', 'them', 'their', 'themselves'] }[pronoun] || ['They', 'them', 'their', 'themselves'];
    var sub = p[0], obj = p[1], poss = p[2], refl = p[3];
    var out = sentence
      .replace(/\bI am\b/g, sub + (pronoun === 'they' ? ' are' : ' is'))
      .replace(/\bI was\b/g, sub + (pronoun === 'they' ? ' were' : ' was'))
      .replace(/\bI have\b/g, sub + (pronoun === 'they' ? ' have' : ' has'))
      .replace(/\bI\b/g, sub)
      .replace(/\bmyself\b/gi, refl)
      .replace(/\bmy\b/gi, poss)
      .replace(/\bmine\b/gi, poss)
      .replace(/\bme\b/gi, obj);
    return out;
  }

  /* opts: {mode:'journal'|'story', person:'first'|'third', pronoun}
     Journal mode ignores style: dated, first person, lightly polished.
     Story mode applies the style; person toggle swaps pronouns only. */
  function transformEntry(entry, styleId, opts) {
    opts = opts || {};
    var sentences = sentencesOf(entry.text);
    if (!sentences.length) return '';
    var date = formatDate(entry.date);
    if (opts.mode === 'journal') {
      return date + '\n\n' + paragraphs(sentences, 4).join('\n\n');
    }
    if (opts.mode === 'story' && opts.person === 'third') {
      sentences = sentences.map(function (s) { return toThirdPerson(s, opts.pronoun); });
    }
    switch (styleId) {
      case 'puranic': {
        var verses = sentences.map(function (s, i) { return s + ' ॥ ' + (i + 1) + ' ॥'; });
        return 'Thus is recorded the day of ' + date + '.\n\n' + verses.join('\n');
      }
      case 'chronicle':
        return 'Entered in the chronicle on ' + date + '.\n\n' +
          paragraphs(sentences, 3).join('\n\n');
      case 'parable':
        return paragraphs(sentences, 2).join('\n\n') +
          '\n\n— Recorded on ' + date + '.';
      case 'diary':
        return date + '\n\n' + paragraphs(sentences, 4).join('\n\n');
      case 'memoir':
      default:
        return paragraphs(sentences, 3).join('\n\n');
    }
  }

  /* entries: array (any order). opts: {mode, person, pronoun}.
     Returns {title, body, entryIds, style, mode, person}. */
  function buildChapter(entries, styleId, authorName, opts) {
    opts = opts || {};
    var sorted = entries.slice().sort(function (a, b) {
      return String(a.date).localeCompare(String(b.date));
    });
    var parts = sorted.map(function (e) { return transformEntry(e, styleId, opts); }).filter(Boolean);
    var first = sorted[0], last = sorted[sorted.length - 1];
    var range = first
      ? (dayKey(first.date) === dayKey(last.date)
          ? formatDate(first.date)
          : formatDate(first.date) + ' – ' + formatDate(last.date))
      : '';
    var styleName = (STYLES.filter(function (s) { return s.id === styleId; })[0] || {}).name || 'Memoir';
    var modeName = opts.mode === 'journal' ? 'Journal' : (opts.mode === 'story' ? 'Story' : '');
    return {
      title: 'Chapter — ' + range,
      subtitle: (modeName ? modeName + ' · ' : '') + styleName + (authorName ? ' · ' + authorName : ''),
      body: parts.join('\n\n'),
      entryIds: sorted.map(function (e) { return e.id; }),
      style: styleId,
      mode: opts.mode || 'story',
      person: opts.person || 'first'
    };
  }

  /* ---- Speak → book (the whole product) ---------------------------------
     One told story becomes one chapter, automatically. No choices:
     faithful memoir shaping of the author's exact words, nothing invented. */

  function chapterTitle(text) {
    var first = sentencesOf(text)[0] || '';
    var words = first.replace(/[.!?।]+$/, '').split(/\s+/).filter(Boolean);
    if (!words.length) return 'Untitled story';
    var title = words.slice(0, 7).join(' ');
    return words.length > 7 ? title + '…' : title;
  }

  function autoChapter(entry, authorName) {
    return {
      id: uid(),
      title: chapterTitle(entry.text),
      subtitle: formatDate(entry.date) + (authorName ? ' · ' + authorName : ''),
      body: transformEntry(entry, 'memoir'),
      style: 'memoir', mode: 'story', person: 'first',
      entryIds: [entry.id],
      createdAt: new Date().toISOString(),
      approved: true,
      auto: true
    };
  }

  /* Save one spoken/typed story and write it into the book in one step.
     opts: {date, id} for tests. Returns {entry, chapter} or null if empty. */
  function addStory(state, text, opts) {
    opts = opts || {};
    var clean = String(text || '').trim();
    if (!clean) return null;
    var entry = withClassification({
      id: opts.id || uid(),
      date: opts.date || new Date().toISOString(),
      text: clean, mood: '', tags: [], prompt: '', sample: false, source: 'tell'
    });
    var chapter = autoChapter(entry, state.profile && state.profile.name);
    state.entries.push(entry);
    state.chapters.push(chapter);
    state.updatedAt = new Date().toISOString();
    return { entry: entry, chapter: chapter };
  }

  /* Every real entry belongs in the book. Entries from older versions
     (told before auto-chapters) get their chapter here. Idempotent:
     an entry referenced by any chapter — including a deleted one,
     kept as approved:false — is never re-added. Samples never enter. */
  function ensureBook(state) {
    var referenced = {};
    (state.chapters || []).forEach(function (c) {
      (c.entryIds || []).forEach(function (id) { referenced[id] = true; });
    });
    var added = 0;
    (state.entries || []).slice()
      .sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); })
      .forEach(function (entry) {
        if (entry.sample || referenced[entry.id] || !String(entry.text || '').trim()) return;
        state.chapters.push(autoChapter(entry, state.profile && state.profile.name));
        referenced[entry.id] = true;
        added++;
      });
    return added;
  }

  /* ---- Classification (on-device heuristics, v0.2) ----------------------
     Fills era/people/places/themes/emotion only where the words themselves
     say so. Manual fields always win. The AI backend phase replaces this
     with real extraction; the fields and shape stay the same.            */

  var THEME_WORDS = {
    family: ['amma', 'appa', 'mother', 'father', 'sister', 'brother', 'family', 'wife', 'husband', 'daughter', 'son', 'children', 'grandmother', 'grandfather'],
    career: ['job', 'work', 'office', 'boss', 'salary', 'promotion', 'business', 'client', 'interview'],
    money: ['money', 'rupees', 'loan', 'debt', 'saved', 'savings', 'price', 'paid'],
    health: ['hospital', 'doctor', 'pain', 'fever', 'surgery', 'medicine', 'ill', 'sick', 'health'],
    spirituality: ['temple', 'prayer', 'god', 'meditation', 'guru', 'babaji', 'church', 'mosque', 'mantra', 'blessing'],
    love: ['love', 'married', 'marriage', 'wedding', 'wife', 'husband'],
    travel: ['travel', 'train', 'journey', 'trip', 'flight', 'village', 'city'],
    loss: ['died', 'death', 'passed away', 'funeral', 'lost him', 'lost her']
  };
  var ERA_WORDS = [
    ['Childhood', ['childhood', 'when i was small', 'as a child', 'young boy', 'young girl']],
    ['School days', ['school', 'classroom', 'teacher', 'exam']],
    ['College', ['college', 'university', 'degree', 'hostel']],
    ['First job', ['first job', 'first salary', 'joined my first']],
    ['Marriage & family', ['married', 'wedding', 'marriage']],
    ['Parenthood', ['my daughter was born', 'my son was born', 'became a father', 'became a mother', 'baby']]
  ];
  var KIN = ['Amma', 'Appa', 'Mother', 'Father', 'Sister', 'Brother', 'Grandmother', 'Grandfather', 'Wife', 'Husband'];
  var PLACES = ['Chennai', 'Bengaluru', 'Bangalore', 'Mumbai', 'Delhi', 'Hyderabad', 'Kochi', 'Madurai',
    'Coimbatore', 'Pune', 'Kolkata', 'Ahmedabad', 'Jaipur', 'Lucknow', 'Trichy', 'Salem', 'Mysuru', 'India'];
  var EMOTION_WORDS = [
    ['Joyful', ['happy', 'joy', 'laughed', 'delight']],
    ['Grateful', ['grateful', 'thankful', 'blessed']],
    ['Heavy', ['sad', 'cried', 'grief', 'pain', 'afraid', 'fear']],
    ['Hopeful', ['hope', 'dream', 'someday', 'believe']],
    ['Calm', ['calm', 'peace', 'quiet', 'still']]
  ];

  function classifyEntry(entry) {
    var text = ' ' + String(entry.text || '').toLowerCase() + ' ';
    var raw = String(entry.text || '');
    function has(word) { return text.indexOf(word) !== -1; }
    var themes = Object.keys(THEME_WORDS).filter(function (t) {
      return THEME_WORDS[t].some(has);
    });
    var era = '';
    for (var i = 0; i < ERA_WORDS.length; i++) {
      if (ERA_WORDS[i][1].some(has)) { era = ERA_WORDS[i][0]; break; }
    }
    var people = KIN.filter(function (k) {
      return new RegExp('\\b' + k + '\\b').test(raw);
    });
    /* Capitalised names mid-sentence (not sentence starts, not places). */
    var nameRe = /(?<=[a-z,;:]\s)([A-Z][a-z]{2,})\b/g, m;
    var NOT_NAMES = ['The', 'Chapter', 'Today', 'When', 'After', 'Before', 'Then', 'This', 'That'];
    while ((m = nameRe.exec(raw)) !== null) {
      if (PLACES.indexOf(m[1]) === -1 && people.indexOf(m[1]) === -1 &&
          NOT_NAMES.indexOf(m[1]) === -1) people.push(m[1]);
    }
    /* Sentence-start name followed by a person-verb: "Ravi and I…", "Ravi called…" */
    var startRe = /(?:^|[.!?]\s+)([A-Z][a-z]{2,})\s+(?:and I|was|called|told|said|gave|came|went|asked)\b/g;
    while ((m = startRe.exec(raw)) !== null) {
      if (PLACES.indexOf(m[1]) === -1 && people.indexOf(m[1]) === -1 &&
          NOT_NAMES.indexOf(m[1]) === -1) people.push(m[1]);
    }
    var places = PLACES.filter(function (p) {
      return new RegExp('\\b' + p + '\\b').test(raw);
    });
    var emotion = entry.mood || '';
    if (!emotion) {
      for (var j = 0; j < EMOTION_WORDS.length; j++) {
        if (EMOTION_WORDS[j][1].some(has)) { emotion = EMOTION_WORDS[j][0]; break; }
      }
    }
    var year = raw.match(/\b(19|20)\d{2}\b/);
    return {
      era: entry.era || era,
      people: (entry.people && entry.people.length) ? entry.people : people,
      places: (entry.places && entry.places.length) ? entry.places : places,
      themes: (entry.themes && entry.themes.length) ? entry.themes : themes,
      emotion: entry.emotion || emotion,
      eventYear: entry.eventYear || (year ? Number(year[0]) : null)
    };
  }

  function withClassification(entry) {
    var c = classifyEntry(entry);
    var out = Object.assign({}, entry);
    out.era = c.era; out.people = c.people; out.places = c.places;
    out.themes = c.themes; out.emotion = c.emotion; out.eventYear = c.eventYear;
    if (out.gapId === undefined) out.gapId = null;
    if (out.question === undefined) out.question = '';
    if (out.source === undefined) out.source = entry.sample ? 'sample' : 'tell';
    return out;
  }

  /* ---- Gap finding for the Book Me interview section --------------------
     Heuristic, on-device. Returns questions, most valuable first.
     Each: {id, kind, question, entryId?, era?}. Answered ids are skipped
     by nextQuestion().                                                    */

  var UNFINISHED = ['promised', 'i will', 'next month', 'next year', 'plan to',
    'unfinished', 'one day i', 'still waiting', 'hope to'];

  function findGaps(entries) {
    var real = entries.filter(function (e) { return !e.sample; });
    var gaps = [];
    /* Missing life eras (only once the user has started telling). */
    if (real.length >= 2) {
      var told = {};
      real.forEach(function (e) { if (e.era) told[e.era] = true; });
      ERAS.forEach(function (era) {
        if (!told[era] && era !== 'Today') {
          var bank = INTERVIEW.filter(function (q) { return q.era === era; })[0];
          gaps.push({ id: 'era-' + era, kind: 'era', era: era,
            question: bank ? bank.q : 'Tell me about your ' + era.toLowerCase() + ' years. What scene comes first?' });
        }
      });
    }
    /* People mentioned exactly once. */
    var counts = {};
    real.forEach(function (e) {
      (e.people || []).forEach(function (p) { counts[p] = (counts[p] || 0) + 1; });
    });
    Object.keys(counts).filter(function (p) { return counts[p] === 1; }).slice(0, 4)
      .forEach(function (p) {
        gaps.push({ id: 'person-' + p, kind: 'person',
          question: 'You mentioned ' + p + ' once. Who is ' + p + ' in your life, and what is your earliest memory together?' });
      });
    /* Unfinished threads + thin entries + missing where/feeling. */
    real.slice().sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); })
      .forEach(function (e) {
        var lower = String(e.text || '').toLowerCase();
        if (UNFINISHED.some(function (w) { return lower.indexOf(w) !== -1; })) {
          gaps.push({ id: 'thread-' + e.id, kind: 'thread', entryId: e.id,
            question: 'You left a thread open on ' + formatDate(e.date) + ': “' +
              String(e.text).slice(0, 90) + '…” What happened after that?' });
        } else if (wordCount(e.text) < 25 && wordCount(e.text) > 0) {
          gaps.push({ id: 'thin-' + e.id, kind: 'thin', entryId: e.id,
            question: 'Your entry on ' + formatDate(e.date) + ' was short. Tell that day fully — where were you, who was there, and how did it end?' });
        } else if (!(e.places && e.places.length) && !(e.emotion || e.mood)) {
          gaps.push({ id: 'detail-' + e.id, kind: 'detail', entryId: e.id,
            question: 'About ' + formatDate(e.date) + ' — where exactly were you, and what did you feel in that moment?' });
        }
      });
    return gaps;
  }

  /* One question at a time: gaps first, then the starter bank.
     answeredIds: array of gap/bank ids already answered or skipped. */
  function nextQuestion(entries, answeredIds) {
    var done = {};
    (answeredIds || []).forEach(function (id) { done[id] = true; });
    var gaps = findGaps(entries).filter(function (g) { return !done[g.id]; });
    if (gaps.length) return gaps[0];
    var bank = INTERVIEW.filter(function (q) { return !done[q.id]; })[0];
    if (bank) return { id: bank.id, kind: 'starter', era: bank.era, question: bank.q };
    return null;
  }

  function questionsRemaining(entries, answeredIds) {
    var done = {};
    (answeredIds || []).forEach(function (id) { done[id] = true; });
    return findGaps(entries).filter(function (g) { return !done[g.id]; }).length +
      INTERVIEW.filter(function (q) { return !done[q.id]; }).length;
  }

  /* ---- Data shape / sync payload --------------------------------------- */

  function emptyState() {
    return {
      version: 2,
      profile: null,
      settings: { theme: 'auto', lang: 'en-IN', style: 'memoir', mode: 'story',
        person: 'first', driveClientId: '', whisperEndpoint: '' },
      entries: [],
      chapters: [],
      answeredGaps: [],
      updatedAt: new Date().toISOString()
    };
  }

  /* v0.1 → v0.2 migration. Backward-compatible: v0.1 local data and
     bookme-data.json load unchanged; classification fields are added,
     originals untouched. Idempotent. */
  function migrateState(parsed) {
    var base = emptyState();
    if (!parsed || typeof parsed !== 'object') return base;
    base.profile = parsed.profile ? Object.assign(
      { person: 'first', pronoun: 'they', eras: [] }, parsed.profile) : null;
    Object.assign(base.settings, parsed.settings || {});
    if (!base.settings.mode) base.settings.mode = 'story';
    if (!base.settings.person) base.settings.person = 'first';
    base.entries = (parsed.entries || []).map(withClassification);
    base.chapters = (parsed.chapters || []).map(function (c) {
      return Object.assign({ mode: 'story', person: 'first' }, c);
    });
    base.answeredGaps = parsed.answeredGaps || [];
    base.updatedAt = parsed.updatedAt || base.updatedAt;
    ensureBook(base); /* stories told in older versions enter the book too */
    return base;
  }

  function syncPayload(state) {
    return {
      version: 2,
      profile: state.profile || null,
      settings: {
        lang: state.settings.lang,
        style: state.settings.style,
        theme: state.settings.theme,
        mode: state.settings.mode || 'story',
        person: state.settings.person || 'first'
        /* driveClientId + whisperEndpoint stay on-device: they are config, not book data */
      },
      entries: state.entries,
      chapters: state.chapters,
      answeredGaps: state.answeredGaps || [],
      updatedAt: state.updatedAt
    };
  }

  function isValidPayload(p) {
    return !!p && typeof p === 'object' && Array.isArray(p.entries) && Array.isArray(p.chapters);
  }

  /* Last-write-wins decision. Returns 'push' | 'pull' | 'same'. */
  function syncDecision(local, remote) {
    if (!remote) return 'push';
    if (!isValidPayload(remote)) return 'push';
    var lt = Date.parse(local.updatedAt || 0) || 0;
    var rt = Date.parse(remote.updatedAt || 0) || 0;
    if (rt > lt) return 'pull';
    if (lt > rt) return 'push';
    return 'same';
  }

  function applyRemote(state, remote) {
    var migrated = migrateState(remote);
    var next = JSON.parse(JSON.stringify(state));
    next.profile = migrated.profile || next.profile;
    if (remote.settings) {
      next.settings.lang = migrated.settings.lang || next.settings.lang;
      next.settings.style = migrated.settings.style || next.settings.style;
      next.settings.theme = migrated.settings.theme || next.settings.theme;
      next.settings.mode = migrated.settings.mode || next.settings.mode;
      next.settings.person = migrated.settings.person || next.settings.person;
    }
    next.entries = migrated.entries;
    next.chapters = migrated.chapters;
    next.answeredGaps = migrated.answeredGaps;
    next.updatedAt = migrated.updatedAt || next.updatedAt;
    return next;
  }

  function chapterMarkdown(chapter, bookTitle, authorName) {
    return '# ' + chapter.title + '\n\n' +
      (chapter.subtitle ? '*' + chapter.subtitle + '*\n\n' : '') +
      chapter.body + '\n\n---\nFrom *' + (bookTitle || 'My Book') + '*' +
      (authorName ? ' by ' + authorName : '') + ' · Read Me\n';
  }

  function bookMarkdown(state) {
    var title = (state.profile && state.profile.bookTitle) || 'My Book';
    var author = (state.profile && state.profile.name) || '';
    var approved = state.chapters.filter(function (c) { return c.approved; });
    var out = '# ' + title + '\n\n' + (author ? 'by ' + author + '\n\n' : '');
    if (!approved.length) out += '*No approved chapters yet.*\n';
    approved.forEach(function (c) {
      out += '## ' + c.title + '\n\n' +
        (c.subtitle ? '*' + c.subtitle + '*\n\n' : '') + c.body + '\n\n';
    });
    return out;
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function bookHtml(state) {
    var title = (state.profile && state.profile.bookTitle) || 'My Book';
    var author = (state.profile && state.profile.name) || '';
    var approved = state.chapters.filter(function (c) { return c.approved; });
    var body = approved.map(function (c) {
      var paras = c.body.split(/\n\n+/).map(function (p) {
        return '<p>' + escapeHtml(p).replace(/\n/g, '<br>') + '</p>';
      }).join('\n');
      return '<section><h2>' + escapeHtml(c.title) + '</h2>' +
        (c.subtitle ? '<p class="sub">' + escapeHtml(c.subtitle) + '</p>' : '') + paras + '</section>';
    }).join('\n');
    return '<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">' +
      '<title>' + escapeHtml(title) + '</title>' +
      '<style>body{font-family:Georgia,serif;max-width:38rem;margin:3rem auto;padding:0 1.25rem;line-height:1.7;color:#26201a}' +
      'h1{text-align:center} .author{text-align:center;color:#6b5d4f} .sub{color:#6b5d4f;font-style:italic}' +
      'section{margin-top:3rem} p{margin:0 0 1em}</style></head><body>' +
      '<h1>' + escapeHtml(title) + '</h1>' +
      (author ? '<p class="author">by ' + escapeHtml(author) + '</p>' : '') +
      (body || '<p><em>No approved chapters yet.</em></p>') +
      '</body></html>\n';
  }

  function wordCount(text) {
    var m = String(text || '').trim().match(/\S+/g);
    return m ? m.length : 0;
  }

  return {
    STYLES: STYLES, LANGS: LANGS, PROMPTS: PROMPTS, MODES: MODES, ERAS: ERAS,
    INTERVIEW: INTERVIEW,
    promptForDate: promptForDate, uid: uid, dayKey: dayKey, streak: streak,
    sentencesOf: sentencesOf, transformEntry: transformEntry, buildChapter: buildChapter,
    chapterTitle: chapterTitle, autoChapter: autoChapter, addStory: addStory, ensureBook: ensureBook,
    classifyEntry: classifyEntry, withClassification: withClassification,
    findGaps: findGaps, nextQuestion: nextQuestion, questionsRemaining: questionsRemaining,
    toThirdPerson: toThirdPerson, migrateState: migrateState,
    emptyState: emptyState, syncPayload: syncPayload, isValidPayload: isValidPayload,
    syncDecision: syncDecision, applyRemote: applyRemote,
    chapterMarkdown: chapterMarkdown, bookMarkdown: bookMarkdown, bookHtml: bookHtml,
    escapeHtml: escapeHtml, wordCount: wordCount, formatDate: formatDate
  };
});
