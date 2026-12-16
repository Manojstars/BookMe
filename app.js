/* Book Me v0.1 — local-first PWA. Data: this device + user's own Drive. */
(function () {
  'use strict';
  var Core = window.BookMeCore;
  var LS_KEY = 'bookme.v1';
  var $ = function (id) { return document.getElementById(id); };

  var state = load();
  var editingId = null;
  var draft = null;
  var promptOffset = 0;
  var lastDeleted = null;
  var toastTimer = null;
  var syncTimer = null;

  function load() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Core.isValidPayload(parsed) || parsed.profile !== undefined) {
          var base = Core.emptyState();
          base.profile = parsed.profile || null;
          Object.assign(base.settings, parsed.settings || {});
          base.entries = parsed.entries || [];
          base.chapters = parsed.chapters || [];
          base.updatedAt = parsed.updatedAt || base.updatedAt;
          return base;
        }
      }
    } catch (e) { /* corrupted local copy: start clean rather than crash */ }
    return Core.emptyState();
  }

  function save(scheduleSync) {
    state.updatedAt = new Date().toISOString();
    try { localStorage.setItem(LS_KEY, JSON.stringify(state)); }
    catch (e) { toast('This device could not save. Export your data from Settings.'); }
    if (scheduleSync !== false) queueSync();
  }

  function queueSync() {
    if (!window.BookMeDrive.isConnected()) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(function () { runSync(); }, 2500);
  }

  /* ---------- toast ---------- */
  function toast(message, actionLabel, actionFn) {
    var box = $('toast');
    $('toastText').textContent = message;
    var btn = $('toastAction');
    if (actionLabel) {
      btn.hidden = false; btn.textContent = actionLabel;
      btn.onclick = function () { hideToast(); actionFn && actionFn(); };
    } else btn.hidden = true;
    box.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, 7000);
  }
  function hideToast() { $('toast').hidden = true; }

  /* ---------- sync pill ---------- */
  function setSync(stateName, message) {
    var pill = $('syncPill');
    pill.dataset.state = stateName;
    var labels = {
      local: 'On this device', syncing: 'Syncing…',
      synced: 'In your Drive', error: 'Drive sync paused'
    };
    $('syncText').textContent = labels[stateName] || labels.local;
    if (message) $('driveStatus').textContent = message;
    var connected = window.BookMeDrive.isConnected();
    $('syncNowBtn').hidden = !connected;
    $('disconnectDriveBtn').hidden = !connected;
    $('connectDriveBtn').textContent = connected ? 'Reconnect Google Drive' : 'Connect Google Drive';
  }

  function runSync() {
    return window.BookMeDrive.sync(state, setSync).then(function (result) {
      if (result.action === 'pull') {
        state = result.state;
        save(false);
        renderAll();
        toast('Loaded the newer copy from your Drive.');
      }
    }).catch(function () { /* status already shown in pill + settings */ });
  }

  /* ---------- navigation ---------- */
  function showScreen(name) {
    ['today', 'journal', 'book', 'settings'].forEach(function (s) {
      $('screen-' + s).hidden = s !== name;
    });
    document.querySelectorAll('.tab').forEach(function (t) {
      if (t.dataset.screen === name) t.setAttribute('aria-current', 'page');
      else t.removeAttribute('aria-current');
    });
    window.scrollTo({ top: 0 });
  }
  document.querySelectorAll('.tab').forEach(function (t) {
    t.addEventListener('click', function () { showScreen(t.dataset.screen); });
  });
  document.querySelectorAll('[data-goto]').forEach(function (b) {
    b.addEventListener('click', function () { showScreen(b.dataset.goto); });
  });

  /* ---------- theme ---------- */
  function applyTheme() {
    document.documentElement.dataset.theme = state.settings.theme || 'auto';
  }
  $('themeBtn').addEventListener('click', function () {
    var order = ['auto', 'light', 'dark'];
    var next = order[(order.indexOf(state.settings.theme) + 1) % order.length];
    state.settings.theme = next;
    applyTheme(); save(false);
    toast('Theme: ' + next + '.');
  });

  /* ---------- selects ---------- */
  function fillStyleSelect(el) {
    el.innerHTML = Core.STYLES.map(function (s) {
      return '<option value="' + s.id + '">' + s.name + '</option>';
    }).join('');
  }
  ['chapterStyle', 'setStyle', 'obStyle'].forEach(function (id) { fillStyleSelect($(id)); });

  function styleBlurb() {
    var s = Core.STYLES.filter(function (x) { return x.id === $('chapterStyle').value; })[0];
    $('styleBlurb').textContent = s ? s.blurb : '';
  }
  $('chapterStyle').addEventListener('change', styleBlurb);

  /* ---------- today ---------- */
  function currentPrompt() {
    var d = new Date();
    d.setDate(d.getDate() + promptOffset);
    return Core.promptForDate(d, state.settings.lang);
  }
  function renderToday() {
    $('todayDate').textContent = new Date().toLocaleDateString('en-IN',
      { weekday: 'long', day: 'numeric', month: 'long' });
    $('heroName').textContent = (state.profile && state.profile.name) || 'author';
    $('bookTitleLabel').textContent =
      state.profile && state.profile.bookTitle ? '· ' + state.profile.bookTitle : '';
    var n = Core.streak(state.entries);
    $('streakCount').textContent = n;
    $('streakLabel').textContent = n === 1 ? 'day streak' : 'day streak';
    $('entryCountLabel').textContent = state.entries.length +
      (state.entries.length === 1 ? ' entry' : ' entries');
    $('dailyPrompt').textContent = currentPrompt();
    $('speechLang').value = state.settings.lang;
  }
  $('newPromptBtn').addEventListener('click', function () {
    promptOffset++;
    $('dailyPrompt').textContent = currentPrompt();
  });

  $('saveEntryBtn').addEventListener('click', function () {
    var text = $('entryText').value.trim();
    var err = $('composeError');
    if (!text) {
      err.textContent = 'Write or speak a few lines first — even one sentence counts.';
      err.hidden = false;
      $('entryText').focus();
      return;
    }
    err.hidden = true;
    var tags = $('entryTags').value.split(',').map(function (t) { return t.trim(); }).filter(Boolean);
    if (editingId) {
      var entry = state.entries.filter(function (e) { return e.id === editingId; })[0];
      if (entry) { entry.text = text; entry.mood = $('entryMood').value; entry.tags = tags; }
      editingId = null;
      $('saveEntryBtn').textContent = 'Save entry';
      toast('Entry updated. Your original words are kept.');
    } else {
      state.entries.push({
        id: Core.uid(), date: new Date().toISOString(), text: text,
        mood: $('entryMood').value, tags: tags, prompt: currentPrompt(), sample: false
      });
      toast(window.BookMeDrive.isConnected()
        ? 'Saved. Syncing to your Drive…'
        : 'Saved on this device. Connect Drive in Settings to back it up.');
    }
    $('entryText').value = ''; $('entryTags').value = ''; $('entryMood').value = '';
    $('interimText').textContent = '';
    save();
    renderAll();
  });

  /* ---------- speech: Web Speech API (free, in-browser) ---------- */
  var recognition = null;
  var dictating = false;
  function speechSupported() {
    return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  }
  function renderSpeechSupport() {
    if (!speechSupported()) {
      $('dictateBtn').disabled = true;
      $('dictateLabel').textContent = 'Dictation unavailable';
      $('speechHelper').textContent =
        'This browser has no built-in dictation. Type instead, or record audio below and transcribe it with a Whisper backend (Settings). Chrome on Android works best.';
    }
  }
  $('dictateBtn').addEventListener('click', function () {
    if (dictating) { recognition && recognition.stop(); return; }
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    recognition = new SR();
    recognition.lang = $('speechLang').value;
    recognition.interimResults = true;
    recognition.continuous = true;
    recognition.onresult = function (event) {
      var interim = '', final = '';
      for (var i = event.resultIndex; i < event.results.length; i++) {
        var r = event.results[i];
        if (r.isFinal) final += r[0].transcript;
        else interim += r[0].transcript;
      }
      if (final) {
        var box = $('entryText');
        box.value = (box.value ? box.value.replace(/\s+$/, '') + ' ' : '') + final.trim() + ' ';
      }
      $('interimText').textContent = interim ? 'Hearing: ' + interim : '';
    };
    recognition.onerror = function (event) {
      var messages = {
        'not-allowed': 'Microphone permission was denied. Allow the microphone in your browser settings, or type your entry.',
        'no-speech': 'No speech heard. Move closer to the microphone and try again.',
        'network': 'Dictation needs a connection in this browser. Type now, or record audio and transcribe later.',
        'language-not-supported': 'That language is not available for dictation on this device. Try another language, or type.'
      };
      toast(messages[event.error] || 'Dictation stopped. Your text so far is kept — tap Speak to continue.');
      stopDictationUi();
    };
    recognition.onend = stopDictationUi;
    try {
      recognition.start();
      dictating = true;
      $('dictateBtn').setAttribute('aria-pressed', 'true');
      $('dictateLabel').textContent = 'Stop';
      $('speechHelper').textContent = 'Listening in ' +
        $('speechLang').selectedOptions[0].textContent + '. Tap Stop when you finish.';
    } catch (e) {
      toast('Dictation could not start. Type your entry, or record audio below.');
    }
  });
  function stopDictationUi() {
    dictating = false;
    $('dictateBtn').setAttribute('aria-pressed', 'false');
    $('dictateLabel').textContent = 'Speak';
    $('interimText').textContent = '';
    if (speechSupported()) {
      $('speechHelper').textContent = 'Free on-device dictation in your browser. Nothing is uploaded.';
    }
  }
  $('speechLang').addEventListener('change', function () {
    state.settings.lang = $('speechLang').value;
    save(false); renderToday();
  });

  /* ---------- audio recording + optional Whisper backend ---------- */
  var mediaRecorder = null, audioChunks = [], audioBlob = null, recording = false;
  $('recordBtn').addEventListener('click', function () {
    if (recording) { mediaRecorder && mediaRecorder.stop(); return; }
    if (!navigator.mediaDevices || !window.MediaRecorder) {
      toast('Audio recording is not supported in this browser. Dictation or typing still works.');
      return;
    }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      audioChunks = [];
      mediaRecorder = new MediaRecorder(stream);
      mediaRecorder.ondataavailable = function (e) { if (e.data.size) audioChunks.push(e.data); };
      mediaRecorder.onstop = function () {
        stream.getTracks().forEach(function (t) { t.stop(); });
        recording = false;
        $('recordBtn').textContent = 'Record audio';
        $('recordBtn').setAttribute('aria-pressed', 'false');
        audioBlob = new Blob(audioChunks, { type: mediaRecorder.mimeType || 'audio/webm' });
        var url = URL.createObjectURL(audioBlob);
        $('audioPlayer').src = url;
        $('audioDownload').href = url;
        $('audioBox').hidden = false;
        $('whisperBtn').hidden = !state.settings.whisperEndpoint;
        toast('Audio recorded. Play it back, download it, or transcribe it.');
      };
      mediaRecorder.start();
      recording = true;
      $('recordBtn').textContent = 'Stop recording';
      $('recordBtn').setAttribute('aria-pressed', 'true');
    }).catch(function () {
      toast('Microphone permission was denied. Allow it in browser settings, or type your entry.');
    });
  });

  $('whisperBtn').addEventListener('click', function () {
    if (!audioBlob || !state.settings.whisperEndpoint) return;
    var btn = $('whisperBtn');
    btn.disabled = true; btn.textContent = 'Transcribing…';
    var form = new FormData();
    form.append('file', audioBlob, 'bookme-entry.webm');
    form.append('model', 'auto');
    form.append('language', state.settings.lang.slice(0, 2));
    fetch(state.settings.whisperEndpoint, { method: 'POST', body: form })
      .then(function (res) {
        if (!res.ok) throw new Error('Whisper backend answered ' + res.status + '.');
        return res.json();
      })
      .then(function (json) {
        if (!json || typeof json.text !== 'string' || !json.text.trim()) {
          throw new Error('Whisper backend returned no text.');
        }
        var box = $('entryText');
        box.value = (box.value ? box.value.replace(/\s+$/, '') + ' ' : '') + json.text.trim();
        toast('Transcribed. Read it once, fix names, then save.');
      })
      .catch(function (err) {
        toast(err.message + ' Your recording is still here — download it or try again.');
      })
      .finally(function () {
        btn.disabled = false; btn.textContent = 'Transcribe with Whisper backend';
      });
  });

  /* ---------- journal ---------- */
  function renderJournal() {
    var query = $('searchInput').value.trim().toLowerCase();
    var entries = state.entries.slice().sort(function (a, b) {
      return String(b.date).localeCompare(String(a.date));
    }).filter(function (e) {
      if (!query) return true;
      return (e.text + ' ' + (e.tags || []).join(' ') + ' ' + (e.mood || ''))
        .toLowerCase().indexOf(query) !== -1;
    });
    $('journalEmpty').hidden = state.entries.length > 0;
    if (state.entries.length && !entries.length) {
      $('entriesList').innerHTML =
        '<div class="empty"><h2>Nothing matches “' + Core.escapeHtml(query) + '”</h2>' +
        '<p>Try a shorter word, a tag, or a mood.</p></div>';
      return;
    }
    $('entriesList').innerHTML = entries.map(function (e) {
      var chips = '';
      if (e.sample) chips += '<span class="chip sample">Sample</span>';
      if (e.mood) chips += '<span class="chip">' + Core.escapeHtml(e.mood) + '</span>';
      (e.tags || []).forEach(function (t) {
        chips += '<span class="chip">' + Core.escapeHtml(t) + '</span>';
      });
      return '<article class="entry" data-id="' + e.id + '">' +
        '<div class="entry-meta"><span>' + Core.formatDate(e.date) + '</span>' + chips +
        '<span>' + Core.wordCount(e.text) + ' words</span></div>' +
        (e.prompt ? '<p class="entry-prompt">' + Core.escapeHtml(e.prompt) + '</p>' : '') +
        '<p class="entry-text">' + Core.escapeHtml(e.text) + '</p>' +
        '<div class="entry-actions">' +
        '<button class="text-btn" data-action="edit" type="button">Edit</button>' +
        '<button class="text-btn" data-action="delete" type="button">Delete</button>' +
        '</div></article>';
    }).join('');
  }
  $('searchInput').addEventListener('input', renderJournal);
  $('entriesList').addEventListener('click', function (event) {
    var btn = event.target.closest('[data-action]');
    if (!btn) return;
    var id = btn.closest('.entry').dataset.id;
    var entry = state.entries.filter(function (e) { return e.id === id; })[0];
    if (!entry) return;
    if (btn.dataset.action === 'edit') {
      editingId = id;
      $('entryText').value = entry.text;
      $('entryMood').value = entry.mood || '';
      $('entryTags').value = (entry.tags || []).join(', ');
      $('saveEntryBtn').textContent = 'Save changes';
      showScreen('today');
      $('entryText').focus();
    } else if (btn.dataset.action === 'delete') {
      lastDeleted = entry;
      state.entries = state.entries.filter(function (e) { return e.id !== id; });
      save(); renderAll();
      toast('Entry deleted.', 'Undo', function () {
        if (lastDeleted) { state.entries.push(lastDeleted); lastDeleted = null; save(); renderAll(); }
      });
    }
  });

  var SAMPLES = [
    { daysAgo: 2, mood: 'Grateful', tags: ['family', 'home'],
      text: 'Amma called in the morning and we spoke for a long time. She told me about the mango tree in the backyard and how the first fruits have come early this year. I promised to visit next month and stay for a full weekend, not just a day.' },
    { daysAgo: 1, mood: 'Hopeful', tags: ['work', 'idea'],
      text: 'I finally wrote down the idea that has been in my head for weeks. A journal that becomes a book. My friend asked who would pay for such a thing and I said, anyone who has ever wanted their life to be remembered properly. That answer surprised even me.' },
    { daysAgo: 0, mood: 'Calm', tags: ['morning', 'walk'],
      text: 'Walked before sunrise today. The street was quiet and the tea stall near the corner was just opening. I thought about how many ordinary mornings I have forgotten, and how this one, written down, will stay.' }
  ];
  function loadSamples() {
    var now = Date.now();
    SAMPLES.forEach(function (s) {
      state.entries.push({
        id: Core.uid(), date: new Date(now - s.daysAgo * 86400000).toISOString(),
        text: s.text, mood: s.mood, tags: s.tags, prompt: '', sample: true
      });
    });
    save(); renderAll();
    toast('Sample entries loaded. They are labelled Sample and can be removed in Settings.');
  }
  $('loadSamplesBtn').addEventListener('click', loadSamples);
  $('clearSamplesBtn').addEventListener('click', function () {
    var before = state.entries.length;
    state.entries = state.entries.filter(function (e) { return !e.sample; });
    save(); renderAll();
    toast(before === state.entries.length ? 'No sample entries to remove.' : 'Sample entries removed.');
  });

  /* ---------- book ---------- */
  function renderBook() {
    var approved = state.chapters.filter(function (c) { return c.approved; });
    $('bookMeta').textContent = approved.length
      ? '“' + ((state.profile && state.profile.bookTitle) || 'My Book') + '” · ' +
        approved.length + (approved.length === 1 ? ' chapter' : ' chapters') + ' · ' +
        approved.reduce(function (n, c) { return n + Core.wordCount(c.body); }, 0) + ' words'
      : 'Generate a chapter from your entries. Nothing enters the book without your approval.';
    $('bookEmpty').hidden = approved.length > 0;
    $('chaptersList').innerHTML = approved.map(function (c) {
      return '<article class="chapter" data-id="' + c.id + '">' +
        '<h3>' + Core.escapeHtml(c.title) + '</h3>' +
        (c.subtitle ? '<p class="sub">' + Core.escapeHtml(c.subtitle) + '</p>' : '') +
        '<p class="preview">' + Core.escapeHtml(c.body) + '</p>' +
        '<div class="entry-actions">' +
        '<button class="text-btn" data-action="read" type="button">Read</button>' +
        '<button class="text-btn" data-action="remove" type="button">Remove from book</button>' +
        '</div></article>';
    }).join('');
  }
  $('chaptersList').addEventListener('click', function (event) {
    var btn = event.target.closest('[data-action]');
    if (!btn) return;
    var id = btn.closest('.chapter').dataset.id;
    var chapter = state.chapters.filter(function (c) { return c.id === id; })[0];
    if (!chapter) return;
    if (btn.dataset.action === 'read') openReader(chapter);
    else {
      chapter.approved = false;
      save(); renderAll();
      toast('Chapter removed from the book. The draft is kept in your data export.');
    }
  });

  $('generateBtn').addEventListener('click', function () {
    var err = $('bookError');
    var range = $('chapterRange').value;
    var cutoff = range === 'all' ? 0 : Date.now() - Number(range) * 86400000;
    var picked = state.entries.filter(function (e) {
      return new Date(e.date).getTime() >= cutoff;
    });
    if (!picked.length) {
      err.textContent = 'No entries in that range yet. Write today\u2019s entry first, or choose All entries.';
      err.hidden = false;
      return;
    }
    err.hidden = true;
    var styleId = $('chapterStyle').value;
    draft = Core.buildChapter(picked, styleId, state.profile && state.profile.name);
    $('draftTitle').value = draft.title;
    $('draftBody').value = draft.body;
    $('draftOriginal').textContent = picked.slice()
      .sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); })
      .map(function (e) { return Core.formatDate(e.date) + '\n' + e.text; })
      .join('\n\n');
    $('draftCard').hidden = false;
    $('draftCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  $('approveBtn').addEventListener('click', function () {
    if (!draft) return;
    var title = $('draftTitle').value.trim() || draft.title;
    var body = $('draftBody').value.trim();
    if (!body) { toast('The chapter is empty. Add text or discard the draft.'); return; }
    state.chapters.push({
      id: Core.uid(), title: title, subtitle: draft.subtitle, body: body,
      style: draft.style, entryIds: draft.entryIds,
      createdAt: new Date().toISOString(), approved: true
    });
    draft = null;
    $('draftCard').hidden = true;
    save(); renderAll();
    toast(window.BookMeDrive.isConnected()
      ? 'Chapter approved. Saving it to your Drive as a readable file…'
      : 'Chapter approved and added to your book.');
  });
  $('discardDraftBtn').addEventListener('click', function () {
    draft = null;
    $('draftCard').hidden = true;
    toast('Draft discarded. Your entries are untouched.');
  });

  /* reader */
  var lastFocus = null;
  function openReader(chapter) {
    lastFocus = document.activeElement;
    $('readerBook').textContent = (state.profile && state.profile.bookTitle) || 'My Book';
    $('readerTitle').textContent = chapter.title;
    $('readerSub').textContent = chapter.subtitle || '';
    $('readerBody').innerHTML = chapter.body.split(/\n\n+/).map(function (p) {
      return '<p>' + Core.escapeHtml(p).replace(/\n/g, '<br>') + '</p>';
    }).join('');
    $('readerOverlay').hidden = false;
    $('readerClose').focus();
  }
  function closeReader() {
    $('readerOverlay').hidden = true;
    if (lastFocus) lastFocus.focus();
  }
  $('readerClose').addEventListener('click', closeReader);
  $('readerOverlay').addEventListener('click', function (e) {
    if (e.target === $('readerOverlay')) closeReader();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !$('readerOverlay').hidden) closeReader();
  });

  /* export */
  function download(name, content, type) {
    var blob = new Blob([content], { type: type });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 400);
  }
  function bookSlug() {
    return (((state.profile && state.profile.bookTitle) || 'my-book')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')) || 'my-book';
  }
  $('exportMdBtn').addEventListener('click', function () {
    download(bookSlug() + '.md', Core.bookMarkdown(state), 'text/markdown');
    toast('Markdown book downloaded.');
  });
  $('exportHtmlBtn').addEventListener('click', function () {
    download(bookSlug() + '.html', Core.bookHtml(state), 'text/html');
    toast('HTML book downloaded. Open it in any browser.');
  });
  $('exportPdfBtn').addEventListener('click', function () {
    var title = (state.profile && state.profile.bookTitle) || 'My Book';
    var author = (state.profile && state.profile.name) || '';
    var approved = state.chapters.filter(function (c) { return c.approved; });
    if (!approved.length) { toast('Approve a chapter first, then print your book.'); return; }
    $('printArea').innerHTML = '<h1>' + Core.escapeHtml(title) + '</h1>' +
      (author ? '<p class="author">by ' + Core.escapeHtml(author) + '</p>' : '') +
      approved.map(function (c) {
        return '<section><h2>' + Core.escapeHtml(c.title) + '</h2>' +
          (c.subtitle ? '<p class="sub">' + Core.escapeHtml(c.subtitle) + '</p>' : '') +
          c.body.split(/\n\n+/).map(function (p) {
            return '<p>' + Core.escapeHtml(p).replace(/\n/g, '<br>') + '</p>';
          }).join('') + '</section>';
      }).join('');
    window.print();
  });

  /* ---------- settings ---------- */
  function renderSettings() {
    $('setName').value = (state.profile && state.profile.name) || '';
    $('setBookTitle').value = (state.profile && state.profile.bookTitle) || '';
    $('setLang').value = state.settings.lang;
    $('setStyle').value = state.settings.style;
    $('chapterStyle').value = state.settings.style;
    styleBlurb();
    $('driveClientId').value = state.settings.driveClientId || '';
    $('whisperEndpoint').value = state.settings.whisperEndpoint || '';
  }
  $('saveProfileBtn').addEventListener('click', function () {
    state.profile = {
      name: $('setName').value.trim(),
      bookTitle: $('setBookTitle').value.trim() || 'My Book'
    };
    state.settings.lang = $('setLang').value;
    state.settings.style = $('setStyle').value;
    save(); renderAll();
    toast('Saved.');
  });
  $('saveWhisperBtn').addEventListener('click', function () {
    var value = $('whisperEndpoint').value.trim();
    if (value && !/^https:\/\//.test(value) && !/^http:\/\/localhost/.test(value)) {
      toast('Use an https endpoint so your voice stays private in transit.');
      return;
    }
    state.settings.whisperEndpoint = value;
    save(false);
    toast(value ? 'Whisper endpoint saved. Record audio on Today to use it.'
                : 'Whisper endpoint cleared. Dictation stays in your browser.');
  });

  $('connectDriveBtn').addEventListener('click', function () {
    state.settings.driveClientId = $('driveClientId').value.trim();
    save(false);
    window.BookMeDrive.connect(state.settings.driveClientId, state, setSync)
      .then(function (result) {
        if (result.action === 'pull') {
          state = result.state;
          save(false);
          renderAll();
        }
        setSync('synced', $('driveStatus').textContent);
        toast('Google Drive connected. Your book now backs up to your own Drive.');
      })
      .catch(function (err) {
        setSync('error', err.message);
        toast(err.message);
      });
  });
  $('syncNowBtn').addEventListener('click', runSync);
  $('disconnectDriveBtn').addEventListener('click', function () {
    window.BookMeDrive.disconnect();
    setSync('local', 'Disconnected. Entries stay on this device; copies already in Drive remain yours.');
    toast('Drive disconnected.');
  });

  $('exportDataBtn').addEventListener('click', function () {
    download('bookme-data.json', JSON.stringify(Core.syncPayload(state), null, 2), 'application/json');
    toast('Data exported. Keep this file somewhere safe.');
  });
  $('importDataInput').addEventListener('change', function (event) {
    var file = event.target.files[0];
    if (!file) return;
    file.text().then(function (text) {
      var parsed = JSON.parse(text);
      if (!Core.isValidPayload(parsed)) throw new Error('bad shape');
      state = Core.applyRemote(state, parsed);
      save(); renderAll();
      toast('Data imported: ' + state.entries.length + ' entries, ' +
        state.chapters.length + ' chapters.');
    }).catch(function () {
      toast('That file is not a Book Me export. Nothing was changed.');
    });
    event.target.value = '';
  });

  $('deleteAllBtn').addEventListener('click', function () {
    if (!window.confirm('Delete every entry and chapter on this device? Copies in your Drive are not touched. This cannot be undone.')) return;
    var keep = { driveClientId: state.settings.driveClientId, whisperEndpoint: state.settings.whisperEndpoint };
    state = Core.emptyState();
    Object.assign(state.settings, keep);
    save(false);
    renderAll();
    $('onboardOverlay').hidden = false;
    toast('All local data deleted.');
  });

  /* ---------- onboarding ---------- */
  function finishOnboarding(withSamples) {
    state.profile = {
      name: $('obName').value.trim(),
      bookTitle: $('obTitle').value.trim() || 'My Book'
    };
    state.settings.lang = $('obLang').value;
    state.settings.style = $('obStyle').value;
    $('onboardOverlay').hidden = true;
    save(false);
    renderAll();
    if (withSamples) loadSamples();
    showScreen('today');
    $('entryText').focus();
  }
  $('obStartBtn').addEventListener('click', function () { finishOnboarding(false); });
  $('obSamplesBtn').addEventListener('click', function () { finishOnboarding(true); });

  /* ---------- boot ---------- */
  function renderAll() {
    applyTheme();
    renderToday();
    renderJournal();
    renderBook();
    renderSettings();
  }
  renderAll();
  renderSpeechSupport();
  setSync('local');
  if (!state.profile) $('onboardOverlay').hidden = false;

  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
    navigator.serviceWorker.register('sw.js').catch(function () { /* offline shell is a bonus */ });
  }
})();
