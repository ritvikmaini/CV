# Ritvik Maini

**AI Engineer studying AI & ML at TU Darmstadt**

- Location: Darmstadt, Germany
- Email: mainiritvik@gmail.com
- LinkedIn: https://ritvikmaini.com/linkedin?ref=profile
- GitHub: http://ritvikmaini.com/github?ref=profile
- Resume: /resume.pdf

---

## About

I build production systems where machine learning meets the real world. I've shipped a fundamentals-forecasting platform at a fintech, automated a 200,000-SKU e-commerce catalog end to end across three years, and written an award-nominated thesis on unsupervised face-embedding clustering. I'm drawn to problems that are messy, high-leverage, and measurable.

**Status:** MSc AI & ML at TU Darmstadt · open to roles in AI, finance & automation

**Focus areas:**

- **AI & Machine Learning** — Production ML, forecasting, and computer-vision systems.
- **Finance** — Fundamentals forecasting and market-data infrastructure.
- **Automation** — End-to-end pipelines that replace manual, repetitive work.
- **Problem Solving** — Messy, high-leverage problems, measured honestly.

**Languages:** English (Native), German (C2), Hindi (Native)

---

## Education

### MSc. Informatik - AI and Machine Learning
**Technical University of Darmstadt** · April 2025 - Present

### BSc. Informatik
**Darmstadt University of Applied Sciences (h_da)** · October 2020 - March 2025

Thesis: Unsupervised Face Embedding Clustering for Model Identity Recognition (Nominee, H_DA Dissertation of the Year, 2025)

### Foundation Year (Studienkolleg) - Informatik
**Karlsruhe Institute of Technology (KIT)** · October 2018 - July 2020

### Secondary High School
**Shri Ram School Aravali, New Delhi** · February 2004 - March 2018

---

## Experience

### AI Engineer — Bavest
*Frankfurt, Germany · November 2025 - July 2026*

- When I joined Bavest, the company provided financial data and analytics products to financial institutions. My primary responsibility was building a new capability: forecasting future company performance rather than only reporting historical data.
- I designed and developed Bavest's first machine-learning forecasting platform for fundamental financial metrics such as earnings per share, EBITDA, and EBIT. The project covered the entire forecasting stack: point-in-time feature engineering, model development, historical backtesting, evaluation methodology, experimentation infrastructure, and production deployment. The system was benchmarked against analyst consensus across thousands of historical observations, produces forecasts even for companies that analysts do not cover, and became the foundation for Bavest's forecasting products.
- Alongside the forecasting platform, I owned several production data systems that formed part of the company's core infrastructure: a macroeconomic data platform integrating official sources across multiple countries, a financial-metrics engine serving more than 100 analytics metrics through customer-facing APIs, and components of the firm's ETF data platform.
- The work spanned machine-learning research, data engineering, and product development in a small team, with end-to-end ownership from experimentation through production operation.

### Working Student, AI, Automation & E-Commerce — TB International GmbH
*Ober Ramstadt, Germany · October 2022 - November 2025*

- When I joined TB International, a German fashion e-commerce company with a catalog of 150,000+ SKUs, I started as a working student running the company's three B2B webshops, its core sales channel. The role grew into a cross-functional staff position advising the Head of Digital Operations on automation across the product, content, and data teams.
- I rebuilt how the catalog was operated. A manual process, where publishing or removing a set of articles took up to two weeks, became rule-driven automation that runs daily across three B2B webshops at 200,000+ SKUs, deciding which products go live, which come down, and how the assortment is categorized. I extended the same ownership to studio sample ordering with a stock-aware prioritization algorithm, and built BI dashboards and process mining that gave C-level leadership a single view of catalog health. The automation backbone was later carried over to five B2C webshops and absorbed into the company's core onboarding architecture.
- Alongside operations, I built and ran a portfolio of production AI systems spanning the e-commerce value chain, each replacing manual or external-agency work: multilingual product-description generation, identity resolution across the model image catalog, automated studio image cropping, and generative product packshots.
- Across three years I was the primary engineer and the central point of contact for the webshops, with end-to-end ownership from automation scripts to production AI and decision-support reporting, working across multiple teams to deliver it.

### Industry Project — Darmstadt University of Applied Sciences
*Darmstadt, Germany · July 2024 - October 2024*

- I was a backend engineer on SecureBot, a research project led by Prof. Dr. Massoth that built an AI-driven cybersecurity training platform for the State of Hessen. I developed backend systems for a platform delivering adaptive learning paths and chatbot-based security coaching to public-sector staff.

Link: [securebot-stadt-hessen ↗](https://www.forschung-it-sicherheit-kommunikationssysteme.de/projekte/securebot)

### Intercultural Tutor — Studierendenwerk Darmstadt
*Darmstadt, Germany · October 2022 - March 2024*

- I tutored international students at the Studierendenwerk, drawing on my own experience making the same move to Germany. I ran student events, gave academic support, and accompanied students to official appointments to help with translation.

### Intern — Maruti Suzuki
*New Delhi, India · April 2021 - June 2021*

- On Maruti Suzuki's MAIL internship program, I wrote my first production Python and computer-vision code. Working closely with the partner startup Xane AI during the height of COVID, I helped build an object-recognition system that monitored the production line over CCTV to enforce safety protocols.

### Web Development Intern — Webmentix GmbH
*Karlsruhe, Germany · August 2020 - October 2020*

- This was one of my first roles in tech. I learned the fundamentals of web development on WordPress and built and deployed my first website, for the Lasya Priya dance institute.

Link: [Lasya Priya Dance Institute ↗](https://www.lasyapriya.de)

---

## Projects

### Financial Metric Forecasting
*2026*

- A financial forecast is only as trustworthy as the backtest that validates it, and a backtest is dangerously easy to fool: future information can leak into a past decision through a dozen subtle channels and quietly inflate the score. I built a point-in-time-correct, leakage-free backtesting framework for forecasting forward annual fundamentals (EPS, EBITDA, EBIT) entirely on public data: SEC EDGAR filings, yfinance prices, and FRED macro context flow through a field-level point-in-time feature layer and an expanding-window walk-forward backtester, with LightGBM, the TiRex zero-shot time-series foundation model, and a simplex-blended meta-learner inside the loop.
- The defining engineering of the project is a correctness surface that makes the backtest trustworthy by construction: the handful of specific places a forecast backtest can leak future information, each one enumerated, guarded, and locked by a regression test written to fail at the bug's own mechanism rather than at a downstream metric drift. Two of the subtler leaks were caught at design review before any code ran: a comparative-row trap, where every annual filing restates the prior year and a naive target lookup ends up scoring the model on a value it already knew, and in-sample meta-learner stacking, which silently flatters whichever base model overfits hardest. The framework assembles every feature point-in-time so a later restatement never bleeds backward, pins its train/test purge to label availability rather than a fixed gap, and ships behind roughly 375 tests, a hermetic CI gate, and a no-TBD engineering ledger where every methodology lesson carries a runnable reproducer.
- The project is precise about its evidence. On a transparent public fixture the TiRex foundation model edges the naive baseline on median error and recovers the direction of earnings moves around eighty percent of the time, with the blend strongest at short horizons. A central research finding is how demanding the naive baseline itself is, since annual fundamentals are highly persistent year over year, established here by a cross-validation in which that baseline's error is recovered two fully independent ways, 0.178 across the full filing history and 0.180 through the point-in-time backtest, two paths landing on one number. Three narrated EDA notebooks carry the research, and the framework ships with the full test and invariant suite, a one-command reproducible scoreboard stamped with its commit, and a methodology document where every quantitative claim is tied to a reproducer and every limitation is stated plainly.

**Stack:** Python, DuckDB, LightGBM, TiRex / tirex-ts, scikit-learn, pandas, NumPy, SEC EDGAR XBRL, yfinance, FRED, pytest

**Link:** https://github.com/ritvikmaini/financial-metric-forecasting

### Identity Resolution via Unsupervised Face-Embedding Clustering
*2025*

- A fashion e-commerce catalog holds hundreds of thousands of studio images of models, with nothing tying together the shots of the same person. I built an unsupervised pipeline that resolves those images into distinct model identities with no labels and no known number of people: 500,000+ studio images, deduplicated by content hash to roughly 73,000 unique 512-dimensional face embeddings, then clustered across four algorithms (DBSCAN, HDBSCAN, Agglomerative, and a from-scratch Chinese Whispers graph clusterer). The result is identity as a new product attribute over the catalog, the foundation for country-specific performance marketing and lower return rates through fit transparency.
- The genuinely hard problem was not clustering but trust: with no ground-truth identities, how do you know the groups are real structure rather than noise, and which of many algorithm-and-hyperparameter configurations to believe? The core of the work is a statistically grounded evaluation methodology: a Hopkins clusterability test extended with a permutation-null significance test, a three-tier gated metric pipeline that runs expensive density and geometric metrics only on configurations that clear cheaper checks, and a transparent composite ranking. It was submitted as a bachelor thesis at Hochschule Darmstadt, graded 1.0 and nominated for the university's Dissertation of the Year 2025.
- I later released a clean, public re-implementation of the methodology on open data, adding the external ground-truth validation the original work could not have. On the LFW benchmark it recovers identities at up to 0.999 ARI across 80 people, and the full configuration spread (0.19 to 0.999) shows the framework genuinely separates good clusterings from bad. It ships a deterministic synthetic path for reproducibility, a full test suite, and narrative notebooks.

**Stack:** Python, InsightFace / ArcFace, scikit-learn, hdbscan, UMAP, PCA, NumPy, pandas, GCP BigQuery

**Link:** https://github.com/ritvikmaini/face-embedding-clustering

**Attachments:** Bachelor Thesis (/thesis.pdf), Thesis Defense (/thesis-defense.pdf)

### Automated Image Cropping Pipeline (GCP)

- A fashion e-commerce catalog ships hundreds of product images a day, and every one has to be cropped to a consistent aspect ratio with the model framed correctly, where the rules differ by garment: a top is framed to the upper body, trousers to the lower body, a full outfit to the whole figure. Done by hand this is high-volume post-processing that gates every image before it can reach a product page. I built an event-driven, serverless pipeline that automates both the decision and the crop: it fires whenever a studio photo lands in a cloud bucket, reads a pose code from the filename, resolves the garment's category from a product database, detects the model's pose, and emits a fixed-aspect-ratio, color-managed crop ready for the catalog. It ran in production for a German fashion e-commerce retailer, in daily use by around six photographers across three studios, cutting manual post-processing time by about 30 percent and removing roughly two FTE of manual cropping from the studio-to-catalog workflow.
- The interesting part was not detecting a person but deciding how to frame them, and doing it safely at production scale. The core of the system is a metadata-driven crop router that fuses two signals, an explicit pose code parsed from the filename and a live garment-category lookup against the product database, to select among four cropping strategies with explicit precedence and a confidence-based escape hatch: clear cases produce a single deterministic crop, while ambiguous ones produce both candidate crops and divert to a human-review folder, so reviewers only ever see the uncertain minority. The geometry is guarded rather than trusted blindly: each full-body crop re-measures its realized aspect ratio after clamping to the image bounds and falls back to a safe full-width crop for frame-edge subjects, within a ±0.01 tolerance. Output is color-managed with an embedded Adobe RGB profile at full JPEG quality for catalog fidelity, and the destination bucket's folder layout doubles as a triage and error dashboard. A companion function mirrors results into shared storage through a concurrent, recursive, idempotent sync.
- I later released a clean, genericized public version of the system on open infrastructure, with every employer-specific identifier and secret removed. It adds a visualization layer that makes the otherwise invisible logic legible: per-image pose-landmark overlays, the actual candidate crop boxes drawn on the frame with their realized aspect ratios, the router's decision annotated from its inputs, and the aspect-ratio guard shown engaging on a frame-edge case. It ships an offline demo that runs the full detection, routing, and crop path on a single image with no cloud access, a test suite covering the router precedence and the crop guard, and CI. The pose detection itself is a library call rather than a custom model; the contribution is the data-driven framing decision, the safety controls around it, and the operational engineering that made it dependable in a real studio workflow.

**Stack:** Python, Google Cloud Functions (Gen2), Cloud Storage, BigQuery, Secret Manager, MediaPipe Pose, OpenCV, NumPy, Pillow

**Link:** https://github.com/ritvikmaini/posecropper

**Attachments:** Project Slides (/pose-cropper.pdf)

### Product Image Generation Pipeline
*2025*

- Online stores need clean product-only packshots, but producing them traditionally means re-shooting each garment in a studio or hand-retouching model photos, both slow and expensive. This pipeline removes that step entirely: it generates invisible-mannequin packshots directly from existing model-worn images using OpenAI image models, faithfully preserving prints, trims, and labels. The intelligence is in what it chooses to generate. BigQuery business rules target only items that are in stock and actually missing a packshot, then rank the available reference photos to pick the best source, so generation effort lands only where it drives sales. Supporting stages handle image download, model-versus-product sorting, background removal, and aspect-ratio conformance to webshop spec.
- Eliminated the studio reshoot as a prerequisite for catalog imagery, generating publication-ready packshots on demand from photos the business already owned. Across a 32,000+ article catalog, a single run could surface and fill hundreds of missing images at once, with one backfill query alone identifying 964 articles ready for generation. A manual, photographer-dependent bottleneck became a self-service batch job.

**Stack:** Python, OpenAI gpt-image-1, BigQuery, Google Cloud Vision, rembg, OpenCV, Pillow

### Multilingual Product Description Pipeline
*2025*

- Built a multilingual (EN/DE/FR/NL/SV) product description engine on the OpenAI Responses API that writes bullets and descriptions at roughly 1,000 articles per run. A composable BigQuery builder finds exactly the products missing copy in each language and ranks them by live stock, so the model writes only what is both absent and commercially relevant. Per-call Pydantic schema factories force validated structured output instead of fragile text parsing, while a per-language prompt system enforces house style through blocklists, negation regex, and caps that strip colors, percentages, and fabric weights. A layered retry path even falls back to text-only when an image input times out.
- Replaced agency and per-language translation work with an in-house pipeline that produces import-ready PIM files across five markets in a single run. Because it targets only missing content ranked by live stock, every run closes real catalog gaps instead of regenerating copy that already exists, estimated to save about EUR 10k/year in copywriting cost.

**Stack:** Python, OpenAI Responses API, Pydantic, BigQuery, pandas, tenacity

### Catalog Data Governance Pipeline
*2025*

- This engine powered the data governance behind three B2B webshops, a core line of the business, deciding which products go live, which come down, and how the assortment is categorized and refreshed. A blocker engine evaluates 10+ eligibility rules per article (stock, image presence, price sanity, brand eligibility, lifecycle status), while a category rule engine computes the exact add and remove deltas across Men, Women, Kids, Accessories, and Sales. It generates the SAP attribute-flag import files and Pimcore category updates that publish, remove, and re-flag articles in bulk, drives new-drop and topseller rotation from a rolling sales window, and ages out stale lifecycle tags automatically.
- Ran live catalog operations across three B2B webshops at 200,000+ SKUs, replacing recurring manual merchandising review with automated, rule-driven runs. The pipeline proved durable enough to be extended to five B2C webshops as a pilot and then absorbed into the company's core onboarding architecture, with the production automation built on the backbone of this codebase. It also produced Power BI and matplotlib/seaborn reporting that gave C-level leadership, sales teams, and other stakeholders a single view of catalog health, blocker distribution, and assortment changes.

**Stack:** Python, BigQuery, pandas, SAP Business One, Pimcore, Power BI

### Touch-recognition
*2024*

Real-time multitouch blob tracker that turns a camera feed into TUIO cursor events. Uses an OpenCV pipeline (background subtraction, high-pass thresholding, contour/ellipse fitting) to detect fingertips, tracks them across frames with stable IDs via nearest-neighbor matching, and streams them as TUIO 1.1 cursors over OSC - a drop-in touch source for interactive tables and TUIO-compatible apps.

**Stack:** Python, OpenCV, NumPy, TUIO/OSC

**Link:** https://github.com/ritvikmaini/Touch-recognition

### Kaggle Challenges

#### Tecator - Meat Fat Content Regression
*Cross-validated RMSE: 0.74 (R²: 0.996)*

A leak-free chemometric regression pipeline for the Tecator NIR benchmark (OpenML 505), predicting meat fat content (%) from 100-channel near-infrared spectra. Built around domain-specific spectral preprocessing (Savitzky-Golay 2nd derivatives, SNV, MSC), a Gaussian Process model on derivative spectra, and a stacking ensemble across 11 pipelines - evaluated with repeated stratified cross-validation to reach best-in-class accuracy, beating the classic neural-net benchmark.

- Stack: Python, scikit-learn, NumPy, pandas, SciPy, Matplotlib, seaborn, Gaussian Process Regression, PLS, Kernel Ridge, stacking ensemble, Savitzky-Golay / SNV / MSC spectral preprocessing
- [Notebook](https://github.com/ritvikmaini/Tecator-Meat-Classification)

#### Digit Recognizer - MNIST
*Held-out validation accuracy: 0.9955*

A convolutional neural-network ensemble for the Kaggle Digit Recognizer (MNIST) competition, rebuilt around two silent bugs that capped the baseline - a double normalization that divided pixels by 255 twice and a no-op shuffle that ran after the split was fixed. The corrected pipeline pairs single normalization and a stratified split with BatchNorm, stride-2 downsampling, dropout, and label-preserving augmentation, then averages three independently seeded CNNs - lifting held-out accuracy from ~97.7% to 99.55% (~5× lower error), with a documented path to ~99.7%.

- Stack: Python, TensorFlow, Keras, NumPy, pandas, scikit-learn, CNN ensemble, data augmentation
- [Notebook](https://github.com/ritvikmaini/OCR-Digit-Recognizer)

#### TMDB Box Office Prediction
*Cross-validated RMSLE: 2.064*

A gradient-boosting ensemble for the Kaggle TMDB Box Office Prediction competition, built around a corrected RMSLE objective - the baseline trained on raw revenue while the metric is logarithmic, so v2 trains on log1p(revenue), the single largest fix. Pairs leakage-free feature engineering (JSON mining of cast/crew/genre counts, inflation and interaction features computed without target leakage) with a 5-fold out-of-fold protocol benchmarking tuned LightGBM, XGBoost, and CatBoost - cutting RMSLE ~22% and exposing the wrong-objective and overfit-encoding traps that establish ~2.0 as the honest provided-data ceiling.

- Stack: pandas, NumPy, scikit-learn, LightGBM, XGBoost, CatBoost, out-of-fold cross-validation, ridge stacking ensemble, log-target transform
- [Notebook](https://github.com/ritvikmaini/TMDB-Box-Office-Prediction)

#### Titanic - Machine Learning from Disaster
*Cross-validated accuracy: 0.851*

A stacking ensemble pipeline for the Kaggle Titanic competition, built around leak-free feature engineering (leave-one-out group survival encoding, data-driven K-means groupings) and Bayesian hyperparameter tuning across six diverse base learners - near the practical ML ceiling for this dataset.

- Stack: Python, scikit-learn, NumPy, pandas, XGBoost, LightGBM, CatBoost, Optuna, SHAP, stacking ensemble, leave-one-out target encoding, K-means feature grouping
- [Notebook](https://github.com/ritvikmaini/Titanic-Classification)

#### Beer Consumption - São Paulo
*Cross-validated R²: 0.704 (RMSE ≈ 2.34 L)*

A rigorous, reproducible regression pipeline for the Kaggle Beer Consumption - São Paulo dataset, built around leakage-free feature engineering (no target-derived rolling features, weekend×temperature interactions, cyclical month encoding) and a unified 5-fold cross-validation protocol that fairly benchmarks four tuned linear models against three tree ensembles. Establishes that a GridSearch-tuned Lasso is the honest practical ceiling for this 365-row dataset - and that tree ensembles overfit and score lower - exposing the target-leakage and lucky-split traps that inflate naïve solutions.

- Stack: Python, pandas, NumPy, scikit-learn, LinearRegression, Ridge, Lasso, ElasticNet, RandomForest, GradientBoosting, HistGradientBoosting, Pipeline, StandardScaler, GridSearchCV, KFold CV, Matplotlib, seaborn, Jupyter
- [Notebook](https://github.com/ritvikmaini/Beer-Consumption-Sao-Paulo)

---

## Skills

### Machine Learning & Modeling
scikit-learn · PyTorch · TensorFlow · LightGBM · XGBoost · CatBoost · Optuna · SHAP · hdbscan · Time-Series Forecasting · Foundation Models · TiRex / tirex-ts · Ensemble & Statistical Methods · Stacking Ensembles · Out-of-Fold Cross-Validation · Gaussian Process Regression · Kernel Ridge · PLS · Linear Regression · Ridge · Lasso · ElasticNet · Random Forest · Gradient Boosting · HistGradient Boosting · UMAP · PCA · Leave-One-Out Target Encoding · K-Means Feature Grouping · Log-Target Transform · Spectral Preprocessing (Savitzky-Golay / SNV / MSC) · Exploratory Data Analysis

### Generative AI & LLMs
OpenAI Responses API · OpenAI gpt-image-1 · LLMs & RAG · Pydantic

### Computer Vision
OpenCV · InsightFace / ArcFace · MediaPipe Pose · Google Cloud Vision · Pillow · rembg

### Data, Cloud & Infrastructure
BigQuery · DuckDB · PostgreSQL · Cloud Storage · Cloud Functions (Gen2) · Secret Manager · Vertex AI · AWS (Lambda, S3, DynamoDB) · Apache Airflow · Docker · Data Pipeline & ETL Design · SEC EDGAR XBRL · yfinance · FRED · SAP Business One · Pimcore · Power BI

### Languages, Libraries & Tools
Python · SQL · C++ · pandas · NumPy · SciPy · Matplotlib · seaborn · Jupyter · Git · REST APIs · pytest · tenacity · Playwright · TUIO/OSC · Agile (Scrum)
