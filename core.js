/* Book Me core — pure logic, no DOM. Testable in Node (tests/core.test.js). */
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

  function transformEntry(entry, styleId) {
    var sentences = sentencesOf(entry.text);
    if (!sentences.length) return '';
    var date = formatDate(entry.date);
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

  /* entries: array (any order). Returns {title, body, entryIds}. */
  function buildChapter(entries, styleId, authorName) {
    var sorted = entries.slice().sort(function (a, b) {
      return String(a.date).localeCompare(String(b.date));
    });
    var parts = sorted.map(function (e) { return transformEntry(e, styleId); }).filter(Boolean);
    var first = sorted[0], last = sorted[sorted.length - 1];
    var range = first
      ? (dayKey(first.date) === dayKey(last.date)
          ? formatDate(first.date)
          : formatDate(first.date) + ' – ' + formatDate(last.date))
      : '';
    var styleName = (STYLES.filter(function (s) { return s.id === styleId; })[0] || {}).name || 'Memoir';
    return {
      title: 'Chapter — ' + range,
      subtitle: styleName + (authorName ? ' · ' + authorName : ''),
      body: parts.join('\n\n'),
      entryIds: sorted.map(function (e) { return e.id; }),
      style: styleId
    };
  }

  /* ---- Data shape / sync payload --------------------------------------- */

  function emptyState() {
    return {
      version: 1,
      profile: null,
      settings: { theme: 'auto', lang: 'en-IN', style: 'memoir', driveClientId: '', whisperEndpoint: '' },
      entries: [],
      chapters: [],
      updatedAt: new Date().toISOString()
    };
  }

  function syncPayload(state) {
    return {
      version: 1,
      profile: state.profile || null,
      settings: {
        lang: state.settings.lang,
        style: state.settings.style,
        theme: state.settings.theme
        /* driveClientId + whisperEndpoint stay on-device: they are config, not book data */
      },
      entries: state.entries,
      chapters: state.chapters,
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
    var next = JSON.parse(JSON.stringify(state));
    next.profile = remote.profile || next.profile;
    if (remote.settings) {
      next.settings.lang = remote.settings.lang || next.settings.lang;
      next.settings.style = remote.settings.style || next.settings.style;
      next.settings.theme = remote.settings.theme || next.settings.theme;
    }
    next.entries = remote.entries;
    next.chapters = remote.chapters;
    next.updatedAt = remote.updatedAt || next.updatedAt;
    return next;
  }

  function chapterMarkdown(chapter, bookTitle, authorName) {
    return '# ' + chapter.title + '\n\n' +
      (chapter.subtitle ? '*' + chapter.subtitle + '*\n\n' : '') +
      chapter.body + '\n\n---\nFrom *' + (bookTitle || 'My Book') + '*' +
      (authorName ? ' by ' + authorName : '') + ' · Book Me\n';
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
    STYLES: STYLES, LANGS: LANGS, PROMPTS: PROMPTS,
    promptForDate: promptForDate, uid: uid, dayKey: dayKey, streak: streak,
    sentencesOf: sentencesOf, transformEntry: transformEntry, buildChapter: buildChapter,
    emptyState: emptyState, syncPayload: syncPayload, isValidPayload: isValidPayload,
    syncDecision: syncDecision, applyRemote: applyRemote,
    chapterMarkdown: chapterMarkdown, bookMarkdown: bookMarkdown, bookHtml: bookHtml,
    escapeHtml: escapeHtml, wordCount: wordCount, formatDate: formatDate
  };
});
