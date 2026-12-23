
# #!/usr/bin/env python3
# """
# BloodCare - Blood Demand Forecasting Evaluation

# Usage:
#     python demand_forecast_eval.py demand.csv

#     Optional:
#     python demand_forecast_eval.py demand.csv --dayfirst
#     python demand_forecast_eval.py demand.csv --same-day

# Target:
#     units_required

# Models:
#     1. Naive - Previous Week Demand
#     2. Previous Day Prediction
#     3. Ridge Regression
#     4. Random Forest
#     5. Gradient Boosting

# Evaluation:
#     MAE, RMSE, sMAPE, R2

# Chronological 80:20 train-test split.
# """

# import argparse
# import sys
# import numpy as np
# import pandas as pd

# from sklearn.compose import ColumnTransformer
# from sklearn.ensemble import (
#     GradientBoostingRegressor,
#     RandomForestRegressor
# )
# from sklearn.impute import SimpleImputer
# from sklearn.linear_model import Ridge
# from sklearn.metrics import (
#     mean_absolute_error,
#     mean_squared_error,
#     r2_score
# )
# from sklearn.pipeline import Pipeline
# from sklearn.preprocessing import OneHotEncoder, StandardScaler


# SEED = 42
# TARGET = "units_required"


# # Categorical features
# CATEGORICAL = [
#     "hospital_id",
#     "blood_group",
#     "blood_component",
#     "area",
#     "month"
# ]


# # Features assumed to be available at forecast time
# KNOWN_IN_ADVANCE = [
#     "previous_day_prediction",
#     "previous_week_demand",
#     "available_units",
#     "expiry_units"
# ]


# # Same-day information: excluded by default
# SAME_DAY = [
#     "units_issued",
#     "units_consumed",
#     "emergency_requests"
# ]


# def smape(y, prediction):

#     y = np.asarray(y, dtype=float)
#     prediction = np.asarray(prediction, dtype=float)

#     denominator = np.abs(y) + np.abs(prediction)

#     values = np.divide(
#         2 * np.abs(y - prediction),
#         denominator,
#         out=np.zeros_like(denominator),
#         where=denominator != 0
#     )

#     return float(np.mean(values) * 100)


# def calculate_metrics(y, prediction):

#     return {
#         "MAE": mean_absolute_error(y, prediction),
#         "RMSE": np.sqrt(
#             mean_squared_error(y, prediction)
#         ),
#         "sMAPE": smape(y, prediction),
#         "R2": r2_score(y, prediction)
#     }


# def main():

#     parser = argparse.ArgumentParser()

#     parser.add_argument("csv")

#     parser.add_argument(
#         "--same-day",
#         action="store_true",
#         help="Include same-day features for leakage comparison only"
#     )

#     parser.add_argument(
#         "--dayfirst",
#         action="store_true",
#         help="Date format is DD-MM-YYYY"
#     )

#     args = parser.parse_args()

#     # -------------------------------------------------
#     # 1. LOAD DATASET
#     # -------------------------------------------------

#     try:
#         df = pd.read_csv(
#             args.csv,
#             encoding="utf-8-sig"
#         )
#     except Exception as error:
#         sys.exit(f"Error loading CSV: {error}")

#     # -------------------------------------------------
#     # 2. NORMALIZE COLUMN NAMES
#     # -------------------------------------------------

#     df.columns = (
#         df.columns.astype(str)
#         .str.replace("\ufeff", "", regex=False)
#         .str.strip()
#         .str.lower()
#         .str.replace(r"\s+", "_", regex=True)
#     )

#     # Fix singular/plural column-name differences
#     df = df.rename(columns={
#         "unit_required": "units_required",
#         "unit_issued": "units_issued",
#         "unit_consumed": "units_consumed",
#         "emergency_request": "emergency_requests",
#         "expiry_unit": "expiry_units",
#         "available_unit": "available_units"
#     })

#     print("\nDataset columns:")
#     print(df.columns.tolist())

#     # -------------------------------------------------
#     # 3. CHECK REQUIRED COLUMNS
#     # -------------------------------------------------

#     required = [
#         "hospital_id",
#         "date",
#         "blood_group",
#         "blood_component",
#         "area",
#         "month",
#         "previous_day_prediction",
#         "units_issued",
#         "units_consumed",
#         "emergency_requests",
#         "previous_week_demand",
#         "available_units",
#         "expiry_units",
#         TARGET
#     ]

#     missing = [
#         col for col in required
#         if col not in df.columns
#     ]

#     if missing:
#         sys.exit(
#             f"\nMissing columns: {missing}\n"
#             "Please check your CSV header."
#         )

#     # -------------------------------------------------
#     # 4. DATE AND TARGET CLEANING
#     # -------------------------------------------------

#     df["date"] = pd.to_datetime(
#         df["date"],
#         errors="coerce",
#         dayfirst=args.dayfirst
#     )

#     df[TARGET] = pd.to_numeric(
#         df[TARGET],
#         errors="coerce"
#     )

#     df = df.dropna(
#         subset=["date", TARGET]
#     ).copy()

#     if df.empty:
#         sys.exit("No valid records found after cleaning.")

#     # -------------------------------------------------
#     # 5. CONVERT NUMERIC FEATURES
#     # -------------------------------------------------

#     numeric_candidates = (
#         KNOWN_IN_ADVANCE + SAME_DAY
#     )

#     for col in numeric_candidates:

#         df[col] = pd.to_numeric(
#             df[col],
#             errors="coerce"
#         )

#     # -------------------------------------------------
#     # 6. DATE FEATURES
#     # -------------------------------------------------

#     df["dayofweek"] = df["date"].dt.dayofweek

#     # Month is categorical
#     df["month"] = (
#         df["month"]
#         .fillna(df["date"].dt.strftime("%B"))
#         .astype(str)
#     )

#     # Clean categorical values
#     for col in CATEGORICAL:

#         df[col] = (
#             df[col]
#             .fillna("Unknown")
#             .astype(str)
#         )

#     # Sort records by date
#     df = df.sort_values(
#         "date"
#     ).reset_index(drop=True)

#     # -------------------------------------------------
#     # 7. FEATURE SELECTION
#     # -------------------------------------------------

#     num = [
#         col for col in KNOWN_IN_ADVANCE
#         if col in df.columns
#     ]

#     num.append("dayofweek")

#     if args.same_day:

#         num += [
#             col for col in SAME_DAY
#             if col in df.columns
#         ]

#         print(
#             "\nWARNING: Same-day features included."
#             "\nThis result may contain data leakage."
#             "\nDo not report it as a valid forecast."
#         )

#     cat = [
#         col for col in CATEGORICAL
#         if col in df.columns
#     ]

#     features = num + cat

#     print("\nTotal records:", len(df))

#     print(
#         "Date range:",
#         df["date"].min().date(),
#         "to",
#         df["date"].max().date()
#     )

#     print("\nNumeric features:", num)
#     print("Categorical features:", cat)

#     # -------------------------------------------------
#     # 8. CHRONOLOGICAL TRAIN-TEST SPLIT
#     # -------------------------------------------------

#     unique_dates = np.sort(
#         df["date"].unique()
#     )

#     if len(unique_dates) < 2:
#         sys.exit(
#             "At least two unique dates are required."
#         )

#     cutoff_index = int(
#         0.8 * len(unique_dates)
#     )

#     cutoff_index = min(
#         max(cutoff_index, 1),
#         len(unique_dates) - 1
#     )

#     cutoff = unique_dates[cutoff_index]

#     train = df[
#         df["date"] < cutoff
#     ].copy()

#     test = df[
#         df["date"] >= cutoff
#     ].copy()

#     if train.empty or test.empty:
#         sys.exit(
#             "Train/test split produced an empty dataset."
#         )

#     X_train = train[features]
#     X_test = test[features]

#     y_train = train[TARGET].astype(float)
#     y_test = test[TARGET].astype(float)

#     print("\nTraining records:", len(train))
#     print("Testing records:", len(test))

#     print(
#         "Test period starts:",
#         pd.Timestamp(cutoff).date()
#     )

#     # -------------------------------------------------
#     # 9. DATA PREPROCESSING
#     # -------------------------------------------------

#     preprocessor = ColumnTransformer(
#         transformers=[

#             (
#                 "numeric",
#                 Pipeline([
#                     (
#                         "imputer",
#                         SimpleImputer(
#                             strategy="median"
#                         )
#                     ),
#                     (
#                         "scaler",
#                         StandardScaler()
#                     )
#                 ]),
#                 num
#             ),

#             (
#                 "categorical",
#                 Pipeline([
#                     (
#                         "imputer",
#                         SimpleImputer(
#                             strategy="most_frequent"
#                         )
#                     ),
#                     (
#                         "encoder",
#                         OneHotEncoder(
#                             handle_unknown="ignore"
#                         )
#                     )
#                 ]),
#                 cat
#             )
#         ]
#     )

#     # -------------------------------------------------
#     # 10. MACHINE LEARNING MODELS
#     # -------------------------------------------------

#     models = {

#         "Ridge Regression": Ridge(
#             alpha=1.0
#         ),

#         "Random Forest": RandomForestRegressor(
#             n_estimators=300,
#             random_state=SEED,
#             n_jobs=-1
#         ),

#         "Gradient Boosting": GradientBoostingRegressor(
#             random_state=SEED
#         )
#     }

#     results = []

#     # -------------------------------------------------
#     # 11. BASELINE MODELS
#     # -------------------------------------------------

#     baselines = [

#         (
#             "Naive - Previous Week Demand",
#             "previous_week_demand"
#         ),

#         (
#             "Previous Day Prediction",
#             "previous_day_prediction"
#         )
#     ]

#     for name, col in baselines:

#         prediction = test[col].fillna(
#             y_train.mean()
#         ).astype(float)

#         prediction = np.clip(
#             prediction,
#             0,
#             None
#         )

#         results.append({
#             "Model": name,
#             **calculate_metrics(
#                 y_test,
#                 prediction
#             )
#         })

#     # -------------------------------------------------
#     # 12. MACHINE LEARNING EVALUATION
#     # -------------------------------------------------

#     for name, model in models.items():

#         pipeline = Pipeline([
#             ("preprocessor", preprocessor),
#             ("model", model)
#         ])

#         pipeline.fit(
#             X_train,
#             y_train
#         )

#         prediction = pipeline.predict(
#             X_test
#         )

#         prediction = np.clip(
#             prediction,
#             0,
#             None
#         )

#         results.append({
#             "Model": name,
#             **calculate_metrics(
#                 y_test,
#                 prediction
#             )
#         })

#     # -------------------------------------------------
#     # 13. SAVE RESULTS
#     # -------------------------------------------------

#     result_df = pd.DataFrame(results)

#     result_df.to_csv(
#         "demand_results.csv",
#         index=False
#     )

#     print(
#         "\n========== FORECASTING RESULTS =========="
#     )

#     print(
#         result_df.round(3).to_string(
#             index=False
#         )
#     )

#     # -------------------------------------------------
#     # 14. LATEX TABLE
#     # -------------------------------------------------

#     print(
#         "\n========== LATEX TABLE ROWS =========="
#     )

#     for row in results:

#         print(
#             f"{row['Model']} & "
#             f"{row['MAE']:.2f} & "
#             f"{row['RMSE']:.2f} & "
#             f"{row['sMAPE']:.2f} & "
#             f"{row['R2']:.3f} \\\\"
#         )

#     print(
#         "\nTest target mean:",
#         round(y_test.mean(), 2)
#     )

#     print(
#         "Test target standard deviation:",
#         round(y_test.std(), 2)
#     )

#     print(
#         "\nResults saved to demand_results.csv"
#     )


# if __name__ == "__main__":
#     main()








#!/usr/bin/env python3
"""
BloodCare - Blood Demand Forecasting Evaluation

Usage:
    python demand_forecast_eval.py demand.csv

Optional:
    python demand_forecast_eval.py demand.csv --dayfirst
    python demand_forecast_eval.py demand.csv --same-day

Target:
    units_required

Models:
    1. Naive - Previous Week Demand
    2. Previous Day Prediction
    3. Ridge Regression
    4. Random Forest
    5. Gradient Boosting

Metrics:
    MAE, RMSE, sMAPE, R2

Split:
    Chronological 80:20 train-test split.
"""

import argparse
import sys
import numpy as np
import pandas as pd

from sklearn.compose import ColumnTransformer
from sklearn.ensemble import (
    RandomForestRegressor,
    GradientBoostingRegressor
)
from sklearn.impute import SimpleImputer
from sklearn.linear_model import Ridge
from sklearn.metrics import (
    mean_absolute_error,
    mean_squared_error,
    r2_score
)
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import (
    OneHotEncoder,
    StandardScaler
)


SEED = 42
TARGET = "units_required"


# Categorical features
CATEGORICAL = [
    "hospital_id",
    "blood_group",
    "blood_component",
    "area",
    "month"
]


# Features that must genuinely be available
# at the time the forecast is generated.
KNOWN_IN_ADVANCE = [
    "previous_day_prediction",
    "previous_week_demand",
    "available_units",
    "expiry_units"
]


# Same-day information.
# Excluded from normal forecasting by default.
SAME_DAY = [
    "units_issued",
    "units_consumed",
    "emergency_requests"
]


# -------------------------------------------------
# 1. EVALUATION METRICS
# -------------------------------------------------

def smape(y, prediction):

    y = np.asarray(y, dtype=float)
    prediction = np.asarray(prediction, dtype=float)

    denominator = np.abs(y) + np.abs(prediction)

    values = np.divide(
        2 * np.abs(y - prediction),
        denominator,
        out=np.zeros_like(denominator),
        where=denominator != 0
    )

    return float(np.mean(values) * 100)


def calculate_metrics(y, prediction):

    return {
        "MAE": mean_absolute_error(y, prediction),

        "RMSE": np.sqrt(
            mean_squared_error(y, prediction)
        ),

        "sMAPE": smape(y, prediction),

        "R2": r2_score(
            y,
            prediction
        ) if len(y) >= 2 else np.nan
    }


# -------------------------------------------------
# 2. MAIN FUNCTION
# -------------------------------------------------

def main():

    parser = argparse.ArgumentParser(
        description="BloodCare demand forecasting evaluation"
    )

    parser.add_argument(
        "csv",
        help="Input demand CSV file"
    )

    parser.add_argument(
        "--dayfirst",
        action="store_true",
        help="Date format is DD-MM-YYYY"
    )

    parser.add_argument(
        "--same-day",
        action="store_true",
        help="Include same-day features for leakage comparison only"
    )

    args = parser.parse_args()


    # -------------------------------------------------
    # 3. LOAD CSV
    # -------------------------------------------------

    try:

        df = pd.read_csv(
            args.csv,
            encoding="utf-8-sig"
        )

    except Exception as error:

        sys.exit(
            f"Error loading CSV: {error}"
        )


    if df.empty:

        sys.exit("CSV file is empty.")


    # -------------------------------------------------
    # 4. NORMALIZE COLUMN NAMES
    # -------------------------------------------------

    df.columns = (
        df.columns.astype(str)
        .str.replace("\ufeff", "", regex=False)
        .str.strip()
        .str.lower()
        .str.replace(r"\s+", "_", regex=True)
    )


    # Fix singular/plural column names
    df = df.rename(columns={

        "unit_required": "units_required",

        "unit_issued": "units_issued",

        "unit_consumed": "units_consumed",

        "emergency_request": "emergency_requests",

        "expiry_unit": "expiry_units",

        "available_unit": "available_units"

    })


    print("\n========== DATASET INFORMATION ==========")

    print("\nDataset columns:")

    print(df.columns.tolist())


    # -------------------------------------------------
    # 5. CHECK ESSENTIAL COLUMNS
    # -------------------------------------------------

    required = [
        "date",
        TARGET
    ]

    missing = [
        col for col in required
        if col not in df.columns
    ]

    if missing:

        sys.exit(
            f"Missing essential columns: {missing}"
        )


    # -------------------------------------------------
    # 6. DATE AND TARGET CLEANING
    # -------------------------------------------------

    df["date"] = pd.to_datetime(
        df["date"],
        errors="coerce",
        dayfirst=args.dayfirst
    )

    df[TARGET] = pd.to_numeric(
        df[TARGET],
        errors="coerce"
    )

    initial_rows = len(df)

    df = df.dropna(
        subset=["date", TARGET]
    ).copy()

    # Demand cannot be negative
    df = df[df[TARGET] >= 0].copy()

    removed_rows = initial_rows - len(df)

    print("\nInvalid rows removed:", removed_rows)

    if df.empty:

        sys.exit(
            "No valid date and target records found."
        )


    # -------------------------------------------------
    # 7. CONVERT AVAILABLE NUMERIC FEATURES
    # -------------------------------------------------

    numeric_candidates = (
        KNOWN_IN_ADVANCE + SAME_DAY
    )

    available_numeric = [
        col for col in numeric_candidates
        if col in df.columns
    ]

    for col in available_numeric:

        df[col] = pd.to_numeric(
            df[col],
            errors="coerce"
        )


    # -------------------------------------------------
    # 8. DATE FEATURES
    # -------------------------------------------------

    df["dayofweek"] = df["date"].dt.dayofweek

    # Use month from date if CSV month is absent
    if "month" not in df.columns:

        df["month"] = df["date"].dt.strftime("%B")

    else:

        df["month"] = (
            df["month"]
            .fillna(df["date"].dt.strftime("%B"))
            .astype(str)
        )


    # Clean available categorical features
    available_categorical = [
        col for col in CATEGORICAL
        if col in df.columns
    ]

    for col in available_categorical:

        df[col] = (
            df[col]
            .fillna("Unknown")
            .astype(str)
        )


    # -------------------------------------------------
    # 9. SORT DATA CHRONOLOGICALLY
    # -------------------------------------------------

    df = df.sort_values(
        "date"
    ).reset_index(drop=True)


    # -------------------------------------------------
    # 10. SELECT FEATURES
    # -------------------------------------------------

    num = [
        col for col in KNOWN_IN_ADVANCE
        if col in df.columns
    ]

    num.append("dayofweek")


    if args.same_day:

        same_day_features = [
            col for col in SAME_DAY
            if col in df.columns
        ]

        num += same_day_features

        print(
            "\nWARNING: Same-day features included."
            "\nThis is only a leakage comparison."
            "\nDo not report this as a valid forecasting result."
        )


    cat = [
        col for col in CATEGORICAL
        if col in df.columns
    ]

    features = num + cat


    if not features:

        sys.exit(
            "No usable input features found."
        )


    print("\nTotal records:", len(df))

    print(
        "Date range:",
        df["date"].min().date(),
        "to",
        df["date"].max().date()
    )

    print("\nNumeric features:", num)

    print("Categorical features:", cat)


    # -------------------------------------------------
    # 11. CHRONOLOGICAL TRAIN-TEST SPLIT
    # -------------------------------------------------

    unique_dates = np.sort(
        df["date"].unique()
    )

    if len(unique_dates) < 2:

        sys.exit(
            "At least two unique dates are required."
        )


    cutoff_index = int(
        0.8 * len(unique_dates)
    )

    cutoff_index = min(
        max(cutoff_index, 1),
        len(unique_dates) - 1
    )

    cutoff = unique_dates[cutoff_index]


    train = df[
        df["date"] < cutoff
    ].copy()

    test = df[
        df["date"] >= cutoff
    ].copy()


    if train.empty or test.empty:

        sys.exit(
            "Train/test split produced an empty dataset."
        )


    X_train = train[features]

    X_test = test[features]

    y_train = train[TARGET].astype(float)

    y_test = test[TARGET].astype(float)


    print("\n========== TRAIN TEST SPLIT ==========")

    print("Training records:", len(train))

    print("Testing records:", len(test))

    print(
        "Test period starts:",
        pd.Timestamp(cutoff).date()
    )


    # -------------------------------------------------
    # 12. PREPROCESSING
    # -------------------------------------------------

    preprocessor = ColumnTransformer(

        transformers=[

            (
                "numeric",

                Pipeline([

                    (
                        "imputer",
                        SimpleImputer(
                            strategy="median"
                        )
                    ),

                    (
                        "scaler",
                        StandardScaler()
                    )

                ]),

                num
            ),

            (
                "categorical",

                Pipeline([

                    (
                        "imputer",
                        SimpleImputer(
                            strategy="most_frequent"
                        )
                    ),

                    (
                        "encoder",
                        OneHotEncoder(
                            handle_unknown="ignore"
                        )
                    )

                ]),

                cat
            )

        ]
    )


    # -------------------------------------------------
    # 13. MACHINE LEARNING MODELS
    # -------------------------------------------------

    models = {

        "Ridge Regression": Ridge(
            alpha=1.0
        ),

        "Random Forest": RandomForestRegressor(
            n_estimators=300,
            random_state=SEED,
            n_jobs=-1
        ),

        "Gradient Boosting": GradientBoostingRegressor(
            random_state=SEED
        )

    }


    results = []


    # -------------------------------------------------
    # 14. BASELINE EVALUATION
    # -------------------------------------------------

    print("\n========== BASELINE EVALUATION ==========")


    baselines = [

        (
            "Naive - Previous Week Demand",
            "previous_week_demand"
        ),

        (
            "Previous Day Prediction",
            "previous_day_prediction"
        )

    ]


    for name, col in baselines:

        if col not in test.columns:

            print(
                f"Skipping {name}: column not available."
            )

            continue


        prediction = test[col].fillna(
            y_train.mean()
        ).astype(float)


        prediction = np.clip(
            prediction,
            0,
            None
        )


        results.append({

            "Model": name,

            **calculate_metrics(
                y_test,
                prediction
            )

        })


    # -------------------------------------------------
    # 15. MACHINE LEARNING EVALUATION
    # -------------------------------------------------

    print("\n========== MACHINE LEARNING EVALUATION ==========")


    for name, model in models.items():

        pipeline = Pipeline([

            (
                "preprocessor",
                preprocessor
            ),

            (
                "model",
                model
            )

        ])


        pipeline.fit(
            X_train,
            y_train
        )


        prediction = pipeline.predict(
            X_test
        )


        prediction = np.clip(
            prediction,
            0,
            None
        )


        results.append({

            "Model": name,

            **calculate_metrics(
                y_test,
                prediction
            )

        })


        print(
            f"{name}: evaluation completed."
        )


    # -------------------------------------------------
    # 16. RESULTS TABLE
    # -------------------------------------------------

    result_df = pd.DataFrame(results)


    print("\n========== FORECASTING RESULTS ==========")

    print(
        result_df.round(3).to_string(
            index=False
        )
    )


    # -------------------------------------------------
    # 17. SAVE RESULTS
    # -------------------------------------------------

    result_df.to_csv(
        "demand_results.csv",
        index=False
    )


    # -------------------------------------------------
    # 18. LATEX TABLE ROWS
    # -------------------------------------------------

    print("\n========== LATEX TABLE ROWS ==========")


    for row in results:

        print(

            f"{row['Model']} & "

            f"{row['MAE']:.2f} & "

            f"{row['RMSE']:.2f} & "

            f"{row['sMAPE']:.2f} & "

            f"{row['R2']:.3f} \\\\"

        )


    # -------------------------------------------------
    # 19. FINAL SUMMARY
    # -------------------------------------------------

    print(
        "\nTest target mean:",
        round(y_test.mean(), 2)
    )

    print(
        "Test target standard deviation:",
        round(y_test.std(), 2)
    )

    print(
        "\nResults saved to demand_results.csv"
    )


if __name__ == "__main__":

    main()
