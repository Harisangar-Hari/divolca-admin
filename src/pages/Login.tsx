//src/pages/Login.tsx
import { useState } from "react";
import { loginApi } from "../api/authApi";
import { useNavigate } from "react-router-dom";
import logo from "../assets/logo.jpeg";

export default function Login() {
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);

    const navigate = useNavigate();

    const handleLogin = async (e?: React.FormEvent) => {
        e?.preventDefault();
        if (loading) return;
        if (!username || !password) return;

        try {
            setLoading(true);

            const res = await loginApi({ username, password });

            localStorage.setItem("token", res.accessToken);
            if (res.refreshToken) {
                localStorage.setItem("refreshToken", res.refreshToken);
            }
            localStorage.setItem("user", JSON.stringify(res.user));

            navigate("/");
        } catch (err) {
            alert("Invalid username or password");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center relative overflow-hidden bg-gradient-to-br from-[#3155E8] via-[#2F5BE8] to-[#1B39A8]">

            {/* 🌈 BACKGROUND BLUR ORBS */}
            <div className="absolute w-72 h-72 bg-[#8FB4FF] rounded-full blur-3xl opacity-30 top-10 left-10 animate-pulse"></div>
            <div className="absolute w-72 h-72 bg-[#5B7CFF] rounded-full blur-3xl opacity-30 bottom-10 right-10 animate-pulse"></div>

            {/* 🧊 LOGIN CARD */}
            <div className="backdrop-blur-xl bg-white/95 border border-white/40 shadow-2xl shadow-[#0B1B4D]/40 rounded-3xl w-full max-w-md p-8 text-[#0F1B33] animate-fadeIn">

                {/* HEADER */}
                <div className="text-center mb-6">

                    {/* LOGO ADDED HERE */}
                    <div className="flex justify-center mb-4">
                        <div className="h-16 w-16 rounded-2xl bg-white flex items-center justify-center shadow-lg">
                            <img
                                src={logo}
                                alt="Karrali Logo"
                                className="h-10 w-10 object-contain"
                            />
                        </div>
                    </div>

                    <h1 className="text-3xl font-bold tracking-wide">
                        Karrali
                    </h1>

                    <p className="text-sm text-[#64719A] mt-1">
                        Admin Control Panel
                    </p>
                </div>

                {/* INPUTS */}
                <form className="space-y-4" onSubmit={handleLogin}>

                    <div>
                        <label className="text-xs font-medium text-[#55628A]">Username</label>
                        <input
                            type="text"
                            className="w-full mt-1 p-3 rounded-xl bg-[#F4F7FF] border border-[#DEE7FF] outline-none focus:ring-2 focus:ring-[#2F5BE8]/40 focus:border-[#2F5BE8] transition"
                            placeholder="Enter username"
                            onChange={(e) => setUsername(e.target.value)}
                        />
                    </div>

                    <div>
                        <label className="text-xs font-medium text-[#55628A]">Password</label>
                        <input
                            type="password"
                            className="w-full mt-1 p-3 rounded-xl bg-[#F4F7FF] border border-[#DEE7FF] outline-none focus:ring-2 focus:ring-[#2F5BE8]/40 focus:border-[#2F5BE8] transition"
                            placeholder="Enter password"
                            onChange={(e) => setPassword(e.target.value)}
                        />
                    </div>

                    {/* BUTTON */}
                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full mt-2 bg-gradient-to-r from-[#2F5BE8] to-[#5B7CFF] hover:from-[#2447C7] hover:to-[#4A69F0] text-white transition py-3 rounded-xl font-semibold shadow-lg shadow-[#2F5BE8]/30"
                    >
                        {loading ? "Logging in..." : "Login"}
                    </button>

                </form>

                {/* FOOTER */}
                <p className="text-center text-xs text-[#8A97B8] mt-6">
                    Secure Admin Access Only
                </p>

            </div>

            {/* 🔥 ANIMATION STYLE */}
            <style>
                {`
          @keyframes fadeIn {
            from { opacity: 0; transform: translateY(20px); }
            to { opacity: 1; transform: translateY(0); }
          }

          .animate-fadeIn {
            animation: fadeIn 0.6s ease-out;
          }
        `}
            </style>
        </div>
    );
}