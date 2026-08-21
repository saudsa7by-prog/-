import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Settings,
  History,
  Copy,
  Check,
  X,
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Pencil,
} from "lucide-react";

/* ============================================================
   التقويم الهجري — تحويل حسابي مُختبر (يطابق مثال المستخدم:
   ٢٥ يناير ٢٠٢٦م = ٦ شعبان ١٤٤٧هـ)
   ============================================================ */
const HIJRI_MONTHS = [
  "محرم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة",
  "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة",
];
const GREGORIAN_MONTHS = [
  "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
  "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
];
const WEEKDAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

const EASTERN_DIGITS = { 0: "٠", 1: "١", 2: "٢", 3: "٣", 4: "٤", 5: "٥", 6: "٦", 7: "٧", 8: "٨", 9: "٩" };
function toEastern(n) {
  return String(n).replace(/[0-9]/g, (d) => EASTERN_DIGITS[d]);
}

function gregorianToJDN(y, m, d) {
  const a = Math.floor((14 - m) / 12);
  const y2 = y + 4800 - a;
  const m2 = m + 12 * a - 3;
  return (
    d +
    Math.floor((153 * m2 + 2) / 5) +
    365 * y2 +
    Math.floor(y2 / 4) -
    Math.floor(y2 / 100) +
    Math.floor(y2 / 400) -
    32045
  );
}
function jdnToHijri(jd) {
  let l = jd - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j =
    Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) +
    Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
  l =
    l -
    Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
    Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
    29;
  const month = Math.floor((24 * l) / 709);
  const day = l - Math.floor((709 * month) / 24);
  const year = 30 * n + j - 30;
  return { day, month, year };
}
function computeHijri(date) {
  const jd = gregorianToJDN(date.getFullYear(), date.getMonth() + 1, date.getDate());
  return jdnToHijri(jd);
}
function dateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/* ============================================================
   بيانات افتراضية — تُستخدم فقط أول مرة (بيانات حلقة سعود الحقيقية)
   ============================================================ */
const SWATCHES = [
  "#2F7A5C", "#4C8FB0", "#C9A961", "#B0463C", "#8B7BAE", "#D97B3F", "#6B7280", "#B5546F",
  "#2B7A7B", "#7C6A46", "#6B8E4E", "#3A5A7A",
];

function seedCategories() {
  return [
    { id: "cat-mostazin", emoji: "🟠", name: "مستأذن", color: "#D97B3F", showInReport: true, attendanceLink: "مستأذن" },
    { id: "cat-ghaib", emoji: "🔴", name: "غائب", color: "#6B7280", showInReport: true, attendanceLink: "غائب" },
    { id: "cat-mumayaz", emoji: "🌷", name: "أنجز بتميز", color: "#2F7A5C", showInReport: true, attendanceLink: null },
    { id: "cat-anjaz", emoji: "✅", name: "أنجز المقرر", color: "#4C8FB0", showInReport: true, attendanceLink: null },
    { id: "cat-juz", emoji: "☑️", name: "أنجز جزءًا من المقرر", color: "#C9A961", showInReport: true, attendanceLink: null },
    { id: "cat-lam", emoji: "❌", name: "لم ينجز المقرر", color: "#B0463C", showInReport: true, attendanceLink: null },
    { id: "cat-waqt", emoji: "⏰", name: "لم يكف الوقت", color: "#8B7BAE", showInReport: true, attendanceLink: null },
  ];
}

function seedStudents() {
  // القائمة تبدأ فارغة عمدًا — يضيف المعلم طلابه بنفسه من الإعدادات
  return [];
}

const FONT_STACK = "'Tajawal', 'Segoe UI', Tahoma, Arial, sans-serif";
const STAR_PATTERN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='56' height='56' viewBox='0 0 56 56'%3E%3Cg fill='none' stroke='%23C9A961' stroke-width='1'%3E%3Cpath d='M28 4 L48 28 L28 52 L8 28 Z'/%3E%3Ccircle cx='28' cy='28' r='3'/%3E%3C/g%3E%3C/svg%3E\")";

/* ============================================================
   تخزين
   ============================================================ */
async function safeGet(key) {
  try {
    const res = await window.storage.get(key, false);
    return res ? res.value : null;
  } catch (e) {
    return null;
  }
}
async function safeSet(key, value) {
  try {
    await window.storage.set(key, value, false);
  } catch (e) {
    /* تجاهل بصمت */
  }
}

/* ============================================================
   المكوّن الرئيسي
   ============================================================ */
export default function HalqaReportApp() {
  const [loading, setLoading] = useState(true);
  const [halqaName, setHalqaName] = useState("");
  const [mosqueName, setMosqueName] = useState("");
  const [students, setStudents] = useState([]);
  const [categories, setCategories] = useState([]);
  const [workingDate, setWorkingDate] = useState("");
  const [hijriOverrides, setHijriOverrides] = useState({});
  const [archive, setArchive] = useState({});

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [reportText, setReportText] = useState("");
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState(null);
  const [newDayBanner, setNewDayBanner] = useState(false);
  const [editingHijri, setEditingHijri] = useState(false);
  const [dateDisplayMode, setDateDisplayMode] = useState("both"); // hijri | gregorian | both
  const [highlightedId, setHighlightedId] = useState(null);

  // تحميل أولي
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const raw = await safeGet("halqa-state");
      const archiveRaw = await safeGet("halqa-archive");
      if (cancelled) return;

      const today = new Date();
      const todayKey = dateKey(today);

      let parsed = null;
      if (raw) {
        try {
          parsed = JSON.parse(raw);
        } catch (e) {
          parsed = null;
        }
      }
      let archiveParsed = {};
      if (archiveRaw) {
        try {
          archiveParsed = JSON.parse(archiveRaw);
        } catch (e) {
          archiveParsed = {};
        }
      }

      if (!parsed) {
        setHalqaName("حلقة عمر بن الخطاب");
        setMosqueName("جامع الجهيمي");
        setCategories(seedCategories());
        setStudents(seedStudents());
        setWorkingDate(todayKey);
      } else {
        setHalqaName(parsed.halqaName || "");
        setMosqueName(parsed.mosqueName || "");
        setCategories(parsed.categories && parsed.categories.length ? parsed.categories : seedCategories());
        setHijriOverrides(parsed.hijriOverrides || {});
        setDateDisplayMode(parsed.dateDisplayMode || "both");

        if (parsed.workingDate !== todayKey) {
          const resetStudents = (parsed.students || []).map((s) => ({ ...s, categoryId: null }));
          setStudents(resetStudents);
          setWorkingDate(todayKey);
          setNewDayBanner(true);
          setTimeout(() => setNewDayBanner(false), 4000);
        } else {
          setStudents(parsed.students || []);
          setWorkingDate(parsed.workingDate);
        }
      }
      setArchive(archiveParsed);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // حفظ تلقائي (مع تأخير بسيط)
  useEffect(() => {
    if (loading) return;
    const t = setTimeout(() => {
      const state = { halqaName, mosqueName, students, categories, workingDate, hijriOverrides, dateDisplayMode };
      safeSet("halqa-state", JSON.stringify(state));
    }, 400);
    return () => clearTimeout(t);
  }, [halqaName, mosqueName, students, categories, workingDate, hijriOverrides, dateDisplayMode, loading]);

  const categoryById = useMemo(() => {
    const map = {};
    categories.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [categories]);

  const displayDate = useMemo(() => {
    if (!workingDate) return new Date();
    const [y, m, d] = workingDate.split("-").map(Number);
    return new Date(y, m - 1, d);
  }, [workingDate]);

  const hijriComputed = useMemo(() => computeHijri(displayDate), [displayDate]);
  const hijriOverride = hijriOverrides[workingDate];
  const hijriFinal = hijriOverride || hijriComputed;
  const weekdayName = WEEKDAYS[displayDate.getDay()];
  const gregMonthName = GREGORIAN_MONTHS[displayDate.getMonth()];
  const hijriMonthName = HIJRI_MONTHS[((hijriFinal.month - 1) % 12 + 12) % 12];
  const hijriText = `${toEastern(hijriFinal.day)} ${hijriMonthName} ${toEastern(hijriFinal.year)} هـ`;
  const gregText = `${toEastern(displayDate.getDate())} ${gregMonthName} ${toEastern(displayDate.getFullYear())}`;

  const classifiedCount = students.filter((s) => s.categoryId).length;
  const totalCount = students.length;
  const presentCount = useMemo(
    () =>
      students.filter((s) => {
        const cat = categoryById[s.categoryId];
        return cat && !cat.attendanceLink;
      }).length,
    [students, categoryById]
  );

  function adjustHijri(delta) {
    setHijriOverrides((prev) => {
      const base = prev[workingDate] || hijriComputed;
      let { day, month, year } = base;
      day += delta;
      if (day < 1) {
        month -= 1;
        if (month < 1) {
          month = 12;
          year -= 1;
        }
        day = 30;
      }
      if (day > 30) {
        month += 1;
        if (month > 12) {
          month = 1;
          year += 1;
        }
        day = 1;
      }
      return { ...prev, [workingDate]: { day, month, year } };
    });
  }
  function resetHijriOverride() {
    setHijriOverrides((prev) => {
      const copy = { ...prev };
      delete copy[workingDate];
      return copy;
    });
  }

  // طلاب — useCallback بمصفوفة اعتماديات فارغة (كلها تستخدم صيغة setState الوظيفية
  // فلا تحتاج قراءة state الحالي)، لتبقى المراجع ثابتة بين عمليات إعادة الرسم
  // وتستفيد منها مكوّنات الصفوف المُغلّفة بـ React.memo فعليًا
  const addStudent = useCallback((name) => {
    const trimmed = (name || "").trim();
    if (!trimmed) return;
    setStudents((prev) => [...prev, { id: `stu-${Date.now()}`, name: trimmed, categoryId: null }]);
  }, []);
  const removeStudent = useCallback((id) => {
    setStudents((prev) => prev.filter((s) => s.id !== id));
  }, []);
  const renameStudent = useCallback((id, newName) => {
    setStudents((prev) => prev.map((s) => (s.id === id ? { ...s, name: newName } : s)));
  }, []);
  const moveStudent = useCallback((id, dir) => {
    setStudents((prev) => {
      const idx = prev.findIndex((s) => s.id === id);
      const newIdx = idx + dir;
      if (idx === -1 || newIdx < 0 || newIdx >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[newIdx]] = [copy[newIdx], copy[idx]];
      return copy;
    });
  }, []);
  const setStudentCategory = useCallback((id, categoryId) => {
    setStudents((prev) => prev.map((s) => (s.id === id ? { ...s, categoryId: categoryId || null } : s)));
  }, []);

  // تصنيفات
  const addCategory = useCallback((emoji, name) => {
    const trimmedName = (name || "").trim();
    if (!trimmedName) return;
    setCategories((prev) => [
      ...prev,
      {
        id: `cat-${Date.now()}`,
        emoji: (emoji || "").trim() || "⭐",
        name: trimmedName,
        color: SWATCHES[prev.length % SWATCHES.length],
        showInReport: true,
        attendanceLink: null,
      },
    ]);
  }, []);
  const removeCategory = useCallback((id) => {
    setCategories((prev) => prev.filter((c) => c.id !== id));
    setStudents((prev) => prev.map((s) => (s.categoryId === id ? { ...s, categoryId: null } : s)));
  }, []);
  const updateCategory = useCallback((id, patch) => {
    setCategories((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  }, []);
  const moveCategory = useCallback((id, dir) => {
    setCategories((prev) => {
      const idx = prev.findIndex((c) => c.id === id);
      const newIdx = idx + dir;
      if (idx === -1 || newIdx < 0 || newIdx >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[newIdx]] = [copy[newIdx], copy[idx]];
      return copy;
    });
  }, []);

  const scrollToStudent = useCallback((id) => {
    const el = document.getElementById(`student-${id}`);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlightedId(id);
    setTimeout(() => setHighlightedId((prev) => (prev === id ? null : prev)), 900);
  }, []);

  function buildReportText() {
    let dateLine;
    if (dateDisplayMode === "hijri") dateLine = `اليوم: ${weekdayName}، ${hijriText}`;
    else if (dateDisplayMode === "gregorian") dateLine = `اليوم: ${weekdayName}، ${gregText}`;
    else dateLine = `اليوم: ${weekdayName}، ${hijriText} الموافق ${gregText}`;
    const lines = [];
    lines.push(`*تقرير ${halqaName || "الحلقة"}*`);
    if (mosqueName) lines.push(mosqueName);
    lines.push(dateLine);
    lines.push("");
    lines.push(`عدد الحضور: ${presentCount} من ${totalCount}`);
    categories.forEach((cat) => {
      if (!cat.showInReport) return;
      const names = students.filter((s) => s.categoryId === cat.id).map((s) => s.name);
      if (names.length === 0) return;
      lines.push("");
      lines.push(`*${cat.emoji} ${cat.name} (${names.length})*`);
      names.forEach((n) => lines.push(`• ${n}`));
    });
    return lines.join("\n");
  }

  function openReport() {
    const text = buildReportText();
    setReportText(text);
    const entry = {
      reportText: text,
      hijriLabel: `${toEastern(hijriFinal.day)} ${hijriMonthName} ${toEastern(hijriFinal.year)} هـ`,
      gregLabel: `${toEastern(displayDate.getDate())} ${gregMonthName} ${toEastern(displayDate.getFullYear())}`,
      weekday: weekdayName,
      savedAt: new Date().toISOString(),
    };
    setArchive((prev) => {
      const next = { ...prev, [workingDate]: entry };
      safeSet("halqa-archive", JSON.stringify(next));
      return next;
    });
    setReportOpen(true);
  }

  async function copyReport() {
    try {
      await navigator.clipboard.writeText(reportText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      try {
        const ta = document.createElement("textarea");
        ta.value = reportText;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch (e2) {
        setToast("تعذّر النسخ، انسخ يدويًا");
        setTimeout(() => setToast(null), 2500);
      }
    }
  }

  if (loading) {
    return (
      <div dir="rtl" className="min-h-screen flex items-center justify-center bg-cream" style={{ fontFamily: FONT_STACK }}>
        <div className="text-navy text-lg font-bold animate-pulse">جارٍ التحميل...</div>
      </div>
    );
  }

  return (
    <div dir="rtl" className="min-h-screen bg-cream" style={{ fontFamily: FONT_STACK }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800&display=swap');
        .bg-navy{background:#1B2E4B}
        .text-navy{color:#1B2E4B}
        .border-navy{border-color:#1B2E4B}
        .border-navy-10{border-color:#1B2E4B1A}
        .bg-navy-15{background:#1B2E4B26}
        .bg-gold{background:#C9A961}
        .text-gold{color:#C9A961}
        .border-gold{border-color:#C9A961}
        .ring-gold{box-shadow:0 0 0 2px #C9A961}
        .text-gray-brand{color:#6B7280}
        .bg-cream{background:#FAF8F3}
        .border-cream{border-color:#FAF8F3}
        .text-ink{color:#1F2937}
        .text-banner{color:#7a5f2a}
        .bg-banner{background:#C9A96126;border-color:#C9A96166}
        .bg-white-10{background:rgba(255,255,255,.1)}
        .bg-white-20{background:rgba(255,255,255,.2)}
        .bg-white-90{background:rgba(255,255,255,.9)}
        .text-white-70{color:rgba(255,255,255,.7)}
        .bg-black-40{background:rgba(0,0,0,.4)}
        .font-inherit{font-family:inherit}
        .text-15{font-size:15px}
        .max-w-44p{max-width:44%}
        .max-h-88vh{max-height:88vh}
        .z-60{z-index:60}
        .z-70{z-index:70}
        .brand-focus:focus{outline:none;box-shadow:0 0 0 2px #C9A961}
        .press:active{transform:scale(.98)}
        .icon-btn{background:rgba(255,255,255,.1)}
        .icon-btn:active{background:rgba(255,255,255,.2)}`}</style>

      <header className="relative overflow-hidden bg-navy text-white px-4 pt-5 pb-5 rounded-b-3xl shadow-lg">
        <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ backgroundImage: STAR_PATTERN, backgroundSize: "56px 56px" }} />
        <div className="relative flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-lg font-extrabold leading-tight truncate">{halqaName || "حلقة القرآن"}</h1>
            {mosqueName && <p className="text-sm text-gold font-medium mt-0.5 truncate">{mosqueName}</p>}
          </div>
          <div className="flex gap-2 shrink-0">
            <button onClick={() => setArchiveOpen(true)} className="p-2 rounded-full icon-btn" aria-label="الأرشيف">
              <History size={20} />
            </button>
            <button onClick={() => setSettingsOpen(true)} className="p-2 rounded-full icon-btn" aria-label="الإعدادات">
              <Settings size={20} />
            </button>
          </div>
        </div>

        <button
          onClick={() => {
            if (dateDisplayMode !== "gregorian") setEditingHijri((v) => !v);
          }}
          className="relative mt-4 w-full text-right"
        >
          <div className="text-2xl font-extrabold text-gold">{dateDisplayMode === "gregorian" ? gregText : hijriText}</div>
          <div className="text-xs text-white-70 mt-1">
            {dateDisplayMode === "both" && <>{weekdayName}، الموافق {gregText}</>}
            {dateDisplayMode !== "both" && weekdayName}
          </div>
        </button>

        {editingHijri && dateDisplayMode !== "gregorian" && (
          <div className="relative mt-3 flex items-center justify-center gap-3 bg-white-10 rounded-2xl p-2.5">
            <button onClick={() => adjustHijri(1)} className="p-2 icon-btn rounded-full" aria-label="زيادة يوم">
              <ChevronUp size={18} />
            </button>
            <span className="text-sm">ضبط التاريخ الهجري يدويًا</span>
            <button onClick={() => adjustHijri(-1)} className="p-2 icon-btn rounded-full" aria-label="إنقاص يوم">
              <ChevronDown size={18} />
            </button>
            {hijriOverride && (
              <button onClick={resetHijriOverride} className="text-xs underline text-gold mr-1 shrink-0">
                إعادة تعيين
              </button>
            )}
          </div>
        )}
      </header>

      {newDayBanner && (
        <div className="mx-4 mt-3 bg-banner border text-banner text-sm rounded-xl px-3 py-2 text-center">
          يوم جديد — صنّف حالة كل طالب
        </div>
      )}

      <div className="px-4 pt-4">
        <div className="mb-2 text-sm text-gray-brand">
          {toEastern(classifiedCount)} من {toEastern(totalCount)} تم تصنيفهم
        </div>
        <div className="relative overflow-x-auto pb-1 -mx-1 px-1">
          <div className="relative flex items-center gap-2 min-w-min">
            <div className="absolute top-1/2 right-0 left-0 h-px bg-navy-15 -translate-y-1/2 -z-10" />
            {students.map((s) => {
              const cat = categoryById[s.categoryId];
              return (
                <button
                  key={s.id}
                  onClick={() => scrollToStudent(s.id)}
                  className="w-3.5 h-3.5 rounded-full shrink-0 border-2 border-cream shadow-sm"
                  style={{ background: cat ? cat.color : "#E5E7EB" }}
                  title={s.name}
                />
              );
            })}
          </div>
        </div>
      </div>

      <main className="px-4 pt-2 pb-28 space-y-2">
        {students.map((s, i) => {
          const cat = categoryById[s.categoryId];
          return (
            <div
              key={s.id}
              id={`student-${s.id}`}
              className={`flex items-center gap-3 bg-white rounded-2xl px-3 py-2.5 shadow-sm border transition-shadow ${
                highlightedId === s.id ? "ring-gold" : ""
              }`}
              style={{ borderColor: cat ? cat.color + "55" : "#eee" }}
            >
              <span className="text-xs text-gray-brand w-5 text-center shrink-0 font-bold">{toEastern(i + 1)}</span>
              <span className="flex-1 font-medium text-navy truncate">{s.name}</span>
              <select
                value={s.categoryId || ""}
                onChange={(e) => setStudentCategory(s.id, e.target.value)}
                className="text-sm font-bold rounded-xl px-2.5 py-2 border-0 shrink-0 max-w-44p brand-focus"
                style={{ background: cat ? cat.color + "20" : "#F3F4F6", color: cat ? cat.color : "#6B7280" }}
              >
                <option value="">— لم يُصنَّف —</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.emoji} {c.name}
                  </option>
                ))}
              </select>
            </div>
          );
        })}
        {students.length === 0 && <div className="text-center text-gray-brand py-10">لا يوجد طلاب بعد — أضفهم من الإعدادات</div>}
      </main>

      <div className="fixed bottom-0 inset-x-0 bg-white-90 backdrop-blur border-t border-navy-10 px-4 py-3 z-40">
        <button
          onClick={openReport}
          className="w-full bg-navy text-white font-extrabold py-3.5 rounded-2xl shadow-lg press transition-transform"
        >
          إنشاء التقرير
        </button>
      </div>

      {settingsOpen && (
        <SettingsSheet
          onClose={() => setSettingsOpen(false)}
          halqaName={halqaName}
          setHalqaName={setHalqaName}
          mosqueName={mosqueName}
          setMosqueName={setMosqueName}
          dateDisplayMode={dateDisplayMode}
          setDateDisplayMode={setDateDisplayMode}
          students={students}
          addStudent={addStudent}
          removeStudent={removeStudent}
          renameStudent={renameStudent}
          moveStudent={moveStudent}
          categories={categories}
          addCategory={addCategory}
          removeCategory={removeCategory}
          updateCategory={updateCategory}
          moveCategory={moveCategory}
        />
      )}

      {reportOpen && (
        <ReportView
          onClose={() => setReportOpen(false)}
          reportText={reportText}
          onCopy={copyReport}
          copied={copied}
          classifiedCount={classifiedCount}
          totalCount={totalCount}
          onOpenArchive={() => setArchiveOpen(true)}
        />
      )}

      {archiveOpen && <ArchiveView onClose={() => setArchiveOpen(false)} archive={archive} />}

      {toast && (
        <div className="fixed bottom-24 inset-x-4 z-70 bg-navy text-white text-sm text-center py-2.5 rounded-xl shadow-lg">{toast}</div>
      )}
    </div>
  );
}

/* ============================================================
   صف طالب في الإعدادات — مُغلّف بـ React.memo حتى لا يُعاد رسم
   كل الصفوف عند نقل أو تعديل صف واحد فقط (كانت هذه سبب البطء
   الملحوظ عند تغيير الترتيب مع عدد أكبر من الطلاب)
   ============================================================ */
const StudentSettingsRow = React.memo(function StudentSettingsRow({
  student,
  index,
  isFirst,
  isLast,
  isEditing,
  isPendingDelete,
  moveStudent,
  removeStudent,
  renameStudent,
  setEditingStudentId,
  setPendingDelete,
}) {
  return (
    <div className="flex items-center gap-2 bg-gray-50 rounded-xl px-3 py-2">
      <span className="text-xs text-gray-brand w-5 text-center shrink-0">{toEastern(index + 1)}</span>
      {isEditing ? (
        <input
          autoFocus
          defaultValue={student.name}
          onBlur={(e) => {
            renameStudent(student.id, e.target.value.trim() || student.name);
            setEditingStudentId(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.target.blur();
          }}
          className="flex-1 border-b border-gold bg-transparent px-1 py-0.5 focus:outline-none min-w-0"
        />
      ) : (
        <button
          className="flex-1 min-w-0 flex items-center gap-1.5 text-right font-medium text-navy"
          onClick={() => setEditingStudentId(student.id)}
        >
          <span className="truncate">{student.name}</span>
          <Pencil size={11} className="text-gray-300 shrink-0" />
        </button>
      )}
      <button onClick={() => moveStudent(student.id, -1)} disabled={isFirst} className="p-1 disabled:opacity-25 shrink-0" aria-label="نقل لأعلى">
        <ChevronUp size={16} />
      </button>
      <button onClick={() => moveStudent(student.id, 1)} disabled={isLast} className="p-1 disabled:opacity-25 shrink-0" aria-label="نقل لأسفل">
        <ChevronDown size={16} />
      </button>
      <button
        onClick={() => {
          if (isPendingDelete) {
            removeStudent(student.id);
            setPendingDelete(null);
          } else {
            setPendingDelete({ type: "student", id: student.id });
          }
        }}
        className={`p-1.5 rounded-lg shrink-0 ${isPendingDelete ? "bg-red-500 text-white" : "text-red-400"}`}
        aria-label="حذف"
      >
        <Trash2 size={16} />
      </button>
    </div>
  );
});

/* ============================================================
   لوحة الإعدادات (bottom sheet)
   ============================================================ */
function SettingsSheet({
  onClose,
  halqaName,
  setHalqaName,
  mosqueName,
  setMosqueName,
  dateDisplayMode,
  setDateDisplayMode,
  students,
  addStudent,
  removeStudent,
  renameStudent,
  moveStudent,
  categories,
  addCategory,
  removeCategory,
  updateCategory,
  moveCategory,
}) {
  const [tab, setTab] = useState("info");
  const [newStudentName, setNewStudentName] = useState("");
  const [newCatEmoji, setNewCatEmoji] = useState("");
  const [newCatName, setNewCatName] = useState("");
  const [editingStudentId, setEditingStudentId] = useState(null);
  const [editingCatId, setEditingCatId] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);

  function submitNewStudent() {
    addStudent(newStudentName);
    setNewStudentName("");
  }
  function submitNewCategory() {
    addCategory(newCatEmoji, newCatName);
    setNewCatEmoji("");
    setNewCatName("");
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end">
      <div className="absolute inset-0 bg-black-40" onClick={onClose} />
      <div className="relative w-full bg-white rounded-t-3xl max-h-88vh flex flex-col shadow-2xl">
        <div className="flex justify-center pt-2.5 shrink-0">
          <div className="w-10 h-1.5 bg-gray-300 rounded-full" />
        </div>
        <div className="flex items-center justify-between px-4 pt-2 pb-1 shrink-0">
          <h2 className="font-extrabold text-navy text-lg">الإعدادات</h2>
          <button onClick={onClose} className="p-1.5 rounded-full bg-gray-100" aria-label="إغلاق">
            <X size={18} />
          </button>
        </div>
        <div className="flex gap-1 px-4 pt-2 shrink-0">
          {[
            ["info", "معلومات الحلقة"],
            ["students", "الطلاب"],
            ["categories", "التصنيفات"],
          ].map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`flex-1 text-sm font-bold py-2 rounded-xl transition-colors ${
                tab === key ? "bg-navy text-white" : "bg-gray-100 text-gray-brand"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4">
          {tab === "info" && (
            <div className="space-y-3">
              <label className="block">
                <span className="text-xs text-gray-brand font-medium">اسم الحلقة</span>
                <input
                  value={halqaName}
                  onChange={(e) => setHalqaName(e.target.value)}
                  className="mt-1 w-full border border-gray-200 rounded-xl px-3 py-2.5 text-navy font-medium brand-focus"
                />
              </label>
              <label className="block">
                <span className="text-xs text-gray-brand font-medium">اسم الجامع</span>
                <input
                  value={mosqueName}
                  onChange={(e) => setMosqueName(e.target.value)}
                  className="mt-1 w-full border border-gray-200 rounded-xl px-3 py-2.5 text-navy font-medium brand-focus"
                />
              </label>
              <div>
                <span className="text-xs text-gray-brand font-medium">طريقة عرض التاريخ</span>
                <div className="mt-1 flex gap-1.5">
                  {[
                    ["hijri", "هجري فقط"],
                    ["gregorian", "ميلادي فقط"],
                    ["both", "كلاهما"],
                  ].map(([key, label]) => (
                    <button
                      key={key}
                      onClick={() => setDateDisplayMode(key)}
                      className={`flex-1 text-xs font-bold py-2.5 rounded-xl transition-colors ${
                        dateDisplayMode === key ? "bg-navy text-white" : "bg-gray-100 text-gray-brand"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === "students" && (
            <div className="space-y-2">
              <div className="flex gap-2 mb-3">
                <input
                  value={newStudentName}
                  onChange={(e) => setNewStudentName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") submitNewStudent();
                  }}
                  placeholder="اسم طالب جديد"
                  className="flex-1 border border-gray-200 rounded-xl px-3 py-2.5 brand-focus"
                />
                <button onClick={submitNewStudent} className="bg-navy text-white px-4 rounded-xl font-bold" aria-label="إضافة طالب">
                  <Plus size={18} />
                </button>
              </div>
              {students.map((s, i) => (
                <StudentSettingsRow
                  key={s.id}
                  student={s}
                  index={i}
                  isFirst={i === 0}
                  isLast={i === students.length - 1}
                  isEditing={editingStudentId === s.id}
                  isPendingDelete={!!(pendingDelete && pendingDelete.type === "student" && pendingDelete.id === s.id)}
                  moveStudent={moveStudent}
                  removeStudent={removeStudent}
                  renameStudent={renameStudent}
                  setEditingStudentId={setEditingStudentId}
                  setPendingDelete={setPendingDelete}
                />
              ))}
              {students.length === 0 && <div className="text-center text-gray-brand py-6 text-sm">لا يوجد طلاب بعد</div>}
            </div>
          )}

          {tab === "categories" && (
            <div className="space-y-2">
              <div className="flex gap-2 mb-3">
                <input
                  value={newCatEmoji}
                  onChange={(e) => setNewCatEmoji(e.target.value)}
                  placeholder="🔵"
                  className="w-14 border border-gray-200 rounded-xl px-2 py-2.5 text-center brand-focus"
                />
                <input
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") submitNewCategory();
                  }}
                  placeholder="اسم تصنيف جديد"
                  className="flex-1 border border-gray-200 rounded-xl px-3 py-2.5 brand-focus"
                />
                <button onClick={submitNewCategory} className="bg-navy text-white px-4 rounded-xl font-bold" aria-label="إضافة تصنيف">
                  <Plus size={18} />
                </button>
              </div>
              {categories.map((c, i) => (
                <div key={c.id} className="bg-gray-50 rounded-xl px-3 py-2.5 space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      value={c.emoji}
                      onChange={(e) => updateCategory(c.id, { emoji: e.target.value })}
                      className="w-9 text-lg text-center bg-transparent focus:outline-none shrink-0"
                    />
                    {editingCatId === c.id ? (
                      <input
                        autoFocus
                        defaultValue={c.name}
                        onBlur={(e) => {
                          updateCategory(c.id, { name: e.target.value.trim() || c.name });
                          setEditingCatId(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") e.target.blur();
                        }}
                        className="flex-1 min-w-0 border-b border-gold bg-transparent px-1 py-0.5 focus:outline-none"
                      />
                    ) : (
                      <button
                        className="flex-1 min-w-0 flex items-center gap-1.5 text-right font-bold"
                        style={{ color: c.color }}
                        onClick={() => setEditingCatId(c.id)}
                      >
                        <span className="truncate">{c.name}</span>
                        <Pencil size={11} className="text-gray-300 shrink-0" />
                      </button>
                    )}
                    <button onClick={() => moveCategory(c.id, -1)} disabled={i === 0} className="p-1 disabled:opacity-25 shrink-0" aria-label="نقل لأعلى">
                      <ChevronUp size={16} />
                    </button>
                    <button
                      onClick={() => moveCategory(c.id, 1)}
                      disabled={i === categories.length - 1}
                      className="p-1 disabled:opacity-25 shrink-0"
                      aria-label="نقل لأسفل"
                    >
                      <ChevronDown size={16} />
                    </button>
                    <button
                      onClick={() => {
                        if (pendingDelete && pendingDelete.type === "cat" && pendingDelete.id === c.id) {
                          removeCategory(c.id);
                          setPendingDelete(null);
                        } else {
                          setPendingDelete({ type: "cat", id: c.id });
                        }
                      }}
                      className={`p-1.5 rounded-lg shrink-0 ${
                        pendingDelete && pendingDelete.type === "cat" && pendingDelete.id === c.id ? "bg-red-500 text-white" : "text-red-400"
                      }`}
                      aria-label="حذف"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap px-1">
                    {SWATCHES.map((sw) => (
                      <button
                        key={sw}
                        onClick={() => updateCategory(c.id, { color: sw })}
                        className="w-5 h-5 rounded-full border-2 shrink-0"
                        style={{ background: sw, borderColor: c.color === sw ? "#1B2E4B" : "transparent" }}
                        aria-label="اختيار لون"
                      />
                    ))}
                    <label
                      className="w-5 h-5 rounded-full border-2 shrink-0 relative flex items-center justify-center overflow-hidden cursor-pointer"
                      style={{
                        background: SWATCHES.includes(c.color) ? "#ffffff" : c.color,
                        borderColor: SWATCHES.includes(c.color) ? "#D1D5DB" : "#1B2E4B",
                      }}
                      aria-label="لون مخصص"
                    >
                      <input
                        type="color"
                        value={c.color}
                        onChange={(e) => updateCategory(c.id, { color: e.target.value })}
                        className="absolute -top-1 -left-1 w-7 h-7 cursor-pointer"
                        style={{ opacity: 0 }}
                      />
                      {SWATCHES.includes(c.color) && <Plus size={11} style={{ color: "#9CA3AF" }} />}
                    </label>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs px-1 flex-wrap">
                    <label className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={c.showInReport}
                        onChange={(e) => updateCategory(c.id, { showInReport: e.target.checked })}
                      />
                      <span className="text-gray-brand">يظهر في التقرير</span>
                    </label>
                    <select
                      value={c.attendanceLink || ""}
                      onChange={(e) => updateCategory(c.id, { attendanceLink: e.target.value || null })}
                      className="border border-gray-200 rounded-lg px-1.5 py-1 text-xs brand-focus"
                    >
                      <option value="">تصنيف أداء عادي</option>
                      <option value="مستأذن">يعني: مستأذن</option>
                      <option value="غائب">يعني: غائب</option>
                    </select>
                  </div>
                </div>
              ))}
              {categories.length === 0 && <div className="text-center text-gray-brand py-6 text-sm">لا توجد تصنيفات بعد</div>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   شاشة التقرير
   ============================================================ */
function ReportView({ onClose, reportText, onCopy, copied, classifiedCount, totalCount, onOpenArchive }) {
  const incomplete = classifiedCount < totalCount;
  return (
    <div className="fixed inset-0 z-50 bg-cream flex flex-col">
      <div className="flex items-center justify-between px-4 py-3 bg-navy text-white shrink-0">
        <button onClick={onClose} className="p-1.5" aria-label="إغلاق">
          <X size={20} />
        </button>
        <h2 className="font-extrabold">التقرير</h2>
        <button onClick={onOpenArchive} className="p-1.5" aria-label="الأرشيف">
          <History size={20} />
        </button>
      </div>
      {incomplete && (
        <div className="bg-amber-50 text-amber-700 text-xs text-center py-2 border-b border-amber-200 shrink-0">
          ⚠️ {toEastern(totalCount - classifiedCount)} طالب لم يُصنَّف بعد
        </div>
      )}
      <div className="flex-1 overflow-y-auto p-4">
        <pre dir="rtl" className="whitespace-pre-wrap font-inherit bg-white rounded-2xl p-4 shadow-sm text-15 leading-8 text-ink">
          {reportText}
        </pre>
      </div>
      <div className="p-4 shrink-0">
        <button
          onClick={onCopy}
          className="w-full flex items-center justify-center gap-2 bg-navy text-white font-extrabold py-3.5 rounded-2xl shadow-lg press transition-transform"
        >
          {copied ? <Check size={20} /> : <Copy size={20} />}
          {copied ? "تم النسخ" : "نسخ التقرير"}
        </button>
      </div>
    </div>
  );
}

/* ============================================================
   الأرشيف
   ============================================================ */
function ArchiveView({ onClose, archive }) {
  const [viewing, setViewing] = useState(null);
  const [copied, setCopied] = useState(false);
  const keys = Object.keys(archive).sort().reverse();

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      /* تجاهل */
    }
  }

  if (viewing) {
    const entry = archive[viewing];
    return (
      <div className="fixed inset-0 z-60 bg-cream flex flex-col">
        <div className="flex items-center justify-between px-4 py-3 bg-navy text-white shrink-0">
          <button onClick={() => setViewing(null)} className="p-1.5" aria-label="رجوع">
            <ChevronRight size={20} />
          </button>
          <h2 className="font-extrabold text-sm">
            {entry.weekday}، {entry.gregLabel}
          </h2>
          <div className="w-8" />
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          <pre dir="rtl" className="whitespace-pre-wrap font-inherit bg-white rounded-2xl p-4 shadow-sm text-15 leading-8 text-ink">
            {entry.reportText}
          </pre>
        </div>
        <div className="p-4 shrink-0">
          <button
            onClick={() => copyText(entry.reportText)}
            className="w-full flex items-center justify-center gap-2 bg-navy text-white font-extrabold py-3.5 rounded-2xl shadow-lg"
          >
            {copied ? <Check size={20} /> : <Copy size={20} />}
            {copied ? "تم النسخ" : "نسخ هذا التقرير"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-60 bg-cream flex flex-col">
      <div className="flex items-center justify-between px-4 py-3 bg-navy text-white shrink-0">
        <button onClick={onClose} className="p-1.5" aria-label="إغلاق">
          <X size={20} />
        </button>
        <h2 className="font-extrabold">أرشيف التقارير</h2>
        <div className="w-8" />
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        {keys.length === 0 && <div className="text-center text-gray-brand py-10">لا توجد تقارير محفوظة بعد</div>}
        {keys.map((k) => {
          const entry = archive[k];
          return (
            <button key={k} onClick={() => setViewing(k)} className="w-full text-right bg-white rounded-2xl px-4 py-3 shadow-sm flex items-center gap-2">
              <ChevronLeft size={18} className="text-gray-brand shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="font-bold text-navy truncate">
                  {entry.weekday}، {entry.hijriLabel}
                </div>
                <div className="text-xs text-gray-brand">الموافق {entry.gregLabel}</div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}