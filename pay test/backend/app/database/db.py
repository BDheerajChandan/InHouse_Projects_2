import asyncpg

from app.config.settings import (
    DB_HOST,
    DB_NAME,
    DB_PORT,
    DB_USER,
    DB_PWD
)


connection_pool = None


async def create_database_if_not_exists():

    print("Checking PostgreSQL database...")

    try:
        conn = await asyncpg.connect(
            host=DB_HOST,
            port=DB_PORT,
            user=DB_USER,
            password=DB_PWD,
            database="postgres"
        )

        try:
            exists = await conn.fetchval(
                "SELECT 1 FROM pg_database WHERE datname = $1",
                DB_NAME
            )

            if exists:
                print(f"Database '{DB_NAME}' already exists.")
            else:
                safe_name = DB_NAME.replace('"', '""')
                await conn.execute(f'CREATE DATABASE "{safe_name}"')
                print(f"Database '{DB_NAME}' created successfully.")

        finally:
            await conn.close()

    except Exception as e:
        raise RuntimeError(
            f"PostgreSQL database creation failed: {e}"
        ) from e


async def init_pool():

    global connection_pool

    connection_pool = await asyncpg.create_pool(
        host=DB_HOST,
        port=DB_PORT,
        user=DB_USER,
        password=DB_PWD,
        database=DB_NAME,
        min_size=1,
        max_size=10
    )


async def create_tables():

    print("Creating database tables...")

    async with connection_pool.acquire() as conn:

        await conn.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id SERIAL PRIMARY KEY,
                name VARCHAR(120) NOT NULL,
                email VARCHAR(255) NOT NULL UNIQUE,
                password_hash VARCHAR(255) NOT NULL,
                created_at TIMESTAMPTZ DEFAULT now()
            )
        """)

        await conn.execute("""
            CREATE TABLE IF NOT EXISTS payments (
                id SERIAL PRIMARY KEY,
                user_id INTEGER NOT NULL REFERENCES users(id),
                razorpay_order_id VARCHAR(100) NOT NULL UNIQUE,
                razorpay_payment_id VARCHAR(100),
                amount_paise INTEGER NOT NULL,
                currency VARCHAR(10) NOT NULL,
                status VARCHAR(30) NOT NULL DEFAULT 'created',
                created_at TIMESTAMPTZ DEFAULT now()
            )
        """)

        await conn.execute(
            "CREATE INDEX IF NOT EXISTS ix_payments_user_id ON payments(user_id)"
        )

    print("Database tables created successfully.")


async def initialize_database():

    await create_database_if_not_exists()

    await init_pool()

    await create_tables()


async def close_pool():

    if connection_pool:
        await connection_pool.close()


# Database dependency: yields an asyncpg connection
async def get_db():

    async with connection_pool.acquire() as conn:
        yield conn