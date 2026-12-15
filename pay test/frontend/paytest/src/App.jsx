import { useEffect, useState } from "react";

import { apiRequest } from "./services/api";

import "./App.css";


// Load Razorpay Checkout script
function loadRazorpay() {

    return new Promise((resolve) => {

        if (window.Razorpay) {

            return resolve(true);

        }

        const script = document.createElement("script");

        script.src = "https://checkout.razorpay.com/v1/checkout.js";

        script.onload = () => resolve(true);

        script.onerror = () => resolve(false);

        document.body.appendChild(script);

    });

}


export default function App() {

    const [mode, setMode] = useState("login");

    const [token, setToken] = useState(
        localStorage.getItem("access_token") || ""
    );

    const [user, setUser] = useState(null);

    const [form, setForm] = useState({

        name: "",
        email: "",
        password: ""

    });

    const [message, setMessage] = useState("");

    const [busy, setBusy] = useState(false);


    // Verify existing login
    useEffect(() => {

        if (!token) return;

        apiRequest("/api/auth/me", {
            token
        })

            .then((data) => {

                setUser(data);

            })

            .catch(() => {

                localStorage.removeItem("access_token");

                setToken("");

                setUser(null);

            });

    }, [token]);


    // Update input values
    function updateForm(field, value) {

        setForm((previous) => ({

            ...previous,

            [field]: value

        }));

    }


    // LOGIN / REGISTER
    async function handleAuth(event) {

        event.preventDefault();

        setMessage("");

        setBusy(true);

        try {

            const endpoint =
                mode === "register"
                    ? "/api/auth/register"
                    : "/api/auth/login";


            const payload =
                mode === "register"
                    ? {

                        name: form.name,

                        email: form.email,

                        password: form.password

                    }
                    : {

                        email: form.email,

                        password: form.password

                    };


            const result = await apiRequest(
                endpoint,
                {
                    method: "POST",
                    body: payload
                }
            );


            localStorage.setItem(
                "access_token",
                result.access_token
            );

            setToken(result.access_token);

            setUser(result.user);

            setMessage("");

        }

        catch (error) {

            setMessage(error.message);

        }

        finally {

            setBusy(false);

        }

    }


    // LOGOUT
    function logout() {

        localStorage.removeItem("access_token");

        setToken("");

        setUser(null);

        setMessage("");

        setForm({

            name: "",
            email: "",
            password: ""

        });

    }


    // RAZORPAY PAYMENT
    async function payNow() {

        setBusy(true);

        setMessage("");

        try {

            // 1. Load Razorpay
            const loaded = await loadRazorpay();

            if (!loaded) {

                throw new Error(
                    "Unable to load Razorpay Checkout."
                );

            }


            // 2. Create order from backend
            const order = await apiRequest(
                "/api/payments/create-order",
                {
                    method: "POST",
                    token
                }
            );


            // 3. Configure Razorpay
            const options = {

                key: order.key_id,

                amount: order.amount,

                currency: order.currency,

                name: "Your Service",

                description: "Payment to access the service",

                order_id: order.order_id,

                prefill: {

                    name: user?.name || "",

                    email: user?.email || ""

                },

                theme: {

                    color: "#2563eb"

                },


                // 4. Payment success callback
                handler: async function (response) {

                    try {

                        // 5. Send details to backend
                        const verification = await apiRequest(
                            "/api/payments/verify",
                            {
                                method: "POST",

                                token,

                                body: {

                                    razorpay_order_id:
                                        response.razorpay_order_id,

                                    razorpay_payment_id:
                                        response.razorpay_payment_id,

                                    razorpay_signature:
                                        response.razorpay_signature

                                }

                            }
                        );


                        setMessage(
                            verification.message
                        );

                    }

                    catch (error) {

                        setMessage(error.message);

                    }

                }

            };


            // 6. Open Razorpay Checkout
            const checkout = new window.Razorpay(options);


            checkout.on(
                "payment.failed",
                function (response) {

                    setMessage(
                        response.error?.description ||
                        "Payment failed. Please try again."
                    );

                }
            );


            checkout.open();


        }

        catch (error) {

            setMessage(error.message);

        }

        finally {

            setBusy(false);

        }

    }


    // PAYMENT DASHBOARD
    if (token && user) {

        return (

            <div className="page">

                <header className="topbar">

                    <h2>PayTest</h2>

                    <button
                        className="logout-button"
                        onClick={logout}
                    >
                        Logout
                    </button>

                </header>


                <div className="payment-container">

                    <div className="payment-card">

                        <div className="payment-icon">
                            ₹
                        </div>

                        <h1>
                            Pay now and use service
                        </h1>

                        <p>
                            Complete your payment to access the service.
                        </p>


                        <button
                            className="pay-button"
                            onClick={payNow}
                            disabled={busy}
                        >

                            {busy ? "Please wait..." : "Pay Now"}

                        </button>


                        {message && (

                            <div className="message">

                                {message}

                            </div>

                        )}

                    </div>

                </div>

            </div>

        );

    }


    // LOGIN / REGISTER PAGE
    return (

        <div className="auth-page">

            <div className="auth-card">

                <div className="logo">
                    P
                </div>


                <h1>

                    {mode === "login"
                        ? "Welcome Back"
                        : "Create Account"}

                </h1>


                <p className="subtitle">

                    {mode === "login"
                        ? "Login to continue."
                        : "Create your account to get started."}

                </p>


                <form onSubmit={handleAuth}>


                    {mode === "register" && (

                        <div className="form-group">

                            <label>Full Name</label>

                            <input
                                type="text"
                                placeholder="Enter your name"
                                value={form.name}
                                onChange={(e) =>
                                    updateForm("name", e.target.value)
                                }
                                required
                                minLength={2}
                            />

                        </div>

                    )}


                    <div className="form-group">

                        <label>Email Address</label>

                        <input
                            type="email"
                            placeholder="Enter your email"
                            value={form.email}
                            onChange={(e) =>
                                updateForm("email", e.target.value)
                            }
                            required
                        />

                    </div>


                    <div className="form-group">

                        <label>Password</label>

                        <input
                            type="password"
                            placeholder="Enter password (minimum 8 characters)"
                            value={form.password}
                            onChange={(e) =>
                                updateForm("password", e.target.value)
                            }
                            required
                            minLength={8}
                        />

                    </div>


                    {message && (

                        <div className="error-message">

                            {message}

                        </div>

                    )}


                    <button
                        type="submit"
                        className="login-button"
                        disabled={busy}
                    >

                        {busy
                            ? "Please wait..."
                            : mode === "login"
                                ? "Login"
                                : "Create Account"}

                    </button>


                </form>


                <div className="switch-mode">

                    {mode === "login"
                        ? "Don't have an account?"
                        : "Already have an account?"}


                    <button
                        onClick={() => {

                            setMode(
                                mode === "login"
                                    ? "register"
                                    : "login"
                            );

                            setMessage("");

                        }}
                    >

                        {mode === "login"
                            ? "Create Account"
                            : "Login"}

                    </button>

                </div>

            </div>

        </div>

    );

}