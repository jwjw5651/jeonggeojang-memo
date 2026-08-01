# 하루 정거장 — 잠깐 머무르는 메모

매일 짧게 쓰는 메모 앱입니다. 오늘 칸에 바로 쓰고, 캘린더에서 그동안 쓴 기록을 잉크 농도로 확인할 수 있어요.

지금 버전은 **브라우저 저장(localStorage)** 방식이라 별도 서버나 로그인 없이 바로 배포해서 쓸 수 있어요. 단, 기록은 그 브라우저/기기에만 저장되고 다른 기기와 동기화되지는 않아요. 나중에 여러 기기에서 로그인해서 같은 기록을 보고 싶어지면 Supabase 같은 백엔드를 붙이면 됩니다.

## 로컬에서 실행해보기

```bash
npm install
npm run dev
```

브라우저에서 `http://localhost:5173` 으로 접속하면 바로 확인할 수 있어요.

## 무료로 실제 웹사이트로 배포하기 (Vercel 기준)

1. 이 폴더를 GitHub 저장소에 올려요 (GitHub 계정이 없다면 무료로 만들 수 있어요).
2. [vercel.com](https://vercel.com) 에 GitHub 계정으로 로그인해요.
3. "Add New → Project" 에서 방금 올린 저장소를 선택해요.
4. 설정은 건드릴 필요 없이 (Vite 프로젝트는 자동으로 인식돼요) "Deploy" 버튼만 누르면 끝이에요.
5. 몇 분 안에 `https://프로젝트이름.vercel.app` 같은 실제 링크가 생겨요. 이 링크를 누구에게든 공유할 수 있어요.

Netlify를 쓰고 싶다면 [netlify.com](https://netlify.com) 에서 같은 방식으로 저장소를 연결하면 됩니다 (Build command: `npm run build`, Publish directory: `dist`).

## 나중에 여러 기기 동기화가 필요해지면

지금 구조에서 `App.jsx`의 `loadEntries` / `persist` 함수만 Supabase 같은 백엔드 호출로 바꿔주면 돼요. 나머지 UI 코드는 그대로 재사용할 수 있습니다.
