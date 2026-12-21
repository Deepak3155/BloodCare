
# #!/usr/bin/env python3

# """
# Donor Availability Model Comparison
# Dataset: Blood Transfusion Service Center (UCI ID: 176)

# Models:
# 1. Logistic Regression
# 2. Random Forest
# 3. Gradient Boosting

# Output:
# 1. Model performance comparison
# 2. results.csv
# 3. LaTeX table rows
# """

# import pandas as pd

# from ucimlrepo import fetch_ucirepo

# from sklearn.model_selection import (
#     train_test_split,
#     StratifiedKFold,
#     cross_val_predict
# )

# from sklearn.preprocessing import StandardScaler
# from sklearn.pipeline import make_pipeline

# from sklearn.linear_model import LogisticRegression

# from sklearn.ensemble import (
#     RandomForestClassifier,
#     GradientBoostingClassifier
# )

# from sklearn.metrics import (
#     accuracy_score,
#     precision_score,
#     recall_score,
#     f1_score,
#     roc_auc_score
# )

# SEED = 42


# def main():

#     # STEP 1: Fetch dataset directly from UCI
#     print("Downloading Blood Transfusion dataset from UCI...")

#     blood_transfusion_service = fetch_ucirepo(id=176)

#     # STEP 2: Extract features and target
#     X = blood_transfusion_service.data.features
#     y = blood_transfusion_service.data.targets

#     # Convert target into a single Series
#     y = y.iloc[:, 0].astype(int)

#     print("\nDataset downloaded successfully!")
#     print("Total records:", len(X))
#     print("Features:", list(X.columns))

#     print(
#         f"Positive records: {int(y.sum())} "
#         f"| Positive rate: {y.mean():.3f}"
#     )

#     # STEP 3: Split dataset into training and testing
#     Xtr, Xte, ytr, yte = train_test_split(
#         X,
#         y,
#         test_size=0.2,
#         stratify=y,
#         random_state=SEED
#     )

#     print("\nTraining records:", len(Xtr))
#     print("Testing records:", len(Xte))

#     # STEP 4: Define machine learning models
#     models = {

#         "Logistic Regression": make_pipeline(
#             StandardScaler(),
#             LogisticRegression(
#                 max_iter=1000,
#                 class_weight="balanced"
#             )
#         ),

#         "Random Forest": RandomForestClassifier(
#             n_estimators=300,
#             class_weight="balanced",
#             random_state=SEED
#         ),

#         "Gradient Boosting": GradientBoostingClassifier(
#             random_state=SEED
#         )
#     }

#     # STEP 5: Evaluate models
#     rows = []

#     cv = StratifiedKFold(
#         n_splits=5,
#         shuffle=True,
#         random_state=SEED
#     )

#     print("\nEvaluating models...\n")

#     for name, model in models.items():

#         # Train model
#         model.fit(Xtr, ytr)

#         # Test predictions
#         predictions = model.predict(Xte)
#         probabilities = model.predict_proba(Xte)[:, 1]

#         # Five-fold cross-validation predictions
#         cv_probabilities = cross_val_predict(
#             model,
#             X,
#             y,
#             cv=cv,
#             method="predict_proba"
#         )[:, 1]

#         cv_auc = roc_auc_score(y, cv_probabilities)

#         # Store evaluation metrics
#         rows.append({

#             "Model": name,

#             "Accuracy": accuracy_score(
#                 yte, predictions
#             ),

#             "Precision": precision_score(
#                 yte, predictions, zero_division=0
#             ),

#             "Recall": recall_score(
#                 yte, predictions, zero_division=0
#             ),

#             "F1-Score": f1_score(
#                 yte, predictions, zero_division=0
#             ),

#             "ROC-AUC": roc_auc_score(
#                 yte, probabilities
#             ),

#             "CV-AUC": cv_auc
#         })

#     # STEP 6: Display results
#     results = pd.DataFrame(rows)

#     print("\n========== MODEL COMPARISON ==========\n")

#     print(results.round(3).to_string(index=False))

#     # STEP 7: Save results into CSV
#     results.to_csv("results.csv", index=False)

#     print("\nResults saved successfully in results.csv")

#     # STEP 8: Generate LaTeX table rows
#     print("\n========== LATEX TABLE ROWS ==========\n")

#     for _, row in results.iterrows():

#         print(
#             f"{row['Model']} & "
#             f"{row['Accuracy']:.3f} & "
#             f"{row['Precision']:.3f} & "
#             f"{row['Recall']:.3f} & "
#             f"{row['F1-Score']:.3f} & "
#             f"{row['ROC-AUC']:.3f} \\\\"
#         )

#     print("\n========== EVALUATION COMPLETED ==========")


# if __name__ == "__main__":
#     main()





#!/usr/bin/env python3
"""
BloodCare Donor Matching Model Comparison

Dataset:
donor_recipient_matching_dataset.csv

Models:
1. Logistic Regression
2. Random Forest
3. Gradient Boosting

Output:
1. Model performance comparison
2. results.csv
3. LaTeX table rows
"""

import pandas as pd
from pathlib import Path

from sklearn.model_selection import StratifiedKFold, cross_val_predict
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import StandardScaler, OneHotEncoder
from sklearn.pipeline import Pipeline
from sklearn.impute import SimpleImputer

from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import (
    RandomForestClassifier,
    GradientBoostingClassifier
)

from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    roc_auc_score
)

SEED = 42

# STEP 1: Dataset path
BASE_DIR = Path(__file__).resolve().parent
DATASET_PATH = BASE_DIR / "donor_recipient_matching_dataset.csv"

TARGET = "historical_donation_response"
SPLIT_COLUMN = "split"


def main():

    # STEP 2: Load CSV dataset
    print("Loading BloodCare dataset...")

    if not DATASET_PATH.exists():
        raise FileNotFoundError(
            f"Dataset not found: {DATASET_PATH}\n"
            "Keep CSV in the same folder as this Python file."
        )

    data = pd.read_csv(DATASET_PATH)

    print("\nDataset loaded successfully!")
    print("Total records:", len(data))

    # STEP 3: Select input features
    categorical_features = [
        "donor_blood_group",
        "recipient_blood_group"
    ]

    numerical_features = [
        "donor_age_years",
        "hemoglobin_g_dl",
        "recency_months",
        "frequency_total_donations",
        "distance_km",
        "eligible_by_sample_rule",
        "blood_group_compatible"
    ]

    feature_columns = categorical_features + numerical_features

    required_columns = feature_columns + [TARGET, SPLIT_COLUMN]
    missing = [col for col in required_columns if col not in data.columns]

    if missing:
        raise ValueError(f"Missing columns: {missing}")

    X = data[feature_columns].copy()
    y = data[TARGET].astype(int)

    print("Features:", feature_columns)
    print("Positive records:", int(y.sum()))
    print("Negative records:", int((y == 0).sum()))
    print(f"Positive rate: {y.mean():.3f}")

    # STEP 4: Preprocessing
    numeric_pipeline = Pipeline(steps=[
        ("imputer", SimpleImputer(strategy="median")),
        ("scaler", StandardScaler())
    ])

    categorical_pipeline = Pipeline(steps=[
        ("imputer", SimpleImputer(strategy="most_frequent")),
        ("encoder", OneHotEncoder(handle_unknown="ignore"))
    ])

    preprocessor = ColumnTransformer(
        transformers=[
            ("numeric", numeric_pipeline, numerical_features),
            ("categorical", categorical_pipeline, categorical_features)
        ]
    )

    # STEP 5: Use predefined train/test split from CSV
    train_mask = data[SPLIT_COLUMN] == "train"
    test_mask = data[SPLIT_COLUMN] == "test"

    X_train, X_test = X[train_mask], X[test_mask]
    y_train, y_test = y[train_mask], y[test_mask]

    print("\nTraining records:", len(X_train))
    print("Testing records:", len(X_test))
    print("Training positive records:", int(y_train.sum()))
    print("Testing positive records:", int(y_test.sum()))

    # STEP 6: Define ML models
    models = {
        "Logistic Regression": Pipeline(steps=[
            ("preprocessor", preprocessor),
            ("classifier", LogisticRegression(
                max_iter=2000,
                class_weight="balanced",
                random_state=SEED
            ))
        ]),

        "Random Forest": Pipeline(steps=[
            ("preprocessor", preprocessor),
            ("classifier", RandomForestClassifier(
                n_estimators=300,
                class_weight="balanced",
                random_state=SEED
            ))
        ]),

        "Gradient Boosting": Pipeline(steps=[
            ("preprocessor", preprocessor),
            ("classifier", GradientBoostingClassifier(
                random_state=SEED
            ))
        ])
    }

    # STEP 7: Cross-validation setup
    cv = StratifiedKFold(
        n_splits=5,
        shuffle=True,
        random_state=SEED
    )

    rows = []

    print("\nEvaluating models...\n")

    # STEP 8: Model evaluation
    for name, model in models.items():

        print("Training:", name)

        model.fit(X_train, y_train)

        predictions = model.predict(X_test)
        probabilities = model.predict_proba(X_test)[:, 1]

        # Five-fold cross-validation on full dataset
        cv_probabilities = cross_val_predict(
            model,
            X,
            y,
            cv=cv,
            method="predict_proba",
            n_jobs=-1
        )[:, 1]

        cv_auc = roc_auc_score(y, cv_probabilities)

        rows.append({
            "Model": name,
            "Accuracy": accuracy_score(y_test, predictions),
            "Precision": precision_score(
                y_test, predictions, zero_division=0
            ),
            "Recall": recall_score(
                y_test, predictions, zero_division=0
            ),
            "F1-Score": f1_score(
                y_test, predictions, zero_division=0
            ),
            "ROC-AUC": roc_auc_score(y_test, probabilities),
            "CV-AUC": cv_auc
        })

    # STEP 9: Display results
    results = pd.DataFrame(rows)

    print("\n========== MODEL COMPARISON ==========\n")
    print(results.round(3).to_string(index=False))

    # STEP 10: Save results CSV
    output_path = BASE_DIR / "results.csv"
    results.to_csv(output_path, index=False)

    print("\nResults saved successfully!")
    print("File:", output_path)

    # STEP 11: Generate LaTeX table rows
    print("\n========== LATEX TABLE ROWS ==========\n")

    for _, row in results.iterrows():
        print(
            f"{row['Model']} & "
            f"{row['Accuracy']:.3f} & "
            f"{row['Precision']:.3f} & "
            f"{row['Recall']:.3f} & "
            f"{row['F1-Score']:.3f} & "
            f"{row['ROC-AUC']:.3f} \\\\"
        )

    print("\n========== EVALUATION COMPLETED ==========")
    print(
        "\nNOTE: Results are based on a synthetic dataset, "
        "not real-world donor records."
    )


if __name__ == "__main__":
    main()