All routes need the Cognito login token.

POST /lectures        body: { title, fileKey, fileType: "audio" | "video", sizeBytes, durationSec: number | null }
→ { lectureId }   (creates record + starts processing)
GET /lectures         → [ { lectureId, title, createdAt, status, fileType } ]
GET /lectures/{id}    → { lectureId, title, createdAt, status, fileType, mediaUrl, notes, flashcards, quiz, error }
GET /lectures/{id}/pdf/{type}   type = notes | flashcards | quiz → { url }
POST /lectures/{id}/retry   (no body; only when status is "failed")
→ 200 { status: "generating" | "transcribing" | "failed" }   (409 { message } if not "failed")
DELETE /lectures/{id}   → 204 No Content   (deletes record + all its files; 404 if not found)

notes: { summary: string, sections: [ { heading, points: [string] } ], keyTerms: [ { term, meaning } ] }
flashcards: [ { front, back } ]
quiz: [ { question, options: [4 strings], answerIndex, explanation } ]
