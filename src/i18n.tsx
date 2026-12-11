import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { storageGet, storageSet } from './storage'

export type Lang = 'ko' | 'en'

const dict = {
  ko: {
    loading: '불러오는 중…',
    logout: '로그아웃',
    switchLang: 'EN',
    switchLangLabel: 'Switch to English',
    configError: 'VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY 환경변수가 설정되지 않았습니다.',
    email: '이메일',
    password: '비밀번호 (6자 이상)',
    signIn: '로그인',
    signUp: '회원가입',
    checkEmail: '확인 메일을 보냈습니다. 메일 인증 후 로그인해 주세요.',
    authError: '인증에 실패했습니다',
    name: '이름 *',
    metAt: '만난 곳',
    note: '메모 한 줄',
    linkedin: 'LinkedIn URL (선택)',
    save: '저장',
    saving: '저장 중…',
    saveError: '저장하지 못했습니다',
    loadError: '목록을 불러오지 못했습니다',
    toggleError: '변경하지 못했습니다',
    empty: '아직 기록한 사람이 없습니다.',
    needsFollowUp: '팔로업 필요',
    markDone: '팔로업 완료로 표시',
    unmarkDone: '팔로업 완료 취소',
    done: '팔로업 완료',
    notDone: '팔로업 안 함',
    metDate: '만난 날짜',
    priority: '중요',
    priorityOnly: '중요만 보기',
    markPriority: '중요 표시',
    unmarkPriority: '중요 표시 해제',
    edit: '수정',
    delete: '삭제',
    cancel: '취소',
    confirmDelete: '정말 삭제할까요?',
    updateError: '수정하지 못했습니다',
    deleteError: '삭제하지 못했습니다',
    priorityError: '중요 표시를 바꾸지 못했습니다',
    emptyPriority: '중요 표시한 사람이 없습니다.',
    tags: '태그',
    tagsPlaceholder: '태그 입력 후 Enter, 쉼표, 스페이스',
    tagsMax: '태그는 최대 10개까지',
    removeTag: '태그 삭제',
    allTags: '전체 보기',
    tagFilterLabel: '태그로 필터',
    emptyFiltered: '조건에 맞는 사람이 없습니다.',
    scanCard: '📷 명함 촬영/업로드',
    scanning: '명함 인식 중…',
    scanFilled: '명함 내용을 채웠습니다. 확인하고 수정한 뒤 저장해 주세요.',
    scanErrFailed: '명함을 인식하지 못했습니다. 다시 시도해 주세요.',
    scanErrNotCard: '명함 이미지가 아닌 것 같습니다.',
    scanErrImage: '이미지를 읽을 수 없습니다. 다른 사진으로 시도해 주세요.',
    scanErrTooLarge: '이미지가 너무 큽니다.',
    scanErrUnauthorized: '로그인이 필요합니다. 다시 로그인해 주세요.',
    followUpDate: '팔로업 예정일',
    followUpOptional: '선택 사항',
    followTomorrow: '내일',
    follow3Days: '3일 뒤',
    follow1Week: '1주 뒤',
    followCustom: '직접 선택',
    clearDate: '지우기',
    dueToday: '오늘 팔로업',
    dueLate: '{n}일 지연',
    dueIn: '{n}일 뒤',
    lastFollowedUp: '마지막 팔로업',
    dueFilter: '오늘/지연',
    more: '더 보기',
    less: '접기',
    frequentTags: '자주 쓰는 태그',
    addTag: '태그 추가',
    addToCalendar: '캘린더에 추가',
    icsSummary: '팔로업: {name}',
    icsMetAt: '만난 곳',
    icsNote: '메모',
  },
  en: {
    loading: 'Loading…',
    logout: 'Log out',
    switchLang: '한국어',
    switchLangLabel: '한국어로 전환',
    configError: 'VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY environment variables are not set.',
    email: 'Email',
    password: 'Password (6+ characters)',
    signIn: 'Log in',
    signUp: 'Sign up',
    checkEmail: 'We sent a confirmation email. Please verify it, then log in.',
    authError: 'Authentication failed',
    name: 'Name *',
    metAt: 'Where you met',
    note: 'One-line note',
    linkedin: 'LinkedIn URL (optional)',
    save: 'Save',
    saving: 'Saving…',
    saveError: "Couldn't save",
    loadError: "Couldn't load the list",
    toggleError: "Couldn't update",
    empty: 'No one recorded yet.',
    needsFollowUp: 'Follow up',
    markDone: 'Mark as followed up',
    unmarkDone: 'Unmark followed up',
    done: 'Followed up',
    notDone: 'Not followed up',
    metDate: 'Date met',
    priority: 'Important',
    priorityOnly: 'Important only',
    markPriority: 'Mark as important',
    unmarkPriority: 'Unmark important',
    edit: 'Edit',
    delete: 'Delete',
    cancel: 'Cancel',
    confirmDelete: 'Are you sure you want to delete this?',
    updateError: "Couldn't update",
    deleteError: "Couldn't delete",
    priorityError: "Couldn't change importance",
    emptyPriority: 'No important contacts yet.',
    tags: 'Tags',
    tagsPlaceholder: 'Type a tag, then Enter, comma or space',
    tagsMax: 'Up to 10 tags',
    removeTag: 'Remove tag',
    allTags: 'Show all',
    tagFilterLabel: 'Filter by tag',
    emptyFiltered: 'No one matches these filters.',
    scanCard: '📷 Scan / upload business card',
    scanning: 'Reading business card…',
    scanFilled: 'Filled in from the card. Check and edit, then save.',
    scanErrFailed: "Couldn't read the business card. Please try again.",
    scanErrNotCard: "This doesn't look like a business card.",
    scanErrImage: "Couldn't read this image. Try another photo.",
    scanErrTooLarge: 'The image is too large.',
    scanErrUnauthorized: 'Please log in again.',
    followUpDate: 'Follow-up date',
    followUpOptional: 'Optional',
    followTomorrow: 'Tomorrow',
    follow3Days: 'In 3 days',
    follow1Week: 'In 1 week',
    followCustom: 'Pick a date',
    clearDate: 'Clear',
    dueToday: 'Follow up today',
    dueLate: '{n}d overdue',
    dueIn: 'in {n}d',
    lastFollowedUp: 'Last followed up',
    dueFilter: 'Today/Overdue',
    more: 'More',
    less: 'Less',
    frequentTags: 'Frequent tags',
    addTag: 'Add tag',
    addToCalendar: 'Add to calendar',
    icsSummary: 'Follow up: {name}',
    icsMetAt: 'Met at',
    icsNote: 'Note',
  },
} as const

export type MsgKey = keyof (typeof dict)['ko']

const STORAGE_KEY = 'followup.lang'

function initialLang(): Lang {
  const saved = storageGet(STORAGE_KEY)
  if (saved === 'ko' || saved === 'en') return saved
  return navigator.language.toLowerCase().startsWith('ko') ? 'ko' : 'en'
}

type Ctx = {
  lang: Lang
  setLang: (l: Lang) => void
  t: (k: MsgKey) => string
  /** t() with {placeholder} substitution */
  tf: (k: MsgKey, vars: Record<string, string | number>) => string
}
const I18nContext = createContext<Ctx | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(initialLang)
  useEffect(() => {
    storageSet(STORAGE_KEY, lang)
    document.documentElement.lang = lang
  }, [lang])
  const t = (k: MsgKey) => dict[lang][k]
  const tf = (k: MsgKey, vars: Record<string, string | number>) =>
    dict[lang][k].replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m))
  return <I18nContext.Provider value={{ lang, setLang, t, tf }}>{children}</I18nContext.Provider>
}

export function useI18n() {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider')
  return ctx
}
