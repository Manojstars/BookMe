/* Book Me — Google Drive sync (drive.file scope only).
   The app can only see files it created itself. No secrets in client code:
   OAuth uses a public web client ID + Google Identity Services token flow. */
(function () {
  'use strict';
  var Core = window.BookMeCore;
  var SCOPE = 'https://www.googleapis.com/auth/drive.file';
  var API = 'https://www.googleapis.com/drive/v3';
  var UPLOAD = 'https://www.googleapis.com/upload/drive/v3';

  var tokenClient = null;
  var accessToken = null;
  var folderId = null;
  var dataFileId = null;

  function loadGis() {
    return new Promise(function (resolve, reject) {
      if (window.google && window.google.accounts && window.google.accounts.oauth2) return resolve();
      var s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.onload = resolve;
      s.onerror = function () { reject(new Error('Could not load Google sign-in. Check your connection and retry.')); };
      document.head.appendChild(s);
    });
  }

  function requestToken(clientId) {
    return loadGis().then(function () {
      return new Promise(function (resolve, reject) {
        tokenClient = window.google.accounts.oauth2.initTokenClient({
          client_id: clientId,
          scope: SCOPE,
          callback: function (resp) {
            if (resp && resp.access_token) { accessToken = resp.access_token; resolve(accessToken); }
            else reject(new Error('Google sign-in did not complete. Try Connect again.'));
          },
          error_callback: function () {
            reject(new Error('Google sign-in was closed or blocked. Allow popups for this site and retry.'));
          }
        });
        tokenClient.requestAccessToken({ prompt: '' });
      });
    });
  }

  function api(path, options) {
    options = options || {};
    options.headers = Object.assign({ Authorization: 'Bearer ' + accessToken }, options.headers || {});
    return fetch(path, options).then(function (res) {
      if (res.status === 401) { accessToken = null; throw new Error('Drive session expired. Connect again to continue syncing.'); }
      if (!res.ok) {
        return res.text().then(function (t) {
          throw new Error('Drive request failed (' + res.status + '). ' + t.slice(0, 160));
        });
      }
      return res;
    });
  }

  function listFiles(query) {
    var url = API + '/files?q=' + encodeURIComponent(query) +
      '&fields=files(id,name,modifiedTime)&pageSize=50';
    return api(url).then(function (r) { return r.json(); }).then(function (j) { return j.files || []; });
  }

  function createFile(name, mimeType, parents, content) {
    if (content == null) {
      return api(API + '/files?fields=id,name', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name, mimeType: mimeType, parents: parents })
      }).then(function (r) { return r.json(); });
    }
    var boundary = 'bookme-' + Math.random().toString(36).slice(2);
    var body =
      '--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' +
      JSON.stringify({ name: name, mimeType: mimeType, parents: parents }) +
      '\r\n--' + boundary + '\r\nContent-Type: ' + mimeType + '\r\n\r\n' + content +
      '\r\n--' + boundary + '--';
    return api(UPLOAD + '/files?uploadType=multipart&fields=id,name', {
      method: 'POST',
      headers: { 'Content-Type': 'multipart/related; boundary=' + boundary },
      body: body
    }).then(function (r) { return r.json(); });
  }

  function updateFile(fileId, mimeType, content) {
    return api(UPLOAD + '/files/' + fileId + '?uploadType=media', {
      method: 'PATCH',
      headers: { 'Content-Type': mimeType },
      body: content
    }).then(function (r) { return r.json(); });
  }

  function downloadFile(fileId) {
    return api(API + '/files/' + fileId + '?alt=media').then(function (r) { return r.text(); });
  }

  function ensureFolder() {
    if (folderId) return Promise.resolve(folderId);
    return listFiles("name = 'BookMe' and mimeType = 'application/vnd.google-apps.folder' and trashed = false")
      .then(function (files) {
        if (files.length) { folderId = files[0].id; return folderId; }
        return createFile('BookMe', 'application/vnd.google-apps.folder', ['root'], null)
          .then(function (f) { folderId = f.id; return folderId; });
      });
  }

  function findDataFile() {
    return ensureFolder().then(function (fid) {
      return listFiles("name = 'bookme-data.json' and '" + fid + "' in parents and trashed = false");
    }).then(function (files) {
      dataFileId = files.length ? files[0].id : null;
      return dataFileId;
    });
  }

  function readRemote() {
    return findDataFile().then(function (id) {
      if (!id) return null;
      return downloadFile(id).then(function (text) {
        try { return JSON.parse(text); } catch (e) { return null; }
      });
    });
  }

  function backupRemote() {
    if (!dataFileId) return Promise.resolve();
    return downloadFile(dataFileId).then(function (text) {
      var stamp = new Date().toISOString().replace(/[:.]/g, '-');
      return createFile('bookme-data-backup-' + stamp + '.json', 'application/json', [folderId], text);
    }).catch(function () { /* backup is best-effort; sync continues */ });
  }

  function upsertChapterFiles(state) {
    var approved = state.chapters.filter(function (c) { return c.approved; });
    if (!approved.length) return Promise.resolve();
    return listFiles("'" + folderId + "' in parents and mimeType = 'text/markdown' and trashed = false")
      .then(function (files) {
        var byName = {};
        files.forEach(function (f) { byName[f.name] = f.id; });
        var chain = Promise.resolve();
        approved.forEach(function (chapter) {
          chain = chain.then(function () {
            var name = 'chapter-' + chapter.id + '.md';
            var content = Core.chapterMarkdown(
              chapter,
              state.profile && state.profile.bookTitle,
              state.profile && state.profile.name
            );
            return byName[name]
              ? updateFile(byName[name], 'text/markdown', content)
              : createFile(name, 'text/markdown', [folderId], content);
          });
        });
        return chain;
      });
  }

  /* Full sync. callbacks: onStatus(state, message). Returns promise of
     {action:'push'|'pull'|'same', state} — state is the (possibly updated) local state. */
  function sync(state, onStatus) {
    if (!accessToken) return Promise.reject(new Error('Not connected to Drive.'));
    onStatus('syncing', 'Syncing with your Drive…');
    return readRemote().then(function (remote) {
      var decision = Core.syncDecision(state, remote);
      if (decision === 'pull') {
        var next = Core.applyRemote(state, remote);
        onStatus('synced', 'Loaded the newer copy from your Drive.');
        return { action: 'pull', state: next };
      }
      if (decision === 'same') {
        onStatus('synced', 'Already in sync.');
        return { action: 'same', state: state };
      }
      var payload = JSON.stringify(Core.syncPayload(state), null, 2);
      return backupRemote().then(function () {
        return dataFileId
          ? updateFile(dataFileId, 'application/json', payload)
          : createFile('bookme-data.json', 'application/json', [folderId], payload)
              .then(function (f) { dataFileId = f.id; });
      }).then(function () {
        return upsertChapterFiles(state);
      }).then(function () {
        onStatus('synced', 'Saved to your Drive at ' +
          new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) + '.');
        return { action: 'push', state: state };
      });
    }).catch(function (err) {
      onStatus('error', err.message + ' Your entries are safe on this device.');
      throw err;
    });
  }

  function connect(clientId, state, onStatus) {
    if (!clientId) {
      return Promise.reject(new Error(
        'Add the Google OAuth client ID first (Settings, one-time setup in the README).'));
    }
    onStatus('syncing', 'Opening Google sign-in…');
    return requestToken(clientId).then(function () {
      return sync(state, onStatus);
    });
  }

  function disconnect() {
    if (accessToken && window.google && window.google.accounts) {
      window.google.accounts.oauth2.revoke(accessToken, function () {});
    }
    accessToken = null; folderId = null; dataFileId = null;
  }

  window.BookMeDrive = {
    connect: connect,
    sync: sync,
    disconnect: disconnect,
    isConnected: function () { return !!accessToken; }
  };
})();
