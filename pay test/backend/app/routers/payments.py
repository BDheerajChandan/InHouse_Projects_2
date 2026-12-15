import uuid

import razorpay

from fastapi import (
    APIRouter,
    Depends,
    HTTPException
)

from app.database.db import get_db

from app.routers.auth import get_current_user

from app.schema.payment import VerifyPaymentRequest

from app.config.settings import (
    RAZORPAY_KEY_ID,
    RAZORPAY_KEY_SECRET,
    PAYMENT_AMOUNT_PAISE,
    PAYMENT_CURRENCY
)


router = APIRouter(
    prefix="/api/payments",
    tags=["Payments"]
)


# Razorpay client
def get_razorpay_client():

    if not RAZORPAY_KEY_ID or not RAZORPAY_KEY_SECRET:

        raise HTTPException(
            status_code=503,
            detail="Razorpay credentials are not configured."
        )

    return razorpay.Client(
        auth=(
            RAZORPAY_KEY_ID,
            RAZORPAY_KEY_SECRET
        )
    )


# CREATE PAYMENT ORDER
@router.post("/create-order")
async def create_order(
    user = Depends(get_current_user),
    db = Depends(get_db)
):

    client = get_razorpay_client()

    receipt = "rcpt_" + uuid.uuid4().hex[:20]

    try:

        order = client.order.create({

            "amount": PAYMENT_AMOUNT_PAISE,

            "currency": PAYMENT_CURRENCY,

            "receipt": receipt,
            "notes": {
                "user_id": str(user["id"])
            }

        })

    except Exception:

        raise HTTPException(
            status_code=502,
            detail="Unable to create Razorpay order."
        )

    await db.execute(
        """
        INSERT INTO payments
            (user_id, razorpay_order_id, amount_paise, currency, status)
        VALUES ($1, $2, $3, $4, 'created')
        """,
        user["id"],
        order["id"],
        PAYMENT_AMOUNT_PAISE,
        PAYMENT_CURRENCY
    )

    return {

        "order_id": order["id"],

        "amount": PAYMENT_AMOUNT_PAISE,

        "currency": PAYMENT_CURRENCY,

        "key_id": RAZORPAY_KEY_ID

    }


# VERIFY PAYMENT
@router.post("/verify")
async def verify_payment(
    data: VerifyPaymentRequest,
    user = Depends(get_current_user),
    db = Depends(get_db)
):

    payment = await db.fetchrow(
        """
        SELECT id, amount_paise, currency, status
        FROM payments
        WHERE razorpay_order_id = $1 AND user_id = $2
        """,
        data.razorpay_order_id,
        user["id"]
    )

    if not payment:

        raise HTTPException(
            status_code=404,
            detail="Payment order not found."
        )

    if payment["status"] == "paid":

        return {
            "status": "success",
            "message": "Payment already verified."
        }

    client = get_razorpay_client()

    try:

        # Verify Razorpay signature
        client.utility.verify_payment_signature({

            "razorpay_order_id": data.razorpay_order_id,

            "razorpay_payment_id": data.razorpay_payment_id,

            "razorpay_signature": data.razorpay_signature

        })

        # Confirm captured payment
        gateway_payment = client.payment.fetch(
            data.razorpay_payment_id
        )

        if (
            gateway_payment.get("order_id") != data.razorpay_order_id
            or gateway_payment.get("status") != "captured"
            or int(gateway_payment.get("amount", 0)) != payment["amount_paise"]
            or gateway_payment.get("currency") != payment["currency"]
        ):

            raise HTTPException(
                status_code=400,
                detail="Payment is not captured or payment details do not match."
            )

    except HTTPException:
        raise

    except Exception:

        raise HTTPException(
            status_code=400,
            detail="Payment verification failed."
        )

    await db.execute(
        """
        UPDATE payments
        SET razorpay_payment_id = $1, status = 'paid'
        WHERE id = $2
        """,
        data.razorpay_payment_id,
        payment["id"]
    )

    return {

        "status": "success",

        "message": "Payment verified successfully. You can now use the service."

    }