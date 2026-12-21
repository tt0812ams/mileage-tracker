// 日本の祝日を計算するユーティリティ（1980〜2099年の春分・秋分近似式を使用）。
// 振替休日・国民の休日にも対応。外部通信なし、ライブラリ不要。

function nthWeekdayOfMonth(year, month, weekday, n) {
  // month: 1-12, weekday: 0=日..6=土
  const firstWeekday = new Date(year, month - 1, 1).getDay();
  const day = 1 + ((weekday - firstWeekday + 7) % 7) + (n - 1) * 7;
  return day;
}

function equinoxDay(year, isSpring) {
  const base = isSpring ? 20.8431 : 23.2488;
  return Math.floor(base + 0.242194 * (year - 1980) - Math.floor((year - 1980) / 4));
}

function buildBaseHolidays(year) {
  const list = [];
  const add = (month, day, name) => list.push({ date: new Date(year, month - 1, day), name });

  add(1, 1, "元日");
  add(1, nthWeekdayOfMonth(year, 1, 1, 2), "成人の日");
  add(2, 11, "建国記念の日");
  add(2, 23, "天皇誕生日");
  add(3, equinoxDay(year, true), "春分の日");
  add(4, 29, "昭和の日");
  add(5, 3, "憲法記念日");
  add(5, 4, "みどりの日");
  add(5, 5, "こどもの日");
  add(7, nthWeekdayOfMonth(year, 7, 1, 3), "海の日");
  add(8, 11, "山の日");
  add(9, nthWeekdayOfMonth(year, 9, 1, 3), "敬老の日");
  add(9, equinoxDay(year, false), "秋分の日");
  add(10, nthWeekdayOfMonth(year, 10, 1, 2), "スポーツの日");
  add(11, 3, "文化の日");
  add(11, 23, "勤労感謝の日");

  return list;
}

function toKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function getJapanHolidays(year) {
  // 振替休日の判定で年をまたぐ可能性があるため前後1年分も含めて計算する
  let all = [];
  [year - 1, year, year + 1].forEach((y) => {
    all = all.concat(buildBaseHolidays(y));
  });

  const map = {};
  all.forEach((h) => (map[toKey(h.date)] = h.name));

  // 振替休日: 日曜の祝日の翌日以降、祝日でない最初の日
  all.forEach((h) => {
    if (h.date.getDay() === 0) {
      const d = new Date(h.date);
      do {
        d.setDate(d.getDate() + 1);
      } while (map[toKey(d)]);
      map[toKey(d)] = "振替休日";
    }
  });

  // 国民の休日: 祝日と祝日に挟まれた平日
  const start = new Date(year, 0, 1);
  const end = new Date(year, 11, 31);
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const key = toKey(d);
    if (map[key] || d.getDay() === 0 || d.getDay() === 6) continue;
    const prev = new Date(d);
    prev.setDate(prev.getDate() - 1);
    const next = new Date(d);
    next.setDate(next.getDate() + 1);
    if (map[toKey(prev)] && map[toKey(next)]) {
      map[key] = "国民の休日";
    }
  }

  const result = {};
  Object.keys(map).forEach((key) => {
    if (key.startsWith(String(year) + "-")) result[key] = map[key];
  });
  return result;
}

window.getJapanHolidays = getJapanHolidays;
