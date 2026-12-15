import os
from dotenv import load_dotenv

load_dotenv()


# PostgreSQL configuration
DB_HOST = os.getenv("DB_HOST", "localhost")
DB_NAME = os.getenv("DB_NAME", "payment_db")
DB_PORT = int(os.getenv("DB_PORT", "5432"))
DB_USER = os.getenv("DB_USER", "postgres")
DB_PWD = os.getenv("DB_PWD", "")


# JWT configuration
JWT_SECRET = os.getenv("JWT_SECRET")
JWT_ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")

ACCESS_TOKEN_EXPIRE_MINUTES = int(
    os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "60")
)


# Razorpay configuration
RAZORPAY_KEY_ID = os.getenv("RAZORPAY_KEY_ID")
RAZORPAY_KEY_SECRET = os.getenv("RAZORPAY_KEY_SECRET")

PAYMENT_AMOUNT_PAISE = int(
    os.getenv("PAYMENT_AMOUNT_PAISE", "50000")
)

PAYMENT_CURRENCY = os.getenv("PAYMENT_CURRENCY", "INR")


# Frontend configuration
FRONTEND_ORIGIN = os.getenv(
    "FRONTEND_ORIGIN",
    "http://localhost:5173"
)


# Validate required configuration
if not DB_HOST or not DB_NAME or not DB_USER:
    raise ValueError("PostgreSQL configuration is incomplete.")

if not JWT_SECRET:
    raise ValueError("JWT_SECRET is missing.")
