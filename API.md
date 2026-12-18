All routes need the Cognito login token.

POST /lectures        body: { title, fileKey, fileType: "audio" | "video", sizeBytes, durationSec: number | null }
→ { lectureId }   (creates record + starts processing)
GET /lectures         → [ { lectureId, title, createdAt, status, fileType } ]
GET /lectures/{id}    → { lectureId, title, createdAt, status, fileType, mediaUrl, notes, flashcards, quiz, error }
GET /lectures/{id}/pdf/{type}   type = notes | flashcards | quiz → { url }
POST /lectures/{id}/retry   (no body; only when status is "failed")
→ 200 { status: "generating" | "transcribing" | "failed" }   (409 { message } if not "failed")
DELETE /lectures/{id}   → 204 No Content   (deletes record + all its files; 404 if not found)
POST /lectures/{id}/ask   body: { question: string }   (1–500 characters; doubt solver / AI tutor)
→ 200 { answer: string }   (short, plain text; may contain "- " bullet lines and line breaks)
  Answers only from this lecture's transcript + notes; says so if the lecture doesn't cover it.
  Errors, all as { message }:
  400 question missing, empty or over 500 characters
  404 lecture not found (or not yours)
  409 lecture is not "ready" yet
  429 daily limit reached (30 questions per user per day, resets at midnight India time)
  503 AI tutor busy / too slow – try again in a minute (that question is not counted)
  500 server problem
  Can take up to ~25 s: show a loading state.

notes: { summary: string, sections: [ { heading, points: [string] } ], keyTerms: [ { term, meaning } ] }
flashcards: [ { front, back } ]
quiz: [ { question, options: [4 strings], answerIndex, explanation } ]
