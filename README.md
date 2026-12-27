# YNSS EMF QCM trainer

Practice quiz for the **Electromagnetic Fields (EMF)** part of *Yacht Navigation Support Systems* (course 66396, Master Yacht Design, University of Genoa).

- 90 multiple-choice questions in the exam format: **3 options, exactly one correct**. Drawn 15 / 30 / 60 / all at random, options shuffled.
- ★ marks the 51 questions linked to a **POEQ** (Potential Oral Exam Question). A "★ POEQ only" mode drills just those.
- Exam mode (corrections at the end) or learn mode (correction after each question).
- Weighted draw: POEQ topics first, then what the handwritten notes stress, least-seen questions favoured.
- Progress is stored in the browser (`localStorage`), nothing is sent anywhere.

## Use it

Open `index.html` in a browser. It is a single self-contained file (only the Google Fonts are fetched online, with a system-font fallback).

## Edit the questions

Source lives in `src/`:

| File | Content |
|---|---|
| `src/data.js` | topics, questions, importance weights |
| `src/app.js` | quiz logic and rendering |
| `src/template.html` | page, CSS |

Question format (`src/data.js`):

```js
{ id: 1, t: "P1", k: "s",          // t = topic id, k = 's' (single answer, the exam format)
  q: "Question text with **bold**",
  o: ["option A", "option B", "option C"],  // exactly 3 options (shuffled when displayed)
  a: [0],                            // indexes of the correct option(s)
  e: ["why A", "why B", ...],        // one explanation per option
  s: "L1-26" }                       // source slide / notes
```

Topics whose id starts with `P` are POEQ-linked (star + highest weight).
IDs must be unique (gaps are fine, they key the saved progress in the browser).

```bash
node tools/validate.js   # checks the data (ids, answers, explanations, sources)
python3 tools/build.py   # rebuilds index.html from src/
```

Optional UI test (needs `pip install playwright` and `playwright install chromium`):

```bash
python3 tools/test_ui.py
```

## Note

Unofficial practice material, written from the lecture slides and class notes. It is not endorsed by the course or the professor, and some answers may contain mistakes: when in doubt, trust the slides.
