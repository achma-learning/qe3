# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). The project has no version number yet: the site is published continuously from `main`. If it gets versions, they will follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

**How to read this:**
- Newest first. Dates are commit dates. The whole history is here; search it (`Ctrl+F`) for an error message, a file name or a feature.
- `(997a003)` is a short SHA — `git show 997a003` to see the diff.
- Entries explain symptom + cause, not just "fixed."
- Last known-good commit: search for `✅`. The first hit from the top is the newest version or change that was checked and worked.

---

## [Unreleased]
_Everything since the first commit._

### Added
- Collèges page (`#/colleges`): 6,807 more questions with their own exams, random cases and daily series. Asks for a password once per device, then works offline from the browser's storage. `(91fe147, bc8fedf)` ✅ verified (bc8fedf)
- `data/url_source_data.txt`: link to a Drive folder of medical books, for future question banks. `(2fa2f83)`
- Personal link to the Collèges page (`#/colleges?cle=…`): opens it with nothing to type. The key is removed from the address bar at once. `(915f99b)` ✅ verified (915f99b)
- `tools/lock-pack.js`: encrypts the Collèges questions into `data/colleges.pack` (AES-256-GCM, key derived from the password). The password is not in the repo. `(bc8fedf)`
- Open questions: the answer appears on demand, then you mark yourself (`1` knew it, `2` partly, `3` no). Figures show under the question and open larger on a click. Collèges only for now. `(91fe147)`
- `tools/extract_colleges.py` and `tools/pack_colleges.py`: 26 *Collèges* textbooks read into a private pack of 6,807 questions, 6,168 with a key, 523 cases, 384 figures. `(dd126b0)` ✅ verified (dd126b0)
- Question bank: 10,899 questions and 1,648 clinical cases from *Résidanat en poche* I and II, in 30 modules, as editable `data/src/*.txt`. No OCR: both PDFs have a text layer. `(997a003)` ✅ verified (997a003)
- `tools/build-data.js`: turns the `.txt` files into `data/baked/*.js`; `--check` stops on an unreadable question, a duplicate id or a key with no option. `(997a003)`
- The site (`index.html`): training with the book's answer and comment, clinical cases with their vignette, filters by theme and status, search, favourites, mistakes, weak themes. `(9987896)` ✅ verified (9987896)
- Timed exam (`#/examen`): marked out of 20, survives a page reload. Blanks lower the mark but are not counted as mistakes in the statistics. `(9987896)` ✅ verified (9987896)
- Programme page: 384 items of the FMPC 2021 internat/résidanat programme, 351 linked to questions through `tools/themes.txt`. `(9987896)`
- 4-month plan with dates and tick boxes, from the 2014 guide. ORL is added after nephrology: the guide counts it but forgot it in its order table. `(9987896)`
- "Demander à une IA" (`V`): copies the question with a prompt that asks if the answer still holds today, because the questions date mostly from the 1980s-1990s. `(9987896)`
- PDFs in `docs/`: both books, the 4-month guide, the FMPC 2021 concours guide and three FMPM résidanat documents. `(f4bf80a)`

### Changed
- Architectural: the Collèges questions are in the repo only as an encrypted file, because the books are under copyright and this repo is public. The readable version stays in `prive/`, which git ignores. `(dd126b0, bc8fedf)`
- Architectural: infectious diseases rebuilt from three places. The books file 82 pages of it under "Oncologie" (tome I) and the end of "Hématologie" (tome II). `(997a003)`
- Architectural: progress is stored under `qe3:` and caches under `qe3-`, because the `qe` site shares the same `github.io` origin and would be overwritten. `(9987896)`
- Architectural: pushes to `main` rebuild and publish the site; pull requests only run the data check. `(614ddbb)`

### Fixed
- A patient "consulting for obesity" was filed under diets, and 58 themes had no question (34 now) — caused by common keywords outweighing rare ones in `tools/make_src.py`. `(e4f8931)` ✅ verified (e4f8931)
- Unrelated questions filed under hand injuries — caused by the keyword `main` also matching inside `semaine` and `humaine`. Short keywords now need a word start. `(e4f8931)`

### Broken
- On the Collèges page: 41 questions with options but no answer found, 20 with options the scan garbled (shown as open questions), 2 where the book contradicts itself. All are flagged on screen. `(dd126b0)`
- On the Collèges page: most chapters are guessed from the text and marked `≈`, because the books rarely name them. About 7 in 10 were right on the 620 questions where the book does. `(dd126b0)`
- 580 questions have no answer because the books print none (411 in `traumato`, 84 in `concours6`, 55 in `nephro`). The site says so and leaves them out of exams. `(997a003)`
- 114 questions carry two different answers in the books. The site shows the printed one and mentions the other. `(997a003)`
- 269 questions refer to a figure the PDFs don't contain, and 50 to a patient whose vignette was not printed. Both are flagged on screen. `(997a003)`
- Themes are assigned by keywords, so some are wrong: a scalp ringworm case is filed under psoriasis. Workaround: edit the theme on the question's `#` line. `(e4f8931)`
- Tome II has no questions in its "Gynécologie" chapter (a title page only), and its last three open-ended "Dossiers" (PDF pages 1713-1717) are left out: no options to tick. `(997a003)`

---

## 2026-12-24 — first commit
- Project started: empty repository with a one-line `README.md`. `(633e543)`

---

[Unreleased]: https://github.com/achma-learning/qe3/compare/633e543...HEAD
