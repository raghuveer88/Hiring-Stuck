// Finding the columns the tool needs by their names, never their position.
// Headers are compared with normalizeHeader, so capitals, spaces and
// punctuation make no difference: "candidate_name" is "Candidate Name".
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('./normalize.js'), require('./messages.js'));
  } else {
    var ns = root.StuckTool = root.StuckTool || {};
    var api = factory(ns, ns);
    for (var k in api) ns[k] = api[k];
  }
})(this, function (normalize, messageModule) {
  'use strict';

  var fatal = messageModule.messages.fatal;
  // When one header could mean two fields, the field listed first takes it.
  var FIELDS = ['status', 'name', 'email', 'statusDate', 'manager', 'job', 'score', 'phone'];

  // mapColumns(['Candidate Name', 'Status', ...], settings)
  //   -> { found: { name: 0, status: 1, ... }, headers, ignored, repeated, fatal }
  // repeated: [{ field, header }] for a second column that means a field already
  // found (two Status columns): the first one is used and she is told.
  function mapColumns(headerRow, settings) {
    var names = (settings && settings.columns) || {};
    var lookup = buildLookup(names);
    var headers = (headerRow || []).map(normalize.cleanDisplay);
    var found = {};
    var ignored = [];
    var repeated = [];
    headers.forEach(function (header, index) {
      var field = lookup[normalize.normalizeHeader(header)];
      if (field && found[field] === undefined) found[field] = index;
      else if (field) repeated.push({ field: field, header: header });
      else if (header !== '') ignored.push(header);
    });
    return { found: found, headers: headers, ignored: ignored, repeated: repeated, fatal: findFatal(found, headers, names) };
  }

  // { 'candidatename': 'name', 'email': 'email', ... }
  function buildLookup(names) {
    var lookup = {};
    FIELDS.forEach(function (field) {
      (names[field] || []).forEach(function (columnName) {
        var key = normalize.normalizeHeader(columnName);
        if (key !== '' && lookup[key] === undefined) lookup[key] = field;
      });
    });
    return lookup;
  }

  // The tool stops only when the file cannot answer the question at all
  // (DEFINITION decision 13). Status is checked first.
  function findFatal(found, headers, names) {
    var columnsFound = headers.filter(function (header) { return header !== ''; });
    if (found.status === undefined) {
      return fatal.noStatusColumn(columnsFound, (names.status || []).slice());
    }
    if (found.name === undefined && found.email === undefined) {
      return fatal.noNameOrEmail(columnsFound, (names.name || []).concat(names.email || []));
    }
    if (found.statusDate === undefined) {
      return fatal.noStatusDateColumn(columnsFound, (names.statusDate || []).slice());
    }
    return null;
  }

  return { mapColumns: mapColumns };
});
