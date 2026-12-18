import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError, askLecture, isUnauthorized } from '../../api/lectures.ts'
import { useSignInAgain } from '../../auth/useSignInAgain.ts'

/** Why a question failed. Only `busy` and `other` are worth retrying straight away. */
export type ChatError = 'limit' | 'busy' | 'notReady' | 'notFound' | 'invalid' | 'other'

export type ChatMessage = { id: string; question: string } & (
  | { state: 'pending' }
  | { state: 'answered'; answer: string }
  | { state: 'failed'; error: ChatError }
)

function toChatError(err: unknown): ChatError {
  if (!(err instanceof ApiError)) return 'other'
  switch (err.status) {
    case 429: return 'limit'
    case 503: return 'busy'
    case 409: return 'notReady'
    case 404: return 'notFound'
    case 400: return 'invalid'
    default: return 'other'
  }
}

const storageKey = (lectureId: string) => `padhai:ask:${lectureId}`

/** Answered questions from this browser tab's earlier visits, so a refresh keeps the chat. */
function loadSaved(lectureId: string): ChatMessage[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey(lectureId)) ?? '[]')
    return Array.isArray(saved) ? saved.filter((m) => m?.state === 'answered' && typeof m.answer === 'string') : []
  } catch {
    return []
  }
}

/**
 * Chat state for the Ask AI tab. Lives in the lecture page (not the tab panel), so an answer
 * that arrives while another tab is open isn't lost. One question at a time.
 * Render the page with `key={lectureId}` so each lecture gets its own chat.
 */
export function useLectureChat(lectureId: string) {
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadSaved(lectureId))
  const signInAgain = useSignInAgain()
  const signInAgainRef = useRef(signInAgain)
  useEffect(() => {
    signInAgainRef.current = signInAgain
  }, [signInAgain])

  useEffect(() => {
    const answered = messages.filter((m) => m.state === 'answered')
    try {
      if (answered.length) sessionStorage.setItem(storageKey(lectureId), JSON.stringify(answered))
      else sessionStorage.removeItem(storageKey(lectureId))
    } catch {
      // Storage full or blocked: the chat still works, it just won't survive a refresh.
    }
  }, [messages, lectureId])

  const busy = messages.some((m) => m.state === 'pending')

  const send = useCallback(
    async (id: string, question: string) => {
      const update = (m: ChatMessage) => setMessages((all) => all.map((x) => (x.id === id ? m : x)))
      try {
        const answer = await askLecture(lectureId, question)
        update({ id, question, state: 'answered', answer })
      } catch (err) {
        if (isUnauthorized(err)) return void signInAgainRef.current()
        update({ id, question, state: 'failed', error: toChatError(err) })
      }
    },
    [lectureId],
  )

  const ask = useCallback(
    (question: string) => {
      const id = crypto.randomUUID()
      setMessages((all) => [...all, { id, question, state: 'pending' }])
      void send(id, question)
    },
    [send],
  )

  const retry = useCallback(
    (id: string) => {
      const msg = messages.find((m) => m.id === id)
      if (!msg || msg.state !== 'failed') return
      setMessages((all) => all.map((m) => (m.id === id ? { id, question: m.question, state: 'pending' } : m)))
      void send(id, msg.question)
    },
    [messages, send],
  )

  const clear = useCallback(() => setMessages((all) => all.filter((m) => m.state === 'pending')), [])

  return { messages, busy, ask, retry, clear }
}

export type LectureChat = ReturnType<typeof useLectureChat>
