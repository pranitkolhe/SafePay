# PaySim dataset

Uploaded 2026-12-06: `paysim dataset.csv` (493,534,783 bytes) — the
PaySim simulated mobile-money data from
https://www.kaggle.com/datasets/mtalaltariq/paysim-data
(original file name `PS_20174392719_1491204439457_log.csv`), about 6.3M
rows with fraud labels.

Phase B training (`services/fraud-model/train.py`) reads the largest
*.csv in this folder. Nothing in the app reads this folder at runtime.
