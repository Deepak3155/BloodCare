# import argparse
# import sys
# import numpy as np
# import pandas as pd

# from sklearn.impute import SimpleImputer
# from sklearn.model_selection import (
#     train_test_split,
#     StratifiedKFold,
#     cross_val_predict
# )
# from sklearn.pipeline import make_pipeline
# from sklearn.preprocessing import StandardScaler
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


# # ============================================================
# # 1. CONFIGURATION
# # ============================================================

# SEED = 42

# # Configurable basic screening thresholds.
# # Verify these against applicable blood-donation guidelines
# # before using them in a clinical workflow.

# MIN_AGE = 18
# MAX_AGE = 65
# MIN_WEIGHT_KG = 50
# MIN_HB = 12.5
# MIN_DAYS_SINCE_LAST = 90

# # Combined ranking weights
# W_AVAIL = 0.60
# W_NEAR = 0.40

# YES = {
#     "yes", "y", "true", "1",
#     "available", "consented"
# }

# HEALTHY = {
#     "no", "none", "false", "0",
#     "healthy", "no condition",
#     "no medical condition",
#     "no known medical condition",
#     "none reported"
# }

# FEATURES = [
#     "age",
#     "total_donations",
#     "days_since_last",
#     "days_since_reg",
#     "weight_kg",
#     "hemoglobin_g_dl",
#     "has_condition"
# ]

# # Red-cell ABO/Rh compatibility mapping.
# CAN_GIVE = {
#     "O-":  ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"],
#     "O+":  ["O+", "A+", "B+", "AB+"],
#     "A-":  ["A-", "A+", "AB-", "AB+"],
#     "A+":  ["A+", "AB+"],
#     "B-":  ["B-", "B+", "AB-", "AB+"],
#     "B+":  ["B+", "AB+"],
#     "AB-": ["AB-", "AB+"],
#     "AB+": ["AB+"]
# }


# # ============================================================
# # 2. HELPER FUNCTIONS
# # ============================================================

# def norm_group(value):
#     """Normalize donor blood group."""

#     if pd.isna(value):
#         return None

#     value = str(value).strip().upper().replace(" ", "")

#     if value in CAN_GIVE:
#         return value

#     return None


# def parse_yes_no(value):
#     """Convert Yes-like values into Boolean values."""

#     if pd.isna(value):
#         return False

#     value = str(value).strip().lower()

#     return value in YES


# def haversine_km(lat1, lon1, lat2, lon2):
#     """Calculate geographical distance in kilometres."""

#     earth_radius = 6371.0

#     lat1 = np.radians(lat1)
#     lon1 = np.radians(lon1)

#     lat2 = np.radians(lat2)
#     lon2 = np.radians(lon2)

#     dlat = lat2 - lat1
#     dlon = lon2 - lon1

#     a = (
#         np.sin(dlat / 2) ** 2
#         + np.cos(lat1) * np.cos(lat2)
#         * np.sin(dlon / 2) ** 2
#     )

#     a = np.clip(a, 0, 1)

#     c = 2 * np.arcsin(np.sqrt(a))

#     return earth_radius * c


# def normalize_columns(df):
#     """Normalize CSV column names and common aliases."""

#     df.columns = (
#         df.columns
#         .str.strip()
#         .str.lower()
#         .str.replace(" ", "_", regex=False)
#     )

#     aliases = {
#         "blood_group": "donor_blood_group",
#         "hemoglobin": "hemoglobin_g_dl",
#         "hemoglobin_level": "hemoglobin_g_dl",
#         "latitude": "donor_latitude",
#         "longitude": "donor_longitude",
#         "lattitude": "donor_latitude",
#         "donor_lattitude": "donor_latitude",
#         "donor_longitute": "donor_longitude",
#         "weight": "weight_kg",
#         "medical_conditions": "medical_condition",
#         "availability": "donor_available",
#         "consent": "consent_status"
#     }

#     for old_name, new_name in aliases.items():

#         if old_name in df.columns and new_name not in df.columns:

#             df.rename(
#                 columns={old_name: new_name},
#                 inplace=True
#             )

#     return df


# # ============================================================
# # 3. LOAD AND PREPROCESS DATA
# # ============================================================

# def load_data(file_path, dayfirst=False):

#     df = pd.read_csv(file_path)

#     df = normalize_columns(df)

#     required_columns = [
#         "age",
#         "donor_blood_group",
#         "last_donation_date",
#         "total_donations",
#         "donor_available",
#         "medical_condition",
#         "weight_kg",
#         "hemoglobin_g_dl",
#         "registration_date",
#         "donor_latitude",
#         "donor_longitude",
#         "consent_status",
#         "hospital_latitude",
#         "hospital_longitude"
#     ]

#     missing = [
#         col for col in required_columns
#         if col not in df.columns
#     ]

#     if missing:

#         raise ValueError(
#             f"Missing required columns: {missing}"
#         )

#     # --------------------------------------------------------
#     # Convert dates
#     # --------------------------------------------------------

#     df["last_donation_date"] = pd.to_datetime(
#         df["last_donation_date"],
#         errors="coerce",
#         dayfirst=dayfirst
#     )

#     df["registration_date"] = pd.to_datetime(
#         df["registration_date"],
#         errors="coerce",
#         dayfirst=dayfirst
#     )

#     # --------------------------------------------------------
#     # Convert numeric columns
#     # --------------------------------------------------------

#     numeric_columns = [
#         "age",
#         "total_donations",
#         "weight_kg",
#         "hemoglobin_g_dl",
#         "donor_latitude",
#         "donor_longitude",
#         "hospital_latitude",
#         "hospital_longitude"
#     ]

#     for col in numeric_columns:

#         df[col] = pd.to_numeric(
#             df[col],
#             errors="coerce"
#         )

#     # --------------------------------------------------------
#     # Normalize blood groups
#     # --------------------------------------------------------

#     df["donor_blood_group"] = (
#         df["donor_blood_group"].apply(norm_group)
#     )

#     # --------------------------------------------------------
#     # Availability target
#     # --------------------------------------------------------

#     df["y"] = (
#         df["donor_available"]
#         .apply(parse_yes_no)
#         .astype(int)
#     )

#     # --------------------------------------------------------
#     # Consent
#     # --------------------------------------------------------

#     df["consent"] = (
#         df["consent_status"]
#         .apply(parse_yes_no)
#     )

#     # --------------------------------------------------------
#     # Medical condition
#     # --------------------------------------------------------

#     condition_text = (
#         df["medical_condition"]
#         .fillna("")
#         .astype(str)
#         .str.strip()
#         .str.lower()
#     )

#     # Missing medical information remains NaN.
#     # Explicit healthy values = 0.
#     # Recorded medical conditions = 1.

#     df["has_condition"] = np.where(
#         df["medical_condition"].isna(),
#         np.nan,
#         (~condition_text.isin(HEALTHY)).astype(float)
#     )

#     # --------------------------------------------------------
#     # Calculate date-based features
#     # --------------------------------------------------------

#     all_dates = pd.concat([
#         df["last_donation_date"],
#         df["registration_date"]
#     ]).dropna()

#     if all_dates.empty:

#         raise ValueError(
#             "No valid dates found in donation or registration columns."
#         )

#     reference_date = all_dates.max()

#     df["days_since_last"] = (
#         reference_date - df["last_donation_date"]
#     ).dt.days

#     df["days_since_reg"] = (
#         reference_date - df["registration_date"]
#     ).dt.days

#     # --------------------------------------------------------
#     # Validate coordinates
#     # --------------------------------------------------------

#     valid_coordinates = (
#         df["donor_latitude"].between(-90, 90)
#         & df["donor_longitude"].between(-180, 180)
#         & df["hospital_latitude"].between(-90, 90)
#         & df["hospital_longitude"].between(-180, 180)
#     )

#     df = df.loc[valid_coordinates].copy()

#     # --------------------------------------------------------
#     # Remove invalid blood groups
#     # --------------------------------------------------------

#     df = df[
#         df["donor_blood_group"].notna()
#     ].copy()

#     if df.empty:

#         raise ValueError(
#             "No valid donor records remain after preprocessing."
#         )

#     return df


# # ============================================================
# # 4. MACHINE LEARNING MODELS
# # ============================================================

# def get_models():

#     return {

#         "lr": (
#             "Logistic Regression",

#             make_pipeline(
#                 SimpleImputer(strategy="median"),
#                 StandardScaler(),

#                 LogisticRegression(
#                     max_iter=2000,
#                     class_weight="balanced",
#                     random_state=SEED
#                 )
#             )
#         ),

#         "rf": (
#             "Random Forest",

#             make_pipeline(
#                 SimpleImputer(strategy="median"),

#                 RandomForestClassifier(
#                     n_estimators=300,
#                     class_weight="balanced",
#                     random_state=SEED,
#                     n_jobs=-1
#                 )
#             )
#         ),

#         "gb": (
#             "Gradient Boosting",

#             make_pipeline(
#                 SimpleImputer(strategy="median"),

#                 GradientBoostingClassifier(
#                     random_state=SEED
#                 )
#             )
#         )
#     }


# # ============================================================
# # 5. MODEL METRICS
# # ============================================================

# def calculate_metrics(y_true, y_pred, y_prob):

#     return {

#         "Accuracy": accuracy_score(
#             y_true, y_pred
#         ),

#         "Precision": precision_score(
#             y_true,
#             y_pred,
#             zero_division=0
#         ),

#         "Recall": recall_score(
#             y_true,
#             y_pred,
#             zero_division=0
#         ),

#         "F1": f1_score(
#             y_true,
#             y_pred,
#             zero_division=0
#         ),

#         "ROC_AUC": (
#             roc_auc_score(y_true, y_prob)
#             if len(np.unique(y_true)) == 2
#             else np.nan
#         )
#     }


# # ============================================================
# # 6. AVAILABILITY MODEL EVALUATION
# # ============================================================

# def evaluate_availability(X, y, model_name):

#     class_counts = y.value_counts()

#     if len(class_counts) < 2 or class_counts.min() < 2:

#         raise ValueError(
#             "At least two records from each class are required."
#         )

#     X_train, X_test, y_train, y_test = train_test_split(
#         X,
#         y,
#         test_size=0.20,
#         random_state=SEED,
#         stratify=y
#     )

#     model_info = get_models()

#     if model_name not in model_info:

#         raise ValueError(
#             f"Unknown model: {model_name}"
#         )

#     display_name, model = model_info[model_name]

#     model.fit(X_train, y_train)

#     y_pred = model.predict(X_test)

#     y_prob = model.predict_proba(X_test)[:, 1]

#     metrics = calculate_metrics(
#         y_test,
#         y_pred,
#         y_prob
#     )

#     result = {

#         "Model": display_name,

#         "Train_Records": len(X_train),

#         "Test_Records": len(X_test),

#         **metrics
#     }

#     return result


# # ============================================================
# # 7. OUT-OF-FOLD PROBABILITIES
# # ============================================================

# def get_oof_probabilities(X, y, model_name):

#     model_info = get_models()

#     if model_name not in model_info:

#         raise ValueError(
#             f"Unknown model: {model_name}"
#         )

#     _, model = model_info[model_name]

#     class_counts = y.value_counts()

#     if len(class_counts) < 2 or class_counts.min() < 5:

#         raise ValueError(
#             "At least five records from each class are required "
#             "for 5-fold cross-validation."
#         )

#     cv = StratifiedKFold(
#         n_splits=5,
#         shuffle=True,
#         random_state=SEED
#     )

#     probabilities = cross_val_predict(
#         model,
#         X,
#         y,
#         cv=cv,
#         method="predict_proba",
#         n_jobs=1
#     )[:, 1]

#     return probabilities


# # ============================================================
# # 8. BASIC DONOR ELIGIBILITY
# # ============================================================

# def build_eligibility(df):
#     """
#     Apply basic data-based filters.

#     This function does NOT establish medical clearance.
#     Medical screening information is not available in the CSV.
#     """

#     basic_eligible = (
#         df["consent"]
#         & df["age"].between(MIN_AGE, MAX_AGE)
#         & (df["weight_kg"] >= MIN_WEIGHT_KG)
#         & (df["hemoglobin_g_dl"] >= MIN_HB)
#         & (df["days_since_last"] >= MIN_DAYS_SINCE_LAST)
#     )

#     return basic_eligible.fillna(False)


# # ============================================================
# # 9. ELIGIBILITY SUMMARY
# # ============================================================

# def create_eligibility_summary(df):

#     checks = {

#         "Consent": df["consent"],

#         "Age": df["age"].between(
#             MIN_AGE, MAX_AGE
#         ),

#         "Weight": (
#             df["weight_kg"] >= MIN_WEIGHT_KG
#         ),

#         "Hemoglobin": (
#             df["hemoglobin_g_dl"] >= MIN_HB
#         ),

#         "Donation_Gap": (
#             df["days_since_last"] >= MIN_DAYS_SINCE_LAST
#         )
#     }

#     results = []

#     for name, condition in checks.items():

#         passed = int(
#             condition.fillna(False).sum()
#         )

#         results.append({

#             "Eligibility_Check": name,

#             "Passed_Records": passed,

#             "Total_Records": len(df),

#             "Passed_Percent": (
#                 passed / len(df) * 100
#             )
#         })

#     basic_eligible = build_eligibility(df)

#     results.append({

#         "Eligibility_Check": "Basic_Filter_Combined",

#         "Passed_Records": int(
#             basic_eligible.sum()
#         ),

#         "Total_Records": len(df),

#         "Passed_Percent": (
#             basic_eligible.mean() * 100
#         )
#     })

#     results.append({

#         "Eligibility_Check": "Medical_Condition_Recorded",

#         "Passed_Records": int(
#             df["medical_condition"].notna().sum()
#         ),

#         "Total_Records": len(df),

#         "Passed_Percent": (
#             df["medical_condition"].notna().mean() * 100
#         )
#     })

#     results.append({

#         "Eligibility_Check": "Medical_Status_Unknown",

#         "Passed_Records": int(
#             df["medical_condition"].isna().sum()
#         ),

#         "Total_Records": len(df),

#         "Passed_Percent": (
#             df["medical_condition"].isna().mean() * 100
#         )
#     })

#     summary = pd.DataFrame(results)

#     summary.to_csv(
#         "matching_eligibility_summary.csv",
#         index=False
#     )

#     print("\n========== ELIGIBILITY SUMMARY ==========")

#     print(
#         summary.to_string(index=False)
#     )

#     print(
#         "\nNote: Basic-filter candidates are NOT medically cleared donors."
#     )

#     return summary


# # ============================================================
# # 10. GENERATE SIMULATED BLOOD REQUESTS
# # ============================================================

# def generate_requests(df, number_of_requests):

#     hospitals = (
#         df[
#             ["hospital_latitude", "hospital_longitude"]
#         ]
#         .dropna()
#         .drop_duplicates()
#         .reset_index(drop=True)
#     )

#     if hospitals.empty:

#         raise ValueError(
#             "No valid hospital coordinates available."
#         )

#     rng = np.random.default_rng(SEED)

#     selected_indices = rng.integers(
#         0,
#         len(hospitals),
#         size=number_of_requests
#     )

#     requests = hospitals.iloc[
#         selected_indices
#     ].reset_index(drop=True)

#     requests["request_id"] = [
#         f"REQ_{i + 1}"
#         for i in range(number_of_requests)
#     ]

#     requests["recipient_blood_group"] = rng.choice(
#         list(CAN_GIVE.keys()),
#         size=number_of_requests
#     )

#     print(
#         "Unique hospital coordinate pairs:",
#         len(hospitals)
#     )

#     return requests


# # ============================================================
# # 11. FIND COMPATIBLE DONORS
# # ============================================================

# def compatible_candidates(
#     donors,
#     recipient_group,
#     hospital_lat,
#     hospital_lon,
#     radius
# ):

#     compatible_groups = [

#         group

#         for group, recipients in CAN_GIVE.items()

#         if recipient_group in recipients
#     ]

#     candidates = donors[

#         donors["donor_blood_group"].isin(
#             compatible_groups
#         )

#         & donors["basic_eligible"]

#     ].copy()

#     if candidates.empty:

#         return candidates

#     candidates["distance_km"] = haversine_km(

#         candidates["donor_latitude"].to_numpy(),

#         candidates["donor_longitude"].to_numpy(),

#         hospital_lat,

#         hospital_lon
#     )

#     candidates = candidates[
#         candidates["distance_km"] <= radius
#     ].copy()

#     return candidates


# # ============================================================
# # 12. MATCHING EVALUATION
# # ============================================================

# def evaluate_matching(
#     df,
#     probabilities,
#     requests,
#     radii,
#     default_radius,
#     k
# ):

#     donors = df.copy()

#     donors["availability_probability"] = probabilities

#     donors["basic_eligible"] = build_eligibility(donors)

#     # All candidates require actual clinical screening.
#     # This dataset does not contain medical clearance status.

#     donors["medical_review_required"] = True

#     # --------------------------------------------------------
#     # PART A: CANDIDATE COVERAGE AT DIFFERENT RADII
#     # --------------------------------------------------------

#     coverage_results = []

#     for radius in radii:

#         requests_with_candidates = 0

#         requests_with_k_candidates = 0

#         total_candidates = 0

#         for _, request in requests.iterrows():

#             candidates = compatible_candidates(

#                 donors,

#                 request["recipient_blood_group"],

#                 request["hospital_latitude"],

#                 request["hospital_longitude"],

#                 radius
#             )

#             candidate_count = len(candidates)

#             total_candidates += candidate_count

#             if candidate_count >= 1:

#                 requests_with_candidates += 1

#             if candidate_count >= k:

#                 requests_with_k_candidates += 1

#         total_requests = len(requests)

#         coverage_results.append({

#             "Radius_KM": radius,

#             "Total_Requests": total_requests,

#             "Requests_With_At_Least_1_Candidate":
#                 requests_with_candidates,

#             "Requests_With_At_Least_K_Candidates":
#                 requests_with_k_candidates,

#             "Average_Candidates_Per_Request": (
#                 total_candidates / total_requests
#             ),

#             "Coverage_At_Least_1_Percent": (
#                 requests_with_candidates
#                 / total_requests * 100
#             ),

#             "Coverage_At_Least_K_Percent": (
#                 requests_with_k_candidates
#                 / total_requests * 100
#             )
#         })

#     coverage_df = pd.DataFrame(coverage_results)

#     coverage_df.to_csv(
#         "matching_coverage_results.csv",
#         index=False
#     )

#     # --------------------------------------------------------
#     # PART B: RANKING STRATEGY COMPARISON
#     # --------------------------------------------------------

#     ranking_results = []

#     rng = np.random.default_rng(SEED)

#     strategies = [
#         "Nearest First",
#         "ML Availability",
#         "Combined Score",
#         "Random"
#     ]

#     for strategy in strategies:

#         precision_values = []

#         distances = []

#         evaluated_requests = 0

#         for _, request in requests.iterrows():

#             candidates = compatible_candidates(

#                 donors,

#                 request["recipient_blood_group"],

#                 request["hospital_latitude"],

#                 request["hospital_longitude"],

#                 default_radius
#             )

#             if len(candidates) < k:

#                 continue

#             if strategy == "Nearest First":

#                 ranked = candidates.sort_values(
#                     "distance_km",
#                     ascending=True
#                 )

#             elif strategy == "ML Availability":

#                 ranked = candidates.sort_values(
#                     "availability_probability",
#                     ascending=False
#                 )

#             elif strategy == "Combined Score":

#                 ranked = candidates.copy()

#                 ranked["combined_score"] = (

#                     W_AVAIL
#                     * ranked["availability_probability"]

#                     + W_NEAR
#                     * (
#                         1
#                         - ranked["distance_km"]
#                         / default_radius
#                     )
#                 )

#                 ranked = ranked.sort_values(
#                     "combined_score",
#                     ascending=False
#                 )

#             else:

#                 ranked = candidates.iloc[
#                     rng.permutation(len(candidates))
#                 ]

#             top_k = ranked.head(k)

#             # Historical availability label is used as
#             # the relevance indicator for Precision@K.

#             precision_at_k = top_k["y"].mean()

#             precision_values.append(
#                 precision_at_k
#             )

#             distances.extend(
#                 top_k["distance_km"].tolist()
#             )

#             evaluated_requests += 1

#         ranking_results.append({

#             "Strategy": strategy,

#             "Evaluated_Requests": evaluated_requests,

#             "Precision_At_K": (
#                 np.mean(precision_values)
#                 if precision_values
#                 else np.nan
#             ),

#             "Average_Distance_KM": (
#                 np.mean(distances)
#                 if distances
#                 else np.nan
#             ),

#             "K": k,

#             "Radius_KM": default_radius
#         })

#     ranking_df = pd.DataFrame(ranking_results)

#     ranking_df.to_csv(
#         "matching_pipeline_results.csv",
#         index=False
#     )

#     # --------------------------------------------------------
#     # PRINT RESULTS
#     # --------------------------------------------------------

#     print("\n========== MATCHING COVERAGE ==========")

#     print(
#         coverage_df.to_string(index=False)
#     )

#     print("\n========== RANKING COMPARISON ==========")

#     print(
#         ranking_df.to_string(index=False)
#     )

#     print(
#         "\nNote: These are simulated matching results "
#         "using basic-filter candidates."
#     )

#     return coverage_df, ranking_df


# # ============================================================
# # 13. MAIN FUNCTION
# # ============================================================

# def main():

#     parser = argparse.ArgumentParser(

#         description=(
#             "Donor availability prediction and "
#             "simulated donor matching evaluation"
#         )
#     )

#     parser.add_argument(
#         "csv",
#         help="Path to donor CSV file"
#     )

#     parser.add_argument(
#         "--requests",
#         type=int,
#         default=800,
#         help="Number of simulated blood requests"
#     )

#     parser.add_argument(
#         "--radii",
#         type=str,
#         default="5,10,25,50",
#         help="Comma-separated matching radii in KM"
#     )

#     parser.add_argument(
#         "--radius",
#         type=float,
#         default=10,
#         help="Radius used for ranking evaluation"
#     )

#     parser.add_argument(
#         "--k",
#         type=int,
#         default=5,
#         help="Number of top donors to evaluate"
#     )

#     parser.add_argument(
#         "--model",
#         choices=["lr", "rf", "gb"],
#         default="lr",
#         help="Availability prediction model"
#     )

#     parser.add_argument(
#         "--dayfirst",
#         action="store_true",
#         help="Use for DD/MM/YYYY date format"
#     )

#     args = parser.parse_args()

#     if args.requests <= 0 or args.k <= 0:

#         parser.error(
#             "--requests and --k must be positive."
#         )

#     if args.radius <= 0:

#         parser.error(
#             "--radius must be greater than zero."
#         )

#     try:

#         radii = [

#             float(value.strip())

#             for value in args.radii.split(",")

#             if value.strip()
#         ]

#         if not radii or any(
#             radius <= 0 for radius in radii
#         ):

#             parser.error(
#                 "--radii must contain positive numbers."
#             )

#         # ----------------------------------------------------
#         # LOAD DATA
#         # ----------------------------------------------------

#         print("\nLoading donor dataset...")

#         df = load_data(
#             args.csv,
#             dayfirst=args.dayfirst
#         )

#         print(
#             "Dataset loaded successfully."
#         )

#         print(
#             "Valid donor records:",
#             len(df)
#         )

#         # ----------------------------------------------------
#         # BUILD FEATURES
#         # ----------------------------------------------------

#         print("\nBuilding model features...")

#         X = df[FEATURES].copy()

#         # Do not fill missing values here.
#         # Imputation happens inside each model pipeline.

#         y = df["y"]

#         # ----------------------------------------------------
#         # PART A: AVAILABILITY MODEL
#         # ----------------------------------------------------

#         print(
#             "\n========== PART A: AVAILABILITY MODEL =========="
#         )

#         result = evaluate_availability(
#             X,
#             y,
#             args.model
#         )

#         result_df = pd.DataFrame([result])

#         print(
#             result_df.to_string(index=False)
#         )

#         result_df.to_csv(
#             "matching_availability_results.csv",
#             index=False
#         )

#         # ----------------------------------------------------
#         # PART B: CROSS-VALIDATION
#         # ----------------------------------------------------

#         print(
#             "\n========== PART B: CROSS-VALIDATION =========="
#         )

#         probabilities = get_oof_probabilities(
#             X,
#             y,
#             args.model
#         )

#         print(
#             "Generated out-of-fold probabilities for",
#             len(probabilities),
#             "donors."
#         )

#         # ----------------------------------------------------
#         # PART C: BASIC ELIGIBILITY
#         # ----------------------------------------------------

#         print(
#             "\n========== PART C: BASIC ELIGIBILITY =========="
#         )

#         df["basic_eligible"] = build_eligibility(df)

#         print(
#             "Basic-filter candidates:",
#             int(df["basic_eligible"].sum())
#         )

#         print(
#             "Not passing basic filters:",
#             int((~df["basic_eligible"]).sum())
#         )

#         print(
#             "Medical condition information missing:",
#             int(df["medical_condition"].isna().sum())
#         )

#         print(
#             "Medical clearance field: Not available"
#         )

#         create_eligibility_summary(df)

#         # ----------------------------------------------------
#         # PART D: SIMULATED REQUEST GENERATION
#         # ----------------------------------------------------

#         print(
#             "\n========== PART D: SIMULATED MATCHING =========="
#         )

#         requests = generate_requests(
#             df,
#             args.requests
#         )

#         print(
#             "Generated simulated requests:",
#             len(requests)
#         )

#         # ----------------------------------------------------
#         # PART E: MATCHING EVALUATION
#         # ----------------------------------------------------

#         evaluate_matching(
#             df,
#             probabilities,
#             requests,
#             radii,
#             args.radius,
#             args.k
#         )

#         # ----------------------------------------------------
#         # COMPLETION
#         # ----------------------------------------------------

#         print(
#             "\n========== EVALUATION COMPLETED =========="
#         )

#         print("\nGenerated files:")

#         print(
#             "1. matching_availability_results.csv"
#         )

#         print(
#             "2. matching_eligibility_summary.csv"
#         )

#         print(
#             "3. matching_coverage_results.csv"
#         )

#         print(
#             "4. matching_pipeline_results.csv"
#         )

#     except Exception as error:

#         print(
#             f"\nERROR: {error}",
#             file=sys.stderr
#         )

#         sys.exit(1)


# # ============================================================
# # 14. SCRIPT ENTRY POINT
# # ============================================================

# if __name__ == "__main__":

#     main()







# import argparse
# import sys
# import numpy as np
# import pandas as pd

# from sklearn.impute import SimpleImputer
# from sklearn.model_selection import (
#     train_test_split,
#     StratifiedKFold,
#     cross_val_predict
# )
# from sklearn.pipeline import make_pipeline
# from sklearn.preprocessing import StandardScaler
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


# # ============================================================
# # 1. CONFIGURATION
# # ============================================================

# SEED = 42

# # Configurable basic screening thresholds.
# # These are research filters, NOT clinical clearance rules.
# # Verify applicable guidelines before any real-world use.

# MIN_AGE = 18
# MAX_AGE = 65
# MIN_WEIGHT_KG = 50
# MIN_HB = 12.5
# MIN_DAYS_SINCE_LAST = 90

# # Combined ranking weights
# W_AVAIL = 0.60
# W_NEAR = 0.40

# YES = {
#     "yes", "y", "true", "1",
#     "available", "consented"
# }

# HEALTHY = {
#     "no", "none", "false", "0",
#     "healthy", "no condition",
#     "no medical condition",
#     "no known medical condition",
#     "none reported"
# }

# FEATURES = [
#     "age",
#     "total_donations",
#     "days_since_last",
#     "days_since_reg",
#     "weight_kg",
#     "hemoglobin_g_dl",
#     "has_condition"
# ]

# # Red-cell ABO/Rh compatibility.
# # This is not a complete clinical transfusion protocol.

# CAN_GIVE = {
#     "O-":  ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"],
#     "O+":  ["O+", "A+", "B+", "AB+"],
#     "A-":  ["A-", "A+", "AB-", "AB+"],
#     "A+":  ["A+", "AB+"],
#     "B-":  ["B-", "B+", "AB-", "AB+"],
#     "B+":  ["B+", "AB+"],
#     "AB-": ["AB-", "AB+"],
#     "AB+": ["AB+"]
# }


# # ============================================================
# # 2. HELPER FUNCTIONS
# # ============================================================

# def norm_group(value):

#     if pd.isna(value):
#         return None

#     value = str(value).strip().upper().replace(" ", "")

#     if value in CAN_GIVE:
#         return value

#     return None


# def parse_yes_no(value):

#     if pd.isna(value):
#         return False

#     value = str(value).strip().lower()

#     return value in YES


# def haversine_km(lat1, lon1, lat2, lon2):

#     earth_radius = 6371.0

#     lat1 = np.radians(lat1)
#     lon1 = np.radians(lon1)

#     lat2 = np.radians(lat2)
#     lon2 = np.radians(lon2)

#     dlat = lat2 - lat1
#     dlon = lon2 - lon1

#     a = (
#         np.sin(dlat / 2) ** 2
#         + np.cos(lat1) * np.cos(lat2)
#         * np.sin(dlon / 2) ** 2
#     )

#     a = np.clip(a, 0, 1)

#     return earth_radius * (
#         2 * np.arcsin(np.sqrt(a))
#     )


# def normalize_columns(df):

#     df.columns = (
#         df.columns
#         .str.strip()
#         .str.lower()
#         .str.replace(" ", "_", regex=False)
#     )

#     aliases = {
#         "blood_group": "donor_blood_group",
#         "hemoglobin": "hemoglobin_g_dl",
#         "hemoglobin_level": "hemoglobin_g_dl",
#         "latitude": "donor_latitude",
#         "longitude": "donor_longitude",
#         "lattitude": "donor_latitude",
#         "donor_lattitude": "donor_latitude",
#         "donor_longitute": "donor_longitude",
#         "weight": "weight_kg",
#         "medical_conditions": "medical_condition",
#         "availability": "donor_available",
#         "consent": "consent_status"
#     }

#     for old_name, new_name in aliases.items():

#         if old_name in df.columns and new_name not in df.columns:

#             df.rename(
#                 columns={old_name: new_name},
#                 inplace=True
#             )

#     return df


# # ============================================================
# # 3. LOAD AND PREPROCESS DATA
# # ============================================================

# def load_data(file_path, dayfirst=False):

#     df = pd.read_csv(file_path)

#     df = normalize_columns(df)

#     required_columns = [
#         "age",
#         "donor_blood_group",
#         "last_donation_date",
#         "total_donations",
#         "donor_available",
#         "medical_condition",
#         "weight_kg",
#         "hemoglobin_g_dl",
#         "registration_date",
#         "donor_latitude",
#         "donor_longitude",
#         "consent_status",
#         "hospital_latitude",
#         "hospital_longitude"
#     ]

#     missing = [
#         col for col in required_columns
#         if col not in df.columns
#     ]

#     if missing:

#         raise ValueError(
#             f"Missing required columns: {missing}"
#         )

#     # Convert dates

#     df["last_donation_date"] = pd.to_datetime(
#         df["last_donation_date"],
#         errors="coerce",
#         dayfirst=dayfirst
#     )

#     df["registration_date"] = pd.to_datetime(
#         df["registration_date"],
#         errors="coerce",
#         dayfirst=dayfirst
#     )

#     # Convert numeric columns

#     numeric_columns = [
#         "age",
#         "total_donations",
#         "weight_kg",
#         "hemoglobin_g_dl",
#         "donor_latitude",
#         "donor_longitude",
#         "hospital_latitude",
#         "hospital_longitude"
#     ]

#     for col in numeric_columns:

#         df[col] = pd.to_numeric(
#             df[col],
#             errors="coerce"
#         )

#     # Normalize blood groups

#     df["donor_blood_group"] = (
#         df["donor_blood_group"].apply(norm_group)
#     )

#     # Historical availability target

#     df["y"] = (
#         df["donor_available"]
#         .apply(parse_yes_no)
#         .astype(int)
#     )

#     # Consent

#     df["consent"] = (
#         df["consent_status"]
#         .apply(parse_yes_no)
#     )

#     # Medical condition

#     condition_text = (
#         df["medical_condition"]
#         .fillna("")
#         .astype(str)
#         .str.strip()
#         .str.lower()
#     )

#     # Missing information remains NaN.
#     # Explicit healthy values = 0.
#     # Recorded conditions = 1.

#     df["has_condition"] = np.where(
#         df["medical_condition"].isna(),
#         np.nan,
#         (~condition_text.isin(HEALTHY)).astype(float)
#     )

#     # Reference date

#     all_dates = pd.concat([
#         df["last_donation_date"],
#         df["registration_date"]
#     ]).dropna()

#     if all_dates.empty:

#         raise ValueError(
#             "No valid dates found."
#         )

#     reference_date = all_dates.max()

#     df["days_since_last"] = (
#         reference_date - df["last_donation_date"]
#     ).dt.days

#     df["days_since_reg"] = (
#         reference_date - df["registration_date"]
#     ).dt.days

#     # Validate coordinates

#     valid_coordinates = (
#         df["donor_latitude"].between(-90, 90)
#         & df["donor_longitude"].between(-180, 180)
#         & df["hospital_latitude"].between(-90, 90)
#         & df["hospital_longitude"].between(-180, 180)
#     )

#     df = df.loc[valid_coordinates].copy()

#     # Remove invalid blood groups

#     df = df[
#         df["donor_blood_group"].notna()
#     ].copy()

#     if df.empty:

#         raise ValueError(
#             "No valid donor records remain."
#         )

#     return df


# # ============================================================
# # 4. MACHINE LEARNING MODELS
# # ============================================================

# def get_models():

#     return {

#         "lr": (
#             "Logistic Regression",

#             make_pipeline(
#                 SimpleImputer(strategy="median"),
#                 StandardScaler(),

#                 LogisticRegression(
#                     max_iter=2000,
#                     class_weight="balanced",
#                     random_state=SEED
#                 )
#             )
#         ),

#         "rf": (
#             "Random Forest",

#             make_pipeline(
#                 SimpleImputer(strategy="median"),

#                 RandomForestClassifier(
#                     n_estimators=300,
#                     class_weight="balanced",
#                     random_state=SEED,
#                     n_jobs=-1
#                 )
#             )
#         ),

#         "gb": (
#             "Gradient Boosting",

#             make_pipeline(
#                 SimpleImputer(strategy="median"),

#                 GradientBoostingClassifier(
#                     random_state=SEED
#                 )
#             )
#         )
#     }


# # ============================================================
# # 5. MODEL METRICS
# # ============================================================

# def calculate_metrics(y_true, y_pred, y_prob):

#     return {

#         "Accuracy": accuracy_score(y_true, y_pred),

#         "Precision": precision_score(
#             y_true, y_pred, zero_division=0
#         ),

#         "Recall": recall_score(
#             y_true, y_pred, zero_division=0
#         ),

#         "F1": f1_score(
#             y_true, y_pred, zero_division=0
#         ),

#         "ROC_AUC": (
#             roc_auc_score(y_true, y_prob)
#             if len(np.unique(y_true)) == 2
#             else np.nan
#         )
#     }


# # ============================================================
# # 6. AVAILABILITY MODEL EVALUATION
# # ============================================================

# def evaluate_availability(X, y, model_name):

#     class_counts = y.value_counts()

#     if len(class_counts) < 2 or class_counts.min() < 2:

#         raise ValueError(
#             "At least two records from each class are required."
#         )

#     X_train, X_test, y_train, y_test = train_test_split(
#         X,
#         y,
#         test_size=0.20,
#         random_state=SEED,
#         stratify=y
#     )

#     model_info = get_models()

#     display_name, model = model_info[model_name]

#     model.fit(X_train, y_train)

#     y_pred = model.predict(X_test)

#     y_prob = model.predict_proba(X_test)[:, 1]

#     metrics = calculate_metrics(
#         y_test,
#         y_pred,
#         y_prob
#     )

#     return {
#         "Model": display_name,
#         "Train_Records": len(X_train),
#         "Test_Records": len(X_test),
#         **metrics
#     }


# # ============================================================
# # 7. OUT-OF-FOLD PROBABILITIES
# # ============================================================

# def get_oof_probabilities(X, y, model_name):

#     model_info = get_models()

#     _, model = model_info[model_name]

#     class_counts = y.value_counts()

#     if len(class_counts) < 2 or class_counts.min() < 5:

#         raise ValueError(
#             "At least five records from each class are required."
#         )

#     cv = StratifiedKFold(
#         n_splits=5,
#         shuffle=True,
#         random_state=SEED
#     )

#     probabilities = cross_val_predict(
#         model,
#         X,
#         y,
#         cv=cv,
#         method="predict_proba",
#         n_jobs=1
#     )[:, 1]

#     return probabilities


# # ============================================================
# # 8. BASIC DONOR ELIGIBILITY
# # ============================================================

# def build_eligibility(df):

#     basic_eligible = (
#         df["consent"]
#         & df["age"].between(MIN_AGE, MAX_AGE)
#         & (df["weight_kg"] >= MIN_WEIGHT_KG)
#         & (df["hemoglobin_g_dl"] >= MIN_HB)
#         & (df["days_since_last"] >= MIN_DAYS_SINCE_LAST)
#     )

#     return basic_eligible.fillna(False)


# # ============================================================
# # 9. ELIGIBILITY SUMMARY
# # ============================================================

# def create_eligibility_summary(df):

#     checks = {

#         "Consent": df["consent"],

#         "Age": df["age"].between(
#             MIN_AGE, MAX_AGE
#         ),

#         "Weight": (
#             df["weight_kg"] >= MIN_WEIGHT_KG
#         ),

#         "Hemoglobin": (
#             df["hemoglobin_g_dl"] >= MIN_HB
#         ),

#         "Donation_Gap": (
#             df["days_since_last"] >= MIN_DAYS_SINCE_LAST
#         )
#     }

#     results = []

#     for name, condition in checks.items():

#         passed = int(
#             condition.fillna(False).sum()
#         )

#         results.append({

#             "Eligibility_Check": name,
#             "Passed_Records": passed,
#             "Total_Records": len(df),
#             "Passed_Percent": passed / len(df) * 100

#         })

#     basic_eligible = build_eligibility(df)

#     results.append({

#         "Eligibility_Check": "Basic_Filter_Combined",
#         "Passed_Records": int(basic_eligible.sum()),
#         "Total_Records": len(df),
#         "Passed_Percent": basic_eligible.mean() * 100

#     })

#     results.append({

#         "Eligibility_Check": "Medical_Condition_Recorded",
#         "Passed_Records": int(
#             df["medical_condition"].notna().sum()
#         ),
#         "Total_Records": len(df),
#         "Passed_Percent": (
#             df["medical_condition"].notna().mean() * 100
#         )

#     })

#     results.append({

#         "Eligibility_Check": "Medical_Status_Unknown",
#         "Passed_Records": int(
#             df["medical_condition"].isna().sum()
#         ),
#         "Total_Records": len(df),
#         "Passed_Percent": (
#             df["medical_condition"].isna().mean() * 100
#         )

#     })

#     summary = pd.DataFrame(results)

#     summary.to_csv(
#         "matching_eligibility_summary.csv",
#         index=False
#     )

#     print("\n========== ELIGIBILITY SUMMARY ==========")

#     print(summary.to_string(index=False))

#     print(
#         "\nNote: Basic-filter candidates are NOT medically cleared."
#     )

#     return summary


# # ============================================================
# # 10. GENERATE SIMULATED REQUESTS
# # ============================================================

# def generate_requests(df, number_of_requests):

#     hospitals = (
#         df[
#             ["hospital_latitude", "hospital_longitude"]
#         ]
#         .dropna()
#         .drop_duplicates()
#         .reset_index(drop=True)
#     )

#     if hospitals.empty:

#         raise ValueError(
#             "No valid hospital coordinates available."
#         )

#     rng = np.random.default_rng(SEED)

#     selected_indices = rng.integers(
#         0,
#         len(hospitals),
#         size=number_of_requests
#     )

#     requests = hospitals.iloc[
#         selected_indices
#     ].reset_index(drop=True)

#     requests["request_id"] = [
#         f"REQ_{i + 1}"
#         for i in range(number_of_requests)
#     ]

#     requests["recipient_blood_group"] = rng.choice(
#         list(CAN_GIVE.keys()),
#         size=number_of_requests
#     )

#     print(
#         "Unique hospital coordinate pairs:",
#         len(hospitals)
#     )

#     return requests


# # ============================================================
# # 11. FIND COMPATIBLE CANDIDATES
# # ============================================================

# def compatible_candidates(
#     donors,
#     recipient_group,
#     hospital_lat,
#     hospital_lon,
#     radius
# ):

#     compatible_groups = [

#         group

#         for group, recipients in CAN_GIVE.items()

#         if recipient_group in recipients
#     ]

#     candidates = donors[

#         donors["donor_blood_group"].isin(
#             compatible_groups
#         )

#         & donors["basic_eligible"]

#     ].copy()

#     if candidates.empty:

#         return candidates

#     candidates["distance_km"] = haversine_km(

#         candidates["donor_latitude"].to_numpy(),
#         candidates["donor_longitude"].to_numpy(),
#         hospital_lat,
#         hospital_lon

#     )

#     candidates = candidates[
#         candidates["distance_km"] <= radius
#     ].copy()

#     return candidates


# # ============================================================
# # 12. AVAILABILITY DIAGNOSTICS
# # ============================================================

# def print_availability_diagnostics(donors):

#     print("\n========== AVAILABILITY LABEL DIAGNOSTICS ==========")

#     print("\nAll donors:")

#     print(
#         donors["y"].value_counts(dropna=False).sort_index()
#     )

#     eligible_donors = donors[
#         donors["basic_eligible"]
#     ].copy()

#     print("\nBasic-filter candidates:")

#     print(
#         eligible_donors["y"].value_counts(dropna=False).sort_index()
#     )

#     if len(eligible_donors) > 0:

#         rate = eligible_donors["y"].mean() * 100

#         print(
#             "\nAvailability percentage among basic candidates:",
#             round(rate, 2),
#             "%"
#         )

#     else:

#         print(
#             "\nNo basic-filter candidates available."
#         )


# # ============================================================
# # 13. MATCHING CANDIDATE DIAGNOSTICS
# # ============================================================

# def create_candidate_diagnostics(
#     donors,
#     requests,
#     radius
# ):

#     diagnostic_rows = []

#     all_labels = []

#     for _, request in requests.iterrows():

#         candidates = compatible_candidates(

#             donors,

#             request["recipient_blood_group"],

#             request["hospital_latitude"],

#             request["hospital_longitude"],

#             radius

#         )

#         count = len(candidates)

#         available_count = int(
#             candidates["y"].sum()
#         ) if count > 0 else 0

#         availability_rate = (
#             candidates["y"].mean()
#             if count > 0
#             else np.nan
#         )

#         if count > 0:

#             all_labels.extend(
#                 candidates["y"].tolist()
#             )

#         diagnostic_rows.append({

#             "Request_ID": request["request_id"],

#             "Recipient_Blood_Group":
#                 request["recipient_blood_group"],

#             "Candidate_Count": count,

#             "Historical_Available_Count":
#                 available_count,

#             "Historical_Unavailable_Count":
#                 count - available_count,

#             "Candidate_Availability_Rate":
#                 availability_rate

#         })

#     diagnostic_df = pd.DataFrame(diagnostic_rows)

#     diagnostic_df.to_csv(
#         "matching_candidate_diagnostics.csv",
#         index=False
#     )

#     print("\n========== MATCHING CANDIDATE LABELS ==========")

#     if all_labels:

#         labels = pd.Series(all_labels)

#         print(
#             labels.value_counts().sort_index()
#         )

#         print(
#             "Total candidate appearances:",
#             len(labels)
#         )

#         print(
#             "Candidate availability rate:",
#             round(labels.mean() * 100, 2),
#             "%"
#         )

#     else:

#         print("No matching candidates found.")

#     return diagnostic_df


# # ============================================================
# # 14. MATCHING COVERAGE
# # ============================================================

# def evaluate_coverage(
#     donors,
#     requests,
#     radii,
#     k
# ):

#     coverage_results = []

#     for radius in radii:

#         requests_with_candidates = 0

#         requests_with_k_candidates = 0

#         total_candidates = 0

#         for _, request in requests.iterrows():

#             candidates = compatible_candidates(

#                 donors,

#                 request["recipient_blood_group"],

#                 request["hospital_latitude"],

#                 request["hospital_longitude"],

#                 radius

#             )

#             candidate_count = len(candidates)

#             total_candidates += candidate_count

#             if candidate_count >= 1:
#                 requests_with_candidates += 1

#             if candidate_count >= k:
#                 requests_with_k_candidates += 1

#         total_requests = len(requests)

#         coverage_results.append({

#             "Radius_KM": radius,

#             "Total_Requests": total_requests,

#             "Requests_With_At_Least_1_Candidate":
#                 requests_with_candidates,

#             "Requests_With_At_Least_K_Candidates":
#                 requests_with_k_candidates,

#             "Average_Candidates_Per_Request": (
#                 total_candidates / total_requests
#             ),

#             "Coverage_At_Least_1_Percent": (
#                 requests_with_candidates / total_requests * 100
#             ),

#             "Coverage_At_Least_K_Percent": (
#                 requests_with_k_candidates / total_requests * 100
#             )

#         })

#     coverage_df = pd.DataFrame(coverage_results)

#     coverage_df.to_csv(
#         "matching_coverage_results.csv",
#         index=False
#     )

#     return coverage_df


# # ============================================================
# # 15. RANKING STRATEGY COMPARISON
# # ============================================================

# def evaluate_ranking(
#     donors,
#     requests,
#     default_radius,
#     k
# ):

#     ranking_results = []

#     detail_rows = []

#     strategies = [
#         "Nearest First",
#         "ML Availability",
#         "Combined Score",
#         "Random"
#     ]

#     # Store candidate pools once so all strategies
#     # are evaluated on exactly the same requests.

#     request_candidate_pools = []

#     for _, request in requests.iterrows():

#         candidates = compatible_candidates(

#             donors,

#             request["recipient_blood_group"],

#             request["hospital_latitude"],

#             request["hospital_longitude"],

#             default_radius

#         )

#         request_candidate_pools.append(
#             (request, candidates)
#         )

#     rng = np.random.default_rng(SEED)

#     for strategy in strategies:

#         precision_values = []

#         baseline_values = []

#         distances = []

#         evaluated_requests = 0

#         total_top_k_available = 0

#         total_top_k_records = 0

#         for request, candidates in request_candidate_pools:

#             if len(candidates) < k:
#                 continue

#             if strategy == "Nearest First":

#                 ranked = candidates.sort_values(
#                     "distance_km",
#                     ascending=True
#                 )

#             elif strategy == "ML Availability":

#                 ranked = candidates.sort_values(
#                     "availability_probability",
#                     ascending=False
#                 )

#             elif strategy == "Combined Score":

#                 ranked = candidates.copy()

#                 ranked["combined_score"] = (

#                     W_AVAIL
#                     * ranked["availability_probability"]

#                     + W_NEAR
#                     * (
#                         1
#                         - ranked["distance_km"]
#                         / default_radius
#                     )

#                 )

#                 ranked = ranked.sort_values(
#                     "combined_score",
#                     ascending=False
#                 )

#             else:

#                 random_indices = rng.permutation(
#                     len(candidates)
#                 )

#                 ranked = candidates.iloc[
#                     random_indices
#                 ]

#             top_k = ranked.head(k).copy()

#             # Historical availability-based precision.

#             precision_at_k = top_k["y"].mean()

#             # Candidate-pool baseline.

#             baseline_precision = candidates["y"].mean()

#             precision_values.append(
#                 precision_at_k
#             )

#             baseline_values.append(
#                 baseline_precision
#             )

#             distances.extend(
#                 top_k["distance_km"].tolist()
#             )

#             total_top_k_available += int(
#                 top_k["y"].sum()
#             )

#             total_top_k_records += len(top_k)

#             evaluated_requests += 1

#             # Save request-wise ranking details.

#             for rank, (donor_index, donor) in enumerate(
#                 top_k.iterrows(), start=1
#             ):

#                 donor_id = (
#                     donor["donor_id"]
#                     if "donor_id" in donor.index
#                     else donor_index
#                 )

#                 detail_rows.append({

#                     "Request_ID": request["request_id"],

#                     "Strategy": strategy,

#                     "Rank": rank,

#                     "Donor_ID": donor_id,

#                     "Donor_Blood_Group":
#                         donor["donor_blood_group"],

#                     "Recipient_Blood_Group":
#                         request["recipient_blood_group"],

#                     "Historical_Availability_Label":
#                         int(donor["y"]),

#                     "Predicted_Availability_Probability":
#                         donor["availability_probability"],

#                     "Distance_KM":
#                         donor["distance_km"],

#                     "Medical_Review_Required": True

#                 })

#         ranking_results.append({

#             "Strategy": strategy,

#             "Evaluated_Requests": evaluated_requests,

#             "Historical_Availability_Precision_At_K": (
#                 np.mean(precision_values)
#                 if precision_values else np.nan
#             ),

#             "Candidate_Pool_Baseline_Availability": (
#                 np.mean(baseline_values)
#                 if baseline_values else np.nan
#             ),

#             "Precision_Improvement_Over_Baseline": (
#                 np.mean(precision_values)
#                 - np.mean(baseline_values)
#                 if precision_values else np.nan
#             ),

#             "Overall_Top_K_Availability_Rate": (
#                 total_top_k_available / total_top_k_records
#                 if total_top_k_records else np.nan
#             ),

#             "Average_Distance_KM": (
#                 np.mean(distances)
#                 if distances else np.nan
#             ),

#             "K": k,

#             "Radius_KM": default_radius

#         })

#     ranking_df = pd.DataFrame(ranking_results)

#     ranking_df.to_csv(
#         "matching_pipeline_results.csv",
#         index=False
#     )

#     details_df = pd.DataFrame(detail_rows)

#     details_df.to_csv(
#         "matching_ranking_request_details.csv",
#         index=False
#     )

#     return ranking_df, details_df


# # ============================================================
# # 16. MAIN MATCHING EVALUATION
# # ============================================================

# def evaluate_matching(
#     df,
#     probabilities,
#     requests,
#     radii,
#     default_radius,
#     k
# ):

#     donors = df.copy()

#     donors["availability_probability"] = probabilities

#     donors["basic_eligible"] = build_eligibility(donors)

#     # No medical clearance field exists.
#     # All candidates require clinical review.

#     donors["medical_review_required"] = True

#     # PART A: Availability diagnostics

#     print_availability_diagnostics(donors)

#     # PART B: Candidate pool diagnostics

#     create_candidate_diagnostics(
#         donors,
#         requests,
#         default_radius
#     )

#     # PART C: Coverage

#     coverage_df = evaluate_coverage(
#         donors,
#         requests,
#         radii,
#         k
#     )

#     # PART D: Ranking

#     ranking_df, details_df = evaluate_ranking(
#         donors,
#         requests,
#         default_radius,
#         k
#     )

#     # Print results

#     print("\n========== MATCHING COVERAGE ==========")

#     print(
#         coverage_df.to_string(index=False)
#     )

#     print("\n========== RANKING COMPARISON ==========")

#     print(
#         ranking_df.to_string(index=False)
#     )

#     print("\n========== RANKING VALIDATION ==========")

#     for _, row in ranking_df.iterrows():

#         print(
#             f"\n{row['Strategy']}:"
#         )

#         print(
#             "Historical Precision@K:",
#             round(
#                 row["Historical_Availability_Precision_At_K"],
#                 4
#             ) if pd.notna(
#                 row["Historical_Availability_Precision_At_K"]
#             ) else "N/A"
#         )

#         print(
#             "Candidate baseline:",
#             round(
#                 row["Candidate_Pool_Baseline_Availability"],
#                 4
#             ) if pd.notna(
#                 row["Candidate_Pool_Baseline_Availability"]
#             ) else "N/A"
#         )

#         print(
#             "Improvement over baseline:",
#             round(
#                 row["Precision_Improvement_Over_Baseline"],
#                 4
#             ) if pd.notna(
#                 row["Precision_Improvement_Over_Baseline"]
#             ) else "N/A"
#         )

#     print(
#         "\nNote: These results use simulated requests "
#         "and historical availability labels."
#     )

#     print(
#         "They do not measure actual donor responses "
#         "or completed donations."
#     )

#     return coverage_df, ranking_df, details_df


# # ============================================================
# # 17. MAIN FUNCTION
# # ============================================================

# def main():

#     parser = argparse.ArgumentParser(

#         description=(
#             "Donor availability prediction and "
#             "simulated matching evaluation"
#         )
#     )

#     parser.add_argument(
#         "csv",
#         help="Path to donor CSV file"
#     )

#     parser.add_argument(
#         "--requests",
#         type=int,
#         default=800
#     )

#     parser.add_argument(
#         "--radii",
#         type=str,
#         default="5,10,25,50"
#     )

#     parser.add_argument(
#         "--radius",
#         type=float,
#         default=10
#     )

#     parser.add_argument(
#         "--k",
#         type=int,
#         default=5
#     )

#     parser.add_argument(
#         "--model",
#         choices=["lr", "rf", "gb"],
#         default="lr"
#     )

#     parser.add_argument(
#         "--dayfirst",
#         action="store_true"
#     )

#     args = parser.parse_args()

#     if args.requests <= 0 or args.k <= 0:

#         parser.error(
#             "--requests and --k must be positive."
#         )

#     if args.radius <= 0:

#         parser.error(
#             "--radius must be greater than zero."
#         )

#     try:

#         radii = [

#             float(value.strip())

#             for value in args.radii.split(",")

#             if value.strip()

#         ]

#         if not radii or any(
#             radius <= 0 for radius in radii
#         ):

#             parser.error(
#                 "--radii must contain positive numbers."
#             )

#         # LOAD DATA

#         print("\nLoading donor dataset...")

#         df = load_data(
#             args.csv,
#             dayfirst=args.dayfirst
#         )

#         print("Dataset loaded successfully.")

#         print(
#             "Valid donor records:",
#             len(df)
#         )

#         # BUILD FEATURES

#         print("\nBuilding model features...")

#         X = df[FEATURES].copy()

#         y = df["y"]

#         # PART A: MODEL

#         print(
#             "\n========== PART A: AVAILABILITY MODEL =========="
#         )

#         result = evaluate_availability(
#             X,
#             y,
#             args.model
#         )

#         result_df = pd.DataFrame([result])

#         print(
#             result_df.to_string(index=False)
#         )

#         result_df.to_csv(
#             "matching_availability_results.csv",
#             index=False
#         )

#         # PART B: OOF PROBABILITIES

#         print(
#             "\n========== PART B: CROSS-VALIDATION =========="
#         )

#         probabilities = get_oof_probabilities(
#             X,
#             y,
#             args.model
#         )

#         print(
#             "Generated out-of-fold probabilities for",
#             len(probabilities),
#             "donors."
#         )

#         # PART C: BASIC ELIGIBILITY

#         print(
#             "\n========== PART C: BASIC ELIGIBILITY =========="
#         )

#         df["basic_eligible"] = build_eligibility(df)

#         print(
#             "Basic-filter candidates:",
#             int(df["basic_eligible"].sum())
#         )

#         print(
#             "Not passing basic filters:",
#             int((~df["basic_eligible"]).sum())
#         )

#         print(
#             "Medical condition information missing:",
#             int(df["medical_condition"].isna().sum())
#         )

#         print(
#             "Medical clearance field: Not available"
#         )

#         create_eligibility_summary(df)

#         # PART D: REQUEST GENERATION

#         print(
#             "\n========== PART D: SIMULATED MATCHING =========="
#         )

#         requests = generate_requests(
#             df,
#             args.requests
#         )

#         print(
#             "Generated simulated requests:",
#             len(requests)
#         )

#         # PART E: MATCHING EVALUATION

#         print(
#             "\n========== PART E: MATCHING EVALUATION =========="
#         )

#         evaluate_matching(
#             df,
#             probabilities,
#             requests,
#             radii,
#             args.radius,
#             args.k
#         )

#         # COMPLETION

#         print(
#             "\n========== EVALUATION COMPLETED =========="
#         )

#         print("\nGenerated files:")

#         print("1. matching_availability_results.csv")

#         print("2. matching_eligibility_summary.csv")

#         print("3. matching_coverage_results.csv")

#         print("4. matching_pipeline_results.csv")

#         print("5. matching_candidate_diagnostics.csv")

#         print("6. matching_ranking_request_details.csv")

#     except Exception as error:

#         print(
#             f"\nERROR: {error}",
#             file=sys.stderr
#         )

#         sys.exit(1)


# # ============================================================
# # 18. SCRIPT ENTRY POINT
# # ============================================================

# if __name__ == "__main__":

#     main()








import argparse
import sys
import numpy as np
import pandas as pd

from sklearn.impute import SimpleImputer
from sklearn.model_selection import (
    train_test_split,
    StratifiedKFold,
    cross_val_predict
)
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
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


# ============================================================
# 1. CONFIGURATION
# ============================================================

SEED = 42

# Research screening thresholds only.
# These are NOT medical clearance rules.

MIN_AGE = 18
MAX_AGE = 65
MIN_WEIGHT_KG = 50
MIN_HB = 12.5
MIN_DAYS_SINCE_LAST = 90

# Combined ranking weights

W_AVAIL = 0.60
W_NEAR = 0.40

YES = {
    "yes", "y", "true", "1",
    "available", "consented"
}

MEDICAL_CLEARED_VALUES = {
    "cleared",
    "medically cleared",
    "approved"
}

HEALTHY = {
    "no", "none", "false", "0",
    "healthy", "no condition",
    "no medical condition",
    "no known medical condition",
    "none reported"
}

FEATURES = [
    "age",
    "total_donations",
    "days_since_last",
    "days_since_reg",
    "weight_kg",
    "hemoglobin_g_dl",
    "has_condition"
]

# Red-cell ABO/Rh compatibility.
# This is NOT a complete clinical transfusion protocol.

CAN_GIVE = {
    "O-":  ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"],
    "O+":  ["O+", "A+", "B+", "AB+"],
    "A-":  ["A-", "A+", "AB-", "AB+"],
    "A+":  ["A+", "AB+"],
    "B-":  ["B-", "B+", "AB-", "AB+"],
    "B+":  ["B+", "AB+"],
    "AB-": ["AB-", "AB+"],
    "AB+": ["AB+"]
}


# ============================================================
# 2. HELPER FUNCTIONS
# ============================================================

def norm_group(value):

    if pd.isna(value):
        return None

    value = str(value).strip().upper().replace(" ", "")

    return value if value in CAN_GIVE else None


def parse_yes_no(value):

    if pd.isna(value):
        return False

    return str(value).strip().lower() in YES


def parse_binary_with_unknown(value):

    if pd.isna(value):
        return np.nan

    value = str(value).strip().lower()

    if value in YES:
        return 1

    if value in {"no", "n", "false", "0"}:
        return 0

    return np.nan


def normalize_status(value):

    if pd.isna(value):
        return ""

    return (
        str(value)
        .strip()
        .lower()
        .replace(" ", "_")
        .replace("-", "_")
    )


def haversine_km(lat1, lon1, lat2, lon2):

    earth_radius = 6371.0

    lat1 = np.radians(lat1)
    lon1 = np.radians(lon1)

    lat2 = np.radians(lat2)
    lon2 = np.radians(lon2)

    dlat = lat2 - lat1
    dlon = lon2 - lon1

    a = (
        np.sin(dlat / 2) ** 2
        + np.cos(lat1) * np.cos(lat2)
        * np.sin(dlon / 2) ** 2
    )

    a = np.clip(a, 0, 1)

    return earth_radius * (
        2 * np.arcsin(np.sqrt(a))
    )


def normalize_columns(df):

    df.columns = (
        df.columns
        .str.strip()
        .str.lower()
        .str.replace(" ", "_", regex=False)
        .str.replace("-", "_", regex=False)
    )

    aliases = {
        "blood_group": "donor_blood_group",
        "hemoglobin": "hemoglobin_g_dl",
        "hemoglobin_level": "hemoglobin_g_dl",
        "latitude": "donor_latitude",
        "longitude": "donor_longitude",
        "lattitude": "donor_latitude",
        "donor_lattitude": "donor_latitude",
        "donor_longitute": "donor_longitude",
        "weight": "weight_kg",
        "medical_conditions": "medical_condition",
        "availability": "donor_available",
        "consent": "consent_status"
    }

    for old_name, new_name in aliases.items():

        if old_name in df.columns and new_name not in df.columns:

            df.rename(
                columns={old_name: new_name},
                inplace=True
            )

    return df


# ============================================================
# 3. CONSENT VS AVAILABILITY DIAGNOSTICS
# ============================================================

def check_consent_availability(df):

    print("\n========== CONSENT VS AVAILABILITY ==========")

    cross_tab = pd.crosstab(
        df["consent"],
        df["y"],
        rownames=["Consent"],
        colnames=["Historical Availability"],
        margins=True
    )

    print(cross_tab)

    agreement = (
        df["consent"].astype(int) == df["y"]
    ).mean() * 100

    print(
        "\nConsent and availability agreement:",
        round(agreement, 2),
        "%"
    )

    if agreement == 100:

        print("\nWARNING: PERFECT AGREEMENT DETECTED.")

        print(
            "Consent_status and Donor_Available contain "
            "identical binary information in these records."
        )

        print(
            "Independent real-time availability or "
            "donor-response data is needed for meaningful "
            "availability evaluation."
        )

    elif agreement >= 95:

        print("\nWARNING: VERY HIGH AGREEMENT DETECTED.")

        print(
            "Check whether consent and availability "
            "are independently collected fields."
        )

    else:

        print(
            "\nConsent and availability are not perfectly aligned."
        )

    return agreement


# ============================================================
# 4. LOAD AND PREPROCESS DATA
# ============================================================

def load_data(file_path, dayfirst=False):

    df = pd.read_csv(file_path)

    df = normalize_columns(df)

    required_columns = [

        # Existing columns

        "age",
        "donor_blood_group",
        "last_donation_date",
        "total_donations",
        "donor_available",
        "medical_condition",
        "weight_kg",
        "hemoglobin_g_dl",
        "registration_date",
        "donor_latitude",
        "donor_longitude",
        "consent_status",
        "hospital_latitude",
        "hospital_longitude",

        # Four new columns

        "medical_clearance_status",
        "availability_checked_at",
        "donor_response",
        "donation_completed"
    ]

    missing = [
        col for col in required_columns
        if col not in df.columns
    ]

    if missing:

        raise ValueError(
            f"Missing required columns: {missing}"
        )

    # --------------------------------------------------------
    # Convert existing dates
    # --------------------------------------------------------

    df["last_donation_date"] = pd.to_datetime(
        df["last_donation_date"],
        errors="coerce",
        dayfirst=dayfirst
    )

    df["registration_date"] = pd.to_datetime(
        df["registration_date"],
        errors="coerce",
        dayfirst=dayfirst
    )

    # --------------------------------------------------------
    # Convert numeric columns
    # --------------------------------------------------------

    numeric_columns = [
        "age",
        "total_donations",
        "weight_kg",
        "hemoglobin_g_dl",
        "donor_latitude",
        "donor_longitude",
        "hospital_latitude",
        "hospital_longitude"
    ]

    for col in numeric_columns:

        df[col] = pd.to_numeric(
            df[col],
            errors="coerce"
        )

    # --------------------------------------------------------
    # Normalize blood groups
    # --------------------------------------------------------

    df["donor_blood_group"] = (
        df["donor_blood_group"].apply(norm_group)
    )

    # --------------------------------------------------------
    # Historical availability target
    # --------------------------------------------------------

    df["y"] = (
        df["donor_available"]
        .apply(parse_yes_no)
        .astype(int)
    )

    # --------------------------------------------------------
    # Consent
    # --------------------------------------------------------

    df["consent"] = (
        df["consent_status"]
        .apply(parse_yes_no)
    )

    # --------------------------------------------------------
    # Consent vs availability diagnostics
    # --------------------------------------------------------

    consent_agreement = check_consent_availability(df)

    # --------------------------------------------------------
    # Existing medical condition processing
    # --------------------------------------------------------

    condition_text = (
        df["medical_condition"]
        .fillna("")
        .astype(str)
        .str.strip()
        .str.lower()
    )

    df["has_condition"] = np.where(

        df["medical_condition"].isna(),

        np.nan,

        (~condition_text.isin(HEALTHY)).astype(float)

    )

    # --------------------------------------------------------
    # NEW COLUMN 1: MEDICAL CLEARANCE STATUS
    # --------------------------------------------------------

    df["medical_clearance_status"] = (
        df["medical_clearance_status"]
        .apply(normalize_status)
    )

    df["medically_cleared"] = (
        df["medical_clearance_status"]
        .isin(MEDICAL_CLEARED_VALUES)
    )

    # --------------------------------------------------------
    # NEW COLUMN 2: AVAILABILITY CHECK TIMESTAMP
    # --------------------------------------------------------

    df["availability_checked_at"] = pd.to_datetime(
        df["availability_checked_at"],
        errors="coerce",
        dayfirst=dayfirst
    )

    # No arbitrary timestamp expiry is applied.
    # A valid timestamp only means that a date/time was parsed.

    # --------------------------------------------------------
    # NEW COLUMN 3: DONOR RESPONSE
    # --------------------------------------------------------

    df["donor_response"] = (
        df["donor_response"]
        .apply(normalize_status)
    )

    # --------------------------------------------------------
    # NEW COLUMN 4: DONATION COMPLETED
    # --------------------------------------------------------

    df["donation_completed_binary"] = (
        df["donation_completed"]
        .apply(parse_binary_with_unknown)
    )

    # --------------------------------------------------------
    # Reference date for donation-gap calculation
    # --------------------------------------------------------

    all_dates = pd.concat([
        df["last_donation_date"],
        df["registration_date"]
    ]).dropna()

    if all_dates.empty:

        raise ValueError("No valid dates found.")

    reference_date = all_dates.max()

    df["days_since_last"] = (
        reference_date - df["last_donation_date"]
    ).dt.days

    df["days_since_reg"] = (
        reference_date - df["registration_date"]
    ).dt.days

    # --------------------------------------------------------
    # Validate coordinates
    # --------------------------------------------------------

    valid_coordinates = (
        df["donor_latitude"].between(-90, 90)
        & df["donor_longitude"].between(-180, 180)
        & df["hospital_latitude"].between(-90, 90)
        & df["hospital_longitude"].between(-180, 180)
    )

    df = df.loc[valid_coordinates].copy()

    # --------------------------------------------------------
    # Remove invalid blood groups
    # --------------------------------------------------------

    df = df[
        df["donor_blood_group"].notna()
    ].copy()

    if df.empty:

        raise ValueError(
            "No valid donor records remain."
        )

    print(
        "\nConsent/availability agreement in original CSV:",
        round(consent_agreement, 2),
        "%"
    )

    return df


# ============================================================
# 5. NEW COLUMN EVALUATION
# ============================================================

def evaluate_new_columns(df):

    print("\n========== NEW COLUMN EVALUATION ==========")

    # --------------------------------------------------------
    # Medical clearance
    # --------------------------------------------------------

    print("\n1. MEDICAL CLEARANCE STATUS")

    clearance_counts = (
        df["medical_clearance_status"]
        .replace("", "Unknown")
        .value_counts(dropna=False)
    )

    print(clearance_counts)

    print(
        "\nMedically cleared donors:",
        int(df["medically_cleared"].sum())
    )

    print(
        "Not cleared / pending / unknown:",
        int((~df["medically_cleared"]).sum())
    )

    # --------------------------------------------------------
    # Availability timestamp
    # --------------------------------------------------------

    print("\n2. AVAILABILITY CHECK TIMESTAMP")

    valid_timestamps = (
        df["availability_checked_at"].notna()
    )

    print(
        "Valid timestamps:",
        int(valid_timestamps.sum())
    )

    print(
        "Missing/invalid timestamps:",
        int((~valid_timestamps).sum())
    )

    # --------------------------------------------------------
    # Donor response
    # --------------------------------------------------------

    print("\n3. DONOR RESPONSE")

    response_counts = (
        df["donor_response"]
        .replace("", "Unknown")
        .value_counts(dropna=False)
    )

    print(response_counts)

    # --------------------------------------------------------
    # Donation completion
    # --------------------------------------------------------

    print("\n4. DONATION COMPLETED")

    completion_counts = (
        df["donation_completed_binary"]
        .map({
            1.0: "Yes",
            0.0: "No"
        })
        .fillna("Unknown")
        .value_counts(dropna=False)
    )

    print(completion_counts)

    print(
        "\nCompleted donations:",
        int(
            df["donation_completed_binary"].eq(1).sum()
        )
    )

    # --------------------------------------------------------
    # Save diagnostics
    # --------------------------------------------------------

    diagnostic_rows = [

        {
            "Metric": "Total_Records",
            "Value": len(df)
        },

        {
            "Metric": "Medical_Cleared",
            "Value": int(df["medically_cleared"].sum())
        },

        {
            "Metric": "Medical_Not_Cleared_Or_Unknown",
            "Value": int((~df["medically_cleared"]).sum())
        },

        {
            "Metric": "Valid_Availability_Timestamps",
            "Value": int(valid_timestamps.sum())
        },

        {
            "Metric": "Missing_Or_Invalid_Timestamps",
            "Value": int((~valid_timestamps).sum())
        },

        {
            "Metric": "Accepted_Responses",
            "Value": int(
                df["donor_response"].isin(
                    {"accepted", "accept"}
                ).sum()
            )
        },

        {
            "Metric": "Declined_Responses",
            "Value": int(
                df["donor_response"].isin(
                    {"declined", "rejected"}
                ).sum()
            )
        },

        {
            "Metric": "No_Response",
            "Value": int(
                df["donor_response"].isin(
                    {"no_response", "not_responded"}
                ).sum()
            )
        },

        {
            "Metric": "Completed_Donations",
            "Value": int(
                df["donation_completed_binary"].eq(1).sum()
            )
        },

        {
            "Metric": "Incomplete_Donations",
            "Value": int(
                df["donation_completed_binary"].eq(0).sum()
            )
        },

        {
            "Metric": "Unknown_Donation_Completion",
            "Value": int(
                df["donation_completed_binary"].isna().sum()
            )
        }

    ]

    pd.DataFrame(diagnostic_rows).to_csv(
        "matching_new_column_diagnostics.csv",
        index=False
    )


# ============================================================
# 6. MACHINE LEARNING MODELS
# ============================================================

def get_models():

    return {

        "lr": (
            "Logistic Regression",

            make_pipeline(
                SimpleImputer(strategy="median"),
                StandardScaler(),

                LogisticRegression(
                    max_iter=2000,
                    class_weight="balanced",
                    random_state=SEED
                )
            )
        ),

        "rf": (
            "Random Forest",

            make_pipeline(
                SimpleImputer(strategy="median"),

                RandomForestClassifier(
                    n_estimators=300,
                    class_weight="balanced",
                    random_state=SEED,
                    n_jobs=-1
                )
            )
        ),

        "gb": (
            "Gradient Boosting",

            make_pipeline(
                SimpleImputer(strategy="median"),

                GradientBoostingClassifier(
                    random_state=SEED
                )
            )
        )
    }


# ============================================================
# 7. MODEL METRICS
# ============================================================

def calculate_metrics(y_true, y_pred, y_prob):

    return {

        "Accuracy": accuracy_score(y_true, y_pred),

        "Precision": precision_score(
            y_true, y_pred, zero_division=0
        ),

        "Recall": recall_score(
            y_true, y_pred, zero_division=0
        ),

        "F1": f1_score(
            y_true, y_pred, zero_division=0
        ),

        "ROC_AUC": (
            roc_auc_score(y_true, y_prob)
            if len(np.unique(y_true)) == 2
            else np.nan
        )
    }


# ============================================================
# 8. AVAILABILITY MODEL EVALUATION
# ============================================================

def evaluate_availability(X, y, model_name):

    class_counts = y.value_counts()

    if len(class_counts) < 2 or class_counts.min() < 2:

        raise ValueError(
            "At least two records from each class are required."
        )

    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=0.20,
        random_state=SEED,
        stratify=y
    )

    display_name, model = get_models()[model_name]

    model.fit(X_train, y_train)

    y_pred = model.predict(X_test)

    y_prob = model.predict_proba(X_test)[:, 1]

    metrics = calculate_metrics(
        y_test,
        y_pred,
        y_prob
    )

    return {
        "Model": display_name,
        "Train_Records": len(X_train),
        "Test_Records": len(X_test),
        **metrics
    }


# ============================================================
# 9. OUT-OF-FOLD PROBABILITIES
# ============================================================

def get_oof_probabilities(X, y, model_name):

    model = get_models()[model_name][1]

    class_counts = y.value_counts()

    if len(class_counts) < 2 or class_counts.min() < 5:

        raise ValueError(
            "At least five records from each class are required."
        )

    cv = StratifiedKFold(
        n_splits=5,
        shuffle=True,
        random_state=SEED
    )

    probabilities = cross_val_predict(
        model,
        X,
        y,
        cv=cv,
        method="predict_proba",
        n_jobs=1
    )[:, 1]

    return probabilities


# ============================================================
# 10. DONOR ELIGIBILITY
# ============================================================

def build_basic_eligibility(df):

    basic_eligible = (
        df["consent"]
        & df["age"].between(MIN_AGE, MAX_AGE)
        & (df["weight_kg"] >= MIN_WEIGHT_KG)
        & (df["hemoglobin_g_dl"] >= MIN_HB)
        & (df["days_since_last"] >= MIN_DAYS_SINCE_LAST)
    )

    return basic_eligible.fillna(False)


def build_eligibility(df):

    basic_eligible = build_basic_eligibility(df)

    # Only explicitly medically cleared records
    # are included in the matching candidate pool.

    matching_eligible = (
        basic_eligible
        & df["medically_cleared"]
    )

    return matching_eligible.fillna(False)


# ============================================================
# 11. ELIGIBILITY SUMMARY
# ============================================================

def create_eligibility_summary(df):

    checks = {

        "Consent": df["consent"],

        "Age": df["age"].between(
            MIN_AGE, MAX_AGE
        ),

        "Weight": (
            df["weight_kg"] >= MIN_WEIGHT_KG
        ),

        "Hemoglobin": (
            df["hemoglobin_g_dl"] >= MIN_HB
        ),

        "Donation_Gap": (
            df["days_since_last"] >= MIN_DAYS_SINCE_LAST
        ),

        "Medical_Clearance": df["medically_cleared"]

    }

    results = []

    for name, condition in checks.items():

        passed = int(
            condition.fillna(False).sum()
        )

        results.append({

            "Eligibility_Check": name,
            "Passed_Records": passed,
            "Total_Records": len(df),
            "Passed_Percent": passed / len(df) * 100

        })

    basic_eligible = build_basic_eligibility(df)

    results.append({

        "Eligibility_Check": "Basic_Filter_Without_Clearance",
        "Passed_Records": int(basic_eligible.sum()),
        "Total_Records": len(df),
        "Passed_Percent": basic_eligible.mean() * 100

    })

    matching_eligible = build_eligibility(df)

    results.append({

        "Eligibility_Check": "Matching_Filter_With_Clearance",
        "Passed_Records": int(matching_eligible.sum()),
        "Total_Records": len(df),
        "Passed_Percent": matching_eligible.mean() * 100

    })

    results.append({

        "Eligibility_Check": "Medical_Condition_Recorded",
        "Passed_Records": int(
            df["medical_condition"].notna().sum()
        ),
        "Total_Records": len(df),
        "Passed_Percent": (
            df["medical_condition"].notna().mean() * 100
        )

    })

    results.append({

        "Eligibility_Check": "Medical_Status_Unknown",
        "Passed_Records": int(
            df["medical_condition"].isna().sum()
        ),
        "Total_Records": len(df),
        "Passed_Percent": (
            df["medical_condition"].isna().mean() * 100
        )

    })

    summary = pd.DataFrame(results)

    summary.to_csv(
        "matching_eligibility_summary.csv",
        index=False
    )

    print("\n========== ELIGIBILITY SUMMARY ==========")

    print(summary.to_string(index=False))

    print(
        "\nIMPORTANT: Basic screening thresholds are not "
        "a substitute for medical assessment."
    )

    print(
        "Matching candidates require explicit medical clearance "
        "in this evaluation script."
    )

    return summary


# ============================================================
# 12. GENERATE SIMULATED REQUESTS
# ============================================================

def generate_requests(df, number_of_requests):

    hospitals = (
        df[
            ["hospital_latitude", "hospital_longitude"]
        ]
        .dropna()
        .drop_duplicates()
        .reset_index(drop=True)
    )

    if hospitals.empty:

        raise ValueError(
            "No valid hospital coordinates available."
        )

    rng = np.random.default_rng(SEED)

    selected_indices = rng.integers(
        0,
        len(hospitals),
        size=number_of_requests
    )

    requests = hospitals.iloc[
        selected_indices
    ].reset_index(drop=True)

    requests["request_id"] = [
        f"REQ_{i + 1}"
        for i in range(number_of_requests)
    ]

    requests["recipient_blood_group"] = rng.choice(
        list(CAN_GIVE.keys()),
        size=number_of_requests
    )

    print(
        "Unique hospital coordinate pairs:",
        len(hospitals)
    )

    return requests


# ============================================================
# 13. FIND COMPATIBLE CANDIDATES
# ============================================================

def compatible_candidates(
    donors,
    recipient_group,
    hospital_lat,
    hospital_lon,
    radius
):

    compatible_groups = [

        group

        for group, recipients in CAN_GIVE.items()

        if recipient_group in recipients
    ]

    candidates = donors[

        donors["donor_blood_group"].isin(
            compatible_groups
        )

        & donors["matching_eligible"]

    ].copy()

    if candidates.empty:

        return candidates

    candidates["distance_km"] = haversine_km(

        candidates["donor_latitude"].to_numpy(),
        candidates["donor_longitude"].to_numpy(),
        hospital_lat,
        hospital_lon

    )

    candidates = candidates[
        candidates["distance_km"] <= radius
    ].copy()

    return candidates


# ============================================================
# 14. AVAILABILITY DIAGNOSTICS
# ============================================================

def print_availability_diagnostics(donors):

    print("\n========== AVAILABILITY LABEL DIAGNOSTICS ==========")

    print("\nAll donors:")

    print(
        donors["y"].value_counts(dropna=False).sort_index()
    )

    eligible_donors = donors[
        donors["matching_eligible"]
    ].copy()

    print("\nMedically cleared matching candidates:")

    print(
        eligible_donors["y"].value_counts(dropna=False).sort_index()
    )

    if len(eligible_donors) > 0:

        rate = eligible_donors["y"].mean() * 100

        print(
            "\nAvailability percentage among matching candidates:",
            round(rate, 2),
            "%"
        )

        if eligible_donors["y"].nunique() == 1:

            print(
                "\nWARNING: All matching candidates have "
                "the same historical availability label."
            )

            print(
                "Ranking precision cannot demonstrate "
                "whether ML improves donor selection."
            )

    else:

        print(
            "\nNo medically cleared matching candidates available."
        )


# ============================================================
# 15. MATCHING CANDIDATE DIAGNOSTICS
# ============================================================

def create_candidate_diagnostics(
    donors,
    requests,
    radius
):

    diagnostic_rows = []

    all_labels = []

    for _, request in requests.iterrows():

        candidates = compatible_candidates(

            donors,
            request["recipient_blood_group"],
            request["hospital_latitude"],
            request["hospital_longitude"],
            radius

        )

        count = len(candidates)

        available_count = int(
            candidates["y"].sum()
        ) if count > 0 else 0

        availability_rate = (
            candidates["y"].mean()
            if count > 0
            else np.nan
        )

        if count > 0:

            all_labels.extend(
                candidates["y"].tolist()
            )

        diagnostic_rows.append({

            "Request_ID": request["request_id"],

            "Recipient_Blood_Group":
                request["recipient_blood_group"],

            "Candidate_Count": count,

            "Historical_Available_Count":
                available_count,

            "Historical_Unavailable_Count":
                count - available_count,

            "Candidate_Availability_Rate":
                availability_rate

        })

    diagnostic_df = pd.DataFrame(diagnostic_rows)

    diagnostic_df.to_csv(
        "matching_candidate_diagnostics.csv",
        index=False
    )

    print("\n========== MATCHING CANDIDATE LABELS ==========")

    if all_labels:

        labels = pd.Series(all_labels)

        print(
            labels.value_counts().sort_index()
        )

        print(
            "Total candidate appearances:",
            len(labels)
        )

        print(
            "Candidate availability rate:",
            round(labels.mean() * 100, 2),
            "%"
        )

        if labels.nunique() == 1:

            print(
                "\nWARNING: Candidate labels contain only one class."
            )

            print(
                "Historical availability Precision@K "
                "will be marked N/A."
            )

    else:

        print("No matching candidates found.")

    return diagnostic_df


# ============================================================
# 16. MATCHING COVERAGE
# ============================================================

def evaluate_coverage(
    donors,
    requests,
    radii,
    k
):

    coverage_results = []

    for radius in radii:

        requests_with_candidates = 0

        requests_with_k_candidates = 0

        total_candidates = 0

        for _, request in requests.iterrows():

            candidates = compatible_candidates(

                donors,
                request["recipient_blood_group"],
                request["hospital_latitude"],
                request["hospital_longitude"],
                radius

            )

            candidate_count = len(candidates)

            total_candidates += candidate_count

            if candidate_count >= 1:
                requests_with_candidates += 1

            if candidate_count >= k:
                requests_with_k_candidates += 1

        total_requests = len(requests)

        coverage_results.append({

            "Radius_KM": radius,

            "Total_Requests": total_requests,

            "Requests_With_At_Least_1_Candidate":
                requests_with_candidates,

            "Requests_With_At_Least_K_Candidates":
                requests_with_k_candidates,

            "Average_Candidates_Per_Request": (
                total_candidates / total_requests
            ),

            "Coverage_At_Least_1_Percent": (
                requests_with_candidates / total_requests * 100
            ),

            "Coverage_At_Least_K_Percent": (
                requests_with_k_candidates / total_requests * 100
            )

        })

    coverage_df = pd.DataFrame(coverage_results)

    coverage_df.to_csv(
        "matching_coverage_results.csv",
        index=False
    )

    return coverage_df


# ============================================================
# 17. RANKING STRATEGY COMPARISON
# ============================================================

def evaluate_ranking(
    donors,
    requests,
    default_radius,
    k
):

    ranking_results = []

    detail_rows = []

    strategies = [
        "Nearest First",
        "ML Availability",
        "Combined Score",
        "Random"
    ]

    request_candidate_pools = []

    all_candidate_labels = []

    # Build candidate pools once.

    for _, request in requests.iterrows():

        candidates = compatible_candidates(

            donors,
            request["recipient_blood_group"],
            request["hospital_latitude"],
            request["hospital_longitude"],
            default_radius

        )

        request_candidate_pools.append(
            (request, candidates)
        )

        if len(candidates) > 0:

            all_candidate_labels.extend(
                candidates["y"].tolist()
            )

    # Validate labels.

    ranking_labels_valid = (
        len(set(all_candidate_labels)) == 2
    )

    if ranking_labels_valid:

        print(
            "\nRanking evaluation: Both availability classes "
            "are present in candidate pools."
        )

    else:

        print(
            "\nWARNING: Ranking evaluation is not valid "
            "for historical availability precision."
        )

        print(
            "Reason: Candidate pools do not contain "
            "both availability classes."
        )

    rng = np.random.default_rng(SEED)

    for strategy in strategies:

        precision_values = []

        baseline_values = []

        distances = []

        evaluated_requests = 0

        total_top_k_available = 0

        total_top_k_records = 0

        for request, candidates in request_candidate_pools:

            if len(candidates) < k:
                continue

            if strategy == "Nearest First":

                ranked = candidates.sort_values(
                    "distance_km",
                    ascending=True
                )

            elif strategy == "ML Availability":

                ranked = candidates.sort_values(
                    "availability_probability",
                    ascending=False
                )

            elif strategy == "Combined Score":

                ranked = candidates.copy()

                ranked["combined_score"] = (

                    W_AVAIL
                    * ranked["availability_probability"]

                    + W_NEAR
                    * (
                        1
                        - ranked["distance_km"]
                        / default_radius
                    )

                )

                ranked = ranked.sort_values(
                    "combined_score",
                    ascending=False
                )

            else:

                random_indices = rng.permutation(
                    len(candidates)
                )

                ranked = candidates.iloc[
                    random_indices
                ]

            top_k = ranked.head(k).copy()

            if ranking_labels_valid:

                precision_values.append(
                    top_k["y"].mean()
                )

                baseline_values.append(
                    candidates["y"].mean()
                )

            distances.extend(
                top_k["distance_km"].tolist()
            )

            total_top_k_available += int(
                top_k["y"].sum()
            )

            total_top_k_records += len(top_k)

            evaluated_requests += 1

            # Save request-wise details.

            for rank, (donor_index, donor) in enumerate(
                top_k.iterrows(), start=1
            ):

                donor_id = (
                    donor["donor_id"]
                    if "donor_id" in donor.index
                    else donor_index
                )

                detail_rows.append({

                    "Request_ID": request["request_id"],

                    "Strategy": strategy,

                    "Rank": rank,

                    "Donor_ID": donor_id,

                    "Donor_Blood_Group":
                        donor["donor_blood_group"],

                    "Recipient_Blood_Group":
                        request["recipient_blood_group"],

                    "Historical_Availability_Label":
                        int(donor["y"]),

                    "Predicted_Availability_Probability":
                        donor["availability_probability"],

                    "Distance_KM":
                        donor["distance_km"],

                    "Medical_Clearance_Status":
                        donor["medical_clearance_status"],

                    "Donor_Response":
                        donor["donor_response"],

                    "Donation_Completed":
                        donor["donation_completed_binary"],

                    "Medical_Review_Required": True

                })

        mean_precision = (
            np.mean(precision_values)
            if ranking_labels_valid and precision_values
            else np.nan
        )

        mean_baseline = (
            np.mean(baseline_values)
            if ranking_labels_valid and baseline_values
            else np.nan
        )

        improvement = (
            mean_precision - mean_baseline
            if pd.notna(mean_precision)
            and pd.notna(mean_baseline)
            else np.nan
        )

        ranking_results.append({

            "Strategy": strategy,

            "Evaluated_Requests": evaluated_requests,

            "Ranking_Metric_Valid": ranking_labels_valid,

            "Historical_Availability_Precision_At_K":
                mean_precision,

            "Candidate_Pool_Baseline_Availability":
                mean_baseline,

            "Precision_Improvement_Over_Baseline":
                improvement,

            "Overall_Top_K_Availability_Rate": (
                total_top_k_available / total_top_k_records
                if total_top_k_records else np.nan
            ),

            "Average_Distance_KM": (
                np.mean(distances)
                if distances else np.nan
            ),

            "K": k,

            "Radius_KM": default_radius

        })

    ranking_df = pd.DataFrame(ranking_results)

    ranking_df.to_csv(
        "matching_pipeline_results.csv",
        index=False
    )

    details_df = pd.DataFrame(detail_rows)

    details_df.to_csv(
        "matching_ranking_request_details.csv",
        index=False
    )

    return ranking_df, details_df


# ============================================================
# 18. MAIN MATCHING EVALUATION
# ============================================================

def evaluate_matching(
    df,
    probabilities,
    requests,
    radii,
    default_radius,
    k
):

    donors = df.copy()

    donors["availability_probability"] = probabilities

    donors["basic_eligible"] = build_basic_eligibility(donors)

    donors["matching_eligible"] = build_eligibility(donors)

    # All matching candidates still require appropriate
    # clinical review and compatibility checks.

    donors["medical_review_required"] = True

    # PART A: Availability diagnostics

    print_availability_diagnostics(donors)

    # PART B: Candidate diagnostics

    create_candidate_diagnostics(
        donors,
        requests,
        default_radius
    )

    # PART C: Coverage

    coverage_df = evaluate_coverage(
        donors,
        requests,
        radii,
        k
    )

    # PART D: Ranking

    ranking_df, details_df = evaluate_ranking(
        donors,
        requests,
        default_radius,
        k
    )

    print("\n========== MATCHING COVERAGE ==========")

    print(
        coverage_df.to_string(index=False)
    )

    print("\n========== RANKING COMPARISON ==========")

    print(
        ranking_df.to_string(index=False)
    )

    print("\n========== RANKING VALIDATION ==========")

    for _, row in ranking_df.iterrows():

        print(f"\n{row['Strategy']}:")

        if not row["Ranking_Metric_Valid"]:

            print(
                "Historical Precision@K: N/A"
            )

            print(
                "Reason: Candidate labels do not contain both classes."
            )

        else:

            print(
                "Historical Precision@K:",
                round(
                    row["Historical_Availability_Precision_At_K"],
                    4
                )
            )

            print(
                "Candidate baseline:",
                round(
                    row["Candidate_Pool_Baseline_Availability"],
                    4
                )
            )

            print(
                "Improvement over baseline:",
                round(
                    row["Precision_Improvement_Over_Baseline"],
                    4
                )
            )

        print(
            "Average distance:",
            round(row["Average_Distance_KM"], 4)
            if pd.notna(row["Average_Distance_KM"])
            else "N/A"
        )

    print(
        "\nIMPORTANT: These results use simulated requests "
        "and historical availability labels."
    )

    print(
        "They do not measure actual donor responses "
        "or completed donations unless those outcomes "
        "are collected and linked to real requests."
    )

    print(
        "Basic screening and a clearance status in the dataset "
        "do not replace clinical verification."
    )

    return coverage_df, ranking_df, details_df


# ============================================================
# 19. MAIN FUNCTION
# ============================================================

def main():

    parser = argparse.ArgumentParser(

        description=(
            "Donor availability prediction and "
            "simulated matching evaluation"
        )
    )

    parser.add_argument(
        "csv",
        help="Path to donor CSV file"
    )

    parser.add_argument(
        "--requests",
        type=int,
        default=800
    )

    parser.add_argument(
        "--radii",
        type=str,
        default="5,10,25,50"
    )

    parser.add_argument(
        "--radius",
        type=float,
        default=10
    )

    parser.add_argument(
        "--k",
        type=int,
        default=5
    )

    parser.add_argument(
        "--model",
        choices=["lr", "rf", "gb"],
        default="lr"
    )

    parser.add_argument(
        "--dayfirst",
        action="store_true"
    )

    args = parser.parse_args()

    if args.requests <= 0 or args.k <= 0:

        parser.error(
            "--requests and --k must be positive."
        )

    if args.radius <= 0:

        parser.error(
            "--radius must be greater than zero."
        )

    try:

        radii = [

            float(value.strip())

            for value in args.radii.split(",")

            if value.strip()

        ]

        if not radii or any(
            radius <= 0 for radius in radii
        ):

            parser.error(
                "--radii must contain positive numbers."
            )

        # ----------------------------------------------------
        # LOAD DATA
        # ----------------------------------------------------

        print("\nLoading donor dataset...")

        df = load_data(
            args.csv,
            dayfirst=args.dayfirst
        )

        print("\nDataset loaded successfully.")

        print(
            "Valid donor records:",
            len(df)
        )

        print(
            "Total columns loaded:",
            len(df.columns)
        )

        # ----------------------------------------------------
        # NEW COLUMN EVALUATION
        # ----------------------------------------------------

        evaluate_new_columns(df)

        # ----------------------------------------------------
        # BUILD FEATURES
        # ----------------------------------------------------

        print("\nBuilding model features...")

        X = df[FEATURES].copy()

        y = df["y"]

        # ----------------------------------------------------
        # PART A: AVAILABILITY MODEL
        # ----------------------------------------------------

        print(
            "\n========== PART A: AVAILABILITY MODEL =========="
        )

        result = evaluate_availability(
            X,
            y,
            args.model
        )

        result_df = pd.DataFrame([result])

        print(
            result_df.to_string(index=False)
        )

        result_df.to_csv(
            "matching_availability_results.csv",
            index=False
        )

        # ----------------------------------------------------
        # PART B: OOF PROBABILITIES
        # ----------------------------------------------------

        print(
            "\n========== PART B: CROSS-VALIDATION =========="
        )

        probabilities = get_oof_probabilities(
            X,
            y,
            args.model
        )

        print(
            "Generated out-of-fold probabilities for",
            len(probabilities),
            "donors."
        )

        # ----------------------------------------------------
        # PART C: BASIC ELIGIBILITY
        # ----------------------------------------------------

        print(
            "\n========== PART C: BASIC ELIGIBILITY =========="
        )

        df["basic_eligible"] = build_basic_eligibility(df)

        df["matching_eligible"] = build_eligibility(df)

        print(
            "Basic-filter candidates before medical clearance:",
            int(df["basic_eligible"].sum())
        )

        print(
            "Medically cleared matching candidates:",
            int(df["matching_eligible"].sum())
        )

        print(
            "Not passing matching filters:",
            int((~df["matching_eligible"]).sum())
        )

        print(
            "Medical condition information missing:",
            int(df["medical_condition"].isna().sum())
        )

        print(
            "Medical clearance field: Available"
        )

        create_eligibility_summary(df)

        # ----------------------------------------------------
        # PART D: REQUEST GENERATION
        # ----------------------------------------------------

        print(
            "\n========== PART D: SIMULATED MATCHING =========="
        )

        requests = generate_requests(
            df,
            args.requests
        )

        print(
            "Generated simulated requests:",
            len(requests)
        )

        # ----------------------------------------------------
        # PART E: MATCHING EVALUATION
        # ----------------------------------------------------

        print(
            "\n========== PART E: MATCHING EVALUATION =========="
        )

        evaluate_matching(
            df,
            probabilities,
            requests,
            radii,
            args.radius,
            args.k
        )

        # ----------------------------------------------------
        # COMPLETION
        # ----------------------------------------------------

        print(
            "\n========== EVALUATION COMPLETED =========="
        )

        print("\nGenerated files:")

        print("1. matching_availability_results.csv")
        print("2. matching_eligibility_summary.csv")
        print("3. matching_coverage_results.csv")
        print("4. matching_pipeline_results.csv")
        print("5. matching_candidate_diagnostics.csv")
        print("6. matching_ranking_request_details.csv")
        print("7. matching_new_column_diagnostics.csv")

    except Exception as error:

        print(
            f"\nERROR: {error}",
            file=sys.stderr
        )

        sys.exit(1)


# ============================================================
# 20. SCRIPT ENTRY POINT
# ============================================================

if __name__ == "__main__":

    main()