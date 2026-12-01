# Adaptive Fading AI: participant app

**Rishaan Damani and Daksh Bathla** · DS4101 Human-Technology Interaction, Track 1
(Experimentation) · Plaksha University, Monsoon 2026

An AI tutor that withdraws help as the student shows mastery, so the skill survives when
the AI is gone. Students who practise with unrestricted AI score higher in practice but
lower on exams once the AI is removed (Bastani et al., 2025, PNAS). We test whether
fading the help, driven by Bayesian Knowledge Tracing, fixes that.

![Project summary](docs/summary.png)

This repo is the participant-facing interface for the study, built from the team's
October check-in deck. It runs the full session (consent, background questions,
7-problem warm-up, video lesson, 12 practice problems with an AI tutor, 10-problem
final test) for all three groups:

| Group | Tutor gives | Help over time |
|---|---|---|
| A · Unrestricted AI | Full solution | Same on every problem |
| B · Fixed hints | Strategy hint | Same on every problem |
| C · Adaptive fading | Worked step → strategy hint → no help | Steps down as BKT mastery rises, never back up |

Tutor replies are scripted (one fixed reply per help level and request) and nothing
leaves the laptop: finished sessions are kept in the browser until the researcher
downloads them.

> **Study build, reconstructed 1 December 2026.** This version was rebuilt to write the
> same two files as the study's data export (`observations.csv`, `results.csv`). It is not
> the original build used for data collection. `npm run replay` checks a data set against
> it (see below).

## Running a session

1. **Researcher setup.** Type the participant's study ID (e.g. `p-001`) and hand over the
   laptop.
2. Consent, four background questions (programme, year, CGPA, weekly hours of AI use), and
   the 7-problem warm-up.
3. **Group assignment.** The screen asks the participant to call the researcher, who
   picks A, B or C from the balancing sheet. The participant sees letters only.
4. Video lesson, 12 practice problems with the group's tutor, 10-problem final test.
5. The session is saved on the laptop. **Next participant** returns to setup.

The setup screen lists the finished sessions on the laptop and downloads
`observations.csv` and `results.csv`. Each laptop keeps its own sessions: download a
JSON backup on each, import them all on one laptop, then download the CSVs.

Add `#team` to the address for the study-team bar (switch group, jump to any screen,
researcher view). Runs started from that bar are never saved as study data.

## Remote study (hosted)

The hosted build (`VITE_REMOTE=1`, set in `vercel.json`) lets students take part on their
own computers. Live at https://adaptive-fading-ai.vercel.app.

- **Students** open a personal link, `https://adaptive-fading-ai.vercel.app/?id=p-031`.
  Closing the tab and reopening the same link resumes where they were. Each study ID can
  finish once; a second run is refused.
- **Groups** are assigned by the server after the warm-up, by minimisation: each student
  joins the group that keeps A, B and C most alike on size, warm-up score band (0-2, 3-4,
  5-7), year and programme. Ties are broken at random.
- **Data** goes to a private Vercel Blob store (`server/store.ts`). The student endpoints
  only accept data; nothing they call returns stored records.
- **Researcher page**: `/#researcher`. It asks for the researcher key (the `ADMIN_KEY`
  environment variable on Vercel), then shows finished and unfinished students, downloads
  `observations.csv` and `results.csv`, deletes a student's data, and makes student links.

| Endpoint | Who | What |
|---|---|---|
| `POST /api/assign` | student browser | group for this study ID (same answer on repeat calls) |
| `POST /api/sessions` | student browser | stores a finished session |
| `GET /api/admin` | researcher key | every finished session and group assignment |
| `DELETE /api/admin?id=…` | researcher key | removes one student's data |

Deploy with `vercel deploy --prod` from this folder (the Vercel project is not linked to
GitHub, so pushes don't deploy). To change the researcher key, replace `ADMIN_KEY` in the
Vercel project settings and redeploy.

## The exported files

`observations.csv` has 29 rows per learner (7 warm-up, 12 practice, 10 final), sorted by
group and study ID. `results.csv` has one row per learner. Values are written the way
Python's pandas writes them (`True`/`False`, `0.5843`, `1.0`, empty when not applicable).

| Column | Meaning |
|---|---|
| `help_level` | `no_ai` on tests; `solution` (A), `hint` (B), or `worked` / `hint` / `none` (C) |
| `help_requests` | Requests on this problem, at most 2. Asking after a right answer and asking at `none` (the tutor says it is off) both count |
| `help_before_first_try` | At least one request came before the first answer |
| `response_time_seconds` | Time from the problem appearing to the first answer |
| `total_time_seconds` | Time to the last answer or the tutor's last reply, whichever is later |
| `errors` | Wrong answers: attempts minus 1 if solved, else attempts |
| `clean_bkt_observation` | Right first time, no request before it, within 1.25 × 90 s |
| `p_learned_before` / `after` | BKT estimate before and after this problem, 5 decimals |
| `baseline_to_final_gain_percentage_points` | 100 × (final accuracy − warm-up accuracy) |
| `mean_practice_response_time_seconds` | Mean of the 12 practice response times |

## Checking a data set against the app

```sh
npm run replay -- <folder with observations.csv and results.csv> [output folder]
```

The script rebuilds each learner's actions from their rows (right or wrong answers, help
requests, timings), plays them through the app's reducer, exports, and reports every cell
where the app's own output differs from the file. Participant data is read from the
folder you give; keep it out of this repo.

## Run it

```sh
npm install
npm run dev              # local app at http://localhost:5173
npm test                 # 144 tests: BKT math, every answer, sessions, export format, server
npm run build:artifact   # one shareable HTML page in dist-artifact/
```

## What to change, and where

- **Fade rule and thresholds**: `src/engine/config.ts`. Every value marked PLACEHOLDER
  should be fitted with pyBKT on pilot data.
- **Problems**: `src/content/problems.ts`. The topic (Bayes' rule word problems) is a
  placeholder, since the deck only says "same topic". Answers and worked solutions are
  computed from each problem's three rates, so they can't contain arithmetic slips.
- **Lesson video**: `VIDEO` at the top of `src/phases/Lesson.tsx` (a YouTube id). Now
  3Blue1Brown's "The medical test paradox, and redesigning Bayes' rule" (21 min).
- **What the tutor says**: `tutorReply()` in `problems.ts`. In the real app this becomes
  one fixed LLM prompt per help level.
- **Exported data**: `src/export/csv.ts` writes the two CSVs. `exportSession()` in
  `src/state/session.ts` is the full record kept for each session (every event).

## Study-team bar

With `#team` in the address, a dark bar lets the team choose the group, jump to any
screen and open the researcher view (P(learned), the fade trace, every practice problem
and the raw event log). It is hidden from participants.

## Open decisions for the team

1. Topic and the 29 problems: keep Bayes' rule or swap.
2. BKT parameters and the 0.80 step to hints (only 0.95 comes from the deck). With the
   defaults, a student who gets everything right clean reaches no help at problem 4.
   The deck's example table has that at problem 8.
3. What counts as evidence of mastery. Right now: right on the first try, without asking
   the AI first, within 1.25× the expected time (90 s placeholder). A student who asks
   the AI before every answer therefore never fades. Decide whether to add a cap.
4. Every learner starts at P(learned) = 0.2. If starting values should differ by learner,
   decide the rule and put it in `config.ts`.
5. Study IDs are typed by the researcher and stored as they are; keep the ID-to-name list
   off the laptops.
