# Feature Specification: Train the newsletter classifier on synthetic data

**Feature Branch**: `117-synthetic-classifier-training`

**Created**: 2026-12-22

**Status**: Approved (Chris, Dec 22 2026)

**UI impact**: none

**Input**: User description: "I think I'm ready to pull the trigger on training this model fresh from synthetic data. [...] it's important to me that the training process is in the repo and is reproducible/something we can store in git and iterate on. Ideally a process we can run in a render job in a one off non-scheduled process as needed and have it push the final data file to supabase. I also want the plan to include details on how the synthetic data will be stratified to present a mix of easy and hard cases and newsletters on a wide variety of topics not just news and how you'll ensure enough edge cases get included." (Chris, Dec 22 2026.) Chris then reviewed the plan, changed it in comments and approved it the same day. Builds on spec 095, which shipped the current classifier.

## Context

When a new sender's mail looks like a newsletter to the app's fixed rules, a small model scores it, and only senders that score high enough are suggested to the reader (spec 095). That model was trained on 301 hand-labelled senders. The labelled data is private, so nobody else can rebuild the model, and adding examples means finding and labelling more real mail.

This feature replaces the training data with made-up emails written by Claude. The recipe, prompts, code and finished datasets all live in the repo, so anyone can see how the model was made, change the recipe and train it again. Real mail is used only to test the result, never to train it.

The way the app uses the model does not change. It is still a small file that runs on the project's own servers, and no AI service sees a reader's mail. The current model stays live until a new one passes the test and Chris merges the switch.

**Main risk**: a model can do well on made-up emails and still miss real newsletters. That is why real senders, not synthetic ones, decide whether a model ships.

## Decisions

### Session 2026-12-22 (Chris, on the plan)

- Q: Where does the training process live? → A: In the repo, reproducible, run as a hand-started Render job with no schedule, which saves the results to Supabase.
- Q: How many emails does each made-up sender have? → A: A mix. Some have one and the decision rests on it; others have more (FR-008).
- Q: What counts as a newsletter? → A: The definition in the next section.
- Q: What must a model achieve to ship? → A: Keep at least 95 of 100 real newsletters and screen out at least 50 of 100 other senders (FR-028).
- Q: What real mail is used for testing? → A: Chris's own Gmail, exported by hand with Google Takeout.
- Q: Where do datasets live? → A: Synthetic training and test sets are in git, because the repo should stay usable by people running the app for themselves. Real test mail is never in git. It is in private Supabase storage, and the documentation says so and gives the path.

### What counts as a newsletter

The test: **would someone subscribe for the content itself, even if nothing were for sale?**

| Gray area                                       | Label                                                                     |
| ----------------------------------------------- | ------------------------------------------------------------------------- |
| Museum, union, school or nonprofit letter       | Newsletter if it is mostly articles; not if it is mostly appeals or events |
| Brand-run magazine                              | Newsletter if most of the issue is useful without buying anything         |
| Political mail                                  | Newsletter if it is commentary; not if it is a campaign or fundraising    |
| Deals                                           | Newsletter if an editor writes it; not if it is an automated alert        |
| Digests from social networks and forums         | Not a newsletter                                                          |
| A publisher's subscription offers, account mail | Not a newsletter                                                          |

## Clarifications

### Session 2026-12-22

- Q: When a real sender has several emails, does the shipping bar judge it on all of them or on one? → A: All of them (Chris). A sender passes if any of its emails scores high enough, as in the app. The one-email result is shown beside it (FR-028).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Rebuild and test the model from the repo alone (Priority: P1)

Someone who copies the repo, with no access to Chris's accounts, trains the classifier from the committed training set and tests it on the committed synthetic test set. They change the recipe or training settings, train again and compare the two reports.

**Why this priority**: This is what Chris asked for first: a process stored in git that can be repeated and improved. Every other story uses it.

**Independent Test**: From a fresh copy of the repo with no secrets, train twice and test. Both runs give the same model and report, and nothing asks for a private file or a paid service.

**Acceptance Scenarios**:

1. **Given** a fresh copy of the repo and no secrets, **When** the train and test steps run, **Then** they produce a model file and a report on the synthetic test set.
2. **Given** the same dataset, code and settings, **When** training runs twice on the same kind of machine, **Then** the two model files are identical.
3. **Given** no access to the private test list, **When** the test step runs, **Then** it tests on the synthetic set, says the real-mail test was skipped, and marks the model as not cleared to ship.
4. **Given** someone has labelled mail of their own, **When** they follow the README, **Then** they can test the model on it without adding it to git.

---

### User Story 2 - Generate a balanced dataset with a hand-started job (Priority: P1)

Chris opens the training service in Render and starts a run. The job writes the made-up emails, checks them, replaces the bad ones, trains a model, tests it, and saves the dataset, model file and report to private Supabase storage. He pays only for runs he starts.

**Why this priority**: The dataset is the new part. Without a varied, checked dataset, the rest has nothing to work on.

**Independent Test**: Run the whole job against a stand-in for Claude that costs nothing, and check the counts of the finished dataset against the recipe. Then do one small paid trial after Chris approves it.

**Acceptance Scenarios**:

1. **Given** nobody has started the job, **When** any amount of time passes, **Then** it has not run and has spent nothing on Claude.
2. **Given** the recipe, **When** a full run finishes, **Then** the dataset matches the recipe's counts for label, topic, sender type, difficulty, edge case and emails per sender.
3. **Given** the checks removed some senders, **When** an edge case falls below its minimum, **Then** the job writes replacements, and it does not train until every minimum is met.
4. **Given** a run stops halfway, **When** Chris starts it again, **Then** it continues from the last saved step and does not pay again for finished work.
5. **Given** a run reaches its spending limit, **When** the next paid request would go over it, **Then** the job stops, saves what it has and says why.
6. **Given** a finished run, **When** Chris looks at the app, **Then** nothing has changed there.

---

### User Story 3 - Turn a Gmail export into a private test list (Priority: P1)

Chris exports his Gmail with Google Takeout and runs a small script on his own computer. It finds the senders the app's rules would flag, counts them, and shows them one at a time for him to label. The result is one short file that he uploads to a private Supabase bucket. The full export never leaves his computer.

**Why this priority**: Real senders are the only trustworthy test, and we do not yet know whether his inbox holds enough newsletters. Finding out early changes the size of the test.

**Independent Test**: Run the script on a made-up export file with known senders. Check that it picks the right ones, that labels survive stopping and restarting, and that the output holds only the chosen senders' emails.

**Acceptance Scenarios**:

1. **Given** an export file, **When** the script runs, **Then** it first reports how many senders the rules flag, using the same rules and the same text extraction as the app, and leaves out Spam and Trash.
2. **Given** the flagged senders, **When** Chris labels them, **Then** each shows its name, address, subjects and the start of its text, and he can answer newsletter, not a newsletter, or skip.
3. **Given** Chris stops partway, **When** he runs the script again, **Then** his earlier labels are kept.
4. **Given** labelling is done, **When** the script writes the test list, **Then** it splits the senders into a tuning set and a final test set and saves one file outside the repo.
5. **Given** an output path inside the repo, **When** the script would write there, **Then** it refuses.

---

### User Story 4 - Decide whether to ship, from one report (Priority: P2)

Chris reads a short report: how many real newsletters the new model kept, how many other senders it screened out, how the fixed rules do on the same senders, and where it is weak. If it passed, he merges a change to the model's version number and the app switches.

**Why this priority**: It turns a trained model into a safe release. It needs stories 1 to 3 first.

**Independent Test**: Feed the report step made-up scores just above and just below the bar. Check the verdicts, and check that the public record holds counts only.

**Acceptance Scenarios**:

1. **Given** a model that meets both parts of the bar on the final test set, **When** the report is made, **Then** it says the model can ship, with the counts and the likely range of the true rate.
2. **Given** a model that misses either part, **When** the report is made, **Then** it says so plainly and nothing changes in the app.
3. **Given** a weak edge case, topic or difficulty level, **When** Chris reads the report, **Then** he can see that group's own score.
4. **Given** a shipped model that turns out worse, **When** the version number is changed back, **Then** the app uses the earlier model again.

---

### Edge Cases

- **Chris starts a run while another is active**: the new start takes over the saved work of the unfinished run. The older one stops before its next batch, so finished work is not paid for twice.
- **The same dataset is asked for twice**: the job sees that the last run with this mode and recipe finished, and stops before it asks Claude for anything. To pay for another dataset from the same recipe, the finished run's name has to be given when starting it.
- **The blind check disagrees with the intended label**: the sender is dropped and replaced. If one edge case loses more than a fifth of its senders this way, the report flags it for Chris, because the definition or the prompt may be unclear and the hardest examples may be the ones disappearing.
- **Claude refuses, or returns a broken or cut-off email**: the email is written again a limited number of times, then its sender is replaced.
- **Replacements keep failing**: after a set number of rounds the job stops and names the groups that are short. Starting it again gives the same run another set of rounds, inside the same spending limit. It never lowers a minimum by itself.
- **A made-up sender matches a real one**: senders whose web address is a well-known site are replaced. An invented address could still belong to somebody, but no mail is ever sent to it.
- **Too few real newsletters in the export**: the sets shrink in proportion and the bar stays at 95% and 50%. Below 50 newsletters in the final test, the report cannot clear a model and Chris decides what to do.
- **A real sender does not fit the definition cleanly**: Chris can skip it, and skipped senders are counted but not used.
- **Two names on one address**: they are separate senders, as in the app (spec 050), but both go in the same set.
- **The model file or private storage cannot be reached**: the app falls back to its fixed rules, as it does today.

## Requirements *(mandatory)*

### Functional Requirements

**What lives in the repo**

- **FR-001**: The repo MUST hold everything needed to make a model: the recipe (topics, types, counts, difficulty mix, edge cases, random seed, spending limit), the prompts and label rules, and the code to generate, check, train and test, with its automated tests.
- **FR-002**: The synthetic training set and synthetic test set behind each released model MUST be committed to the repo, as readable text with one file per topic.
- **FR-003**: The repo MUST hold a record for each released model: its version, dataset fingerprint, code version, settings and scores. Results on real senders MUST appear there as counts only.
- **FR-004**: Real mail MUST NOT be committed in any form, including names, addresses, subjects, text and test fixtures. An automated check MUST block a commit whose dataset files lack the marker the generator adds to synthetic data.
- **FR-005**: The classifier's README MUST say that non-synthetic test data is not tracked in git; that the project's own is in the private Supabase bucket `classifier-test-data`, under `newsletter-sender/`; how to run every step without it; how to test on your own labelled mail; and that good scores on synthetic mail do not prove a model works on real mail.

**The synthetic mix**

- **FR-006**: A full training set MUST have 2,000 made-up senders, 1,000 newsletters and 1,000 not. Code MUST assign each sender's label, topic, type and difficulty before Claude writes anything.
- **FR-007**: The set MUST match the topic, type, difficulty and edge-case tables below. Topics MUST be balanced between newsletters and other mail so the model cannot use the topic as a clue.
- **FR-008**: Senders MUST have between 1 and 10 emails: 40% have one, 30% have 2 or 3, 20% have 4 to 6, and 10% have 7 to 10, about 6,000 emails in all. Both labels, every difficulty level and every edge case MUST get the same split, to the nearest sender.
- **FR-009**: Each sender MUST count equally in training, however many emails it has.
- **FR-010**: Length, tone, name style, address style, formatting, footer and time of year MUST vary within every group. The first version is in English only.
- **FR-011**: Every made-up sender MUST be one the app would send to the model: the app's own rules must flag it, and it must not use a newsletter platform's address (such as Substack or beehiiv), because the app suggests those without scoring them. Both labels MUST include senders flagged by each of the other rules.
- **FR-012**: The training set MUST include 50 matched pairs: two senders with the same organization, topic and writing style but opposite labels. The pairs count toward the 2,000.
- **FR-013**: A separate synthetic test set of 200 senders MUST be made with the same proportions. It MUST never be used for training or for choosing settings, and none of its senders or organizations may appear in the training set.
- **FR-014**: Real mail, and anything copied or paraphrased from it, MUST NOT appear in prompts, examples or training data. The labelled senders used for the current model MUST NOT be used for training, tuning or testing.

*Topics*: 20, each with 50 newsletters and 50 others. News and politics are 3 of the 20 (15%).

| Group          | Topics                                                                                                       |
| -------------- | ------------------------------------------------------------------------------------------------------------ |
| News           | National and world; local and civic; politics and policy                                                     |
| Work and money | Business and personal finance; technology and AI; careers and education; trade and professional              |
| Knowledge      | Science; health and fitness; climate and energy; religion, philosophy and essays                             |
| Culture        | Books and arts; music, film and TV; sports; games, hobbies and humor                                         |
| Home and life  | Food and drink; travel; style and design; home, garden and crafts; parenting and relationships               |

*Sender types*

| Newsletters                  | Senders | Not newsletters                         | Senders |
| ---------------------------- | ------- | --------------------------------------- | ------- |
| Solo writers                 | 250     | Store promotions                        | 300     |
| Publications of all sizes    | 250     | Product and company updates             | 150     |
| Expert and trade letters     | 150     | Receipts, alerts and account mail       | 150     |
| Museums, schools, nonprofits | 100     | Fundraising and membership appeals      | 150     |
| Hobby and community letters  | 100     | Event and venue marketing               | 100     |
| Brand-run magazines          | 100     | Automated job, deal and listing digests | 100     |
| Link roundups                | 50      | Discussion lists                        | 50      |

*Difficulty*, split evenly between the two labels

| Level  | Senders   | What it means                           | Example                                                           |
| ------ | --------- | --------------------------------------- | ----------------------------------------------------------------- |
| Easy   | 600 (30%) | Everything points to the right answer   | A weekly birding letter with an essay and a sign-off              |
| Medium | 800 (40%) | Signals are mixed                       | A food letter with a recipe, two sponsors and a cookbook for sale |
| Hard   | 600 (30%) | Surface clues point to the wrong answer | A store sale email called "The Weekly Letter"                     |

*Edge cases*: the 600 hard senders are 12 kinds with 50 senders each, spread across all 20 topics.

| Real newsletters that look like something else         | Other mail that looks like a newsletter            |
| ------------------------------------------------------ | -------------------------------------------------- |
| Heavy with sponsors or affiliate links                 | Store promotion that calls itself a newsletter     |
| Sent from a no-reply or bulk-mail address              | Product updates written as a digest                |
| Run by a shop or brand, but truly editorial            | Automated digest of posts, jobs or listings        |
| Very short, or only a teaser and a link                | A publisher's subscription offers and account mail |
| Plain personal note with little formatting             | Fundraising or campaign mail written as an essay   |
| Off-format issue: welcome, paywall or subscriber drive | Event calendar or member announcements             |

**Checking the made-up mail**

- **FR-015**: Claude MUST label every sender again without seeing the intended answer, and a stronger model MUST label the hard ones a second time. Senders with any disagreement MUST be replaced, and the report MUST count disagreements by kind.
- **FR-016**: Emails that are nearly the same as another MUST be removed, including across the training and test sets.
- **FR-017**: The job MUST look for words and habits that appear almost only on one side and could let the model cheat, and list them in the report.
- **FR-018**: The job MUST count every group again after removals, write replacements for any shortfall, and refuse to train until all counts are met.
- **FR-019**: A trial of 120 senders MUST come before the first full run, and Chris MUST be shown about 50 of its emails in a form he can read on his phone. The full run waits for his approval.

**The Render job**

- **FR-020**: The job MUST be its own service, defined with the project's other services, that Chris starts from the Render dashboard. It MUST NOT have a schedule of any kind, MUST NOT start because of a deploy, and MUST NOT be retried automatically after a failure. A start MUST NOT pay for a dataset that a finished run already made unless it names that run.
- **FR-021**: The job MUST be able to run as a trial, as a full run, or as retraining on an existing dataset with no Claude cost. A run started without choosing MUST fail without spending anything.
- **FR-022**: The job MUST save each finished step to private Supabase storage and continue from there after a stop. At the end it MUST save the dataset, model file and full report there, on the dev project only. It MUST NOT overwrite the files of an earlier finished run.
- **FR-023**: Each run MUST have a spending limit from the recipe, starting at $20, that counts what was spent before any restart. The report MUST give the actual cost.
- **FR-024**: The job MUST have only the secrets it needs. The Anthropic key MUST be set by hand on this service alone and never be logged, committed or saved with results.
- **FR-025**: Each dataset MUST have a fingerprint, so that the copy committed to git can be shown to match the one the job saved.

**Testing on real mail**

- **FR-026**: The export script MUST run entirely on the owner's computer, send nothing over the network, use the app's own rules and text extraction, and keep at most 10 emails per sender with only the text the model reads. It MUST NOT suggest a label.
- **FR-027**: The real test list MUST be split at random into a tuning set (planned: 40 newsletters and 60 others) for choosing the cut-off and studying mistakes, and a final test set (planned: 100 and 100). The final set MUST NOT be used to choose a cut-off or to change the recipe, and the report MUST say how many times it has been scored.
- **FR-028**: A model may ship only if, on the final test set, it keeps at least 95% of the newsletters and screens out at least 50% of the others. Synthetic results MUST NOT count toward this. The bar applies when each sender is judged on all its emails, the way the app ends up judging it; the report also shows results from one email per sender, and with the message body left out as in the app's first look at a new Gmail account.
- **FR-029**: The report MUST show the fixed rules' result on the same real senders, and separate synthetic results for each edge case, topic and difficulty level. It MUST NOT compare the new model with the current one on Chris's senders, because the current model was trained on some of them.
- **FR-030**: Real test mail MUST NOT be sent to Claude or any other AI service. Logs and the public record MUST NOT contain a real sender's name, address or text. The private report may list the tuning set's mistakes for Chris to read, but MUST give only counts for the final test set.
- **FR-031**: Lessons from the tuning set MUST go into the recipe only as general descriptions of a kind of sender, never as a real name or text.
- **FR-032**: The real test list MUST be stored only in a private bucket on the dev project that no reader or visitor can open, and Chris MUST be able to delete it at any time without affecting the app.
- **FR-033**: The project rulebook (constitution, principle VIII) says mail that is not a newsletter is never stored. This feature MUST add one narrow exception to it: a short list of the project owner's own mail, exported and labelled by the owner, may be kept privately to test the classifier. Readers' mail stays fully covered by the rule.

**Releasing**

- **FR-034**: A finished run MUST NOT change the app. The app MUST switch models only when Chris merges a change to the model's version number, and the earlier model MUST stay available so the change can be undone.
- **FR-035**: Copying a model to production MUST be a separate step that needs Chris's approval.
- **FR-036**: New models MUST work with the app's existing scoring code, and nothing a reader sees may change except which senders are suggested.

### Key Entities

- **Recipe**: the reviewed description of a dataset: counts, topics, types, difficulty, edge cases, seed and spending limit.
- **Made-up sender**: a name, address and 1 to 10 emails, with its label, topic, type, difficulty, edge case if hard, matched partner if any, and a marker that it is synthetic.
- **Dataset**: a finished training set and synthetic test set, with a version and fingerprint. In git and in private storage.
- **Real test list**: Chris's labelled senders, split into tuning and final test sets. Only in private storage.
- **Model file**: the trained model with its version and cut-off, in the format the app reads today. In private storage.
- **Report and release record**: the full report is private. The release record in git has the same results, with real senders as counts only.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The first model released from this process keeps at least 95% of the real newsletters in the final test set and screens out at least 50% of the other senders.
- **SC-002**: Someone with only a copy of the repo can train and test a model by following the README, with no secrets and no cost.
- **SC-003**: Training twice on the same dataset gives identical model files and scores.
- **SC-004**: Every released dataset has at least 50 senders in each of the 12 edge cases and exactly 100 in each of the 20 topics.
- **SC-005**: A full run costs less than $20 in Claude usage and finishes within the job's 12-hour limit.
- **SC-006**: A search of the repo's full history finds no name, address or text from the real test list.
- **SC-007**: Retraining on a saved dataset costs nothing in Claude usage.

## Assumptions

- **Cost**: the plan estimates about $12 of Claude usage for a full run and well under $1 for the trial, at Dec 22 2026 prices and a guess of 800 tokens per email. Render charges for the computing time a run uses. The trial gives real numbers.
- **Models**: the plan uses Claude Haiku 5.5 for most writing and the first blind labels, and Claude Sonnet 5.6 for the matched pairs and the second labels on hard senders. The recipe names them, so they can change.
- **Trial size**: the plan said 100 senders. 120 is the nearest size that divides evenly across the 20 topics, the sender types and the 12 edge cases.
- **Growing the set**: a full run is built up in stages of 400, 1,000 and 2,000 senders, each with the same proportions, and the report shows how scores change. If they are still climbing at 2,000, Chris decides whether to make more. The plan's first stage was 500; 400 divides evenly.
- **Cut-off**: chosen on the tuning set to keep at least 95% of its newsletters. Without a real tuning set, it is chosen on held-out parts of the synthetic training set, and the report says which was used.
- **Generation is not repeatable**: Claude will not write the same emails twice, which is why finished datasets are saved in git.
- **Getting datasets into git**: the job cannot commit to the repo. A Claude thread adds the saved files in a pull request and checks the fingerprint. The plan estimates about 20 MB of text per dataset, or 7 MB compressed.
- **One inbox**: the real test shows how the model does on Chris's mail, not every reader's. With 100 newsletters, even a score of 95 leaves the true rate somewhere around 89% to 98%.
- **Steps only Chris can do**: export his Gmail with Takeout, label the senders, upload the test list, add the Anthropic key in Render, start each paid run, and merge. Approving this spec does not approve a paid run, a production copy or a merge.
- **Out of scope**: the topic model, languages other than English, changes to the app's fixed rules or screens, collecting corrections from readers, and choosing a license for the repo.
