# MagSense

A simple static webapp for sampling raw magnetometer data on mobile devices.

## Features

- **Raw magnetometer sampling** at maximum sensor rate
- **Configurable moving average** (1-500 samples) for aggressive smoothing
- **Real-time time-series plot** showing X, Y, Z axes
- **Live sample rate display** (Hz)
- Mobile-optimized dark UI

## Usage

1. Host on any static server (GitHub Pages, Netlify, etc.)
2. Open on your phone via **HTTPS** (required for sensor access)
3. Tap "Start Sensor" and grant magnetometer permission
4. Adjust the moving average window to smooth noisy data

## Requirements

- **HTTPS** - Sensor APIs require secure context
- **Chrome on Android** - Best support for Magnetometer API
- iOS Safari has limited sensor support (may not work)

## Deploy to GitHub Pages

```bash
git add .
git commit -m "Initial commit"
git push origin main
```

Then enable GitHub Pages in your repo settings (Settings → Pages → Source: main branch).

## Local Testing

```bash
# Python 3
python -m http.server 8000

# Then use ngrok or similar to get HTTPS URL for mobile testing
```

## License

MIT
