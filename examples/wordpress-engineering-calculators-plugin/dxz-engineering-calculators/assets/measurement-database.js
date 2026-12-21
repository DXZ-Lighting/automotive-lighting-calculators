/* Progressive enhancement for the DXZ Public Light Measurement Database page.
 * Zero network requests. All table rows are already rendered in static HTML.
 * Mounts filter controls and Copy Citation button dynamically into KSES-safe
 * <div> placeholders so WordPress wp_kses_post() cannot strip <input>/<select>/<button>.
 */
(function () {
  'use strict';
  var root = document.querySelector('.dxz-measurement-db');
  if (!root) return;

  function el(tag, attrs, text) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') node.className = attrs[k];
        else node.setAttribute(k, attrs[k]);
      });
    }
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function makeSelect(id, labelText, options) {
    var group = el('div', { class: 'dxz-db-filter-group' });
    group.appendChild(el('label', { for: id }, labelText));
    var sel = el('select', { id: id });
    options.forEach(function (pair) {
      sel.appendChild(el('option', { value: pair[0] }, pair[1]));
    });
    group.appendChild(sel);
    return { group: group, control: sel };
  }

  // 1. Mount filter bar if placeholder exists and controls are not already rendered
  var table = document.getElementById('dxz-db-photometric-table');
  var mount = document.getElementById('dxz-db-filters-mount');
  if (mount && table && !document.getElementById('dxz-db-search')) {
    var bar = el('div', {
      class: 'dxz-db-filters',
      role: 'search',
      'aria-label': 'Filter photometric measurements'
    });

    var searchGroup = el('div', { class: 'dxz-db-filter-group' });
    searchGroup.appendChild(el('label', { for: 'dxz-db-search' }, 'Search model / SKU'));
    var searchInput = el('input', {
      id: 'dxz-db-search',
      type: 'search',
      placeholder: 'e.g. 9R04, 45C04, Flood, Spot\u2026',
      autocomplete: 'off'
    });
    searchGroup.appendChild(searchInput);
    bar.appendChild(searchGroup);

    bar.appendChild(makeSelect('dxz-db-tier', 'Evidence tier', [
      ['all', 'All records (54)'],
      ['counted', 'Counted 39 measured'],
      ['lab', 'Tier A \u00b7 Lab reports (20)'],
      ['guide', 'Tier B1 \u00b7 Guide tables (28+)'],
      ['weak', 'Tier C \u00b7 Conditional (6)']
    ]).group);

    bar.appendChild(makeSelect('dxz-db-beam', 'Beam pattern', [
      ['all', 'All beam types'],
      ['spot', 'Spot'],
      ['flood', 'Flood'],
      ['combo', 'Combo'],
      ['safety', 'Safety / Red']
    ]).group);

    bar.appendChild(makeSelect('dxz-db-linked', 'Product page', [
      ['all', 'All models'],
      ['yes', 'Verified product URL']
    ]).group);

    var countNode = el('div', {
      class: 'dxz-db-filter-count',
      id: 'dxz-db-count',
      'aria-live': 'polite'
    }, 'Showing 54 of 54 records');
    bar.appendChild(countNode);

    mount.textContent = '';
    mount.appendChild(bar);
  }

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

  // 2. Mount Copy Citation button if placeholder exists
  var copyMount = document.getElementById('dxz-db-copy-mount');
  if (copyMount && !document.getElementById('dxz-db-copy-citation')) {
    var p = el('p');
    p.appendChild(el('button', {
      type: 'button',
      class: 'dxz-db-btn',
      id: 'dxz-db-copy-citation'
    }, 'Copy citation'));
    copyMount.textContent = '';
    copyMount.appendChild(p);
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
