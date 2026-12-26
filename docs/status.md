## Account-only farm access · 14 December 2026

The farm dashboard requires sign-in in English and Bangla. The API no longer offers demo sessions or accepts existing anonymous demo tokens. No database cleanup is needed. Public plans and marketplace browsing remain available. Update both the frontend and API to apply this change on a hosted site.

Local checks passed for the production build, 517 API tests and 115 web unit tests. Chromium passed 78 of 79 tests on the full run. The remaining journey expected a demo-only link. After updating that assertion, all nine sign-in and journey checks passed. Browser tests use an isolated database, local model bundles and a test outbox. Use tests.browser_api:app on loopback only for browser tests. The normal app.main:app has no farm fixture endpoint.

## District weather and public subscriptions · 14 December 2026

The dashboard uses a consented farm location first. For a registered farmer without a pin, it can request a district estimate from GET /api/v1/weather/plots/{plot_id}/district. The service checks ownership and sends only a public district point to the weather providers. The 64 district points in app/district_points.json use the same IDs and licensed snapshot as the Bangladesh selector. Unsupported districts still require a pin. Provider errors offer retry. The estimate never changes the farm, generates alerts or writes plot readiness history. Demo farms retain their sample label.

Visitors can open /en/plans or /bn/plans from sign-in, and signed-in users can also open the comparison from navigation or Settings. Add ?for=customer to share the buyer comparison. GET /api/v1/subscription/plans exposes only role-specific plan information and the payment preview flag. Trial activation and preference changes still require signed-in confirmation. Current features stay free. Farmer and customer previews show a ৳0 trial, ৳49/month Standard and ৳99/month Premium. The payment logos are illustrative. No merchant verification is claimed.

Verification covered 514 API tests, 115 unit tests and 77 Chromium tests. The production build and type check passed. ESLint reported eight warnings and zero errors. The API suite reported four warnings.

## Combined farmer experience · 13 December 2026

The local working tree builds on the [buyer and chat evidence](competition/decision-evidence.md), [harvest and screening work](competition/harvest-and-screening.md) and free Farmer Pro report at commit `312a3e5`. Existing home, navigation, account styles and sign-up flow remain in place. The directory and detail views now include the area hierarchy and all-farm acreage. The plot popup precedes normal navigation. Settings and History include rain preferences. The sign-in form opens a password recovery dialog.

Farmers reach the plan comparison through Settings → Farmer Pro · Free → Manage subscription. Customers use Marketplace → Account. The free cash summary keeps its own opt-in. Neither the one-time trial nor the paid preference changes that membership or marketplace checkout.

See [implementation, configuration and verification](five-features.md). The new schema is additive. Delivery defaults off, and local outbox tests do not verify live SMS or email. Ward entry is manual. No online payment, remote deployment or production database migration was performed.

The combined build passed 512 API tests, 115 web unit tests and 76 Chromium tests, plus the production build and TypeScript checks. ESLint reported eight warnings and zero errors. The API suite had four warnings. SQLite migration checks passed on a fresh database and an older schema fixture with a saved membership. Previous entries below describe earlier versions.

## Free Farmer Pro membership · 13 December 2026

The [pilot and evidence plan](competition/business-impact-plan.md) covers participation, cash reporting and the funding hypothesis. This review branch includes one farmer Settings link and a new page at `/en/settings/subscription` and `/bn/settings/subscription`. Existing features remain free. There is no checkout, payment integration, expiry or automatic upgrade.

- Deploy the API before the web build. Authenticated farmers use GET and PUT on `/api/v1/farmer-pro`. A free membership uses an existing account-owned record, requiring no database migration or new environment variables. Leaving deletes just that membership. The ledger is unchanged.
- To check the release, open a demo farm, select Settings → Farmer Pro → Join for free, add a ledger item, return to the report and reload. Leave and verify the original entry is still in Farm records. The demo requires demo login to be enabled. Demo sessions expire independently of membership.
- Local checks passed for 498 API tests (four warnings), 113 web tests, the production build, type checking and 71 Chromium tests. Web lint retained eight existing warnings with no errors. The new component and browser test passed targeted lint. Automated checks used isolated accounts and local crop bundles.
- Browser coverage includes a 360-pixel Bangla viewport in Asia/Dhaka and an English desktop viewport in America/Los_Angeles. These simulated time zones do not verify international network availability. The report uses BDT and Bangladesh dates everywhere. New personal accounts still need a supported national ID. No paid demand, revenue, production rollout or overseas field trial is claimed.

## Harvest and screening follow-up · 13 December 2026

See [worked examples, evaluation results and release checks](competition/harvest-and-screening.md). The same review branch includes both rounds of API work. The web changes in this round are browser tests only. No deployment or production data changes were made.

- Farmer Chat connects a saved AgroRescue plan with the same plot's weather, photo and Field Watch status in English, Bengali and selected Banglish phrases. It calculates the hypothetical margin, required later price and loss ceiling from declared inputs. The calculation cannot predict market changes or crop damage.
- Cloud screening checks image quality before upload and rejects unusable second photos without replacing the first. An unrelated photo cannot inherit a speculative crop or provider advice. Local weights were exercised on 752 archived images. The separate potato stress sample received zero named results out of 300, including 100 from supported categories. External performance remains unestablished.
- Chat preserves recorded market rows, checks selected measurements against cited text and labels the forecast provider. These checks cover explicit numeric formats and cannot detect every unsupported statement. Weather calls for independent locations can proceed concurrently. Field Watch separates worker delay, provider trouble and stale imagery.
- The local production web build, type checking, all 113 web tests and all 69 Chromium tests passed. The browser suite passed twice using the pinned local crop bundles. Five obsolete browser checks now exercise the corresponding current workflow, including no submission with an unavailable model and automatic detection for unsaved previews. Three screening flows that previously failed now run with the local models installed. Whole-project web lint retained eight existing warnings and no errors. Changed browser files passed ESLint.
- Local decision benchmark rerun passed 48/48 requests. The pilot tool passed three tests. The independent concurrency script verified all users in 1, 5 and 20 user runs. The local database and media recovery exercise used synthetic records. Docker was unavailable on this host. No hosted capacity, production restore, real satellite capture, live provider accuracy, independent field study or partner commitment is claimed.

The final full API run passed 494 tests with four warnings, including the synthetic restoration drill, reference checks, concurrent weather requests and harvest calculations. The earlier browser failures below describe the first round with missing weights. The release checks above supersede that result.

## Farmer decisions · 13 December 2026

Prepared against deployment revision `8c27395`. The changes are limited to the API, test files, offline evaluation scripts and documentation. The frontend source, public assets, deployed services and production data remain unchanged. The existing English site accepted a normal sign-in and sign-out. The live check covered access only. All new decision tests used synthetic records on a local build.

See [the initial plan](competition/backend-improvement-plan.md) and [reproduction steps and pilot protocol](competition/decision-evidence.md). The chat, comparison service and AgroRescue share settlement arithmetic. For the two audited prompts the example leaves ৳3,900 with A and ৳3,700 with B. Saved, simulated and unavailable rain evidence are handled separately. Only the most recent eight open tasks can appear in a chat summary. Superseded rain tasks are archived. No schema migration or new setting is required.

### Verification

- The full API run passed 465 tests with four warnings. After extending shared-loss handling and adding seven cases, the focused chat and buyer run passed 80 tests, including overlapping checks. All three offline pilot tests passed.
- The in-process benchmark passed 48 of 48 requests across 12 distinct synthetic cases on four demo accounts. One local run measured p50 of 51.46 ms and p95 of 79.26 ms. These measurements exclude network transit, hosted cold starts and external inference. They do not establish model accuracy, adoption, revenue or scale.
- Web unit tests passed 113 of 113. Production build and type checking passed. Lint reported eight pre-existing warnings and zero errors. The new browser file also passed lint independently.
- The last full Chromium run passed 59 of 68. A preceding run passed 60 of 68. The focused rerun passed all 13 checks for both new bilingual cases, farmer chat, rescue and the two intermittent doctor cases at lines 243 and 280 of doctor.spec.ts. The latest full run timed out at line 243.
- Eight failures reproduced using the original API at `8c27395` with the same unchanged frontend. Doctor copilot lines 6 and 62 cover a local leaf upload and photo-check text. Doctor farmer line 26 expects a screening plot selector. Doctor lines 61 and 156 cover plot switching and the unavailable model. Journey line 2 waits for the screening button. Flood line 22 expects different unavailable-forecast wording. Irrigation line 5 expects no numeric field. The test environment has no local model weights or cloud credentials. Reconcile these expectations with the current product and repeat with configured screening before declaring a fully passing release.

The deployment owner must merge the change and redeploy the API. Repeat the two prompts and the forecast check against that revision before reporting live results. Keep the separate sign-in startup patch under independent review. This branch does not include that frontend change.

## Proposed cloud persistence patch · December 2026

External PostgreSQL and private Supabase Storage replace disposable hosted data. Local storage remains supported. Live deployment, full API/UI/build/E2E tests, migration of existing files and free hosting capacity are not verified. Field Watch requires a separate running worker. Storage deletion failures after database commits require operator cleanup.

## Sign-in, signup, and profile editing · 5 December 2026

Signup allows users to skip the profile photo. Account owners can edit their name, age, gender, address and national ID and add, replace or remove their photo from My account. Profile images are re-encoded without metadata and stored with the existing encrypted signup data. The profile endpoint never returns the national ID value. Sign-in contact and password remain account credentials, with account role managed separately.

Sign-in and signup accept an email or a Bangladesh mobile number in one field. Signup uses Farmer and Customer radio choices and checks password confirmation while typing.

## Showcase workspace appearance · 5 December 2026

The workspace matches the AgroSphere Project Showcase recording. It uses the navy sidebar, landscape dashboard, weather card, and mobile navigation from the recorded build. Irrigation is available from the dashboard and Farm Records. Field Watch remains available on plot detail pages.

## Field Watch satellite monitoring · 4 December 2026

The worker uses the public Earth Search Sentinel‑2 Collection 1 Level‑2A archive. Natural color and NDVI come from the same catalog item. The worker clips imagery to a stable 10 m plot grid, masks cloud and shadow classes, and compares the median change on pixels usable on both dates. Reports retain the most recent clear capture date when a week has no usable image. Monitoring is opt-in and a boundary edit starts a new comparison series. Imagery and reports are stored privately with the plot.

Default thresholds are nine usable interior pixels, 70% usable coverage and a 0.10 NDVI drop. Comparisons use captures two to 21 days apart. Small and narrow plots may have insufficient coverage. The decline threshold is a provisional scouting rule and has yet to be field-validated. Local cloud conditions and provider availability determine how often a clear capture arrives. Weekly reports reflect the usable imagery available at the time they are generated. [Earth Search Sentinel‑2 Collection 1](https://github.com/Element84/earth-search/blob/main/docs/collections/sentinel-2-l2a.md)

## FAO‑56 irrigation planner · 4 December 2026

The irrigation tab automatically shows today's net liters and a seven-day outlook for a selected tomato or potato plot in English and Bangla. The API uses the saved area, crop, growth stage and consented location, then fetches daily ET₀ and precipitation in Bangladesh time from Open-Meteo. A missing location or incomplete forecast returns a status that explains the next step.

The planner checks again every ten minutes while visible and offers an immediate refresh. It shows when the forecast was fetched and how many liters the rain estimate offsets. For today, a recent modeled rain interval can reduce the estimate before the daily forecast catches up. The calculation uses the larger reported amount to avoid double counting and ignores intervals older than one hour or crossing midnight. Local rainfall can differ from the model.

Daily demand is ET₀ multiplied by the FAO‑56 Table 12 crop coefficient, less up to 70% of forecast rain for that day. The 70% is a planning assumption. The outlook holds the saved stage constant and uses a midpoint coefficient for vegetative development. One millimeter over one square meter equals one liter. The forecast estimates net water at the roots without accounting for prior water, soil storage, or pump losses. [Open-Meteo forecast](https://open-meteo.com/en/docs) · [FAO‑56 crop coefficients](https://www.fao.org/4/X0490E/x0490e0b.htm)

The POST calculation also remains available to clients with measured field or station data. It supports daily replacement and measured root-zone refill with application efficiency and optional pump flow. [FAO‑56 root-zone water balance](https://www.fao.org/4/X0490E/x0490e0e.htm)

## Automatic crop identification in AgroDoctor · 4 December 2026

With the online vision service configured, the upload screen identifies the crop and visible part of the plant from the photo. The selected plot is used to check where the report can be saved. Other crops and unclear identities can be reviewed as previews. Local research models still use the crop recorded on a potato or tomato plot. Produce screening reports visible damage or decay and needs more evidence to name a pathogen.

When the local leaf model has a strong conflicting potato or tomato match, the automatic screening asks for a wider photo and leaves the crop unresolved. Reference photos exercise the screening path, while field accuracy still requires independent validation.

## District scouting from the Community map · 4 December 2026

Selecting a district shows the crop, the 28-day reporting period, and either a public count band or an explanation of the reporting threshold. The Farmer Chat shortcut prepares an editable district and crop question about field checks and photos. It opens district guidance without attaching the selected plot, a saved case, or any other farmer's screening.

Browser verification covered a district with a report band, a district without public reports, and the editable AI handoff on a phone-sized viewport. A live Cumilla potato question returned a reply linked to the BAMIS crop disease guide. Community counts describe shared observations.

Map sizing and district colors apply only to the map itself. The chat button keeps a compact icon and a readable label.

## Farm Records audit · 4 December 2026

Calendar reminders saved from an advisory are recognized across Bangla and English. Cash entries and storage events show the newest recorded dates first. An empty storage batch can still be inspected, and the event form explains when withdrawals and loss entries are unavailable.

The Community map picker uses the same eligibility rules as sharing, including the 28-day Bangladesh date window. The map still publishes district bands only after three eligible farmers contribute. The offline notebook includes the alerts available at save time and asks before replacing the one encrypted plot copy on this device. That copy is a dated, read-only snapshot.

## Price estimate without a saved quote · 4 December 2026

The prices page links directly to the Department of Agricultural Marketing's daily report and shows the source link on imported rows when available. If there is no saved quote for the selected crop and price type, farmers can enter a price and estimate receipts after losses and costs. The estimate stays in the page and is labeled as farmer-entered. Today's official figures still need to be checked on the DAM report for the chosen market and price type.

## Farm pages · 4 December 2026

Select a farm card to open that farm’s location and crop plots. Farmers can edit the location, create plots, and update each plot’s name, area, and crop stage. Shortcuts select the chosen plot before opening weather, crop checks, or farm records. Live weather still needs a saved location and permission to use it.

## Weather display feedback · 4 December 2026

A complete dry forecast shows a clear no-rain message. The 24-, 48-, and 72-hour buttons highlight the selected window and show a loading message while it updates. The plot’s readiness threshold and forecast dates appear in the details. An info icon beside the update time links to the live weather source and licence.

## Dashboard weather and workspace navigation · 4 December 2026

The locale layout keeps the signed-in session and query cache active when moving between sections. The content uses a short opacity transition when motion is enabled. Weather now appears on Home and the former Rain route leads to the dashboard card.

Saving a new plot selects it and opens the card. With consented coordinates, the card loads current conditions, estimated rainfall for the previous 24 hours and seven days, and the forecast with practical preparations. Farm locations are managed in Farms and plots. The card returns an unavailable state if the configured source fails. Past totals need complete hourly coverage and represent area-level estimates.

The Open-Meteo request returned the weather fields for a public Sylhet location. Browser checks displayed that live result on desktop English and mobile Bangla, and verified plot creation, forecast retry, plot switching and navigation with reduced motion.

## Farmer navigation · 4 December 2026

The desktop sidebar and mobile More menu omit the Data and models entry. The demo home links to the evidence page through View sources. The production build, 91 frontend unit tests, and a browser check of both menus and source links passed.

## Centered signup dialog · 4 December 2026

Signup opens in a centered dialog with an image-free backdrop. The form scrolls on short screens and supports Escape and a close button. The gender selector offers a localized choice to withhold a response. The API stores that choice within the existing signup identity schema.

The production build, six account and photo API tests, 91 frontend unit tests, and four targeted browser tests passed. The local preview verified the centered dialog in desktop English and mobile Bangla.

## AgroDoctor short- and long-term advice · 2 December 2026

AgroDoctor removed the model footer from cloud results and opens the Treatment tab for supported findings. Treatment and saved-case Farmer Chat now share bilingual plans with immediate field actions and longer-term prevention. Reviewed entries from the DAE register provide crop- and disease-specific blight examples with label checks. Uncertain screenings receive field checks, and harvested produce receives handling guidance.

The production build, 73 focused backend tests, 91 web unit tests and 18 targeted browser tests passed. A separate local-model browser run used a labeled potato late blight photo to verify the advisory and registration link. An inconclusive photo showed follow-up steps. These checks cover the screening workflow and advisory display.

## Password signup and persistent appearance · 2 December 2026

The signup form now creates an account directly with an email address or Bangladesh mobile number and a password. It validates the profile fields and encrypts identity details and the signup photo. New contacts are recorded as unverified. Existing verification API clients can still use a configured provider. The local preview starts with email and SMS delivery disabled.

The theme toggle stores the selected appearance in the browser. AgroDoctor, rain, marketplace and account access use it after navigation, language changes and reloads. Account theme settings remain the baseline where the browser has no saved choice.

The production build, 30 focused API tests, 91 frontend unit tests and seven final targeted browser cases passed. A separate live browser test used synthetic signup information to check direct account creation, photo access and password sign-in with zero OTP requests.

## Landscape dashboard and local verified signup · 2 December 2026

The farmer dashboard and account pages now share an original Bangladesh panorama, a larger headline and olive and lime controls. Crop photos, rain, prices and records are visible at desktop width and on a 360-pixel Bangla phone. The production review also checked that Sign in and Explore a demo farm were both visible on that phone.

Local signup was unavailable because the running API had no configured sender. The opt-in localhost inbox now delivers expiring, one-time codes for synthetic .test addresses. An isolated browser run rejected a wrong code, registered with the correct one, confirmed that the challenge could no longer be opened, displayed the stored profile photo and signed the account in again with its password. The shared-site signup flow uses configured email or SMS delivery. [Local test inbox and real email setup](email-setup.md)

The production build, 403 API tests, 91 web unit tests and 58 browser tests passed. The production localhost preview is running on port 3000 with the test inbox active.

## Quick actions, fresh-clone AI, and verified signup · 2 December 2026

The desktop and mobile farmer home put crop photos first, with rain, prices and records immediately below. The visual review covered a 1440-pixel English screen and a 360-pixel Bangla screen. Both fit the four actions in the first viewport without horizontal scrolling. The profile avatar is at the bottom of the desktop rail and in the phone's More menu. The image remains encrypted in the database and requires authentication as its owner.

Signup collects one address and reports invalid fields before proceeding. A one-time email or SMS code is required before account creation. Password login and demo access remain available when verification delivery is unconfigured. Browser and API tests exercised verified signup, wrong-code handling, and profile photo access using simulated delivery and isolated data. [Email sender setup](email-setup.md)

A clean source checkout with no cloud key installed the pinned CPU models and screened one potato and one tomato early-blight photo. Farmer Chat returned a source-backed answer from bundled guidance in the same setup. Cloud vision and generated chat replies require server-side Groq configuration. [AI setup on a new checkout](ai-setup.md)

The production web build passed, along with 402 API tests, 91 frontend unit tests and 58 browser tests. Docker configuration was checked without running a container. The local preview uses the existing demo database.

## Farmer workspace redesign · 2 December 2026

The farmer home now starts with a crop photo and presents rain, prices and records as plain-language actions. The phone dock and desktop rail share the same five main destinations. Bangla is the entry language at the root, and English remains available from the header. Rainfall appears before optional farm-location setup. Crop screening groups optional symptoms and research settings below the photo controls. Demo signup, plot setup, actions, history and market comparison use the refreshed layout.

Market quotes now follow the selected plot crop and convert the entered loss percentage into a fraction before calculation. The comparison retains its own input snapshot and asks for another calculation after edits. Plot names and records supplied by an API are shown in their original language.

The production build, 400 API tests, 91 web unit tests and 39 targeted browser tests passed. The Bangla phone price view showed quote amounts and sources without horizontal scrolling. Usability with working farmers and Bangla phrasing still need field review.

## AgroDoctor treatment guidance · 27 November 2026

The Follow-up Copilot and Farmer Chat now share a reviewed treatment lookup. Two examples from the Bangladesh DAE register cover supported tomato blight and potato late blight matches. Each shows the registration identifier and links for current label verification. Uncertain, viral and harvested cases get guidance appropriate to those findings. Current product labels and crop suitability still require local verification. [AgroDoctor treatment workflow](agrodoctor-multicrop.md#treatment-guidance)

## AgroDoctor Follow-up Copilot · 27 November 2026

The screening result now includes a bilingual follow-up panel. Farmers can compare two labelled photo views on compatible vision cases, record dated changes they observed, and schedule an in-app recheck on the original plot. Reopening a case restores check-ins and reminders. Farmer Chat receives recent check-ins as farmer-reported observations when asked about that saved case. Motion follows the device's reduced-motion setting.

Two-photo review uses Groq vision when available and supports one additional view per case. Two views do not establish change over time. Case reminders appear in Farm tools, and case deletion removes check-ins and the linked reminder. [AgroDoctor follow-up workflow](agrodoctor-multicrop.md#follow-up-copilot)

## Admin console · 27 November 2026

The signup and sign-in page opens a separate administrator login. Authenticated administrators can review users, seller verification, marketplace listings, reports, orders, auctions, audit events and policies. The dashboard displays aggregate farm activity and the configured state of AgroDoctor and Farmer Chat. Private farm and signup content retains its existing access controls, and activity counts include demo records. [Admin account setup](marketplace.md#roles-and-authentication)

## Farmer Chat scope and Bangladesh guidance · 27 November 2026

Farmer Chat handles greetings and clear off-topic requests locally in English and Bangla, and keeps farming context across those turns. The guidance library grew from 12 to 34 bilingual passages on crop scouting, crop seasons, storage, soil testing, irrigation, coastal salinity and haor flooding. Live weather answers require a fresh forecast for the selected plot. Flood and cyclone requests link to the official warning services when a local warning has not been verified.

Checked source matching and model fallback with sample questions. A live Groq session returned publisher-linked advice for Aman rice leaf blight, maize fall armyworm and Boro planning in the Sunamganj haor. Field validation and crop-specific advice beyond the available evidence still require local extension review. [Farmer Chat retrieval and verification](farmer-chat-rag.md)

## AgroDoctor leaf adaptation and produce preview · 27 November 2026

The leaf head now uses development photos from the Pakistan PLD and one TOM2024 region as well as the previous cohorts. On the 330-photo PLD author test fold it returned 306 correct and 11 incorrect named decisions, compared with 109 correct and 101 incorrect for v2. On the 85-photo TOM2024 reserved region it returned 19 correct and zero incorrect named results. All 44 tomato late blight examples stayed uncertain under the development cutoffs. The separate produce head matched 500 of 613 known held-out labels and abstained on all 76 leaf challenge photos.

Both models are available in the local research preview. Tomato and potato produce uploads were verified in the browser, and API checks exercised both models and out-of-scope inputs without saving cases. Region and archive folds provide benchmark evidence. Independent Bangladesh farm validation still requires reviewed labels and traceable farm groups. [Methods and results](agrodoctor-leaf-and-produce-followup.md)

## AgroDoctor public-data training and research preview · 27 November 2026

The private Kaggle Tesla T4 run finished 10 epochs and selected epoch 8. The export was verified and loaded into AgroDoctor's local research preview for tomato and potato leaves. Browser uploads returned possible early blight for a reserved tomato photo and possible late blight for a controlled potato photo. The preview abstained on the same potato photo when tomato was selected and saved no observations.

The candidate matched 427 of 452 controlled test labels and 245 of 851 reserved public tomato labels after abstention, compared with 423 and 79 for v1. Late blight agreement on the reserved tomato set declined from 44 to 16 of 76, and the earlier exploratory potato subset still had no correct named decisions. The model stays in research preview. [Training and evaluation](agrodoctor-public-trial.md)

## AgroDoctor v2 field data preparation · 27 November 2026

The intake workflow uses reviewed tomato and potato leaf close-ups with coded farm and plant IDs. It checks farm assignments, permissions, label provenance, corrupted images, duplicates and potential near-duplicates, and exports metadata-stripped images. The Kaggle development bundle contains training and validation only. Test farms stay offline. A synthetic rehearsal exercised export, packaging, the notebook's validation cell, one CPU epoch and separate evaluation.

Public archives remain research leads. Two Bangladesh tomato archives lacked farm-to-file and reviewer mappings, and direct checks confirmed identical potato photos under different labels in the Tanzania and PLDD-UP sources. The TOM2024 catalog join identifies 428 originals for a possible healthy-or-late-blight tomato study across three Burkina Faso regions. Reviewed photos with stable IDs from separate farms are still needed for the next Kaggle training run and Bangladesh field evaluation. [Capture guide](agrodoctor-field-capture-v2.md) · [Source audit and data request](../data/agrodoctor/field-v2-source-audit.md)

## AgroDoctor external photo evaluation · 27 November 2026

The Kaggle GPU run completed all 12 epochs and selected epoch 9. CPU replay reproduced the 95.6% raw PlantVillage test accuracy across 452 controlled photos. On a separate exploratory set from Bangladesh archives, the candidate matched 0 of 446 deposited labels before and after the saved uncertainty policy. The existing local PlantVillage classifier also matched 0 of 446 after its decision policy. The field archives have source-dependent image processing, uncertain plant grouping and no independent per-image label review. The checkpoint remains a research baseline. [Evaluation and evidence](agrodoctor-field-evaluation-2026-11-27.md)

## AgroDoctor Kaggle training kit · 26 November 2026

The private Kaggle input for the tomato and potato leaf baseline contains 3,733 original PlantVillage photos across nine labels and 2,286 official leaf groups. The original test fold was preserved, validation was drawn from the training fold, and 27 near-duplicate candidates were excluded. The trainer records per-class results, uncertainty thresholds, and reproducible CPU inference artifacts. Dataset preparation and a synthetic training and export workflow passed locally. Real training begins with the user's Kaggle run.

The held-out PlantVillage test measures controlled-image performance. Potato healthy has six validation leaves and eight test leaves. The candidate Bangladesh archives are documented separately and were excluded from the training bundle. Potato leafroll, produce screening, and independent field validation remain later work. [Kaggle quickstart](agrodoctor-kaggle-quickstart.md)

## Public demo on Vercel · 25 November 2026

The hosted demo configuration requires PostgreSQL and creates private sample farms. Production can enable password registration and sign-in alongside the sample farm flow with a private account encryption key. Email and SMS contacts remain unverified. Account identity details and signup photos are encrypted in PostgreSQL. Other uploaded images use temporary storage on the function runtime. Delivery uses a standalone FastAPI project and the existing Next.js project.

The hosted account gate passed 43 API regression checks and 91 web unit tests. The hosted-mode Next.js production build completed successfully.

The workspace header exposes Sign out beside Notifications on desktop and mobile. Browser regression checks cover the English desktop and Bangla mobile layouts, session clearing, and the return to account access.

## Farmer Chat searches published guidance · 25 November 2026

Farmer Chat searches 12 bilingual guidance passages for crop scouting, storage, field drainage, soil moisture and regional crop calendars. It filters by crop, district or stage where applicable and can use a local multilingual E5 encoder to rerank matches. Groq receives the relevant passages alongside the existing farm evidence. Answers link to the passages cited by the model. If the answer is unavailable or fails citation checks, the chat can show the relevant published passage directly.

Live Groq returned linked guidance for tomato early blight and Septoria symptoms, potato late blight symptoms in Bangla, and sorting damaged potatoes. A real API request retained both tomato references when the conversation was reopened. A 390-pixel browser check showed the published passage and source link with Groq disabled, including after reload. The bundled library covers selected questions. Regional calendars are seasonal references and the chat's symptom comparisons require field confirmation. [Setup and verification](farmer-chat-rag.md)

The production build, 342 API tests, and 91 web unit tests passed. All Farmer Chat browser tests passed. The full browser suite passed 49 of 50 tests, with the existing private marketplace photo-gallery fixture failing at its loading-state assertion.

## FloodCrop forecast motion · 25 November 2026

The forecast-window selector now slides between 24, 48 and 72 hours. Valid outlooks show a decorative field scene, with a short rain animation when the selected window contains precipitation. Simulation and freshness labels appear next to the outlook. Reduced-motion users see still illustrations and an immediate selector change.

Verified rainy, dry, expired and unavailable states, reduced motion, and the Bangla layout at 390 pixels. The build and 326 API tests, 91 web unit tests, and 49 of 50 Playwright tests passed. The existing marketplace gallery fixture remains the only browser failure.

## Account and feature motion · 25 November 2026

The sign-in headline slides into view one phrase at a time in English and Bangla. Reduced-motion settings show both phrases immediately. The desktop English and 375-pixel Bangla browser check, the production build, 91 web unit tests, and 14 authentication API tests passed.

Sign-in and sign-up have a one-time farm photo reveal, a sliding mode indicator, a short form reveal and a pending indicator during submission. AgroDoctor's preview shows a scan effect while the assessment request runs. FloodCrop animates the loaded rainfall total and chart. KrishiMarket and AgroRescue reveal completed comparisons, and Farm tools reveal the selected panel. Visible data, labels and loading states remain available with reduced motion.

The account background is an illustration generated with ImageGen and bundled as `apps/web/public/account-farm-morning.webp`.

> Photorealistic editorial photograph for the left panel of a Bangladeshi agricultural web app's sign-in screen. Portrait 4:5 framing. A lush, smallholder vegetable farm in Bangladesh, with repeated crop rows in rich deep greens and low morning mist in the distance. A single Bangladeshi grower with a simple light shirt and woven field hat is checking the plants in the lower-right third, viewed from behind at a natural distance. Dim and unobtrusive upper-left and central-left areas so white interface text can sit above it. Soft warm light in upper-right, balanced, cinematic, credible agriculture, premium magazine photography, natural green palette, no text, typography, icons, marks or branding. Keep essential agricultural detail readable when cropped to a short landscape panel on mobile.

Verified the desktop sign-in and Bangla sign-up at 375 pixels. A local screening exercised the pending scan effect, its static reduced-motion state and the completed result. The production build, 326 API tests, 91 web unit tests and 48 of 49 Playwright tests passed. The existing private marketplace gallery fixture remains the only browser failure.

## Local MCP and farm-to-market animation · 25 November 2026

The optional local MCP server provides read-only plot discovery, plot briefs, district price summaries and storage balances via stdio. It reuses the AgroSphere API for authentication and ownership. The client receives selected fields together with relevant source and freshness data. A real MCP session exercised all four tools, rejected cross-account and missing-token private reads, accepted Bangla district and crop names, and confirmed saved records were unchanged. A remote MCP endpoint requires its own deployment and authorization setup.

The farmer dashboard shows a produce truck with potato or tomato crates when the selected plot matches. The truck moves once when the scene comes into view. The still scene is used with reduced motion. The bilingual card links to the existing KrishiMarket price page.

The API suite passed 326 tests, the web unit suite passed 91 tests, and the production build passed. The full browser run passed 46 of 47 tests. The existing private marketplace gallery fixture remains the only failure. A focused rerun on the final build verified the truck animation, the Bangla phone layout and the reduced-motion setting.

## Farm tools and Bangla dictation · 25 November 2026

The farmer workspace now includes a stage-based potato and tomato calendar, due reminders and evidence-based scouting and drainage alerts. The plot cash ledger records cash received and farming expenses in BDT. It also calculates the break-even price for a user-entered saleable weight. Storage batches retain harvest and storage dates, inspections, recorded losses and withdrawals. Balances use validated decimal quantities.

Farmer Chat supports Bangla and English dictation with an editable draft. Reply playback uses an installed matching voice. Browser speech services and device language support determine availability. In-app alerts use saved evidence and are visible when the app is open. Official flood warnings still come from FFWC.

The community map shows district and crop bands only after three distinct eligible farmers share recent screenings. Reporters can withdraw consent. Deleting a shared screening removes its report. The map describes community observations and has no independent verification feed. The offline notebook saves a read-only, encrypted copy on the current device. The service worker caches only its public assets and does not save API responses.

The full API suite passed 326 tests. Final focused API checks also passed, including stale forecast suppression and report withdrawal. All 91 web unit tests, TypeScript and the production build passed. Browser checks exercised real network-offline readback, simulated Bangla speech recognition and all five Bangla panels at 375 pixels. The full browser run passed 44 of 46. The mobile chat test passed five consecutive runs after its viewport assertion was updated to wait for the plot to load. The existing private marketplace gallery fixture still fails at the farmer role check. This release has no measured Bangla transcription accuracy or field validation of the scouting prompts.

## FloodCrop rainfall outlook · 20 November 2026

FloodCrop now sums complete hourly intervals inside the selected 24-, 48- or 72-hour window. Open-Meteo labels precipitation by the end of each hour. Counting the hour before the window could change the preparation advice. Each outlook expires at the end of its selected window. A missing reading in that window produces a retryable error. [Open-Meteo hourly definitions](https://open-meteo.com/en/docs#hourly_parameter_definition)

Live weather uses the selected farm's consented coordinates. Moving a plot or changing its waterlogging history clears old advice and discards an outdated refresh already in progress. Viewing simulated rain preserves the saved live outlook and its Action Center record. The page guides new farmers to set up a plot, labels simulated rain, and offers a retry during outages. The preparation threshold is illustrative. Official river warnings are available through the [Bangladesh Flood Forecasting and Warning Centre](https://www.ffwc.gov.bd/).

A browser check using public Dhaka coordinates showed 29.5 mm over 24 hours, 57.1 mm over 48 hours and 60 mm over 72 hours. All three totals matched independent sums of the provider's hourly values at the time of the test. The test switched to simulated rain, checked the saved live evidence and verified that changing the plot's waterlogging history cleared the earlier advice. The temporary account was removed.

All 322 API tests and 91 web unit tests passed. The full browser run passed 43 of 44 tests, including all FloodCrop checks. The previously documented marketplace photo gallery test still failed at the farmer role check.

## AgroDoctor photo screening reliability · 20 November 2026

The plot form shows a loading message while fetching farms and a retry button on failure. A farmer with no farms can create one by entering its name and district in AgroDoctor. The new farm is selected for plot creation. An isolated browser test covered a failed fetch, recovery, first farm creation and saving a potato plot.

The disease identifier offers potato and tomato. The online assessment describes visible damage, including foliage and harvested produce. For eight recognizable disease or disorder patterns it can also show a bilingual field check and an extension reference. These checks require compatible visible features, crop and plant part. The local leaf model retains its existing trained classes.

The supplied potato field photo passed image-quality checks. The center crop ranked a tomato late-blight reference first. The full frame ranked a potato early-blight reference first. The offline result now explains that disagreement and asks for another view. The model withholds the disease label. A live Groq upload of the same image in English and Bangla described brown collapsed leaflets and a dark stem lesion. The app showed late blight as a possible explanation and requested an underside photo at the edge of a fresh lesion. A mobile browser upload reproduced the finding. A separate tomato fruit photo returned possible mold-associated decay. These are functional examples. Field accuracy has not been measured. [University of Minnesota Extension guide to late blight](https://extension.umn.edu/agriculture/specialty-crops/vegetable-farming/disease-management/late-blight)

The API makes one bounded retry for a transient connection, service or response-format failure. A live rate limit returned a retry interval. A confirmed leaf can use the installed local classifier when online screening is unavailable. Auto-detection keeps the image available for retry and lets the farmer confirm it is a leaf. Produce and two-photo assessments require the vision service. Configure `GROQ_API_KEY` on the API server for online analysis.

Verification passed 298 API tests, 91 web unit tests, all AgroDoctor browser tests, TypeScript and the production build. The full browser suite passed 40 of 41 tests. The remaining marketplace-gallery test also failed on unmodified upstream commit `67211fd` because its signed-in farmer fixture could not reach the customer-only gallery. Lint reported nine existing warnings and zero errors.

## Seller order details and potato screening · 19 November 2026

Seller Studio shows the three most recent orders and links to the full history. New pickup orders snapshot the customer’s area and district separately from the farm pickup area. Older pickup orders have no stored customer area. Farmer navigation includes a direct call to the [Bangladesh Agriculture Call Centre](https://ais.gov.bd/pages/static-pages/6922df5e933eb65569e21833).

Two local potato screenings of the same uploaded image passed image quality checks and produced the same crop mismatch. The highest class was tomato late blight at 0.547. The highest potato class scored 0.0074. These are uncalibrated model outputs. The result and the action card now explain the mismatch. The field photo’s disease has no confirmed label.

## Password signup and marketplace access · 19 November 2026

The home and marketplace forms accept a phone number or email and a password. Signup stores the chosen farmer or customer role with the private profile. Farmers publish listings and fulfill orders. Customers browse published listings and place orders. The existing NID, phone, and private photo checks apply at signup. A stable `SIGNUP_DATA_KEY` is required for private profile storage. Contact ownership is not checked during password signup.

## KrishiMarket district prices · 19 November 2026

The seller listing form shows 30 days of KrishiMarket prices for the chosen crop, listing district and unit in Bangla and English. Each figure needs three observations. The card shows separate counts for current eligible asking prices and seller-confirmed orders, and links to the Department of Agricultural Marketing's official reports. Grams convert to kilograms. Pieces, bundles and crates have their own figures. Each checkout contributes at most one agreed price per crop, district and comparable unit. A later edit to the listing leaves the order price intact. [Official market reports](https://market.dam.gov.bd/market_daily_price_report)

Asking prices represent listings. Agreed prices represent order terms, with payment tracking still in demo mode. Demo accounts, test accounts and records with unknown provenance are excluded. An older listing needs a dated publication or price observation. An older order needs a known crop, origin and recorded confirmation. The board can therefore be empty even when the marketplace has activity.

Farmer Chat uses the same database calculation. In an isolated browser and API check, three confirmed tomato orders in Natore yielded a median of BDT 42/kg. Changing their current listings to BDT 50, 52 and 54 yielded an asking median of BDT 52/kg. The chat placed a BDT 40/kg offer BDT 2 below the agreed median and calculated BDT 3,400 before other costs for 100 kg and BDT 600 transport. The figures came from the isolated test database.

Local verification passed 252 API tests, 90 web unit tests, 42 browser tests, TypeScript and the production build. Lint reported nine existing warnings and zero errors. The running local app also returned the empty Gazipur board in both languages and calculated the transport follow-up. Migration 0008 passed on the existing SQLite database, with a backup and matching table counts. PostgreSQL was not exercised end to end.

## Farmer guidance and two-photo cases · 19 November 2026

The Bangla and English upload forms collect when leaf symptoms first appeared or where produce damage was first noticed, plus how many plants or items are affected. Skipped answers remain unknown. Farmer observations are stored with the case and used to select scouting actions separately from Groq's visual findings. One affected item and many affected items in the same stored batch lead to different primary actions. The advice card supports local speech and bundled Bengali and English recordings. Uncertain results or reported damage affecting multiple plants or items show a Bangla adviser summary and a tap-to-dial link for 16123. A farmer initiates the call and decides what to share. [Bangladesh Agriculture Information Service](https://ais.gov.bd/pages/static-pages/6922df5e933eb65569e21833)

A follow-up on a saved Groq case retains its original assessment and photos, and updates the same plot case and linked action. An unsaved preview can also be reviewed with two views. The backend removes metadata and combines both views into one ordered image before requesting a new assessment. Case ownership, retry behavior, conflicting attachments, failed saves and erasure have API regression coverage. Provider quotas can require waiting before retrying.

Live verification used a temporary demo plot, a potato reference photo, and a close-up cropped from that photograph. On the 390-pixel Bangla page, the app recorded storage and many affected items, displayed a Bangla call summary, played and stopped Bengali audio without an installed Bengali voice, and reopened both views and the first assessment in one case. No adviser was contacted. The test account and saved photos were removed after verification. [University of Minnesota potato reference](https://apps.extension.umn.edu/garden/diagnose/plant/vegetable/potato/tuberwhitefuzz.html)

The actions support observation and referral. The tomato early-blight template uses extension guidance for a matching crop and visible ring pattern. Individual advice, translations and audio pronunciation have not received an independent local agronomist or native-speaker review. [University of Minnesota Extension scouting guide](https://extension.umn.edu/agriculture/specialty-crops/diagnostic-help-for-fruit-and-vegetable-farmers)

The checkout passed 174 API tests, 90 web unit tests, 37 browser tests, TypeScript and the production build. Lint reported nine existing warnings and no errors.

## AgroDoctor photo screening · 19 November 2026

The local app uses Groq's Qwen vision model for leaves and produce. The API key stays on the API server. Photos are re-encoded before transmission. The upload form explains the external processing. The API saves signs, explanations, model identity and follow-up checks in the owner's existing case history. Choosing **Identify from photo** runs an unsaved preview. A mismatched crop stays out of the selected plot's history.

Live browser checks used ordinary image uploads with neutral filenames and no disease captions. Purdue early blight figure 1 returned possible early blight. The gray mold fruit in figure 4 returned possible mold-associated decay. Early blight figure 9 remained unresolved: Groq missed the lesion and the local leaf classifier flagged damage. The app asked for a close-up. The potato from Minnesota Extension returned possible internal decay in automatic crop mode. The three plot observations were reopened and the test account was removed. Sources are [Purdue's tomato disease photos](https://ag.purdue.edu/department/arge/swpap/tomato-diseases.html) and [Minnesota Extension's potato tuber gallery](https://apps.extension.umn.edu/garden/diagnose/plant/vegetable/potato/tuberwhitefuzz.html).

Earlier trials overidentified a leaf spot and the cause of potato decay. Leaf labels require a described distinguishing feature. If the vision model sees no damage on a leaf, a matching local model with a healthy reference class must corroborate the negative result. Produce labels describe visually identifiable damage categories. These four examples exercise the demo flow. Field accuracy, food safety, firmness and organism identity cannot be established from these checks. Groq rate limits also apply: the demo displayed a retry interval when the free-tier allowance was reached.

Verification passed with 157 API tests, 74 web unit tests, 35 browser tests, TypeScript and the production build. Lint reported nine warnings and zero errors. The live image checks above used the local app and the actual Groq service.

# Account sign-in and registration — 19 November 2026

New signup also collects a national ID number, present and permanent addresses, ward, gender, a portrait photo, and a confirmed password. Government ID numbers are checked for format. OTP verifies the phone or email. The service does not query a government identity registry. Passwords are hashed. The ID, addresses, ward, and re-encoded photo are encrypted before their database writes. Account exports and photo access are restricted to the signed-in owner, and account erasure removes the private signup record.

Set a stable Fernet key as `SIGNUP_DATA_KEY` in the API service environment before enabling signup. Generate one using `python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"` in a private terminal and store the output as a secret. Retain the key securely across deployments so existing signup records can still be read. New accounts can use password or OTP sign-in. The signup update passed 130 API tests, 74 frontend unit tests, a production build, and the focused signup and greeting browser test.


The locale home opens with sign-in. New accounts verify a phone number or email and supply a name, age, and role. Farmer accounts can sell, buy, and use AgroDoctor. Customer accounts can buy and use shared features. Existing sellers with listings are carried forward as farmers when the new account schema is applied. Existing password accounts and provisioned admins continue to sign in through the password option.

The account form requires the full Bangladesh mobile number, with exactly 14 characters including the leading `+` and the `880` country code. The national ID field accepts exactly 10, 13, or 17 digits. Both checks run in the browser and the authentication API. English and Bangla numerals are accepted and stored in the same digit format. Email sign-in is also available.

Real OTP delivery requires a configured Twilio Verify service. SMS routes through Twilio Verify and email requires its SendGrid integration. Set `TWILIO_VERIFY_SERVICE_SID`, `TWILIO_API_KEY_SID`, and `TWILIO_API_KEY_SECRET` on the FastAPI service. On Render, set these in the API service's Environment settings and redeploy the API. Configure SMS for the destination countries and an authenticated SendGrid sender for email. Keep these values out of Netlify and GitHub. Runtime demo sign-in defaults to enabled locally and disabled on the hosted service. Legacy password registration is disabled by default and remains available to browser/automation fixtures via `ENABLE_LEGACY_PASSWORD_SIGNUP=1` in an isolated environment.

Verification passed locally with 129 API tests, 74 frontend unit tests, a production build, and all 30 browser tests. OTP flows used a simulated provider for verification. Live delivery is pending provider credentials.

# Crop-first AgroDoctor screening — 18 November 2026

AgroDoctor can screen a leaf photo after the user selects any of the 12 catalog crops. With a matching selected plot, the app saves the observation and adds it to plot history. Otherwise, the app shows a preview without writing a photo, case, or action. The API returns a validation error for corrupt photos, including PNG checksum failures.

Both pinned model bundles were installed and verified in this checkout. Live HTTP screening used one sample leaf photo for each listed crop. Eleven returned a possible condition and the tomato sample returned a low-confidence result. Live browser screening also returned possible early blight for potato and possible bacterial blight for rice through the preview flow. These smoke checks exercise inference and the UI. Field accuracy still requires independent evaluation.

Verification included 126 API tests, 74 web unit tests, TypeScript, and a production build. Lint reported zero errors and nine warnings. All seven AgroDoctor browser checks and both area checks passed on the final retest. The wider browser run surfaced two marketplace tests that encountered duplicate “Fresh from the farm.” headings. The updated app was served locally on web port 3400 and API port 8400.

---

# AgroRescue and marketplace photos — 17 November 2026

AgroRescue is implemented in the existing workspace at `/en/agrorescue` and `/bn/agrorescue`, with a farmer marketplace navigation link. It compares up to six selling options with Decimal money, asks for missing transport costs (including break-even thresholds), checks readiness, distinguishes entered/sourced/simulated quotes, and shows owned weather/screening context. Optional holding calculations require explicit assumptions and total holding/later-selling costs. Saved private plans integrate with history, action center, export and deletion. No automatic transaction or trained price/spoilage forecast is claimed. See [usage and limits](agrorescue.md).

Twenty licensed local crop photographs now provide matching EN/BN illustrative fallbacks. Normal seller uploads take priority; absent, broken or unusably tiny uploads fall back without changing uploaded data. Unknown/mixed crops remain neutral. Credits are accessible from the marketplace. See [photo sources and licenses](crop-images.md).

Fresh final checks: **125 API tests, 74 web unit tests and all 28 browser tests passed**. Typecheck and production build passed. ESLint: 0 errors / 9 earlier warnings; new planner/photo modules pass scoped lint without warnings. Full browser verification used separate web/API ports 3400/8400 and an isolated database/storage, then these QA servers were stopped. Final live visual checks: no page errors, no Bengali mobile overflow, and three existing tiny-upload tomato listings loaded `/crops/tomato.jpg` successfully.

Independent review caught and verified fixes for saved `BDT/kg` quotes, missing farm-gate/retail choices, stale quote confirmations, and an existing MapLibre worker initialization defect. The map now uses the installed `setWorkerUrl` API; area selection and canvas clicks pass. Failed live weather refreshes are retained as warnings on cached weather, with no DEMO substitution. Plans invalidate on input edits/plot changes; delayed responses cannot restore stale results. Hold-cost scope, source dates and cent/fractional quantity rounding have regression coverage.

Updated app remains on 3300/API 8300 with its prior database/media and lifecycle worker; SQLite backups were made before API restarts. Original 3000/8000 services and previous working-tree changes were preserved. No commit, push or cloud deployment. Field/economic/food-safety validation, trained forecasting, expert Bangla review and production/cloud/security/load review remain unperformed. Historical status sections below refer to earlier stages.

---

# Marketplace implementation status — 17 November 2026

The requested integrated KrishiMarket marketplace is implemented locally: three backend-enforced roles, fixed-price checkout without bidding, optional MOQ, separate auction reservations, 20 km nearby-first nationwide discovery, safe product media, seller fulfillment, customer tools and admin moderation/policies/audit. Prototype cash records are not real online payments. See [marketplace guide](marketplace.md).

Fresh verification: 80 API tests, 18 web unit tests and 17 browser tests passed; typecheck/build passed; lint 0 errors / 9 existing warnings. Independent review fixes verified. Real admin browser actions passed. Original/crop model hashes are unchanged; the existing market comparison duplication is now corrected and the connected journey passes. Additive migration 0004 and photo/listing persistence across native API restart were verified. Docker is unavailable; container/cloud execution is not claimed.

The app is running on 3300 with API 8300 and a separate expiry worker. Existing original 3000/8000 services and project data were preserved. New registration has local password authentication; identity verification/payment/courier/security/load/accessibility/complete translation review remain production work. Earlier status sections below are historical and their old full-E2E failure is superseded by the checks above.

---

# Current implementation status — 17 November 2026

## AgroDoctor multi-crop update

The approved multi-crop design is implemented locally in this checkout. Active inference now uses two pinned upstream bundles for 12 disease-enabled crop groups. This is genuine local model inference; it is research screening with no independent multi-crop accuracy or field validation. Original tomato artifacts and historical case snapshots are preserved.

- 46 API tests passed, including crop/plot ownership and mismatch, source pinning, corrupt/missing models, single-flight initialization, preprocessing controls, EXIF/transparency/animation and failed-save cleanup.
- 18 frontend unit tests, TypeScript and production build passed. ESLint: 0 errors, 9 warnings (existing navigation/config warnings plus native private/blob image warnings).
- 6 AgroDoctor browser regressions passed: selector/createplot, stale upload/drop/context, older history and plot isolation, private-photo/notes/missing-image detail, unavailable model and delayed plot creation. Initial plot loading now disables photo controls to prevent losing a selection during context initialization. Actual desktop rice inference and 390px Bengali layout inspected; no page errors or horizontal page overflow.
- HTTP smoke tests used one potato, one maize and one rice image, a wrong-crop control, noise and a flat image. Results are in the multi-crop verification handoff, with sources and limitations. They are not an accuracy estimate or proof of unseen-data generalization.
- Independent code review found 3 issues (container path resolution, active-model readiness, delayed plot-create selection); all 3 were reproduced and fixed with regression checks.
- Full connected browser suite still has the pre-existing market/action-center journey failure. Area/manual-coordinate and Bengali journeys pass. The map worker remains an earlier audit item; a passing canvas interaction test does not prove map tiles/worker correctness.
- Docker executable is unavailable in this environment, so updated Compose/hosted Docker configuration is unbuilt here. No cloud deployment, free-tier resource fit or production migration success is claimed.

Current isolated local sessions: frontend http://127.0.0.1:3300/en/agrodoctor and API http://127.0.0.1:8300/docs. Older original checkout services on 3000/8000 were left intact.

See [multi-crop setup and limitations](agrodoctor-multicrop.md). Secondary copy and raw condition names remain partly English; expert agronomic/translation review, genuine field evaluation, calibrated uncertainty and robust OOD detection remain future work. This scoped change does not close the full earlier project audit backlog.

## Historical status recorded before this update

The following earlier claims are retained as history. They are not fresh verification of this checkout or the new upstream models.

# Current implementation status

Last updated: 2026-11-17, Asia/Dhaka (audit remediation in progress on branch `fix/audit-remediation`).

**Honest summary:** local software corrections for the audit backlog are substantially implemented and gated by isolated API/unit/build checks; this is **not** field-validated, competition-submitted, or live-cloud proven. See `docs/audit-remediation.md`, `docs/audit-verification.md`, and `docs/audit-handoff.md`.

| Area | State | Evidence / remaining work |
|---|---|---|
| Premium frontend | DONE for demo | Patched Next.js production image builds on Linux; desktop and 360px Bengali browser journeys pass against Docker |
| Backend / local persistence | DONE for demo | FastAPI + SQLAlchemy, 12 integration tests passed locally and against PostgreSQL |
| Farm area selection | DONE | Worldwide place search, clickable/draggable map pin and manual coordinates on FloodCrop and farm creation. Explicit save consent, persisted location, automatic live-weather refresh and forecast invalidation. Browser tests cover saved search, reload/map clicks and mobile offline fallback |
| PostgreSQL / containers | DONE for local prototype | Isolated agrosphere-congress stack runs on 3100/8100/55432. All containers healthy; Alembic reports no drift; 10 backend tests pass against a separate PostgreSQL test database. Cases, private images, sessions and device readings survive API restart |
| AgroDoctor workflow | DONE for demo | Private upload, validation, quality checks, uncertainty, history, feedback, CSV export/delete tested |
| Real disease classifier | DONE for controlled-image research prototype | 570 leaf-grouped images, 360/90/120 split. Holdout accuracy 95.8%, macro-F1 0.958; exported model parity and real HTTP upload checked. No field validation |
| FloodCrop | DONE for scenario and live weather / PARTIAL official feeds | Live Open-Meteo request returned HTTP 200 with non-simulated provenance. No authorized official flood feed |
| KrishiMarket | DONE for prototype | Atomic private CSV validation/dedup, explicit costs, decimal proceeds comparisons, watch storage. No forecasting or automatic watch delivery |
| Action Center | DONE for demo | Plot-scoped actions update from all three modules; latest desktop/mobile browser regression passed |
| Localization | PARTIAL | English/Bangla navigation, main headings and flagship upload flow. Secondary/help text remains English; no agronomic translation review |
| Hardware contract | DONE for virtual test | Auth, validation, deduplication, persistence and status UI tested; no physical hardware |
| Production security / advisor service | NOT IMPLEMENTED | Local demo sessions only; no independent security review, external advisor delivery or deployment |
| Documentation | DONE for current prototype | Installation, architecture, privacy, sources, model card, hardware, OpenAPI, evidence and demo runbook supplied |
| Netlify + free cloud hosting | PREPARED / ACCOUNT ACCESS PENDING | Netlify monorepo config and free Render blueprint supplied; Netlify-mode build, deployment preflight tests, cloud image/model checksum and memory-limited inference verified locally. No live cloud deployment is claimed; Netlify authorization and Render connection are still required |

Final local checks passed: API tests, frontend unit tests/typecheck/lint/build, desktop/mobile browser journeys, exported-model holdout parity, actual HTTP image inference, live weather connectivity and Alembic upgrade/schema consistency. Docker follow-up verified actual Linux inference, PostgreSQL integration tests and restart persistence. Patched MapLibre and Vitest and pinned the linter's minimatch dependency; npm audit now reports zero known advisories. Advanced field robustness, recent observed rain, market forecasting and full translation are not claimed. The application is functional as a local research prototype, not a fully validated production agricultural service.
# SMS setup and local persistence — 19 November 2026

This checkout runs on web 3000/API 8000 with SQLite at `apps/api/agrosphere.db`. There are 24 tables including Alembic tracking, revision `0006`. Read-only integrity and foreign-key checks passed, and saved row counts matched the pre-restart backup after restarting the API. Marketplace and other modules share SQLAlchemy's database; private images remain in storage. PostgreSQL is supported but is not running in this native local setup. This check is not a production database/security/load audit.

The disabled verification action was caused by missing delivery credentials and missing signup encryption configuration, not the valid phone-number format in the reported screenshot. The API, migrations and worker now load root `.env` settings without overriding service environment variables. Tests explicitly disable local dotenv loading to avoid using real credentials. The OTP start route returns 503 for an unconfigured provider before its account-enumeration protection path, rather than issuing a pretend successful start. English/Bangla forms explain an unavailable service beside the disabled action.

Both API-key credentials and Account SID/Auth Token credentials are supported. A live authenticated Twilio service lookup passed, an AgroSphere AI Verify service was created, and the private settings were saved in ignored `.env`. The server now reports OTP/signup enabled and the browser displays an enabled send-code action. A stable private-data encryption key was prepared without replacing existing keys. See [SMS setup](sms-setup.md) for the private setup/check commands.

**Handset delivery has not been tested.** The connected Twilio account reports Trial status, and its recipient lookup returned no verified numbers. The operator must verify an eligible trial recipient and check Bangladesh Verify Geo Permissions in Twilio Console before requesting a code. No SMS, real signup, paid account upgrade or payment was performed. Email additionally requires its own provider integration. No credentials are included in this report.

Fresh verification: 136 API tests, 74 frontend unit tests and 32 isolated browser tests passed; TypeScript and production build passed. Lint reported 0 errors and 9 existing warnings. OTP send/verify browser regression tests simulate the provider boundary; they do not establish live SMS receipt. Browser tests used a separate SQLite database/storage, preserving the user's existing workspace. The API suite's single warning concerns deprecated TorchScript loading.

# Email verification paused for demo — 19 November 2026

At the user's explicit request, stop the Gmail setup and use **Explore a demo farm**. Email and SMS delivery are disabled in the current local configuration; no Gmail App Password was stored and no email was sent. The SMTP implementation is an unfinished draft, not a completed authentication feature. Resume from `work/gmail-auth/progress.md`, including the independent review findings, before any later activation. Do not interpret earlier SMTP test/build results as live mailbox delivery. Demo farm access and its persistent database remain available.


## Farmer chat — 19 November 2026

Signed-in farmers can open Farmer chat from the lower-right sprout icon, or select “Ask about this screening” in AgroDoctor. Saved cases use their own plot and private screening records. An unsaved preview fills an editable question. Farmer conversations and confirmed case notes use the existing SQL database. New chats have separate histories. Removing a case or plot also removes its associated conversations.

The backend uses the existing private Groq configuration for language understanding and conversation. It can answer in Bangla or English, including questions written in Banglish. A second Groq-hosted text model handles some provider capacity errors. When model service is unavailable, the interface identifies replies limited to available evidence. Buyer comparisons use decimal arithmetic, and storage instructions use crop-specific source material. A farmer chooses whether to save an observation or use an editable adviser summary. Additional counts stay in the farmer's words.

Bangladesh Agro-Meteorological Information Service bulletins carry issue dates and coverage periods. Regional crop calendar PDFs are season references. Open-Meteo requires consented farm coordinates. Price lookup supports the farmer's recorded commodity, date, trade type and market. DAM's public report requires a selected market, date and trade type, so the assistant links the official report when a matching daily price cannot be verified. Photo screening and conversational smoke tests do not establish field accuracy.

Verification covered 230 API tests, 90 frontend unit tests, 40 Edge browser tests, TypeScript, and the production web build. All 53 chat-specific API tests also passed after tightening observation detection. Lint reported nine existing warnings. Live browser checks used disposable farm accounts, a tomato leaf and a cut potato. Additional checks exercised a second potato photo, a Bengali case note and editable adviser summary, a dated Gazipur bulletin, a regional calendar, and a buyer comparison recalculated after a fare change. The provider rate-limited one follow-up photo request; a later retry succeeded.


## Tomato and potato leaf screening

For a low-confidence tomato or potato disease candidate, the local classifier checks a full-frame view for damage that the standard center crop can omit. The full-frame result must independently meet the existing screening threshold and agree with the original candidate. An uncertain result shows symptom comparisons and management steps on the result card. These changes were exercised with controlled model outputs and browser fixtures. Field accuracy and the original uploaded photos remain unverified.

The AgroDoctor upload dropdown offers tomato and potato. When a different plot crop is active, the form defaults to a tomato preview and requires a matching plot to save the result. The API crop catalog still describes the underlying models.

### Additional potato leaf checks

Potato leaf results now include English and Bangla field checks for leafroll, virus-like mosaic, and blackleg. Groq Vision, when configured, receives potato-specific instructions for the same patterns. Curling alone cannot confirm leafroll, mosaic cannot distinguish PVY from PVX, and suspected blackleg needs a stem-base view. The offline classifier still supports healthy, early blight, and late blight labels.

The CC BY 4.0 [Banu and Deb field-photo archive](https://data.mendeley.com/datasets/d5b3fzpw3g/1) (version 1, SHA-256 `549c7f3343422fa2b77b6fb2c5009a52215aa00626b2646435ba19f4826f8192`) contains 84 files named `orig_*` and 2,267 named `aug_*`. The augmented filenames do not identify a source leaf. An exploratory offline check excluded all augmented files and skipped 12 byte-for-byte duplicates. The current classifier abstained on all 72 retained photos (69 crop mismatches and 3 low-confidence results), including 20 late blight and 4 healthy images. The archive contains no early blight class. No weights were trained or changed, and this small single-source check does not establish field accuracy.

### Marketplace role separation

Marketplace buying tools are for customer accounts and selling tools are for farmer accounts. The UI gates buyer routes and the API checks the stored role for cart, checkout, bids, award confirmation, and customer tools. Earlier orders remain accessible to their participants. Active auction bids from farmer accounts are ineligible, and an ineligible unconfirmed award releases the reserved stock. Browser testing uses separate local storage and a disposable SQLite database with test signup enabled.

## Field Desk home redesign (isolated review branch)

The farmer dashboard now connects three interactive lenses (crop care, soil/water, harvest/selling) to the existing routes, selected farm/plot, screening count and contextual chat. The background is the existing generated field illustration, visibly labeled as non-satellite imagery. The recorded crop-stage timeline is not a prediction; Field Watch still reports actual satellite availability. Open actions come from the plot-scoped API, with sample/source labels and loading/unavailable states. The existing weather source details, privacy boundaries, account flow and backend are unchanged. A bilingual searchable tool directory retains the prior tools. The redesign is intentionally limited to the farmer home; the downstream feature pages retain their established interactions.

Verification: TypeScript and all 115 frontend unit tests passed. Production build passed; lint reports eight existing warnings and no errors. Both new browser tests passed in isolated Chromium (desktop lens switching, source labeling, contextual chat, search/filter, Bangla 360px layout, reduced motion and dark theme). Desktop and mobile screenshots were inspected. The existing farm-route animation, irrigation, Bangla navigation and theme browser checks also passed. The older full journey browser test stopped at the unchanged AgroDoctor screen: its expected screening button is unavailable in the isolated stack without configured vision/local model bundles. The API suite produced 501 passes, 1 skip and 12 failures caused by missing optional PyTorch in this environment, without backend code changes. Live satellite/weather/AI provider availability was not verified. No production deployment or main branch modification was authorized by this review.

## Public launch and isolated sample demo

The landing/account screen now uses a visibly different forest-green editorial layout, with a prominent no-sign-in demo link and four deep-linked workflows. The public /en/demo and /bn/demo routes are intentionally separate from authenticated Workspace access. They provide synthetic vegetation-zone/date comparison, a crop observation checklist (not a model diagnosis), a hypothetical rainfall-target calculation, and editable buyer net-income arithmetic. The demo stores its state in memory, requires no account token, makes no workflow API calls, and never reads or writes farm records. All examples and illustrations are labeled as sample data. Existing authentication, authorization, provider integrations and production branch remain unchanged.

Verification: all 115 frontend unit tests, TypeScript, production build and lint (eight existing warnings) passed. Desktop and 360px Bangla demo browser tests passed, including deep links, sliders, zone selection, checklist, progress, reset, no session token and no demo API calls. The account headline/signup-dialog/reduced-motion regression passed. Desktop and mobile screenshots were inspected. API suite repeated: 501 passed, 1 skipped, 12 failures due to the missing optional torch dependency. No live model, satellite, weather, or market results are claimed by the public demo.

## Restored original interface with connected public workflow

At the user's request, the original light green harvest-photo landing and account form have been restored, retaining a prominent demo entry. The anonymous demo now reuses the actual Field Desk home component and the established farmer shell visual styles. The optional sample navigation maps guest actions only to available sample workflows; unsupported real-account tools are not advertised as working in the guest environment. The same synthetic Gazipur tomato plot connects crop example screening, recorded observation checklist, NDVI zone/date comparison, rain scenario arithmetic, buyer net-income calculation, and an integrated action center. Saving each step advances the workflow; edited inputs invalidate saved completion; follow-ups can be marked done; an explicitly labeled text report downloads. State is in memory and resets on reload or locale navigation. The photo and model outcome are illustrative, not executed inference. No demo workflow request reaches the API or writes a real account.

Verification: all 115 frontend unit tests, TypeScript, production build, and lint (eight existing warnings, no errors) passed. Both final demo Playwright tests passed (connected step saving, all four values in action center, report download, edit invalidation, reset, account isolation, Bangla 360px viewport). Both authenticated Field Desk tests passed; original account headline/reduced-motion and signup workflow regressions passed. Desktop and mobile screenshots were inspected. API suite still reports 501 passed, 1 skipped and 12 failures from the missing optional torch dependency, with backend code unchanged. No actual provider results or field accuracy validated by this work. The competition main branch and production deployment remain intentionally unchanged.

## Original interface + workflow only

The user preferred the original competition interface. The Field Desk redesign and its stylesheet have therefore been removed; the original FarmHome, FarmToMarket and layout are restored from main. The only additions to the original UI are a Farm workflow link in the existing toolkit and More menu, and a no-account workflow demo entry on the existing landing. The authenticated workflow page opens the actual existing crop screening, Field Watch, weather/irrigation, market and action-center routes for the currently selected plot. The review checkboxes are manual, scoped to account and plot in tab session storage, and do not assert successful inference or write server records. The separate sample workflow starts directly at crop screening without a second dashboard; its four saved sample steps still generate a labeled action plan and download.

TypeScript, all 115 frontend unit tests, lint (eight existing warnings) and production build passed. Final desktop and mobile sample workflow tests, original signed-in dashboard and navigation/progress regression, and signup/password regression passed. The public backend readiness endpoint reported database and storage OK, and auth options reported password login supported. The Vercel preview requires Vercel authentication independently of the AgroSphere account; an expiring authorized preview share URL permits review without that Vercel gate. Actual user credentials were not used, and account-specific login success has not been verified. No database configuration, account permissions, production deployment, or competition main branch was changed.

## Button phone workflow preview
Added a public bilingual USSD-style simulation at /en/phone-demo and /bn/phone-demo, linked from the sample farm workflow. Users enter the illustrative *123# code on a working keypad, choose crop, field, rain, market or action-plan menus, return using 0, or end/restart. The sample values match the default sample workflow, not live or account-specific data. No operator connection, actual USSD shortcode, SMS, call, or subscriber data is involved. No backend or production configuration changes.
