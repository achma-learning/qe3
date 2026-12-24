# QE3 — medical questions and clinical cases

> 10,899 old-school French medical exam questions, turned into a trainer you can use on your phone between two patients.

**Quick start:** 1. download the repo as a ZIP and unzip it · 2. double-click `index.html` · 3. pick a specialty, press `1`–`5` to answer and `Space` to check.

![A clinical case in neurology, answered, with the book's answer and comment](./docs/preview.png)

## What it is

QE3 takes the two *Résidanat en poche* books (2,520 PDF pages) and makes them usable: 1,648 clinical cases and thousands of single questions, in 24 specialties and 6 mock exams. You answer, you see the book's answer and comment, and the site keeps track of the themes you miss.

It's for three kinds of people: those who want to train their clinical reasoning or work in general practice, those preparing the **résidanat**, and those who just don't want to get rusty. The books were written for the Algerian exam; most of the content is plain general medicine. The site is in French, like the questions.

The one weird thing: **no framework, no server, no account.** It runs from a double-clicked file, works offline, and your progress never leaves your browser.

> **Old questions, old answers.** Most of them date from the 1980s and 1990s. The clinical reasoning holds up, many treatments don't. Never treat anyone from these answers. On any question, press `V` to copy a prompt that asks an AI whether the answer is still valid today, and with which source.

## Install & run

Nothing to install:

```bash
git clone https://github.com/achma-learning/qe3.git
cd qe3
python3 -m http.server 8000
# open http://localhost:8000/
```

Or skip all that: download the ZIP and double-click `index.html`.

Once GitHub Pages is on, the site lives at <https://achma-learning.github.io/qe3/>. Your browser can install it like an app, and "Tout télécharger pour le hors-ligne" at the bottom of the home page keeps every question on your device.

No environment variables, no API keys.

## Usage

Ten minutes free? Open the home page and click **Un cas clinique**. You get a random patient, and the questions come one after the other, as the story goes on. Press `1`–`5` to tick, `Space` to check, `Space` again for the next one.

When you want more structure:

- **Examen** — 20, 40 or 100 questions against the clock, marked out of 20, corrected at the end.
- **Programme** — the 384 items of the official Casablanca (FMPC) 2021 programme. Click one, practise that lesson.
- **Plan 4 mois** — a revision calendar taken from a 2014 résidanat guide. Give it a start date, tick as you go.
- **Progrès** — your weakest themes, with a button to drill each of them.

| Key | Does |
|---|---|
| `1`–`5` | tick A to E |
| `Space` / `Enter` | check, then next question |
| `←` `→` | previous, next |
| `Ctrl` `K` | jump to any specialty or theme |
| `/` | search all the questions |
| `F` · `R` | favourite · redo |
| `V` | copy the AI prompt |
| `?` | every other shortcut |

### Fixing a question

Found a typo or a wrong key? Every specialty is one text file in `data/src/`:

```
# 2-798-3 | Guillain-Barré & neuropathies périphériques | -
Au cours de l'évolution, il est possible de voir apparaître :
A] Une paralysie oculomotrice unilatérale
B] Une paralysie du VII bilatérale
...
= B D
> La diplégie faciale est évocatrice.
```

Edit it on GitHub, commit to `main`, and the site rebuilds itself. Locally, it's one command (Node 20+):

```bash
node tools/build-data.js
```

The format is explained in [`data/README.md`](./data/README.md).

## What's missing

- **580 questions have no answer**, because the books don't print one. Most are in traumatology. The site says so instead of guessing.
- **269 questions mention a picture** (an ECG, a family tree) that the PDFs don't contain.
- **Themes are guessed from keywords.** Most are right, some are not.

## What's new

**2026-12-24** — first version: the full bank, clinical cases, timed exams, official programme and 4-month plan. [Full changelog →](./CHANGELOG.md)

## Why I built this

I already had [`qe`](https://github.com/achma-learning/qe) for past exams of my own faculty. I wanted a general bank too: something to train on clinical cases, get ready for the résidanat, or stay sharp in general practice. The material was two huge PDFs with the answer printed right under each question, and you can't test yourself on that.

## Credits

The questions come from *Résidanat en poche*, volumes I and II, compiled by Nadji 85 (2011). The books and guides in `docs/` belong to their authors.

## See also

- [`CHANGELOG.md`](./CHANGELOG.md) — what shipped when
- [`TRAJECTORY.md`](./TRAJECTORY.md) — the final goal and the to-do list
- [`data/README.md`](./data/README.md) — the question file format
