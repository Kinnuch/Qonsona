# Changelog

## 0.4.7 · 2026-11-28

This release provides macOS installers for Apple silicon and Intel. Windows and Linux continue to use 0.4.6.

- Fix cases where ⌘B appeared to do nothing after granting Accessibility permission. Qonsona now reads the selection in the application process, supports native text selections and browser text ranges, and retries when a web accessibility tree is starting.
- Settings shows shortcut registration, permission and the last lookup outcome. After installing, fully quit the previous copy and launch the new app from Applications. Select a word in TextEdit and press ⌘B to check it.

## 0.4.6 · 2026-11-28

- Select a word on a web page and press Ctrl+B (⌘B on macOS) to look it up in the active language. The shortcut is enabled by default and can be turned off in Settings.
- Click a word in the notebook to open its dictionary entry. Use Back in the sidebar to return to the previous view and resume where you left off.

## 0.4.5 · 2026-10-25

- Fix transparent collection transaction confirmations. Support purchases, companion redemptions and discovery confirmations use an independent opaque theme surface, border and shadow so underlying cards and text cannot show through. Keep light and dark themes readable across narrow windows and long descriptions, preserving cancellation, confirmation and transaction validation.

## 0.4.4 · 2026-10-25

- Support development now opens a dedicated plan page. The first successful support offer grants 10 support tickets for CNY0.01 once per account; CNY6 grants 10, CNY60 grants 110 including 10 extra, and CNY600 grants 1100 including 100 extra. Custom amounts range from CNY0.60 to CNY600 in CNY0.60 increments, without bonus tickets. Existing orders retain their original amounts and ticket counts.
- Add non-sharing YunGouOS WeChat Native checkout with locally generated QR codes. The server verifies plans, prices, first-support eligibility and credit using signatures, authoritative queries, unique receipts and transactions. Retired test requests cannot restore test assets. Ordinary authenticated accounts can pay without an Administrator allowlist.
- After 10 unpaid minutes, the server checks and closes the order automatically, resuming after restarts. Uncertain payment or closure retains the same order rather than claiming closure; verified payment is credited. Confirmed unpaid first-support closure restores selection, while successful use and refunds never reset redeemed eligibility.
- Fix a malicious learning-pack link path across the application boundary: escape Markdown attributes, enable renderer sandboxing, restrict navigation and external links, verify the main frame and allowlist IPC. Upgrade Electron to 43.8.1 and update dependencies with security fixes, addressing published TLS and remote-page access risks.
- Provider refunds require verified evidence; legacy administrator operations cannot manufacture payment or refund outcomes. Exceptional duplicate promotional payments retain their receipts for refund review without granting another offer or deducting tickets that were never credited.

## 0.4.3 · 2026-10-25

- Place Support development alongside learning tickets and makeup slips in Study supplies. Open its details and order area there, before Echo exchange.
- Add a Support development purchase entry when Ink is insufficient for learning tickets or makeup slips. Preserve redemption balances and login requirements; opening the entry never creates an order. Explain that support tickets do not replenish Ink or makeup slips, and retain the test notice while real payments remain unavailable.
- The public HTTPS account endpoint is now available for registration, login and ordinary collection features with the verified latest formal client. Real payments, test grants and administrator routes remain unavailable publicly.

## 0.4.2 · 2026-10-15

- Browse the collection gallery, five companion series and shop without signing in, and choose one free Acquaintance companion to keep locally across restarts. Redeeming more companions, drawing or purchasing support tickets opens a login dialog with a reason; dismissing it spends nothing.
- Sync the local starter once after account verification, without spending ink or duplicating an already owned companion. Recover uncertain results with the original request ID. Signing out or changing accounts clears private orders, draw results and stale spending confirmations. Visitor companions can offer encouragement; cloud rewards and XP still require login.
- Fix Windows in-app updates starting the installer before saving has finished. Complete learning-data saves first, then use a hidden helper outside the installation directory to wait for the old process to exit before launching the installer. Save failures, cancellation and handoff failures preserve the original window and do not launch duplicate installers.
- Check the registered old installation and file access before uninstalling it. Silent updates initiated by older versions wait within a bounded period for the registered application to exit naturally, then inspect again. If files remain busy or another same-name application copy is running, exit normally and retry; cancellation preserves the installation and learning data. Do not force-stop applications by name. PowerShell inspection does not load user profiles.
- Public registration and online collection still await ICP filing and HTTPS for kinnuch.cn. Visitor browsing, the first local companion and local learning remain available; this release does not restore the public account endpoint.

## 0.4.1 · 2026-10-14

- Require the exact latest formal GitHub Release for Qonsona registration, login and online features, checked by both client and server. Unverified or mismatched versions retain local learning with update-check and download entries; the installed version alone never authorizes online access.
- Distinguish an unreachable account service from an unavailable latest-version policy. Public version preflight sends neither passwords nor login tokens, and preflight failures do not erase existing sessions. Retain unresolved transactions and original request IDs until a fresh version check permits recovery, preventing duplicate spending or stale-state replacement.
- Add Developer and Credits to Settings → About, preserving Qonlang's original developer information, roles, names, links and artwork. Provide Chinese and English labels, keep pixel art at source dimensions, and retain existing version, update and engine information.
- Version 0.4.1 sends the account-version header; 0.4.0 clients need an update to a header-aware client. The server dynamically requires the latest formal GitHub Release, preserving existing accounts and assets and compatibility with Qonlang's basic account operations. Public registration is still unavailable pending ICP filing and HTTPS for kinnuch.cn; local learning remains available.

## 0.4.0 · 2026-10-13

- Use “Language companions” consistently and organize the catalog into Cat, Dog, Bird, Frog and Dragon series with individual companion names. Preserve identifiers, ownership counts, XP, keepsakes and draw guarantees. Biography and story fields remain blank for the author.
- Redesign the collection as a gold-framed gallery. Five-second slides show the latest additions, a daily half-price Acquaintance or Affinity and a popular Legend, with dots and arrows. Tier entries open separate illustrated selection pages; study supplies and echo exchanges have separate sections.
- Exhibit every available companion in a horizontal discovery gallery, with the current Legend under a central spotlight. The server rotates pools every seven days, exhausting all Legends before reshuffling and preventing adjacent repeats between cycles. Devices share the schedule and pity persists. Refresh expired pools automatically; stale confirmations spend nothing and committed requests recover their original pool results.
- Add a placeholder pixel home for inviting multiple collected companions, dragging or moving them by keyboard, removing them and saving the layout. Ownership and revision guards protect cross-device synchronization. Furniture and paid room skins remain unavailable. Exchange 1000 echoes for one learning ticket; previously owned decorations remain while their sale stops.
- Select a raised companion for the reserved lower-left area and move it freely. First correct objective answers provide varied language-matched and Chinese encouragement, individual XP and five book-marker keepsakes. Remind learners to rest after 45 active minutes. Optional bilingual speech does not interrupt question audio.
- Add shared accounts, daily general and designated-section tasks, cloud collection, friend invitations and global/friend rankings showing the current companion. Completing all tasks every day of a calendar month awards a monthly companion; makeup check-ins do not substitute for tasks. Transactions, idempotency and durable recovery prevent duplicate spending, late-balance replacement and stale layout overwrites.
- Replace grammatical explanations masquerading as word meanings with supplied sentence translations; explicitly ask about grammatical function when translations are unavailable. Mixed practice favors vocabulary, sentence meaning, cloze and inflection. Fix mixed shop contents, spotlight alignment in narrow windows, movement lost during home saves and malformed-response crashes.
- Keep companions at their original crop pixel size. Larger frames never upscale artwork; oversized images only shrink proportionally. Remove the dictionary test-ticket trigger from production installers. Packaged clients and production servers refuse test grants; isolated test assets are not production assets.
- Provide Windows, both macOS architectures and Linux x64 installers, adding Linux native speech-library, actual inference and package-content gates. Local learning and file-based transfers remain available.
- The public shared-account and cloud-collection endpoint is still awaiting ICP filing and HTTPS for kinnuch.cn; this release has been verified against an isolated server through an encrypted connection. Real payments, furniture sales, companion animations and hidden-variant awards are not yet available. Local learning does not depend on the public account endpoint.

## 0.3.0 · 2026-10-13

- Add a downloadable Supertonic 3 local neural voice pack for more natural reading in Japanese, English, French, Korean, Spanish, Arabic, Russian and other supported languages. After download, synthesis needs neither a network connection nor an API key, and text and recordings are not uploaded. Select male/female voices, preview them, adjust speed, monitor/cancel/retry downloads and remove the pack. Every file is checked by size and SHA-256. Model weights use OpenRAIL-M and sample code uses MIT, with sources and complete licences retained.
- Prefer neural voices for language text by default, with matching installed system voices available before the pack is downloaded. Mechanical eSpeak text voices require explicit selection; English voices are never substituted for another language. Items with text and a language prefer text synthesis. Pure IPA retains the separate phonetic engine; ordinary neural voices are not universal IPA or human demonstrations. This model does not support Scottish Gaelic, Quenya or Sindarin, which retain recordings or explicitly labelled phonetic approximations.
- Run synthesis in a hidden child process with cancellable preparation during initial loading and inference. Rapid navigation or cancellation cannot play late audio from an obsolete request. Cache repeated text within a bounded neural-audio cache. Personal and author recordings remain first choice; downloadable models are excluded from personal-data backups.

- Add default Quenya and Sindarin packs with 13,596 and 10,150 Eldamo lexical records, retaining source references, per-entry links, historical periods and Neo/reconstruction/rejection notices. Each has 24 grammar points, 48 original bilingual examples, phonics/checked-form/short-expression courses, three original readings and internal L1–L3 reviews. These are not official grades, complete Tengwar/Cirth courses or fully Chinese-translated lexicons.
- Retain the independent offline eSpeak-NG phonetic engine with explicit unsupported-IPA errors. Elvish rule voices are available in mechanical offline mode, without substituting English spelling. The separate phonetic runner and engine retain GPL-3.0 licences and documentation. Neural runtime libraries ship in Windows and both macOS architectures; Windows is locally tested, while macOS build checks validate libraries and resources rather than claiming a local listening assessment.
- Correct right alignment of Arabic home headlines, cross-word merging and same-key form selection. Reading restores recorded vowels while preserving explicit marks: في displays fī and التواصل displays at-tawāṣul. Unvocalized text can still have multiple dictionary readings; missing vowels or forms are not fabricated without evidence.
- Add reading-completion vocabulary and source-reading tasks with persistent answers, completion and history. Without aligned translation, tasks use source evidence and sequence. Excerpts and insufficient material have explicit limits rather than invented filler questions. Personal-data transfer and backups retain this progress.
- Add twelve learning companions shared across languages. A real completion plus 5, 15 or 30 minutes of active foreground study unlocks the next companion at each daily threshold. Background playback, app startup and old statistics do not retroactively earn rewards; unlocked companions persist and repeated imports do not issue duplicate rewards.
- Validate new data bundles and installers for ten built-in languages and eleven databases. Retain the immutable published 0.2.0 nine-database remote asset and historical verification/download compatibility.

## 0.2.0 · 2026-10-12

- Add daily words, sentences and grammar to the empty-query dictionary page for eight natural languages—Japanese, English, French, Korean, Spanish, Arabic, Russian and Scottish Gaelic—and imported Qonlang languages. Choose a date to revisit recommendations; the same language and date give stable results, with rotation the next day. Open entries, add words to a notebook, explore or pronounce sentences, and open grammar explanations or related lessons. Missing materials are reported separately. Qonlang candidates come only from visible content in the current local project.
- Add an expandable inflection and forms panel, organizing recorded forms by actual tense, case, gender, number and other tags, with sources and explicit empty cells where records are missing. Japanese forms are generated for supported classes using JMdict word-class tags and existing conjugation rules. Dictionary records and rule outputs are labelled separately; complete paradigms are not claimed for every word.
- Show Scottish Gaelic initial alternations with conditions, examples and sources, distinguishing recorded forms from rule outputs. Irish-style mutation tags retained from a source do not imply that those forms can be generated for Gaelic.
- Fix sidebar height, course scrolling, misaligned form rows and home-page flicker. Narrow windows can reach the final lesson and sidebar settings.
- Move long-text analysis into a worker and estimate news difficulty only from retained text, keeping dictionary clicks and module navigation responsive.
- Add JSON export and import for notebooks and personal learning data, with previews, merging and automatic backups. Full ZIP backups still include study packs and recordings. Cross-computer transfer uses files; automatic cloud sync is not provided.
- Configure daily limits, review intervals, mastery thresholds and rescheduling dates per language or list, plus relative frequencies for flashcards, meaning choices in both directions, spelling, readings, listening and example cloze. Questions target the current review word and use real data; unavailable types fall back to flashcards. Undo keeps scheduling and history consistent.
- Wait for file writes and recordings before export or window close; rapid language switching no longer reads progress before saving finishes. Paginate paper history and large notebooks while retaining all data.
- Connect graded grammar, reading, news, pronunciation and script lessons, inflection, conversation, idioms, language-specific practice and original study papers for the seven additional languages. See the multilingual progress record for actual coverage. Original study papers do not determine official exam scores or certificate levels.
- Open stories in the appropriate language reader, practice vocabulary and grammar from the text, and return to the course. The English interface retains grammar usage explanations.
- Fix grammar recognition inside dictionary phrases, duplicate translated choices, short Korean sentences, and reading/recording ownership while switching languages.
- Reduce repeated example scans, import complete large vocabulary lists, and reject incomplete papers when data is insufficient.
- Refresh Gaelic lookup indexes and apply existing Chinese translations while preserving entry and example IDs. Add multilingual content checks and Electron smoke coverage.

## 0.1.0 · 2026-10-09

The first public release. Qonsona (formerly Qonlang Study) is a desktop app for learning languages: Japanese first (JLPT N5–N1), and the languages you build in Qonlang can be imported as study packs. There are no AI features — questions, example sentences and levels are all generated from the dictionaries and the project data.

### Japanese

- **Dictionary**: all 219,000 JMdict entries, searchable by writing, kana, romaji, inflected forms (食べさせられなかった) and English or Chinese meanings; Chinese meanings translated from the English ones plus the Tomoshi open data; Tatoeba example sentences with translations; kanji with stroke-order animations, on and kun readings and Chinese meanings; Chinese–Japanese false friends, transitive–intransitive verb pairs, Japanese definitions from the Japanese Wiktionary and Chinese ones from the Chinese Wiktionary; handwriting lookup; a **Grammar** tab with all 319 grammar points from N5 to N1
- **Reading**: the home page is a vertical news feed (public headlines and leads from NHK News); the library has 22 public-domain works from Aozora Bunko, and you can paste an article, open a text file or drop one in; furigana or romaji, underlines by JLPT level, click a word to look it up, sentence-by-sentence reading aloud; every article has its vocabulary, grammar and a practice set, and you can paste your own translation for a bilingual view
- **Courses**: kana, verb and adjective forms, conversation, idioms, JLPT grammar (78 lessons from N5 to N1) and folk tales (14 stories); every lesson ends with practice and every unit with a test
- **Word lists and review**: JLPT N5–N1 word lists and 25 topic lists; spaced review with three answers (Don’t know / Vaguely / Know it), with your own daily limits for new words and reviews
- **Practice and mock tests**: kanji readings and writings, meanings, fill-in-the-blank, grammar, conjugation, sentence comprehension and listening, by JLPT level, each with an explanation; N5–N1 mock tests in timed sections like the real JLPT, scored the JLPT way when you hand them in (for reference only)
- **Video and audio**: your own video and audio files with subtitles (SRT, VTT, ASS, LRC); the current line with furigana and clickable words, repeat, loop a line, pause after each line, playback speed, hidden subtitles for listening practice

### Languages from Qonlang

- Import a Qonlang project (.laim.json) or a .qstudy.json from Qonlang's “Export study pack”: each language in the project becomes a language you can learn, together with the author's lessons, hidden items, fixed levels, default script and recordings
- Dictionary (inflection tables, etymology, morphemes, examples), reading with word-by-word glosses, alphabet / grammar document / inflection / phrase courses, word lists and review levelled by word frequency, practice (meanings, listening, inflected forms, sentences, sound changes)
- Pronunciation plays your own recording first, then the author's, and otherwise reads the IPA with a Windows system voice

### Other

- Statistics: streaks, time spent each day, words and grammar learned, practice accuracy, best mock test scores
- Backup and restore (one zip file); Chinese and English interface; system, light and dark themes; in-app updates (installed Windows versions download only what changed)
- If you used Qonlang Study: the first time Qonsona starts it copies your study data (preferences, study packs, word lists, course progress, recordings and so on); the old data folder is left as it was, and backups made before the rename can still be restored
- The macOS version is not signed; see the README for how to open it the first time. Reading aloud with system voices is only available on Windows for now; your own and the author's recordings play on macOS as usual

The detailed log of the development milestones (internal versions 0.1.0–0.7.0) is in [docs/milestones.md](docs/milestones.md) (Chinese).
