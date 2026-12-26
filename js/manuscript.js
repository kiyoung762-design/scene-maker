/* 씬메이커 — 원고지 조판 엔진 (200자 원고지: 가로 20칸 × 세로 10줄 / 400자: 20칸 × 20줄)
   대본 블록(씬 헤딩·지문·인물명·대사·괄호 지시·전환)을 한 글자 = 한 칸으로 흘려 종이에 배치한다.
   · 문단 첫 줄 들여쓰기 (지문 1칸 · 대사 1칸 · 인물명 6칸 · 괄호 4칸 · 전환 10칸 · 헤딩 0칸)
   · 행두 금칙 문장부호(.,!?…” 등)는 줄 첫 칸에 오지 않게 앞 칸에 붙여 조판
   · 씬 헤딩 앞에는 한 줄을 띄워 씬 전환이 종이에서도 또렷하게 보이게 한다 */
(function () {
  'use strict';

  var FORBID_LEAD = '.,!?;:%)]}」』”’…~·';
  var FORBID_TAIL = '([{「『“‘';

  function isForbidLead(ch) { return FORBID_LEAD.indexOf(ch) >= 0; }
  function isForbidTail(ch) { return FORBID_TAIL.indexOf(ch) >= 0; }

  // items: [{ text, indent, kind }] → { sheets: [[row[cols]]], cells, chars, charsNoSpace }
  function layout(items, cols, rowsPerSheet) {
    cols = cols || 20; rowsPerSheet = rowsPerSheet || 10;
    var grid = [];       // rows of arrays (length cols) of string cells
    var row = -1, col = 0;
    var chars = 0, charsNoSpace = 0;

    function newRow(startCol) { row++; col = startCol || 0; grid[row] = []; }

    items.forEach(function (it, idx) {
      var text = String(it.text == null ? '' : it.text).replace(/\r/g, '').replace(/\t/g, ' ');
      if (!text.trim()) return;
      var kind = it.kind || 'action';
      if (kind === 'heading' && idx > 0 && grid.length) newRow(0); // 씬 전환 앞 빈 줄
      var indent = Math.max(0, Math.min(cols - 2, it.indent || 0));
      newRow(indent);
      for (var i = 0; i < text.length; i++) {
        var ch = text.charAt(i);
        if (ch === '\n') { newRow(0); continue; }
        chars++;
        if (ch !== ' ') charsNoSpace++;
        if (col >= cols) newRow(0); // 다음 줄 이어쓰기(들여쓰기 없음)

        // 줄 첫 칸에 오면 안 되는 문장부호는 앞 줄 마지막 칸에 붙여 넣는다
        if (col === 0 && row > 0 && isForbidLead(ch)) {
          var prow = grid[row - 1];
          if (prow && prow.length) { prow[prow.length - 1] = String(prow[prow.length - 1] || '') + ch; }
          else { grid[row][0] = ch; col = 1; }
          continue;
        }
        // 다음 글자가 행두 금칙 문장부호이고 지금이 줄의 마지막 칸이면 두 글자를 한 칸에
        var next = text.charAt(i + 1);
        if (col === cols - 1 && next && isForbidLead(next)) {
          grid[row][col] = ch + next; col++; i++;
          if (next !== ' ') { chars++; if (next !== ' ') charsNoSpace++; }
          continue;
        }
        // 여는 괄호는 줄 끝에 홀로 남기지 않는다
        if (col === cols - 1 && next && ch !== ' ' && isForbidTail(ch)) {
          grid[row][col] = ch + next; col++; i++;
          chars++; charsNoSpace++;
          continue;
        }
        grid[row][col] = ch;
        col++;
      }
    });

    // 빈 칸 채우기 + 시트 분할
    var sheets = [];
    var totalRows = grid.length;
    for (var r = 0; r < totalRows; r += rowsPerSheet) {
      var sheet = [];
      for (var rr = 0; rr < rowsPerSheet; rr++) {
        var src = grid[r + rr];
        var line = [];
        for (var c = 0; c < cols; c++) line.push(src && src[c] != null ? src[c] : '');
        sheet.push(line);
      }
      sheets.push(sheet);
    }
    if (!sheets.length) sheets.push([makeEmptyRow(cols, rowsPerSheet)]);
    return { sheets: sheets, usedRows: totalRows, chars: chars, charsNoSpace: charsNoSpace, perSheet: cols * rowsPerSheet };
  }

  function makeEmptyRow(cols, rowsPerSheet) {
    var sheet = [];
    for (var rr = 0; rr < rowsPerSheet; rr++) {
      var line = []; for (var c = 0; c < cols; c++) line.push('');
      sheet.push(line);
    }
    return sheet;
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  // 시트 1장 HTML
  function sheetHTML(sheet, idx, total, meta) {
    meta = meta || {};
    var cols = sheet[0] ? sheet[0].length : 20;
    var h = '<section class="ms-sheet" data-sheet="' + (idx + 1) + '">';
    h += '<div class="ms-sheet-head"><span class="ms-sheet-title">' + esc(meta.title || '') + '</span>';
    h += '<span class="ms-sheet-no">' + esc(meta.sizeLabel || '') + ' · ' + esc(meta.ofLabel ? meta.ofLabel.replace('{i}', idx + 1).replace('{t}', total) : (idx + 1) + '/' + total) + '</span></div>';
    h += '<div class="ms-grid" style="grid-template-columns:repeat(' + cols + ',minmax(0,1fr))">';
    sheet.forEach(function (line, ri) {
      line.forEach(function (cell, ci) {
        var cls = 'ms-cell';
        if (cell) { cls += ' on'; if (String(cell).length > 1) cls += ' two'; }
        if (ci === cols - 1) cls += ' last';
        if (ri === 0) cls += ' top';
        h += '<i class="' + cls + '">' + esc(cell) + '</i>';
      });
    });
    h += '</div>';
    h += '<div class="ms-sheet-foot"><span class="ms-foot-line"></span><span class="ms-foot-no">No. ' + esc(String(idx + 1).padStart(3, '0')) + '</span></div>';
    h += '</section>';
    return h;
  }

  function docHTML(res, meta) {
    meta = meta || {};
    var total = res.sheets.length;
    var h = '<div class="ms-doc ms-' + esc(meta.paper || 'classic') + ' ms-' + esc(meta.size || 200) + '">';
    res.sheets.forEach(function (sheet, i) { h += sheetHTML(sheet, i, total, meta); });
    h += '</div>';
    return h;
  }

  window.SM_MANUSCRIPT = { layout: layout, sheetHTML: sheetHTML, docHTML: docHTML, isForbidLead: isForbidLead };
})();
