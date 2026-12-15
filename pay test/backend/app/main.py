from contextlib import asynccontextmanager

from fastapi import FastAPI

from fastapi.middleware.cors import CORSMiddleware

from app.config.settings import FRONTEND_ORIGIN

from app.database.db import initialize_database, close_pool

from app.routers import auth, payments


@asynccontextmanager
async def lifespan(app: FastAPI):

    print("Starting Payment Application...")

    # Automatically create database and tables
    await initialize_database()

    print("Payment Application initialized.")

    yield

    await close_pool()

    print("Payment Application stopped.")


app = FastAPI(
    title="Payment Application",
    description="Authentication and Razorpay Payment Integration",
    version="1.0.0",
    lifespan=lifespan
)


# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_ORIGIN],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)


# Routers
app.include_router(auth.router)
app.include_router(payments.router)


@app.get("/")
def home():

    return {
        "status": "success",
        "message": "Payment Application API is running"
    }