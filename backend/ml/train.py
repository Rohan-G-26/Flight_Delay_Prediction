import os
import joblib
import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import OneHotEncoder
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, roc_auc_score, classification_report
from xgboost import XGBClassifier
import shap

def train_model():
    print("Starting ML Model Training Pipeline...")
    
    # 1. Load Data
    data_path = 'datasets/flight_data.csv'
    if not os.path.exists(data_path):
        raise FileNotFoundError(f"Dataset not found at {data_path}. Please run generate_data.py first.")
        
    df = pd.read_csv(data_path)
    
    # Define features
    categorical_cols = ['airline', 'origin', 'destination']
    numerical_cols = [
        'month', 'day_of_week', 'scheduled_dept_hour', 'distance',
        'weather_temp', 'weather_wind_speed', 'weather_visibility', 'weather_precipitation'
    ]
    
    # 2. Preprocess Categorical Features
    print("Fitting OneHotEncoder on categorical columns...")
    encoder = OneHotEncoder(sparse_output=False, handle_unknown='ignore')
    encoder.fit(df[categorical_cols])
    
    # Transform categoricals
    encoded_cats = encoder.transform(df[categorical_cols])
    encoded_cat_df = pd.DataFrame(encoded_cats, columns=encoder.get_feature_names_out(categorical_cols))
    
    # Combine numerical and encoded categorical features
    X = pd.concat([df[numerical_cols].reset_index(drop=True), encoded_cat_df.reset_index(drop=True)], axis=1)
    y = df['delayed']
    
    # Save the feature names to keep track of columns order
    feature_names = list(X.columns)
    print(f"Total features after encoding: {len(feature_names)}")
    
    # 3. Train/Test Split
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)
    print(f"Train size: {X_train.shape[0]}, Test size: {X_test.shape[0]}")
    
    # 4. Train XGBoost Classifier
    print("Training XGBoost Classifier...")
    model = XGBClassifier(
        n_estimators=200,
        max_depth=6,
        learning_rate=0.07,
        subsample=0.8,
        colsample_bytree=0.8,
        random_state=42,
        eval_metric='logloss'
    )
    
    model.fit(X_train, y_train)
    
    # 5. Evaluate Model
    y_pred = model.predict(X_test)
    y_prob = model.predict_proba(X_test)[:, 1]
    
    accuracy = accuracy_score(y_test, y_pred)
    precision = precision_score(y_test, y_pred)
    recall = recall_score(y_test, y_pred)
    f1 = f1_score(y_test, y_pred)
    roc_auc = roc_auc_score(y_test, y_prob)
    
    print("\n--- Model Evaluation Results ---")
    print(f"Accuracy:  {accuracy:.4f}")
    print(f"Precision: {precision:.4f}")
    print(f"Recall:    {recall:.4f}")
    print(f"F1 Score:  {f1:.4f}")
    print(f"ROC-AUC:   {roc_auc:.4f}")
    print("\nClassification Report:")
    print(classification_report(y_test, y_pred))
    
    # 6. Save Model Artifacts
    print("Saving model artifacts...")
    os.makedirs('trained_models', exist_ok=True)
    joblib.dump(model, 'trained_models/model.joblib')
    joblib.dump(encoder, 'trained_models/encoder.joblib')
    joblib.dump(feature_names, 'trained_models/feature_names.joblib')
    
    # 7. Quick SHAP Test
    print("Testing SHAP TreeExplainer...")
    explainer = shap.TreeExplainer(model)
    # SHAP values for a tiny sample of 5 flights
    sample = X_test.iloc[:5]
    shap_values = explainer(sample)
    print(f"SHAP explainer generated successfully! Base value shape: {shap_values.base_values.shape}")
    
    print("Pipeline completed successfully!")

if __name__ == '__main__':
    train_model()
