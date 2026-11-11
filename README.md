# Adaptive Fading AI: participant app (prototype)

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

This is v1: tutor replies are scripted and nothing leaves the browser. It is the
React front end of the planned React + FastAPI app.

## Run it

```sh
npm install
npm run dev              # local app at http://localhost:5173
npm test                 # 121 tests: BKT math, every answer, full simulated sessions
npm run build:artifact   # one shareable HTML page in dist-artifact/
```

## What to change, and where

- **Fade rule and thresholds**: `src/engine/config.ts`. Every value marked PLACEHOLDER
  should be fitted with pyBKT on pilot data.
- **Problems**: `src/content/problems.ts`. The topic (Bayes' rule word problems) is a
  placeholder, since the deck only says "same topic". Answers and worked solutions are
  computed from each problem's three rates, so they can't contain arithmetic slips.
- **What the tutor says**: `tutorReply()` in `problems.ts`. In the real app this becomes
  one fixed LLM prompt per help level.
- **Logged data**: `exportSession()` in `src/state/session.ts` is the record the backend
  will receive.

## Prototype-only parts

The dark bar at the top (choose the group, jump to any screen, open the researcher
view) is for the study team. In the real study the group comes from the balanced split
and the bar is removed. The researcher view shows P(learned), the fade trace, every
practice problem and the raw event log.

## Open decisions for the team

1. Topic and the 29 problems: keep Bayes' rule or swap.
2. BKT parameters and the 0.80 step to hints (only 0.95 comes from the deck). With the
   defaults, a student who gets everything right clean reaches no help at problem 4.
   The deck's example table has that at problem 8.
3. What counts as evidence of mastery. Right now: right on the first try, without asking
   the AI first, within 1.25× the expected time (90 s placeholder). A student who asks
   the AI before every answer therefore never fades. Decide whether to add a cap.
4. The participant code is hashed in the browser with a public salt, which only shows the
   shape of the record. The real app must hash on the server with a secret salt.
