# FollowUp

오늘 만난 사람을 빠르게 기록하고, 팔로업이 밀린 사람(만난 지 3일 초과 + 미팔로업)을 위로 띄워 보여 주는 단일 페이지 웹앱입니다. Vite + React + TypeScript + Supabase.

## 환경변수

`.env.example`을 `.env`로 복사한 뒤 값을 채우세요. `.env`는 커밋되지 않습니다.

| 이름 | 설명 |
| --- | --- |
| `VITE_SUPABASE_URL` | Supabase 프로젝트 URL (Project Settings → API) |
| `VITE_SUPABASE_ANON_KEY` | Supabase anon(public) 키. RLS로 보호되므로 클라이언트에 노출돼도 되는 키입니다. |

## 실행

```bash
npm install
npm run dev
```

빌드: `npm run build`

## 명함 인식 (Edge Function `scan-card`)

명함 사진을 Supabase Edge Function(`supabase/functions/scan-card/index.ts`)으로 보내 Claude 비전으로 이름·회사·직함·이메일·전화를 읽습니다. 이미지는 인식에만 쓰고 어디에도 저장하지 않습니다.

- 필요한 시크릿: `ANTHROPIC_API_KEY` (Supabase 함수 시크릿에만 저장, `.env`나 프론트엔드에 넣지 마세요)
- JWT 검증을 켠 상태로 배포하고, 함수 안에서도 로그인한 사용자인지 다시 확인합니다.

```bash
supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
supabase functions deploy scan-card
```
