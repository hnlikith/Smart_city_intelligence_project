# =====================================================================
# Smart City Intelligence — One-Command Startup (PowerShell)
# =====================================================================

Write-Host "Starting Smart City Intelligence Services..." -ForegroundColor Green

# 1. Start FastAPI ML Service (Port 8000)
Write-Host "1. Starting ML Service (Port 8000)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit -Command `"cd apps/ml-service; py -3.12 -m pip install -r requirements.txt; py -3.12 -m uvicorn main:app --reload --port 8000`""

# Wait briefly to ensure ML service is up before API connects
Start-Sleep -Seconds 2

# 2. Start NestJS API (Port 4000)
Write-Host "2. Starting NestJS API Gateway (Port 4000)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit -Command `"cd apps/api; npm install; npm run start:dev`""

# Wait briefly
Start-Sleep -Seconds 2

# 3. Start Next.js Frontend Web (Port 3000)
Write-Host "3. Starting Next.js Dashboard (Port 3000)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit -Command `"cd apps/web; npm install; npm run dev`""

Write-Host ""
Write-Host "All services launched in separate windows!" -ForegroundColor Green
Write-Host "--------------------------------------------------------"
Write-Host "Dashboard : http://localhost:3000" -ForegroundColor Yellow
Write-Host "API Gateway: http://localhost:4000/api/v1/health" -ForegroundColor Yellow
Write-Host "ML Docs : http://localhost:8000/docs" -ForegroundColor Yellow
Write-Host "--------------------------------------------------------"
