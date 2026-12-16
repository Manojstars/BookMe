/* Read Me — Speak. AI makes your book.
   Two screens only: Speak (big mic) and My Book. Everything else —
   transcription, classification, rewriting, Drive sync — is invisible.
   Data: this device + user's own Drive (bookme-data.json, v0.1-compatible). */
(function () {
  'use strict';
  var Core = window.BookMeCore;
  var LS_KEY = 'bookme.v1'; /* unchanged: v0.1/v0.2 data loads and migrates */
  var $ = function (id) { return document.getElementById(id); };

  var state = load();
  var toastTimer = null;
  var syncTimer = null;

  function load() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (raw) return Core.migrateState(JSON.parse(raw));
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
    $('toastText').textContent = message;
    var btn = $('toastAction');
    if (actionLabel) {
      btn.hidden = false; btn.textContent = actionLabel;
      btn.onclick = function () { hideToast(); actionFn && actionFn(); };
    } else btn.hidden = true;
    $('toast').hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, 7000);
  }
  function hideToast() { $('toast').hidden = true; }

  /* ---------- Drive (status lives in Settings only) ---------- */
  function setSync(stateName, message) {
    if (message) $('driveStatus').textContent = message;
    var connected = window.BookMeDrive.isConnected();
    $('syncNowBtn').hidden = !connected;
    $('disconnectDriveBtn').hidden = !connected;
    $('connectDriveBtn').textContent = connected ? 'Reconnect Google Drive' : 'Connect Google Drive';
  }

  function runSync() {
    return window.BookMeDrive.sync(state, setSync).then(function (result) {
      if (result.action === 'pull') {
        state = Core.migrateState(result.state);
        save(false);
        renderAll();
        toast('Loaded the newer copy from your Drive.');
      }
    }).catch(function () { /* status already shown in Settings */ });
  }

  /* ---------- two screens ---------- */
  function showScreen(name) {
    $('screen-speak').hidden = name !== 'speak';
    $('screen-book').hidden = name !== 'book';
    document.querySelectorAll('.tab').forEach(function (t) {
      if (t.dataset.screen === name) t.setAttribute('aria-current', 'page');
      else t.removeAttribute('aria-current');
    });
    window.scrollTo({ top: 0 });
  }
  document.querySelectorAll('.tab').forEach(function (t) {
    t.addEventListener('click', function () { showScreen(t.dataset.screen); });
  });
  $('emptyMicBtn').addEventListener('click', function () { showScreen('speak'); });

  /* ---------- settings sheet ---------- */
  var settingsReturnFocus = null;
  function openSettings() {
    settingsReturnFocus = document.activeElement;
    $('settingsOverlay').hidden = false;
    $('settingsClose').focus();
  }
  function closeSettings() {
    $('settingsOverlay').hidden = true;
    if (settingsReturnFocus) settingsReturnFocus.focus();
  }
  $('settingsBtn').addEventListener('click', openSettings);
  $('settingsClose').addEventListener('click', closeSettings);
  $('settingsOverlay').addEventListener('click', function (e) {
    if (e.target === $('settingsOverlay')) closeSettings();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !$('settingsOverlay').hidden) closeSettings();
  });

  /* ---------- theme + language ---------- */
  function applyTheme() {
    document.documentElement.dataset.theme = state.settings.theme || 'auto';
    $('themeBtn').textContent = 'Theme: ' + (state.settings.theme || 'auto');
  }
  $('themeBtn').addEventListener('click', function () {
    var order = ['auto', 'light', 'dark'];
    state.settings.theme = order[(order.indexOf(state.settings.theme) + 1) % order.length];
    applyTheme(); save(false);
  });
  function setLang(lang) {
    state.settings.lang = lang;
    $('speechLang').value = lang;
    $('setLang').value = lang;
    save(false);
  }
  $('speechLang').addEventListener('change', function () { setLang($('speechLang').value); });
  $('setLang').addEventListener('change', function () { setLang($('setLang').value); });

  /* ---------- speak: big mic, live transcript, Done ---------- */
  var recognition = null;
  var listening = false;
  var paused = false;

  function speechSupported() {
    return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  function renderMic() {
    var btn = $('bigMicBtn');
    btn.setAttribute('aria-pressed', String(listening && !paused));
    btn.setAttribute('aria-label', listening ? (paused ? 'Resume speaking' : 'Pause') : 'Start speaking');
    $('micLabel').textContent = listening ? (paused ? 'Paused' : 'Listening…') : 'Speak';
    $('micStatus').textContent = listening
      ? (paused ? 'Paused. Tap the mic to keep telling, or Done to add it to your book.'
                : 'Tell your story. Tap Done when you finish.')
      : 'Tap the mic and tell your story.';
  }

  function showCompose() { $('composeBox').hidden = false; }
  function hideCompose() {
    $('composeBox').hidden = true;
    $('storyText').value = '';
    $('interimText').textContent = '';
    $('composeError').hidden = true;
  }

  function startListening() {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;
    showCompose();
    paused = false;
    recognition = new SR();
    recognition.lang = state.settings.lang;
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
        var box = $('storyText');
        box.value = (box.value ? box.value.replace(/\s+$/, '') + ' ' : '') + final.trim() + ' ';
      }
      $('interimText').textContent = interim ? 'Hearing: ' + interim : '';
    };
    recognition.onerror = function (event) {
      if (paused) return;
      var messages = {
        'not-allowed': 'Microphone permission was denied. Allow the microphone in your browser settings, or type instead.',
        'no-speech': 'No speech heard. Tap the mic and try again, closer this time.',
        'network': 'Dictation needs a connection in this browser. Type your story instead.',
        'language-not-supported': 'That language is not available for dictation on this device. Try another, or type.'
      };
      stopListening();
      $('micStatus').textContent = messages[event.error] ||
        'Dictation stopped. Your words so far are kept — tap the mic to continue, or Done.';
    };
    recognition.onend = function () {
      if (listening && !paused) {
        /* Browser ended the session (silence/timeout): keep the words,
           wait for the user to tap the mic again or press Done. */
        listening = false;
        paused = false;
        recognition = null;
        $('interimText').textContent = '';
        renderMic();
        if ($('storyText').value.trim()) {
          $('micStatus').textContent = 'Tap the mic to keep telling, or Done to add it to your book.';
        }
      }
    };
    try {
      recognition.start();
      listening = true;
      renderMic();
    } catch (e) {
      recognition = null;
      listening = false;
      renderMic();
      $('micStatus').textContent = 'Dictation could not start. Type your story instead.';
    }
  }

  function stopListening() {
    listening = false;
    paused = false;
    if (recognition) { try { recognition.stop(); } catch (e) {} recognition = null; }
    $('interimText').textContent = '';
    renderMic();
  }

  $('bigMicBtn').addEventListener('click', function () {
    if (!speechSupported()) {
      showCompose();
      $('storyText').focus();
      $('micStatus').textContent = 'This browser has no built-in dictation. Type your story below.';
      return;
    }
    if (listening && !paused) {
      paused = true;
      if (recognition) { try { recognition.stop(); } catch (e) {} }
      $('interimText').textContent = '';
      renderMic();
      return;
    }
    startListening();
  });

  $('typeBtn').addEventListener('click', function () {
    showCompose();
    $('storyText').focus();
  });

  $('cancelBtn').addEventListener('click', function () {
    stopListening();
    hideCompose();
    renderMic();
  });

  /* Done: save the story AND write it into the book, in one step. */
  $('doneBtn').addEventListener('click', function () {
    var text = $('storyText').value.trim();
    var err = $('composeError');
    if (!text) {
      err.textContent = 'Tell a few lines first — even one sentence becomes a chapter.';
      err.hidden = false;
      return;
    }
    err.hidden = true;
    stopListening();
    var result = Core.addStory(state, text);
    hideCompose();
    renderMic();
    save();
    renderBook();
    toast('Added to your book.', 'Read it', function () { showScreen('book'); });
    return result;
  });

  /* ---------- my book ---------- */
  function bookChapters() {
    var entryDate = {};
    state.entries.forEach(function (e) { entryDate[e.id] = e.date; });
    return state.chapters.filter(function (c) { return c.approved; })
      .slice().sort(function (a, b) {
        var da = (a.entryIds && entryDate[a.entryIds[0]]) || a.createdAt || '';
        var db = (b.entryIds && entryDate[b.entryIds[0]]) || b.createdAt || '';
        return String(da).localeCompare(String(db));
      });
  }

  function renderBook() {
    var title = (state.profile && state.profile.bookTitle) || 'My Book';
    var author = (state.profile && state.profile.name) || '';
    $('bookHeading').textContent = title;
    $('bookBy').textContent = author ? 'by ' + author : '';
    var chapters = bookChapters();
    $('bookEmpty').hidden = chapters.length > 0;
    $('downloadPdfBtn').hidden = chapters.length === 0;
    var byId = {};
    state.entries.forEach(function (e) { byId[e.id] = e; });
    $('chaptersList').innerHTML = chapters.map(function (c) {
      var originals = (c.entryIds || []).map(function (id) { return byId[id]; })
        .filter(Boolean)
        .map(function (e) {
          return '<p class="original-date">' + Core.escapeHtml(Core.formatDate(e.date)) + '</p>' +
            '<p>' + Core.escapeHtml(e.text) + '</p>';
        }).join('');
      var paras = c.body.split(/\n\n+/).map(function (p) {
        return '<p>' + Core.escapeHtml(p).replace(/\n/g, '<br>') + '</p>';
      }).join('');
      return '<article class="chapter" data-id="' + c.id + '">' +
        '<h2>' + Core.escapeHtml(c.title) + '</h2>' +
        (c.subtitle ? '<p class="sub">' + Core.escapeHtml(c.subtitle) + '</p>' : '') +
        '<div class="chapter-body">' + paras + '</div>' +
        (originals
          ? '<details class="original"><summary>What I said</summary>' +
            '<div class="original-box">' + originals + '</div></details>'
          : '') +
        '<button class="text-btn delete-chapter" data-action="delete" type="button">Delete chapter</button>' +
        '</article>';
    }).join('');
  }

  $('chaptersList').addEventListener('click', function (event) {
    var btn = event.target.closest('[data-action="delete"]');
    if (!btn) return;
    var id = btn.closest('.chapter').dataset.id;
    var chapter = state.chapters.filter(function (c) { return c.id === id; })[0];
    if (!chapter) return;
    chapter.approved = false; /* kept in data so it is never auto re-added */
    save();
    renderBook();
    toast('Chapter deleted.', 'Undo', function () {
      chapter.approved = true;
      save();
      renderBook();
    });
  });

  $('downloadPdfBtn').addEventListener('click', function () {
    var chapters = bookChapters();
    if (!chapters.length) return;
    var title = (state.profile && state.profile.bookTitle) || 'My Book';
    var author = (state.profile && state.profile.name) || '';
    $('printArea').innerHTML = '<h1>' + Core.escapeHtml(title) + '</h1>' +
      (author ? '<p class="author">by ' + Core.escapeHtml(author) + '</p>' : '') +
      chapters.map(function (c) {
        return '<section><h2>' + Core.escapeHtml(c.title) + '</h2>' +
          (c.subtitle ? '<p class="sub">' + Core.escapeHtml(c.subtitle) + '</p>' : '') +
          c.body.split(/\n\n+/).map(function (p) {
            return '<p>' + Core.escapeHtml(p).replace(/\n/g, '<br>') + '</p>';
          }).join('') + '</section>';
      }).join('');
    window.print();
  });

  /* ---------- settings: Drive, data, delete ---------- */
  function renderSettings() {
    $('setLang').value = state.settings.lang;
    $('speechLang').value = state.settings.lang;
    $('driveClientId').value = state.settings.driveClientId || '';
    setSync(window.BookMeDrive.isConnected() ? 'synced' : 'local',
      window.BookMeDrive.isConnected() ? undefined
        : 'Not connected. Your book stays on this device.');
  }

  $('connectDriveBtn').addEventListener('click', function () {
    state.settings.driveClientId = $('driveClientId').value.trim();
    save(false);
    window.BookMeDrive.connect(state.settings.driveClientId, state, setSync)
      .then(function (result) {
        if (result.action === 'pull') {
          state = Core.migrateState(result.state);
          save(false);
          renderAll();
        }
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
    setSync('local', 'Disconnected. Your book stays on this device; copies already in Drive remain yours.');
    toast('Drive disconnected.');
  });

  function download(name, content, type) {
    var blob = new Blob([content], { type: type });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 400);
  }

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
      save();
      renderAll();
      toast('Imported. Your book has ' + bookChapters().length +
        (bookChapters().length === 1 ? ' chapter.' : ' chapters.'));
    }).catch(function () {
      toast('That file is not a Read Me export. Nothing was changed.');
    });
    event.target.value = '';
  });

  $('deleteAllBtn').addEventListener('click', function () {
    if (!window.confirm('Delete your whole book on this device? Copies in your Drive are not touched. This cannot be undone.')) return;
    var keep = { driveClientId: state.settings.driveClientId, whisperEndpoint: state.settings.whisperEndpoint };
    stopListening();
    hideCompose();
    state = Core.emptyState();
    Object.assign(state.settings, keep);
    save(false);
    closeSettings();
    renderAll();
    showScreen('speak');
    $('firstRunOverlay').hidden = false;
    toast('All local data deleted.');
  });

  /* ---------- first run: name + book title, skippable ---------- */
  function finishFirstRun(skipped) {
    state.profile = {
      name: skipped ? '' : $('frName').value.trim(),
      bookTitle: skipped ? 'My Book' : ($('frTitle').value.trim() || 'My Book'),
      pronoun: 'they', eras: []
    };
    $('firstRunOverlay').hidden = true;
    save(false);
    renderAll();
  }
  $('frStartBtn').addEventListener('click', function () { finishFirstRun(false); });
  $('frSkipBtn').addEventListener('click', function () { finishFirstRun(true); });

  /* ---------- boot ---------- */
  function renderAll() {
    applyTheme();
    renderBook();
    renderSettings();
    renderMic();
  }
  renderAll();
  if (!speechSupported()) {
    $('micStatus').textContent = 'Tap the mic to type your story. Dictation needs Chrome.';
  }
  if (!state.profile) $('firstRunOverlay').hidden = false;

  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
    navigator.serviceWorker.register('sw.js').catch(function () { /* offline shell is a bonus */ });
  }
})();
