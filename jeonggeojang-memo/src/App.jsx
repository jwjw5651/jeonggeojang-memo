import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { ChevronLeft, ChevronRight, Flame, Check } from "lucide-react";

// ---- Design tokens ----
const colors = {
  bg: "#E8E5DC",
  surface: "#F7F5EF",
  surfaceAlt: "#EFEBE0",
  ink: "#26313A",
  inkMuted: "#7A7568",
  accent: "#3F5D54",
  accentSoft: "#B9C9C0",
  border: "#D8D3C4",
  todayRing: "#C77B4A",
};

const FONT_DISPLAY = "'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, serif";
const FONT_BODY = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
const FONT_MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

const STORAGE_KEY = "jeonggeojang-entries";

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
const MONTH_NAMES = [
  "1월", "2월", "3월", "4월", "5월", "6월",
  "7월", "8월", "9월", "10월", "11월", "12월",
];

function pad(n) {
  return String(n).padStart(2, "0");
}

function toKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function sameDay(a, b) {
  return toKey(a) === toKey(b);
}

function hexToRgb(hex) {
  const v = hex.replace("#", "");
  const num = parseInt(v, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function densityStyle(len) {
  if (!len) {
    return {
      background: "transparent",
      border: `1px dashed ${colors.border}`,
    };
  }
  const [r, g, b] = hexToRgb(colors.accent);
  let opacity;
  if (len < 30) opacity = 0.22;
  else if (len < 100) opacity = 0.45;
  else if (len < 250) opacity = 0.7;
  else opacity = 0.95;
  return {
    background: `rgba(${r}, ${g}, ${b}, ${opacity})`,
    border: `1px solid rgba(${r}, ${g}, ${b}, ${Math.min(opacity + 0.15, 1)})`,
  };
}

function buildMonthGrid(viewDate) {
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const firstDay = new Date(year, month, 1);
  const startOffset = firstDay.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
  while (cells.length % 7 !== 0) cells.push(null);

  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

function loadEntries() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
}

export default function App() {
  const today = new Date();
  const [entries, setEntries] = useState(() => loadEntries());
  const [viewDate, setViewDate] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(today);
  const [draft, setDraft] = useState("");
  const [saveState, setSaveState] = useState("idle"); // idle | saved
  const saveTimer = useRef(null);
  const entriesRef = useRef(entries);

  const selectedKey = toKey(selectedDate);

  useEffect(() => {
    setDraft(entriesRef.current[selectedKey] || "");
  }, [selectedKey]);

  const persist = useCallback((nextEntries) => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextEntries));
        setSaveState("saved");
      } catch (e) {
        // localStorage may be unavailable (private browsing, quota, etc.)
      }
    }, 400);
  }, []);

  const handleDraftChange = (text) => {
    setDraft(text);
    const next = { ...entriesRef.current, [selectedKey]: text };
    entriesRef.current = next;
    setEntries(next);
    persist(next);
  };

  const streak = useMemo(() => {
    let count = 0;
    const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const todayKey = toKey(cursor);
    if (!entries[todayKey] || !entries[todayKey].trim()) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (entries[toKey(cursor)] && entries[toKey(cursor)].trim()) {
      count++;
      cursor.setDate(cursor.getDate() - 1);
    }
    return count;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries]);

  const totalDays = useMemo(
    () => Object.values(entries).filter((v) => v && v.trim()).length,
    [entries]
  );

  const weeks = useMemo(() => buildMonthGrid(viewDate), [viewDate]);

  const goMonth = (delta) => {
    setViewDate((d) => new Date(d.getFullYear(), d.getMonth() + delta, 1));
  };

  const goToday = () => {
    setViewDate(new Date(today.getFullYear(), today.getMonth(), 1));
    setSelectedDate(today);
  };

  const isCurrentMonthToday =
    viewDate.getFullYear() === today.getFullYear() &&
    viewDate.getMonth() === today.getMonth();

  const selectedLabel = `${selectedDate.getFullYear()}년 ${
    selectedDate.getMonth() + 1
  }월 ${selectedDate.getDate()}일 (${WEEKDAYS[selectedDate.getDay()]})`;

  return (
    <div
      style={{
        background: colors.bg,
        minHeight: "100vh",
        fontFamily: FONT_BODY,
        color: colors.ink,
        padding: "28px 16px 40px",
        display: "flex",
        justifyContent: "center",
      }}
    >
      <div style={{ width: "100%", maxWidth: 480 }}>
        {/* Header */}
        <div style={{ marginBottom: 20 }}>
          <div
            style={{
              fontFamily: FONT_DISPLAY,
              fontSize: 28,
              fontWeight: 600,
              letterSpacing: "-0.01em",
              marginBottom: 2,
            }}
          >
            하루 정거장
          </div>
          <div
            style={{
              fontFamily: FONT_BODY,
              fontSize: 13,
              color: colors.inkMuted,
              marginBottom: 4,
            }}
          >
            잠깐 머무르는 메모
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              fontSize: 13,
              color: colors.inkMuted,
              fontFamily: FONT_MONO,
              marginTop: 6,
            }}
          >
            <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <Flame size={14} color={streak > 0 ? colors.todayRing : colors.inkMuted} />
              {streak}일 연속
            </span>
            <span>·</span>
            <span>총 {totalDays}일 기록</span>
          </div>
        </div>

        {/* Quick write panel */}
        <div
          style={{
            background: colors.surface,
            border: `1px solid ${colors.border}`,
            borderRadius: 14,
            padding: "18px 18px 14px",
            marginBottom: 22,
            boxShadow: "0 1px 2px rgba(38,49,58,0.04)",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "baseline",
              marginBottom: 10,
            }}
          >
            <span
              style={{
                fontFamily: FONT_MONO,
                fontSize: 13,
                color: colors.inkMuted,
              }}
            >
              {selectedLabel}
            </span>
            <span
              style={{
                fontSize: 12,
                color: colors.inkMuted,
                display: "flex",
                alignItems: "center",
                gap: 4,
                minWidth: 54,
                justifyContent: "flex-end",
              }}
            >
              {saveState === "saved" && (
                <>
                  <Check size={12} color={colors.accent} /> 저장됨
                </>
              )}
            </span>
          </div>
          <textarea
            value={draft}
            onChange={(e) => handleDraftChange(e.target.value)}
            placeholder="오늘은 어떤 하루였나요?"
            style={{
              width: "100%",
              minHeight: 130,
              resize: "vertical",
              border: "none",
              outline: "none",
              background: "transparent",
              fontFamily: FONT_BODY,
              fontSize: 15,
              lineHeight: 1.65,
              color: colors.ink,
            }}
          />
          <div
            style={{
              textAlign: "right",
              fontSize: 11,
              color: colors.inkMuted,
              fontFamily: FONT_MONO,
              marginTop: 4,
            }}
          >
            {draft.length}자
          </div>
        </div>

        {/* Calendar */}
        <div
          style={{
            background: colors.surfaceAlt,
            border: `1px solid ${colors.border}`,
            borderRadius: 14,
            padding: 16,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 14,
            }}
          >
            <button
              onClick={() => goMonth(-1)}
              aria-label="이전 달"
              style={{
                background: "transparent",
                border: "none",
                cursor: "pointer",
                color: colors.ink,
                padding: 6,
                borderRadius: 8,
              }}
            >
              <ChevronLeft size={18} />
            </button>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span
                style={{
                  fontFamily: FONT_DISPLAY,
                  fontSize: 17,
                  fontWeight: 600,
                }}
              >
                {viewDate.getFullYear()}년 {MONTH_NAMES[viewDate.getMonth()]}
              </span>
              {!isCurrentMonthToday && (
                <button
                  onClick={goToday}
                  style={{
                    fontSize: 11,
                    fontFamily: FONT_MONO,
                    background: colors.accentSoft,
                    color: colors.accent,
                    border: "none",
                    borderRadius: 6,
                    padding: "3px 8px",
                    cursor: "pointer",
                  }}
                >
                  오늘
                </button>
              )}
            </div>
            <button
              onClick={() => goMonth(1)}
              aria-label="다음 달"
              style={{
                background: "transparent",
                border: "none",
                cursor: "pointer",
                color: colors.ink,
                padding: 6,
                borderRadius: 8,
              }}
            >
              <ChevronRight size={18} />
            </button>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(7, 1fr)",
              gap: 4,
              marginBottom: 6,
            }}
          >
            {WEEKDAYS.map((w) => (
              <div
                key={w}
                style={{
                  textAlign: "center",
                  fontSize: 11,
                  color: colors.inkMuted,
                  fontFamily: FONT_MONO,
                  paddingBottom: 4,
                }}
              >
                {w}
              </div>
            ))}
          </div>

          {weeks.map((week, wi) => (
            <div
              key={wi}
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(7, 1fr)",
                gap: 4,
                marginBottom: 4,
              }}
            >
              {week.map((date, di) => {
                if (!date) return <div key={di} />;
                const key = toKey(date);
                const len = (entries[key] || "").trim().length;
                const isToday = sameDay(date, today);
                const isSelected = sameDay(date, selectedDate);
                const dStyle = densityStyle(len);
                return (
                  <button
                    key={di}
                    onClick={() => setSelectedDate(date)}
                    style={{
                      aspectRatio: "1 / 1",
                      borderRadius: 8,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 12,
                      fontFamily: FONT_MONO,
                      color: len > 100 ? colors.surface : colors.ink,
                      position: "relative",
                      outline: isSelected ? `2px solid ${colors.ink}` : "none",
                      outlineOffset: 1,
                      boxShadow: isToday
                        ? `0 0 0 1.5px ${colors.todayRing} inset`
                        : "none",
                      ...dStyle,
                    }}
                  >
                    {date.getDate()}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
