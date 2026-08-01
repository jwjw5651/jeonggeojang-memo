import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { ChevronLeft, ChevronRight, Flame, Check, Loader2, Search, X, BarChart3, Settings, Trash2, Download, RotateCcw, ImagePlus, Calendar, NotebookPen, LogOut } from "lucide-react";
import moodGreat from "./assets/moods/great.png";
import moodGood from "./assets/moods/good.png";
import moodOkay from "./assets/moods/okay.png";
import moodBad from "./assets/moods/bad.png";
import moodTerrible from "./assets/moods/terrible.png";
import { supabase } from "./supabaseClient";

// ---- localStorage adapter (mirrors the window.storage interface used in the Claude artifact) ----
async function storageGet(key) {
  try {
    const v = window.localStorage.getItem(key);
    return v !== null ? { key, value: v } : null;
  } catch (e) {
    return null;
  }
}

async function storageSet(key, value) {
  try {
    window.localStorage.setItem(key, value);
    return { key, value };
  } catch (e) {
    return null;
  }
}

// ---- Cloud entries (Supabase), scoped to the signed-in user ----
async function loadEntriesFromCloud(userId) {
  const { data, error } = await supabase.from("entries").select("*").eq("user_id", userId);
  if (error || !data) return {};
  const map = {};
  data.forEach((row) => {
    map[row.date] = {
      text: row.text || "",
      mood: row.mood || null,
      photos: Array.isArray(row.photos) ? row.photos.slice(0, 2) : [],
      fontStyle: row.font_style || null,
      _rowId: row.id,
    };
  });
  return map;
}

async function upsertEntryToCloud(userId, dateKey, entry, rowId) {
  const payload = {
    user_id: userId,
    date: dateKey,
    text: entry.text || "",
    mood: entry.mood || null,
    photos: entry.photos || [],
    font_style: entry.fontStyle || null,
    updated_at: new Date().toISOString(),
  };
  if (rowId) {
    const { error } = await supabase.from("entries").update(payload).eq("id", rowId);
    return { error, rowId };
  }
  const { data, error } = await supabase.from("entries").insert(payload).select("id").single();
  return { error, rowId: data?.id };
}

async function deleteEntryFromCloud(rowId) {
  if (!rowId) return;
  await supabase.from("entries").delete().eq("id", rowId);
}

// ---- Design tokens ----
const LIGHT_COLORS = {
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

const DARK_COLORS = {
  bg: "#1B2320",
  surface: "#242E29",
  surfaceAlt: "#2B3631",
  ink: "#EAE7DE",
  inkMuted: "#93998F",
  accent: "#8FB39E",
  accentSoft: "#3C4B43",
  border: "#3A453F",
  todayRing: "#E0996B",
};

const FONT_DISPLAY = "'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, serif";
const FONT_BODY = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
const FONT_MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

const FONT_STYLES = {
  sans: FONT_BODY,
  serif: "'Iowan Old Style', 'Nanum Myeongjo', 'Noto Serif KR', Georgia, serif",
  handwriting: "'Segoe Print', 'Bradley Hand', 'Nanum Pen Script', 'Comic Sans MS', cursive",
};

const DAILY_QUESTIONS = {
  ko: [
    "오늘 감사했던 일은?", "오늘 나를 웃게 한 건?", "오늘 가장 행복했던 순간은?",
    "오늘 마음이 편안해졌던 때는?", "오늘 나에게 위로가 된 것은?", "오늘 기분 좋았던 이유는?",
    "오늘 마음이 따뜻해졌던 순간은?", "오늘 스스로가 대견했던 일은?", "오늘 뿌듯했던 순간은?",
    "오늘 나를 미소짓게 한 사소한 일은?", "오늘 가장 힘들었던 순간은?", "오늘 극복한 어려움이 있다면?",
    "오늘 참아낸 일은?", "오늘 스트레스를 받았던 순간은?", "오늘 마음이 무거웠던 이유는?",
    "오늘 포기하고 싶었지만 하지 않은 일은?", "오늘 나를 시험에 들게 한 일은?", "오늘 예상치 못했던 어려움은?",
    "오늘 도움이 필요했던 순간은?", "오늘 잘 버텨낸 일은?", "오늘 누구와 가장 많은 시간을 보냈나요?",
    "오늘 누군가에게 고마움을 느꼈다면?", "오늘 그리웠던 사람은?", "오늘 나를 웃게 한 사람은?",
    "오늘 대화가 기억에 남는 사람은?", "오늘 연락하고 싶었던 사람은?", "오늘 누군가에게 힘이 되어준 순간은?",
    "오늘 새롭게 알게 된 사람이 있다면?", "오늘 함께 있어 좋았던 사람은?", "오늘 누군가에게 미안했던 일은?",
    "오늘 새롭게 배운 것은?", "오늘 깨달은 것은?", "오늘 나 자신에 대해 알게 된 점은?",
    "오늘 실수에서 배운 것은?", "오늘 새롭게 시도한 것은?", "오늘 궁금해진 것은?",
    "오늘 다르게 생각하게 된 것은?", "오늘 조금 더 성장했다고 느낀 순간은?", "오늘 읽거나 들은 것 중 인상 깊었던 건?",
    "오늘 나에게 영감을 준 것은?", "오늘 가장 맛있었던 음식은?", "오늘 하루를 색깔로 표현한다면?",
    "오늘 인상 깊었던 풍경은?", "오늘 들었던 좋은 노래는?", "오늘 날씨는 기분에 어떤 영향을 줬나요?",
    "오늘 가장 좋았던 냄새나 소리는?", "오늘 눈에 띄었던 사소한 것은?", "오늘 하늘은 어땠나요?",
    "오늘 몸이 가장 편안했던 순간은?", "오늘 가장 평온했던 순간은?", "오늘 나에게 해주고 싶은 말은?",
    "오늘 하루를 한 문장으로 요약한다면?", "오늘 나를 칭찬하고 싶은 일은?", "오늘 문득 떠오른 생각은?",
    "오늘 나에게 필요했던 것은?", "오늘 내 마음 상태를 한 단어로 표현한다면?", "오늘 나답다고 느낀 순간은?",
    "오늘 내가 가장 나 다웠던 행동은?", "오늘 스스로에게 관대했던 순간은?", "오늘 나를 돌아보게 한 일은?",
    "오늘 이루고 싶었던 작은 목표는?", "오늘 내일의 나에게 남기고 싶은 말은?", "오늘 계획대로 되지 않은 일은?",
    "오늘 다음에 다르게 해보고 싶은 것은?", "오늘 미뤄둔 일이 있다면?", "오늘 앞으로 기대되는 것은?",
    "오늘 준비하고 있는 일은?", "오늘 마음속으로 다짐한 것은?", "오늘 이루고 싶은 꿈이 떠올랐다면?",
    "오늘 변화하고 싶다고 느낀 부분은?", "오늘 하지 못해서 아쉬웠던 것은?", "오늘 놓치고 싶지 않은 순간은?",
    "오늘 다시 되돌리고 싶은 순간이 있다면?", "오늘 조금 더 잘하고 싶었던 일은?", "오늘 문득 그리웠던 것은?",
    "오늘 후회되는 선택이 있다면?", "오늘 말하지 못한 것이 있다면?", "오늘 시간이 부족했던 일은?",
    "오늘 조금 더 신경 썼어야 했던 일은?", "오늘 아쉬웠던 순간을 하나 꼽는다면?", "오늘 소소하지만 확실했던 행복은?",
    "오늘 하루 중 가장 좋았던 5분은?", "오늘 나를 놀라게 한 일은?", "오늘 예상치 못한 즐거움이 있었다면?",
    "오늘 반복되는 일상 중 좋았던 부분은?", "오늘 나를 편안하게 해준 건?", "오늘 여유를 느꼈던 순간은?",
    "오늘 쉬면서 좋았던 순간은?", "오늘 좋아하는 걸 했던 시간은?", "오늘 나를 즐겁게 한 소소한 습관은?",
    "오늘 하루를 마무리하며 드는 생각은?", "오늘 내가 잘 견뎌낸 일은?", "오늘 몸과 마음의 컨디션은 어땠나요?",
    "오늘 유독 신경 쓰였던 일은?", "오늘 나에게 힘이 된 말이나 행동은?", "오늘 하루 중 가장 바빴던 순간은?",
    "오늘 하루 중 가장 조용했던 순간은?", "오늘 잊고 싶지 않은 대화는?", "오늘 스스로에게 묻고 싶은 질문은?",
    "오늘 하루를 돌아보며 느끼는 감정은?",
  ],
  en: [
    "What are you grateful for today?", "What made you smile today?", "What was your happiest moment today?",
    "When did you feel most at ease today?", "What comforted you today?", "Why did you feel good today?",
    "When did your heart feel warm today?", "What made you proud of yourself today?", "What gave you a sense of accomplishment today?",
    "What small thing made you smile today?", "What was the hardest part of today?", "What difficulty did you overcome today?",
    "What did you endure today?", "When did you feel stressed today?", "What weighed on your heart today?",
    "What did you want to give up on but didn't?", "What tested you today?", "What unexpected difficulty came up today?",
    "When did you need help today?", "What did you get through today?", "Who did you spend the most time with today?",
    "Who are you thankful for today?", "Who did you miss today?", "Who made you laugh today?",
    "Who did you have a memorable conversation with today?", "Who did you want to reach out to today?", "When did you support someone today?",
    "Did you meet someone new today?", "Who was it nice to be around today?", "Who do you feel sorry toward today?",
    "What's something new you learned today?", "What did you realize today?", "What did you learn about yourself today?",
    "What did a mistake teach you today?", "What did you try for the first time today?", "What made you curious today?",
    "What changed your perspective today?", "When did you feel like you grew a little today?", "What did you read or hear that stuck with you today?",
    "What inspired you today?", "What was the best thing you ate today?", "If today had a color, what would it be?",
    "What scenery caught your eye today?", "What song did you enjoy today?", "How did the weather affect your mood today?",
    "What was the best smell or sound today?", "What small thing caught your attention today?", "What did the sky look like today?",
    "When was your body most at ease today?", "What was your calmest moment today?", "What would you say to yourself today?",
    "Sum up today in one sentence.", "What's something you'd praise yourself for today?", "What thought crossed your mind today?",
    "What did you need today?", "Describe your mood today in one word.", "When did you feel most like yourself today?",
    "What was the most \"you\" thing you did today?", "When were you gentle with yourself today?", "What made you reflect on yourself today?",
    "What small goal did you have today?", "What would you tell tomorrow's you?", "What didn't go as planned today?",
    "What would you do differently next time?", "What have you been putting off?", "What are you looking forward to?",
    "What are you preparing for these days?", "What did you quietly resolve to do today?", "Did a dream come to mind today?",
    "What part of yourself do you want to change?", "What did you wish you'd done today?", "What moment don't you want to forget?",
    "Is there a moment today you'd want to redo?", "What did you wish you'd done a little better?", "What did you find yourself missing today?",
    "Is there a choice you regret today?", "Is there something you didn't get to say?", "What did you run out of time for today?",
    "What deserved a little more of your attention today?", "If you had to pick one regret from today, what would it be?", "What small but certain happiness did you find today?",
    "What were the best five minutes of today?", "What surprised you today?", "Was there an unexpected joy today?",
    "What part of your routine felt good today?", "What brought you comfort today?", "When did you feel a sense of ease today?",
    "When was resting good today?", "When did you do something you love today?", "What small habit brought you joy today?",
    "What thought comes to mind as today ends?", "What did you get through today?", "How was your body and mind feeling today?",
    "What weighed on your mind today?", "What word or gesture gave you strength today?", "What was the busiest moment of your day?",
    "What was the quietest moment of your day?", "What conversation don't you want to forget?", "What question do you want to ask yourself today?",
    "What feeling comes up as you look back on today?",
  ],
};

function pickRandomQuestionIndex(lang) {
  const pool = DAILY_QUESTIONS[lang] || DAILY_QUESTIONS.ko;
  return Math.floor(Math.random() * pool.length);
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
const MONTH_NAMES = [
  "1월", "2월", "3월", "4월", "5월", "6월",
  "7월", "8월", "9월", "10월", "11월", "12월",
];

const STRINGS = {
  ko: {
    subtitle: "잠깐 머무르는 메모",
    streakSuffix: (n) => `${n}일 연속`,
    totalSuffix: (n) => `총 ${n}일 기록`,
    placeholder: "오늘은 어떤 하루였나요?",
    charCount: (n) => `${n}자`,
    addPhoto: (n) => `사진 추가 (${n}/2)`,
    removePhoto: "사진 삭제",
    cropTitle: "사진 위치 조정",
    cropHint: "드래그해서 위치를 옮기고, 아래 슬라이더로 확대/축소하세요",
    cropCancel: "취소",
    cropConfirm: "확인",
    saved: "저장됨",
    saving: "저장 중",
    today: "오늘",
    searchPlaceholder: "키워드로 검색",
    noMatch: "일치하는 기록이 없어요.",
    noEntries: "아직 쓴 기록이 없어요.",
    moodOnly: "오늘의 기분만 기록했어요.",
    photoOnly: "사진으로 기록했어요.",
    moodAndPhotoOnly: "기분과 사진으로 기록했어요.",
    statsTitle: (y, m) => `${y}년 ${m}, 마음은 이랬어요`,
    noMoodThisMonth: "이번 달엔 아직 기록된 기분이 없어요.",
    daysSuffix: (n) => `${n}일`,
    ariaSearch: "검색 및 전체 기록 보기",
    ariaStats: "이번 달 마음 보기",
    ariaGoCalendar: "캘린더 보기",
    ariaGoMemo: "메모 쓰기",
    ariaSettings: "설정",
    ariaPrevMonth: "이전 달",
    ariaNextMonth: "다음 달",
    ariaClose: "닫기",
    settingsTitle: "설정",
    languageLabel: "언어",
    loginWithGoogle: "Google로 로그인",
    loginWithKakao: "카카오로 로그인",
    loginError: "로그인에 실패했어요. 다시 시도해 주세요.",
    signOut: "로그아웃",
    nicknameLabel: "닉네임",
    nicknamePlaceholder: "메모 화면에서 불릴 이름",
    nicknameSave: "저장",
    themeLabel: "테마",
    themeLight: "라이트",
    themeDark: "다크",
    fontLabel: "글자 크기",
    fontSmall: "작게",
    fontMedium: "보통",
    fontLarge: "크게",
    fontStyleLabel: "글꼴 스타일",
    fontStyleSans: "산세리프",
    fontStyleSerif: "세리프",
    fontStyleHandwriting: "손글씨",
    featureSettingsLabel: "기능 설정",
    dailyQuestionLabel: "오늘의 질문",
    dailyQuestionDesc: "메모 칸에 매일 다른 질문을 보여줘요",
    alarmLabel: "메모 알람",
    alarmDesc: "정해둔 시간에 오늘의 기록을 알려드려요. (이 탭이 열려있을 때만 동작해요)",
    alarmOn: "켜짐",
    alarmOff: "꺼짐",
    alarmBody: "오늘 하루는 어땠나요? 잠깐 들러서 기록해보세요.",
    ariaDelete: "이 기록 삭제",
    deleteConfirm: "다시 누르면 삭제돼요",
    entriesTab: "전체 기록",
    trashTab: "휴지통",
    restoreLabel: "복원",
    permanentDeleteLabel: "완전 삭제",
    emptyTrash: "휴지통이 비어있어요.",
    daysLeftSuffix: (n) => (n <= 0 ? "오늘 중 삭제돼요" : `${n}일 후 삭제돼요`),
    exportLabel: "PDF 저장하기",
    exportUnsupported: "지금 미리보기 화면에서는 인쇄가 막혀 있어요. 실제 배포된 사이트에서 다시 시도해 주세요.",
    exportModalTitle: "저장할 메모 선택",
    exportRangeLabel: "기간으로 선택",
    exportApplyRange: "적용",
    exportSelectAll: "전체 선택",
    exportDeselectAll: "전체 해제",
    exportConfirm: (n) => `저장하기 (${n}개)`,
    exportTitleMain: "하루 정거장",
    exportTitleSuffix: " _ 모음집",
    exportSubtitle: (n) => `총 ${n}개의 기록`,
    exportEmptyMood: "",
    weekdays: WEEKDAYS,
    months: MONTH_NAMES,
    dateLabel: (y, m, d, wd) => `${y}년 ${m}월 ${d}일 (${wd})`,
  },
  en: {
    subtitle: "A quick stop for your thoughts",
    streakSuffix: (n) => `${n} day streak`,
    totalSuffix: (n) => `${n} entries total`,
    placeholder: "How was your day?",
    charCount: (n) => `${n} characters`,
    addPhoto: (n) => `Add photo (${n}/2)`,
    removePhoto: "Remove photo",
    cropTitle: "Adjust photo",
    cropHint: "Drag to reposition, use the slider to zoom in/out",
    cropCancel: "Cancel",
    cropConfirm: "Confirm",
    saved: "Saved",
    saving: "Saving",
    today: "Today",
    searchPlaceholder: "Search keywords",
    noMatch: "No matching entries.",
    noEntries: "No entries yet.",
    moodOnly: "Mood recorded, no notes.",
    photoOnly: "Recorded with a photo.",
    moodAndPhotoOnly: "Recorded with mood and a photo.",
    statsTitle: (y, m) => `${m} ${y}: how you felt`,
    noMoodThisMonth: "No moods recorded this month yet.",
    daysSuffix: (n) => `${n} day${n === 1 ? "" : "s"}`,
    ariaSearch: "Search & view all entries",
    ariaStats: "View this month's moods",
    ariaGoCalendar: "View calendar",
    ariaGoMemo: "Write a memo",
    ariaSettings: "Settings",
    ariaPrevMonth: "Previous month",
    ariaNextMonth: "Next month",
    ariaClose: "Close",
    settingsTitle: "Settings",
    languageLabel: "Language",
    loginWithGoogle: "Sign in with Google",
    loginWithKakao: "Sign in with Kakao",
    loginError: "Sign-in failed. Please try again.",
    signOut: "Sign out",
    nicknameLabel: "Nickname",
    nicknamePlaceholder: "What should we call you?",
    nicknameSave: "Save",
    themeLabel: "Theme",
    themeLight: "Light",
    themeDark: "Dark",
    fontLabel: "Font size",
    fontSmall: "Small",
    fontMedium: "Medium",
    fontLarge: "Large",
    fontStyleLabel: "Font style",
    fontStyleSans: "Sans-serif",
    fontStyleSerif: "Serif",
    fontStyleHandwriting: "Handwriting",
    featureSettingsLabel: "Features",
    dailyQuestionLabel: "Daily question",
    dailyQuestionDesc: "Shows a different writing prompt each day",
    alarmLabel: "Memo reminder",
    alarmDesc: "We'll remind you to write at this time. (Only works while this tab is open.)",
    alarmOn: "On",
    alarmOff: "Off",
    alarmBody: "How was your day? Stop by and write a note.",
    ariaDelete: "Delete this entry",
    deleteConfirm: "Tap again to delete",
    entriesTab: "All entries",
    trashTab: "Trash",
    restoreLabel: "Restore",
    permanentDeleteLabel: "Delete forever",
    emptyTrash: "Trash is empty.",
    daysLeftSuffix: (n) => (n <= 0 ? "Removed today" : `Removed in ${n} day${n === 1 ? "" : "s"}`),
    exportLabel: "Save as PDF",
    exportUnsupported: "Printing is blocked in this preview. Please try again on the deployed site.",
    exportModalTitle: "Select memos to save",
    exportRangeLabel: "Select by date range",
    exportApplyRange: "Apply",
    exportSelectAll: "Select all",
    exportDeselectAll: "Deselect all",
    exportConfirm: (n) => `Save (${n})`,
    exportTitleMain: "Daily Stop",
    exportTitleSuffix: " _ Collection",
    exportSubtitle: (n) => `${n} entries total`,
    exportEmptyMood: "",
    weekdays: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    months: [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December",
    ],
    dateLabel: (y, m, d, wd) => `${m} ${d}, ${y} (${wd})`,
  },
};

const MOODS = [
  { value: "great", label: { ko: "매우 좋음", en: "Great" }, img: moodGreat },
  { value: "good", label: { ko: "좋음", en: "Good" }, img: moodGood },
  { value: "okay", label: { ko: "보통", en: "Okay" }, img: moodOkay },
  { value: "bad", label: { ko: "나쁨", en: "Bad" }, img: moodBad },
  { value: "terrible", label: { ko: "매우 나쁨", en: "Terrible" }, img: moodTerrible },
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

function densityStyle(len, colorSet) {
  if (!len) {
    return {
      background: "transparent",
      border: `1px dashed ${colorSet.border}`,
    };
  }
  const [r, g, b] = hexToRgb(colorSet.accent);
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
  const startOffset = firstDay.getDay(); // 0 = Sun
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
  while (cells.length % 7 !== 0) cells.push(null);

  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

function emptyTextPlaceholder(item, lang) {
  const hasPhoto = item.photos && item.photos.length > 0;
  if (item.mood && hasPhoto) return STRINGS[lang].moodAndPhotoOnly;
  if (hasPhoto) return STRINGS[lang].photoOnly;
  return STRINGS[lang].moodOnly;
}

function formatDateLabel(date, lang) {
  const s = STRINGS[lang];
  return s.dateLabel(
    date.getFullYear(),
    lang === "ko" ? date.getMonth() + 1 : s.months[date.getMonth()],
    date.getDate(),
    s.weekdays[date.getDay()]
  );
}

function highlightMatch(text, query, colors) {
  if (!query || !query.trim()) return text;
  const q = query.trim();
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${escaped})`, "gi"));
  return parts.map((part, i) =>
    part.toLowerCase() === q.toLowerCase() ? (
      <mark
        key={i}
        style={{
          background: colors.accentSoft,
          color: colors.ink,
          borderRadius: 3,
          padding: "0 1px",
        }}
      >
        {part}
      </mark>
    ) : (
      part
    )
  );
}

function normalizeEntries(data) {
  const next = {};
  Object.keys(data || {}).forEach((k) => {
    const v = data[k];
    if (typeof v === "string") {
      next[k] = { text: v, mood: null, photos: [], fontStyle: null };
    } else if (v && typeof v === "object") {
      next[k] = {
        text: v.text || "",
        mood: v.mood || null,
        photos: Array.isArray(v.photos) ? v.photos.slice(0, 2) : [],
        fontStyle: v.fontStyle || null,
      };
    }
  });
  return next;
}

function compressImageFile(file, maxDim, quality) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > height && width > maxDim) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else if (height >= width && height > maxDim) {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

const WHEEL_ITEM_HEIGHT = 36;
const CROP_FRAME_W = 320;
const CROP_FRAME_H = 240;

function WheelColumn({ items, value, onChange, colors, width, formatter, circular }) {
  const ref = useRef(null);
  const scrollTimer = useRef(null);
  const recenterTimer = useRef(null);
  const isProgrammatic = useRef(false);
  const baseLen = items.length;
  const REPEAT = circular ? 9 : 1;
  const MID = Math.floor(REPEAT / 2);

  const displayItems = useMemo(() => {
    if (!circular) return items;
    const arr = [];
    for (let r = 0; r < REPEAT; r++) arr.push(...items);
    return arr;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, circular]);

  useEffect(() => {
    const baseIdx = items.indexOf(value);
    if (baseIdx === -1 || !ref.current) return;
    const idx = circular ? MID * baseLen + baseIdx : baseIdx;
    isProgrammatic.current = true;
    ref.current.scrollTop = idx * WHEEL_ITEM_HEIGHT;
    setTimeout(() => {
      isProgrammatic.current = false;
    }, 60);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleScroll = () => {
    if (isProgrammatic.current) return;
    if (scrollTimer.current) clearTimeout(scrollTimer.current);
    scrollTimer.current = setTimeout(() => {
      if (!ref.current) return;
      let idx = Math.round(ref.current.scrollTop / WHEEL_ITEM_HEIGHT);
      idx = Math.max(0, Math.min(displayItems.length - 1, idx));
      ref.current.scrollTo({ top: idx * WHEEL_ITEM_HEIGHT, behavior: "smooth" });
      const baseIdx = ((idx % baseLen) + baseLen) % baseLen;
      const val = items[baseIdx];
      if (val !== value) onChange(val);

      if (circular) {
        if (recenterTimer.current) clearTimeout(recenterTimer.current);
        recenterTimer.current = setTimeout(() => {
          if (!ref.current) return;
          const midIdx = MID * baseLen + baseIdx;
          if (idx !== midIdx) {
            isProgrammatic.current = true;
            ref.current.scrollTop = midIdx * WHEEL_ITEM_HEIGHT;
            setTimeout(() => {
              isProgrammatic.current = false;
            }, 30);
          }
        }, 320);
      }
    }, 130);
  };

  return (
    <div
      ref={ref}
      onScroll={handleScroll}
      className="hide-scrollbar"
      style={{
        height: WHEEL_ITEM_HEIGHT * 3,
        width,
        overflowY: "auto",
        scrollSnapType: "y mandatory",
        padding: `${WHEEL_ITEM_HEIGHT}px 0`,
      }}
    >
      {displayItems.map((it, i) => (
        <div
          key={i}
          style={{
            height: WHEEL_ITEM_HEIGHT,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            scrollSnapAlign: "center",
            fontFamily: FONT_MONO,
            fontSize: it === value ? 17 : 15,
            fontWeight: it === value ? 700 : 400,
            color: it === value ? colors.ink : colors.inkMuted,
          }}
        >
          {formatter(it)}
        </div>
      ))}
    </div>
  );
}

function TimeWheelPicker({ colors, hour, minute, ampm, onChange }) {
  const hours = Array.from({ length: 12 }, (_, i) => i + 1);
  const minutes = Array.from({ length: 60 }, (_, i) => i);
  const ampms = ["AM", "PM"];

  return (
    <div
      style={{
        position: "relative",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        gap: 2,
        background: colors.surface,
        border: `1px solid ${colors.border}`,
        borderRadius: 12,
        padding: "0 6px",
      }}
    >
      <style>{`.hide-scrollbar::-webkit-scrollbar{display:none}.hide-scrollbar{-ms-overflow-style:none;scrollbar-width:none;}`}</style>
      <div
        style={{
          position: "absolute",
          top: WHEEL_ITEM_HEIGHT,
          left: 6,
          right: 6,
          height: WHEEL_ITEM_HEIGHT,
          borderTop: `1px solid ${colors.border}`,
          borderBottom: `1px solid ${colors.border}`,
          pointerEvents: "none",
        }}
      />
      <WheelColumn
        items={ampms}
        value={ampm}
        onChange={(v) => onChange({ alarmAmPm: v })}
        colors={colors}
        width={48}
        formatter={(v) => v}
      />
      <WheelColumn
        items={hours}
        value={hour}
        onChange={(v) => onChange({ alarmHour: v })}
        colors={colors}
        width={40}
        formatter={(v) => String(v)}
        circular
      />
      <div
        style={{
          fontFamily: FONT_MONO,
          color: colors.inkMuted,
          fontSize: 16,
        }}
      >
        :
      </div>
      <WheelColumn
        items={minutes}
        value={minute}
        onChange={(v) => onChange({ alarmMinute: v })}
        colors={colors}
        width={40}
        formatter={(v) => String(v).padStart(2, "0")}
        circular
      />
    </div>
  );
}

export default function App() {
  const today = new Date();
  const [entries, setEntries] = useState({});
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [viewDate, setViewDate] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(today);
  const [draft, setDraft] = useState("");
  const [mood, setMood] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [cropImgSrc, setCropImgSrc] = useState(null);
  const [cropNatural, setCropNatural] = useState({ w: 0, h: 0 });
  const [cropScale, setCropScale] = useState(1);
  const [cropOffset, setCropOffset] = useState({ x: 0, y: 0 });
  const cropDragRef = useRef(null);
  const [saveState, setSaveState] = useState("idle"); // idle | saving | saved
  const saveTimers = useRef({});
  const entriesRef = useRef({});
  const [browseOpen, setBrowseOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statsOpen, setStatsOpen] = useState(false);
  const [statsMonth, setStatsMonth] = useState(new Date());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [lang, setLang] = useState("ko");
  const [theme, setTheme] = useState("light");
  const [fontScale, setFontScale] = useState("medium");
  const [fontStyle, setFontStyle] = useState("sans");
  const [dailyQuestionEnabled, setDailyQuestionEnabled] = useState(true);
  const [dailyQuestionIndex, setDailyQuestionIndex] = useState(() => pickRandomQuestionIndex("ko"));
  const [alarmEnabled, setAlarmEnabled] = useState(false);
  const [alarmHour, setAlarmHour] = useState(7);
  const [alarmMinute, setAlarmMinute] = useState(0);
  const [alarmAmPm, setAlarmAmPm] = useState("PM");
  const [trash, setTrash] = useState({});
  const trashRef = useRef({});
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [browseTab, setBrowseTab] = useState("entries"); // entries | trash
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [mainView, setMainView] = useState("memo"); // memo | calendar
  const [exportSelected, setExportSelected] = useState({});
  const [exportFrom, setExportFrom] = useState("");
  const [exportTo, setExportTo] = useState("");
  const [session, setSession] = useState(null);
  const [nickname, setNickname] = useState("");
  const [nicknameDraft, setNicknameDraft] = useState("");
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState(false);

  const colors = theme === "dark" ? DARK_COLORS : LIGHT_COLORS;
  const FONT_SCALE = { small: 0.9, medium: 1, large: 1.15 }[fontScale];
  const bodyFont = FONT_STYLES[fontStyle];

  const selectedKey = toKey(selectedDate);

  // Auth: watch the signed-in session
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  const handleGoogleLogin = async () => {
    setAuthError(false);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin },
    });
    if (error) setAuthError(true);
  };

  const handleKakaoLogin = async () => {
    setAuthError(false);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "kakao",
      options: { redirectTo: window.location.origin },
    });
    if (error) setAuthError(true);
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setEntries({});
    entriesRef.current = {};
    setDraft("");
    setMood(null);
    setPhotos([]);
    setLoaded(false);
  };

  // Load this user's entries from the cloud once signed in
  useEffect(() => {
    if (!session?.user?.id) return;
    (async () => {
      try {
        const cloudData = await loadEntriesFromCloud(session.user.id);

        // One-time migration: if the cloud has nothing yet but this browser
        // has locally-saved entries from before login existed, upload them.
        if (Object.keys(cloudData).length === 0) {
          try {
            const localResult = await storageGet("journal-entries");
            const localRaw = localResult ? JSON.parse(localResult.value) : {};
            const localNormalized = normalizeEntries(localRaw);
            const localKeys = Object.keys(localNormalized).filter((k) => {
              const e = localNormalized[k];
              return (e.text && e.text.trim()) || e.mood || (e.photos && e.photos.length);
            });
            for (const k of localKeys) {
              const { rowId } = await upsertEntryToCloud(session.user.id, k, localNormalized[k]);
              cloudData[k] = { ...localNormalized[k], _rowId: rowId };
            }
          } catch (e) {
            // ignore migration errors
          }
        }

        setEntries(cloudData);
        entriesRef.current = cloudData;
        setDraft(cloudData[selectedKey]?.text || "");
        setMood(cloudData[selectedKey]?.mood || null);
        setPhotos(cloudData[selectedKey]?.photos || []);
      } catch (e) {
        setEntries({});
        entriesRef.current = {};
      } finally {
        setLoaded(true);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user?.id]);

  // Load local preferences (language, theme, font, alarm, trash) once on mount
  useEffect(() => {
    (async () => {
      try {
        const langResult = await storageGet("journal-lang");
        if (langResult && (langResult.value === "ko" || langResult.value === "en")) {
          setLang(langResult.value);
        }
      } catch (e) {
        // keep default
      }
      try {
        const nicknameResult = await storageGet("journal-nickname");
        if (nicknameResult && nicknameResult.value) {
          setNickname(nicknameResult.value);
          setNicknameDraft(nicknameResult.value);
        }
      } catch (e) {
        // keep default
      }
      try {
        const prefsResult = await storageGet("journal-prefs");
        if (prefsResult) {
          const prefs = JSON.parse(prefsResult.value);
          if (prefs.theme) setTheme(prefs.theme);
          if (prefs.fontScale) setFontScale(prefs.fontScale);
          if (prefs.fontStyle) setFontStyle(prefs.fontStyle);
          if (typeof prefs.dailyQuestionEnabled === "boolean")
            setDailyQuestionEnabled(prefs.dailyQuestionEnabled);
          if (typeof prefs.alarmEnabled === "boolean") setAlarmEnabled(prefs.alarmEnabled);
          if (typeof prefs.alarmHour === "number") setAlarmHour(prefs.alarmHour);
          if (typeof prefs.alarmMinute === "number") setAlarmMinute(prefs.alarmMinute);
          if (prefs.alarmAmPm) setAlarmAmPm(prefs.alarmAmPm);
        }
      } catch (e) {
        // keep defaults
      }
      try {
        const trashResult = await storageGet("journal-trash");
        const rawTrash = trashResult ? JSON.parse(trashResult.value) : {};
        const now = Date.now();
        const cleaned = {};
        Object.keys(rawTrash).forEach((k) => {
          const item = rawTrash[k];
          if (item && now - item.deletedAt < 7 * 24 * 60 * 60 * 1000) {
            cleaned[k] = item;
          }
        });
        setTrash(cleaned);
        trashRef.current = cleaned;
        if (JSON.stringify(cleaned) !== JSON.stringify(rawTrash)) {
          storageSet("journal-trash", JSON.stringify(cleaned)).catch(() => {});
        }
      } catch (e) {
        setTrash({});
        trashRef.current = {};
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleNicknameSave = () => {
    const trimmed = nicknameDraft.trim().slice(0, 20);
    setNickname(trimmed);
    setNicknameDraft(trimmed);
    storageSet("journal-nickname", trimmed).catch(() => {});
  };

  const handleLangChange = (value) => {
    setLang(value);
    storageSet("journal-lang", value).catch(() => {});
  };

  const persistPrefs = (next) => {
    storageSet(
      "journal-prefs",
      JSON.stringify({
        theme,
        fontScale,
        fontStyle,
        dailyQuestionEnabled,
        alarmEnabled,
        alarmHour,
        alarmMinute,
        alarmAmPm,
        ...next,
      })
    )
      .catch(() => {});
  };

  const handleDailyQuestionToggle = (value) => {
    setDailyQuestionEnabled(value);
    persistPrefs({ dailyQuestionEnabled: value });
  };

  const handleThemeChange = (value) => {
    setTheme(value);
    persistPrefs({ theme: value });
  };

  const handleFontScaleChange = (value) => {
    setFontScale(value);
    persistPrefs({ fontScale: value });
  };

  const handleFontStyleChange = (value) => {
    setFontStyle(value);
    persistPrefs({ fontStyle: value });
  };

  const handleAlarmToggle = (value) => {
    setAlarmEnabled(value);
    persistPrefs({ alarmEnabled: value });
  };

  const handleAlarmTimeChange = (patch) => {
    const next = {
      alarmHour: patch.alarmHour ?? alarmHour,
      alarmMinute: patch.alarmMinute ?? alarmMinute,
      alarmAmPm: patch.alarmAmPm ?? alarmAmPm,
    };
    if (patch.alarmHour !== undefined) setAlarmHour(patch.alarmHour);
    if (patch.alarmMinute !== undefined) setAlarmMinute(patch.alarmMinute);
    if (patch.alarmAmPm !== undefined) setAlarmAmPm(patch.alarmAmPm);
    persistPrefs(next);
  };

  // When switching selected date, load its draft
  useEffect(() => {
    setDraft(entriesRef.current[selectedKey]?.text || "");
    setMood(entriesRef.current[selectedKey]?.mood || null);
    setPhotos(entriesRef.current[selectedKey]?.photos || []);
    setDailyQuestionIndex(pickRandomQuestionIndex(lang));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedKey]);

  // Daily reminder (best-effort, only fires while this tab stays open)
  useEffect(() => {
    if (!alarmEnabled) return;
    if (typeof Notification !== "undefined" && Notification.permission === "default") {
      Notification.requestPermission();
    }
    const target24Hour = (() => {
      let h = alarmHour % 12;
      if (alarmAmPm === "PM") h += 12;
      return h;
    })();
    let lastFired = "";
    const checkAndNotify = () => {
      const now = new Date();
      const stamp = toKey(now) + `T${now.getHours()}:${now.getMinutes()}`;
      if (
        now.getHours() === target24Hour &&
        now.getMinutes() === alarmMinute &&
        lastFired !== stamp
      ) {
        lastFired = stamp;
        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          new Notification(lang === "ko" ? "하루 정거장" : "Daily Stop", {
            body: STRINGS[lang].alarmBody,
          });
        }
      }
    };
    const id = setInterval(checkAndNotify, 20000);
    return () => clearInterval(id);
  }, [alarmEnabled, alarmHour, alarmMinute, alarmAmPm, lang]);

  const persist = useCallback(
    (dateKey, entryObj) => {
      setSaveState("saving");
      if (saveTimers.current[dateKey]) clearTimeout(saveTimers.current[dateKey]);
      saveTimers.current[dateKey] = setTimeout(async () => {
        if (!session?.user?.id) {
          setSaveState("idle");
          return;
        }
        try {
          const rowId = entriesRef.current[dateKey]?._rowId;
          const { error, rowId: newRowId } = await upsertEntryToCloud(
            session.user.id,
            dateKey,
            entryObj,
            rowId
          );
          if (error) {
            setSaveState("idle");
            setLoadError(true);
            return;
          }
          if (newRowId && entriesRef.current[dateKey]) {
            entriesRef.current[dateKey] = { ...entriesRef.current[dateKey], _rowId: newRowId };
          }
          setSaveState("saved");
        } catch (e) {
          setSaveState("idle");
          setLoadError(true);
        }
      }, 500);
    },
    [session]
  );

  const handleDraftChange = (text) => {
    setDraft(text);
    const next = {
      ...entriesRef.current,
      [selectedKey]: {
        ...(entriesRef.current[selectedKey] || {}),
        text,
        fontStyle: text.trim() ? fontStyle : entriesRef.current[selectedKey]?.fontStyle || null,
      },
    };
    entriesRef.current = next;
    setEntries(next);
    persist(selectedKey, next[selectedKey]);
  };

  const handleMoodChange = (value) => {
    const nextMood = mood === value ? null : value;
    setMood(nextMood);
    const next = {
      ...entriesRef.current,
      [selectedKey]: { ...(entriesRef.current[selectedKey] || {}), mood: nextMood },
    };
    entriesRef.current = next;
    setEntries(next);
    persist(selectedKey, next[selectedKey]);
  };

  const addPhotoDataUrl = (dataUrl) => {
    const nextPhotos = [...photos, dataUrl].slice(0, 2);
    setPhotos(nextPhotos);
    const next = {
      ...entriesRef.current,
      [selectedKey]: { ...(entriesRef.current[selectedKey] || {}), photos: nextPhotos },
    };
    entriesRef.current = next;
    setEntries(next);
    persist(selectedKey, next[selectedKey]);
  };

  const handleFileSelected = (file) => {
    if (!file || photos.length >= 2) return;
    setPhotoUploading(true);
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        setCropNatural({ w: img.naturalWidth, h: img.naturalHeight });
        setCropImgSrc(e.target.result);
        const minScale = Math.max(
          CROP_FRAME_W / img.naturalWidth,
          CROP_FRAME_H / img.naturalHeight
        );
        setCropScale(minScale);
        setCropOffset({
          x: (CROP_FRAME_W - img.naturalWidth * minScale) / 2,
          y: (CROP_FRAME_H - img.naturalHeight * minScale) / 2,
        });
        setCropModalOpen(true);
        setPhotoUploading(false);
      };
      img.onerror = () => setPhotoUploading(false);
      img.src = e.target.result;
    };
    reader.onerror = () => setPhotoUploading(false);
    reader.readAsDataURL(file);
  };

  const confirmCrop = () => {
    const canvas = document.createElement("canvas");
    const OUT_W = 700;
    const OUT_H = Math.round((OUT_W * CROP_FRAME_H) / CROP_FRAME_W);
    canvas.width = OUT_W;
    canvas.height = OUT_H;
    const ctx = canvas.getContext("2d");
    const factor = OUT_W / CROP_FRAME_W;
    const img = new Image();
    img.onload = () => {
      ctx.drawImage(
        img,
        cropOffset.x * factor,
        cropOffset.y * factor,
        cropNatural.w * cropScale * factor,
        cropNatural.h * cropScale * factor
      );
      const dataUrl = canvas.toDataURL("image/jpeg", 0.75);
      addPhotoDataUrl(dataUrl);
      setCropModalOpen(false);
      setCropImgSrc(null);
    };
    img.src = cropImgSrc;
  };

  const cancelCrop = () => {
    setCropModalOpen(false);
    setCropImgSrc(null);
  };

  const clampCropOffset = (offset, scale) => {
    const dispW = cropNatural.w * scale;
    const dispH = cropNatural.h * scale;
    const minX = Math.min(0, CROP_FRAME_W - dispW);
    const minY = Math.min(0, CROP_FRAME_H - dispH);
    return {
      x: Math.max(minX, Math.min(0, offset.x)),
      y: Math.max(minY, Math.min(0, offset.y)),
    };
  };

  const handleCropPointerDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    cropDragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      offsetX: cropOffset.x,
      offsetY: cropOffset.y,
    };
  };

  const handleCropPointerMove = (e) => {
    if (!cropDragRef.current) return;
    const dx = e.clientX - cropDragRef.current.startX;
    const dy = e.clientY - cropDragRef.current.startY;
    const next = clampCropOffset(
      { x: cropDragRef.current.offsetX + dx, y: cropDragRef.current.offsetY + dy },
      cropScale
    );
    setCropOffset(next);
  };

  const handleCropPointerUp = () => {
    cropDragRef.current = null;
  };

  const handleCropZoomChange = (newScale) => {
    setCropScale(newScale);
    setCropOffset((prev) => clampCropOffset(prev, newScale));
  };

  const handleRemovePhoto = (index) => {
    const nextPhotos = photos.filter((_, i) => i !== index);
    setPhotos(nextPhotos);
    const next = {
      ...entriesRef.current,
      [selectedKey]: { ...(entriesRef.current[selectedKey] || {}), photos: nextPhotos },
    };
    entriesRef.current = next;
    setEntries(next);
    persist(selectedKey, next[selectedKey]);
  };

  const hasContent = (e) =>
    !!(e && ((e.text && e.text.trim()) || e.mood || (e.photos && e.photos.length)));

  const persistTrash = (nextTrash) => {
    trashRef.current = nextTrash;
    setTrash(nextTrash);
    storageSet("journal-trash", JSON.stringify(nextTrash)).catch(() => {});
  };

  const handleDeleteEntry = (key) => {
    const entry = entriesRef.current[key];
    if (!hasContent(entry)) return;
    const rowId = entry._rowId;
    const nextEntries = { ...entriesRef.current };
    delete nextEntries[key];
    entriesRef.current = nextEntries;
    setEntries(nextEntries);
    if (rowId) deleteEntryFromCloud(rowId).catch(() => {});

    const nextTrash = {
      ...trashRef.current,
      [key]: {
        text: entry.text || "",
        mood: entry.mood || null,
        photos: entry.photos || [],
        fontStyle: entry.fontStyle || null,
        deletedAt: Date.now(),
      },
    };
    persistTrash(nextTrash);

    if (key === selectedKey) {
      setDraft("");
      setMood(null);
      setPhotos([]);
    }
    setConfirmingDelete(false);
  };

  const handleRestoreEntry = (key) => {
    const item = trashRef.current[key];
    if (!item) return;
    const restored = {
      text: item.text || "",
      mood: item.mood || null,
      photos: item.photos || [],
      fontStyle: item.fontStyle || null,
    };
    const nextEntries = { ...entriesRef.current, [key]: restored };
    entriesRef.current = nextEntries;
    setEntries(nextEntries);

    if (session?.user?.id) {
      upsertEntryToCloud(session.user.id, key, restored)
        .then(({ rowId }) => {
          if (rowId && entriesRef.current[key]) {
            entriesRef.current[key] = { ...entriesRef.current[key], _rowId: rowId };
            setEntries({ ...entriesRef.current });
          }
        })
        .catch(() => {});
    }

    const nextTrash = { ...trashRef.current };
    delete nextTrash[key];
    persistTrash(nextTrash);

    if (key === selectedKey) {
      setDraft(item.text || "");
      setMood(item.mood || null);
      setPhotos(item.photos || []);
    }
  };

  const handlePermanentDelete = (key) => {
    const nextTrash = { ...trashRef.current };
    delete nextTrash[key];
    persistTrash(nextTrash);
  };

  const streak = useMemo(() => {
    let count = 0;
    const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const todayKey = toKey(cursor);
    if (!hasContent(entries[todayKey])) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (hasContent(entries[toKey(cursor)])) {
      count++;
      cursor.setDate(cursor.getDate() - 1);
    }
    return count;
  }, [entries]); // eslint-disable-line react-hooks/exhaustive-deps

  const totalDays = useMemo(
    () => Object.values(entries).filter((v) => hasContent(v)).length,
    [entries]
  );

  const entryList = useMemo(() => {
    return Object.keys(entries)
      .filter((k) => hasContent(entries[k]))
      .sort((a, b) => (a < b ? 1 : -1))
      .map((k) => {
        const [y, m, d] = k.split("-").map(Number);
        return {
          key: k,
          date: new Date(y, m - 1, d),
          text: entries[k].text || "",
          mood: entries[k].mood,
          photos: entries[k].photos || [],
          fontStyle: entries[k].fontStyle || null,
        };
      });
  }, [entries]);

  const filteredList = useMemo(() => {
    if (!searchQuery.trim()) return entryList;
    const q = searchQuery.trim().toLowerCase();
    return entryList.filter((item) => item.text.toLowerCase().includes(q));
  }, [entryList, searchQuery]);

  const trashList = useMemo(() => {
    return Object.keys(trash)
      .sort((a, b) => (trash[b]?.deletedAt || 0) - (trash[a]?.deletedAt || 0))
      .map((k) => {
        const [y, m, d] = k.split("-").map(Number);
        const item = trash[k];
        const daysLeft = Math.max(
          0,
          7 - Math.floor((Date.now() - item.deletedAt) / (24 * 60 * 60 * 1000))
        );
        return {
          key: k,
          date: new Date(y, m - 1, d),
          text: item.text || "",
          mood: item.mood,
          photos: item.photos || [],
          fontStyle: item.fontStyle || null,
          daysLeft,
        };
      });
  }, [trash]);

  const monthMoodCounts = useMemo(() => {
    const y = statsMonth.getFullYear();
    const m = statsMonth.getMonth();
    const prefix = `${y}-${pad(m + 1)}-`;
    const counts = {};
    MOODS.forEach((mo) => (counts[mo.value] = 0));
    Object.keys(entries).forEach((k) => {
      if (k.startsWith(prefix) && entries[k]?.mood) {
        counts[entries[k].mood] = (counts[entries[k].mood] || 0) + 1;
      }
    });
    return counts;
  }, [entries, statsMonth]);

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

  const selectedLabel = formatDateLabel(selectedDate, lang);

  const printList = useMemo(() => {
    return entryList
      .filter((item) => exportSelected[item.key])
      .sort((a, b) => (a.key < b.key ? -1 : 1));
  }, [entryList, exportSelected]);

  const openExportModal = () => {
    const todayD = new Date();
    const monthAgo = new Date(todayD.getFullYear(), todayD.getMonth() - 1, todayD.getDate());
    const fromStr = toKey(monthAgo);
    const toStr = toKey(todayD);

    const initialSelected = {};
    entryList.forEach((item) => {
      initialSelected[item.key] = item.key >= fromStr && item.key <= toStr;
    });

    setExportSelected(initialSelected);
    setExportFrom(fromStr);
    setExportTo(toStr);
    setExportModalOpen(true);
  };

  const toggleExportKey = (key) => {
    setExportSelected((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const applyExportRange = () => {
    if (!exportFrom && !exportTo) return;
    setExportSelected((prev) => {
      const next = { ...prev };
      entryList.forEach((item) => {
        const inRange = (!exportFrom || item.key >= exportFrom) && (!exportTo || item.key <= exportTo);
        next[item.key] = inRange;
      });
      return next;
    });
  };

  const setAllExportSelected = (value) => {
    const next = {};
    entryList.forEach((item) => {
      next[item.key] = value;
    });
    setExportSelected(next);
  };

  const userMeta = session?.user?.user_metadata || {};
  const userAvatarUrl = userMeta.avatar_url || userMeta.picture || null;
  const userDisplayName =
    userMeta.full_name || userMeta.name || userMeta.nickname || session?.user?.email || "";
  const userInitial = userDisplayName ? userDisplayName.trim()[0].toUpperCase() : "?";
  const authProvider = session?.user?.app_metadata?.provider || "";
  const providerBadge =
    authProvider === "google" ? "G" : authProvider === "kakao" ? "K" : null;
  const providerBadgeColor =
    authProvider === "google" ? "#4285F4" : authProvider === "kakao" ? "#3C1E1E" : colors.accent;
  const providerBadgeBg = authProvider === "kakao" ? "#FEE500" : "#FFFFFF";

  const runExport = () => {
    setExportModalOpen(false);
    try {
      if (typeof window.print !== "function") {
        throw new Error("print unsupported");
      }
      window.print();
    } catch (e) {
      window.alert(STRINGS[lang].exportUnsupported);
    }
  };

  if (authLoading) {
    return (
      <div
        style={{
          minHeight: "100vh",
          background: colors.bg,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Loader2 size={22} color={colors.inkMuted} />
      </div>
    );
  }

  if (!session) {
    return (
      <div
        style={{
          minHeight: "100vh",
          background: colors.bg,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
          fontFamily: FONT_BODY,
        }}
      >
        <div
          style={{
            fontFamily: FONT_DISPLAY,
            fontSize: 30,
            fontWeight: 600,
            color: colors.ink,
            marginBottom: 6,
          }}
        >
          하루 정거장
        </div>
        <div
          style={{
            fontSize: 14,
            color: colors.inkMuted,
            marginBottom: 36,
          }}
        >
          {STRINGS[lang].subtitle}
        </div>
        <button
          onClick={handleGoogleLogin}
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            width: 260,
            background: colors.surface,
            border: `1px solid ${colors.border}`,
            borderRadius: 12,
            padding: "13px 22px",
            fontSize: 15,
            fontWeight: 600,
            color: colors.ink,
            cursor: "pointer",
            boxShadow: "0 1px 2px rgba(38,49,58,0.06)",
          }}
        >
          <svg width="18" height="18" viewBox="0 0 18 18">
            <path
              fill="#4285F4"
              d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.71v2.26h2.9c1.7-1.57 2.7-3.88 2.7-6.61z"
            />
            <path
              fill="#34A853"
              d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.9-2.26c-.8.54-1.84.86-3.06.86-2.35 0-4.34-1.59-5.05-3.72H.96v2.33A9 9 0 0 0 9 18z"
            />
            <path
              fill="#FBBC05"
              d="M3.95 10.7A5.4 5.4 0 0 1 3.67 9c0-.59.1-1.17.28-1.7V4.97H.96A9 9 0 0 0 0 9c0 1.45.35 2.83.96 4.03l2.99-2.33z"
            />
            <path
              fill="#EA4335"
              d="M9 3.58c1.32 0 2.51.46 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.97l2.99 2.33C4.66 5.17 6.65 3.58 9 3.58z"
            />
          </svg>
          {STRINGS[lang].loginWithGoogle}
        </button>
        <button
          onClick={handleKakaoLogin}
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            width: 260,
            background: "#FEE500",
            border: "none",
            borderRadius: 12,
            padding: "13px 22px",
            fontSize: 15,
            fontWeight: 600,
            color: "#181600",
            cursor: "pointer",
            marginTop: 10,
            boxShadow: "0 1px 2px rgba(38,49,58,0.06)",
          }}
        >
          <svg width="18" height="18" viewBox="0 0 18 18">
            <path
              fill="#181600"
              d="M9 1.5C4.58 1.5 1 4.28 1 7.71c0 2.2 1.47 4.14 3.68 5.24-.16.6-.59 2.18-.67 2.52-.11.42.16.42.33.3.14-.09 2.15-1.46 3.02-2.05.53.08 1.08.12 1.64.12 4.42 0 8-2.78 8-6.21C17 4.28 13.42 1.5 9 1.5z"
            />
          </svg>
          {STRINGS[lang].loginWithKakao}
        </button>
        {authError && (
          <div style={{ marginTop: 14, fontSize: 12, color: "#9B4A3F" }}>
            {STRINGS[lang].loginError}
          </div>
        )}
      </div>
    );
  }

  return (
    <div>
      <style>{`
        @media print {
          .no-print { display: none !important; }
          .print-only { display: block !important; }
          @page { margin: 0; }
          html, body { margin: 0; }
        }
        .print-only { display: none; }
      `}</style>
      <div
        className="no-print"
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
        <div
          style={{
            marginBottom: 20,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: 12,
          }}
        >
          <button
            onClick={() => setSettingsOpen(true)}
            aria-label={userDisplayName}
            title={session?.user?.email}
            style={{
              position: "relative",
              width: 40,
              height: 40,
              borderRadius: "50%",
              border: `1px solid ${colors.border}`,
              padding: 0,
              cursor: "pointer",
              flexShrink: 0,
              overflow: "visible",
              background: "transparent",
            }}
          >
            {userAvatarUrl ? (
              <img
                src={userAvatarUrl}
                alt=""
                style={{
                  width: "100%",
                  height: "100%",
                  borderRadius: "50%",
                  objectFit: "cover",
                  display: "block",
                }}
              />
            ) : (
              <div
                style={{
                  width: "100%",
                  height: "100%",
                  borderRadius: "50%",
                  background: colors.accentSoft,
                  color: colors.accent,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontFamily: FONT_DISPLAY,
                  fontSize: 16,
                  fontWeight: 600,
                }}
              >
                {userInitial}
              </div>
            )}
            {providerBadge && (
              <div
                style={{
                  position: "absolute",
                  bottom: -2,
                  right: -2,
                  width: 17,
                  height: 17,
                  borderRadius: "50%",
                  background: providerBadgeBg,
                  border: `1.5px solid ${colors.surface}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 9,
                  fontWeight: 700,
                  fontFamily: FONT_BODY,
                  color: providerBadgeColor,
                }}
              >
                {providerBadge}
              </div>
            )}
          </button>

          <div style={{ flex: 1, minWidth: 0 }}>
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
              {STRINGS[lang].subtitle}
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 14,
                fontSize: 13,
                color: colors.inkMuted,
                fontFamily: FONT_MONO,
              }}
            >
              <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <Flame size={14} color={streak > 0 ? colors.todayRing : colors.inkMuted} />
                {STRINGS[lang].streakSuffix(streak)}
              </span>
              <span>·</span>
              <span>{STRINGS[lang].totalSuffix(totalDays)}</span>
            </div>
          </div>
          <div style={{ display: "flex", gap: 6, flexShrink: 0, marginTop: 2 }}>
            <button
              onClick={() => setSettingsOpen(true)}
              aria-label={STRINGS[lang].ariaSettings}
              style={{
                background: colors.surface,
                border: `1px solid ${colors.border}`,
                borderRadius: 10,
                cursor: "pointer",
                color: colors.ink,
                padding: 9,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Settings size={17} />
            </button>
            <button
              onClick={() => setMainView(mainView === "memo" ? "calendar" : "memo")}
              aria-label={
                mainView === "memo" ? STRINGS[lang].ariaGoCalendar : STRINGS[lang].ariaGoMemo
              }
              style={{
                background: colors.surface,
                border: `1px solid ${colors.border}`,
                borderRadius: 10,
                cursor: "pointer",
                color: colors.ink,
                padding: 9,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {mainView === "memo" ? <Calendar size={17} /> : <NotebookPen size={17} />}
            </button>
            <button
              onClick={() => {
                setStatsMonth(new Date(viewDate.getFullYear(), viewDate.getMonth(), 1));
                setStatsOpen(true);
              }}
              aria-label={STRINGS[lang].ariaStats}
              style={{
                background: colors.surface,
                border: `1px solid ${colors.border}`,
                borderRadius: 10,
                cursor: "pointer",
                color: colors.ink,
                padding: 9,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <BarChart3 size={17} />
            </button>
            <button
              onClick={() => setBrowseOpen(true)}
              aria-label={STRINGS[lang].ariaSearch}
              style={{
                background: colors.surface,
                border: `1px solid ${colors.border}`,
                borderRadius: 10,
                cursor: "pointer",
                color: colors.ink,
                padding: 9,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Search size={17} />
            </button>
          </div>
        </div>

        {/* Quick write panel */}
        {mainView === "memo" && (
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
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              {hasContent(entries[selectedKey]) && (
                <button
                  onClick={() => {
                    if (confirmingDelete) {
                      handleDeleteEntry(selectedKey);
                    } else {
                      setConfirmingDelete(true);
                      setTimeout(() => setConfirmingDelete(false), 3000);
                    }
                  }}
                  aria-label={STRINGS[lang].ariaDelete}
                  style={{
                    background: "transparent",
                    border: "none",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: 4,
                    color: confirmingDelete ? colors.todayRing : colors.inkMuted,
                    fontSize: 11,
                    fontFamily: FONT_MONO,
                    padding: 2,
                  }}
                >
                  <Trash2 size={13} />
                  {confirmingDelete && STRINGS[lang].deleteConfirm}
                </button>
              )}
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
                {saveState === "saving" && (
                  <>
                    <Loader2 size={12} /> {STRINGS[lang].saving}
                  </>
                )}
                {saveState === "saved" && (
                  <>
                    <Check size={12} color={colors.accent} /> {STRINGS[lang].saved}
                  </>
                )}
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              marginBottom: 14,
              padding: "0 2px",
            }}
          >
            {MOODS.map((m) => (
              <button
                key={m.value}
                onClick={() => handleMoodChange(m.value)}
                aria-label={m.label[lang]}
                title={m.label[lang]}
                style={{
                  lineHeight: 1,
                  background: mood === m.value ? colors.accentSoft : "transparent",
                  border: "none",
                  borderRadius: 10,
                  cursor: "pointer",
                  padding: "6px 9px",
                  opacity: mood && mood !== m.value ? 0.4 : 1,
                  transition: "opacity 0.15s, background 0.15s",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <img src={m.img} alt={m.label[lang]} width={28} height={28} style={{ display: "block" }} />
              </button>
            ))}
          </div>

          <textarea
            value={draft}
            onChange={(e) => handleDraftChange(e.target.value)}
            placeholder={
              (nickname ? (lang === "ko" ? `${nickname}님, ` : `${nickname}, `) : "") +
              (dailyQuestionEnabled
                ? DAILY_QUESTIONS[lang][dailyQuestionIndex % DAILY_QUESTIONS[lang].length]
                : STRINGS[lang].placeholder)
            }
            disabled={!loaded}
            style={{
              width: "100%",
              minHeight: 130,
              resize: "vertical",
              border: "none",
              outline: "none",
              background: "transparent",
              fontFamily: bodyFont,
              fontSize: 15 * FONT_SCALE,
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
            {STRINGS[lang].charCount(draft.length)}
          </div>

          {photos.length > 0 && (
            <div
              style={{
                display: "flex",
                gap: photos.length === 2 ? 10 : 0,
                marginTop: 12,
              }}
            >
              {photos.map((src, i) => (
                <div
                  key={i}
                  style={{
                    position: "relative",
                    flex: 1,
                    minWidth: 0,
                    background: colors.surfaceAlt,
                    borderRadius: 14,
                    border: `1px solid ${colors.border}`,
                    overflow: "hidden",
                  }}
                >
                  <img
                    src={src}
                    alt=""
                    style={{
                      width: "100%",
                      height: photos.length === 1 ? 280 : 220,
                      objectFit: "contain",
                      display: "block",
                    }}
                  />
                  <button
                    onClick={() => handleRemovePhoto(i)}
                    aria-label={STRINGS[lang].removePhoto}
                    style={{
                      position: "absolute",
                      top: 8,
                      right: 8,
                      width: 24,
                      height: 24,
                      borderRadius: "50%",
                      border: "none",
                      background: "rgba(38,49,58,0.55)",
                      color: "#fff",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: "pointer",
                    }}
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {photos.length < 2 && (
            <label
              style={{
                marginTop: 12,
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "7px 12px",
                borderRadius: 999,
                border: `1px dashed ${colors.border}`,
                color: colors.inkMuted,
                fontFamily: FONT_BODY,
                fontSize: 12.5,
                cursor: photoUploading ? "default" : "pointer",
                opacity: photoUploading ? 0.6 : 1,
              }}
            >
              {photoUploading ? <Loader2 size={14} /> : <ImagePlus size={14} />}
              {STRINGS[lang].addPhoto(photos.length)}
              <input
                type="file"
                accept="image/*"
                disabled={photoUploading}
                onChange={(e) => {
                  const file = e.target.files && e.target.files[0];
                  if (file) handleFileSelected(file);
                  e.target.value = "";
                }}
                style={{ display: "none" }}
              />
            </label>
          )}
        </div>
        )}

        {/* Calendar */}
        {mainView === "calendar" && (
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
              aria-label={STRINGS[lang].ariaPrevMonth}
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
                {lang === "ko"
                  ? `${viewDate.getFullYear()}년 ${STRINGS[lang].months[viewDate.getMonth()]}`
                  : `${STRINGS[lang].months[viewDate.getMonth()]} ${viewDate.getFullYear()}`}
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
                  {STRINGS[lang].today}
                </button>
              )}
            </div>
            <button
              onClick={() => goMonth(1)}
              aria-label={STRINGS[lang].ariaNextMonth}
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
            {STRINGS[lang].weekdays.map((w) => (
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
                const len = (entries[key]?.text || "").trim().length;
                const cellMood = entries[key]?.mood;
                const moodInfo = MOODS.find((m) => m.value === cellMood);
                const isToday = sameDay(date, today);
                const isSelected = sameDay(date, selectedDate);
                const dStyle = densityStyle(len, colors);
                return (
                  <button
                    key={di}
                    onClick={() => {
                      setSelectedDate(date);
                      setMainView("memo");
                    }}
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
                    {moodInfo && (
                      <img
                        src={moodInfo.img}
                        alt={moodInfo.label[lang]}
                        width={14}
                        height={14}
                        style={{
                          position: "absolute",
                          bottom: -3,
                          right: -3,
                          display: "block",
                        }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        )}

        {loadError && (
          <div
            style={{
              marginTop: 12,
              fontSize: 12,
              color: "#9B4A3F",
              fontFamily: FONT_MONO,
            }}
          >
            저장에 실패했어요. 잠시 후 다시 시도해 주세요.
          </div>
        )}

        {browseOpen && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(38,49,58,0.45)",
              display: "flex",
              justifyContent: "center",
              alignItems: "flex-start",
              padding: "40px 16px",
              zIndex: 50,
            }}
            onClick={() => {
              setBrowseOpen(false);
              setSearchQuery("");
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                background: colors.surface,
                borderRadius: 16,
                width: "100%",
                maxWidth: 480,
                maxHeight: "85vh",
                display: "flex",
                flexDirection: "column",
                overflow: "hidden",
                boxShadow: "0 12px 32px rgba(38,49,58,0.25)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "14px 16px",
                  borderBottom: `1px solid ${colors.border}`,
                }}
              >
                <Search size={16} color={colors.inkMuted} />
                <input
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={STRINGS[lang].searchPlaceholder}
                  style={{
                    flex: 1,
                    border: "none",
                    outline: "none",
                    background: "transparent",
                    fontFamily: FONT_BODY,
                    fontSize: 15,
                    color: colors.ink,
                  }}
                />
                <button
                  onClick={() => {
                    setBrowseOpen(false);
                    setSearchQuery("");
                  }}
                  aria-label={STRINGS[lang].ariaClose}
                  style={{
                    background: "transparent",
                    border: "none",
                    cursor: "pointer",
                    color: colors.inkMuted,
                    padding: 4,
                    display: "flex",
                  }}
                >
                  <X size={18} />
                </button>
              </div>

              <div
                style={{
                  display: "flex",
                  borderBottom: `1px solid ${colors.border}`,
                }}
              >
                {[
                  { value: "entries", label: STRINGS[lang].entriesTab },
                  { value: "trash", label: `${STRINGS[lang].trashTab}${trashList.length ? ` (${trashList.length})` : ""}` },
                ].map((tab) => (
                  <button
                    key={tab.value}
                    onClick={() => setBrowseTab(tab.value)}
                    style={{
                      flex: 1,
                      padding: "10px 0",
                      background: "transparent",
                      border: "none",
                      borderBottom: `2px solid ${
                        browseTab === tab.value ? colors.accent : "transparent"
                      }`,
                      color: browseTab === tab.value ? colors.ink : colors.inkMuted,
                      fontFamily: FONT_BODY,
                      fontSize: 13,
                      fontWeight: browseTab === tab.value ? 600 : 400,
                      cursor: "pointer",
                      marginBottom: -1,
                    }}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div style={{ overflowY: "auto", padding: "8px 4px" }}>
                {browseTab === "entries" && filteredList.length === 0 && (
                  <div
                    style={{
                      padding: "32px 16px",
                      textAlign: "center",
                      color: colors.inkMuted,
                      fontSize: 13,
                    }}
                  >
                    {searchQuery ? STRINGS[lang].noMatch : STRINGS[lang].noEntries}
                  </div>
                )}
                {browseTab === "entries" &&
                  filteredList.map((item) => (
                    <button
                      key={item.key}
                      onClick={() => {
                        setSelectedDate(item.date);
                        setViewDate(
                          new Date(item.date.getFullYear(), item.date.getMonth(), 1)
                        );
                        setMainView("memo");
                        setBrowseOpen(false);
                        setSearchQuery("");
                      }}
                      style={{
                        display: "block",
                        width: "100%",
                        textAlign: "left",
                        background: "transparent",
                        border: "none",
                        borderBottom: `1px solid ${colors.border}`,
                        cursor: "pointer",
                        padding: "12px 16px",
                      }}
                    >
                      <div
                        style={{
                          fontFamily: FONT_MONO,
                          fontSize: 12,
                          color: colors.accent,
                          marginBottom: 4,
                          display: "flex",
                          alignItems: "center",
                          gap: 6,
                        }}
                      >
                        {formatDateLabel(item.date, lang)}
                        {item.mood && (
                          <img
                            src={MOODS.find((m) => m.value === item.mood)?.img}
                            alt=""
                            width={14}
                            height={14}
                            style={{ display: "block" }}
                          />
                        )}
                      </div>
                      <div
                        style={{
                          fontFamily: item.fontStyle ? FONT_STYLES[item.fontStyle] : bodyFont,
                          fontSize: 14 * FONT_SCALE,
                          lineHeight: 1.55,
                          color: item.text ? colors.ink : colors.inkMuted,
                          fontStyle: item.text ? "normal" : "italic",
                          whiteSpace: "pre-wrap",
                        }}
                      >
                        {item.text ? highlightMatch(item.text, searchQuery, colors) : emptyTextPlaceholder(item, lang)}
                      </div>
                      {item.photos && item.photos.length > 0 && (
                        <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
                          {item.photos.map((src, i) => (
                            <img
                              key={i}
                              src={src}
                              alt=""
                              style={{
                                width: 44,
                                height: 44,
                                objectFit: "cover",
                                borderRadius: 8,
                                border: `1px solid ${colors.border}`,
                              }}
                            />
                          ))}
                        </div>
                      )}
                    </button>
                  ))}

                {browseTab === "trash" && trashList.length === 0 && (
                  <div
                    style={{
                      padding: "32px 16px",
                      textAlign: "center",
                      color: colors.inkMuted,
                      fontSize: 13,
                    }}
                  >
                    {STRINGS[lang].emptyTrash}
                  </div>
                )}
                {browseTab === "trash" &&
                  trashList.map((item) => (
                    <div
                      key={item.key}
                      style={{
                        padding: "12px 16px",
                        borderBottom: `1px solid ${colors.border}`,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          marginBottom: 4,
                        }}
                      >
                        <div
                          style={{
                            fontFamily: FONT_MONO,
                            fontSize: 12,
                            color: colors.inkMuted,
                            display: "flex",
                            alignItems: "center",
                            gap: 6,
                          }}
                        >
                          {formatDateLabel(item.date, lang)}
                          {item.mood && (
                            <img
                              src={MOODS.find((m) => m.value === item.mood)?.img}
                              alt=""
                              width={14}
                              height={14}
                              style={{ display: "block", opacity: 0.7 }}
                            />
                          )}
                        </div>
                        <span
                          style={{
                            fontSize: 10.5,
                            fontFamily: FONT_MONO,
                            color: colors.todayRing,
                          }}
                        >
                          {STRINGS[lang].daysLeftSuffix(item.daysLeft)}
                        </span>
                      </div>
                      <div
                        style={{
                          fontFamily: item.fontStyle ? FONT_STYLES[item.fontStyle] : bodyFont,
                          fontSize: 13 * FONT_SCALE,
                          lineHeight: 1.5,
                          color: colors.inkMuted,
                          whiteSpace: "pre-wrap",
                          marginBottom: 8,
                        }}
                      >
                        {item.text || emptyTextPlaceholder(item, lang)}
                      </div>
                      {item.photos && item.photos.length > 0 && (
                        <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
                          {item.photos.map((src, i) => (
                            <img
                              key={i}
                              src={src}
                              alt=""
                              style={{
                                width: 40,
                                height: 40,
                                objectFit: "cover",
                                borderRadius: 8,
                                border: `1px solid ${colors.border}`,
                                opacity: 0.75,
                              }}
                            />
                          ))}
                        </div>
                      )}
                      <div style={{ display: "flex", gap: 8 }}>
                        <button
                          onClick={() => handleRestoreEntry(item.key)}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 4,
                            background: colors.accentSoft,
                            color: colors.accent,
                            border: "none",
                            borderRadius: 8,
                            padding: "5px 10px",
                            fontSize: 12,
                            fontFamily: FONT_BODY,
                            cursor: "pointer",
                          }}
                        >
                          <RotateCcw size={12} /> {STRINGS[lang].restoreLabel}
                        </button>
                        <button
                          onClick={() => handlePermanentDelete(item.key)}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 4,
                            background: "transparent",
                            color: colors.inkMuted,
                            border: `1px solid ${colors.border}`,
                            borderRadius: 8,
                            padding: "5px 10px",
                            fontSize: 12,
                            fontFamily: FONT_BODY,
                            cursor: "pointer",
                          }}
                        >
                          <Trash2 size={12} /> {STRINGS[lang].permanentDeleteLabel}
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}

        {statsOpen && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(38,49,58,0.45)",
              display: "flex",
              justifyContent: "center",
              alignItems: "flex-start",
              padding: "40px 16px",
              zIndex: 50,
            }}
            onClick={() => setStatsOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                background: colors.surface,
                borderRadius: 16,
                width: "100%",
                maxWidth: 420,
                display: "flex",
                flexDirection: "column",
                overflow: "hidden",
                boxShadow: "0 12px 32px rgba(38,49,58,0.25)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "14px 10px 14px 18px",
                  borderBottom: `1px solid ${colors.border}`,
                }}
              >
                <span
                  style={{
                    fontFamily: FONT_DISPLAY,
                    fontSize: 16,
                    fontWeight: 600,
                    color: colors.ink,
                  }}
                >
                  {STRINGS[lang].statsTitle(
                    statsMonth.getFullYear(),
                    STRINGS[lang].months[statsMonth.getMonth()]
                  )}
                </span>
                <div style={{ display: "flex", alignItems: "center", gap: 2 }}>
                  <button
                    onClick={() =>
                      setStatsMonth(
                        (d) => new Date(d.getFullYear(), d.getMonth() - 1, 1)
                      )
                    }
                    aria-label={STRINGS[lang].ariaPrevMonth}
                    style={{
                      background: "transparent",
                      border: "none",
                      cursor: "pointer",
                      color: colors.ink,
                      padding: 6,
                      display: "flex",
                      borderRadius: 8,
                    }}
                  >
                    <ChevronLeft size={17} />
                  </button>
                  <button
                    onClick={() =>
                      setStatsMonth(
                        (d) => new Date(d.getFullYear(), d.getMonth() + 1, 1)
                      )
                    }
                    aria-label={STRINGS[lang].ariaNextMonth}
                    style={{
                      background: "transparent",
                      border: "none",
                      cursor: "pointer",
                      color: colors.ink,
                      padding: 6,
                      display: "flex",
                      borderRadius: 8,
                    }}
                  >
                    <ChevronRight size={17} />
                  </button>
                  <button
                    onClick={() => setStatsOpen(false)}
                    aria-label={STRINGS[lang].ariaClose}
                    style={{
                      background: "transparent",
                      border: "none",
                      cursor: "pointer",
                      color: colors.inkMuted,
                      padding: 6,
                      display: "flex",
                      marginLeft: 4,
                    }}
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              <div style={{ padding: "16px 18px 20px", display: "flex", flexDirection: "column", gap: 14 }}>
                {(() => {
                  const maxCount = Math.max(1, ...MOODS.map((m) => monthMoodCounts[m.value] || 0));
                  const totalMoodDays = MOODS.reduce(
                    (sum, m) => sum + (monthMoodCounts[m.value] || 0),
                    0
                  );
                  if (totalMoodDays === 0) {
                    return (
                      <div
                        style={{
                          textAlign: "center",
                          color: colors.inkMuted,
                          fontSize: 13,
                          padding: "12px 0",
                        }}
                      >
                        {STRINGS[lang].noMoodThisMonth}
                      </div>
                    );
                  }
                  return MOODS.map((m) => {
                    const count = monthMoodCounts[m.value] || 0;
                    return (
                      <div key={m.value} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <img src={m.img} alt={m.label[lang]} width={26} height={26} style={{ flexShrink: 0 }} />
                        <div style={{ flex: 1 }}>
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              fontSize: 12,
                              fontFamily: FONT_MONO,
                              color: colors.inkMuted,
                              marginBottom: 4,
                            }}
                          >
                            <span>{m.label[lang]}</span>
                            <span>{STRINGS[lang].daysSuffix(count)}</span>
                          </div>
                          <div
                            style={{
                              height: 8,
                              borderRadius: 5,
                              background: colors.surfaceAlt,
                              overflow: "hidden",
                            }}
                          >
                            <div
                              style={{
                                height: "100%",
                                width: `${(count / maxCount) * 100}%`,
                                background: colors.accent,
                                borderRadius: 5,
                                transition: "width 0.2s",
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            </div>
          </div>
        )}

        {settingsOpen && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(38,49,58,0.45)",
              display: "flex",
              justifyContent: "center",
              alignItems: "flex-start",
              padding: "40px 16px",
              zIndex: 50,
            }}
            onClick={() => setSettingsOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                background: colors.surface,
                borderRadius: 16,
                width: "100%",
                maxWidth: 380,
                maxHeight: "85vh",
                display: "flex",
                flexDirection: "column",
                overflow: "hidden",
                boxShadow: "0 12px 32px rgba(38,49,58,0.25)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "16px 18px",
                  borderBottom: `1px solid ${colors.border}`,
                }}
              >
                <span
                  style={{
                    fontFamily: FONT_DISPLAY,
                    fontSize: 16,
                    fontWeight: 600,
                    color: colors.ink,
                  }}
                >
                  {STRINGS[lang].settingsTitle}
                </span>
                <button
                  onClick={() => setSettingsOpen(false)}
                  aria-label={STRINGS[lang].ariaClose}
                  style={{
                    background: "transparent",
                    border: "none",
                    cursor: "pointer",
                    color: colors.inkMuted,
                    padding: 4,
                    display: "flex",
                  }}
                >
                  <X size={18} />
                </button>
              </div>

              <div style={{ padding: "18px", overflowY: "auto", display: "flex", flexDirection: "column", gap: 22 }}>
                <div>
                  <div
                    style={{
                      fontSize: 12,
                      fontFamily: FONT_MONO,
                      color: colors.inkMuted,
                      marginBottom: 8,
                    }}
                  >
                    {STRINGS[lang].nicknameLabel}
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <input
                      type="text"
                      value={nicknameDraft}
                      onChange={(e) => setNicknameDraft(e.target.value)}
                      placeholder={STRINGS[lang].nicknamePlaceholder}
                      maxLength={20}
                      style={{
                        flex: 1,
                        minWidth: 0,
                        padding: "9px 12px",
                        borderRadius: 10,
                        border: `1px solid ${colors.border}`,
                        background: colors.surfaceAlt,
                        color: colors.ink,
                        fontFamily: FONT_BODY,
                        fontSize: 13.5,
                      }}
                    />
                    <button
                      onClick={handleNicknameSave}
                      disabled={nicknameDraft.trim() === nickname}
                      style={{
                        padding: "0 16px",
                        borderRadius: 10,
                        border: "none",
                        background:
                          nicknameDraft.trim() === nickname ? colors.border : colors.accent,
                        color: colors.surface,
                        fontSize: 13,
                        fontFamily: FONT_BODY,
                        fontWeight: 600,
                        cursor: nicknameDraft.trim() === nickname ? "default" : "pointer",
                      }}
                    >
                      {STRINGS[lang].nicknameSave}
                    </button>
                  </div>
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "10px 12px",
                    borderRadius: 10,
                    background: colors.surfaceAlt,
                  }}
                >
                  <span
                    style={{
                      fontSize: 12.5,
                      color: colors.inkMuted,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {session?.user?.email}
                  </span>
                  <button
                    onClick={handleSignOut}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 4,
                      background: "transparent",
                      border: "none",
                      color: colors.todayRing,
                      fontSize: 12.5,
                      fontFamily: FONT_BODY,
                      fontWeight: 600,
                      cursor: "pointer",
                      flexShrink: 0,
                      marginLeft: 10,
                    }}
                  >
                    <LogOut size={13} />
                    {STRINGS[lang].signOut}
                  </button>
                </div>

                <div>
                  <button
                    onClick={() => {
                      setSettingsOpen(false);
                      openExportModal();
                    }}
                    style={{
                      width: "100%",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                      padding: "11px 0",
                      borderRadius: 10,
                      border: `1px solid ${colors.border}`,
                      background: colors.surfaceAlt,
                      color: colors.ink,
                      fontFamily: FONT_BODY,
                      fontSize: 14,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    <Download size={16} />
                    {STRINGS[lang].exportLabel}
                  </button>
                </div>

                <div>
                  <div
                    style={{
                      fontSize: 12,
                      fontFamily: FONT_MONO,
                      color: colors.inkMuted,
                      marginBottom: 8,
                    }}
                  >
                    {STRINGS[lang].languageLabel}
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    {[
                      { value: "ko", label: "한국어" },
                      { value: "en", label: "English" },
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        onClick={() => handleLangChange(opt.value)}
                        style={{
                          flex: 1,
                          padding: "10px 0",
                          borderRadius: 10,
                          border: `1px solid ${
                            lang === opt.value ? colors.accent : colors.border
                          }`,
                          background: lang === opt.value ? colors.accentSoft : "transparent",
                          color: colors.ink,
                          fontFamily: FONT_BODY,
                          fontSize: 14,
                          fontWeight: lang === opt.value ? 600 : 400,
                          cursor: "pointer",
                        }}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div
                    style={{
                      fontSize: 12,
                      fontFamily: FONT_MONO,
                      color: colors.inkMuted,
                      marginBottom: 8,
                    }}
                  >
                    {STRINGS[lang].themeLabel}
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    {[
                      { value: "light", label: STRINGS[lang].themeLight },
                      { value: "dark", label: STRINGS[lang].themeDark },
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        onClick={() => handleThemeChange(opt.value)}
                        style={{
                          flex: 1,
                          padding: "10px 0",
                          borderRadius: 10,
                          border: `1px solid ${
                            theme === opt.value ? colors.accent : colors.border
                          }`,
                          background: theme === opt.value ? colors.accentSoft : "transparent",
                          color: colors.ink,
                          fontFamily: FONT_BODY,
                          fontSize: 14,
                          fontWeight: theme === opt.value ? 600 : 400,
                          cursor: "pointer",
                        }}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div
                    style={{
                      fontSize: 12,
                      fontFamily: FONT_MONO,
                      color: colors.inkMuted,
                      marginBottom: 8,
                    }}
                  >
                    {STRINGS[lang].fontLabel}
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    {[
                      { value: "small", label: STRINGS[lang].fontSmall },
                      { value: "medium", label: STRINGS[lang].fontMedium },
                      { value: "large", label: STRINGS[lang].fontLarge },
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        onClick={() => handleFontScaleChange(opt.value)}
                        style={{
                          flex: 1,
                          padding: "10px 0",
                          borderRadius: 10,
                          border: `1px solid ${
                            fontScale === opt.value ? colors.accent : colors.border
                          }`,
                          background:
                            fontScale === opt.value ? colors.accentSoft : "transparent",
                          color: colors.ink,
                          fontFamily: FONT_BODY,
                          fontSize: 14,
                          fontWeight: fontScale === opt.value ? 600 : 400,
                          cursor: "pointer",
                        }}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div
                    style={{
                      fontSize: 12,
                      fontFamily: FONT_MONO,
                      color: colors.inkMuted,
                      marginBottom: 8,
                    }}
                  >
                    {STRINGS[lang].fontStyleLabel}
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    {[
                      { value: "sans", label: STRINGS[lang].fontStyleSans },
                      { value: "serif", label: STRINGS[lang].fontStyleSerif },
                      { value: "handwriting", label: STRINGS[lang].fontStyleHandwriting },
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        onClick={() => handleFontStyleChange(opt.value)}
                        style={{
                          flex: 1,
                          padding: "10px 4px",
                          borderRadius: 10,
                          border: `1px solid ${
                            fontStyle === opt.value ? colors.accent : colors.border
                          }`,
                          background:
                            fontStyle === opt.value ? colors.accentSoft : "transparent",
                          color: colors.ink,
                          fontFamily: FONT_STYLES[opt.value],
                          fontSize: 14,
                          fontWeight: fontStyle === opt.value ? 600 : 400,
                          cursor: "pointer",
                        }}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div
                    style={{
                      fontSize: 12,
                      fontFamily: FONT_MONO,
                      color: colors.inkMuted,
                      marginBottom: 8,
                    }}
                  >
                    {STRINGS[lang].featureSettingsLabel}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 13.5, color: colors.ink, fontFamily: FONT_BODY }}>
                        {STRINGS[lang].dailyQuestionLabel}
                      </div>
                      <div style={{ fontSize: 11.5, color: colors.inkMuted, marginTop: 2 }}>
                        {STRINGS[lang].dailyQuestionDesc}
                      </div>
                    </div>
                    <button
                      onClick={() => handleDailyQuestionToggle(!dailyQuestionEnabled)}
                      style={{
                        width: 42,
                        height: 24,
                        borderRadius: 12,
                        border: "none",
                        cursor: "pointer",
                        background: dailyQuestionEnabled ? colors.accent : colors.border,
                        position: "relative",
                        transition: "background 0.15s",
                        flexShrink: 0,
                      }}
                      aria-label={STRINGS[lang].dailyQuestionLabel}
                    >
                      <span
                        style={{
                          position: "absolute",
                          top: 3,
                          left: dailyQuestionEnabled ? 21 : 3,
                          width: 18,
                          height: 18,
                          borderRadius: "50%",
                          background: colors.surface,
                          transition: "left 0.15s",
                        }}
                      />
                    </button>
                  </div>
                </div>

                <div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      marginBottom: 4,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 12,
                        fontFamily: FONT_MONO,
                        color: colors.inkMuted,
                      }}
                    >
                      {STRINGS[lang].alarmLabel}
                    </span>
                    <button
                      onClick={() => handleAlarmToggle(!alarmEnabled)}
                      style={{
                        width: 42,
                        height: 24,
                        borderRadius: 12,
                        border: "none",
                        cursor: "pointer",
                        background: alarmEnabled ? colors.accent : colors.border,
                        position: "relative",
                        transition: "background 0.15s",
                        flexShrink: 0,
                      }}
                      aria-label={alarmEnabled ? STRINGS[lang].alarmOn : STRINGS[lang].alarmOff}
                    >
                      <span
                        style={{
                          position: "absolute",
                          top: 3,
                          left: alarmEnabled ? 21 : 3,
                          width: 18,
                          height: 18,
                          borderRadius: "50%",
                          background: colors.surface,
                          transition: "left 0.15s",
                        }}
                      />
                    </button>
                  </div>
                  <div
                    style={{
                      fontSize: 11.5,
                      color: colors.inkMuted,
                      lineHeight: 1.5,
                      marginBottom: alarmEnabled ? 12 : 0,
                    }}
                  >
                    {STRINGS[lang].alarmDesc}
                  </div>

                  {alarmEnabled && (
                    <TimeWheelPicker
                      colors={colors}
                      hour={alarmHour}
                      minute={alarmMinute}
                      ampm={alarmAmPm}
                      onChange={handleAlarmTimeChange}
                    />
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {exportModalOpen && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(38,49,58,0.45)",
              display: "flex",
              justifyContent: "center",
              alignItems: "flex-start",
              padding: "40px 16px",
              zIndex: 50,
            }}
            onClick={() => setExportModalOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                background: colors.surface,
                borderRadius: 16,
                width: "100%",
                maxWidth: 440,
                maxHeight: "85vh",
                display: "flex",
                flexDirection: "column",
                overflow: "hidden",
                boxShadow: "0 12px 32px rgba(38,49,58,0.25)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "16px 18px",
                  borderBottom: `1px solid ${colors.border}`,
                }}
              >
                <span
                  style={{
                    fontFamily: FONT_DISPLAY,
                    fontSize: 16,
                    fontWeight: 600,
                    color: colors.ink,
                  }}
                >
                  {STRINGS[lang].exportModalTitle}
                </span>
                <button
                  onClick={() => setExportModalOpen(false)}
                  aria-label={STRINGS[lang].ariaClose}
                  style={{
                    background: "transparent",
                    border: "none",
                    cursor: "pointer",
                    color: colors.inkMuted,
                    padding: 4,
                    display: "flex",
                  }}
                >
                  <X size={18} />
                </button>
              </div>

              <div style={{ padding: "14px 18px", borderBottom: `1px solid ${colors.border}` }}>
                <div
                  style={{
                    fontSize: 11.5,
                    fontFamily: FONT_MONO,
                    color: colors.inkMuted,
                    marginBottom: 8,
                  }}
                >
                  {STRINGS[lang].exportRangeLabel}
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8 }}>
                  <input
                    type="date"
                    value={exportFrom}
                    onChange={(e) => setExportFrom(e.target.value)}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      padding: "7px 8px",
                      borderRadius: 10,
                      border: `1px solid ${colors.border}`,
                      background: colors.surfaceAlt,
                      color: colors.ink,
                      fontFamily: FONT_MONO,
                      fontSize: 12.5,
                      colorScheme: theme === "dark" ? "dark" : "light",
                      accentColor: colors.accent,
                    }}
                  />
                  <span style={{ color: colors.inkMuted, fontSize: 12 }}>~</span>
                  <input
                    type="date"
                    value={exportTo}
                    onChange={(e) => setExportTo(e.target.value)}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      padding: "7px 8px",
                      borderRadius: 10,
                      border: `1px solid ${colors.border}`,
                      background: colors.surfaceAlt,
                      color: colors.ink,
                      fontFamily: FONT_MONO,
                      fontSize: 12.5,
                      colorScheme: theme === "dark" ? "dark" : "light",
                      accentColor: colors.accent,
                    }}
                  />
                  <button
                    onClick={applyExportRange}
                    style={{
                      padding: "7px 10px",
                      borderRadius: 8,
                      border: "none",
                      background: colors.accent,
                      color: colors.surface,
                      fontSize: 12.5,
                      fontFamily: FONT_BODY,
                      fontWeight: 600,
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {STRINGS[lang].exportApplyRange}
                  </button>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    onClick={() => setAllExportSelected(true)}
                    style={{
                      background: "transparent",
                      border: "none",
                      color: colors.accent,
                      fontSize: 12,
                      fontFamily: FONT_BODY,
                      cursor: "pointer",
                      padding: 0,
                    }}
                  >
                    {STRINGS[lang].exportSelectAll}
                  </button>
                  <span style={{ color: colors.border }}>·</span>
                  <button
                    onClick={() => setAllExportSelected(false)}
                    style={{
                      background: "transparent",
                      border: "none",
                      color: colors.inkMuted,
                      fontSize: 12,
                      fontFamily: FONT_BODY,
                      cursor: "pointer",
                      padding: 0,
                    }}
                  >
                    {STRINGS[lang].exportDeselectAll}
                  </button>
                </div>
              </div>

              <div style={{ overflowY: "auto", padding: "6px 4px", flex: 1 }}>
                {entryList.length === 0 && (
                  <div
                    style={{
                      padding: "32px 16px",
                      textAlign: "center",
                      color: colors.inkMuted,
                      fontSize: 13,
                    }}
                  >
                    {STRINGS[lang].noEntries}
                  </div>
                )}
                {entryList.map((item) => (
                  <label
                    key={item.key}
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 10,
                      padding: "10px 14px",
                      borderBottom: `1px solid ${colors.border}`,
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={!!exportSelected[item.key]}
                      onChange={() => toggleExportKey(item.key)}
                      style={{ marginTop: 3, flexShrink: 0 }}
                    />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div
                        style={{
                          fontFamily: FONT_MONO,
                          fontSize: 11.5,
                          color: colors.accent,
                          marginBottom: 2,
                        }}
                      >
                        {formatDateLabel(item.date, lang)}
                      </div>
                      <div
                        style={{
                          fontSize: 12.5,
                          color: item.text ? colors.inkMuted : colors.inkMuted,
                          fontStyle: item.text ? "normal" : "italic",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {item.text || emptyTextPlaceholder(item, lang)}
                      </div>
                    </div>
                  </label>
                ))}
              </div>

              <div
                style={{
                  padding: "14px 18px",
                  borderTop: `1px solid ${colors.border}`,
                }}
              >
                <button
                  onClick={runExport}
                  disabled={printList.length === 0}
                  style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                    padding: "11px 0",
                    borderRadius: 10,
                    border: "none",
                    background: printList.length === 0 ? colors.border : colors.accent,
                    color: colors.surface,
                    fontFamily: FONT_BODY,
                    fontSize: 14,
                    fontWeight: 600,
                    cursor: printList.length === 0 ? "default" : "pointer",
                  }}
                >
                  <Download size={16} />
                  {STRINGS[lang].exportConfirm(printList.length)}
                </button>
              </div>
            </div>
          </div>
        )}

        {cropModalOpen && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(20,26,24,0.7)",
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              padding: 16,
              zIndex: 60,
            }}
          >
            <div
              style={{
                background: colors.surface,
                borderRadius: 16,
                padding: 18,
                width: "100%",
                maxWidth: 380,
                boxShadow: "0 12px 32px rgba(38,49,58,0.35)",
              }}
            >
              <div
                style={{
                  fontFamily: FONT_DISPLAY,
                  fontSize: 15,
                  fontWeight: 600,
                  color: colors.ink,
                  marginBottom: 12,
                  textAlign: "center",
                }}
              >
                {STRINGS[lang].cropTitle}
              </div>

              <div
                onPointerDown={handleCropPointerDown}
                onPointerMove={handleCropPointerMove}
                onPointerUp={handleCropPointerUp}
                onPointerLeave={handleCropPointerUp}
                style={{
                  width: CROP_FRAME_W,
                  height: CROP_FRAME_H,
                  margin: "0 auto",
                  position: "relative",
                  overflow: "hidden",
                  borderRadius: 12,
                  background: "#111",
                  touchAction: "none",
                  cursor: "grab",
                }}
              >
                {cropImgSrc && (
                  <img
                    src={cropImgSrc}
                    alt=""
                    draggable={false}
                    style={{
                      position: "absolute",
                      left: cropOffset.x,
                      top: cropOffset.y,
                      width: cropNatural.w * cropScale,
                      height: cropNatural.h * cropScale,
                      maxWidth: "none",
                      userSelect: "none",
                      pointerEvents: "none",
                    }}
                  />
                )}
              </div>

              <div
                style={{
                  fontSize: 11.5,
                  color: colors.inkMuted,
                  textAlign: "center",
                  marginTop: 8,
                }}
              >
                {STRINGS[lang].cropHint}
              </div>

              <input
                type="range"
                min={Math.max(
                  CROP_FRAME_W / (cropNatural.w || 1),
                  CROP_FRAME_H / (cropNatural.h || 1)
                )}
                max={
                  Math.max(
                    CROP_FRAME_W / (cropNatural.w || 1),
                    CROP_FRAME_H / (cropNatural.h || 1)
                  ) * 3
                }
                step={0.001}
                value={cropScale}
                onChange={(e) => handleCropZoomChange(Number(e.target.value))}
                style={{ width: "100%", marginTop: 14, accentColor: colors.accent }}
              />

              <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
                <button
                  onClick={cancelCrop}
                  style={{
                    flex: 1,
                    padding: "10px 0",
                    borderRadius: 10,
                    border: `1px solid ${colors.border}`,
                    background: "transparent",
                    color: colors.inkMuted,
                    fontFamily: FONT_BODY,
                    fontSize: 14,
                    cursor: "pointer",
                  }}
                >
                  {STRINGS[lang].cropCancel}
                </button>
                <button
                  onClick={confirmCrop}
                  style={{
                    flex: 1,
                    padding: "10px 0",
                    borderRadius: 10,
                    border: "none",
                    background: colors.accent,
                    color: colors.surface,
                    fontFamily: FONT_BODY,
                    fontSize: 14,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {STRINGS[lang].cropConfirm}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
      </div>

      <div
        className="print-only"
        style={{
          padding: "32px",
          fontFamily: bodyFont,
          color: "#1A1A1A",
          background: "#FFFFFF",
        }}
      >
        <div
          style={{
            fontFamily: FONT_DISPLAY,
            marginBottom: 4,
          }}
        >
          <span style={{ fontSize: 26, fontWeight: 700 }}>
            {STRINGS[lang].exportTitleMain}
          </span>
          <span style={{ fontSize: 15, fontWeight: 500, color: "#555" }}>
            {STRINGS[lang].exportTitleSuffix}
          </span>
        </div>
        <div style={{ fontSize: 12, color: "#555", marginBottom: 24 }}>
          {STRINGS[lang].exportSubtitle(printList.length)}
        </div>
        {printList.map((item) => {
          const moodInfo = MOODS.find((m) => m.value === item.mood);
          return (
            <div
              key={item.key}
              style={{
                marginBottom: 20,
                paddingBottom: 16,
                borderBottom: "1px solid #DDD",
                breakInside: "avoid",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  fontFamily: FONT_MONO,
                  fontSize: 12,
                  color: "#3F5D54",
                  marginBottom: 6,
                  fontWeight: 700,
                }}
              >
                {formatDateLabel(item.date, lang)}
                {moodInfo && (
                  <img src={moodInfo.img} alt={moodInfo.label[lang]} width={14} height={14} />
                )}
              </div>
              <div
                style={{
                  fontFamily: item.fontStyle ? FONT_STYLES[item.fontStyle] : bodyFont,
                  fontSize: 13,
                  lineHeight: 1.7,
                  whiteSpace: "pre-wrap",
                  color: item.text ? "#1A1A1A" : "#888",
                  fontStyle: item.text ? "normal" : "italic",
                }}
              >
                {item.text || emptyTextPlaceholder(item, lang)}
              </div>
              {item.photos && item.photos.length > 0 && (
                <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
                  {item.photos.map((src, i) => (
                    <div
                      key={i}
                      style={{
                        width: 170,
                        height: 130,
                        background: "#F1EFE9",
                        borderRadius: 6,
                        border: "1px solid #DDD",
                        overflow: "hidden",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <img
                        src={src}
                        alt=""
                        style={{
                          maxWidth: "100%",
                          maxHeight: "100%",
                          objectFit: "contain",
                          display: "block",
                        }}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
