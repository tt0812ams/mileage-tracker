// 走行距離記録アプリ本体。カレンダー表示・日付ごとの記録入力を行う。
let currentMonth = startOfMonth(new Date());
let currentEditingDate = null;
// レンタカーに切り替える直前まで「走行前の距離」に入っていた自分の車の距離。
// レンタカー選択中に保存すると、この値が entry.homeCarryBefore として記録される。
let savedHomeCarryBefore = null;
// プライベート申請モード。ON=仕事/個人を分けて記録・集計する(従来の挙動、初期値)。
// OFF=個人利用がなくなり、個人の合計km表示や「個人」選択肢を隠す。
let privateMode = true;

// ---------- ユーティリティ ----------
function pad2(n) {
  return String(n).padStart(2, "0");
}
function toDateStr(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
function startOfMonth(d) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}
function addMonths(d, n) {
  return new Date(d.getFullYear(), d.getMonth() + n, 1);
}
function daysInMonth(d) {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
}
function formatMonthLabel(d) {
  return `${d.getFullYear()}年${d.getMonth() + 1}月`;
}
function formatEntryDateLabel(dateStr) {
  const [y, m, day] = dateStr.split("-").map(Number);
  return `${y}年${m}月${day}日`;
}
// 平日は仕事、土日祝日は個人をデフォルトの用途とする
function defaultUsageForDate(dateStr) {
  const [y, m, day] = dateStr.split("-").map(Number);
  const weekday = new Date(y, m - 1, day).getDay();
  const isHoliday = Boolean(getJapanHolidays(y)[dateStr]);
  return weekday === 0 || weekday === 6 || isHoliday ? "personal" : "business";
}

// ---------- 画面切替 ----------
function switchView(view) {
  document.getElementById("view-calendar").classList.toggle("active", view === "calendar");
  document.getElementById("view-entry").classList.toggle("active", view === "entry");
}

// 指定月の集計(仕事/個人の走行距離・仕事日数)をまとめて計算する
async function computeMonthStats(monthDate) {
  const allEntries = await DB.getAllEntries();
  const entryMap = {};
  allEntries.forEach((e) => (entryMap[e.date] = e));

  const year = monthDate.getFullYear();
  const month = monthDate.getMonth();
  const numDays = daysInMonth(monthDate);
  const holidays = getJapanHolidays(year);

  let monthTotal = 0;
  let businessTotal = 0;
  let personalTotal = 0;
  let businessDays = 0;

  for (let day = 1; day <= numDays; day++) {
    const dateStr = `${year}-${pad2(month + 1)}-${pad2(day)}`;
    const entry = entryMap[dateStr];
    const effectiveUsage = entry && entry.usage ? entry.usage : defaultUsageForDate(dateStr);
    // プライベート使用モードOFF時は仕事/個人の区別をなくすので、個人の日でも
    // 記録があればその日を仕事日数に数える(記録の無い土日祝だけは数えない)
    if (effectiveUsage !== "personal" || (!privateMode && entry)) businessDays++;
    if (entry) {
      const distance = entry.after - entry.before;
      monthTotal += distance;
      // レンタカーで走った距離も仕事に合算する。OFF時は個人タグの記録も仕事に合算する
      if (entry.usage === "business" || entry.usage === "rental" || !privateMode) businessTotal += distance;
      else if (entry.usage === "personal") personalTotal += distance;
    }
  }

  return { entryMap, holidays, year, month, numDays, monthTotal, businessTotal, personalTotal, businessDays };
}

// ---------- カレンダー ----------
async function renderCalendar() {
  document.getElementById("cal-month-label").textContent = formatMonthLabel(currentMonth);

  const stats = await computeMonthStats(currentMonth);
  const { entryMap, holidays, year, month, numDays, monthTotal, businessTotal, personalTotal, businessDays } = stats;
  const firstWeekday = new Date(year, month, 1).getDay(); // 0=日
  const todayStr = toDateStr(new Date());

  const grid = document.getElementById("cal-grid");
  grid.innerHTML = "";

  for (let i = 0; i < firstWeekday; i++) {
    const cell = document.createElement("div");
    cell.className = "cal-cell other-month";
    grid.appendChild(cell);
  }

  for (let day = 1; day <= numDays; day++) {
    const dateStr = `${year}-${pad2(month + 1)}-${pad2(day)}`;
    const entry = entryMap[dateStr];
    // 記録があればその用途、なければ曜日・祝日から決まるデフォルト用途を使う
    const effectiveUsage = entry && entry.usage ? entry.usage : defaultUsageForDate(dateStr);
    const cell = document.createElement("div");
    // プライベート申請モードOFF時は仕事/個人を区別しないので、常に仕事の配色にする
    cell.className =
      "cal-cell" + (entry ? (privateMode && entry.usage === "personal" ? " usage-personal" : " usage-business") : "");

    const weekday = new Date(year, month, day).getDay();
    const isHoliday = Boolean(holidays[dateStr]);
    let colorClass = "";
    if (weekday === 0 || isHoliday) colorClass = " day-red";
    else if (weekday === 6) colorClass = " day-blue";

    const dayNum = document.createElement("div");
    dayNum.className = "cal-day-num" + colorClass + (dateStr === todayStr ? " today" : "");
    dayNum.textContent = day;
    if (isHoliday) dayNum.title = holidays[dateStr];
    cell.appendChild(dayNum);

    // 「個」マークは「プライベート申請モード」ONの時だけ表示する(OFFなら仕事/個人の区別自体を出さない)。
    // レンタカーの日は常に「レ」マークを表示する
    if ((privateMode && effectiveUsage === "personal") || effectiveUsage === "rental") {
      const usageMark = document.createElement("div");
      usageMark.className = "cal-usage-mark";
      usageMark.textContent = effectiveUsage === "rental" ? "レ" : "個";
      cell.appendChild(usageMark);
    }

    if (entry) {
      const distance = entry.after - entry.before;
      const distEl = document.createElement("div");
      distEl.className = "cal-distance";
      distEl.textContent = distance.toLocaleString("ja-JP");
      cell.appendChild(distEl);
    }

    cell.addEventListener("click", () => openEntry(dateStr));
    grid.appendChild(cell);
  }

  document.getElementById("cal-month-total").textContent =
    "合計 " + monthTotal.toLocaleString("ja-JP") + " km";
  document.getElementById("cal-business-km").textContent =
    businessTotal.toLocaleString("ja-JP") + " km";
  document.getElementById("cal-personal-km").textContent =
    personalTotal.toLocaleString("ja-JP") + " km";
  document.getElementById("cal-business-days").textContent =
    "日数 " + businessDays.toLocaleString("ja-JP") + "日";
}

document.getElementById("cal-prev-btn").addEventListener("click", () => {
  currentMonth = addMonths(currentMonth, -1);
  renderCalendar();
});
document.getElementById("cal-next-btn").addEventListener("click", () => {
  currentMonth = addMonths(currentMonth, 1);
  renderCalendar();
});

// ---------- プライベート申請モード ----------
function applyPrivateModeUI() {
  document.getElementById("cal-personal-box").classList.toggle("hidden", !privateMode);
  document.getElementById("private-mode-toggle").checked = privateMode;
}

document.getElementById("private-mode-toggle").addEventListener("change", async (ev) => {
  privateMode = ev.target.checked;
  await DB.setSetting("privateApplicationMode", privateMode);
  applyPrivateModeUI();
  await renderCalendar();
});

// ---------- 運転月報提出 ----------
document.getElementById("cal-report-btn").addEventListener("click", async () => {
  const stats = await computeMonthStats(currentMonth);
  let summary =
    `走行距離(仕事): ${stats.businessTotal.toLocaleString("ja-JP")}km\n` +
    `日数: ${stats.businessDays.toLocaleString("ja-JP")}日`;
  if (privateMode) {
    summary += `\n走行距離(個人): ${stats.personalTotal.toLocaleString("ja-JP")}km`;
  }

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(summary).catch(() => {});
  }

  let message = "運転月報に入力する数値です（クリップボードにもコピーしました）。フォームは各自で開いてください。\n\n" + summary;
  if (privateMode) {
    message += "\n\nフォームで「使用した」「プライベート使用申請者です」を選択すると入力欄が表示されます。";
  }
  alert(message);
});

// ---------- 記録入力 ----------
async function openEntry(dateStr) {
  currentEditingDate = dateStr;
  document.getElementById("entry-date-label").textContent = formatEntryDateLabel(dateStr);

  const existing = await DB.getEntry(dateStr);
  const beforeInput = document.getElementById("entry-before");
  const afterInput = document.getElementById("entry-after");
  const deleteBtn = document.getElementById("entry-delete-btn");

  const homeCarry = await DB.getHomeCarryBefore(dateStr);

  let usage;
  if (existing) {
    beforeInput.value = existing.before;
    afterInput.value = existing.after;
    usage = existing.usage || defaultUsageForDate(dateStr);
    // レンタカーの記録なら、保存済みのhomeCarryBeforeを引き継ぐ（無ければ算出値で代用）
    savedHomeCarryBefore = usage === "rental" ? (existing.homeCarryBefore ?? homeCarry) : homeCarry;
    deleteBtn.classList.remove("hidden");
  } else {
    beforeInput.value = homeCarry != null ? homeCarry : "";
    afterInput.value = "";
    usage = defaultUsageForDate(dateStr);
    savedHomeCarryBefore = homeCarry;
    deleteBtn.classList.add("hidden");
  }

  // プライベート申請モードOFF時は「個人」を選べなくする(平日/休日デフォルトが
  // personalでも仕事に倒す)。ただし過去に保存済みの個人記録は表示・編集を維持する
  const isExistingPersonal = Boolean(existing && existing.usage === "personal");
  if (!privateMode && usage === "personal" && !isExistingPersonal) usage = "business";
  document
    .getElementById("entry-usage-personal-option")
    .classList.toggle("hidden", !privateMode && !isExistingPersonal);

  const usageInputId =
    usage === "personal" ? "entry-usage-personal" : usage === "rental" ? "entry-usage-rental" : "entry-usage-business";
  document.getElementById(usageInputId).checked = true;

  updateDistancePreview();
  switchView("entry");
}

// 用途をレンタカーに切り替えたら、自分の車の「走行前の距離」を退避してリセットする。
// レンタカーから仕事/個人に戻したら、退避しておいた自分の車の距離を復元する。
document.querySelectorAll('input[name="entry-usage"]').forEach((radio) => {
  radio.addEventListener("change", () => {
    const beforeInput = document.getElementById("entry-before");
    if (radio.value === "rental" && radio.checked) {
      if (beforeInput.value !== "") savedHomeCarryBefore = Number(beforeInput.value);
      beforeInput.value = "";
    } else if (radio.checked && savedHomeCarryBefore != null) {
      beforeInput.value = savedHomeCarryBefore;
    }
    updateDistancePreview();
  });
});

function updateDistancePreview() {
  const before = Number(document.getElementById("entry-before").value);
  const after = Number(document.getElementById("entry-after").value);
  const preview = document.getElementById("entry-distance-preview");
  if (document.getElementById("entry-before").value === "" || document.getElementById("entry-after").value === "" || after < before) {
    preview.textContent = "-";
  } else {
    preview.textContent = (after - before).toLocaleString("ja-JP");
  }
}

document.getElementById("entry-before").addEventListener("input", updateDistancePreview);
document.getElementById("entry-after").addEventListener("input", updateDistancePreview);

document.getElementById("entry-form").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const before = Number(document.getElementById("entry-before").value);
  const after = Number(document.getElementById("entry-after").value);
  if (after < before) {
    alert("走行後の距離は走行前の距離以上にしてください。");
    return;
  }
  const usage = document.querySelector('input[name="entry-usage"]:checked').value;
  const entry = { date: currentEditingDate, before, after, usage };
  if (usage === "rental") {
    entry.homeCarryBefore = savedHomeCarryBefore != null ? savedHomeCarryBefore : null;
  }
  await DB.setEntry(entry);
  switchView("calendar");
  await renderCalendar();
});

document.getElementById("entry-back-btn").addEventListener("click", () => {
  switchView("calendar");
});

document.getElementById("entry-delete-btn").addEventListener("click", async () => {
  if (!confirm("この日の記録を削除しますか？")) return;
  await DB.deleteEntry(currentEditingDate);
  switchView("calendar");
  await renderCalendar();
});

// ---------- 初期化 ----------
(async function init() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("service-worker.js").catch(() => {});
  }
  privateMode = await DB.getSetting("privateApplicationMode", true);
  applyPrivateModeUI();
  await renderCalendar();
})();
