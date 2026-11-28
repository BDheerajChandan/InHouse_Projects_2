# backend/app/config/providers.py
import os

# Add a provider = add one entry (any OpenAI-compatible API).
PROVIDERS = {
    "openai": {
        "label": "OpenAI",
        "env": "OPENAI_API_KEY",
        "base_url": "https://api.openai.com/v1",
        "include": r"^(gpt-|chatgpt-|o\d)",
        "exclude": r"(embed|whisper|tts|dall-e|image|audio|realtime|transcribe|moderation|search|instruct|davinci|babbage)",
        "embedding": r"^text-embedding",
    },
    "gemini": {
        "label": "Google Gemini",
        "env": "GEMINI_API_KEY",
        "base_url": "https://generativelanguage.googleapis.com/v1beta/openai",
        "include": r"^gemini",
        "exclude": r"(embed|aqa|imagen|tts|image|live|robotics)",
        "embedding": r"embedding",
    },
    "ollama": {
        "label": "Ollama",
        "env": None,
        "key_required": False,
        "list": "ollama",
        "local_env": "OLLAMA_BASE_URL",
        "local_default": "http://localhost:11434",
        "include": r".",
        "exclude": r"^$",
        "embedding": r"(embed|bge-|minilm|gte-|bert)",
        "timeout": 300,
        "cache_ttl": 0,
    },
}


def api_key(provider: str) -> str:
    env = PROVIDERS.get(provider, {}).get("env")
    return os.getenv(env, "").strip() if env else ""


def key_required(provider: str) -> bool:
    return PROVIDERS.get(provider, {}).get("key_required", True)


def normalize_url(url: str) -> str:
    return (url or "").strip().rstrip("/").removesuffix("/v1").rstrip("/")


def local_url() -> str:
    spec = PROVIDERS["ollama"]
    return normalize_url(os.getenv(spec["local_env"]) or spec["local_default"])

