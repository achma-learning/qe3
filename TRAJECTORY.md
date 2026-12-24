# TRAJECTORY
_Last synced: 2026-12-24 @ dd126b0 · built from: my requests (chat) + GitHub issues (none open or closed)_

## 🎯 Final Goal
A general question bank, easy to use, built like `qe` from the two *Résidanat en poche* books. It is a trainer for clinical work and general practice, for someone who wants to pass the résidanat, or for someone just trying to stay up to date. It was made for the Algerian résidanat, but it should serve as a general bank. It runs as a GitHub Pages site, with the books, guides and programmes next to the questions. The questions of the Collèges textbooks, with their corrections, come on top as a private pack.

**Done when:**
- [ ] The site is online at <https://achma-learning.github.io/qe3/>
- [ ] Every question that can be answered has an answer, printed or clearly marked as estimated (today: 10,109 of 10,899)
- [ ] Someone using it to stay up to date can tell which answers are outdated
- [x] Both books, the guides and the official programme are in the repo and reachable from the site

## ✅ To Do

### Now
- [ ] **T007** — Put the site online — "build index.html for page deploy with github page" · `(chat)`
  - [ ] merge the pull request into `main`
  - [ ] Settings → Pages → Source = "GitHub Actions"

### Next
- [ ] **T008** — Answer the 580 questions the books leave without a key — a question bank needs answers; 411 are in traumatology · `(997a003)`
- [ ] **T009** — Settle the 114 questions the books answer in two ways — one of the two keys is wrong · `(997a003)`
- [ ] **T011** — Add the three open-ended "Dossiers" of tome II (PDF p. 1713-1717) — the site can show open questions now, the `data/src/` format can't yet · `(997a003, 91fe147)`

### Later
- [ ] **T010** — Fix themes assigned to the wrong lesson — they are guessed from keywords · start when: wrong ones get in the way of a drill · `(e4f8931)`

## ✔️ Done (latest 10)
- [x] **T013** — Add my notes to the README: old answers, missing keys, misfiled chapters, guessed themes, rights · `(chat)`
- [x] **T012** — Extract the questions of the Collèges with their corrections, 26 books · `(91fe147, dd126b0, chat)`
- [x] **T006** — Write CHANGELOG, TRAJECTORY and README, in that order · `(chat)`
- [x] **T005** — Add the relevant guides from externat-fmpm-docs: 4 PDFs copied, the rest linked · `(f4bf80a, 9987896, chat)`
- [x] **T004** — Upload the PDFs, guides and programmes, "like qe repo" · `(f4bf80a, chat)`
- [x] **T003** — "Easy", but with the recommended structure and build: data, tools, site, workflow kept apart · `(997a003, 9987896, 614ddbb, chat)`
- [x] **T002** — Build `index.html`, a question bank like `qe` · `(9987896, 614ddbb, chat)`
- [x] **T001** — Read the two main PDFs into questions — OCR was not needed, both have a text layer · `(997a003, chat)`

## ❓ Questions for me
- **T012:** the Collèges pack only exists as a file on my side. Should it also be stored in my private books repository, so it isn't lost?
- **T008:** may an AI estimate the missing answers, marked `≈ probable` as in `qe`? Or leave them blank?
- **Outdated answers:** the questions date mostly from the 1980s-1990s. Should I flag the ones today's guidelines contradict, starting with cardiology and infectious diseases?
- **Licence:** the repo is public and has no `LICENSE`. Which one for the code? The questions and PDFs belong to their authors either way.
