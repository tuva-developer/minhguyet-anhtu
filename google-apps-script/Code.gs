// Bound to the couple's Google Sheet. Use a dedicated tab; existing tabs stay intact.
function doPost(e) {
  var SPREADSHEET_ID = '131K8UbSR_ef9WEpdO6Flm-b2iVF7XQH_RFvUt1z2fYY';
  var TAB_NAME = 'Wedding Responses';
  var HEADERS = ['ID', 'Received at', 'Name', 'Attendance', 'Events', 'Guests', 'Wish', 'Show wish'];

  function json_(value) { return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON); }
  function textCell_(value) { return /^[=+\-@\t\r\n]/.test(value) ? "'" + value : value; }
  function sheet_() {
    var file = SpreadsheetApp.openById(SPREADSHEET_ID);
    var sheet = file.getSheetByName(TAB_NAME) || file.insertSheet(TAB_NAME);
    if (!sheet.getLastRow()) { sheet.appendRow(HEADERS); sheet.setFrozenRows(1); }
    var actual = sheet.getRange(1, 1, 1, HEADERS.length).getValues()[0];
    if (actual.join('|') !== HEADERS.join('|')) throw new Error('Unexpected columns');
    return sheet;
  }
  function valid_(item) {
    var ids = ['vu-quy', 'tan-hon', 'bao-hy'];
    return item && typeof item.id === 'string' && /^[a-zA-Z0-9-]{16,80}$/.test(item.id)
      && typeof item.name === 'string' && item.name.trim().length > 0 && item.name.length <= 80
      && ['yes', 'no'].indexOf(item.attendance) !== -1
      && typeof item.text === 'string' && item.text.length <= 1000
      && Array.isArray(item.events) && item.events.length <= 3 && item.events.every(function(id) { return ids.indexOf(id) !== -1; })
      && Number.isInteger(item.guests) && (item.attendance === 'yes' ? item.guests >= 1 && item.guests <= 10 && item.events.length > 0 : item.guests === 0 && item.events.length === 0);
  }

  var lock;
  try {
    var body = JSON.parse(e.postData.contents);
    var secret = PropertiesService.getScriptProperties().getProperty('WEDDING_SECRET');
    if (!secret || body.secret !== secret) return json_({ ok: false });
    if (['submit', 'list'].indexOf(body.action) === -1) return json_({ ok: false });
    if (body.action === 'submit' && !valid_(body.submission)) return json_({ ok: false });
    lock = LockService.getScriptLock();
    lock.waitLock(10000);
    var sheet = sheet_();
    if (body.action === 'list') {
      var rows = sheet.getLastRow() > 1 ? sheet.getRange(2, 1, sheet.getLastRow() - 1, HEADERS.length).getValues() : [];
      // Only names and wishes leave Google Sheets. Never return attendance data.
      var wishes = rows.filter(function(row) { return row[6] && String(row[7]).toLowerCase() === 'true'; }).reverse().map(function(row) {
        return { id: String(row[0]), name: String(row[2]), text: String(row[6]), date: Utilities.formatDate(new Date(row[1]), 'Asia/Bangkok', 'dd/MM/yyyy') };
      });
      return json_({ ok: true, wishes: wishes });
    }
    var item = body.submission;
    // Stable submission IDs make a retry safe even after a network timeout.
    var duplicate = sheet.getLastRow() > 1 && sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).createTextFinder(item.id).matchEntireCell(true).findNext();
    if (!duplicate) {
      var labels = { 'vu-quy': 'Lễ Vu Quy', 'tan-hon': 'Lễ Tân Hôn', 'bao-hy': 'Tiệc Báo Hỷ' };
      sheet.appendRow([item.id, new Date(), textCell_(item.name.trim()), item.attendance === 'yes' ? 'Tham dự' : 'Không tham dự', item.events.map(function(id) { return labels[id]; }).join(', '), item.guests, textCell_(item.text.trim()), Boolean(item.text.trim())]);
      SpreadsheetApp.flush();
    }
    return json_({ ok: true, id: item.id });
  } catch (error) { return json_({ ok: false }); }
  finally { if (lock && lock.hasLock()) lock.releaseLock(); }
}
