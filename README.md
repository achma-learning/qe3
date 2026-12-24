# QE3 — medical questions and clinical cases

> 10,899 old-school French medical exam questions, turned into a trainer you can use on your phone between two patients.

**Quick start:** 1. open <https://achma-learning.github.io/qe3/> · 2. pick a specialty · 3. press `1`–`5` to answer and `Space` to check.

![A clinical case in neurology, answered, with the book's answer and comment](./docs/preview.png)

## What it is

QE3 takes the two *Résidanat en poche* books (2,520 PDF pages) and makes them usable: 1,648 clinical cases and thousands of single questions, in 24 specialties and 6 mock exams. You answer, you see the book's answer and comment, and the site keeps track of the themes you miss.

It's for three kinds of people: those who want to train their clinical reasoning or work in general practice, those preparing the **résidanat**, and those who just don't want to get rusty. The books were written for the Algerian exam; most of the content is plain general medicine. The site is in French, like the questions.

The one weird thing: **no framework, no server, no account.** It runs from a double-clicked file, works offline, and your progress never leaves your browser.

> **Never treat anyone from these answers.** Many are thirty years old. See [Good to know](#good-to-know).

## Install & run

Nothing to install:

```bash
git clone https://github.com/achma-learning/qe3.git
cd qe3
python3 -m http.server 8000
# open http://localhost:8000/
```

Or skip all that: download the ZIP and double-click `index.html`.

Every push to `main` publishes the site with GitHub Pages. For your own copy, set **Settings → Pages → Source** to *GitHub Actions* once. Your browser can install it like an app, and "Tout télécharger pour le hors-ligne" at the bottom of the home page keeps every question on your device.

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

### The Collèges page

**Collèges** in the menu opens a second bank: 6,807 questions from 26 French *Collèges des enseignants* textbooks (2018 to 2024), with the book's answer, its comment when there is one, and 384 figures. It has its own random cases, daily questions and exams.

**It asks for a password.** Those books are under copyright and this repo is public, so the questions sit in one encrypted file, `data/colleges.pack`. You type the password once per device; after that the page works offline too. To skip the typing, bookmark `#/colleges?cle=<password>`: the part after `#` never leaves your browser. If you opened the site by double-clicking `index.html`, it also asks you to pick that file.

A program read those books, and some are scans. I compared the answers with a second reading: 5,269 of 5,316 match. Expect 41 questions with no answer found and a few garbled ones. Most chapters are guessed (marked `≈`), and about 7 in 10 guesses are right. The 598 open questions have nothing to tick: you see the answer, then say whether you knew it.

To rebuild the file from the PDFs, cut into chapters with a `manifest.json` next to them:

```bash
pip install pymupdf numpy scipy
python3 tools/extract_colleges.py ../college/books prive/colleges
python3 tools/pack_colleges.py prive/colleges prive/qe3-colleges.json.gz
PACK_PASSWORD='a long random one' node tools/lock-pack.js prive/qe3-colleges.json.gz data/colleges.pack
```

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

## Good to know

- **The answers are old.** The questions date mostly from the 1980s and 1990s. The clinical reasoning still helps, but many treatments have changed. Press `V` on any question to copy a prompt that asks an AI whether the answer still holds, and with which source.
- **580 questions have no answer**, because the books don't print one. 411 of them are in traumatology. The site says so instead of guessing, and leaves them out of exams.
- **Some chapters were in the wrong place.** The books print 82 pages of infectious diseases under "Oncologie". They are back in infectious diseases here.
- **Themes are guessed from keywords.** Most are right, some are not.
- **269 questions mention a picture** (an ECG, a family tree) that the PDFs don't contain.
- **Rights.** This repo is public and holds the two complete books. They belong to their authors, not to me.

## What's new

**2026-12-24** — the Collèges page, with figures and open questions. Same day, the first version: the full bank, clinical cases, timed exams, official programme and 4-month plan. [Full changelog →](./CHANGELOG.md)

## Why I built this

I already had [`qe`](https://github.com/achma-learning/qe) for past exams of my own faculty. I wanted a general bank too: something to train on clinical cases, get ready for the résidanat, or stay sharp in general practice. The material was two huge PDFs with the answer printed right under each question, and you can't test yourself on that.

## Credits

The questions come from *Résidanat en poche*, volumes I and II, compiled by Nadji 85 (2011). The guides in `docs/` belong to their authors too.

## See also

- [`CHANGELOG.md`](./CHANGELOG.md) — what shipped when
- [`TRAJECTORY.md`](./TRAJECTORY.md) — the final goal and the to-do list
- [`data/README.md`](./data/README.md) — the question file format
