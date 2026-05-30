import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from api.api_endpoints import router as api_router

app = FastAPI(
    title="Aviation Intelligence & Flight Delay API",
    description="FastAPI Backend serving flight delay predictions, SHAP explainable AI, and historical aviation analytics.",
    version="1.0.0"
)

# Enable CORS for frontend requests
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In production, restrict this to your frontend domain
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include Router
app.include_router(api_router, prefix="/api")

@app.get("/")
def read_root():
    return {
        "message": "Welcome to the Aviation Intelligence & Flight Delay API. Go to /docs for Swagger documentation."
    }

if __name__ == "__main__":
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
