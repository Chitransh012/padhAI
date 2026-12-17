# padhAI

padhAI is a hackathon web app. Users sign up with email, upload lecture audio or video, and automatically get AI notes, flashcards and a quiz. Results are shown on the website and can be downloaded as PDFs.

The API between frontend and backend is defined in [API.md](API.md). Do not change it without agreeing with the other teammate.

## Screens

1. **Home** – landing page explaining padhAI, with Sign in / Create account buttons.
2. **Sign in** – email + password.
3. **Create account** – email + password.
4. **Verify** – enter the code Cognito emails after sign-up.
5. **Dashboard** – upload a lecture and see the list of your lectures with their status.
6. **Lecture page** – media player, notes, flashcards, quiz, and PDF download buttons.

## Tech stack and services

- Frontend: React + Vite + TypeScript + Tailwind CSS
- AWS Amplify Gen 2 (hosting + backend as code), region **ap-southeast-2**
- Amazon Cognito – email sign-up / sign-in
- Amazon S3 – stores uploaded media and generated PDFs
- Amazon API Gateway (REST) + AWS Lambda – the API in API.md
- Amazon DynamoDB – lecture records
- Amazon Transcribe – speech to text
- Amazon EventBridge – reacts to events (e.g. Transcribe job finished) to move processing forward
- AWS IAM – permissions
- Amazon CloudWatch – logs and monitoring
- Google Gemini API, model `gemini-3.8-flash` – generates notes, flashcards and quiz from the transcript. The API key is a secret: never commit it.

## Folder rules

- **Frontend only in `src/`** – owner: Chitransh.
- **Backend only in `amplify/`** – owner: Tanish.
- Don't edit the other person's folder without telling them.

## Rules

- Upload limit: **2 GB or 4 hours** of media, whichever comes first. Check on the frontend before upload and again on the backend.
- Processing starts **automatically** after upload (`POST /lectures` creates the record and starts processing). There is no "process" button.
- Lecture `status` values (only these):
  - `uploaded` – file is in S3, record created
  - `transcribing` – Amazon Transcribe is running
  - `generating` – Gemini is making notes, flashcards and quiz
  - `ready` – everything is done
  - `failed` – something went wrong; see `error`
- Never commit `amplify_outputs.json`, `.amplify/`, `node_modules/`, `.env*` or `CLAUDE.local.md`.
