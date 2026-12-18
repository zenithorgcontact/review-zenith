FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg libgl1 libglib2.0-0 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
# yt-dlp évolue souvent (changements côté Twitch/YouTube) : mise à jour à chaque démarrage.
CMD pip install -q -U yt-dlp && python -m zenith_analyzer worker
