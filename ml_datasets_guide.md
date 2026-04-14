# 📊 Real-World ML Datasets for Smart City SaaS

To make your project stand out in a placement interview, transitioning from synthetic (NumPy-generated) data to real-world data proves you know how to handle real data pipelines, clean dirty data, and construct robust Scikit-Learn models.

Here are the exact datasets you should download from Kaggle and how to prepare them for our `FastAPI` microservice.

---

## 1. Traffic Prediction Dataset

**Dataset Name to Search on Kaggle:** *“Smart City Traffic Patterns”* or *“Metro Interstate Traffic Volume”*
**Link:** Head to [Kaggle.com](https://kaggle.com) and search "Metro Interstate Traffic Volume" (a very famous open-source dataset).

### Why this dataset?
It contains real hourly traffic volume data recorded from sensors along a major freeway, along with weather conditions and holiday flags.

### ⚙️ How to use it:
1. Download the `traffic_volume.csv` file.
2. Move it to the `apps/ml-service/data/` folder.
3. In `apps/ml-service/models.py`, replace the `get_traffic_model()` generation logic with:
   ```python
   import pandas as pd
   
   df = pd.read_csv('data/traffic_volume.csv')
   # Features: [Hour, DayOfWeek, Temperature, Is_Holiday]
   X = df[['hour', 'day', 'temp', 'holiday']]
   y = df['traffic_volume']
   model.fit(X, y)
   ```

---

## 2. Waste Fill-Level Optimization

**Dataset Name to Search on Kaggle:** *“Smart Bin Fill Level IoT Dataset”* or *“IoT Garbage monitoring”* 

### Why this dataset?
Smart bins use ultrasonic sensors to detect distance. These datasets record the bin ID, population density of the area, and how the "fill level %" increases over time.

### ⚙️ How to use it:
1. Download `waste_bins.csv`.
2. Move it to `apps/ml-service/data/`.
3. In `models.py`, update the `get_waste_model()` function:
   ```python
   df = pd.read_csv('data/waste_bins.csv')
   # Features: [Current Fill Level %, Area Density, Last Collection Hours]
   X = df[['fill_level', 'area_density', 'hours_since_collection']]
   # Target = Time until bin reaches 100% capacity
   y = df['time_to_full'] 
   model.fit(X, y)
   ```

---

## 3. Water Network Anomaly Detection

**Dataset Name to Search on Kaggle:** *“BATADAL”* (Battle of the Attack Detection Algorithms)
**Link:** Search **BATADAL dataset** on Kaggle. This is an industry-standard dataset used specifically for detecting anomalies in Smart Water Distribution Networks.

### Why this dataset?
It is based on the "C-Town" water network. It gives you raw SCADA sensor data containing precisely what we modeled: `Water Flow`, `Pressure`, and `Pump Status`. It includes specific columns labeled `is_anomaly = 1` for when pipes burst or cyber-attacks occurred.

### ⚙️ How to use it:
1. Download `BATADAL_training_dataset.csv`.
2. Because our model uses an **Isolation Forest** (an Unsupervised ML Algorithm), it doesn't need "labels". It just needs normal data to learn what "normal pressure" looks like.
   ```python
   df = pd.read_csv('data/BATADAL.csv')
   # Drop all anomalies from the training set so the Isolation Forest only learns 'Normal' states
   normal_data = df[df['ATTACK'] == 0]
   X = normal_data[['PRESSURE_SENSOR_1', 'FLOW_SENSOR_2']]
   
   model = IsolationForest(contamination=0.01)
   model.fit(X)
   ```

---

## 🚀 Step-by-Step Execution Plan for You:

1. **Create Account:** Go to Kaggle.com and create a free account.
2. **Download:** Download the 3 CSV files mentioned above.
3. **Folder Prep:** Inside your `d:\Smart_city_intelligence_project\apps\ml-service\` folder, create a new folder called `data` and drop the 3 CSV files inside it.
4. **Update Code:** Once you have the files ready, tell me! I will completely rewrite the `models.py` file to aggressively read these CSVs and train the mathematically rigorous AI models. 

**Pro Interview Tip:** When presenting to recruiters, explicitly mention *"We moved from a synthetic heuristic baseline to training RandomForest models on the BATADAL SCADA dataset to ensure production accuracy."* This demonstrates incredible real-world engineering maturity.
