# QE3 — AI Context File
_Last synced: 2026-12-24 @ 4157419_

## 1. What This Is (Plain English)
- **In one sentence:** a website where you answer old French medical exam questions and clinical cases, see the book's answer, and find out which topics you keep missing.
- **Why it exists:** the questions were stuck in two huge PDFs with the answer printed right under each question, so you couldn't test yourself.
- **Who uses it:** public site, no account. For people training for clinical work or general practice, preparing the résidanat (the exam to become a specialist), or just staying up to date. It's medical content: a wrong answer shown as right is the worst bug here.
- **Vibe:** polished personal tool. Easy to use, keyboard on a computer, thumb on a phone, no build chain to babysit.
- **Two banks, kept apart:**
  - *Résidanat en poche* I and II: 10,899 questions, 1,648 cases, 30 modules. Open to everyone, on the home page.
  - *Collèges*: 6,807 questions from 26 textbooks. On its own page, encrypted, opened with a password or a personal link.

## 2. How To Run It
- **Setup once:** nothing to install.
- **Run dev:** `python3 -m http.server 8000`, then open <http://localhost:8000/>. Double-clicking `index.html` works too.
- **After editing a question:** `node tools/build-data.js` (Node 20+). Add `--check` to only validate.
- **Build / deploy:** push to `main`. GitHub Actions checks, rebuilds and publishes to <https://achma-learning.github.io/qe3/> (`.github/workflows/deploy.yml`). Pull requests are only checked.
- **Required env vars:** none for the site. `PACK_PASSWORD`, only to re-encrypt the Collèges file.
- **Rebuild the Collèges file** (rare; needs the textbook PDFs, cut into chapters with a `manifest.json`, which are not in this repo):

```bash
pip install pymupdf numpy scipy
python3 -I tools/extract_colleges.py path/to/books prive/colleges
python3 tools/pack_colleges.py prive/colleges prive/qe3-colleges.json.gz
PACK_PASSWORD='a long random one' node tools/lock-pack.js prive/qe3-colleges.json.gz data/colleges.pack
```

## 3. Tech Stack
- **Language + runtime:** plain JavaScript in the browser, no framework. Node 20 in CI for the build script (`deploy.yml:30`). Python 3 for the PDF import scripts; no version pinned.
- **Key libraries:** none on the site, on purpose. Import scripts only: `pymupdf`, `numpy`, `scipy` (versions not pinned; last run with 2.3, 2.5.3, 1.18.1).
- **What kind of project:** static web app, installable, works offline (`manifest.webmanifest`, `sw.js`).
- **External services:** GitHub Pages and Actions. The site calls no API and sends nothing.
- **Storage in the browser:** progress in `localStorage` `qe3:v1`; Collèges questions in IndexedDB `qe3-packs`; offline files in cache `qe3-v1`.

## 4. Code Map (The Important Files Only)
Open `index.html` first: it shows the page shell and the script order.
- `assets/store.js` — saved progress, question loading, decryption, small helpers. Everything hangs on `window.QE3` (called `X` in the files).
- `assets/viewer.js` — the question screen, shared by training and exams. Also the text of the "Demander à une IA" prompt.
- `assets/pages.js` — one function per page (`P.accueil`, `P.colleges`, `P.m`, `P.examen`…) and the series (`P.serie`).
- `assets/app.js` — address router, clicks (`data-act="name"` calls `act.name`), keyboard, Ctrl K palette, start-up. Loaded last.
- `assets/style.css` — dark by default, light with `html.light`.
- `data/src/*.txt` — **the questions.** One text file per module, the only place to fix one. Format in `data/README.md`.
- `data/baked/*.js` — generated from `data/src/`. Never edit by hand.
- `data/colleges.pack` — the encrypted Collèges questions (11 MB).
- `data/url_source_data.txt` — where to find books for future question banks.
- `tools/build-data.js` + `tools/parse.js` — text files to baked scripts, with the checks CI relies on.
- `tools/themes.txt` — keywords that gave each question its theme, and the link from themes to the official programme.
- `tools/extract_books.py`, `tools/make_src.py` — the one-off import of the two books. See the landmine in §6.
- `sw.js` — offline support: network first, cache as fallback. PDFs and the pack are never cached.

## 5. Rules For Editing This Code
- **No dependencies, no bundler, no ES modules on the site.** Classic scripts only, so it still opens from a double-clicked file. For the same reason, questions load through `<script>` tags, not `fetch` (`assets/store.js:28`).
- **Never put a readable Collèges question in the repo.** The books are © Elsevier Masson and this repo is public. The readable version stays in `prive/`, which git ignores.
- **Never commit the password**, nor a link containing `?cle=` with the real value. That includes commit messages and PR text.
- **Never change a question id** (`2-379-1`) or a module slug. They are the keys of everyone's saved progress.
- **Don't invent answers.** 580 questions have no printed answer. The owner decided they stay blank: no AI estimates.
- **Escape everything from the data** with `X.esc()` before it goes into HTML.
- **Keep the `qe3:` and `qe3-` prefixes** for storage and caches. The sister site `qe` lives on the same `github.io` address.
- **Site text in French, docs in English.** Plain words in both.
- **A new file the site needs offline** goes in `SHELL` (`sw.js:4`). A new top-level file or a new file in `data/` must also be added to the "Stage site" step of `deploy.yml`, or it won't be published.
- **Check before you push:** `node tools/build-data.js --check` and `node --check` on each script. That is all CI does. There are no browser tests in the repo, so open the site and click through what you changed.

## 6. Fragile Bits & Landmines
- **`tools/make_src.py` overwrites every file in `data/src/`.** It was a one-off import. Running it again erases every hand-made fix.
- **`tools/extract_books.py` has page ranges and font sizes hard-coded** for these two exact PDFs. It won't work on another book.
- **Infectious diseases are rebuilt from three places on purpose.** The books file 82 pages of them under "Oncologie" and the end of "Hématologie" (`tools/make_src.py:91`).
- **The Collèges books join the module list after `pages.js` has loaded.** `CLINIC` (`assets/pages.js:9`) is computed before that, so it only holds the site's own modules. Changing the script order or the start-up line (`assets/app.js:95`) can mix the two banks on the home page.
- **Collèges slugs end in a year** (`cardiologie-2022`). The code uses that ending to ask for the password and to highlight the right menu entry (`assets/pages.js:90`, `assets/app.js:16`).
- **`e.code` for the digit keys looks odd but is needed.** On a French AZERTY keyboard, `1`–`5` need Shift, so `e.key` would give `&é"'(` (`assets/app.js:75`).
- **The 2-second timeout when opening IndexedDB** keeps the site from hanging when a browser blocks storage (`assets/store.js:49`).
- **600,000 key-derivation rounds appear in two files** that must match: `tools/lock-pack.js:15` and `assets/store.js:60`.
- **Each new `colleges.pack` adds 11 MB to the git history for good.** Batch the fixes before re-encrypting.
- **If the password is lost, it can't be recovered.** Re-encrypt from the readable pack, which only the owner has.
- **CI pushes a "Rebuild data" commit to `main`** when `data/baked/` was not rebuilt before the merge. Pull before you start.
- **Skip on cleanup passes:** `.nojekyll`, the committed `data/baked/` (it makes the ZIP download work), and the inline theme script in `index.html` (it avoids a white flash).

## 7. Current State
- **Last shipped (2026-12-24):** the first version, online; then the Collèges page and its personal link.
- **Working on now:** nothing in progress.
- **Next up:** see [`TRAJECTORY.md`](./TRAJECTORY.md).
- **Known limits:** many answers are thirty years old, 114 questions have two different answers in the books, and themes are guessed from keywords. The full list is under "Broken" in [`CHANGELOG.md`](./CHANGELOG.md).

## 8. Update Protocol (Verbatim)
> **For the AI Assistant:** When asked to "Update CONTEXT.md":
> 1. Re-run Phase 0 — check for new or changed `CLAUDE.md` / `AGENTS.md` / `GEMINI.md` / `.github/` files, merge what's new, and re-run Phase 3 so each of them still points to `CONTEXT.md`.
> 2. Re-scan the tree, manifests, and `.github/workflows/` for drift.
> 3. Read our recent conversation for new decisions, fragile bits discovered, or shifted goals.
> 4. Refresh the `_Last synced_` line with today's date and current commit SHA.
> 5. Rewrite — do not append. One clean source of truth. Preserve still-true content, revise the rest.
> 6. Keep §1 and §2 in plain English. Keep the file under ~200 lines.
