# padhAI

**Turn any lecture into notes, flashcards, a quiz, and your own AI tutor.**

padhAI is a web app for college students. Upload a class recording (audio or video) and padhAI listens to it for you. It transcribes every word, then gives you clean study notes, flashcards and a practice quiz. If something still isn't clear, you can ask the AI tutor, which answers from what your professor actually said in that lecture.

Built for the **AWS Winter Hacks** hackathon.

🌐 **Live app:** https://padhai.amplify.app

---

## Features

- **Upload any lecture**: MP3, M4A, WAV, MP4 or WEBM, up to 2 GB or 4 hours. Processing starts on its own.
- **Automatic transcription**: every word of the lecture is turned into text with Amazon Transcribe.
- **Smart notes**: structured notes with a summary, headings, key terms and examples, instead of a wall of transcript.
- **Flashcards**: question-and-answer cards made from the lecture. Tap to flip.
- **Practice quiz**: multiple-choice questions on what was taught, with instant feedback.
- **AI tutor (doubt solver)**: ask any doubt about the lecture. Answers come only from the lecture's own transcript and notes, and the tutor says so when the lecture doesn't cover a question. Works in English and Hinglish.
- **PDF downloads**: save notes, flashcards and the quiz as PDFs to print or study offline.
- **Live progress**: see each lecture move through Uploaded → Transcribing → Generating → Ready.
- **Try again and delete**: retry a failed lecture or delete one you no longer need.
- **Secure accounts**: sign up with email verification. Each user only sees their own lectures.

---

## How it works

1. **Upload:** the file goes straight from the browser to Amazon S3.
2. **Transcribe:** creating the lecture (`POST /lectures`) starts an Amazon Transcribe job.
3. **Generate:** when transcription finishes, Amazon EventBridge triggers a Lambda function. The function sends the transcript to Google Gemini, which writes the notes, flashcards and quiz, and builds the PDFs.
4. **Study:** the app shows everything on the lecture page. Ask the AI tutor anything about the lecture.

---

## Architecture

```
            ┌──────────────────────────┐
Browser ───►│  React app (Amplify      │
            │  Hosting)                │
            └──────┬──────────┬────────┘
                   │          │
          sign in  │          │ API calls (Cognito ID token)
                   ▼          ▼
          Amazon Cognito    Amazon API Gateway (REST)
                                  │
                                  ▼
                          Lambda: lectures-api ─────► Amazon DynamoDB
                          Lambda: ask-lecture         (Lectures, AskUsage)
                                  │
upload ──► Amazon S3 ──► Amazon Transcribe
                                  │ job finished
                                  ▼
                          Amazon EventBridge
                                  │
                                  ▼
                          Lambda: generate-notes ───► Google Gemini
                          (notes, flashcards, quiz,     (gemini-3.8-flash,
                           PDFs saved to S3)             fallback: gemini-3.5-flash-lite)

Logs and monitoring: Amazon CloudWatch
```

---

## Tech stack

**Frontend**
- React + Vite + TypeScript
- Tailwind CSS v4
- React Router
- Lucide icons
- AWS Amplify libraries (Auth and Storage)

**Backend (AWS, region ap-southeast-2 / Sydney)**
- AWS Amplify Gen 2 (infrastructure as code with AWS CDK)
- Amazon Cognito: sign up, sign in, email verification
- Amazon S3: lecture files and generated PDFs
- Amazon Transcribe: speech to text
- Amazon EventBridge: starts note generation when transcription finishes
- AWS Lambda: API, note generation and the AI tutor
- Amazon API Gateway: REST API with a Cognito authorizer
- Amazon DynamoDB: lecture data and daily AI tutor usage
- Amazon CloudWatch: logs
- AWS Amplify Hosting: the live website

**AI**
- Google Gemini API: `gemini-3.8-flash`, with `gemini-3.5-flash-lite` as a fallback
- PDFs generated with pdfkit (Noto Sans font)

---

## API

All routes need the user's Cognito ID token in the `Authorization` header. Full details are in [`API.md`](API.md).

| Method | Route | What it does |
|---|---|---|
| `POST` | `/lectures` | Create a lecture after uploading the file |
| `GET` | `/lectures` | List your lectures |
| `GET` | `/lectures/{id}` | Get one lecture: status, notes, flashcards, quiz |
| `GET` | `/lectures/{id}/pdf/{type}` | Download the notes, flashcards or quiz PDF |
| `POST` | `/lectures/{id}/retry` | Try a failed lecture again |
| `DELETE` | `/lectures/{id}` | Delete a lecture |
| `POST` | `/lectures/{id}/ask` | Ask the AI tutor a question about the lecture |

Lecture status values: `uploaded`, `transcribing`, `generating`, `ready`, `failed`.

**Limits**
- Uploads: MP3, M4A, WAV, MP4, WEBM; up to 2 GB or 4 hours
- AI tutor: questions up to 500 characters; 30 questions per user per day (resets at midnight India time)

---

## Project structure

```
padhAI/
├── amplify/              # Backend (Amplify Gen 2): auth, storage, API, Lambdas
├── src/                  # Frontend (React)
│   ├── api/              # Calls to the padhAI API
│   ├── lib/              # Upload and storage helpers
│   └── styles/           # Design system (theme.css, DESIGN.md)
├── API.md                # API contract between frontend and backend
├── amplify.yml           # Build settings
└── amplify_outputs.prod.json   # Public settings of the live backend (IDs and API URL, no secrets)
```

---

## Running it locally

**You need:** Node.js 20.19+ or 22.12+, an AWS account with CLI access (region `ap-southeast-2`), and a Google Gemini API key.

```bash
# 1. Install packages
npm install

# 2. Save your Gemini key as a secret (paste it when asked; never put it in code)
npx ampx sandbox secret set GEMINI_API_KEY

# 3. Start your personal backend sandbox (creates amplify_outputs.json)
npx ampx sandbox

# 4. In a second terminal, start the website
npm run dev
```

Then open http://localhost:5173.

### Deploying the live backend

The live site uses a separate, permanent backend called `prod`:

```bash
npx ampx sandbox secret set GEMINI_API_KEY --identifier prod
npx ampx sandbox --identifier prod --once
```

After deploying, copy `amplify_outputs.json` to `amplify_outputs.prod.json` and commit it. Amplify Hosting builds the website from `main` using that file.

---

## Team

| Name | Role |
|---|---|
| **Chitransh** | Frontend: design, pages and user experience |
| **Tanish** | Backend: AWS infrastructure, API and AI pipeline |
| **Hamza** | AWS account, AI prompts and testing |
| **Pari** | Presentation, demo video, writeup and testing |

---

Made with ☕ for students who'd rather revise than rewind.
