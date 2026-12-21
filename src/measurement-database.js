/* Progressive enhancement for the DXZ Public Light Measurement Database page.
 * Zero network requests. All table rows are already rendered in static HTML.
 */
(function () {
  'use strict';
  var root = document.querySelector('.dxz-measurement-db');
  if (!root) return;

  var table = document.getElementById('dxz-db-photometric-table');
  var searchEl = document.getElementById('dxz-db-search');
  var tierEl = document.getElementById('dxz-db-tier');
  var beamEl = document.getElementById('dxz-db-beam');
  var linkedEl = document.getElementById('dxz-db-linked');
  var countEl = document.getElementById('dxz-db-count');

  if (table && (searchEl || tierEl || beamEl || linkedEl)) {
    var rows = Array.prototype.slice.call(table.querySelectorAll('tbody tr'));
    var total = rows.length;

    var applyFilter = function () {
      var q = searchEl ? searchEl.value.trim().toLowerCase() : '';
      var tier = tierEl ? tierEl.value : 'all';
      var beam = beamEl ? beamEl.value : 'all';
      var linked = linkedEl ? linkedEl.value : 'all';
      var shown = 0;

      rows.forEach(function (row) {
        var rTier = row.getAttribute('data-tier') || '';
        var rStatus = row.getAttribute('data-status') || '';
        var rBeam = row.getAttribute('data-beam') || '';
        var rLinked = row.getAttribute('data-linked') || '';
        var rSearch = row.getAttribute('data-search') || '';

        var ok = true;
        if (q && rSearch.indexOf(q) === -1) ok = false;
        if (ok && tier === 'counted' && rStatus !== 'measured_included') ok = false;
        else if (ok && tier === 'lab' && rTier !== 'A_inhouse_laboratory_report') ok = false;
        else if (ok && tier === 'guide' && rTier !== 'B1_official_guide_explicit_measured') ok = false;
        else if (ok && tier === 'weak' && rStatus !== 'weak_conditional_not_counted_strong') ok = false;

        if (ok && beam !== 'all' && rBeam !== beam) ok = false;
        if (ok && linked === 'yes' && rLinked !== 'yes') ok = false;

        row.hidden = !ok;
        if (ok) shown += 1;
      });

      if (countEl) {
        countEl.textContent = 'Showing ' + shown + ' of ' + total + ' records';
      }
    };

    if (searchEl) searchEl.addEventListener('input', applyFilter);
    if (tierEl) tierEl.addEventListener('change', applyFilter);
    if (beamEl) beamEl.addEventListener('change', applyFilter);
    if (linkedEl) linkedEl.addEventListener('change', applyFilter);
    applyFilter();
  }

  var copyBtn = document.getElementById('dxz-db-copy-citation');
  var citeText = document.getElementById('dxz-db-citation-text');
  if (copyBtn && citeText) {
    copyBtn.addEventListener('click', function () {
      var text = citeText.textContent.trim();
      var done = function () {
        var orig = copyBtn.getAttribute('data-label') || copyBtn.textContent;
        copyBtn.setAttribute('data-label', orig);
        copyBtn.textContent = 'Copied!';
        window.setTimeout(function () { copyBtn.textContent = orig; }, 2000);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () { /* ignore */ });
      } else {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', 'readonly');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); done(); } catch (e) { /* ignore */ }
        document.body.removeChild(ta);
      }
    });
  }
})();
